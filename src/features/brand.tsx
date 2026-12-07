"use client";
// Clinic name, logo and address used on its sign-in page, sidebar, invoices and receipts. Also the data download.
import { useState } from "react";
import { LuDownload } from "react-icons/lu";
import type { Org } from "@/types";
import { useStore } from "@/lib/store";
import { useScope } from "@/lib/scope";
import { Button, Card } from "@/components/ui";
import { Form } from "@/components/form";
import { TODAY } from "@/utils/format";
import { signInLink } from "./accounts";

/** Redraws any picture as a small JPEG so it stays light and fits in a PDF. */
async function toLogo(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, 320 / picture.width, 160 / picture.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function BrandingCard({ org }: { org: Org }) {
  const { saveBranding, toast } = useStore();
  const [logo, setLogo] = useState(org.logo ?? "");
  const pick = async (file?: File) => {
    if (!file) return;
    try {
      const data = await toLogo(file);
      if (data.length > 200_000) return toast("Choose a simpler or smaller picture", "error");
      setLogo(data);
    } catch { toast("That file is not a picture we can read", "error"); }
  };
  return (
    <Card title="Logo and invoice details">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="flex h-20 w-40 items-center justify-center overflow-hidden rounded-lg border border-dashed border-line bg-white">
          {logo ? <img src={logo} alt={`${org.name} logo`} className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-slate-400">No logo</span>}
        </span>
        <label className="text-xs font-medium text-slate-600">Upload logo (PNG or JPG)
          <input type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block text-xs" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {logo && <Button size="sm" variant="ghost" onClick={() => setLogo("")}>Remove</Button>}
      </div>
      <Form submit="Save logo and details" initial={org} fields={[{ name: "address", label: "Address on invoices", optional: true, full: true }, { name: "phone", label: "Phone on invoices", optional: true }]}
        onSubmit={async (v) => { if (await saveBranding({ id: org.id, logo, address: v.address, phone: v.phone })) toast("Saved"); }} />
    </Card>
  );
}

export function SignInLinkCard({ org }: { org: Org }) {
  const { toast } = useStore();
  if (!org.loginCode) return null;
  const link = signInLink(org.loginCode);
  return (
    <Card title="Your team's sign-in page">
      <p className="break-all text-sm font-medium">{link}</p>
      <p className="mb-3 mt-1 text-xs text-slate-500">This page shows your clinic's name and logo. Share it with your staff.</p>
      <Button size="sm" variant="outline" onClick={() => (navigator.clipboard?.writeText(link) ?? Promise.reject()).then(() => toast("Link copied"), () => toast("Copy is blocked here", "error"))}>Copy link</Button>
    </Card>
  );
}

/** Everything the owner can see, as one file. A convenience copy, not a replacement for database backups. */
export function ExportCard() {
  const { db, tenant } = useScope();
  const download = () => {
    const { orgs, branches, staff, services, leads, patients, followups, appointments, cases, invoices, payments, tasks, tickets } = db;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ exportedOn: TODAY, organisation: tenant, orgs, branches, staff, services, leads, patients, followups, appointments, cases, invoices, payments, tasks, tickets }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = `${tenant.replace(/[^A-Za-z0-9]+/g, "-")}-data-${TODAY}.json`; a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Card title="Download your data">
      <p className="mb-3 text-sm text-slate-600">A copy of your enquiries, patients, appointments, invoices and payments. It contains patient details, so store it safely. Uploaded documents are not included.</p>
      <Button variant="outline" onClick={download}><LuDownload />Download data file</Button>
    </Card>
  );
}
