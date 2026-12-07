"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Card } from "@/components/ui";
import { Form } from "@/components/form";
import { LIVE } from "@/lib/config";
import { post } from "@/lib/http";

export default function Login() {
  const [forgot, setForgot] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [brand, setBrand] = useState<{ name: string; logo: string } | null>(null);
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("org");
    if (LIVE && code) post("/api/auth", { action: "brand", code }).then((r) => setBrand(r.brand)).catch(() => {});
  }, []);
  const submit = async (body: object) => {
    setBusy(true); setMessage("");
    try {
      const res = await post("/api/auth", body);
      if (res.mustChange) window.location.assign("/reset-password?forced=1");
      else if (res.panel) window.location.assign(`/${res.panel}`);
      else setMessage("If that email has an account, a reset link is on its way.");
    } catch (e) { setMessage((e as Error).message); }
    setBusy(false);
  };
  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-950 p-4">
      <Card className="w-full max-w-md">
        {brand?.logo && <img src={brand.logo} alt={`${brand.name} logo`} className="mb-3 max-h-14 max-w-48 object-contain" />}
        <p className="text-xs font-semibold tracking-widest text-brand-700">{brand ? brand.name.toUpperCase() : "WEB LEADING INDIA"}</p>
        <h1 className="mb-4 mt-1 text-xl font-semibold">{forgot ? "Reset your password" : brand ? "Staff sign-in" : "Sign in to Revenue OS"}</h1>
        {!LIVE ? <p className="text-sm text-slate-600">Sign-in is switched off in the sample-data view. <Link href="/demo" className="font-medium text-brand-700 underline">Open the sample app</Link>.</p> : <>
          <Form key={String(forgot)} submit={busy ? "Please wait…" : forgot ? "Send reset link" : "Sign in"}
            fields={[{ name: "email", label: "Email or login ID", full: true }, ...(forgot ? [] : [{ name: "password", label: "Password", type: "password" as const, full: true }])]}
            onSubmit={(v) => { if (!busy) submit({ action: forgot ? "recover" : "login", ...v }); }} />
          {message && <p role="alert" className="mt-3 text-sm text-slate-700">{message}</p>}
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => { setForgot(!forgot); setMessage(""); }}>{forgot ? "Back to sign in" : "Forgot password?"}</Button>
        </>}
      </Card>
    </main>
  );
}
