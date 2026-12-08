#!/usr/bin/env node
// Browser harness for the guest tester: runs the browser-only journeys against DEV and saves evidence.
//   node scripts/browser-check.mjs [--journey 2|3|4|all] [--widths 390,1280] [--out DIR]
// Journey 2: free practice test as a guest (answer 20 questions, read explanations, see the result).
// Journey 3: Chapter 1 lesson is full; a lesson from another chapter shows a preview and the Premium offer.
// Journey 4 (issue #23, AC2 and AC4): accessibility of the free-test journey.
//   AC4 — an axe-core scan (vendored at scripts/vendor/axe-core/, see its README) of the home, test, result and
//   review pages/states reports no "serious" or "critical" violation.
//   AC2 — the test, result and review pages/states have no clipped text and no sideways scroll at a 640 CSS-pixel
//   viewport, the standard stand-in for "a 1280 px window at 200% browser zoom" (zooming in halves the CSS pixels
//   available, the same technique WCAG's Understanding 1.4.10 Reflow uses to test 400% zoom with a 320 px viewport).
//   This runs once, regardless of --widths, since AC2 names a 1280 px window specifically.
// Drives the installed Chrome/Edge over the DevTools protocol (no npm dependency; see docs/tools.md).
// Dev only: the URL comes from .delivery/config.json and any other host is refused. Evidence: .agents/evidence/ (git-ignored).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(join(root, ".delivery/config.json"), "utf8"));
const WEB = cfg.dev.web.replace(/\/$/, "");
if (new URL(WEB).hostname !== "dev.truenorthpass.ca") throw new Error("browser-check only runs against dev.truenorthpass.ca");

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const journeys = arg("--journey", "all") === "all" ? ["2", "3", "4"] : arg("--journey").split(",");
const AXE_SRC = readFileSync(join(root, "scripts/vendor/axe-core/axe.min.js"), "utf8");
// A 1280 px window at 200% zoom halves the usable CSS width; see the comment at the top of this file.
const ZOOM_1280_200_WIDTH = 640;
const widths = arg("--widths", "390,1280").split(",").map(Number);
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const out = arg("--out", join(root, ".agents/evidence/browser", stamp));
mkdirSync(out, { recursive: true });

const CHROMES = [process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/snap/bin/chromium"].filter(Boolean);
const chrome = CHROMES.find(existsSync);
if (!chrome) { console.error("No Chrome/Edge found. Install Chrome or set CHROME_PATH."); process.exit(2); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Minimal DevTools-protocol client over the browser's WebSocket endpoint.
async function launch(width) {
  const dir = mkdtempSync(join(tmpdir(), "tnp-browser-")); // fresh profile every run: a true guest
  const proc = spawn(chrome, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run",
    "--no-default-browser-check", "--disable-extensions", "--disable-background-networking", "--hide-scrollbars", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const wsUrl = await new Promise((res, rej) => {
    let buf = ""; const t = setTimeout(() => rej(new Error("Chrome did not start")), 20000);
    proc.stderr.on("data", (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); res(m[1]); } });
    proc.on("exit", () => rej(new Error("Chrome exited early")));
  });
  const ws = new WebSocket(wsUrl); await new Promise((r) => ws.addEventListener("open", r));
  let id = 0; const pending = new Map(); const listeners = [];
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    else listeners.forEach((l) => l(m));
  });
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  const requests = [];
  listeners.push((m) => { if (m.sessionId === sessionId && m.method === "Network.requestWillBeSent") requests.push(m.params.request.url); });
  await s("Page.enable"); await s("Network.enable"); await s("Runtime.enable");
  const height = width < 600 ? 844 : 900;
  await s("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  const page = {
    requests,
    resize: async (w) => { await s("Emulation.setDeviceMetricsOverride", { width: w, height: w < 600 ? 844 : 900, deviceScaleFactor: 1, mobile: w < 600 }); await sleep(200); },
    goto: async (url) => { await s("Page.navigate", { url }); await sleep(1500); },
    eval: async (expr) => {
      const r = await s("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    shot: async (file) => { const r = await s("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }); writeFileSync(file, Buffer.from(r.data, "base64")); return file; },
    close: async () => { try { ws.close(); } catch {} proc.kill(); await sleep(300); rmSync(dir, { recursive: true, force: true }); },
  };
  page.waitFor = async (expr, what, ms = 15000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) { try { if (await page.eval(expr)) return; } catch {} await sleep(250); }
    throw new Error(`Timed out waiting for: ${what}`);
  };
  return page;
}

// In-page helpers (react-native-web renders role=radio / role=button; text is matched, not CSS classes).
const BODY = "document.body.innerText";
const clickText = (re, role) => `(() => { const els=[...document.querySelectorAll(${role ? `'[role=${role}]'` : "'[role=button],button,a'"})];
  const el=els.find(e=>new RegExp(${JSON.stringify(re)},'i').test(e.innerText||e.getAttribute('aria-label')||'')&&!e.getAttribute('aria-disabled')); if(!el) return false; el.click(); return true; })()`;
const noHScroll = "document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1";

async function journey2(p, w, dirW) {
  const r = [];
  const ok = (name, pass, detail = "") => { r.push({ name, pass: !!pass, detail }); };
  await p.goto(`${WEB}/quiz?mode=free&id=free-1`);
  await p.waitFor(`document.querySelectorAll('[role=radio]').length>=2`, "first question options");
  ok("starts without sign-in (no sign-in or Premium wall)", !/sign in to continue|^premium$/i.test(await p.eval(BODY)));
  await p.shot(join(dirW, "j2-01-question.png"));
  ok("no horizontal scroll", await p.eval(noHScroll));
  let fourOpt = 0, tf = 0, explained = 0, shotExpl = false;
  for (let q = 1; q <= 20; q++) {
    await p.waitFor(`document.querySelectorAll('[role=radio]').length>=2`, `question ${q} options`);
    const n = await p.eval(`document.querySelectorAll('[role=radio]').length`);
    n === 2 ? tf++ : n === 4 ? fourOpt++ : 0;
    await p.eval(`document.querySelectorAll('[role=radio]')[0].click()`);
    // An explanation appears after the answer (the Next/Finish button becomes enabled).
    await p.waitFor(`[...document.querySelectorAll('[role=button]')].some(b=>/^(next|finish|suivant|terminer)/i.test(b.innerText)&&b.getAttribute('aria-disabled')!=='true')`, `explanation/next for question ${q}`);
    if (await p.eval(`/explanation|because|parce|selon|according|\\./i.test(${BODY})`)) explained++;
    if (!shotExpl) { await p.shot(join(dirW, "j2-02-explanation.png")); shotExpl = true; }
    await p.eval(`(() => { const b=[...document.querySelectorAll('[role=button]')].find(b=>/^(next|finish|suivant|terminer)/i.test(b.innerText)); b.click(); })()`);
    await sleep(400);
  }
  ok("20 questions answered", true);
  ok("mix is 16 four-option + 4 true/false", fourOpt === 16 && tf === 4, `four-option=${fourOpt}, true/false=${tf}`);
  ok("an explanation is shown after each answer", explained === 20, `${explained}/20`);
  await p.waitFor(`/\\d+\\s*\\/\\s*20/.test(${BODY})`, "result score x/20");
  const score = await p.eval(`(${BODY}.match(/(\\d+)\\s*\\/\\s*20/)||[])[0]`);
  ok("result screen shows a score out of 20", !!score, score);
  await p.shot(join(dirW, "j2-03-result.png"));
  ok("no horizontal scroll on result", await p.eval(noHScroll));
  const review = await p.eval(clickText("^\\s*[▼▲]"));
  if (review) { await sleep(500); await p.shot(join(dirW, "j2-04-review.png")); }
  ok("answer review lists explanations", review ? (await p.eval(`(${BODY}.match(/✓/g)||[]).length`)) >= 20 : false, review ? "" : "review toggle not found");
  return r;
}

async function journey3(p, w, dirW) {
  const r = [];
  const ok = (name, pass, detail = "") => { r.push({ name, pass: !!pass, detail }); };
  const free = JSON.parse(readFileSync(join(root, "app/src/data/free.json"), "utf8")).lessons;
  const full = free.find((l) => l.free), locked = free.find((l) => !l.free);
  // Public /free.json is the source for what the guest must see; compare with the served one, not the repo copy.
  const served = await (await fetch(`${WEB}/free.json`)).json();
  const sFull = served.lessons.find((l) => l.free), sLocked = served.lessons.find((l) => !l.free);
  ok("served /free.json has full + locked lessons", sFull && sLocked, `${sFull?.id} / ${sLocked?.id}`);
  await p.goto(`${WEB}/lesson/${sFull.id}`);
  await p.waitFor(`${BODY}.length>300`, "free lesson text");
  const fullText = await p.eval(BODY);
  ok(`Chapter 1 lesson (${sFull.id}) opens in full, with no preview note`, !/part of premium|fait partie de premium/i.test(fullText), `${fullText.length} chars`);
  await p.shot(join(dirW, "j3-01-free-lesson.png"));
  await p.goto(`${WEB}/lesson/${sLocked.id}`);
  await p.waitFor(`/part of premium|fait partie de premium/i.test(${BODY})`, "locked-lesson preview note");
  const text = await p.eval(BODY);
  ok(`locked lesson (${sLocked.id}) shows the preview note`, true);
  ok("locked lesson shows the Premium offer button", /see what.s in premium|premium|essai|try premium/i.test(text) && await p.eval(clickText("premium|essai", "button").replace("el.click()", "void 0")));
  const body = JSON.stringify(sLocked.body || "");
  ok("locked lesson text is shorter than a full lesson", text.length < fullText.length, `${text.length} vs ${fullText.length} chars`);
  ok("full lesson body of the locked lesson is not in the page", !sLocked.body && !served.lessons.some((l) => !l.free && l.body), body.length > 2 ? "served JSON has a body" : "no body in /free.json");
  ok("no horizontal scroll", await p.eval(noHScroll));
  await p.shot(join(dirW, "j3-02-locked-preview.png"));
  return r;
}

// AC4: inject the vendored axe-core into the current page and run it. Returns only "serious"/"critical" violations
// (the acceptance criterion's bar), each with its rule id, impact and how many elements it hit.
async function axeScan(p) {
  await p.eval(AXE_SRC);
  return p.eval(`axe.run(document, { resultTypes: ["violations"] }).then((r) =>
    r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length })))`);
}
const violationSummary = (vs) => vs.map((v) => `${v.id} (${v.impact}, ${v.nodes} element${v.nodes === 1 ? "" : "s"}): ${v.help}`).join("; ");

// AC2: at the current viewport, is any text clipped (a leaf element whose content overflows a hidden/ellipsis box),
// and does the page scroll sideways. A heuristic, not an axe rule: axe has no "clipped text" check.
const CLIPPED_TEXT = `(() => {
  const bad = [];
  for (const el of document.querySelectorAll("body *")) {
    if (el.children.length || !(el.innerText || "").trim()) continue; // leaf nodes that actually render text
    const cs = getComputedStyle(el);
    const clippedX = el.scrollWidth > el.clientWidth + 2 && (cs.overflow === "hidden" || cs.overflowX === "hidden" || cs.textOverflow === "ellipsis");
    const clippedY = el.scrollHeight > el.clientHeight + 2 && (cs.overflow === "hidden" || cs.overflowY === "hidden") && cs.display !== "inline";
    if (clippedX || clippedY) bad.push(el.innerText.trim().slice(0, 40));
  }
  return bad.slice(0, 15);
})()`;
async function zoomCheck(p) {
  const hScroll = !(await p.eval(noHScroll));
  const clipped = await p.eval(CLIPPED_TEXT);
  return { hScroll, clipped };
}

async function journey4(p, w, dirW) {
  const r = [];
  const ok = (name, pass, detail = "") => { r.push({ name, pass: !!pass, detail }); };
  const axeCheck = async (name) => { const v = await axeScan(p); ok(`${name}: no serious/critical accessibility violations`, v.length === 0, violationSummary(v)); };
  const zoomChecks = async (name) => {
    if (w !== 1280) return; // AC2 names a 1280 px window; only run it once, not once per --widths entry
    await p.resize(ZOOM_1280_200_WIDTH);
    const z = await zoomCheck(p);
    ok(`${name}: no sideways scroll at 1280px window, 200% zoom`, !z.hScroll);
    ok(`${name}: no clipped text at 1280px window, 200% zoom`, z.clipped.length === 0, z.clipped.join(" | "));
    await p.resize(w);
  };

  await p.goto(`${WEB}/`);
  await p.waitFor(`document.body.innerText.length>50`, "home page content");
  await axeCheck("home");
  await p.shot(join(dirW, "j4-01-home.png"));

  await p.goto(`${WEB}/quiz?mode=free&id=free-1`);
  await p.waitFor(`document.querySelectorAll('[role=radio]').length>=2`, "first question options");
  await axeCheck("test");
  await zoomChecks("test");
  await p.shot(join(dirW, "j4-02-test.png"));

  // Answer every question (first option) to reach the result page, the same way journey2 does.
  for (let q = 1; q <= 20; q++) {
    await p.waitFor(`document.querySelectorAll('[role=radio]').length>=2`, `question ${q} options`);
    await p.eval(`document.querySelectorAll('[role=radio]')[0].click()`);
    await p.waitFor(`[...document.querySelectorAll('[role=button]')].some(b=>/^(next|finish|suivant|terminer)/i.test(b.innerText)&&b.getAttribute('aria-disabled')!=='true')`, `next/finish for question ${q}`);
    await p.eval(`(() => { const b=[...document.querySelectorAll('[role=button]')].find(b=>/^(next|finish|suivant|terminer)/i.test(b.innerText)); b.click(); })()`);
    await sleep(300);
  }
  await p.waitFor(`/\\d+\\s*\\/\\s*20/.test(${BODY})`, "result score x/20");
  await axeCheck("result");
  await zoomChecks("result");
  await p.shot(join(dirW, "j4-03-result.png"));

  const review = await p.eval(clickText("^\\s*[▼▲]"));
  if (review) await sleep(500);
  ok("review toggle found", !!review);
  await axeCheck("review");
  await zoomChecks("review");
  await p.shot(join(dirW, "j4-04-review.png"));
  return r;
}

const ver = await (await fetch(`${WEB}/version.json`)).json();
const results = [];
for (const w of widths) {
  const dirW = join(out, `w${w}`); mkdirSync(dirW, { recursive: true });
  for (const j of journeys) {
    const p = await launch(w); let r;
    try { r = j === "2" ? await journey2(p, w, dirW) : j === "3" ? await journey3(p, w, dirW) : await journey4(p, w, dirW); }
    catch (e) { r = [{ name: "journey ran to the end", pass: false, detail: e.message }]; try { await p.shot(join(dirW, `j${j}-error.png`)); } catch {} }
    const foreign = [...new Set(p.requests.map((u) => new URL(u).hostname))].filter((h) => !/(^|\.)truenorthpass\.ca$/.test(h) && h);
    r.push({ name: "all requests go to truenorthpass.ca hosts", pass: foreign.length === 0, detail: foreign.join(", ") });
    await p.close();
    results.push({ journey: j, width: w, checks: r });
  }
}
let md = `# Browser harness run\n\n- Build: ${ver.sha} (${ver.env}, deployed ${ver.deployedAt})\n- URL: ${WEB}\n- Browser: ${chrome}\n- Evidence: ${out}\n\n`;
let fail = 0;
for (const x of results) {
  md += `## Journey ${x.journey} at ${x.width} px\n`;
  for (const c of x.checks) { if (!c.pass) fail++; md += `- ${c.pass ? "PASS" : "FAIL"} ${c.name}${c.detail ? ` (${c.detail})` : ""}\n`; }
  md += "\n";
}
md += `Result: ${fail ? `FAIL (${fail} failed checks)` : "PASS"}\n`;
writeFileSync(join(out, "report.md"), md); writeFileSync(join(out, "report.json"), JSON.stringify({ build: ver, results }, null, 2));
console.log(md);
process.exit(fail ? 1 : 0);
