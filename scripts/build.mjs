// archive/ -> data/*.csv. Run: npm install && node scripts/fetch.mjs && node scripts/build.mjs
import ExcelJS from "exceljs";
import { checkXlsx } from "./source.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const json = (f) => JSON.parse(readFileSync(new URL(f, root), "utf8"));
const assert = (ok, msg) => { if (!ok) throw new Error(msg); };
const clean = (v) => {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") v = v.richText ? v.richText.map((t) => t.text).join("") : v.text ?? v.result ?? "";
  return String(v).replace(/[\s\u00a0\u200b]+/g, " ").trim();
};

const ENT = { "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
const plain = (v) => clean(clean(v).replace(/<[^>]+>/g, " ").replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (e) => ENT[e]));

checkXlsx(new URL("archive/Polaris2026.xlsx", root));
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(new URL("archive/Polaris2026.xlsx", root).pathname);
const sheet = (name, header) => {
  const ws = wb.getWorksheet(name);
  assert(ws, `sheet missing: ${name}`);
  const head = ws.getRow(1).values.slice(1).map(clean);
  assert(header.every((h, i) => head[i] === h), `${name}: header changed: ${head}`);
  const rows = [];
  ws.eachRow((r, n) => {
    if (n === 1) return;
    const o = Object.fromEntries(head.map((h, i) => [h, clean(r.getCell(i + 1).value)]));
    if (Object.values(o).some((v) => v !== "")) rows.push(o);
  });
  return rows;
};

// ---- rules -------------------------------------------------------------
// Seshat's codes are a certainty prefix plus P, A or U. "I" inferred, "S" suspected, none: confident.
const CODES = {
  P: ["present", "confident"], A: ["absent", "confident"], U: ["unknown", "confident"],
  IP: ["present", "inferred"], IA: ["absent", "inferred"], IU: ["unknown", "inferred"],
  SP: ["present", "suspected"], SA: ["absent", "suspected"], SU: ["unknown", "suspected"],
  "A~P": ["absent_to_present", "confident"], "P~A": ["present_to_absent", "confident"],
  // Seshat's export spells these out for some religion variables and drops the certainty.
  present: ["present", ""], absent: ["absent", ""], unknown: ["unknown", ""],
  DIS: ["disputed", ""],
  "suspected unknown": ["unknown", "suspected"], "inferred absent": ["absent", "inferred"],
};
const NOT_CODED = new Set(["", "uncoded", "Uncoded", "NO_VALUE_ON_WIKI"]);
// Marked "private" in Seshat's codebook although its public Polaris file includes them. Published here
// because the release file does (Rufus Pollock's decision, 2026-12-29); to be checked with Seshat.
const MARKED_PRIVATE = (v) => v === "human_sacrifice" || varDefs.get(v)?.sheet_name === "Luxury goods";
const CODEBOOK_NAME = {
  lux_precious_metal: "luxury:precious_metal", lux_precious_stone: "luxury:precious_stone", lux_fine_ceramic_wares: "luxury:fine_ceramic_wares",
  lux_statuary: "luxury:statuary", luxury_drink_alcohol: "luxury:luxury_drink/alcohol",
  sync_rel_pra_ind_beli: "syncretism_of_religious_practices_at_the_level_of_individual_believers",
};
const UNITS = {
  polity_population: "people", population_of_the_largest_settlement: "people", polity_territory: "km2",
  polity_scale_of_supracultural_interaction: "km2", largest_communication_distance: "km",
  fastest_individual_communication: "days", long_wall: "km", settlement_hierarchy: "levels",
  administrative_level: "levels", religious_level: "levels", military_level: "levels",
};
// Corrected from Seshat's own live database, where the figure is now 673,397 (record 821, read 2026-12-29).
const FIX = { "at_habsburg_2|polity_territory|673396908": "673397" };
// Still wrong at the source: kept, flagged, and left out of the charts.
const DOUBT = {
  "us_united_states_of_america_reconstruction|population_of_the_largest_settlement|1880":
    "Implausible: New York is given as 11,911,608 in 1880 but 923,944 in 1870 and 2,507,414 in 1890",
};

// ---- polities ----------------------------------------------------------
const polities = sheet("Polities", ["polity_number", "polity_id", "long_name", "seshat_region", "homeNGA", "start_year", "end_year"]);
const P = new Map(polities.map((p) => [p.polity_id, p]));
assert(P.size === polities.length, "polity_id not unique");
for (const p of polities) assert(+p.start_year <= +p.end_year, `${p.polity_id}: dates reversed`);

// ---- observations ------------------------------------------------------
// Two variables are called precious_metal (money, and luxury goods), so luxury goods get their own prefix.
const cbKey = (v) => (v.category === "Luxury Goods" ? `luxury:${v.name}` : v.name);
const cbRows = json("archive/codebook.json");
const codebook = new Map(cbRows.map((v) => [cbKey(v), v]));
assert(codebook.size === cbRows.length, "two codebook entries share a name");
const entry = (v) => codebook.get(CODEBOOK_NAME[v] ?? v) ?? (varDefs.get(v)?.sheet_name === "Luxury goods" ? codebook.get(`luxury:${v}`) : undefined);
const varDefs = new Map(sheet("Variables", ["variable_name", "section", "sheet_name"]).map((v) => [v.variable_name, v]));
const H = ["seshat_region", "polity_number", "polity_id", "section", "variable_name", "value_from", "value_to", "year_from", "year_to", "is_disputed", "is_uncertain"];
const stats = { read: 0, not_coded: 0, duplicate: 0, fixed: 0 };
const obs = [], seen = new Set();
const flag = (s) => (s === "" ? "" : ["true", "1"].includes(s.toLowerCase()) ? "true" : "false");
const int = (s, what) => { assert(s === "" || /^-?\d+$/.test(s), `not a whole number: ${what} ${s}`); return s; };
for (const name of ["General", "Social complexity", "Warfare", "Religion", "Luxury goods"]) {
  for (const r of sheet(name, H)) {
    stats.read++;
    const v = r.variable_name, id = r.polity_id;
    if (NOT_CODED.has(r.value_from)) { stats.not_coded++; continue; }
    assert(P.has(id), `unknown polity ${id}`);
    const cb = entry(v);
    assert(cb, `no codebook entry: ${v}`);
    assert(cb.access !== "private" || MARKED_PRIVATE(v), `newly private: ${v}`);
    const o = { polity_id: id, variable: v, value: "", certainty: "", number_from: "", number_to: "", year_from: int(r.year_from, v), year_to: int(r.year_to, v), is_disputed: flag(r.is_disputed), is_uncertain: flag(r.is_uncertain) };
    if (cb.type === "RANGE") {
      const fix = FIX[`${id}|${v}|${r.value_from}`];
      if (fix) { stats.fixed++; r.value_from = r.value_to = fix; }
      assert([r.value_from, r.value_to].every((x) => x === "" || Number.isFinite(+x)), `${v}: not a number: ${r.value_from}`);
      o.number_from = r.value_from;
      o.number_to = r.value_to || r.value_from;
    } else {
      const code = CODES[r.value_from];
      if (code) [o.value, o.certainty] = code;
      else { assert(cb.type !== "A/P/U/~", `${v}: unexpected code ${r.value_from}`); o.value = r.value_from; }
    }
    const key = JSON.stringify(o);
    if (seen.has(key)) { stats.duplicate++; continue; }
    seen.add(key);
    obs.push(o);
  }
}
assert(stats.fixed === Object.keys(FIX).length, "a correction no longer applies");
assert(stats.read === obs.length + stats.not_coded + stats.duplicate, "rows unaccounted for");
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const varOrder = [...varDefs.keys()];
obs.sort((a, b) => cmp(a.polity_id, b.polity_id) || varOrder.indexOf(a.variable) - varOrder.indexOf(b.variable) || (+a.year_from || -1e6) - (+b.year_from || -1e6) || cmp(JSON.stringify(a), JSON.stringify(b)));
const observations = obs.map((o, i) => ({ row_id: i + 1, ...o }));

// ---- variables ---------------------------------------------------------
const byVar = Map.groupBy(obs, (o) => o.variable);
const variables = [...byVar].map(([v, rows]) => {
  const cb = entry(v);
  return {
    variable: v, label: clean(cb.label), group: clean(cb.group), category: clean(cb.category).replace("Religios", "Religious"),
    value_type: cb.type === "RANGE" ? "number" : cb.type === "A/P/U/~" ? "code" : "text", unit: UNITS[v] ?? "",
    definition: plain(cb.definition), polities_coded: new Set(rows.map((r) => r.polity_id)).size, observations: rows.length,
  };
}).sort((a, b) => varOrder.indexOf(a.variable) - varOrder.indexOf(b.variable));
for (const v of variables) assert(v.value_type !== "number" || v.unit, `no unit: ${v.variable}`);

const varsOf = Map.groupBy(obs, (o) => o.polity_id);
const politiesOut = polities.map((p) => ({
  polity_id: p.polity_id, name: p.long_name, region: p.seshat_region, home_area: p.homeNGA, start_year: p.start_year, end_year: p.end_year,
  variables_coded: new Set((varsOf.get(p.polity_id) ?? []).map((o) => o.variable)).size, seshat_number: p.polity_number,
})).sort((a, b) => a.start_year - b.start_year || cmp(a.polity_id, b.polity_id));

// ---- crises ------------------------------------------------------------
const CONSEQ = { decline: "population_decline", collapse: "population_collapse", epidemic: "epidemic", downward_mobility: "elite_downward_mobility", extermination: "elite_extermination", uprising: "uprising", revolution: "revolution", successful_revolution: "successful_revolution", civil_war: "civil_war", century_plus: "lasted_over_a_century", fragmentation: "fragmentation", capital: "capital_lost", conquest: "external_conquest", assassination: "ruler_assassinated", depose: "ruler_deposed", constitution: "constitution_change", labor: "labour_change", unfree_labor: "unfree_labour_change", suffrage: "suffrage_change", public_goods: "public_goods_change", religion: "religion_change" };
const names = new Map(json("archive/crisis-names.json").map((c) => [`${c.polity_id}|${c.year_from}|${c.year_to}`, clean(c.name)]));
const crises = sheet("CrisisDB - Crisis consequences", ["seshat_region", "polity_number", "polity_id"]).map((c) => {
  assert(P.has(c.polity_id), `crisis: unknown polity ${c.polity_id}`);
  const o = { polity_id: c.polity_id, polity: P.get(c.polity_id).long_name, crisis: names.get(`${c.polity_id}|${c.year_from}|${c.year_to}`) ?? "", year_from: int(c.year_from), year_to: int(c.year_to), next_polity_id: c.other_polity_id };
  for (const [src, out] of Object.entries(CONSEQ)) {
    assert(CODES[c[src]], `crisis code ${src}=${c[src]}`);
    // Certainty is kept in the value, to keep one row per crisis.
    const [val, cert] = CODES[c[src]];
    o[out] = val === "unknown" || !cert || cert === "confident" ? val : `${cert}_${val}`;
  }
  return o;
}).sort((a, b) => a.year_from - b.year_from || cmp(a.polity_id, b.polity_id));

// ---- crisis-consequences: how often each one followed ------------------------
const crisisSummary = Object.values(CONSEQ).map((k) => {
  const n = (re) => crises.filter((c) => re.test(c[k])).length;
  const yes = n(/present$/), no = n(/absent$/);
  return { consequence: k.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase()), crises_with: yes, crises_without: no, crises_unknown: crises.length - yes - no, pct_of_known: Math.round((100 * yes) / (yes + no)) };
}).sort((a, b) => b.pct_of_known - a.pct_of_known || b.crises_with - a.crises_with);

// ---- polity-scale: size estimates, ready to chart ------------------------
const MEASURE = { polity_population: "population", polity_territory: "territory_km2", population_of_the_largest_settlement: "largest_settlement" };
const scale = obs.filter((o) => MEASURE[o.variable]).map((o) => {
  const p = P.get(o.polity_id), dated = o.year_from !== "";
  const a = +(dated ? o.year_from : p.start_year), b = +(dated ? o.year_to || o.year_from : p.end_year);
  return {
    measure: MEASURE[o.variable], polity_id: o.polity_id, polity: p.long_name, region: p.seshat_region,
    year: Math.round((a + b) / 2), year_basis: dated ? "estimate" : "polity_midpoint", number_from: o.number_from, number_to: o.number_to,
    midpoint: (+o.number_from + +o.number_to) / 2, issue: DOUBT[`${o.polity_id}|${o.variable}|${o.year_from}`] ?? "",
  };
}).sort((a, b) => cmp(a.measure, b.measure) || a.year - b.year || cmp(a.polity_id, b.polity_id) || a.midpoint - b.midpoint).map((r, i) => ({ row_id: i + 1, ...r }));
assert(scale.filter((r) => r.issue).length === Object.keys(DOUBT).length, "a flagged value no longer matches");

// ---- beliefs-by-century --------------------------------------------------
// For each marker year: polities whose coding covers that year, and the share coded present.
// A change during the period counts as present. "Unknown" is left out of the share.
const YES = new Set(["present", "absent_to_present", "present_to_absent"]);
const share = (variable, year) => {
  const yes = new Set(), no = new Set(), all = new Set();
  for (const o of byVar.get(variable)) {
    const p = P.get(o.polity_id);
    const a = +(o.year_from || p.start_year), b = +(o.year_to || o.year_from || p.end_year);
    if (a > year || b < year) continue;
    all.add(o.polity_id);
    if (YES.has(o.value)) yes.add(o.polity_id); else if (o.value === "absent") no.add(o.polity_id);
  }
  for (const id of yes) no.delete(id);
  const n = yes.size + no.size;
  return [n, n ? Math.round((1000 * yes.size) / n) / 10 : "", all.size - n];
};
const beliefs = [];
for (let y = -1500; y <= 1750; y += 250) {
  const year = y === 0 ? 1 : y;
  const [an, any, au] = share("moralizing_supernatural_punishment_and_reward", year);
  const [bn, after, bu] = share("moralizing_enforcement_in_afterlife", year);
  const [cn, primary, cu] = share("moralizing_supernatural_concern_is_primary", year);
  beliefs.push({ year, any_punishment_pct: any, any_punishment_polities: an, any_punishment_unknown: au, after_death_pct: after, after_death_polities: bn, after_death_unknown: bu, main_concern_pct: primary, main_concern_polities: cn, main_concern_unknown: cu });
}

// ---- write -------------------------------------------------------------
mkdirSync(new URL("data/", root), { recursive: true });
const q = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
for (const [name, rows] of Object.entries({ polities: politiesOut, observations, variables, crises, "polity-scale": scale, "beliefs-by-century": beliefs, "crisis-consequences": crisisSummary })) {
  const head = Object.keys(rows[0]);
  writeFileSync(new URL(`data/${name}.csv`, root), [head.join(","), ...rows.map((r) => head.map((h) => q(r[h])).join(","))].join("\n") + "\n");
  console.log(name, rows.length);
}
console.log(stats, "crises without a name:", crises.filter((c) => !c.crisis).length);
