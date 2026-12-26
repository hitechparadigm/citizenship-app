#!/usr/bin/env node
// Browser check of the BUILT website (app/public/landing/**). Runs in CI (ci.yml, job "site-check") and locally:
//   node landing/build.mjs https://truenorthpass.ca https://api.truenorthpass.ca && node scripts/site-check.mjs
//   node scripts/site-check.mjs [--root DIR] [--widths 390,768,1280,1920]
// It serves DIR (default app/public) on 127.0.0.1 and opens every public page in headless Chrome/Edge over the DevTools protocol
// (no npm dependency). It fails when:
//   AC1  a page scrolls sideways at 390, 768, 1280 or 1920 px (English and French pages alike);
//   AC2  a page requests a host that is not ours (truenorthpass.ca) or a payment provider (Stripe, PayPal). Such requests are blocked;
//   AC3  a result share page (passed/, fr/reussi/, how-canadian/, fr/quiz-canadien/ result pages) lacks og:title, og:description,
//        or an og:image that is a JPEG under 300 KB;
//   AC4  once the legal pages are built, any public page omits the privacy, terms or data-deletion link in its language;
//   and when a page loads an external script, which AC2 catches (proven by scripts/test/site-check.test.mjs).
// Only local files are tested; it never touches dev or production. Exit 0 = pass, 1 = failed checks, 2 = no browser.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = resolve(arg("--root", join(here, "..", "app/public")));
const WIDTHS = arg("--widths", "390,768,1280,1920").split(",").map(Number);
const MAX_OG_BYTES = 300 * 1024;
// Hosts a page may contact: ours, and the payment providers named in docs/security.md.
const ALLOWED_HOST = /(^|\.)(truenorthpass\.ca|stripe\.com|stripe\.network|paypal\.com|paypalobjects\.com)$/i;
// Pages that carry a share card and must keep their Open Graph tags.
const SHARE_PAGE = /^\/landing\/(fr\/)?(passed|reussi|how-canadian|quiz-canadien)\/(\d+|x)\/index\.html$/;
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".woff": "font/woff",
  ".woff2": "font/woff2", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain", ".xml": "application/xml", ".ico": "image/x-icon" };

const CHROMES = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium", "/usr/bin/chromium-browser", "/snap/bin/chromium"].filter(Boolean);
const chrome = CHROMES.find(existsSync);
if (!chrome) { console.error("No Chrome/Edge found. Install Chrome or set CHROME_PATH."); process.exit(2); }
if (!existsSync(join(ROOT, "landing/index.html"))) { console.error(`No built site under ${ROOT}/landing. Run node landing/build.mjs first.`); process.exit(2); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
const toUrlPath = (f) => "/" + relative(ROOT, f).split(sep).join("/");
const pages = files(join(ROOT, "landing")).filter((f) => f.endsWith("index.html")).map(toUrlPath).sort();

// Static server for the built site. Files only; nothing outside ROOT.
const server = createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const f = resolve(join(ROOT, p));
  if (!f.startsWith(ROOT + sep) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404).end("not found"); return; }
  res.writeHead(200, { "content-type": MIME[extname(f)] ?? "application/octet-stream" }).end(readFileSync(f));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

async function launch() {
  const dir = mkdtempSync(join(tmpdir(), "tnp-site-"));
  const proc = spawn(chrome, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", "--no-sandbox",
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
  const seen = new Set(); // every host the page tried to reach
  listeners.push((m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === "Fetch.requestPaused") {
      const u = new URL(m.params.request.url);
      const local = u.origin === ORIGIN || !/^https?:$/.test(u.protocol);
      if (!local) seen.add(u.hostname);
      // Nothing leaves this machine: foreign and "our" production hosts are both refused; the host is what gets judged.
      s(local ? "Fetch.continueRequest" : "Fetch.failRequest", local ? { requestId: m.params.requestId } : { requestId: m.params.requestId, errorReason: "BlockedByClient" }).catch(() => {});
    }
  });
  await s("Page.enable"); await s("Runtime.enable");
  await s("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  const loaded = () => new Promise((res) => { const l = (m) => { if (m.sessionId === sessionId && m.method === "Page.loadEventFired") { listeners.splice(listeners.indexOf(l), 1); res(); } }; listeners.push(l); setTimeout(res, 10000); });
  return {
    seen,
    resize: (width) => s("Emulation.setDeviceMetricsOverride", { width, height: width < 600 ? 844 : 900, deviceScaleFactor: 1, mobile: width < 600 }),
    goto: async (url) => { const l = loaded(); await s("Page.navigate", { url }); await l; await sleep(150); },
    eval: async (expr) => { const r = await s("Runtime.evaluate", { expression: expr, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; },
    close: async () => { try { ws.close(); } catch {} proc.kill(); await sleep(300); rmSync(dir, { recursive: true, force: true }); },
  };
}

// AC3: the share tags of a page, read from its HTML; the image is read from the built files.
function shareProblems(urlPath) {
  const html = readFileSync(join(ROOT, urlPath), "utf8");
  const og = (name) => (html.match(new RegExp(`<meta property="og:${name}" content="([^"]*)"`)) || [])[1];
  const bad = [];
  if (!og("title")) bad.push("og:title missing");
  if (!og("description")) bad.push("og:description missing");
  const img = og("image");
  if (!img) { bad.push("og:image missing"); return bad; }
  let imgPath; try { imgPath = new URL(img).pathname; } catch { bad.push(`og:image is not a URL (${img})`); return bad; }
  const f = resolve(join(ROOT, imgPath));
  if (!f.startsWith(ROOT + sep) || !existsSync(f)) { bad.push(`og:image file not found (${imgPath})`); return bad; }
  const buf = readFileSync(f);
  if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) bad.push(`og:image is not a JPEG (${imgPath})`);
  if (buf.length >= MAX_OG_BYTES) bad.push(`og:image is ${Math.round(buf.length / 1024)} KB, limit 300 KB (${imgPath})`);
  if (og("image:type") && og("image:type") !== "image/jpeg") bad.push(`og:image:type is ${og("image:type")}`);
  return bad;
}

const started = Date.now();
const failures = [];
const fail = (where, what) => failures.push(`${where}: ${what}`);
// AC4: when the legal pages are built, every page links to all three in its own language.
const legalReady = existsSync(join(ROOT, "landing/privacy/index.html"));
if (legalReady) {
  const links = { en: ["/privacy/", "/terms/", "/data-deletion/"], fr: ["/fr/confidentialite/", "/fr/conditions/", "/fr/suppression-des-donnees/"] };
  for (const urlPath of pages) {
    const html = readFileSync(join(ROOT, urlPath), "utf8");
    for (const p of links[urlPath.startsWith("/landing/fr/") ? "fr" : "en"]) {
      if (!html.includes(`href="${p}"`)) fail(urlPath, `missing legal link ${p}`);
    }
  }
}
const b = await launch();
try {
  for (const urlPath of pages) if (SHARE_PAGE.test(urlPath)) for (const p of shareProblems(urlPath)) fail(urlPath, p);
  for (const w of WIDTHS) {
    await b.resize(w);
    for (const urlPath of pages) {
      b.seen.clear();
      await b.goto(`${ORIGIN}${urlPath}`);
      const over = await b.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth");
      if (over > 1) fail(urlPath, `scrolls sideways at ${w} px (${over} px too wide)`);
      const foreign = [...b.seen].filter((h) => !ALLOWED_HOST.test(h));
      if (foreign.length) fail(urlPath, `requests a host that is not ours or a payment provider: ${foreign.join(", ")}`);
    }
  }
} finally { await b.close(); server.close(); }

const secs = Math.round((Date.now() - started) / 1000);
const unique = [...new Set(failures)];
console.log(`site-check: ${pages.length} pages x ${WIDTHS.join("/")} px in ${secs}s, ${SHARE_PAGE ? pages.filter((p) => SHARE_PAGE.test(p)).length : 0} share pages`);
if (unique.length) { console.error(`FAIL (${unique.length})\n` + unique.map((x) => `- ${x}`).join("\n")); process.exit(1); }
console.log("PASS");
