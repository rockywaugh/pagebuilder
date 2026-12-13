"use client";

import { useState } from "react";

export function BillingGate({
  hasPaymentMethod,
  paymentMethodLabel,
  chargeNote,
  onSaved,
}: {
  hasPaymentMethod: boolean;
  paymentMethodLabel: string | null;
  chargeNote: string;
  onSaved: () => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function startStripe() {
    setError("");
    setBusy(true);
    const response = await fetch("/api/billing/method", { method: "POST" });
    const data = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
    setBusy(false);
    if (data.url) {
      window.location.href = data.url;
      return;
    }
    if (!response.ok) {
      setError(data.error || "Could not open Stripe.");
      return;
    }
    await onSaved();
  }

  if (hasPaymentMethod) {
    return (
      <p className="text-sm leading-6 text-ink-soft">
        {chargeNote} {paymentMethodLabel ? `Charged to ${paymentMethodLabel}.` : "Charged through Stripe on file."}
      </p>
    );
  }

  return (
    <div className="border border-ink/10 p-4">
      <p className="text-sm leading-6">
        Monthly charges run through Stripe Checkout — the same card rails Shopify uses. PageBuilder never stores a
        full card number.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void startStripe()}
        className="mt-4 bg-ink px-4 py-2 text-sm text-[var(--paper)] disabled:opacity-40"
      >
        {busy ? "Opening Stripe…" : "Add a payment method"}
      </button>
      {error ? <p className="mt-3 text-xs text-clay">{error}</p> : null}
    </div>
  );
}
