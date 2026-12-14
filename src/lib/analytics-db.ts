import { createHash } from "node:crypto";
import { chmodSync, mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { PRICES } from "./config";
import { dataDir } from "./data-dir";
import { newId } from "./sanitize";

const ROOT = dataDir();
const DB_PATH = path.join(ROOT, "analytics.sqlite");

export const ANALYTICS_EVENTS = ["page_view", "click", "impression", "purchase", "signup"] as const;
export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

export type AnalyticsEvent = {
  site: string;
  ownerId?: string | null;
  event: AnalyticsEventName;
  path?: string;
  referrer?: string;
  visitorHash: string;
  meta?: Record<string, string>;
};

export type SiteAnalytics = {
  site: string;
  views: number;
  clicks: number;
  visitors: number;
  purchases: number;
  days: Array<{ day: string; views: number; visitors: number }>;
};

let db: DatabaseSync | null = null;

function database() {
  if (db) return db;
  mkdirSync(ROOT, { recursive: true });
  const next = new DatabaseSync(DB_PATH);
  next.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY,
      site TEXT NOT NULL,
      owner_id TEXT,
      event TEXT NOT NULL,
      path TEXT,
      referrer TEXT,
      visitor_hash TEXT NOT NULL,
      meta TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_analytics_site_created ON analytics_events (site, created_at);
    CREATE INDEX IF NOT EXISTS idx_analytics_owner_created ON analytics_events (owner_id, created_at);
    CREATE TABLE IF NOT EXISTS shop_orders (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      site TEXT,
      status TEXT NOT NULL,
      buyer_email TEXT,
      buyer_name TEXT,
      items_json TEXT NOT NULL,
      subtotal_cents INTEGER NOT NULL,
      fee_cents INTEGER NOT NULL,
      payout_cents INTEGER NOT NULL,
      payout_email TEXT,
      stripe_session_id TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_orders_project ON shop_orders (project_id, created_at);
  `);
  try {
    chmodSync(DB_PATH, 0o600);
  } catch {
    // best-effort on platforms that ignore mode
  }
  db = next;
  return next;
}

export function isAnalyticsEvent(value: string): value is AnalyticsEventName {
  return (ANALYTICS_EVENTS as readonly string[]).includes(value);
}

export function visitorHashFor(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
  const ip = forwarded || request.headers.get("x-real-ip") || "local";
  const ua = request.headers.get("user-agent") || "";
  const day = new Date().toISOString().slice(0, 10);
  const salt = process.env.SESSION_SECRET || "pagebuilder-analytics";
  return createHash("sha256").update(`${salt}|${day}|${ip}|${ua}`).digest("hex").slice(0, 16);
}

export function recordAnalyticsEvent(input: AnalyticsEvent) {
  database()
    .prepare(
      `INSERT INTO analytics_events (id, site, owner_id, event, path, referrer, visitor_hash, meta, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      newId("evt"),
      input.site,
      input.ownerId ?? null,
      input.event,
      input.path ?? null,
      input.referrer ?? null,
      input.visitorHash,
      input.meta ? JSON.stringify(input.meta) : null,
      new Date().toISOString(),
    );
}

export function summarizeSites(sites: string[], sinceIso: string): SiteAnalytics[] {
  if (!sites.length) return [];
  const next = database();
  return sites.map((site) => {
    const totals = next
      .prepare(
        `SELECT
           SUM(CASE WHEN event IN ('page_view', 'impression') THEN 1 ELSE 0 END) AS views,
           SUM(CASE WHEN event = 'click' THEN 1 ELSE 0 END) AS clicks,
           SUM(CASE WHEN event = 'purchase' THEN 1 ELSE 0 END) AS purchases,
           COUNT(DISTINCT visitor_hash) AS visitors
         FROM analytics_events
         WHERE site = ? AND created_at >= ?`,
      )
      .get(site, sinceIso) as {
      views?: number | null;
      clicks?: number | null;
      purchases?: number | null;
      visitors?: number | null;
    };
    const days = next
      .prepare(
        `SELECT substr(created_at, 1, 10) AS day,
                SUM(CASE WHEN event IN ('page_view', 'impression') THEN 1 ELSE 0 END) AS views,
                COUNT(DISTINCT visitor_hash) AS visitors
         FROM analytics_events
         WHERE site = ? AND created_at >= ?
         GROUP BY day
         ORDER BY day ASC`,
      )
      .all(site, sinceIso) as Array<{ day: string; views: number; visitors: number }>;
    return {
      site,
      views: Number(totals.views || 0),
      clicks: Number(totals.clicks || 0),
      visitors: Number(totals.visitors || 0),
      purchases: Number(totals.purchases || 0),
      days,
    };
  });
}

export function viewsForOwnerSince(ownerId: string, sinceIso: string) {
  const row = database()
    .prepare(
      `SELECT SUM(CASE WHEN event IN ('page_view', 'impression') THEN 1 ELSE 0 END) AS views
       FROM analytics_events
       WHERE owner_id = ? AND created_at >= ?`,
    )
    .get(ownerId, sinceIso) as { views?: number | null };
  return Number(row.views || 0);
}

export function usageChargeUsd(views: number, member: boolean) {
  if (!member) return 0;
  const extra = Math.max(0, views - PRICES.includedViewsPerMonth);
  if (!extra) return 0;
  return (extra / 1000) * PRICES.overagePerThousandUsd;
}

export function saveShopOrder(order: {
  id: string;
  projectId: string;
  site?: string;
  status: "pending" | "paid" | "demo";
  buyerEmail?: string;
  buyerName?: string;
  items: unknown;
  subtotalCents: number;
  feeCents: number;
  payoutCents: number;
  payoutEmail?: string;
  stripeSessionId?: string;
}) {
  database()
    .prepare(
      `INSERT INTO shop_orders (
         id, project_id, site, status, buyer_email, buyer_name, items_json,
         subtotal_cents, fee_cents, payout_cents, payout_email, stripe_session_id, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      order.id,
      order.projectId,
      order.site ?? null,
      order.status,
      order.buyerEmail ?? null,
      order.buyerName ?? null,
      JSON.stringify(order.items),
      order.subtotalCents,
      order.feeCents,
      order.payoutCents,
      order.payoutEmail ?? null,
      order.stripeSessionId ?? null,
      new Date().toISOString(),
    );
}

export function markShopOrderPaid(id: string) {
  database().prepare(`UPDATE shop_orders SET status = 'paid' WHERE id = ?`).run(id);
}

export function findShopOrderBySession(sessionId: string) {
  return database()
    .prepare(`SELECT id, project_id, site FROM shop_orders WHERE stripe_session_id = ?`)
    .get(sessionId) as { id: string; project_id: string; site: string | null } | undefined;
}
