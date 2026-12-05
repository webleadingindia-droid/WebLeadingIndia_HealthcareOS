"use client";
import { useCallback, useEffect, useState } from "react";
import { LuUpload } from "react-icons/lu";
import { useScope } from "@/lib/scope";
import { useStore } from "@/lib/store";
import { LIVE } from "@/lib/config";
import { get, post } from "@/lib/http";
import { Button, Card, Confirm, PageHeader, Skeleton } from "@/components/ui";
import { DataTable } from "@/components/data-table";
import { date, TODAY } from "@/utils/format";

interface Doc { id: string; name: string; size: number; date: string; url?: string }
const size = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

export function Documents() {
  const { orgId } = useScope();
  const { toast } = useStore();
  const [files, setFiles] = useState<Doc[] | null>(LIVE ? null : []);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Doc | null>(null);
  const refresh = useCallback(async () => {
    try { setFiles((await get("/api/files")).files.map((f: Doc) => ({ ...f, id: f.name }))); }
    catch (e) { setFiles([]); toast((e as Error).message, "error"); }
  }, [toast]);
  useEffect(() => { if (LIVE) refresh(); }, [refresh]);

  const upload = async (file?: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast("Files can be up to 5 MB", "error");
    if (!/\.(pdf|png|jpe?g|webp|csv|xlsx|docx)$/i.test(file.name)) return toast("Allowed: PDF, images, CSV, Excel and Word files", "error");
    if (!LIVE) { setFiles((f) => [{ id: `${Date.now()}`, name: file.name, size: file.size, date: TODAY, url: URL.createObjectURL(file) }, ...f!]); return toast("Added for this visit only (demo mode)"); }
    setBusy(true);
    const body = new FormData();
    body.set("file", file); body.set("orgId", orgId);
    const res = await fetch("/api/files", { method: "POST", body }).catch(() => null);
    if (res?.ok) { toast("File uploaded"); await refresh(); } else toast((await res?.json().catch(() => null))?.error ?? "Upload failed", "error");
    setBusy(false);
  };
  const remove = async (doc: Doc) => {
    if (!LIVE) { setFiles((f) => f!.filter((x) => x.id !== doc.id)); return toast("File removed"); }
    try { await post("/api/files", { action: "delete", name: doc.name, orgId }); toast("File deleted"); await refresh(); } catch (e) { toast((e as Error).message, "error"); }
  };
  const label = (name: string) => name.replace(/^\d{10,} /, "");
  return (
    <>
      <PageHeader title="Documents" description={LIVE ? "Private files for your organisation. PDF, images, CSV, Excel or Word, up to 5 MB." : "Demo mode keeps files in memory only; they disappear when you leave the page."}
        actions={<label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-brand-700 px-3.5 text-sm font-medium text-white hover:bg-brand-800"><LuUpload />{busy ? "Uploading…" : "Upload file"}<input type="file" className="sr-only" disabled={busy} accept=".pdf,.png,.jpg,.jpeg,.webp,.csv,.xlsx,.docx" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} /></label>} />
      {!files ? <Card><Skeleton /></Card> : <DataTable rows={files} columns={[{ key: "name", label: "File", value: (f) => label(f.name) }, { key: "size", label: "Size", right: true, render: (f) => size(f.size) }, { key: "date", label: "Added", render: (f) => date(f.date) }]}
        actions={(f) => <><a className="inline-flex h-8 items-center rounded-lg border border-line px-2.5 text-xs font-medium" href={f.url ?? `/api/files?name=${encodeURIComponent(f.name)}`} download={label(f.name)}>Download</a><Button size="sm" variant="ghost" onClick={() => setRemoving(f)}>Delete</Button></>} />}
      <Confirm open={!!removing} title="Delete this file?" message={removing ? `${label(removing.name)} will be removed permanently.` : ""} onClose={() => setRemoving(null)} onConfirm={() => remove(removing!)} />
    </>
  );
}
