#!/usr/bin/env node
// Builds the delivery portal: a static website with the project's requirements, architecture, security, operations, status and
// insights, generated from the repository and the tracker. It is a view: never edit the output, edit the sources and rebuild.
//
//   node scripts/delivery-portal.mjs snapshot [--max-age 30m]       read GitHub (issues, sub-issues, board status, deploy runs, releases) and git
//   node scripts/delivery-portal.mjs build [--audience internal|client] [--out DIR]   render from the snapshot and the files (no network)
//   node scripts/delivery-portal.mjs all [--max-age 30m] [--audience ...]            snapshot if older than --max-age, then build
//   --quiet: never exits non-zero, one line of output.  --hook: as --quiet, but prints nothing (the line goes to .delivery/portal/last-run.txt)
//
// Output: .delivery/portal/site/ (internal) or .delivery/portal/site-client/ (client), plus .delivery/portal/snapshot.json. Git ignores all of it.
// Safety: no JavaScript, a strict Content-Security-Policy, no third-party requests, every input escaped (lib/markdown.mjs), private sources never
// read, and the client audience leaves out the sections marked internal. Numbers come from lib/stats.mjs; nothing is estimated by a model.
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync, rmSync, realpathSync, mkdtempSync } from "node:fs";
import { join, dirname, relative, sep, posix, basename } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { renderMarkdown, escapeHtml as esc, safeUrl, slugify } from "./lib/markdown.mjs";
import { computeStats, statusOf, typeOf, labelsOf, has, isEpic, isDropped, DAY, isoDay } from "./lib/stats.mjs";
import { lintIssue } from "./delivery-lint.mjs";
import { parseRegister } from "./inputs-check.mjs";
import { autonomyOf } from "./lib/autonomy.mjs";
import { decidersOf, holderOf } from "./lib/team.mjs";

const isMain = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
const here = dirname(fileURLToPath(import.meta.url));
export const SNAPSHOT_VERSION = 1;
const AUDIENCES = ["internal", "client"];
const PHASES = ["Ideation", "Inception", "Construction", "Operation"];
const read = (p) => readFileSync(p, "utf8");
const readJson = (p, d) => { try { return JSON.parse(read(p)); } catch { return d; } };
const toPosix = (p) => p.split(sep).join("/");

export const DEFAULT_CONFIG = {
  title: "Delivery portal",
  deployWorkflow: "Deploy",
  statusDir: "docs/status",
  aidlcDir: "aidlc",
  clientIssueTypes: ["epic", "story"],
  diagrams: "auto",
  refresh: "on-stop",
  sections: [
    { id: "discovery", title: "Discovery", phase: "Ideation", audience: ["internal"], docs: ["inputs/brief.md", "docs/raid-log.md"] },
    { id: "architecture", title: "Architecture", phase: "Inception", audience: ["internal", "client"], docs: ["docs/architecture.md", "docs/data-model.md", "docs/api.md"], adrDir: "docs/decisions" },
    { id: "security", title: "Security", phase: "Construction", audience: ["internal"], docs: ["docs/security.md", "docs/threat-model.md"] },
    { id: "operations", title: "Operations", phase: "Operation", audience: ["internal"], docs: ["docs/operations.md", "docs/runbook.md", "docs/ci-cd.md", "docs/environments.md"] },
    { id: "ways-of-working", title: "Ways of working", audience: ["internal", "client"], docs: ["docs/end-to-end.md", "docs/delivery.md", "docs/writing-issues.md", "docs/agents.md"] },
  ],
};

export function loadConfig(root) {
  const portal = readJson(join(root, ".delivery", "portal.json"), {});
  const project = readJson(join(root, ".delivery", "config.json"), {});
  const cfg = { ...DEFAULT_CONFIG, ...portal, sections: portal.sections ?? DEFAULT_CONFIG.sections };
  cfg.repo = portal.repo ?? project.repo ?? null;
  cfg.projectNumber = portal.projectNumber ?? project.projectNumber ?? null;
  cfg.specsDir = String(project.specsDir ?? "specs").replace(/\/+$/, "");
  cfg.project = { autonomy: project.autonomy, gates: project.gates, team: project.team, owner: project.owner, integration: project.integration };
  cfg.projectTitle = portal.projectTitle ?? project.project ?? null;
  cfg.repoUrl = cfg.repo && /^[\w.-]+\/[\w.-]+$/.test(cfg.repo) ? `https://github.com/${cfg.repo}` : null;
  return cfg;
}

// =============================================================== snapshot (the only part that talks to GitHub)
const ISSUE_FIELDS = (withBoard) => `number title state stateReason body url createdAt closedAt
  labels(first: 30) { nodes { name } } assignees(first: 10) { nodes { login } }
  parent { number } subIssuesSummary { total completed }
  ${withBoard ? `projectItems(first: 10) { nodes { project { number } fieldValueByName(name: "Status") { ... on ProjectV2ItemFieldSingleSelectValue { name } } } }` : ""}`;

function ghIssues(run, repo, withBoard) {
  const [owner, name] = repo.split("/");
  const out = []; let after = null;
  for (let page = 0; page < 50; page++) {
    const query = `query($owner: String!, $name: String!, $after: String) { repository(owner: $owner, name: $name) { issues(first: 50, after: $after, orderBy: {field: CREATED_AT, direction: ASC}, states: [OPEN, CLOSED]) { pageInfo { hasNextPage endCursor } nodes { ${ISSUE_FIELDS(withBoard)} } } } }`;
    const args = ["api", "graphql", "-f", `query=${query}`, "-F", `owner=${owner}`, "-F", `name=${name}`, ...(after ? ["-F", `after=${after}`] : [])];
    const res = JSON.parse(run("gh", args));
    if (res.errors?.length) throw new Error(res.errors.map((e) => e.message).join("; "));
    const conn = res.data.repository.issues;
    out.push(...conn.nodes);
    if (!conn.pageInfo.hasNextPage) break;
    after = conn.pageInfo.endCursor;
  }
  return out;
}

export function normalizeIssue(n, projectNumber) {
  const items = n.projectItems?.nodes ?? [];
  const item = items.find((x) => projectNumber == null || x.project?.number === Number(projectNumber)) ?? null;
  return {
    number: n.number, title: n.title, state: n.state, stateReason: n.stateReason ?? null, body: n.body ?? "", url: n.url ?? null,
    createdAt: n.createdAt, closedAt: n.closedAt ?? null,
    labels: (n.labels?.nodes ?? n.labels ?? []).map((l) => (typeof l === "string" ? l : l.name)),
    assignees: (n.assignees?.nodes ?? n.assignees ?? []).map((a) => (typeof a === "string" ? a : a.login)),
    parent: n.parent?.number ?? null,
    subIssues: n.subIssuesSummary ? { total: n.subIssuesSummary.total, completed: n.subIssuesSummary.completed } : null,
    boardStatus: item?.fieldValueByName?.name ?? null,
  };
}

/** Parses `git log` output (fields split by \x1f, records by \x1e) into commits that reference issues. */
export function parseCommits(log) {
  return String(log).split("\x1e").map((r) => r.trim()).filter(Boolean).map((r) => {
    const [sha, date, subject, body = ""] = r.split("\x1f");
    const refs = [...new Set([...`${subject}\n${body}`.matchAll(/\b(?:refs|fixes|closes|resolves)\s+((?:#\d+[\s,]*(?:and\s+)?)+)/gi)].flatMap((m) => [...m[1].matchAll(/#(\d+)/g)].map((x) => Number(x[1]))))];
    return { sha, date, subject, refs };
  }).filter((c) => c.sha && c.refs.length);
}

/**
 * Reads the tracker and git. `run(cmd, args)` returns stdout and throws on failure; tests pass a fake.
 * Never throws: what could not be read is recorded in `errors` and the rest is kept.
 */
export function collectSnapshot({ root, config, run = defaultRun, now = Date.now(), previous = null }) {
  const snap = { version: SNAPSHOT_VERSION, fetchedAt: new Date(now).toISOString(), repo: config.repo, git: {}, issues: [], runs: [], releases: [], commits: [], commitTimes: {}, tracker: "unavailable", board: "none", errors: [] };
  const git = (args) => run("git", ["-C", root, ...args]);
  try { snap.git.sha = git(["rev-parse", "HEAD"]).trim(); snap.git.branch = git(["rev-parse", "--abbrev-ref", "HEAD"]).trim(); } catch (e) { snap.errors.push(`git: ${short(e)}`); }
  try { snap.commits = parseCommits(git(["log", "-n", "3000", "--format=%H%x1f%cI%x1f%s%x1f%b%x1e"])); } catch (e) { snap.errors.push(`git log: ${short(e)}`); }
  if (!config.repo) { snap.errors.push("no repository set (repo in .delivery/config.json)"); return keepPrevious(snap, previous); }
  try {
    let raw;
    try { raw = ghIssues(run, config.repo, true); snap.board = "exact"; }
    catch (e) {
      // Reading board status needs the project scope (a user token) or project access (a CI token); fall back to derived status.
      raw = ghIssues(run, config.repo, false); snap.board = "derived";
      snap.errors.push(`board status not readable, derived from labels instead (${short(e)})`);
    }
    snap.issues = raw.map((n) => normalizeIssue(n, config.projectNumber));
    snap.tracker = "ok";
  } catch (e) { snap.errors.push(`issues: ${short(e)}`); }
  try { snap.runs = JSON.parse(run("gh", ["run", "list", "--repo", config.repo, "--workflow", config.deployWorkflow, "--limit", "200", "--json", "conclusion,status,headSha,createdAt,updatedAt,url"])); } catch (e) { snap.errors.push(`deploy runs: ${short(e)}`); }
  try { snap.releases = JSON.parse(run("gh", ["release", "list", "--repo", config.repo, "--limit", "30", "--json", "name,tagName,publishedAt,isLatest"])); } catch (e) { snap.errors.push(`releases: ${short(e)}`); }
  for (const r of snap.runs.slice(0, 200)) { try { snap.commitTimes[r.headSha] = git(["show", "-s", "--format=%cI", r.headSha]).trim(); } catch { /* commit not in this clone */ } }
  return snap.tracker === "ok" ? snap : keepPrevious(snap, previous);
}
function keepPrevious(snap, previous) {
  if (!previous?.issues?.length) return snap;
  return { ...previous, git: snap.git.sha ? snap.git : previous.git, commits: snap.commits.length ? snap.commits : previous.commits, stale: true, errors: [...snap.errors, `tracker not reachable: showing the snapshot from ${previous.fetchedAt}`] };
}
const short = (e) => String(e?.stderr || e?.message || e).split("\n").find((l) => l.trim())?.slice(0, 160) ?? "error";
const defaultRun = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 128 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"], timeout: 60_000 });

// =============================================================== reading the repository
function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).sort().flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
}
const sectionsOf = (body) => {
  const out = {}; let cur = null;
  for (const line of String(body ?? "").split(/\r?\n/)) { const h = line.match(/^#{2,3}\s+(.+?)\s*$/); if (h) { cur = h[1]; out[cur] = ""; continue; } if (cur) out[cur] += line + "\n"; }
  return out;
};
const findSection = (secs, name) => { const k = Object.keys(secs).find((x) => x.toLowerCase().startsWith(name.toLowerCase())); return k ? secs[k].trim() : ""; };
const verifiedBy = (body) => (String(body ?? "").match(/^\s*verified by\s*:\s*(.+)$/im) ?? [])[1]?.trim() ?? "";
const sourceIds = (text) => [...new Set([...String(text ?? "").matchAll(/\bS-\d{3,}\b/g)].map((m) => m[0]))];
const firstSentence = (md) => { const t = String(md ?? "").replace(/\s+/g, " ").trim(); const m = t.match(/^.{0,240}?[.!?](\s|$)/); return (m ? m[0] : t.slice(0, 240)).trim(); };

// =============================================================== charts (inline SVG, no script)
function lineChart({ series, width = 680, height = 220, label }) {
  const pts = series[0]?.points ?? [];
  if (pts.length < 2) return `<p class="muted">Not enough data for a chart yet.</p>`;
  const max = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.y)));
  const L = 40, R = 10, T = 10, B = 28, w = width - L - R, h = height - T - B;
  const x = (k) => L + (k / (pts.length - 1)) * w, y = (v) => T + h - (v / max) * h;
  const lines = series.map((s) => `<polyline class="line ${s.cls}" fill="none" points="${s.points.map((p, k) => `${x(k).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ")}"/>`).join("");
  const grid = [0, 0.5, 1].map((f) => `<line class="grid" x1="${L}" x2="${L + w}" y1="${y(max * f).toFixed(1)}" y2="${y(max * f).toFixed(1)}"/><text class="axis" x="${L - 6}" y="${(y(max * f) + 4).toFixed(1)}" text-anchor="end">${Math.round(max * f)}</text>`).join("");
  const xl = `<text class="axis" x="${L}" y="${height - 8}">${esc(pts[0].x)}</text><text class="axis" x="${L + w}" y="${height - 8}" text-anchor="end">${esc(pts[pts.length - 1].x)}</text>`;
  const legend = series.map((s) => `<span class="key ${s.cls}">${esc(s.name)}</span>`).join(" ");
  return `<figure class="chart"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label)}">${grid}${lines}${xl}</svg><figcaption>${legend}</figcaption></figure>`;
}
function barChart({ groups, keys, width = 680, height = 220, label }) {
  if (!groups.length) return `<p class="muted">No data yet.</p>`;
  const max = Math.max(1, ...groups.flatMap((g) => keys.map((k) => g[k.key] ?? 0)));
  const L = 34, R = 10, T = 10, B = 28, w = width - L - R, h = height - T - B;
  const gw = w / groups.length, bw = Math.max(2, (gw * 0.8) / keys.length);
  const bars = groups.map((g, gi) => keys.map((k, ki) => { const v = g[k.key] ?? 0, bh = (v / max) * h; return `<rect class="bar ${k.cls}" x="${(L + gi * gw + gw * 0.1 + ki * bw).toFixed(1)}" y="${(T + h - bh).toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${bh.toFixed(1)}"><title>${esc(g.label)}: ${esc(k.name)} ${v}</title></rect>`; }).join("")).join("");
  const xl = groups.map((g, gi) => (groups.length <= 12 || gi % Math.ceil(groups.length / 12) === 0) ? `<text class="axis" x="${(L + gi * gw + gw / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle">${esc(g.label.slice(5))}</text>` : "").join("");
  const yl = `<text class="axis" x="${L - 6}" y="${T + 4}" text-anchor="end">${max}</text><text class="axis" x="${L - 6}" y="${T + h + 4}" text-anchor="end">0</text>`;
  const legend = keys.map((k) => `<span class="key ${k.cls}">${esc(k.name)}</span>`).join(" ");
  return `<figure class="chart"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label)}">${yl}${bars}${xl}</svg><figcaption>${legend}</figcaption></figure>`;
}
function progressBar(done, total, label) {
  const f = total ? done / total : 0;
  return `<svg class="progress" viewBox="0 0 100 8" role="img" aria-label="${esc(label ?? `${done} of ${total} done`)}"><rect class="track" width="100" height="8" rx="4"/><rect class="fill" width="${(f * 100).toFixed(1)}" height="8" rx="4"/></svg>`;
}
function stackedBar(parts, label) {
  const total = parts.reduce((n, p) => n + p.value, 0);
  if (!total) return "";
  let x = 0;
  const rects = parts.filter((p) => p.value).map((p) => { const w = (p.value / total) * 100; const r = `<rect class="seg ${p.cls}" x="${x.toFixed(2)}" width="${w.toFixed(2)}" height="12"><title>${esc(p.name)}: ${p.value}</title></rect>`; x += w; return r; }).join("");
  const legend = parts.filter((p) => p.value).map((p) => `<span class="key ${p.cls}">${esc(p.name)} ${p.value}</span>`).join(" ");
  return `<figure class="chart"><svg class="stack" viewBox="0 0 100 12" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">${rects}</svg><figcaption>${legend}</figcaption></figure>`;
}
const dataTable = (caption, head, rows) => `<details class="data"><summary>${esc(caption)} (table)</summary><div class="table-wrap"><table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;

// =============================================================== the build
const fmt = (v, unit = "", digits = 1) => (v === null || v === undefined || Number.isNaN(v) ? "n/a" : `${Math.round(v * 10 ** digits) / 10 ** digits}${unit}`);
const STATUS_ORDER = ["Backlog", "Open", "Ready", "In Progress", "Testing", "Done"];
const statusCls = (s) => `st-${slugify(s)}`;
const badge = (text, cls = "") => `<span class="badge ${cls}">${esc(text)}</span>`;
const tile = (value, label, cls = "") => `<div class="tile ${cls}"><div class="value">${esc(value)}</div><div class="label">${esc(label)}</div></div>`;

/**
 * Pure: files and snapshot in, pages out. `diagram(src)` may return { html, files } to replace Mermaid source with an image.
 * @returns {{ files: {path:string, content:string}[], warnings: string[], pages: string[] }}
 */
export function buildPortal({ root, config, snapshot, audience = "internal", now = Date.now(), diagram = null, css = null }) {
  if (!AUDIENCES.includes(audience)) throw new Error(`audience must be ${AUDIENCES.join(" or ")}`);
  const warnings = [...(snapshot?.errors ?? []).map((e) => `snapshot: ${e}`)];
  const files = [];
  const snap = snapshot ?? { issues: [], runs: [], releases: [], commits: [], commitTimes: {}, git: {}, tracker: "unavailable", board: "none" };
  const inAudience = (sec) => (sec.audience ?? ["internal"]).includes(audience);
  const repoUrl = config.repoUrl;
  const sha = snap.git?.sha ?? null;
  const exists = (p) => existsSync(join(root, p));
  const isPrivatePath = (p) => /^inputs\/private\//.test(toPosix(p));

  // ---- which documents become pages
  const docPages = new Map(); // repo path -> { page, section, title }
  const sections = config.sections.filter(inAudience).map((s) => ({ ...s, adrs: [] }));
  const pageForDoc = (p) => `doc-${slugify(p.replace(/\.md$/i, ""))}.html`;
  for (const s of sections) {
    s.present = [];
    s.missing = [];
    for (const d of s.docs ?? []) {
      if (isPrivatePath(d)) { warnings.push(`${d} is in inputs/private and is never published`); continue; }
      if (exists(d)) { s.present.push(d); docPages.set(d, { page: pageForDoc(d), section: s }); } else s.missing.push(d);
    }
    if (s.adrDir && exists(s.adrDir)) {
      for (const f of walk(join(root, s.adrDir)).map((p) => toPosix(relative(root, p))).filter((p) => /\/\d{4}-[^/]+\.md$/.test(p))) {
        const text = read(join(root, f));
        s.adrs.push({ path: f, title: (text.match(/^#\s+(.+)$/m) ?? [])[1] ?? basename(f), status: (text.match(/^\s*(?:\*\*)?status(?:\*\*)?\s*:\s*(.+)$/im) ?? [])[1]?.trim() ?? "unknown" });
        docPages.set(f, { page: pageForDoc(f), section: s });
      }
    }
  }
  const specs = [];
  const specRoot = join(root, config.specsDir);
  if (existsSync(specRoot)) for (const dir of readdirSync(specRoot).sort()) {
    const full = join(specRoot, dir);
    if (!statSync(full).isDirectory() || dir.startsWith("_")) continue;
    const docs = ["requirements.md", "design.md", "tasks.md"].map((f) => `${config.specsDir}/${dir}/${f}`).filter(exists);
    if (!docs.length) continue;
    specs.push({ name: dir, docs });
    docs.forEach((d) => docPages.set(d, { page: pageForDoc(d), section: { id: "requirements", title: "Requirements" } }));
  }
  const statusDir = config.statusDir;
  const statusReports = exists(statusDir) ? walk(join(root, statusDir)).map((p) => toPosix(relative(root, p))).filter((p) => /\.md$/.test(p) && !/README\.md$/i.test(p)).sort().reverse() : [];
  const aidlcRecords = [];
  if (config.aidlcDir && exists(config.aidlcDir) && audience === "internal") {
    const spaces = join(root, config.aidlcDir, "spaces");
    if (existsSync(spaces)) for (const space of readdirSync(spaces).sort()) {
      const intents = join(spaces, space, "intents");
      if (!existsSync(intents)) continue;
      for (const intent of readdirSync(intents).sort()) {
        const dir = join(intents, intent);
        if (!statSync(dir).isDirectory()) continue;
        const docs = walk(dir).map((p) => toPosix(relative(root, p))).filter((p) => /\.md$/.test(p) && !p.includes("/.aidlc-engine/") && !/\/audit\//.test(p));
        aidlcRecords.push({ space, intent, docs });
        docs.forEach((d) => docPages.set(d, { page: pageForDoc(d), section: { id: "lifecycle", title: "Lifecycle (AI-DLC)" } }));
      }
    }
  }

  // ---- issues in this audience
  const allIssues = (snap.issues ?? []).map((i) => ({ ...i, commits: (snap.commits ?? []).filter((c) => c.refs.includes(i.number)) }));
  const issueAllowed = (i) => audience === "internal" || (config.clientIssueTypes ?? ["epic", "story"]).includes(typeOf(i));
  const issues = allIssues.filter(issueAllowed);
  const byNumber = new Map(issues.map((i) => [i.number, i]));
  const children = (n) => issues.filter((i) => i.parent === n);
  const heldBy = (n) => { const i = byNumber.get(n); if (!i) return ""; const h = holderOf(i); return h.kind === "person" ? (h.who.length ? h.who.map((x) => "@" + x).join(", ") : "a person (unassigned)") : h.kind === "agent" ? h.who : h.kind === "conflict" ? `unclear: ${h.who.join(" and ")}` : ""; };
  const meetsStandard = (i) => !lintIssue({ ...i, labels: i.labels }).some((p) => p.level === "error");
  const lintOf = (i) => lintIssue({ ...i, labels: i.labels });

  // ---- links
  const issueHref = (n) => (byNumber.has(n) ? `issue-${n}.html` : repoUrl ? `${repoUrl}/issues/${n}` : null);
  const resolveFrom = (fromPath) => (url) => {
    const [pathPart, hash] = url.split("#");
    if (!pathPart) return url;
    const target = posix.normalize(posix.join(posix.dirname(fromPath ?? ""), pathPart)).replace(/^\.\//, "");
    if (isPrivatePath(target)) return null;
    const page = docPages.get(target);
    if (page) return page.page + (hash ? `#${hash}` : "");
    const hiddenSection = config.sections.find((s) => !inAudience(s) && (s.docs ?? []).includes(target));
    if (hiddenSection) return null;
    if (!exists(target)) return null;
    return repoUrl && sha ? `${repoUrl}/blob/${sha}/${target}${hash ? `#${hash}` : ""}` : null;
  };
  const md = (text, fromPath, breaks = false) => {
    const extra = [];
    const r = renderMarkdown(text, {
      resolveLink: resolveFrom(fromPath), breaks,
      issueLink: (n) => issueHref(n) ?? "",
      diagram: diagram ? (src) => { const d = diagram(src); if (!d) return null; extra.push(...(d.files ?? [])); return d.html; } : null,
    });
    files.push(...extra);
    return r;
  };

  // ---- statistics (shared with delivery-metrics)
  const stats = computeStats({ issues: allIssues, runs: snap.runs ?? [], now, weeks: 8, commitTime: (s) => (snap.commitTimes?.[s] ? Date.parse(snap.commitTimes[s]) : null), meetsStandard });

  // ---- layout
  const nav = [
    ["index.html", "Overview"],
    ["insights.html", "Status and insights"],
    ["requirements.html", "Requirements"],
    ["traceability.html", "Traceability"],
    ["lifecycle.html", "Lifecycle (AI-DLC)"],
    ...sections.map((s) => [`section-${s.id}.html`, s.title]),
    ["status-reports.html", "Status reports"],
    ...(audience === "internal" ? [["sources.html", "Sources"]] : []),
  ];
  const pages = [];
  const title = config.projectTitle ? `${config.projectTitle}: ${config.title}` : config.title;
  const generated = new Date(now).toISOString().replace("T", " ").slice(0, 16) + " UTC";
  const page = (file, heading, body, { current = file, toc = [] } = {}) => {
    pages.push(file);
    const navHtml = nav.map(([href, label]) => `<li><a href="${href}"${href === current ? ' aria-current="page"' : ""}>${esc(label)}</a></li>`).join("");
    const tocHtml = toc.filter((h) => h.level === 2 || h.level === 3).length > 2 ? `<nav class="toc" aria-label="On this page"><h2>On this page</h2><ul>${toc.filter((h) => h.level === 2 || h.level === 3).map((h) => `<li class="l${h.level}"><a href="#${esc(h.id)}">${esc(h.text)}</a></li>`).join("")}</ul></nav>` : "";
    const trackerNote = snap.tracker === "ok" ? (snap.stale ? `tracker: stale (${esc(snap.fetchedAt?.slice(0, 16) ?? "")})` : `tracker read ${esc(snap.fetchedAt?.slice(0, 16).replace("T", " ") ?? "")} UTC`) : "tracker not read";
    files.push({ path: file, content: `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex, nofollow">
<title>${esc(heading)} · ${esc(title)}</title>
<link rel="stylesheet" href="assets/portal.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
<a class="brand" href="index.html">${esc(title)}</a>
<span class="badge aud-${audience}">${audience}</span>
<span class="meta">Built ${esc(generated)}${sha ? ` · commit <code>${esc(sha.slice(0, 7))}</code>` : ""} · ${trackerNote}</span>
</header>
<div class="layout">
<nav class="side" aria-label="Portal"><ul>${navHtml}</ul></nav>
<main id="main">
<h1>${esc(heading)}</h1>
${tocHtml}
${body}
</main>
</div>
<footer>Generated by <code>scripts/delivery-portal.mjs</code> from the repository and the tracker. Do not edit these pages; change the sources and rebuild.</footer>
</body>
</html>
` });
  };
  const issueRow = (i) => {
    const st = statusOf(i);
    const pri = labelsOf(i).find((l) => l.startsWith("priority:"))?.slice(9) ?? "";
    return `<tr><td><a href="${esc(issueHref(i.number) ?? "#")}">#${i.number}</a></td><td>${esc(i.title)}</td><td>${badge(typeOf(i))}</td><td>${badge(st, statusCls(st))}</td><td>${esc(pri)}</td><td>${esc(verifiedBy(i.body))}</td></tr>`;
  };
  const issueTable = (list) => list.length ? `<div class="table-wrap"><table><thead><tr><th>#</th><th>Title</th><th>Type</th><th>Status</th><th>Priority</th><th>Verified by</th></tr></thead><tbody>${list.map(issueRow).join("")}</tbody></table></div>` : `<p class="muted">None.</p>`;

  // ---- overview
  const rag = stats.rag;
  const epics = issues.filter(isEpic).filter((e) => !isDropped(e));
  const epicRows = epics.map((e) => {
    const kids = children(e.number).filter((k) => !isDropped(k));
    const done = kids.filter((k) => k.state === "CLOSED").length;
    const owner = kids.filter((k) => k.state === "OPEN" && (has(k, "owner-action") || has(k, "verify:owner") || has(k, "needs-decision"))).length;
    return { e, kids, done, owner };
  });
  const lifecycle = lifecycleModel({ root, config, sections, specs, stats, issues, snap, exists, statusReports, aidlcRecords, audience });
  page("index.html", "Overview", `
<section class="rag rag-${rag.level}" aria-label="Project status"><h2>Status: ${rag.level.toUpperCase()}</h2><ul>${rag.reasons.map((r) => `<li>${esc(r.text)}</li>`).join("")}</ul><p class="muted">Computed by fixed rules from the tracker and deploy runs (see Status and insights). The latest status report gives the team's narrative.</p></section>
<div class="tiles">${tile(stats.totals.open, "open items")}${tile(stats.totals.closed, "done")}${tile(stats.openByPriority.P0, "open P0")}${tile(stats.totals.openBugs, "open bugs")}${tile(stats.queue.needsVerification, "awaiting verification")}${tile(stats.ownerItems.length, "waiting on the owner")}${tile(stats.dorCompliance === null ? "n/a" : `${Math.round(stats.dorCompliance * 100)}%`, "meet the writing standard")}${tile(stats.deploys.failureRate === null ? "n/a" : `${Math.round((1 - stats.deploys.failureRate) * 100)}%`, "deploys succeeded (8 weeks)")}</div>
<h2 id="lifecycle">Lifecycle</h2>
${lifecycle.summaryHtml}
${docPages.has("docs/end-to-end.md") ? `<p>How work goes from the source documents to production, and who decides at each gate: <a href="${docPages.get("docs/end-to-end.md").page}">end-to-end delivery</a>.</p>` : ""}
<h2 id="epics">Epics</h2>
${epicRows.length ? `<div class="table-wrap"><table><thead><tr><th>Epic</th><th>Outcome</th><th>Progress</th><th>Waiting on owner</th></tr></thead><tbody>${epicRows.map(({ e, kids, done, owner }) => `<tr><td><a href="issue-${e.number}.html">#${e.number}</a> ${esc(e.title)}</td><td>${esc(firstSentence(findSection(sectionsOf(e.body), "Outcome")))}</td><td>${progressBar(done, kids.length)} ${done}/${kids.length}</td><td>${owner || ""}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">No epics yet.</p>`}
${audience === "internal" ? `<h2 id="owner">Waiting on the owner</h2>${stats.ownerItems.length ? `<div class="table-wrap"><table><thead><tr><th>#</th><th>Title</th><th>Held by</th><th>Why</th><th>Age</th></tr></thead><tbody>${stats.ownerItems.slice(0, 15).map((o) => `<tr><td><a href="${esc(issueHref(o.number) ?? "#")}">#${o.number}</a></td><td>${esc(o.title)}</td><td>${esc(heldBy(o.number))}</td><td>${o.labels.filter((l) => ["owner-action", "verify:owner", "needs-decision"].includes(l)).map((l) => badge(l)).join(" ")}</td><td>${fmt(o.ageDays, " d", 0)}</td></tr>`).join("")}</tbody></table></div>${stats.ownerItems.length > 15 ? `<p class="muted">And ${stats.ownerItems.length - 15} more on Status and insights.</p>` : ""}` : `<p class="muted">Nothing.</p>`}` : ""}
${statusReports.length ? `<h2 id="latest">Latest status report</h2><p><a href="status-reports.html">${esc(basename(statusReports[0], ".md"))}</a>: ${esc(firstSentence(read(join(root, statusReports[0])).replace(/<!--[\s\S]*?-->/g, "").replace(/^#.*$/m, "")))}</p>` : ""}
`);

  // ---- insights
  const burn = stats.burnup;
  const weeklyGroups = stats.weekly.map((w) => ({ label: w.week, opened: w.opened, closed: w.closed, bugsOpened: w.bugsOpened, bugsClosed: w.bugsClosed }));
  const deployGroups = stats.deploys.weekly.map((w) => ({ label: w.week, ok: w.deploys - w.failed, failed: w.failed }));
  const statusParts = [...new Set([...STATUS_ORDER, ...Object.keys(stats.byStatus)])].map((s) => ({ name: s, value: stats.byStatus[s] ?? 0, cls: statusCls(s) }));
  const f = stats.forecast;
  page("insights.html", "Status and insights", `
<section class="rag rag-${rag.level}"><h2>Status: ${rag.level.toUpperCase()}</h2><ul>${rag.reasons.map((r) => `<li>${esc(r.text)}</li>`).join("")}</ul>
<p class="muted">Rules: red when the latest deploy failed or a P0 bug is open; amber when a P0 item waits on the owner, work has been in progress or testing for more than 7 days, or under 80% of open items meet the writing standard.</p></section>
<h2 id="flow">Flow</h2>
<div class="tiles">${tile(fmt(stats.cycleTimeDays.median, " d"), "median cycle time")}${tile(fmt(stats.cycleTimeDays.p85, " d"), "85th percentile cycle time")}${tile(stats.weekly.at(-1)?.closed ?? 0, "closed this week")}${tile(fmt(stats.oldestOpenDays, " d", 0), "oldest open item")}</div>
${stackedBar(statusParts, "Work items by status")}
${board(snap)}
<h3 id="burnup">Burn-up</h3>
${lineChart({ label: "Burn-up: total scope and done over time", series: [{ name: "Scope", cls: "scope", points: burn.map((p) => ({ x: p.day, y: p.scope })) }, { name: "Done", cls: "done", points: burn.map((p) => ({ x: p.day, y: p.done })) }] })}
${dataTable("Burn-up", ["Day", "Scope", "Done"], burn.map((p) => [p.day, p.scope, p.done]))}
<h3 id="throughput">Opened and closed per week</h3>
${barChart({ label: "Items opened and closed per week", groups: weeklyGroups, keys: [{ key: "opened", name: "Opened", cls: "opened" }, { key: "closed", name: "Closed", cls: "closed" }] })}
${dataTable("Weekly flow", ["Week of", "Opened", "Closed", "Bugs opened", "Bugs closed"], stats.weekly.map((w) => [w.week, w.opened, w.closed, w.bugsOpened, w.bugsClosed]))}
<h3 id="forecast">Forecast</h3>
<p>${f.enoughHistory ? `${f.remaining} open items at ${f.throughputP25} to ${f.throughputP75} items closed a week: about <strong>${fmt(f.weeksLow)} to ${fmt(f.weeksHigh)} weeks</strong>. This is a naive throughput forecast: it assumes the backlog does not grow and items are of similar size.` : `Not enough history for a forecast: ${f.weeksOfHistory} full week${f.weeksOfHistory === 1 ? "" : "s"} of closed work, three are needed.`}</p>
<h3 id="aging">Oldest work in progress</h3>
${stats.aging.length ? `<div class="table-wrap"><table><thead><tr><th>#</th><th>Title</th><th>Status</th><th>Age</th></tr></thead><tbody>${stats.aging.map((a) => `<tr><td><a href="${esc(issueHref(a.number) ?? "#")}">#${a.number}</a></td><td>${esc(a.title)}</td><td>${badge(a.status, statusCls(a.status))}</td><td>${fmt(a.ageDays, " d", 0)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Nothing in progress.</p>`}
<h2 id="quality">Quality</h2>
<div class="tiles">${tile(stats.totals.openBugs, "open bugs")}${tile(stats.totals.bugsFoundByTesters, "bugs found by tester agents")}${tile(fmt(stats.bugFixTimeDays.median, " d"), "median bug fix time")}${tile(stats.dorCompliance === null ? "n/a" : `${Math.round(stats.dorCompliance * 100)}%`, "open items meeting the writing standard")}</div>
${barChart({ label: "Bugs opened and closed per week", groups: weeklyGroups, keys: [{ key: "bugsOpened", name: "Bugs opened", cls: "opened" }, { key: "bugsClosed", name: "Bugs closed", cls: "closed" }] })}
<h2 id="dora">Delivery performance (DORA)</h2>
<div class="tiles">${tile(fmt(stats.deploys.perWeek), "deploys a week")}${tile(stats.deploys.failureRate === null ? "n/a" : `${Math.round(stats.deploys.failureRate * 100)}%`, "change failure rate")}${tile(fmt(stats.deploys.leadTimeMinutes.median, " min", 0), "median lead time, commit to deployed")}${tile(fmt(stats.deploys.timeToRestoreMinutes.median, " min", 0), "median time to restore")}</div>
${barChart({ label: "Deploys per week, succeeded and failed", groups: deployGroups, keys: [{ key: "ok", name: "Succeeded", cls: "closed" }, { key: "failed", name: "Failed", cls: "failed" }] })}
<p class="muted">From the <code>${esc(config.deployWorkflow)}</code> workflow's runs over 8 weeks. Lead time needs the commit in this clone.</p>
${audience === "internal" ? `<h2 id="queues">Queues</h2><div class="tiles">${tile(stats.queue.builder, "for the builder")}${tile(stats.queue.tester, "for tester agents")}${tile(stats.queue.reviewer, "for the reviewer")}${tile(stats.queue.needsDecision, "need an owner decision")}${tile(stats.queue.ownerAction, "owner actions")}</div>
<h3 id="owner-queue">Waiting on the owner</h3>${stats.ownerItems.length ? `<div class="table-wrap"><table><thead><tr><th>#</th><th>Title</th><th>Held by</th><th>Why</th><th>Age</th></tr></thead><tbody>${stats.ownerItems.map((o) => `<tr><td><a href="${esc(issueHref(o.number) ?? "#")}">#${o.number}</a></td><td>${esc(o.title)}</td><td>${esc(heldBy(o.number))}</td><td>${o.labels.filter((l) => ["owner-action", "verify:owner", "needs-decision"].includes(l)).map((l) => badge(l)).join(" ")}</td><td>${fmt(o.ageDays, " d", 0)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Nothing.</p>`}` : ""}
`);

  // ---- requirements
  const orphans = issues.filter((i) => !isEpic(i) && !isDropped(i) && !(i.parent && byNumber.has(i.parent)));
  page("requirements.html", "Requirements", `
<p>Epics state outcomes; their stories are the testable units, each with acceptance criteria and a named verifier. Items come from the tracker; specifications from <code>${esc(config.specsDir)}/</code>.</p>
${epicRows.map(({ e, kids, done }) => {
    const secs = sectionsOf(e.body);
    return `<details class="epic"><summary><span class="num">#${e.number}</span> ${esc(e.title)} <span class="sum-meta">${progressBar(done, kids.length)} ${done}/${kids.length}</span></summary>
<div class="epic-body"><p><strong>Outcome:</strong> ${esc(firstSentence(findSection(secs, "Outcome")))}</p>${sourceIds(e.body).length ? `<p><strong>Sources:</strong> ${sourceIds(e.body).map((s) => esc(s)).join(", ")}</p>` : ""}
${issueTable(kids.filter((k) => !isDropped(k)))}<p><a href="issue-${e.number}.html">Full epic: success measures, scope, verification</a></p></div></details>`;
  }).join("\n") || `<p class="muted">No epics yet.</p>`}
${orphans.length ? `<h2 id="unassigned">Not under an epic</h2>${issueTable(orphans)}` : ""}
<h2 id="specs">Specifications</h2>
${specs.length ? `<ul>${specs.map((s) => `<li><strong>${esc(s.name)}</strong>: ${s.docs.map((d) => `<a href="${docPages.get(d).page}">${esc(basename(d, ".md"))}</a>`).join(", ")}</li>`).join("")}</ul>` : `<p class="muted">No specifications in <code>${esc(config.specsDir)}/</code>.</p>`}
`);

  // ---- issue pages
  for (const i of issues) {
    const st = statusOf(i);
    const kids = children(i.number);
    const r = md(i.body, null, true);
    const problems = lintOf(i);
    const parent = i.parent ? (byNumber.has(i.parent) ? `<a href="issue-${i.parent}.html">#${i.parent} ${esc(byNumber.get(i.parent).title)}</a>` : `#${i.parent}`) : "none";
    page(`issue-${i.number}.html`, `#${i.number} ${i.title}`, `
<p class="badges">${badge(typeOf(i))} ${badge(st, statusCls(st))} ${labelsOf(i).filter((l) => (audience === "client" ? /^(priority|persona|area):/ : /^(priority|persona|area|agent|verify):|^(owner-action|needs-decision|needs-verification|found-by:tester-agent)$/).test(l)).map((l) => badge(l)).join(" ")}</p>
<dl class="facts"><dt>Parent</dt><dd>${parent}</dd><dt>Opened</dt><dd>${esc(isoDay(Date.parse(i.createdAt)))}</dd>${i.closedAt ? `<dt>Closed</dt><dd>${esc(isoDay(Date.parse(i.closedAt)))}${isDropped(i) ? " (not planned)" : ""}</dd>` : ""}${audience === "internal" && i.assignees.length ? `<dt>Assigned</dt><dd>${esc(i.assignees.join(", "))}</dd>` : ""}<dt>Writing standard</dt><dd>${problems.filter((p) => p.level === "error").length ? `${problems.filter((p) => p.level === "error").length} problem(s)` : "meets it"}</dd>${i.url && safeUrl(i.url) ? `<dt>Tracker</dt><dd><a href="${esc(i.url)}" rel="noopener noreferrer">open in GitHub</a></dd>` : ""}</dl>
${kids.length ? `<h2 id="children">Sub-issues</h2>${issueTable(kids)}` : ""}
<div class="issue-body">${r.html}</div>
${i.commits.length ? `<h2 id="commits">Commits</h2><ul class="commits">${i.commits.slice(0, 30).map((c) => `<li><code>${repoUrl ? `<a href="${esc(`${repoUrl}/commit/${c.sha}`)}" rel="noopener noreferrer">${esc(c.sha.slice(0, 7))}</a>` : esc(c.sha.slice(0, 7))}</code> ${esc(c.subject)} <span class="muted">${esc(String(c.date).slice(0, 10))}</span></li>`).join("")}</ul>` : ""}
${problems.length ? `<details class="data"><summary>Writing standard check</summary><ul>${problems.map((p) => `<li>${esc(p.level)}: ${esc(p.message)}</li>`).join("")}</ul></details>` : ""}
`, { current: isEpic(i) || i.parent ? "requirements.html" : "requirements.html" });
  }

  // ---- traceability
  const traceRows = issues.filter((i) => !isEpic(i) && !isDropped(i)).map((i) => {
    const epic = i.parent ? byNumber.get(i.parent) : null;
    return { i, epic, sources: [...new Set([...sourceIds(i.body), ...sourceIds(epic?.body)])], vb: verifiedBy(i.body), ok: meetsStandard(i) };
  });
  const pctOf = (n) => (traceRows.length ? `${Math.round((n / traceRows.length) * 100)}%` : "n/a");
  page("traceability.html", "Traceability", `
<p>From source document to epic, item, commits and sign-off. Sources are the ids in the register (<code>inputs/INDEX.md</code>) cited by an item or its epic; commits are those whose message says <code>Refs #n</code>.</p>
<div class="tiles">${tile(pctOf(traceRows.filter((r) => r.epic).length), "items under an epic")}${tile(pctOf(traceRows.filter((r) => r.sources.length).length), "items traced to a source")}${tile(pctOf(traceRows.filter((r) => r.vb).length), "items that name a verifier")}${tile(pctOf(traceRows.filter((r) => r.ok).length), "items meeting the writing standard")}</div>
<div class="table-wrap"><table class="trace"><thead><tr><th>Sources</th><th>Epic</th><th>Item</th><th>Status</th><th>Verified by</th><th>Commits</th><th>Standard</th></tr></thead><tbody>
${traceRows.map(({ i, epic, sources, vb, ok }) => `<tr><td>${esc(sources.join(", "))}</td><td>${epic ? `<a href="issue-${epic.number}.html">#${epic.number}</a>` : ""}</td><td><a href="issue-${i.number}.html">#${i.number}</a> ${esc(i.title)}</td><td>${badge(statusOf(i), statusCls(statusOf(i)))}</td><td>${esc(vb)}</td><td>${i.commits.length || ""}</td><td>${ok ? "✓" : "✗"}</td></tr>`).join("\n")}
</tbody></table></div>`);

  // ---- lifecycle
  page("lifecycle.html", "Lifecycle (AI-DLC)", lifecycle.pageHtml(docPages));

  // ---- sections and documents
  for (const s of sections) {
    page(`section-${s.id}.html`, s.title, `
${s.phase ? `<p class="muted">AI-DLC phase: ${esc(s.phase)}${audience === "internal" ? ` · visible to: ${esc((s.audience ?? ["internal"]).join(", "))}` : ""}</p>` : ""}
<ul class="doclist">${s.present.map((d) => { const t = (read(join(root, d)).match(/^#\s+(.+)$/m) ?? [])[1] ?? d; return `<li><a href="${docPages.get(d).page}">${esc(t)}</a> <span class="muted"><code>${esc(d)}</code></span></li>`; }).join("")}</ul>
${s.missing.length ? `<p class="missing">Not written yet: ${s.missing.map((d) => `<code>${esc(d)}</code>`).join(", ")}</p>` : ""}
${s.adrs.length ? `<h2 id="decisions">Decisions (ADRs)</h2><div class="table-wrap"><table><thead><tr><th>Decision</th><th>Status</th></tr></thead><tbody>${s.adrs.map((a) => `<tr><td><a href="${docPages.get(a.path).page}">${esc(a.title)}</a></td><td>${esc(a.status)}</td></tr>`).join("")}</tbody></table></div>` : ""}`, { current: `section-${s.id}.html` });
  }
  for (const [p, info] of docPages) {
    const r = md(read(join(root, p)), p);
    const sectionPage = info.section.id === "requirements" ? "requirements.html" : info.section.id === "lifecycle" ? "lifecycle.html" : `section-${info.section.id}.html`;
    page(info.page, r.title ?? basename(p), `<p class="crumbs"><a href="${sectionPage}">${esc(info.section.title)}</a> · <code>${esc(p)}</code>${repoUrl && sha ? ` · <a href="${esc(`${repoUrl}/blob/${sha}/${p}`)}" rel="noopener noreferrer">source</a>` : ""}</p>
<div class="doc">${r.html.replace(/^<h1 id="[^"]*">[\s\S]*?<\/h1>\n?/, "")}</div>`, { current: sectionPage, toc: r.headings });
  }

  // ---- status reports and releases
  page("status-reports.html", "Status reports", `
${statusReports.length ? statusReports.map((p, k) => { const r = md(read(join(root, p)), p); return k === 0 ? `<article class="report">${r.html}</article>` : `<details class="report"><summary>${esc(r.title ?? basename(p, ".md"))}</summary>${r.html}</details>`; }).join("\n") : `<p class="muted">No status reports yet. The delivery lead writes one per work session in <code>${esc(statusDir)}/</code> (skill status-update).</p>`}
<h2 id="releases">Releases</h2>
${(snap.releases ?? []).length ? `<div class="table-wrap"><table><thead><tr><th>Release</th><th>Published</th></tr></thead><tbody>${snap.releases.map((r) => `<tr><td>${esc(r.name || r.tagName)}${r.isLatest ? " " + badge("latest") : ""}</td><td>${esc(String(r.publishedAt ?? "").slice(0, 10))}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">No releases recorded.</p>`}`);

  // ---- sources (metadata only, never content)
  if (audience === "internal") {
    const reg = exists("inputs/INDEX.md") ? parseRegister(read(join(root, "inputs/INDEX.md"))) : [];
    page("sources.html", "Sources", `
<p>The documents the requirements come from, as registered in <code>inputs/INDEX.md</code>. Only the register is shown here: source contents are never published, and confidential sources stay in <code>inputs/private/</code>.</p>
${reg.length ? `<div class="table-wrap"><table><thead><tr><th>Id</th><th>Type</th><th>Date</th><th>Supplied by</th><th>Sensitivity</th><th>Status</th></tr></thead><tbody>${reg.map((r) => `<tr><td>${esc(r.id)}</td><td>${esc(r.type)}</td><td>${esc(r.date)}</td><td>${esc(r.by)}</td><td>${badge(r.sensitivity, `sens-${slugify(r.sensitivity)}`)}</td><td>${esc(r.status)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">No sources registered yet.</p>`}`);
  }

  files.push({ path: "assets/portal.css", content: css ?? read(join(here, "lib", "portal.css")) });
  if (snap.tracker !== "ok") warnings.push("the tracker was not read: requirements, insights and traceability are empty or stale");
  return { files, warnings, pages };
}

function board(snap) {
  return snap.board === "exact" ? "" : `<p class="muted">Board status ${snap.board === "derived" ? "is derived from labels and state" : "was not read"}: give the token the project scope for the board's own values.</p>`;
}

/** The AI-DLC view: expected artifacts per phase and the gates, with evidence computed from the repository and tracker. */
function lifecycleModel({ root, config, sections, specs, stats, issues, snap, exists, statusReports, aidlcRecords, audience }) {
  const epics = issues.filter((i) => isEpic(i) && !isDropped(i));
  const stories = issues.filter((i) => typeOf(i) === "story" && !isDropped(i));
  const done = issues.filter((i) => !isEpic(i) && i.state === "CLOSED" && !isDropped(i));
  const reg = exists("inputs/INDEX.md") ? parseRegister(readFileSync(join(root, "inputs/INDEX.md"), "utf8")) : [];
  const personas = exists(".delivery/personas") ? readdirSync(join(root, ".delivery/personas")).filter((f) => f.endsWith(".md")).length : 0;
  const adrs = sections.flatMap((s) => s.adrs);
  const docFor = (phase) => sections.filter((s) => s.phase === phase).flatMap((s) => [...s.present.map((d) => ({ name: d, ok: true })), ...s.missing.map((d) => ({ name: d, ok: false }))]);
  const lastDeploy = stats.deploys.last;
  const phases = {
    Ideation: [{ name: "Sources registered", ok: reg.length > 0, detail: `${reg.length} in inputs/INDEX.md` }, { name: "Decision log (ADRs)", ok: adrs.length > 0, detail: `${adrs.length} decisions` }, ...docFor("Ideation")],
    Inception: [{ name: "Epics with outcomes", ok: epics.length > 0, detail: `${epics.length} epics` }, { name: "Stories with acceptance criteria", ok: stories.length > 0, detail: `${stories.length} stories` }, { name: "Specifications", ok: specs.length > 0, detail: `${specs.length} in ${config.specsDir}/` }, { name: "Personas", ok: personas > 0, detail: `${personas} in .delivery/personas/` }, ...docFor("Inception")],
    Construction: [{ name: "Items delivered", ok: done.length > 0, detail: `${done.length} done` }, { name: "Commits linked to issues", ok: (snap.commits ?? []).length > 0, detail: `${(snap.commits ?? []).length} commits say Refs #n` }, ...docFor("Construction")],
    Operation: [{ name: "Deploys", ok: stats.deploys.total > 0, detail: `${stats.deploys.total} in 8 weeks${lastDeploy ? `, latest ${lastDeploy.conclusion}` : ""}` }, { name: "Releases", ok: (snap.releases ?? []).length > 0, detail: `${(snap.releases ?? []).length} recorded` }, { name: "Status reports", ok: statusReports.length > 0, detail: `${statusReports.length} in ${config.statusDir}/` }, ...docFor("Operation")],
  };
  const needsDecision = issues.filter((i) => i.state === "OPEN" && has(i, "needs-decision")).length;
  const epicsWithoutStories = epics.filter((e) => e.state === "OPEN" && !issues.some((i) => i.parent === e.number)).length;
  const arch = sections.find((s) => s.id === "architecture");
  const auto = autonomyOf(config.project ?? {});
  const who = (g) => auto.gates[g] === "owner" ? `A person: ${decidersOf(config.project ?? {}, g).map((x) => "@" + x).join(", ") || "the owner"}` : auto.gates[g] === "reviewer" ? "Reviewer agent" : "The verifier in Verified by:";
  const gates = [
    ["G1", "Requirements", who("G1"), needsDecision ? "pending" : epics.length ? "met" : "not started", `${epics.length} epics, ${stories.length} stories; ${needsDecision} item(s) waiting for an owner decision`],
    ["G2", "Design", who("G2"), arch?.present.length && adrs.length ? "met" : arch?.present.length || adrs.length ? "partial" : "not started", `${arch?.present.length ?? 0} architecture document(s), ${adrs.length} decision record(s)`],
    ["G3", "Plan", who("G3"), epics.length && !epicsWithoutStories ? "met" : epics.length ? "partial" : "not started", `${epicsWithoutStories} open epic(s) without stories`],
    ["G4", "Change review", who("G4"), "ongoing", `${issues.filter((i) => has(i, "agent:reviewer") && i.state === "CLOSED").length} reviewed and closed, ${issues.filter((i) => has(i, "agent:reviewer") && i.state === "OPEN").length} open`],
    ["G5", "Verification", who("G5"), "ongoing", `${done.length} verified and done, ${stats.queue.needsVerification} awaiting verification`],
    ["G6", "Release", who("G6"), (snap.releases ?? []).length ? "met" : "not started", (snap.releases ?? []).length ? `latest ${String(snap.releases[0].publishedAt ?? "").slice(0, 10)} (${snap.releases[0].name || snap.releases[0].tagName})` : "no release recorded"],
  ];
  const cell = (a) => `<li class="${a.ok ? "ok" : "gap"}"><span class="mark" aria-label="${a.ok ? "present" : "missing"}">${a.ok ? "✓" : "○"}</span> ${esc(a.name.endsWith(".md") ? a.name : a.name)}${a.detail ? ` <span class="muted">${esc(a.detail)}</span>` : ""}</li>`;
  const summaryHtml = `<div class="phases">${PHASES.map((p) => { const list = phases[p]; const n = list.filter((a) => a.ok).length; return `<div class="phase"><h3>${p}</h3>${progressBar(n, list.length, `${p}: ${n} of ${list.length} artifacts present`)}<p class="muted">${n} of ${list.length} artifacts</p></div>`; }).join("")}</div>`;
  const pageHtml = (docPages) => `
<p>The work follows AI-DLC: <strong>Ideation</strong> (why and what), <strong>Inception</strong> (requirements, stories, design, plan), <strong>Construction</strong> (bolts that build and verify units) and <strong>Operation</strong> (deploy, run, learn). Below: the artifacts each phase should leave, and the human gates, with evidence computed from the repository and the tracker. The owner's decision is the record; this page only shows the evidence.</p>
${summaryHtml}
${PHASES.map((p) => `<h2 id="${p.toLowerCase()}">${p}</h2><ul class="artifacts">${phases[p].map(cell).join("")}</ul>`).join("\n")}
<h2 id="gates">Gates</h2>
<p>Autonomy level: <strong>${esc(auto.level)}</strong> (<code>autonomy</code> in <code>.delivery/config.json</code>). It decides who decides each gate; see <code>docs/autonomy.md</code>.</p>
<div class="table-wrap"><table><thead><tr><th>Gate</th><th>Decision</th><th>Decided by</th><th>State</th><th>Evidence</th></tr></thead><tbody>${gates.map((g) => `<tr><td>${g[0]}</td><td>${g[1]}</td><td>${esc(g[2])}</td><td>${badge(g[3], `gate-${slugify(g[3])}`)}</td><td>${esc(g[4])}</td></tr>`).join("")}</tbody></table></div>
${aidlcRecords.length ? `<h2 id="aidlc">AI-DLC workflow records</h2>${aidlcRecords.map((r) => `<h3>${esc(r.intent)} <span class="muted">(${esc(r.space)})</span></h3><ul>${r.docs.map((d) => `<li><a href="${docPages.get(d).page}">${esc(d.split(`/${r.intent}/`)[1] ?? d)}</a></li>`).join("")}</ul>`).join("")}` : `<p class="muted">No AI-DLC workflow records (<code>${esc(config.aidlcDir)}/</code>) in this repository: the phases above are tracked through the kit's own artifacts.</p>`}`;
  return { summaryHtml, pageHtml };
}

// =============================================================== optional diagram rendering with mermaid-cli (mmdc)
// A browser for mermaid-cli: its own download if it has one, else an installed Chrome, Edge or Chromium.
const BROWSERS = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
/** True when an SVG could run code: script elements, event-handler attributes, javascript: URLs or embedded HTML. */
export const unsafeSvg = (svg) => /<script|<foreignObject[^>]*>[\s\S]*?<(iframe|object|embed)|\son[a-z]+\s*=|javascript:/i.test(svg);
/** Renders Mermaid with mermaid-cli when it is installed; null otherwise. `cacheDir` keeps rendered SVGs by content hash, so a rebuild
 *  (every agent stop) only renders diagrams that changed. */
export function mmdcDiagram({ cacheDir = null } = {}) {
  const probe = spawnSync("mmdc", ["--version"], { encoding: "utf8" });
  if (probe.status !== 0) return null;
  const env = { ...process.env };
  if (!env.PUPPETEER_EXECUTABLE_PATH) { const b = BROWSERS.find((p) => existsSync(p)); if (b) env.PUPPETEER_EXECUTABLE_PATH = b; }
  return (src) => {
    const hash = createHash("sha256").update(src).digest("hex").slice(0, 16);
    const done = (svg) => ({ html: `<img src="assets/diagrams/${hash}.svg" alt="Diagram">`, files: [{ path: `assets/diagrams/${hash}.svg`, content: svg }] });
    const cached = cacheDir && existsSync(join(cacheDir, `${hash}.svg`)) ? read(join(cacheDir, `${hash}.svg`)) : null;
    if (cached && !unsafeSvg(cached)) return done(cached);
    const dir = mkdtempSync(join(tmpdir(), "portal-mmd-"));
    writeFileSync(join(dir, "in.mmd"), src);
    const r = spawnSync("mmdc", ["-i", join(dir, "in.mmd"), "-o", join(dir, "out.svg"), "-b", "transparent", "-q"], { encoding: "utf8", timeout: 60_000, env });
    const svg = r.status === 0 && existsSync(join(dir, "out.svg")) ? read(join(dir, "out.svg")) : null;
    rmSync(dir, { recursive: true, force: true });
    if (!svg) return null;
    if (unsafeSvg(svg)) return null;
    if (cacheDir) { try { mkdirSync(cacheDir, { recursive: true }); writeFileSync(join(cacheDir, `${hash}.svg`), svg); } catch { /* the cache is optional */ } }
    return done(svg);
  };
}

// =============================================================== command line
function writeSite(outDir, files) {
  // Only files we generate are removed: pages and our assets folder.
  if (existsSync(outDir)) for (const n of readdirSync(outDir)) if (n.endsWith(".html") || n === "assets") rmSync(join(outDir, n), { recursive: true, force: true });
  for (const f of files) { const p = join(outDir, f.path); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, f.content); }
}
const parseAge = (s) => { const m = String(s ?? "").match(/^(\d+)\s*(s|m|h|d)?$/); if (!m) return null; return Number(m[1]) * { s: 1e3, m: 6e4, h: 3.6e6, d: 8.64e7 }[m[2] ?? "m"]; };

export function main(argv = process.argv.slice(2)) {
  const cmd = argv[0];
  const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
  // --hook (for agent Stop hooks): prints nothing, so nothing is fed back to the agent; the result goes to .delivery/portal/last-run.txt.
  const hook = argv.includes("--hook");
  const quiet = hook || argv.includes("--quiet");
  const root = opt("--root", process.cwd());
  const say = (m) => { if (!quiet) console.log(m); };
  const report = (line) => {
    if (!hook) { console.log(line); return; }
    try { mkdirSync(join(root, ".delivery", "portal"), { recursive: true }); writeFileSync(join(root, ".delivery", "portal", "last-run.txt"), `${new Date().toISOString()} ${line}\n`); } catch { /* never fail a hook */ }
  };
  try {
    if (!["snapshot", "build", "all"].includes(cmd)) { const usage = "usage: delivery-portal.mjs snapshot|build|all [--max-age 30m] [--audience internal|client] [--out DIR] [--quiet|--hook] [--root DIR]"; if (hook) { report(`delivery-portal: not refreshed (${usage})`); return 0; } console.error(usage); return 2; }
    const config = loadConfig(root);
    if (hook && config.refresh === "off") return 0;
    const snapPath = join(root, ".delivery", "portal", "snapshot.json");
    let snapshot = readJson(snapPath, null);
    if (cmd !== "build") {
      const maxAge = parseAge(opt("--max-age", "0"));
      const fresh = snapshot?.fetchedAt && maxAge !== null && Date.now() - Date.parse(snapshot.fetchedAt) < maxAge && !snapshot.stale;
      if (!fresh) {
        snapshot = collectSnapshot({ root, config, previous: snapshot });
        mkdirSync(dirname(snapPath), { recursive: true });
        writeFileSync(snapPath, JSON.stringify(snapshot, null, 1));
        say(`snapshot: ${snapshot.issues.length} issues, ${snapshot.runs.length} deploy runs, ${snapshot.commits.length} linked commits${snapshot.errors.length ? `; ${snapshot.errors.length} note(s)` : ""}`);
      } else say(`snapshot: reused (taken ${snapshot.fetchedAt})`);
      if (cmd === "snapshot") return 0;
    }
    const audience = opt("--audience", "internal");
    const out = opt("--out", join(root, ".delivery", "portal", audience === "client" ? "site-client" : "site"));
    const diagram = config.diagrams === "off" ? null : mmdcDiagram({ cacheDir: join(root, ".delivery", "portal", "diagram-cache") });
    const { files, warnings, pages } = buildPortal({ root, config, snapshot, audience, diagram });
    writeSite(out, files);
    for (const w of warnings) if (!quiet) console.log(`note: ${w}`);
    const index = join(out, "index.html");
    if (quiet) report(`delivery-portal: ${pages.length} pages (${audience}) → ${relative(root, index) || index}${warnings.length ? `, ${warnings.length} note(s)` : ""}`);
    else say(`delivery-portal: ${pages.length} pages for the ${audience} audience. Open ${index}`);
    return 0;
  } catch (e) {
    if (quiet) { report(`delivery-portal: not refreshed (${short(e)})`); return 0; }
    console.error(`delivery-portal: ${e.stack || e.message}`);
    return 1;
  }
}
if (isMain) process.exitCode = main();
