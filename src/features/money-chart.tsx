"use client";
import { useScope } from "@/lib/scope";
import { Card } from "@/components/ui";
import { TrendChart } from "@/components/charts";
import { monthly } from "@/lib/revenue";
import { monthName, short } from "@/utils/format";

export function Money() {
  const { db } = useScope();
  const m = monthly(db);
  return <Card title="Invoiced and collected"><TrendChart labels={m.map((x) => monthName(x.month))} series={[{ name: "Invoiced", values: m.map((x) => x.invoiced) }, { name: "Collected", values: m.map((x) => x.collected) }]} format={short} /></Card>;
}
