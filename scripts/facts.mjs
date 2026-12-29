// Recomputes the numbers quoted on the page from data/*.csv. Run: node scripts/facts.mjs
import { readFileSync } from "node:fs";
const read = (n) => {
  const t = readFileSync(new URL(`../data/${n}.csv`, import.meta.url), "utf8"), rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) { if (c === '"' && t[i + 1] === '"') { cell += c; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  const h = rows.shift();
  return rows.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]])));
};
const pct = (a, b) => `${a}/${b} = ${((100 * a) / b).toFixed(1)}%`;
const P = read("polities"), O = read("observations"), V = read("variables"), C = read("crises"), S = read("polity-scale");
const pol = new Map(P.map((p) => [p.polity_id, p]));
console.log("polities", P.length, "from", P[0].start_year, "to", Math.max(...P.map((p) => +p.end_year)), "regions", new Set(P.map((p) => p.region)).size, "coded polities", new Set(O.map((o) => o.polity_id)).size);
console.log("observations", O.length, "variables", V.length, "unknown", pct(O.filter((o) => o.value === "unknown").length, O.length), "inferred", O.filter((o) => o.certainty === "inferred").length);
console.log("dated observations", pct(O.filter((o) => o.year_from !== "").length, O.length));
console.log("polities starting before 1 CE", P.filter((p) => +p.start_year < 0).length, "Europe-ish regions", P.filter((p) => /Europe/.test(p.region)).length);
for (const m of ["population", "largest_settlement", "territory_km2"]) {
  const rows = S.filter((s) => s.measure === m && !s.issue);
  let best = 0;
  console.log(`\n${m}: ${rows.length} estimates, polities ${new Set(rows.map((r) => r.polity_id)).size}, undated ${rows.filter((r) => r.year_basis !== "estimate").length}; running records:`);
  for (const r of rows) if (+r.midpoint > best) { best = +r.midpoint; console.log(" ", r.year, r.polity, r.number_from, r.number_to, r.year_basis); }
}
console.log("\ncrises", C.length, C[0].year_from, C.at(-1).year_from);
const keys = Object.keys(C[0]).slice(6);
for (const k of keys) { const yes = C.filter((c) => /present$/.test(c[k])).length, no = C.filter((c) => /absent$/.test(c[k])).length; console.log(" ", k, pct(yes, yes + no), "of all", pct(yes, C.length)); }
const cons = C.map((c) => [keys.filter((k) => k !== "successful_revolution" && k !== "lasted_over_a_century" && /present$/.test(c[k])).length, c.crisis, c.year_from]).sort((a, b) => b[0] - a[0]);
console.log("  most consequences", cons.slice(0, 5));
const era = (o) => (+(o.year_from || pol.get(o.polity_id).start_year) < 1 ? "BCE" : "CE");
const by = {};
for (const o of O) if (o.variable === "moralizing_enforcement_in_afterlife" && ["present", "absent"].includes(o.value)) { const r = (by[pol.get(o.polity_id).region] ??= { BCE: [0, 0], CE: [0, 0] })[era(o)]; r[1]++; if (o.value === "present") r[0]++; }
console.log("\nafterlife punishment, present/coded, before and after 1 CE, regions with 3+ of each:");
for (const [r, e] of Object.entries(by)) if (e.BCE[1] >= 3 && e.CE[1] >= 3) console.log(" ", r, e.BCE.join("/"), "->", e.CE.join("/"));
