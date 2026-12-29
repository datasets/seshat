// The one source file this dataset is built from, pinned by its SHA-256.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const SHA256 = "cf60c9f76eeda6db545521831a9201e65c64d2b74d4aeb55445cd2b564456c41";
export function checkXlsx(url) {
  const sha = createHash("sha256").update(readFileSync(url)).digest("hex");
  if (sha !== SHA256) throw new Error(`Polaris2026.xlsx is not the pinned release: SHA-256 ${sha}`);
}
