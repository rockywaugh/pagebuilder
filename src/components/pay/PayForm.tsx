"use client";

import { useState } from "react";
import { PAYMENT_BRANDS, brandLabel, type PaymentBrand } from "@/lib/checkout";

export type PaySubmit = {
  brand: PaymentBrand;
  last4?: string;
  label: string;
  email?: string;
  name?: string;
};

export function PayForm({
  title,
  summary,
  note,
  submitLabel = "Continue to Stripe",
  onSubmit,
}: {
  title: string;
  summary: string;
  note?: string;
  submitLabel?: string;
  onSubmit: (method: PaySubmit) => Promise<void> | void;
}) {
  const [brand, setBrand] = useState<PaymentBrand>("visa");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await onSubmit({
        brand,
        label: brandLabel(brand),
        email: email.trim() || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment could not be started.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4" noValidate>
      <div>
        <p className="serif text-xl leading-7">{title}</p>
        <p className="mt-2 text-sm leading-6 text-ink-soft">{summary}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {PAYMENT_BRANDS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setBrand(item.id)}
            className={`px-3 py-2 text-left text-xs ${
              brand === item.id ? "bg-ink text-[var(--paper)]" : "border border-ink/15"
            }`}
          >
            {item.title}
          </button>
        ))}
      </div>
      <label className="block text-xs uppercase tracking-[0.16em] text-muted">
        Receipt email
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-2 w-full border border-ink/15 bg-paper px-3 py-2 text-sm normal-case tracking-normal text-ink"
          autoComplete="email"
        />
      </label>
      {note ? <p className="text-xs leading-5 text-muted">{note}</p> : null}
      {error ? <p className="text-xs text-clay">{error}</p> : null}
      <button
        type="submit"
        disabled={busy}
        className="bg-ink px-4 py-2 text-sm text-[var(--paper)] disabled:opacity-40"
      >
        {busy ? "Working…" : submitLabel}
      </button>
    </form>
  );
}
