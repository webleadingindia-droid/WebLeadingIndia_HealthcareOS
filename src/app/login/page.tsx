"use client";
import Link from "next/link";
import { useState } from "react";
import { Button, Card } from "@/components/ui";
import { Form } from "@/components/form";
import { LIVE } from "@/lib/config";
import { post } from "@/lib/http";

export default function Login() {
  const [forgot, setForgot] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (body: object) => {
    setBusy(true); setMessage("");
    try {
      const res = await post("/api/auth", body);
      if (res.panel) window.location.assign(`/${res.panel}`);
      else setMessage("If that email has an account, a reset link is on its way.");
    } catch (e) { setMessage((e as Error).message); }
    setBusy(false);
  };
  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-950 p-4">
      <Card className="w-full max-w-md">
        <p className="text-xs font-semibold tracking-widest text-brand-700">WEB LEADING INDIA</p>
        <h1 className="mb-4 mt-1 text-xl font-semibold">{forgot ? "Reset your password" : "Sign in to Revenue OS"}</h1>
        {!LIVE ? <p className="text-sm text-slate-600">This is the demo build, so no sign-in is needed. <Link href="/#panels" className="font-medium text-brand-700 underline">Choose a role</Link>.</p> : <>
          <Form key={String(forgot)} submit={busy ? "Please wait…" : forgot ? "Send reset link" : "Sign in"}
            fields={[{ name: "email", label: "Email", type: "email", full: true }, ...(forgot ? [] : [{ name: "password", label: "Password", type: "password" as const, full: true }])]}
            onSubmit={(v) => { if (!busy) submit({ action: forgot ? "recover" : "login", ...v }); }} />
          {message && <p role="alert" className="mt-3 text-sm text-slate-700">{message}</p>}
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => { setForgot(!forgot); setMessage(""); }}>{forgot ? "Back to sign in" : "Forgot password?"}</Button>
        </>}
      </Card>
    </main>
  );
}
