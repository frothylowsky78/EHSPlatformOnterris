"use client";

import { useActionState } from "react";
import { signIn } from "./actions";
import { Logo } from "@/components/Logo";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(signIn, null);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <div className="card w-full max-w-sm p-8">
        <div className="mb-6">
          <Logo variant="positive" width={150} />
          <h1 className="mt-4 text-base font-semibold text-slate-900">
            EHS Platform
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Sign in to your EHS workspace.
          </p>
        </div>

        <form action={formAction} className="space-y-4">
          <div>
            <label className="field-label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              className="field-input"
              placeholder="you@company.com"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className="field-input"
            />
          </div>

          {state?.error && (
            <p className="text-sm text-red-600" role="alert">
              {state.error}
            </p>
          )}

          <button type="submit" className="btn-primary w-full" disabled={pending}>
            {pending ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-xs text-slate-400">
          Demo credentials are printed by <code>npm run seed</code> (see
          docs/HANDOFF.md).
        </p>
        <p className="mt-4 border-t border-slate-100 pt-3 text-xs font-medium text-dot-600">
          For Planet &amp; Progress
        </p>
      </div>
    </main>
  );
}
