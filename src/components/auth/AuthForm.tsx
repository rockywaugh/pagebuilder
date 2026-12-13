"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { oauthErrorMessage } from "@/lib/oauth-errors";
import { signupIssues } from "@/lib/password";
import { PasswordField } from "./PasswordField";

export function AuthForm({
  onDone,
  onVerified,
  initialMode = "register",
  lockMode = false,
  initialEmail = "",
  notice = "",
}: {
  onDone?: () => void;
  onVerified?: (email: string) => void;
  initialMode?: "register" | "login";
  lockMode?: boolean;
  initialEmail?: string;
  notice?: string;
}) {
  const [mode, setMode] = useState<"register" | "login">(initialMode);
  const [step, setStep] = useState<"form" | "verify">("form");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState(notice);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(true);
  const pathname = usePathname();

  useEffect(() => {
    if (initialEmail) setEmail(initialEmail);
  }, [initialEmail]);

  useEffect(() => {
    if (notice) setMessage(notice);
  }, [notice]);

  useEffect(() => {
    const oauth = new URLSearchParams(window.location.search).get("oauth");
    const oauthNotice = oauthErrorMessage(oauth);
    if (oauthNotice) setErrors([oauthNotice]);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors([]);

    if (step === "verify") {
      const response = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = (await response.json()) as { error?: string; email?: string };
      setBusy(false);
      if (!response.ok) {
        setErrors([data.error || "Could not verify that code."]);
        return;
      }
      const verifiedEmail = data.email || email;
      if (onVerified) {
        onVerified(verifiedEmail);
        return;
      }
      setPassword("");
      setConfirm("");
      setCode("");
      setMode("login");
      setStep("form");
      setMessage("Account created. Sign in with your new account.");
      return;
    }

    if (mode === "register") {
      const issues = signupIssues({ email: email.trim().toLowerCase(), password, confirm });
      if (issues.length) {
        setBusy(false);
        setErrors(issues);
        return;
      }
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, confirm }),
      });
      const data = (await response.json()) as { error?: string; errors?: string[]; sent?: boolean };
      setBusy(false);
      if (!response.ok) {
        setErrors(data.errors?.length ? data.errors : [data.error || "Could not create the account."]);
        return;
      }
      setSent(data.sent !== false);
      setStep("verify");
      setMessage("");
      return;
    }

    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = (await response.json()) as { error?: string };
    setBusy(false);
    if (!response.ok) {
      setErrors([data.error || "Could not sign in."]);
      return;
    }
    onDone?.();
  }

  async function resend() {
    if (busy) return;
    setBusy(true);
    setErrors([]);
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, confirm }),
    });
    const data = (await response.json()) as { error?: string; errors?: string[]; sent?: boolean };
    setBusy(false);
    if (!response.ok) {
      setErrors(data.errors?.length ? data.errors : [data.error || "Could not send a new code."]);
      return;
    }
    setSent(data.sent !== false);
    setMessage("A new code is on its way.");
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4" noValidate>
      {message ? <p className="text-sm text-ink-soft">{message}</p> : null}
      {lockMode && mode === "register" && step === "form" ? (
        <p className="text-sm leading-6 text-ink-soft">
          To use email, choose a password, confirm it, then enter the code we send. After that you sign in with the new
          account.
        </p>
      ) : null}
      {!lockMode && step === "form" ? (
        <div className="flex gap-3 text-sm">
          <button
            type="button"
            className={mode === "register" ? "text-ink" : "text-muted"}
            onClick={() => {
              setMode("register");
              setErrors([]);
            }}
          >
            Create account
          </button>
          <button
            type="button"
            className={mode === "login" ? "text-ink" : "text-muted"}
            onClick={() => {
              setMode("login");
              setErrors([]);
            }}
          >
            Sign in
          </button>
        </div>
      ) : null}

      {step === "form" ? <OAuthButtons pathname={pathname} disabled={busy} /> : null}

      {errors.length ? (
        <ul className="space-y-1 text-sm text-clay">
          {errors.map((error, index) => (
            <li key={`${error}-${index}`}>{error}</li>
          ))}
        </ul>
      ) : null}

      {step === "verify" ? (
        <>
          <p className="text-sm leading-6 text-ink-soft">
            Enter the 6-digit code sent to <span className="text-ink">{email}</span>. It expires in 15 minutes.
            {sent
              ? ""
              : " Email delivery is not configured on this server yet, so the code was saved locally instead of sent."}
          </p>
          <label className="block text-xs uppercase tracking-[0.16em] text-muted">
            Verification code
            <input
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              className="mt-2 w-full border border-ink/15 bg-paper px-3 py-2 text-sm tracking-[0.3em] text-ink outline-none focus:border-ink/40"
              placeholder="000000"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="bg-ink px-4 py-2 text-sm text-[var(--paper)] disabled:opacity-50"
          >
            {busy ? "Checking…" : "Confirm code"}
          </button>
          <button type="button" disabled={busy} onClick={() => void resend()} className="text-left text-sm text-muted">
            Resend code
          </button>
        </>
      ) : (
        <>
          <label className="block text-xs uppercase tracking-[0.16em] text-muted">
            Email
            <input
              required
              type="email"
              autoComplete="email"
              placeholder="you@studio.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full border border-ink/15 bg-paper px-3 py-2 text-sm normal-case tracking-normal text-ink outline-none focus:border-ink/40"
            />
          </label>
          <PasswordField
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            placeholder={mode === "register" ? "At least 10 characters" : "Password"}
          />
          {mode === "register" ? (
            <>
              <PasswordField
                label="Confirm password"
                value={confirm}
                onChange={setConfirm}
                autoComplete="new-password"
                placeholder="Enter the password again"
              />
              <ul className="space-y-1 text-xs leading-5 text-muted">
                <li>At least 10 characters</li>
                <li>An uppercase and a lowercase letter</li>
                <li>A number and a symbol</li>
              </ul>
            </>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="bg-ink px-4 py-2 text-sm text-[var(--paper)] disabled:opacity-50"
          >
            {busy ? "Working…" : mode === "register" ? "Create account" : "Sign in"}
          </button>
        </>
      )}

      {lockMode && mode === "login" ? (
        <p className="text-sm text-muted">
          Need an account?{" "}
          <Link href="/signup" className="text-ink underline">
            Create one
          </Link>
        </p>
      ) : null}
      {lockMode && mode === "register" && step === "form" ? (
        <p className="text-sm text-muted">
          Already have an account?{" "}
          <Link href="/login" className="text-ink underline">
            Log in
          </Link>
        </p>
      ) : null}
    </form>
  );
}

function OAuthButtons({
  pathname,
  disabled,
}: {
  pathname: string | null;
  disabled?: boolean;
}) {
  const from = pathname || "/login";
  const next = from === "/login" || from === "/signup" ? "/account" : from;
  const query = `next=${encodeURIComponent(next)}&from=${encodeURIComponent(from)}`;

  return (
    <div className="space-y-2">
      <a
        href={`/api/auth/oauth/google?${query}`}
        aria-disabled={disabled}
        className={`flex items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-medium text-black ${
          disabled ? "pointer-events-none opacity-50" : ""
        }`}
      >
        <GoogleMark />
        Continue with Google
      </a>
      <a
        href={`/api/auth/oauth/apple?${query}`}
        aria-disabled={disabled}
        className={`flex items-center justify-center gap-2 rounded-full bg-black px-4 py-2.5 text-sm font-medium text-white ring-1 ring-white/15 ${
          disabled ? "pointer-events-none opacity-50" : ""
        }`}
      >
        <AppleMark />
        Continue with Apple
      </a>
      <div className="flex items-center gap-3 py-2">
        <span className="h-px flex-1 bg-ink/15" />
        <span className="text-xs uppercase tracking-[0.16em] text-muted">or email</span>
        <span className="h-px flex-1 bg-ink/15" />
      </div>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.5-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.1-3.5 5.6-6.6 7.1l6.3 5.3C37.3 38.3 44 33 44 24c0-1.3-.1-2.5-.4-3.5z"
      />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg width="14" height="16" viewBox="0 0 14 17" fill="currentColor" aria-hidden="true">
      <path d="M11.4 8.9c0-1.7 1.4-2.5 1.5-2.6-0.8-1.2-2.1-1.3-2.5-1.4-1.1-.1-2 .6-2.6.6-.6 0-1.4-.6-2.3-.6-1.2 0-2.3.7-2.9 1.7-1.3 2.2-.3 5.4 0.9 7.2.6.9 1.3 1.8 2.2 1.8.9 0 1.2-.6 2.3-.6s1.4.6 2.3.6c1 0 1.6-.9 2.2-1.8.7-1 1-2 1-2.1-.1 0-1.9-.7-1.9-2.8zM9.6 3.6c.5-.6.8-1.4.7-2.2-.7 0-1.6.5-2.1 1.1-.5.5-.9 1.4-.8 2.2.8.1 1.6-.4 2.2-1.1z" />
    </svg>
  );
}
