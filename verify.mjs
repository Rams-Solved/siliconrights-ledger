#!/usr/bin/env node
// Checks the Silicon Rights ledger against the hashes saved in this repository.
//   node verify.mjs           check only
//   node verify.mjs --write   check, then save today's hashes (used by the daily job)
// Needs Node 20 or later. No dependencies.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const anchorsDir = path.join(here, "anchors");
const base = process.env.LEDGER_URL ?? "https://siliconrights.com";
const GENESIS = "0".repeat(64);
// Entries made before salts existed have none, and hash only the first three fields.
const content = (e) => JSON.stringify([e.displayName, e.aiName, e.website, ...(e.salt ? [e.salt, e.wishes, ...(e.proofs ? [e.proofs] : [])] : [])]);
const sha256 = (s) => createHash("sha256").update(s, "utf8").digest("hex");

function fail(msg) {
  console.error(`FAILED: ${msg}`);
  process.exit(1);
}

const entries = [];
let before = null;
do {
  const res = await fetch(`${base}/api/ledger?limit=200${before ? `&before=${before}` : ""}`);
  if (!res.ok) fail(`could not load the ledger (HTTP ${res.status})`);
  const page = await res.json();
  entries.push(...page.entries);
  before = page.next;
} while (before);
entries.reverse();

let prev = GENESIS;
entries.forEach((e, i) => {
  if (e.seq !== i + 1) fail(`entry ${i + 1} is missing`);
  if (e.prevHash !== prev) fail(`entry ${e.seq} does not link to the one before it`);
  if (!e.redacted && sha256(content(e)) !== e.contentHash) {
    fail(`entry ${e.seq} has been changed`);
  }
  if (sha256([e.seq, e.number, e.sourceType, e.createdAt, e.contentHash, e.prevHash].join("|")) !== e.hash) {
    fail(`entry ${e.seq} has the wrong hash`);
  }
  prev = e.hash;
});
console.log(`Chain intact: ${entries.length} entries, latest hash ${prev}`);

const files = existsSync(anchorsDir) ? readdirSync(anchorsDir).filter((f) => f.endsWith(".json")).sort() : [];
for (const f of files) {
  const a = JSON.parse(readFileSync(path.join(anchorsDir, f), "utf8"));
  const live = a.count === 0 ? GENESIS : entries[a.count - 1]?.hash;
  if (live !== a.head) fail(`the live ledger no longer matches the copy saved on ${a.date}`);
}
console.log(`Matches all ${files.length} saved daily copies`);

if (process.argv.includes("--write")) {
  const date = new Date().toISOString().slice(0, 10);
  const file = path.join(anchorsDir, `${date}.json`);
  if (existsSync(file)) {
    console.log(`${date} is already saved`);
  } else {
    // Hashes only: this repository is permanent, so names and links must never be written here.
    const body = `${JSON.stringify({ date, count: entries.length, head: prev }, null, 2)}\n`;
    mkdirSync(anchorsDir, { recursive: true });
    writeFileSync(file, body);
    writeFileSync(path.join(here, "latest.json"), body);
    writeFileSync(path.join(here, "hashes.txt"), entries.map((e) => `${e.seq} ${e.hash}\n`).join(""));
    console.log(`Saved ${date}`);
  }
}
