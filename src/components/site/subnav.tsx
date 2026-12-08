"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Sticky chip row that jumps to sections. The row drifts sideways on its own (back and forth), pausing while the pointer is over it or
 * the person touches it, and the active chip follows the page scroll. There is no visible scrollbar. Reduced-motion users get no drift.
 */
export function SubNav({ label, items }: { label: string; items: [id: string, text: string][] }) {
  const [active, setActive] = useState("");
  const row = useRef<HTMLUListElement>(null);
  const holdUntil = useRef(0);

  useEffect(() => {
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target.id, e.isIntersecting);
      const first = items.find(([id]) => seen.get(id));
      if (first) setActive(first[0]);
    }, { rootMargin: "-25% 0px -65% 0px" });
    for (const [id] of items) { const el = document.getElementById(id); if (el) io.observe(el); }
    return () => io.disconnect();
  }, [items]);

  useEffect(() => {
    const list = row.current, chip = list?.querySelector<HTMLElement>(`[data-id="${active}"]`);
    if (!list || !chip) return;
    holdUntil.current = performance.now() + 1500; // let the smooth jump finish before drifting again
    list.scrollTo({ left: chip.offsetLeft - list.clientWidth / 2 + chip.clientWidth / 2, behavior: "smooth" });
  }, [active]);

  useEffect(() => {
    const list = row.current;
    if (!list || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let pos = list.scrollLeft, dir = 1, raf = 0, over = false;
    const hold = (ms: number) => { holdUntil.current = performance.now() + ms; };
    const enter = () => { over = true; }, leave = () => { over = false; hold(1500); };
    const touch = () => hold(4000);
    list.addEventListener("pointerenter", enter); list.addEventListener("pointerleave", leave);
    list.addEventListener("touchstart", touch, { passive: true }); list.addEventListener("wheel", touch, { passive: true }); list.addEventListener("focusin", touch);
    const tick = () => {
      const max = list.scrollWidth - list.clientWidth;
      if (max > 4 && !over && performance.now() > holdUntil.current && !document.hidden) {
        if (Math.abs(list.scrollLeft - pos) > 2) pos = list.scrollLeft; // someone else moved it
        pos += dir * 0.6;
        if (pos >= max) { pos = max; dir = -1; } else if (pos <= 0) { pos = 0; dir = 1; }
        list.scrollLeft = pos;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); list.removeEventListener("pointerenter", enter); list.removeEventListener("pointerleave", leave); list.removeEventListener("touchstart", touch); list.removeEventListener("wheel", touch); list.removeEventListener("focusin", touch); };
  }, []);

  return (
    <nav aria-label={label} className="sticky top-[4.75rem] z-20 border-b border-brand-950/10 bg-white/90 backdrop-blur">
      <ul ref={row} className="mx-auto flex w-full max-w-6xl gap-2 overflow-x-auto px-5 py-3 text-sm [scrollbar-width:none] [-ms-overflow-style:none] sm:px-8 [&::-webkit-scrollbar]:hidden">
        {items.map(([id, text]) => (
          <li key={id} data-id={id} className="shrink-0">
            <a href={`#${id}`} aria-current={active === id ? "true" : undefined} className={`inline-block rounded-full px-3.5 py-1.5 transition-colors ${active === id ? "bg-brand-950 text-white" : "bg-canvas text-slate-700 hover:bg-brand-50 hover:text-brand-800"}`}>{text}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
