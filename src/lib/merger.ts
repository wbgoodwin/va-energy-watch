// Ten-year bill estimate for the NextEra-Dominion merger case (PUR-2026-00112).
// Inputs live in src/data/merger-112/impact.json; every input names a filing and page.
// This is our arithmetic on figures in the record, not a forecast by the SCC or any party.

import { csv } from "./prices.ts";

export interface MergerSource { name: string; dcc: string; url: string; date: string }
export interface BaselineRow { year: number; bill: number; approx?: boolean }
export interface Effect {
  id: "credit" | "financing" | "wedge";
  label: string;
  /** fixed = dollars per month; share = dollars per year across Dominion, applied as a share of the bill. */
  kind: "fixed" | "share";
  low: number;
  high: number;
  startYear: number;
  months?: number;
  /** Only counted in the "cost of capital rises" case. */
  conditional?: boolean;
  source: string;
  page: string;
  text: string;
}
export interface MergerImpactData {
  title: string;
  unit: string;
  notes: string;
  sources: Record<string, MergerSource>;
  baseline: { label: string; source: string; page: string; rows: BaselineRow[] };
  assumptions: {
    closeYear: number;
    closeSource: { source: string; page: string; text: string };
    dominionRevenue: { value: number; source: string; page: string; text: string };
  };
  effects: Effect[];
  alternatives: { id: string; label: string; monthly: number; months: number; source: string; page: string }[];
}

export type CaseId = "contained" | "wedge";
export const CASE_LABEL: Record<CaseId, string> = {
  contained: "Approved, cost of capital kept in check",
  wedge: "Approved, cost of capital rises",
};

export interface YearRow {
  year: number;
  bill: number;
  approx: boolean;
  /** Change in the monthly bill versus no merger, as a low-to-high range. Negative = pays less. */
  contained: [number, number];
  wedge: [number, number];
}

/** Months of a fixed effect that fall in a given calendar year. */
function monthsIn(e: Effect, year: number): number {
  if (year < e.startYear) return 0;
  if (e.months === undefined) return 12;
  const used = (year - e.startYear) * 12;
  return Math.max(0, Math.min(12, e.months - used));
}

/** Monthly dollar change from one effect in one year, at its low or high input. */
function effectFor(e: Effect, year: number, bill: number, revenue: number, end: "low" | "high"): number {
  if (year < e.startYear) return 0;
  const v = e[end];
  if (e.kind === "fixed") return (v * monthsIn(e, year)) / 12;
  return bill * (v / revenue);
}

const round2 = (v: number) => Math.round(v * 100) / 100;

export function yearRows(d: MergerImpactData): YearRow[] {
  const rev = d.assumptions.dominionRevenue.value;
  return d.baseline.rows.map((r) => {
    // "low" end = most savings: biggest financing saving, smallest wedge.
    const best = (c: boolean) =>
      d.effects.filter((e) => c || !e.conditional).reduce((s, e) => s + Math.min(effectFor(e, r.year, r.bill, rev, "low"), effectFor(e, r.year, r.bill, rev, "high")), 0);
    const worst = (c: boolean) =>
      d.effects.filter((e) => c || !e.conditional).reduce((s, e) => s + Math.max(effectFor(e, r.year, r.bill, rev, "low"), effectFor(e, r.year, r.bill, rev, "high")), 0);
    return {
      year: r.year,
      bill: r.bill,
      approx: !!r.approx,
      contained: [round2(best(false)), round2(worst(false))],
      wedge: [round2(best(true)), round2(worst(true))],
    };
  });
}

export interface Totals {
  baselineTotal: number;
  rise: { from: number; to: number };
  credits: number;
  contained: [number, number];
  wedge: [number, number];
  /** Monthly wedge effect in the last year, low to high: what keeps going after the credits end. */
  wedgeLastYear: [number, number];
}

export function totals(d: MergerImpactData): Totals {
  const rows = yearRows(d);
  const sum = (k: "contained" | "wedge", i: 0 | 1) => Math.round(rows.reduce((s, r) => s + r[k][i] * 12, 0));
  const credit = d.effects.find((e) => e.id === "credit")!;
  const wedge = d.effects.find((e) => e.id === "wedge")!;
  const last = rows[rows.length - 1];
  const rev = d.assumptions.dominionRevenue.value;
  return {
    baselineTotal: Math.round(rows.reduce((s, r) => s + r.bill * 12, 0)),
    rise: { from: rows[0].bill, to: last.bill },
    credits: credit.low * (credit.months ?? 0),
    contained: [sum("contained", 0), sum("contained", 1)],
    wedge: [sum("wedge", 0), sum("wedge", 1)],
    wedgeLastYear: [round2(last.bill * (wedge.low / rev)), round2(last.bill * (wedge.high / rev))],
  };
}

export function impactCsv(d: MergerImpactData): string {
  const src = d.sources[d.baseline.source];
  return csv(
    [
      "year",
      "projected_bill_no_merger_usd_month",
      "bill_read_from_chart",
      "change_if_approved_cost_of_capital_contained_low",
      "change_if_approved_cost_of_capital_contained_high",
      "change_if_approved_cost_of_capital_rises_low",
      "change_if_approved_cost_of_capital_rises_high",
      "baseline_source",
      "baseline_page",
      "baseline_url",
    ],
    yearRows(d).map((r) => [
      r.year,
      r.bill.toFixed(2),
      r.approx ? "yes" : "no",
      r.contained[0].toFixed(2),
      r.contained[1].toFixed(2),
      r.wedge[0].toFixed(2),
      r.wedge[1].toFixed(2),
      src.name,
      d.baseline.page,
      src.url,
    ]),
  );
}
