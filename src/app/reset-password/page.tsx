"use client";
// Landing page for invitation and password-reset email links.
import Link from "next/link";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui";
import { Form } from "@/components/form";
import { post } from "@/lib/http";

export default function ResetPassword() {
  const [token, setToken] = useState<string | null>(null);
  const [forced, setForced] = useState(false);
  const [state, setState] = useState<{ done?: boolean; error?: string }>({});
  useEffect(() => {
    const isForced = new URLSearchParams(window.location.search).has("forced");
    setForced(isForced);
    if (isForced) setToken("forced");
    else setToken((t) => t ?? new URLSearchParams(window.location.hash.slice(1)).get("access_token") ?? "");
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname); // keep the token out of history
  }, []);
  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-950 p-4">
      <Card className="w-full max-w-md">
        <h1 className="mb-4 text-xl font-semibold">{forced ? "Choose your own password" : "Set your password"}</h1>
        {forced && <p className="mb-3 text-sm text-slate-600">You signed in with a temporary password. Choose a new one to continue.</p>}
        {state.done ? <p className="text-sm">Password saved. <Link href="/login" className="font-medium text-brand-700 underline">Sign in</Link></p>
          : token === "" ? <p className="text-sm">Open this page from the link in your email. <Link href="/login" className="text-brand-700 underline">Request a new link</Link></p>
          : <Form submit="Save password" fields={[{ name: "password", label: "New password", type: "password", full: true }, { name: "confirm", label: "Confirm password", type: "password", full: true }]}
              check={(v): Record<string, string> => v.password.length < 8 ? { password: "Use at least 8 characters" } : v.password !== v.confirm ? { confirm: "Passwords do not match" } : {}}
              onSubmit={async (v) => { try { await post("/api/auth", forced ? { action: "change-password", password: v.password } : { action: "set-password", token, password: v.password }); setState({ done: true }); } catch (e) { setState({ error: (e as Error).message }); } }} />}
        {state.error && <p role="alert" className="mt-3 text-sm text-red-600">{state.error}</p>}
      </Card>
    </main>
  );
}
