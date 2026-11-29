import type { APIRoute } from "astro";
import data from "../../../data/merger-112/impact.json";
import { impactCsv, type MergerImpactData } from "../../../lib/merger.ts";

export const GET: APIRoute = () =>
  new Response(impactCsv(data as unknown as MergerImpactData), { headers: { "Content-Type": "text/csv; charset=utf-8" } });
