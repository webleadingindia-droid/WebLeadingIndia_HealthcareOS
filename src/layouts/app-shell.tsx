"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import * as I from "react-icons/lu";
import type { IconType } from "react-icons";
import { PANELS, pagesOf } from "@/data/panels";
import { useLookups } from "@/lib/lookups";
import { LIVE } from "@/lib/config";
import { post } from "@/lib/http";
import { useScope, TENANTS } from "@/lib/scope";
import { useStore } from "@/lib/store";
import { Avatar, cn } from "@/components/ui";
import { TODAY } from "@/utils/format";

const ICONS: Record<string, IconType> = {
  grid: I.LuLayoutDashboard, chart: I.LuChartColumn, activity: I.LuActivity, building: I.LuBuilding2, plus: I.LuCirclePlus, info: I.LuInfo, inbox: I.LuInbox, repeat: I.LuRepeat, layers: I.LuLayers, rupee: I.LuIndianRupee, card: I.LuCreditCard, shield: I.LuShield, users: I.LuUsers, ticket: I.LuTicket, database: I.LuDatabase, toggle: I.LuToggleRight, list: I.LuList, lock: I.LuLock, settings: I.LuSettings, user: I.LuUser, flag: I.LuFlag, columns: I.LuColumns3, check: I.LuSquareCheck, alert: I.LuTriangleAlert, undo: I.LuUndo2, file: I.LuFileText, target: I.LuTarget, phone: I.LuPhone, calendar: I.LuCalendar, bell: I.LuBell, search: I.LuSearch,
};

function Menu({ label, trigger, children }: { label: string; trigger: ReactNode; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-9 items-center gap-2 rounded-lg px-2 hover:bg-brand-50">{trigger}</button>
      {open && <>
        <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
        <div className="absolute right-0 z-40 mt-1 w-72 rounded-xl border border-line bg-white p-1.5 shadow-xl">{children(() => setOpen(false))}</div>
      </>}
    </div>
  );
}
const item = "block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-brand-50";

export function AppShell({ slug, branch, setBranch, tenant, setTenant, children }: { slug: string; branch: string; setBranch: (b: string) => void; tenant: string; setTenant: (t: string) => void; children: ReactNode }) {
  const { db, panel, def, me, href, has, allowed } = useScope();
  const { reset, session, toast } = useStore();
  const { branches } = useLookups();
  const leave = async (body: object, to: (r: { panel?: string }) => string) => { try { window.location.assign(to(await post("/api/auth", body))); } catch (e) { toast((e as Error).message, "error"); } };
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [q, setQ] = useState("");
  const page = pagesOf(panel).find((p) => p[0] === slug);
  const noticeHref = has("notifications");
  // Shared front-desk computers: a signed-in session ends after 30 minutes without activity.
  useEffect(() => {
    if (!LIVE) return;
    let timer: ReturnType<typeof setTimeout>;
    const restart = () => { clearTimeout(timer); timer = setTimeout(() => leave({ action: "logout" }, () => "/login"), 30 * 60 * 1000); };
    const events = ["mousedown", "keydown", "touchstart", "scroll"];
    events.forEach((e) => window.addEventListener(e, restart, { passive: true }));
    restart();
    return () => { clearTimeout(timer); events.forEach((e) => window.removeEventListener(e, restart)); };
  }, []);
  const unread = db.notices.filter((n) => !n.read).length;

  // Global search only returns records the active panel is allowed to open.
  const results: { label: string; sub: string; to: string }[] = [];
  const term = q.trim().toLowerCase();
  if (term.length > 1) {
    for (const p of pagesOf(panel)) if (allowed(p[2]) && p[1].toLowerCase().includes(term)) results.push({ label: p[1], sub: "Page", to: href(p[0]) });
    const leadPage = has("leads") ?? has("leadSearch");
    if (leadPage) for (const l of db.leads) if (`${l.name} ${l.phone} ${l.id}`.toLowerCase().includes(term)) results.push({ label: l.name, sub: `${l.id} · ${l.service}`, to: href(has("leadDetail")?.[0] ?? leadPage[0], l.id) });
    if (has("orgs")) for (const o of db.orgs) if (o.name.toLowerCase().includes(term)) results.push({ label: o.name, sub: o.type, to: href(has("orgDetail")?.[0] ?? "organisations", o.id) });
    if (has("tickets")) for (const t of db.tickets) if (`${t.subject} ${t.id}`.toLowerCase().includes(term)) results.push({ label: t.subject, sub: t.id, to: href(has("ticketDetail")?.[0] ?? has("tickets")![0], t.id) });
  }

  const nav = (compact: boolean) => (
    <nav aria-label="Main" className="flex-1 overflow-y-auto px-2 pb-6">
      {Object.entries(def.groups).map(([group, pages]) => (
        <div key={group} className="mt-4">
          {!compact && <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-brand-200/60">{group}</p>}
          {pages.filter((p) => allowed(p[2])).map(([s, label, , icon]) => {
            const Icon = ICONS[icon] ?? I.LuCircle;
            return (
              <Link key={s} href={href(s)} title={label} aria-current={s === slug ? "page" : undefined} onClick={() => setMobile(false)}
                className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm", s === slug ? "bg-white/15 font-medium text-white" : "text-brand-100/80 hover:bg-white/10 hover:text-white", compact && "justify-center")}>
                <Icon className="h-4 w-4 shrink-0" />{!compact && <span className="truncate">{label}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
  const brand = (compact: boolean) => (
    <Link href="/" className="flex h-14 items-center gap-2.5 border-b border-white/10 px-4 text-white">
      {def.area === "org" && LIVE && session?.logo ? <img src={session.logo} alt="" className="h-8 w-8 shrink-0 rounded-lg bg-white object-contain" /> : <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-500"><I.LuTrendingUp /></span>}
      {!compact && <span className="leading-tight"><b className="block max-w-36 truncate text-[11px] tracking-wide">{def.area === "org" && LIVE && session ? session.orgName.toUpperCase() : "WEB LEADING INDIA"}</b><span className="text-[11px] text-brand-200">Healthcare Revenue OS</span></span>}
    </Link>
  );

  return (
    <div className="flex min-h-screen">
      <aside className={cn("no-print sticky top-0 hidden h-screen shrink-0 flex-col bg-brand-950 lg:flex", collapsed ? "w-16" : "w-60")}>{brand(collapsed)}{nav(collapsed)}</aside>
      {mobile && <div className="fixed inset-0 z-50 flex lg:hidden"><aside className="flex w-64 flex-col bg-brand-950">{brand(false)}{nav(false)}</aside><button type="button" aria-label="Close menu" className="flex-1 bg-slate-900/50" onClick={() => setMobile(false)} /></div>}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-white/95 px-3 backdrop-blur sm:px-5">
          <button type="button" aria-label="Open menu" className="rounded-lg p-2 hover:bg-brand-50 lg:hidden" onClick={() => setMobile(true)}><I.LuMenu /></button>
          <button type="button" aria-label="Collapse sidebar" className="hidden rounded-lg p-2 hover:bg-brand-50 lg:block" onClick={() => setCollapsed(!collapsed)}><I.LuPanelLeft /></button>
          {def.area === "org" && <>
            <select aria-label="Organisation" value={tenant} onChange={(e) => (LIVE ? leave({ action: "switch-org", orgId: session!.orgs.find((o) => o.name === e.target.value)!.id }, (r) => `/${r.panel}`) : setTenant(e.target.value))} className="hidden h-9 max-w-48 rounded-lg border border-line bg-white px-2 text-sm md:block">{(LIVE ? session!.orgs.map((o) => o.name) : TENANTS).map((t) => <option key={t}>{t}</option>)}</select>
            {def.branch ? <span className="hidden rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-medium text-brand-800 sm:block">{def.branch} branch</span> :
              <select aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value)} className="hidden h-9 rounded-lg border border-line bg-white px-2 text-sm sm:block"><option value="">All branches</option>{branches.map((b) => <option key={b}>{b}</option>)}</select>}
          </>}
          <div className="relative ml-auto min-w-0 max-w-xs flex-1">
            <I.LuSearch className="absolute left-3 top-2.5 text-slate-400" />
            <input aria-label="Global search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setQ("")} placeholder="Search…" className="h-9 w-full rounded-lg border border-line bg-canvas pl-9 pr-3 text-sm" />
            {term.length > 1 && <ul className="absolute right-0 z-40 mt-1 max-h-80 w-72 overflow-y-auto rounded-xl border border-line bg-white p-1.5 shadow-xl">
              {results.slice(0, 8).map((r) => <li key={r.to + r.label}><button type="button" className={item} onClick={() => { setQ(""); router.push(r.to); }}>{r.label}<span className="block text-xs text-slate-500">{r.sub}</span></button></li>)}
              {!results.length && <li className="px-3 py-2 text-sm text-slate-500">No results</li>}
            </ul>}
          </div>
          {def.area === "org" && <Menu label={`Notifications, ${unread} unread`} trigger={<span className="relative"><I.LuBell />{unread > 0 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 px-1 text-[9px] font-bold text-white">{unread}</span>}</span>}>
            {(close) => <>
              {db.notices.slice(0, 4).map((n) => <div key={n.id} className="rounded-lg px-3 py-2"><p className={cn("text-sm", !n.read && "font-semibold")}>{n.title}</p><p className="text-xs text-slate-500">{n.body}</p></div>)}
              {!db.notices.length && <p className="px-3 py-2 text-sm text-slate-500">No notifications</p>}
              {noticeHref && <Link href={href(noticeHref[0])} onClick={close} className={cn(item, "text-center font-medium text-brand-700")}>View all</Link>}
            </>}
          </Menu>}
          <Menu label="User menu" trigger={<><Avatar name={me} /><span className="hidden text-left leading-tight xl:block"><span className="block text-xs font-semibold">{me}</span><span className="block text-[11px] text-slate-500">{def.name}</span></span></>}>
            {(close) => <>
              {has("profile") && <Link href={href("profile")} onClick={close} className={item}>Profile settings</Link>}
              {LIVE ? <button type="button" className={item} onClick={() => leave({ action: "logout" }, () => "/login")}>Sign out</button> : <>
              <p className="px-3 pb-1 pt-2 text-xs font-semibold text-slate-400">Switch demo panel</p>
              <div className="max-h-52 overflow-y-auto">{Object.entries(PANELS).map(([k, p]) => <Link key={k} href={`/${k}`} onClick={close} className={cn(item, k === panel && "bg-brand-50 font-medium")}>{p.name}</Link>)}</div>
              <button type="button" className={item} onClick={() => { reset(); close(); }}>Reset demo data</button>
              <Link href="/" className={item}>Sign out</Link>
              </>}
            </>}
          </Menu>
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6">
          {LIVE && def.area === "org" && session?.expiresOn && (() => { const left = Math.round((Date.parse(session.expiresOn) - Date.parse(TODAY)) / 86_400_000); return left <= 7 ? <p role="status" className="no-print mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Your subscription ends {left <= 0 ? "today" : `in ${left} day(s)`}. Please renew to avoid losing access.</p> : null; })()}
          <ol aria-label="Breadcrumb" className="no-print mb-3 flex items-center gap-1.5 text-xs text-slate-500">
            <li><Link href={href("")} className="hover:text-brand-700">{def.name}</Link></li>
            {slug && <><I.LuChevronRight /><li aria-current="page" className="font-medium text-ink">{page?.[1]}</li></>}
          </ol>
          {children}
        </main>
        <footer className="no-print px-6 py-3 text-center text-xs text-slate-400">WEB LEADING INDIA · Recover More. Grow Smarter.{!LIVE && " · Demo data only"}</footer>
      </div>
    </div>
  );
}


