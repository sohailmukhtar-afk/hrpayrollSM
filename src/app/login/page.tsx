"use client";

import { useActionState } from "react";
import { loginAction } from "@/actions/auth-actions";
import { Button, Input, Label, Card, CardContent } from "@/components/ui";
import { Building2 } from "lucide-react";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(loginAction, undefined);

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Building2 className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900">HR &amp; Payroll Suite</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in to manage your workforce</p>
        </div>

        <Card>
          <CardContent>
            <form action={formAction} className="space-y-4">
              <div>
                <Label htmlFor="email">Email address</Label>
                <Input id="email" name="email" type="email" placeholder="you@company.com" required autoFocus />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input id="password" name="password" type="password" placeholder="••••••••" required />
              </div>
              {state?.error && (
                <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">{state.error}</p>
              )}
              <Button type="submit" className="w-full" disabled={pending}>
                {pending ? "Signing in…" : "Sign in"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="mt-6 rounded-lg border border-slate-200 bg-white/70 p-4 text-xs text-slate-500">
          <p className="mb-1 font-medium text-slate-600">Demo accounts (password: Passw0rd!)</p>
          <ul className="space-y-0.5">
            <li>superadmin@demo.com — Platform Admin</li>
            <li>falcon.admin@demo.com — Company Admin</li>
            <li>hr@demo.com — HR Manager</li>
            <li>payroll@demo.com — Payroll Manager</li>
            <li>john.carter@demo.com — Employee</li>
            <li>multi@demo.com — Belongs to 2 companies</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
