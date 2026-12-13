"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Nav } from "@/components/Nav";

type PageRow = {
  id: string;
  name: string;
  updatedAt: string;
  exportUnlocked: boolean;
  publishedSlug?: string | null;
};

type Account = {
  user: {
    email: string;
    membership: boolean;
    membershipUntil: string | null;
    hostedLogin?: boolean;
    hostedCheckout?: boolean;
    deployPlan?: boolean;
    stripeCustomerId?: string | null;
  } | null;
  pages: PageRow[];
  project: { entitlements: { exportUnlocked: boolean; membership: boolean; hostedLogin?: boolean } };
};

type Analytics = {
  includedViews: number;
  overagePerThousandUsd: number;
  checkoutFeeRate: number;
  viewsThisMonth: number;
  overageUsd: number;
  sites: Array<{
    site: string;
    views: number;
    clicks: number;
    visitors: number;
    purchases: number;
  }>;
};

export default function AccountPage() {
  const [account, setAccount] = useState<Account | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [note, setNote] = useState("");

  async function load() {
    const response = await fetch("/api/me");
    setAccount(await response.json());
    const stats = await fetch("/api/analytics");
    if (stats.ok) setAnalytics(await stats.json());
  }

  useEffect(() => {
    void load();
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  async function anotherPage() {
    const response = await fetch("/api/pages", { method: "POST" });
    const data = await response.json();
    if (!response.ok) {
      setNote(data.error || "Could not start another page.");
      return;
    }
    window.location.href = "/studio";
  }

  async function publish() {
    const response = await fetch("/api/deploy", { method: "POST" });
    const data = await response.json();
    if (!response.ok) {
      setNote(data.error || "Publish requires a membership.");
      return;
    }
    setNote(`Published at ${data.url}${data.loginUrl ? ` · login ${data.loginUrl}` : ""}`);
  }

  async function openPage(id: string) {
    await fetch("/api/pages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: id }),
    });
    window.location.href = "/studio";
  }

  async function manageBilling() {
    const response = await fetch("/api/billing/portal", { method: "POST" });
    const data = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
    if (data.url) {
      window.location.href = data.url;
      return;
    }
    setNote(data.error || "Start a membership to manage billing.");
  }

  return (
    <div className="min-h-full">
      <Nav />
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="serif text-4xl">Account</h1>
        {!account?.user ? (
          <p className="mt-4 text-sm text-ink-soft">
            You are composing as a guest.{" "}
            <Link href="/login" className="underline">
              Create an account
            </Link>{" "}
            to unlock files.
          </p>
        ) : (
          <div className="mt-4 text-sm text-ink-soft">
            <p>{account.user.email}</p>
            <p className="mt-1">
              {account.user.membership
                ? `Membership active${account.user.membershipUntil ? ` until ${new Date(account.user.membershipUntil).toLocaleDateString()}` : ""}`
                : "No membership — first page only"}
              {account.user.hostedLogin ? " · hosted login" : ""}
              {account.user.hostedCheckout ? " · hosted checkout" : ""}
              {account.user.deployPlan ? " · two-page deploy" : ""}
            </p>
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/studio" className="bg-ink px-4 py-2 text-sm text-[var(--paper)]">
            Back to studio
          </Link>
          {account?.project.entitlements.exportUnlocked ? (
            <a href="/api/export" className="border border-ink/15 px-4 py-2 text-sm">
              Download current page
            </a>
          ) : null}
          <button type="button" onClick={() => void anotherPage()} className="border border-ink/15 px-4 py-2 text-sm">
            New page
          </button>
          <button type="button" onClick={() => void publish()} className="border border-ink/15 px-4 py-2 text-sm">
            Publish
          </button>
          {account?.user ? (
            <button type="button" onClick={() => void manageBilling()} className="border border-ink/15 px-4 py-2 text-sm">
              Manage billing
            </button>
          ) : null}
          {account?.user ? (
            <button type="button" onClick={() => void logout()} className="px-4 py-2 text-sm text-muted">
              Sign out
            </button>
          ) : null}
        </div>

        {note ? <p className="mt-4 text-sm text-clay">{note}</p> : null}

        {account?.user ? (
          <>
            <h2 className="serif mt-12 text-2xl">Activity</h2>
            <p className="mt-2 text-sm leading-6 text-ink-soft">
              Visitor activity on your live pages is metered — no ads. Membership includes{" "}
              {analytics?.includedViews.toLocaleString() ?? "10,000"} views / month. Extra views are $
              {analytics?.overagePerThousandUsd ?? 2} per thousand. Shop sales keep a{" "}
              {Math.round((analytics?.checkoutFeeRate ?? 0.1) * 100)}% platform fee.
            </p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <article className="border border-ink/10 p-4">
                <p className="text-xs uppercase tracking-[0.16em] text-muted">Views this month</p>
                <p className="mt-2 text-2xl">{analytics?.viewsThisMonth ?? 0}</p>
              </article>
              <article className="border border-ink/10 p-4">
                <p className="text-xs uppercase tracking-[0.16em] text-muted">Included</p>
                <p className="mt-2 text-2xl">{analytics?.includedViews.toLocaleString() ?? "—"}</p>
              </article>
              <article className="border border-ink/10 p-4">
                <p className="text-xs uppercase tracking-[0.16em] text-muted">Overage</p>
                <p className="mt-2 text-2xl">${(analytics?.overageUsd ?? 0).toFixed(2)}</p>
              </article>
            </div>
            <ul className="mt-6 divide-y divide-ink/10 border border-ink/10">
              {(analytics?.sites || []).map((row) => (
                <li key={row.site} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <span>/{row.site}</span>
                  <span className="text-muted">
                    {row.views} views · {row.visitors} visitors · {row.clicks} clicks · {row.purchases} orders
                  </span>
                </li>
              ))}
              {!analytics?.sites.length ? (
                <li className="px-4 py-3 text-sm text-muted">Publish a page to see live visitor activity.</li>
              ) : null}
            </ul>
          </>
        ) : null}

        <h2 className="serif mt-12 text-2xl">Pages</h2>
        <ul className="mt-4 divide-y divide-ink/10 border border-ink/10">
          {(account?.pages || []).map((page) => (
            <li key={page.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <span>
                {page.name}
                {page.publishedSlug ? <span className="ml-2 text-muted">/{page.publishedSlug}</span> : null}
              </span>
              <button type="button" className="text-muted" onClick={() => void openPage(page.id)}>
                Open
              </button>
            </li>
          ))}
          {!account?.pages?.length ? (
            <li className="px-4 py-3 text-sm text-muted">The page you are composing lives in the studio.</li>
          ) : null}
        </ul>
      </main>
    </div>
  );
}
