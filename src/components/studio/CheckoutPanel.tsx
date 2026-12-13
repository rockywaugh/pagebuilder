"use client";

import { useEffect, useRef, useState } from "react";
import { AuthForm } from "@/components/auth/AuthForm";
import { BillingGate } from "./BillingGate";
import { YourPagesButton } from "./YourPagesButton";
import { PRICES } from "@/lib/config";
import { previousStep } from "@/lib/guide";
import type { PublicProject } from "@/lib/public-project";

export function CheckoutPanel({
  project,
  onProject,
  signedIn,
  onAuth,
  showYourPages = false,
  openingPages = false,
  onYourPages,
}: {
  project: PublicProject;
  onProject: (project: PublicProject) => void;
  signedIn: boolean;
  onAuth: () => Promise<void> | void;
  showYourPages?: boolean;
  openingPages?: boolean;
  onYourPages?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [payoutEmail, setPayoutEmail] = useState(project.payoutEmail || "");
  const [gate, setGate] = useState<"auth" | "membership" | "checkout" | "payout" | "card" | null>(null);
  const pending = useRef<"none" | "hosted" | null>(project.checkoutFeature);
  const retriedPay = useRef(false);
  const feePercent = Math.round(PRICES.checkoutFeeRate * 100);

  async function choose(feature: "none" | "hosted", force = false) {
    if (busy && !force) return;
    pending.current = feature;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/checkout-feature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feature, payoutEmail }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        project?: PublicProject;
        needsAuth?: boolean;
        needsMembership?: boolean;
        needsHostedCheckout?: boolean;
        needsPayout?: boolean;
        needsPaymentMethod?: boolean;
      };
      if (data.project) onProject(data.project);
      if (!response.ok) {
        setError(data.error || "Could not save that choice.");
        return;
      }
      if (data.needsAuth) setGate("auth");
      else if (data.needsPayout) setGate("payout");
      else if (data.needsMembership) setGate("membership");
      else if (data.needsPaymentMethod) setGate("card");
      else if (data.needsHostedCheckout) setGate("checkout");
      else setGate(null);
    } catch {
      setError("Could not save that choice.");
    } finally {
      setBusy(false);
    }
  }

  async function pay(kind: "membership" | "hostedCheckout") {
    setBusy(true);
    setError("");
    const live = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, returnTo: "/studio" }),
    });
    const liveData = await live.json();
    if (live.ok && liveData.url) {
      window.location.href = liveData.url;
      return;
    }
    if (live.status === 401) {
      setGate("auth");
      setBusy(false);
      return;
    }
    const demo = await fetch("/api/checkout/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind }),
    });
    const demoData = await demo.json();
    setBusy(false);
    if (!demo.ok) {
      setError(demoData.error || liveData.error || "Checkout failed.");
      return;
    }
    await onAuth();
    if (pending.current === "hosted") void choose("hosted", true);
  }

  async function goBack() {
    if (busy) return;
    setBusy(true);
    const prior = previousStep("checkout", project.pattern?.id) || "access";
    const response = await fetch("/api/step", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step: prior }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(data.error || "Could not go back.");
      return;
    }
    onProject(data.project);
  }

  useEffect(() => {
    const paid = new URLSearchParams(window.location.search).get("paid");
    if (!paid || retriedPay.current) return;
    retriedPay.current = true;
    window.history.replaceState({}, "", "/studio");
    if (pending.current === "hosted") void choose("hosted", true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="order-2 flex min-h-0 min-w-0 flex-1 flex-col border-ink/10 bg-paper sm:order-1 sm:w-[42%] sm:max-w-[460px] sm:min-w-[280px] sm:flex-none sm:shrink-0 sm:border-r">
      <div className="min-h-0 flex-1 space-y-5 overflow-auto px-4 py-4">
        <YourPagesButton
          visible={showYourPages}
          busy={openingPages}
          onClick={() => onYourPages?.()}
        />
        <article className="mr-6">
          <p className="mb-1 text-[10px] uppercase tracking-[0.16em] text-muted">PageBuilder</p>
          <p className="serif text-xl leading-7">Add checkout to this page?</p>
          <p className="mt-3 text-sm leading-6 text-ink-soft">
            PageBuilder can take payments for items on this page. The service needs a membership, a live deploy on
            PageBuilder, and an extra ${PRICES.hostedCheckoutUsd}/month — the same as hosted login, no matter how many
            pages you have, as long as one of them uses checkout.
          </p>
          <p className="mt-3 text-sm leading-6 text-ink-soft">
            PageBuilder takes {feePercent}% of each purchase. Orders are emailed to you. PageBuilder is not
            responsible for shipping.
          </p>
        </article>
        <label className="block text-xs uppercase tracking-[0.16em] text-muted">
          Account that should receive payouts
          <input
            type="email"
            value={payoutEmail}
            onChange={(event) => setPayoutEmail(event.target.value)}
            placeholder="payments@yourstudio.com"
            className="mt-2 w-full border border-ink/15 bg-paper px-3 py-2 text-sm normal-case tracking-normal text-ink"
          />
        </label>
        <div className="grid gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void choose("none")}
            className={`px-4 py-3 text-left ${
              pending.current === "none" ? "bg-ink text-[var(--paper)]" : "border border-ink/15 hover:border-ink/40"
            }`}
          >
            <p className="text-sm font-medium">No checkout</p>
            <p className={`mt-1 text-xs leading-5 ${pending.current === "none" ? "text-[var(--paper)]/80" : "text-muted"}`}>
              Visitors can browse. Prices and a cart stay off.
            </p>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void choose("hosted")}
            className={`px-4 py-3 text-left ${
              pending.current === "hosted" ? "bg-ink text-[var(--paper)]" : "border border-ink/15 hover:border-ink/40"
            }`}
          >
            <p className="text-sm font-medium">PageBuilder checkout services</p>
            <p className={`mt-1 text-xs leading-5 ${pending.current === "hosted" ? "text-[var(--paper)]/80" : "text-muted"}`}>
              Membership plus ${PRICES.hostedCheckoutUsd}/month. {feePercent}% of each sale. Deploy on PageBuilder.
            </p>
          </button>
        </div>
        {signedIn ? (
          <BillingGate
            hasPaymentMethod={project.entitlements.hasPaymentMethod}
            paymentMethodLabel={project.paymentMethodLabel}
            chargeNote={`This checkout add-on is ${PRICES.hostedCheckoutUsd}/month.`}
            onSaved={async () => {
              await onAuth();
              if (pending.current === "hosted") void choose("hosted", true);
            }}
          />
        ) : null}
        {gate === "auth" && !signedIn ? (
          <div className="border border-ink/10 p-4">
            <p className="text-sm">Create a PageBuilder account. Membership is required for checkout services.</p>
            <div className="mt-4">
              <AuthForm
                onDone={() => {
                  void (async () => {
                    await onAuth();
                    if (pending.current === "hosted") void choose("hosted", true);
                  })();
                }}
              />
            </div>
          </div>
        ) : null}
        {gate === "payout" ? (
          <p className="text-sm text-clay">Enter the account email that should receive purchase orders.</p>
        ) : null}
        {gate === "membership" ? (
          <div className="border border-ink/10 p-4">
            <p className="text-sm">A membership (${PRICES.membershipUsd}/mo) is required before checkout services.</p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void pay("membership")}
              className="mt-4 bg-ink px-4 py-2 text-sm text-[var(--paper)] disabled:opacity-40"
            >
              Start membership
            </button>
          </div>
        ) : null}
        {gate === "checkout" ? (
          <div className="border border-ink/10 p-4">
            <p className="text-sm">
              Checkout services are ${PRICES.hostedCheckoutUsd}/month on top of membership, for the whole account.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void pay("hostedCheckout")}
              className="mt-4 bg-ink px-4 py-2 text-sm text-[var(--paper)] disabled:opacity-40"
            >
              Add checkout services
            </button>
          </div>
        ) : null}
        {error ? <p className="text-xs text-clay">{error}</p> : null}
      </div>
      <div className="border-t border-ink/10 px-4 py-4">
        <p className="mb-2 text-[10px] uppercase tracking-[0.18em] text-muted">Checkout</p>
        <div className="flex justify-between gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void goBack()}
            className="border border-ink/20 px-4 py-2 text-sm disabled:opacity-40"
          >
            Back
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void choose("none")}
            className="bg-ink px-4 py-2 text-sm text-[var(--paper)] disabled:opacity-40"
          >
            {busy ? "Working…" : "Skip"}
          </button>
        </div>
      </div>
    </section>
  );
}
