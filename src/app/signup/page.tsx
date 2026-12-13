"use client";

import { useRouter } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthForm";
import { Nav } from "@/components/Nav";

export default function SignupPage() {
  const router = useRouter();
  return (
    <div className="min-h-full">
      <Nav />
      <main className="mx-auto max-w-md px-6 py-16">
        <p className="text-xs uppercase tracking-[0.2em] text-muted">Members</p>
        <h1 className="serif mt-3 text-4xl">Create a PageBuilder account</h1>
        <p className="mt-3 text-sm leading-6 text-ink-soft">
          Continue with Google or Apple to use a stored account, or create one with email.
        </p>
        <div className="mt-8">
          <AuthForm
            initialMode="register"
            lockMode
            onVerified={(email) => router.push(`/login?created=1&email=${encodeURIComponent(email)}`)}
          />
        </div>
      </main>
    </div>
  );
}
