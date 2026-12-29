// Downloads the sources into archive/.
// 1. Polaris2026.xlsx, Seshat's public data release, from a pinned commit (checked by SHA-256).
//    Not committed here: it holds variables Seshat's codebook marks "private" (see WITHHELD in build.mjs).
// 2. codebook.json (definitions) and crisis-names.json, from the public Seshat API.
//    Committed, because the API changes. Refetched only with --refresh.
// Licence: CC BY-SA 4.0 (https://seshat-db.com/terms/current/, sections 5 and 6), read 2026-12-29.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const COMMIT = "55ca5fbc2b563ddbbc1a3413071d4bd243d0a5fa";
const SHA256 = "cf60c9f76eeda6db545521831a9201e65c64d2b74d4aeb55445cd2b564456c41";
const XLSX = `https://raw.githubusercontent.com/Seshat-Global-History-Databank/build_polaris_dataset/${COMMIT}/Polaris2026.xlsx`;
const API = "https://seshat-db.com/api";
const root = new URL("../", import.meta.url);
const get = async (url) => {
  const res = await fetch(url, { headers: { "user-agent": "DataHub (datahub.io)" }, signal: AbortSignal.timeout(90000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res;
};
const pages = async (path) => {
  const rows = [];
  let count;
  for (let url = `${API}/${path}/`; url; ) {
    const d = await (await get(url)).json();
    count ??= d.count;
    if (d.count !== count) throw new Error(`${path}: count changed during download`);
    rows.push(...d.results);
    url = d.next;
  }
  if (rows.length !== count) throw new Error(`${path}: got ${rows.length} of ${count}`);
  return rows;
};
const save = (name, value) => writeFileSync(new URL(`archive/${name}`, root), JSON.stringify(value, null, 1) + "\n");

mkdirSync(new URL("archive/", root), { recursive: true });
const xlsx = new URL("archive/Polaris2026.xlsx", root);
if (!existsSync(xlsx)) writeFileSync(xlsx, Buffer.from(await (await get(XLSX)).arrayBuffer()));
const sha = createHash("sha256").update(readFileSync(xlsx)).digest("hex");
if (sha !== SHA256) throw new Error(`Polaris2026.xlsx: unexpected SHA-256 ${sha}`);

if (process.argv.includes("--refresh") || !existsSync(new URL("archive/codebook.json", root))) {
  const [vars, sections, crises] = await Promise.all(["core/variable-hierarchies", "core/sections", "crisisdb/crisis-consequences"].map(pages));
  const sec = new Map(sections.map((s) => [s.id, s]));
  save("codebook.json", vars.filter((v) => v.who_can_access !== "private").map((v) => ({
    name: v.canonical_name, label: v.name, access: v.who_can_access, type: v.data_type, unit: v.data_unit,
    group: sec.get(v.section)?.seshat_db_section, category: sec.get(v.section)?.name, definition: v.explanation, endpoint: v.api_endpoint,
  })));
  save("crisis-names.json", crises.map((c) => ({ polity_id: c.polity?.name, year_from: c.year_from, year_to: c.year_to, name: c.name })));
}
console.log("archive/ ready");
