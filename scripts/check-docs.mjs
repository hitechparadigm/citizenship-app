#!/usr/bin/env node
// Keeps the documentation true. Run in CI, before every push to main, and in the agent checks.
//   node scripts/check-docs.mjs                 structural checks (below)
//   node scripts/check-docs.mjs --push <range>  also: code changes in <range> must come with doc changes
// Structural checks, over every tracked Markdown file:
//   1. Relative links point to files that exist.
//   2. Repo paths in `backticks` (scripts/..., infra/lib/..., docs/..., .github/...) exist.
//   3. `npm run <script>` commands exist in a package.json.
//   4. docs/README.md lists every file in docs/, and docs/decisions/README.md lists every ADR.
//   5. Facts that drift: the Lambda runtime and the free-lesson count match the code.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, dirname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sh = (c) => execSync(c, { cwd: root, encoding: "utf8" }).trim();
const problems = [];
const md = sh("git ls-files '*.md'").split("\n").filter((f) => f && !f.includes("node_modules") && !f.startsWith(".kiro/specs/"));
const npmScripts = new Set(["app", "backend", "infra"].flatMap((d) => Object.keys(JSON.parse(readFileSync(join(root, d, "package.json"), "utf8")).scripts ?? {})));
["start", "test", "install", "ci"].forEach((s) => npmScripts.add(s));
// Generated, git-ignored files (admin/config.js, cdk-outputs.*) may be named without existing in a fresh clone.
const ignored = (p) => { try { execSync(`git check-ignore -q "${p}"`, { cwd: root }); return true; } catch { return false; } };
const pathRoots = /^(\.\/)?(scripts|infra|backend|app|content|landing|admin|docs|\.github|\.githooks|\.kiro)\//;

for (const file of md) {
  const text = readFileSync(join(root, file), "utf8");
  const lines = text.split("\n");
  let fence = false;
  lines.forEach((line, i) => {
    if (/^\s*```/.test(line)) { fence = !fence; }
    const at = `${file}:${i + 1}`;
    // 1. relative links
    for (const [, target] of line.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:|#)/.test(target)) continue;
      const p = resolve(join(root, dirname(file)), target.split("#")[0]);
      if (!existsSync(p)) problems.push(`${at}: broken link → ${target}`);
    }
    // 2. repo paths in backticks (globs, placeholders and ~ paths are skipped)
    if (!fence) for (const [, ref] of line.matchAll(/`([^`\s]+)`/g)) {
      const p = ref.replace(/[),.:;]+$/, "").replace(/:\d+(-\d+)?$/, "");
      if (!pathRoots.test(p) || /[*<>{}$]|\.\.\./.test(p)) continue;
      if (!existsSync(join(root, p)) && !ignored(p)) problems.push(`${at}: refers to missing path ${p}`);
    }
    // 3. npm scripts
    for (const [, s] of line.matchAll(/npm run (?:-s )?([a-z][\w:-]*)/g)) {
      if (s.endsWith(":") || s.endsWith("*")) continue; // placeholder like deploy:<env>
      if (!npmScripts.has(s)) problems.push(`${at}: npm run ${s} — no such script`);
    }
  });
}

// 4. indexes
const docsIndex = readFileSync(join(root, "docs/README.md"), "utf8");
for (const f of readdirSync(join(root, "docs")).filter((f) => f.endsWith(".md") && f !== "README.md")) {
  if (!docsIndex.includes(`(${f})`)) problems.push(`docs/README.md: not listed in the index → ${f}`);
}
const adrIndex = readFileSync(join(root, "docs/decisions/README.md"), "utf8");
for (const f of readdirSync(join(root, "docs/decisions")).filter((f) => /^\d{4}-.*\.md$/.test(f))) {
  if (!adrIndex.includes(`(${f})`)) problems.push(`docs/decisions/README.md: ADR not listed → ${f}`);
}

// 5. facts that drift
const stack = readFileSync(join(root, "infra/lib/stack.ts"), "utf8");
const runtime = stack.match(/Runtime\.NODEJS_(\d+)_X/)?.[1];
for (const file of md) {
  readFileSync(join(root, file), "utf8").split("\n").forEach((line, i) => {
    const m = line.match(/\bNode(?:\.js)? (\d{2})\b/);
    if (m && runtime && m[1] !== runtime && /lambda|runtime|arm64/i.test(line)) problems.push(`${file}:${i + 1}: says Node ${m[1]} for Lambda, code uses ${runtime}`);
  });
}
const seed = JSON.parse(readFileSync(join(root, "content/dist/seed.json"), "utf8"));
const nLessons = seed.lessons.length;
for (const file of ["README.md", ".kiro/steering/product.md"]) {
  readFileSync(join(root, file), "utf8").split("\n").forEach((line, i) => {
    const m = line.match(/All (\d+)( lessons)?\b/);
    if (m && /lesson/i.test(line) && Number(m[1]) !== nLessons) problems.push(`${file}:${i + 1}: says ${m[1]} lessons, content has ${nLessons}`);
    const q = line.match(/All (\d+)( questions)?\b/);
    if (q && /question/i.test(line) && Number(q[1]) !== seed.questions.length) problems.push(`${file}:${i + 1}: says ${q[1]} questions, content has ${seed.questions.length}`);
  });
}

// --push <range>: code that changes behaviour must ship with a doc change in the same push.
const pushAt = process.argv.indexOf("--push");
if (pushAt > 0) {
  const range = process.argv[pushAt + 1];
  const changed = sh(`git diff --name-only ${range}`).split("\n").filter(Boolean);
  const code = changed.filter((f) => /^(infra\/(lib|bin)\/|backend\/src\/routes\/|backend\/src\/index\.ts|\.github\/workflows\/|scripts\/|\.githooks\/|infra\/cdk\.json|app\/app\.json|app\/eas\.json)/.test(f));
  const docs = changed.filter((f) => /\.md$/.test(f));
  const optedOut = /^Docs: none\b/m.test(sh(`git log --format=%B ${range}`));
  if (code.length && !docs.length && !optedOut) {
    problems.push(`This push changes ${code.length} file(s) that docs describe (${code.slice(0, 4).join(", ")}${code.length > 4 ? ", …" : ""})\n` +
      `  but no Markdown file. Update the doc that describes them (docs/README.md maps topics to docs), or, if nothing\n` +
      `  user- or operator-visible changed, add a line "Docs: none" (with a reason) to a commit message in the push.`);
  }
}

if (problems.length) {
  console.error(`check-docs: ${problems.length} problem(s)\n- ` + problems.join("\n- "));
  process.exit(1);
}
console.log(`check-docs: OK (${md.length} Markdown files)`);
