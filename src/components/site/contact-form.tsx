"use client";
import { useState, type FormEvent } from "react";
import { post } from "@/lib/http";

const field = "h-12 w-full rounded-xl border border-brand-950/15 bg-white px-4 text-sm placeholder:text-slate-400 focus:border-brand-600";

export function ContactForm() {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!/^[6-9]\d{9}$/.test(v.phone?.trim() ?? "")) return setError("Enter a 10-digit Indian mobile number");
    setState("busy"); setError("");
    try { await post("/api/enquiry", v); setState("done"); }
    catch (err) { setError((err as Error).message); setState("idle"); }
  };
  if (state === "done") return <p role="status" className="rounded-2xl bg-brand-50 p-6 text-brand-900">Thank you. We have your request and will call you to arrange a walkthrough.</p>;
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2" noValidate>
      <label className="text-sm font-medium">Your name<input name="name" required minLength={2} maxLength={120} autoComplete="name" className={`${field} mt-1`} /></label>
      <label className="text-sm font-medium">Mobile number<input name="phone" required inputMode="numeric" maxLength={10} autoComplete="tel-national" className={`${field} mt-1`} /></label>
      <label className="text-sm font-medium">Clinic or hospital<input name="clinic" maxLength={150} className={`${field} mt-1`} /></label>
      <label className="text-sm font-medium">City<input name="city" maxLength={80} className={`${field} mt-1`} /></label>
      <label className="text-sm font-medium sm:col-span-2">Email (optional)<input name="email" type="email" maxLength={150} className={`${field} mt-1`} /></label>
      <label className="text-sm font-medium sm:col-span-2">What would you like to improve?<textarea name="message" maxLength={2000} rows={3} className={`${field} mt-1 h-auto py-3`} /></label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      <p className="text-xs text-slate-500 sm:col-span-2">Please do not enter patient details here.</p>
      <button type="submit" disabled={state === "busy"} className="inline-flex h-12 items-center justify-center rounded-full bg-[#f4b942] px-7 text-sm font-semibold text-brand-950 hover:bg-[#ffca5c] disabled:opacity-60 sm:col-span-2 sm:w-fit">{state === "busy" ? "Sending…" : "Request a walkthrough"}</button>
    </form>
  );
}
