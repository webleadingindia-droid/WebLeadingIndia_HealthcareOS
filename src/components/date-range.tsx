"use client";
import { useEffect, useState } from "react";
import { LIVE } from "@/lib/config";
import { useStore } from "@/lib/store";
import { addDays, TODAY } from "@/utils/format";
import { inputClass } from "./form";

export interface Range { from: string; to: string }
const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;
const presets = (): Record<string, Range> => {
  const lastEnd = addDays(monthStart(TODAY), -1);
  const year = +TODAY.slice(0, 4) - (+TODAY.slice(5, 7) < 4 ? 1 : 0);
  return {
    "All time": { from: "", to: "" },
    Today: { from: TODAY, to: TODAY },
    "Last 7 days": { from: addDays(TODAY, -6), to: TODAY },
    "Last 30 days": { from: addDays(TODAY, -29), to: TODAY },
    "This month": { from: monthStart(TODAY), to: TODAY },
    "Last month": { from: monthStart(lastEnd), to: lastEnd },
    "This financial year": { from: `${year}-04-01`, to: TODAY },
  };
};
export const inRange = (iso: string, r: Range) => (!r.from || iso >= r.from) && (!r.to || iso <= r.to);

/**
 * In a live organisation only the recent window is in the browser, so a report that is not "recent" asks the server for the earlier
 * records first (`ready` turns true once they are here). Pass windowed=false for platform screens, which are not windowed.
 */
export function useDateRange(wanted = "All time", windowed = true) {
  const { coverage, extend } = useStore();
  const initial = LIVE && windowed && wanted === "All time" ? "Last 30 days" : wanted;
  const [preset, setPreset] = useState(initial);
  const [range, setRange] = useState<Range>(() => presets()[initial]);
  const needs = LIVE && windowed;
  useEffect(() => { if (needs && coverage) void extend(range.from); }, [needs, coverage, range.from]); // eslint-disable-line react-hooks/exhaustive-deps
  const ready = !needs || (!!coverage && coverage <= (range.from || "1900-01-01"));
  const picker = (
    <div className="no-print flex flex-wrap items-center gap-2">
      <select aria-label="Period" className={`${inputClass} !w-44`} value={preset} onChange={(e) => { setPreset(e.target.value); if (presets()[e.target.value]) setRange(presets()[e.target.value]); }}>
        {[...Object.keys(presets()), "Custom"].map((p) => <option key={p}>{p}</option>)}
      </select>
      {(["from", "to"] as const).map((k) => (
        <input key={k} type="date" aria-label={k === "from" ? "From date" : "To date"} className={`${inputClass} !w-40`} value={range[k]} onChange={(e) => { setPreset("Custom"); setRange((r) => ({ ...r, [k]: e.target.value })); }} />
      ))}
    </div>
  );
  const invalid = !!range.from && !!range.to && range.from > range.to;
  return { range, picker, invalid, ready };
}
