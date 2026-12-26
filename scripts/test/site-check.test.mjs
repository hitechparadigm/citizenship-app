// Proves scripts/site-check.mjs fails when it should (issue #30, AC4): each test builds a tiny site, breaks one thing, and expects exit 1.
// Run: node --test scripts/test/*.test.mjs. Skipped without Chrome/Edge, except in CI where a missing browser is a failure.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const script = join(dirname(fileURLToPath(import.meta.url)), "..", "site-check.mjs");
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(2000)]);
const og = (extra = {}) => ({ title: "t", description: "d", image: "https://truenorthpass.ca/landing/og-pass-en-15.jpg", ...extra });

// Builds a site with a home page and one share page; `home` and `share` customise the HTML, `img` the share image bytes.
function site({ homeBody = "<p>Hello</p>", ogTags = og(), img = JPEG } = {}) {
  const root = mkdtempSync(join(tmpdir(), "tnp-site-test-"));
  mkdirSync(join(root, "landing/passed/15"), { recursive: true });
  const meta = Object.entries(ogTags).filter(([, v]) => v !== null).map(([k, v]) => `<meta property="og:${k}" content="${v}">`).join("");
  writeFileSync(join(root, "landing/index.html"), `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${homeBody}</body></html>`);
  writeFileSync(join(root, "landing/passed/15/index.html"), `<!doctype html><html><head>${meta}</head><body><p>Passed</p></body></html>`);
  writeFileSync(join(root, "landing/og-pass-en-15.jpg"), img);
  return root;
}
function run(root) {
  const r = spawnSync(process.execPath, [script, "--root", root, "--widths", "390,1280"], { encoding: "utf8", timeout: 120000 });
  rmSync(root, { recursive: true, force: true });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}
const probe = run(site());
const skip = probe.code === 2 && !process.env.CI ? "no Chrome/Edge on this machine" : false;

test("a clean site passes (and a missing browser fails in CI)", { skip }, () => assert.equal(probe.code, 0, probe.out));

test("AC4: a page that loads an external script fails", { skip }, () => {
  const r = run(site({ homeBody: '<script src="https://cdn.example.net/tracker.js"></script><p>Hello</p>' }));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /cdn\.example\.net/);
});

test("AC2: an external font or image request fails; a payment provider and our own host do not", { skip }, () => {
  assert.equal(run(site({ homeBody: '<img src="https://fonts.gstatic.com/x.png" alt="">' })).code, 1);
  assert.equal(run(site({ homeBody: '<img src="https://js.stripe.com/x.png" alt=""><img src="https://api.truenorthpass.ca/x.png" alt="">' })).code, 0);
});

test("AC1: a page that scrolls sideways fails", { skip }, () => {
  const r = run(site({ homeBody: '<div style="width:2000px;height:10px">wide</div>' }));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /scrolls sideways/);
});

test("AC3: a share page without og:title, og:description or a small JPEG og:image fails", { skip }, () => {
  assert.match(run(site({ ogTags: og({ title: null }) })).out, /og:title missing/);
  assert.match(run(site({ ogTags: og({ description: null }) })).out, /og:description missing/);
  assert.match(run(site({ ogTags: og({ image: null }) })).out, /og:image missing/);
  assert.match(run(site({ img: Buffer.from("\x89PNG not a jpeg") })).out, /not a JPEG/);
  assert.match(run(site({ img: Buffer.concat([JPEG, Buffer.alloc(300 * 1024)]) })).out, /limit 300 KB/);
});

const legalLinks = '<a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="/data-deletion/">Delete</a>';
function legalSite(breakShare = false) {
  const root = site({ homeBody: legalLinks });
  const share = `<!doctype html><html><head>${Object.entries(og()).map(([k, v]) => `<meta property="og:${k}" content="${v}">`).join("")}</head><body>${breakShare ? legalLinks.replace('href="/data-deletion/"', 'href="/"') : legalLinks}</body></html>`;
  writeFileSync(join(root, "landing/passed/15/index.html"), share);
  for (const p of ["privacy", "terms", "data-deletion"]) {
    mkdirSync(join(root, "landing", p), { recursive: true });
    writeFileSync(join(root, "landing", p, "index.html"), `<!doctype html><html><body>${legalLinks}</body></html>`);
  }
  return root;
}
test("AC2: once legal pages exist, every public page links to all three", { skip }, () => {
  assert.equal(run(legalSite()).code, 0);
});
test("AC2: a public page missing a legal link fails", { skip }, () => {
  const r = run(legalSite(true));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /missing legal link \/data-deletion\//);
});
