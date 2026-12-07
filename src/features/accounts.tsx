"use client";
// Adding people: either an email invitation, or a login ID with a temporary password that is shown once.
import { useState } from "react";
import { LuCopy } from "react-icons/lu";
import { useStore } from "@/lib/store";
import { Button, Details, Modal, Tabs } from "@/components/ui";
import { Form, type Field } from "@/components/form";

export interface NewPerson { name: string; email: string; role: string; branch?: string; orgId?: string; method: "email" | "password" }
export interface Credentials { who: string; loginId: string; password: string; link: string }

export const signInLink = (loginCode?: string) => `${window.location.origin}/login${loginCode ? `?org=${loginCode}` : ""}`;

export function CredentialsModal({ value, onClose }: { value: Credentials | null; onClose: () => void }) {
  const { toast } = useStore();
  if (!value) return null;
  const text = `Sign-in link: ${value.link}\nLogin ID: ${value.loginId}\nTemporary password: ${value.password}\nYou will be asked to set your own password at first sign-in.`;
  return (
    <Modal open title={`Sign-in details for ${value.who}`} onClose={onClose}>
      <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">The password is shown only now. Copy it and give it to this person privately.</p>
      <Details items={[["Sign-in link", value.link], ["Login ID", value.loginId], ["Temporary password", <code key="p" className="text-base">{value.password}</code>]]} />
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="outline" onClick={() => (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(() => toast("Copied"), () => toast("Copy is blocked here; select the text instead", "error"))}><LuCopy />Copy all</Button>
        <Button onClick={onClose}>Done</Button>
      </div>
    </Modal>
  );
}

/** `fields` are the role, branch or organisation choices; name and sign-in fields are added here. */
export function AccountForm({ fields, initial, toPerson, check, onDone, onCancel }: {
  fields: Field[]; initial?: object; onCancel: () => void;
  toPerson: (v: Record<string, string>) => Omit<NewPerson, "name" | "email" | "method"> & { loginCode?: string };
  check?: (v: Record<string, string>) => Record<string, string>;
  onDone: (credentials: Credentials | null) => void;
}) {
  const { invite, toast } = useStore();
  const [way, setWay] = useState<"Login ID and password" | "Email invitation">("Login ID and password");
  const [busy, setBusy] = useState(false);
  const byEmail = way === "Email invitation";
  return (
    <>
      <Tabs tabs={["Login ID and password", "Email invitation"] as const} value={way} onChange={setWay} />
      <p className="mb-3 text-xs text-slate-500">{byEmail ? "They get a link by email and choose their own password. Your email service must be set up." : "No email needed. Use their email, or a short ID such as reception.andheri."}</p>
      <Form key={way} initial={initial} onCancel={onCancel} submit={byEmail ? "Send invitation" : "Create login"}
        fields={[{ name: "name", label: "Full name" }, byEmail ? { name: "email", label: "Email", type: "email" } : { name: "email", label: "Email or login ID" }, ...fields]}
        check={(v) => ({ ...(check?.(v) ?? {}), ...(byEmail || /^([^\s@]+@[^\s@]+\.[^\s@]+|[a-z0-9][a-z0-9._-]{2,40})$/i.test(v.email) ? {} : { email: "Use an email, or 3+ letters, digits, dot or dash" }) })}
        onSubmit={async (v) => {
          if (busy) return;
          setBusy(true);
          const { loginCode, ...extra } = toPerson(v);
          const made = await invite({ ...extra, name: v.name, email: v.email.toLowerCase(), method: byEmail ? "email" : "password" });
          setBusy(false);
          if (!made) return;
          if (byEmail) { toast("Invitation email sent"); onDone(null); }
          else onDone({ who: v.name, loginId: made.loginId, password: made.password, link: signInLink(loginCode) });
        }} />
    </>
  );
}

/** Button that gives someone a new temporary password. */
export function ResetPasswordButton({ staffId, name, loginId, loginCode, onDone }: { staffId: string; name: string; loginId: string; loginCode?: string; onDone: (c: Credentials) => void }) {
  const { resetPassword } = useStore();
  const [armed, setArmed] = useState(false);
  return (
    <Button size="sm" variant={armed ? "danger" : "ghost"} onBlur={() => setArmed(false)} onClick={async () => {
      if (!armed) return setArmed(true);
      setArmed(false);
      const password = await resetPassword(staffId);
      if (password) onDone({ who: name, loginId, password, link: signInLink(loginCode) });
    }}>{armed ? "Click again to reset" : "Reset password"}</Button>
  );
}
