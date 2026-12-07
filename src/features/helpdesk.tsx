"use client";
// The clinic's own side of support: raise a ticket, read replies, answer.
import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import { useScope } from "@/lib/scope";
import { useStore, newId } from "@/lib/store";
import { LIVE } from "@/lib/config";
import { Badge, Button, Card, Empty, Modal, PageHeader } from "@/components/ui";
import { Form } from "@/components/form";
import { date, TODAY } from "@/utils/format";
import { Rows, useGuard } from "./shared";

export function HelpDesk({ title }: { title: string }) {
  const { db, tenant, me, orgId } = useScope();
  const { add, reply, toast } = useStore();
  const { readOnly, guard } = useGuard();
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  // Live rows are already limited to this organisation by the server.
  const mine = db.tickets.filter((t) => LIVE || t.org === tenant);
  const open = mine.find((t) => t.id === openId);
  return (
    <>
      <PageHeader title={title} description="Ask our support team. Please do not write patient names, phone numbers or medical details." actions={<Button disabled={readOnly} onClick={() => setAdding(true)}><LuPlus />New ticket</Button>} />
      <Card>
        <Rows empty="You have not raised any ticket yet" items={mine.map((t) => ({ key: t.id, title: t.subject, sub: `${t.category} · raised ${date(t.created)} · ${t.messages.length} message(s)`, end: <><Badge>{t.status}</Badge><Button size="sm" variant="outline" onClick={() => setOpenId(t.id)}>Open</Button></> }))} />
      </Card>
      <Modal drawer open={!!open} title={open?.subject ?? "Ticket"} onClose={() => setOpenId(null)}>
        {open && <div className="space-y-4">
          <Badge>{open.status}</Badge>
          {open.resolution && <p className="rounded-lg bg-brand-50 p-3 text-sm"><b>Resolution:</b> {open.resolution}</p>}
          {open.messages.length ? <Rows items={open.messages.map((m, i) => ({ key: String(i), title: m.text, sub: `${m.from} · ${date(m.date)}` }))} /> : <Empty title="No messages" />}
          <Form key={open.messages.length} resetOnSubmit submit="Send" fields={[{ name: "text", label: "Your reply", type: "textarea" }]} onSubmit={(v) => guard(async () => { if (await reply(open.id, v.text)) toast("Reply sent"); })} />
        </div>}
      </Modal>
      <Modal open={adding} title="New ticket" onClose={() => setAdding(false)}>
        <Form onCancel={() => setAdding(false)} submit="Send to support" initial={{ priority: "Medium" }}
          fields={[{ name: "subject", label: "Subject", full: true }, { name: "category", label: "About", type: "select", options: ["Access", "Billing", "Account", "Performance"] }, { name: "priority", label: "Priority", type: "select", options: ["High", "Medium", "Low"] }, { name: "details", label: "What happened?", type: "textarea" }]}
          onSubmit={(v) => guard(() => { add("tickets", { id: newId("SUP"), org: tenant, subject: v.subject, category: v.category, priority: v.priority, status: "Open", assignee: "", created: TODAY, resolution: "", messages: [{ from: me, text: v.details, date: TODAY }] }); toast("Ticket sent"); setAdding(false); })} />
      </Modal>
    </>
  );
}
