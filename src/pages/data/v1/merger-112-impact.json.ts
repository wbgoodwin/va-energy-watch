import type { APIRoute } from "astro";
import data from "../../../data/merger-112/impact.json";
import { yearRows, totals, type MergerImpactData } from "../../../lib/merger.ts";

const d = data as unknown as MergerImpactData;
export const GET: APIRoute = () =>
  new Response(JSON.stringify({ ...d, results: { years: yearRows(d), totals: totals(d) } }, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
