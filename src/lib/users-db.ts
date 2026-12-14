import { timingSafeEqual } from "node:crypto";
import { chmodSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { dataDir } from "./data-dir";
import { newId } from "./sanitize";
import type { SavedPaymentMethod, UserRecord } from "./types";

const ROOT = dataDir();
const DB_PATH = path.join(ROOT, "accounts.sqlite");
const LEGACY_USERS = path.join(ROOT, "users.json");

type UserRow = {
  id: string;
  email: string;
  password_hash: string;
  created_at: string;
  membership: number;
  membership_until: string | null;
  hosted_login: number;
  hosted_login_until: string | null;
  hosted_checkout?: number;
  hosted_checkout_until?: string | null;
  deploy_plan: number;
  deploy_plan_until: string | null;
  stripe_customer_id: string | null;
  stripe_subs?: string | null;
  first_name?: string | null;
  oauth_provider?: string | null;
  oauth_google_sub?: string | null;
  oauth_apple_sub?: string | null;
  payout_email?: string | null;
  payment_method?: string | null;
};

type PendingRow = {
  email: string;
  password_hash: string;
  code_hash: string;
  expires_at: string;
  attempts: number;
  created_at: string;
};

let db: DatabaseSync | null = null;

function database() {
  if (db) return db;
  mkdirSync(ROOT, { recursive: true });
  const next = new DatabaseSync(DB_PATH);
  next.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      membership INTEGER NOT NULL DEFAULT 0,
      membership_until TEXT,
      hosted_login INTEGER NOT NULL DEFAULT 0,
      hosted_login_until TEXT,
      deploy_plan INTEGER NOT NULL DEFAULT 0,
      deploy_plan_until TEXT,
      stripe_customer_id TEXT
    );
    CREATE TABLE IF NOT EXISTS pending_signups (
      email TEXT PRIMARY KEY,
      password_hash TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);
  for (const statement of [
    "ALTER TABLE users ADD COLUMN hosted_checkout INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN hosted_checkout_until TEXT",
    "ALTER TABLE users ADD COLUMN first_name TEXT",
    "ALTER TABLE users ADD COLUMN oauth_provider TEXT",
    "ALTER TABLE users ADD COLUMN oauth_google_sub TEXT",
    "ALTER TABLE users ADD COLUMN oauth_apple_sub TEXT",
    "ALTER TABLE users ADD COLUMN payout_email TEXT",
    "ALTER TABLE users ADD COLUMN payment_method TEXT",
    "ALTER TABLE users ADD COLUMN stripe_subs TEXT",
  ]) {
    try {
      next.exec(statement);
    } catch {
      // Column already exists on later boots.
    }
  }
  try {
    chmodSync(DB_PATH, 0o600);
  } catch {
    // The file mode is best-effort on platforms that ignore it.
  }
  importLegacyUsers(next);
  db = next;
  return next;
}

function importLegacyUsers(next: DatabaseSync) {
  let raw: string;
  try {
    raw = readFileSync(LEGACY_USERS, "utf8");
  } catch {
    return;
  }
  let users: UserRecord[];
  try {
    const parsed = JSON.parse(raw) as UserRecord[];
    if (!Array.isArray(parsed)) return;
    users = parsed;
  } catch {
    return;
  }
  const insert = next.prepare(`
    INSERT INTO users (
      id, email, password_hash, created_at, membership, membership_until,
      hosted_login, hosted_login_until, deploy_plan, deploy_plan_until, stripe_customer_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(email) DO NOTHING
  `);
  next.exec("BEGIN");
  try {
    for (const user of users) {
      if (!user?.id || !user.email || !user.passwordHash) continue;
      insert.run(
        user.id,
        user.email.toLowerCase(),
        user.passwordHash,
        user.createdAt || new Date().toISOString(),
        user.membership ? 1 : 0,
        user.membershipUntil,
        user.hostedLogin ? 1 : 0,
        user.hostedLoginUntil ?? null,
        user.deployPlan ? 1 : 0,
        user.deployPlanUntil ?? null,
        user.stripeCustomerId ?? null,
      );
    }
    next.exec("COMMIT");
  } catch (error) {
    next.exec("ROLLBACK");
    throw error;
  }
  renameSync(LEGACY_USERS, `${LEGACY_USERS}.imported`);
}

function parseStripeSubs(raw?: string | null): UserRecord["stripeSubs"] {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as UserRecord["stripeSubs"];
    if (!parsed || typeof parsed !== "object") return undefined;
    return parsed;
  } catch {
    return undefined;
  }
}

function parsePaymentMethod(raw?: string | null): SavedPaymentMethod | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SavedPaymentMethod;
    if (!parsed?.id || !parsed.brand || !parsed.label) return null;
    return parsed;
  } catch {
    return null;
  }
}

function toUser(row: UserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
    membership: row.membership === 1,
    membershipUntil: row.membership_until,
    hostedLogin: row.hosted_login === 1,
    hostedLoginUntil: row.hosted_login_until,
    hostedCheckout: row.hosted_checkout === 1,
    hostedCheckoutUntil: row.hosted_checkout_until ?? null,
    deployPlan: row.deploy_plan === 1,
    deployPlanUntil: row.deploy_plan_until,
    stripeCustomerId: row.stripe_customer_id ?? undefined,
    stripeSubs: parseStripeSubs(row.stripe_subs),
    firstName: row.first_name ?? undefined,
    oauthProvider:
      row.oauth_provider === "google" || row.oauth_provider === "apple" || row.oauth_provider === "password"
        ? row.oauth_provider
        : undefined,
    oauthGoogleSub: row.oauth_google_sub ?? undefined,
    oauthAppleSub: row.oauth_apple_sub ?? undefined,
    payoutEmail: row.payout_email ?? undefined,
    paymentMethod: parsePaymentMethod(row.payment_method),
  };
}

export function getUserByEmail(email: string): UserRecord | null {
  const row = database().prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase()) as
    | UserRow
    | undefined;
  return row ? toUser(row) : null;
}

export function getUserById(id: string): UserRecord | null {
  const row = database().prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  return row ? toUser(row) : null;
}

export function getUserByStripeCustomer(customerId: string): UserRecord | null {
  const value = customerId.trim();
  if (!value) return null;
  const row = database().prepare("SELECT * FROM users WHERE stripe_customer_id = ?").get(value) as
    | UserRow
    | undefined;
  return row ? toUser(row) : null;
}

export function getUserByOauth(provider: "google" | "apple", subject: string): UserRecord | null {
  const value = subject.trim();
  if (!value) return null;
  const sql =
    provider === "google"
      ? "SELECT * FROM users WHERE oauth_google_sub = ?"
      : "SELECT * FROM users WHERE oauth_apple_sub = ?";
  const row = database().prepare(sql).get(value) as UserRow | undefined;
  return row ? toUser(row) : null;
}

export function upsertUser(user: UserRecord) {
  database()
    .prepare(`
      INSERT INTO users (
        id, email, password_hash, created_at, membership, membership_until,
        hosted_login, hosted_login_until, hosted_checkout, hosted_checkout_until,
        deploy_plan, deploy_plan_until, stripe_customer_id, stripe_subs, first_name, oauth_provider,
        oauth_google_sub, oauth_apple_sub, payout_email, payment_method
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        email = excluded.email,
        password_hash = excluded.password_hash,
        created_at = excluded.created_at,
        membership = excluded.membership,
        membership_until = excluded.membership_until,
        hosted_login = excluded.hosted_login,
        hosted_login_until = excluded.hosted_login_until,
        hosted_checkout = excluded.hosted_checkout,
        hosted_checkout_until = excluded.hosted_checkout_until,
        deploy_plan = excluded.deploy_plan,
        deploy_plan_until = excluded.deploy_plan_until,
        stripe_customer_id = excluded.stripe_customer_id,
        stripe_subs = excluded.stripe_subs,
        first_name = excluded.first_name,
        oauth_provider = excluded.oauth_provider,
        oauth_google_sub = excluded.oauth_google_sub,
        oauth_apple_sub = excluded.oauth_apple_sub,
        payout_email = excluded.payout_email,
        payment_method = excluded.payment_method
    `)
    .run(
      user.id,
      user.email.toLowerCase(),
      user.passwordHash,
      user.createdAt,
      user.membership ? 1 : 0,
      user.membershipUntil,
      user.hostedLogin ? 1 : 0,
      user.hostedLoginUntil ?? null,
      user.hostedCheckout ? 1 : 0,
      user.hostedCheckoutUntil ?? null,
      user.deployPlan ? 1 : 0,
      user.deployPlanUntil ?? null,
      user.stripeCustomerId ?? null,
      user.stripeSubs ? JSON.stringify(user.stripeSubs) : null,
      user.firstName ?? null,
      user.oauthProvider ?? null,
      user.oauthGoogleSub ?? null,
      user.oauthAppleSub ?? null,
      user.payoutEmail ?? null,
      user.paymentMethod ? JSON.stringify(user.paymentMethod) : null,
    );
}

export function savePendingSignup(input: {
  email: string;
  passwordHash: string;
  codeHash: string;
  expiresAt: string;
}) {
  const existing = database()
    .prepare("SELECT created_at FROM pending_signups WHERE email = ?")
    .get(input.email) as { created_at: string } | undefined;
  if (existing && Date.now() - new Date(existing.created_at).getTime() < 20_000) {
    return { ok: false as const, error: "Wait a moment before requesting another code." };
  }
  database()
    .prepare(`
      INSERT INTO pending_signups (email, password_hash, code_hash, expires_at, attempts, created_at)
      VALUES (?, ?, ?, ?, 0, ?)
      ON CONFLICT(email) DO UPDATE SET
        password_hash = excluded.password_hash,
        code_hash = excluded.code_hash,
        expires_at = excluded.expires_at,
        attempts = 0,
        created_at = excluded.created_at
    `)
    .run(input.email, input.passwordHash, input.codeHash, input.expiresAt, new Date().toISOString());
  return { ok: true as const };
}

export function confirmPendingSignup(email: string, codeHash: string): { ok: true } | { ok: false; error: string } {
  const next = database();
  next.exec("BEGIN IMMEDIATE");
  try {
    const row = next.prepare("SELECT * FROM pending_signups WHERE email = ?").get(email) as PendingRow | undefined;
    if (!row) {
      next.exec("ROLLBACK");
      return { ok: false, error: "That code is not valid. Start sign-up again." };
    }
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      next.prepare("DELETE FROM pending_signups WHERE email = ?").run(email);
      next.exec("COMMIT");
      return { ok: false, error: "That code has expired. Start sign-up again." };
    }
    if (row.attempts >= 5) {
      next.prepare("DELETE FROM pending_signups WHERE email = ?").run(email);
      next.exec("COMMIT");
      return { ok: false, error: "Too many incorrect codes. Start sign-up again." };
    }
    const stored = Buffer.from(row.code_hash);
    const given = Buffer.from(codeHash);
    const match = stored.length === given.length && timingSafeEqual(stored, given);
    if (!match) {
      const attempts = row.attempts + 1;
      if (attempts >= 5) next.prepare("DELETE FROM pending_signups WHERE email = ?").run(email);
      else next.prepare("UPDATE pending_signups SET attempts = ? WHERE email = ?").run(attempts, email);
      next.exec("COMMIT");
      return {
        ok: false,
        error: attempts >= 5 ? "Too many incorrect codes. Start sign-up again." : "That code is incorrect.",
      };
    }

    const now = new Date().toISOString();
    next
      .prepare(`
        INSERT INTO users (
          id, email, password_hash, created_at, membership, membership_until,
          hosted_login, hosted_login_until, deploy_plan, deploy_plan_until, stripe_customer_id
        ) VALUES (?, ?, ?, ?, 0, NULL, 0, NULL, 0, NULL, NULL)
      `)
      .run(newId("usr"), email, row.password_hash, now);
    next.prepare("DELETE FROM pending_signups WHERE email = ?").run(email);
    next.exec("COMMIT");
    return { ok: true };
  } catch (error) {
    next.exec("ROLLBACK");
    throw error;
  }
}
