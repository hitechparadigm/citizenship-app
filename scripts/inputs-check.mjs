#!/usr/bin/env node
// Checks that the source register (inputs/INDEX.md) matches the files in inputs/sources/.
//   node scripts/inputs-check.mjs [--root <dir>]
// Exit 1 when a source file is not registered, a row points to a missing file, an id repeats or is malformed, a date or sensitivity is invalid,
// a confidential or private source is outside inputs/private/, or a "superseded by" names an id that does not exist.
import { readFileSync, existsSync, readdirSync, statSync, realpathSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const isMain = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
const SENSITIVITY = ["public", "internal", "confidential", "private"];
const IGNORED = new Set([".gitkeep", ".DS_Store"]);

/** Reads the register table. Rows are `| Id | File | Type | Date | Supplied by | Sensitivity | Status | Note |`. */
export function parseRegister(text) {
  const rows = [];
  let inTable = false;
  for (const line of String(text).split(/\r?\n/)) {
    if (/^\|\s*Id\s*\|\s*File\s*\|/i.test(line)) { inTable = true; continue; }
    if (!inTable) continue;
    if (!line.trim().startsWith("|")) { if (line.trim() === "") continue; break; }
    if (/^\|\s*-{2,}/.test(line)) continue;
    const c = line.trim().replace(/^\||\|$/g, "").split("|").map((x) => x.trim());
    if (c.length < 7) continue;
    rows.push({ id: c[0], file: c[1], type: c[2], date: c[3], by: c[4], sensitivity: c[5].toLowerCase(), status: c[6] });
  }
  return rows;
}

export function checkInputs({ indexText, files, exists }) {
  const problems = [];
  const rows = parseRegister(indexText);
  if (!/^\|\s*Id\s*\|\s*File\s*\|/im.test(String(indexText))) problems.push("INDEX.md has no register table (keep the header `| Id | File | Type | Date | Supplied by | Sensitivity | Status | Note |`)");
  const ids = new Set();
  const registered = new Set();
  for (const r of rows) {
    if (!/^S-\d{3,}$/.test(r.id)) problems.push(`${r.id || "(blank)"}: id must look like S-001`);
    if (ids.has(r.id)) problems.push(`${r.id}: id appears twice in the register`);
    ids.add(r.id);
    registered.add(r.file);
    if (!r.file) problems.push(`${r.id}: no file`);
    const isPrivate = r.file.startsWith("inputs/private/");
    if (r.file && !isPrivate && !exists(r.file)) problems.push(`${r.id}: file ${r.file} does not exist`);
    if (!SENSITIVITY.includes(r.sensitivity)) problems.push(`${r.id}: sensitivity "${r.sensitivity}" must be one of ${SENSITIVITY.join(", ")}`);
    if ((r.sensitivity === "confidential" || r.sensitivity === "private") && r.file && !isPrivate) problems.push(`${r.id}: a ${r.sensitivity} source must live in inputs/private/ (only a summary belongs in the repository)`);
    if (!(r.date === "unknown" || /^\d{4}-\d{2}-\d{2}$/.test(r.date))) problems.push(`${r.id}: date "${r.date}" must be YYYY-MM-DD or unknown`);
  }
  for (const r of rows) {
    const m = r.status.match(/^superseded by\s+(\S+)/i);
    if (m && !ids.has(m[1].replace(/[.,;]+$/, ""))) problems.push(`${r.id}: superseded by ${m[1]}, which is not in the register`);
  }
  for (const f of files) if (!registered.has(f)) problems.push(`${f}: file is not in the register (add a row to inputs/INDEX.md with the next free id)`);
  return problems;
}

function listFiles(dir, root) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    if (IGNORED.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listFiles(p, root));
    else out.push(relative(root, p).split("\\").join("/"));
  }
  return out.sort();
}

function main() {
  const i = process.argv.indexOf("--root");
  const root = i > 0 && process.argv[i + 1] ? process.argv[i + 1] : process.cwd();
  const indexPath = join(root, "inputs/INDEX.md");
  if (!existsSync(indexPath)) { console.error("inputs-check: inputs/INDEX.md not found (run from the project root, or pass --root)"); process.exit(2); }
  const problems = checkInputs({ indexText: readFileSync(indexPath, "utf8"), files: listFiles(join(root, "inputs/sources"), root), exists: (f) => existsSync(join(root, f)) });
  if (problems.length) { console.error(`inputs-check: ${problems.length} problem(s)\n- ` + problems.join("\n- ")); process.exit(1); }
  console.log("inputs-check: OK");
}
if (isMain) main();
