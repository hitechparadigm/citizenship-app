// A small, safe Markdown renderer for the delivery portal (no dependencies).
// Safety first: all text is escaped, raw HTML is shown as text, and only http(s), mailto, relative and #anchor URLs survive.
// The portal renders issue bodies that anyone with issue access can write, so nothing in the input can produce markup it did not ask for.
// Supported: ATX headings (with ids), paragraphs, emphasis, strikethrough, code spans, fenced code (mermaid via a hook), block quotes,
// rules, bullet/numbered/task lists with nesting, GFM tables with alignment, links, images, autolinks, #123 issue links,
// front matter and HTML comments (dropped). Not supported: setext headings, indented code blocks, raw HTML, footnotes.

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
/** For element content only (never attributes): quotes need no escaping there. */
const escapeText = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ESC[c]);

/** Returns the URL if it is safe to put in href/src, otherwise null. */
export function safeUrl(url) {
  const raw = String(url ?? "").trim();
  if (!raw) return null;
  const cleaned = raw.replace(/[\u0000-\u0020\u007f]/g, "");
  const scheme = cleaned.match(/^([a-z][a-z0-9+.-]*):/i);
  if (scheme && !["http", "https", "mailto"].includes(scheme[1].toLowerCase())) return null;
  return raw;
}
const isExternal = (u) => /^(https?:|mailto:)/i.test(u);

export function slugify(text) {
  return String(text).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/<[^>]*>/g, "").replace(/&[a-z]+;|&#\d+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "section";
}

// ---------------------------------------------------------------- inline
const BACKSLASH_ESCAPABLE = /\\([\\`*_{}\[\]()#+\-.!|~<>])/g;

function emphasis(escaped) {
  return escaped
    .replace(/\*\*(?=\S)([^*]*?\S)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^\w])__(?=\S)([^_]*?\S)__(?!\w)/g, "$1<strong>$2</strong>")
    .replace(/(^|[^\w*])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?![\w*])/g, "$1<em>$2</em>")
    .replace(/(^|[^\w*])\*(?=[^\s*])([^\s*])\*(?![\w*])/g, "$1<em>$2</em>")
    .replace(/(^|[^\w])_(?=\S)([^_\n]*?\S)_(?!\w)/g, "$1<em>$2</em>")
    .replace(/~~(?=\S)([^~]*?\S)~~/g, "<del>$1</del>");
}

function plain(text, opts) {
  const held = [];
  let t = String(text).replace(/\u0000|\uE000|\uE001/g, "").replace(BACKSLASH_ESCAPABLE, (_, c) => { held.push(c); return `\uE000${held.length - 1}\uE001`; });
  t = emphasis(escapeHtml(t));
  if (opts.issueLink) t = t.replace(/(^|[^\w&;#])#(\d{1,6})(?![\w])/g, (m, pre, n) => { const href = safeUrl(opts.issueLink(Number(n))); return href ? `${pre}<a href="${escapeHtml(href)}">#${n}</a>` : m; });
  t = t.replace(/ {2,}\n/g, "<br>\n");
  return t.replace(/\uE000(\d+)\uE001/g, (_, i) => escapeHtml(held[Number(i)]));
}

function linkHtml(label, url, opts) {
  let target = url;
  if (opts.resolveLink && !isExternal(url) && !url.startsWith("#")) {
    target = opts.resolveLink(url);
    if (target === null || target === undefined) return `<span class="dead-link" title="Not published on this site">${label}</span>`;
  }
  const href = safeUrl(target);
  if (!href) return label;
  return `<a href="${escapeHtml(href)}"${isExternal(href) ? ' rel="noopener noreferrer"' : ""}>${label}</a>`;
}

/** Renders one line or paragraph of inline Markdown. Code spans, links and images become placeholders first, so emphasis can
 *  surround them (**`code`** is bold code); the placeholders are filled after the text is escaped. */
export function renderInline(text, opts = {}) {
  const src = String(text ?? "").replace(/<!--[\s\S]*?-->/g, "").replace(/[\uE002\uE003]/g, "");
  const parts = [];
  const hold = (html) => { parts.push(html); return `\uE002${parts.length - 1}\uE003`; };
  let buf = "", i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === "\\" && i + 1 < src.length) { buf += src.slice(i, i + 2); i += 2; continue; }
    if (c === "`") {
      let n = 1; while (src[i + n] === "`") n++;
      const fence = "`".repeat(n);
      let j = src.indexOf(fence, i + n);
      while (j !== -1 && src[j + n] === "`") { let k = j; while (src[k] === "`") k++; j = src.indexOf(fence, k); }
      if (j === -1) { buf += fence; i += n; continue; }
      const code = src.slice(i + n, j).replace(/\n/g, " ");
      buf += hold(`<code>${escapeText(code.length > 2 && code.startsWith(" ") && code.endsWith(" ") ? code.slice(1, -1) : code)}</code>`);
      i = j + n; continue;
    }
    if (c === "<" && !opts.noLinks) {
      const m = src.slice(i, i + 2100).match(/^<(https?:\/\/[^\s<>"]{1,2000})>/);
      if (m) { buf += hold(linkHtml(escapeHtml(m[1]), m[1], opts)); i += m[0].length; continue; }
    }
    if ((c === "[" || (c === "!" && src[i + 1] === "[")) && !opts.noLinks) {
      const isImg = c === "!";
      const open = i + (isImg ? 1 : 0);
      const close = src.indexOf("]", open + 1);
      if (close !== -1 && close - open < 500 && src[close + 1] === "(") {
        const m = src.slice(close + 1, close + 2100).match(/^\((\S{1,2000}?)(?:\s+"[^"\n]{0,200}")?\)/);
        if (m) {
          const labelText = src.slice(open + 1, close);
          const url = m[1];
          if (isImg) {
            const resolved = !isExternal(url) && opts.resolveLink ? opts.resolveLink(url) : url;
            const s2 = resolved ? safeUrl(resolved) : null;
            buf += hold(s2 && !isExternal(s2) ? `<img src="${escapeHtml(s2)}" alt="${escapeHtml(labelText)}">` : s2 ? `<a href="${escapeHtml(s2)}" rel="noopener noreferrer">image: ${escapeHtml(labelText)}</a>` : escapeHtml(labelText));
          } else {
            buf += hold(linkHtml(renderInline(labelText, { ...opts, noLinks: true }), url, opts));
          }
          i = close + 1 + m[0].length; continue;
        }
      }
    }
    buf += c; i++;
  }
  let out = plain(buf, opts);
  // Placeholders can nest (a link label holds a code span), so fill until none are left.
  for (let guard = 0; guard < 5 && /\uE002\d+\uE003/.test(out); guard++) out = out.replace(/\uE002(\d+)\uE003/g, (_, k) => parts[Number(k)]);
  return out;
}

// ---------------------------------------------------------------- blocks
const FENCE = /^( {0,3})(`{3,}|~{3,})\s*([\w+-]*)[^`]*$/;
const HEADING = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^ {0,3}> ?/;
const LIST = /^( *)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const TABLE_SEP = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;
const indentOf = (l) => l.match(/^ */)[0].length;
const isBlank = (l) => !l.trim();

function splitCells(line) {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const cells = []; let cur = "", inCode = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "\\" && s[i + 1] === "|") { cur += "|"; i++; continue; }
    if (ch === "`") { let n = 1; while (s[i + n] === "`") n++; inCode = inCode === n ? 0 : inCode || n; cur += "`".repeat(n); i += n - 1; continue; }
    if (ch === "|" && !inCode) { cells.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}
const startsBlock = (line, next) => FENCE.test(line) || HEADING.test(line) || RULE.test(line) || QUOTE.test(line) || (LIST.test(line) && indentOf(line) < 4) || (line.includes("|") && next !== undefined && TABLE_SEP.test(next) && next.includes("-"));

function parseList(lines, start, ctx) {
  const first = lines[start].match(LIST);
  const base = first[1].length;
  const ordered = /\d/.test(first[2]);
  const items = [];
  let i = start;
  while (i < lines.length) {
    const m = lines[i].match(LIST);
    if (!m || m[1].length !== base || /\d/.test(m[2]) !== ordered) break;
    const contentIndent = base + m[2].length + 1;
    const body = [m[3]];
    i++;
    while (i < lines.length) {
      const l = lines[i];
      if (isBlank(l)) {
        const nxt = lines.slice(i + 1).find((x) => !isBlank(x));
        if (nxt !== undefined && indentOf(nxt) > base) { body.push(""); i++; continue; }
        break;
      }
      const lm = l.match(LIST);
      if (lm && lm[1].length <= base) break;
      if (indentOf(l) > base) { body.push(l.slice(Math.min(indentOf(l), contentIndent))); i++; continue; }
      if (!lm && !startsBlock(l, lines[i + 1])) { body.push(l.trim()); i++; continue; }
      break;
    }
    items.push(body);
    while (i < lines.length && isBlank(lines[i])) {
      const nxt = lines.slice(i + 1).find((x) => !isBlank(x));
      const nm = nxt?.match(LIST);
      if (nm && nm[1].length === base && /\d/.test(nm[2]) === ordered) i++; else break;
    }
  }
  const html = items.map((body) => {
    let textLines = [];
    let k = 0;
    while (k < body.length && body[k] !== "" && !(k > 0 && (LIST.test(body[k]) || startsBlock(body[k], body[k + 1])))) { textLines.push(body[k]); k++; }
    let text = textLines.join("\n");
    let cls = "", box = "";
    const task = text.match(/^\[( |x|X)\]\s+([\s\S]*)$/);
    if (task) { const done = task[1] !== " "; cls = done ? ' class="task done"' : ' class="task"'; box = `<span class="box" aria-label="${done ? "done" : "not done"}">${done ? "☑" : "☐"}</span> `; text = task[2]; }
    const rest = body.slice(k).join("\n").replace(/^\n+|\n+$/g, "");
    const restHtml = rest ? renderBlocks(rest.split("\n"), ctx) : "";
    return `<li${cls}>${box}${renderInline(text, ctx.opts)}${restHtml ? `\n${restHtml}\n` : ""}</li>`;
  });
  const n = Number(first[2].replace(/\D/g, ""));
  const tag = ordered ? `ol${n !== 1 ? ` start="${n}"` : ""}` : "ul";
  return { html: `<${tag}>\n${html.join("\n")}\n</${ordered ? "ol" : "ul"}>`, next: i };
}

function renderBlocks(lines, ctx) {
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) { i++; continue; }
    if (/^\s*<!--/.test(line)) { while (i < lines.length && !lines[i].includes("-->")) i++; i++; continue; }
    let m;
    if ((m = line.match(FENCE))) {
      const [, ind, fence, langRaw] = m;
      const body = []; i++;
      while (i < lines.length && !new RegExp(`^ {0,3}${fence[0] === "`" ? "`" : "~"}{${fence.length},}\\s*$`).test(lines[i])) { body.push(lines[i].startsWith(ind) ? lines[i].slice(ind.length) : lines[i].trimStart()); i++; }
      i++;
      const src = body.join("\n");
      const lang = (langRaw || "").replace(/[^\w+-]/g, "");
      if (lang === "mermaid") {
        const custom = ctx.opts.diagram ? ctx.opts.diagram(src) : null;
        out.push(custom ? `<figure class="diagram">${custom}</figure>` : `<figure class="diagram-source"><figcaption>Diagram (Mermaid source)</figcaption><pre><code class="language-mermaid">${escapeText(src)}</code></pre></figure>`);
      } else out.push(`<pre><code${lang ? ` class="language-${lang}"` : ""}>${escapeText(src)}</code></pre>`);
      continue;
    }
    if ((m = line.match(HEADING))) {
      const level = m[1].length;
      const inner = renderInline(m[2], ctx.opts);
      const text = inner.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
      let id = slugify(text);
      if (ctx.ids.has(id)) { let n = 2; while (ctx.ids.has(`${id}-${n}`)) n++; id = `${id}-${n}`; }
      ctx.ids.add(id);
      ctx.headings.push({ level, text, id });
      out.push(`<h${level} id="${id}">${inner}</h${level}>`);
      i++; continue;
    }
    if (RULE.test(line)) { out.push("<hr>"); i++; continue; }
    if (QUOTE.test(line)) {
      const body = [];
      while (i < lines.length && !isBlank(lines[i]) && (QUOTE.test(lines[i]) || !startsBlock(lines[i], lines[i + 1]))) { body.push(lines[i].replace(QUOTE, "")); i++; }
      out.push(`<blockquote>\n${renderBlocks(body, ctx)}\n</blockquote>`);
      continue;
    }
    if (line.includes("|") && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1]) && lines[i + 1].includes("-")) {
      const head = splitCells(line);
      const aligns = splitCells(lines[i + 1]).map((c) => (c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : c.startsWith(":") ? "left" : ""));
      const cell = (tag, txt, k) => `<${tag}${aligns[k] ? ` class="${aligns[k]}"` : ""}>${renderInline(txt ?? "", ctx.opts)}</${tag}>`;
      i += 2;
      const rows = [];
      while (i < lines.length && !isBlank(lines[i]) && lines[i].includes("|")) { const c = splitCells(lines[i]); rows.push(`<tr>${head.map((_, k) => cell("td", c[k], k)).join("")}</tr>`); i++; }
      out.push(`<div class="table-wrap"><table>\n<thead>\n<tr>${head.map((h, k) => cell("th", h, k)).join("")}</tr>\n</thead>\n<tbody>\n${rows.join("\n")}\n</tbody>\n</table></div>`);
      continue;
    }
    if (LIST.test(line) && indentOf(line) < 4) { const r = parseList(lines, i, ctx); out.push(r.html); i = r.next; continue; }
    const para = [];
    while (i < lines.length && !isBlank(lines[i]) && (para.length === 0 || !startsBlock(lines[i], lines[i + 1]))) { para.push(lines[i].replace(/^ {1,3}/, "")); i++; }
    out.push(`<p>${ctx.opts.breaks ? para.map((l) => renderInline(l, ctx.opts)).join("<br>\n") : renderInline(para.join("\n"), ctx.opts)}</p>`);
  }
  return out.join("\n");
}

/**
 * @param {string} markdown
 * @param {{ resolveLink?: (url:string)=>string|null, issueLink?: (n:number)=>string, diagram?: (src:string)=>string|null }} [opts]
 * @returns {{ html: string, title: string|null, headings: {level:number,text:string,id:string}[] }}
 */
export function renderMarkdown(markdown, opts = {}) {
  let lines = String(markdown ?? "").replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");
  if (lines[0]?.trim() === "---") { const end = lines.slice(1, 80).findIndex((l) => l.trim() === "---"); if (end !== -1) lines = lines.slice(end + 2); }
  const ctx = { opts, ids: new Set(opts.reservedIds ?? []), headings: [] };
  const html = renderBlocks(lines, ctx);
  const h1 = ctx.headings.find((h) => h.level === 1);
  return { html, title: h1 ? h1.text : null, headings: ctx.headings };
}
