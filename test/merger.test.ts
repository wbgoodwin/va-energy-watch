import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { yearRows, totals, impactCsv, type MergerImpactData } from "../src/lib/merger.ts";

const d = JSON.parse(readFileSync(new URL("../src/data/merger-112/impact.json", import.meta.url), "utf8")) as MergerImpactData;

test("every input names a source that exists, with an SCC link and a page", () => {
  const ids = [d.baseline.source, d.assumptions.closeSource.source, d.assumptions.dominionRevenue.source, ...d.effects.map((e) => e.source), ...d.alternatives.map((a) => a.source)];
  for (const id of ids) assert.ok(d.sources[id], `missing source ${id}`);
  for (const s of Object.values(d.sources)) {
    assert.match(s.url, /^https:\/\/www\.scc\.virginia\.gov\//);
    assert.match(s.dcc, /^\d{9}$/);
  }
  for (const e of d.effects) assert.ok(e.page.length > 0, e.id);
});

test("credits total $480 over 48 months and land in 2028 to 2031", () => {
  const rows = yearRows(d);
  const t = totals(d);
  assert.equal(t.credits, -480);
  for (const r of rows) {
    const inCredit = r.year >= 2028 && r.year <= 2031;
    assert.ok(inCredit ? r.contained[1] === -10 : r.contained[1] === 0, `${r.year}`);
  }
});

test("ten-year totals match the figures quoted on the case page", () => {
  const t = totals(d);
  assert.deepEqual(t.contained, [-552, -480]);
  assert.deepEqual(t.wedge, [-331, -183]);
  assert.deepEqual(t.wedgeLastYear, [2.95, 3.94]);
  assert.equal(t.baselineTotal, 27542);
});

test("ranges run low to high and the conditional effect only raises bills", () => {
  for (const r of yearRows(d)) {
    assert.ok(r.contained[0] <= r.contained[1]);
    assert.ok(r.wedge[0] <= r.wedge[1]);
    assert.ok(r.wedge[1] >= r.contained[1]);
  }
});

test("CSV has a header and one row per year", () => {
  const lines = impactCsv(d).trim().split("\n");
  assert.equal(lines.length, 1 + d.baseline.rows.length);
  assert.match(lines[0], /^year,projected_bill_no_merger_usd_month/);
});
