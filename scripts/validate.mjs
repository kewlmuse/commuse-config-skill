#!/usr/bin/env node
// Validate a Commuse site config against the live site.
// Usage: node scripts/validate.mjs <config.commuse.json> [--board <name-or-url>] [--page 2]
//
// Fetches menuURL, extracts boards (v2 script boards() or v1 boardLinkPattern),
// fetches the first board (or --board), extracts posts (v2 posts() or v1
// postLinkPattern + field patterns), prints counts and samples.
// Exit code 0 = boards and posts found; 1 = failure with reason.
import { readFileSync } from "node:fs";
import vm from "node:vm";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const boardArg = args.includes("--board") ? args[args.indexOf("--board") + 1] : null;
const page = args.includes("--page") ? Number(args[args.indexOf("--page") + 1]) : 1;
if (!file) { console.error("usage: validate.mjs <config.commuse.json> [--board <name>] [--page N]"); process.exit(2); }

const config = JSON.parse(readFileSync(file, "utf8"));
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";

async function fetchText(url) {
  let res;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9" }, redirect: "follow" });
      break;
    } catch (e) {
      if (attempt >= 2) return { text: "", finalURL: url, status: 0, error: e.cause?.code || e.message };
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const ct = res.headers.get("content-type") || "";
  // Some Korean sites declare euc-kr but serve windows-949; decode accordingly.
  const enc = /euc-kr|windows-949|ks_c_5601/i.test(ct) ? "euc-kr" : "utf-8";
  let text = new TextDecoder(enc).decode(buf);
  if (enc === "utf-8" && text.includes("\uFFFD")) {
    const alt = new TextDecoder("euc-kr").decode(buf);
    if ((alt.match(/\uFFFD/g) || []).length < (text.match(/\uFFFD/g) || []).length) text = alt;
  }
  return { text, finalURL: res.url, status: res.status };
}

const abs = (href, base) => { try { return new URL(href, base).href; } catch { return null; } };
const stripTags = (s) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

function anchors(html, base) {
  const out = [];
  const re = /<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html))) {
    const href = m[1] ?? m[2] ?? m[3] ?? "";
    const url = abs(href, base);
    if (url) out.push({ href, url, text: stripTags(m[4]), index: m.index, raw: m[0] });
  }
  return out;
}

// Host helper prelude (contract rev 3), same as the app injects.
// A script defining its own extractLiteral overrides it.
const HELPER_PRELUDE = String.raw`function extractLiteral(html, name) {
  if (typeof html !== "string" || !name) return null;
  var esc = String(name).replace(/[.*+?^\${}()|[\]\\]/g, "\\$&");
  var re = new RegExp("(?:^|[^A-Za-z0-9_$])\"?" + esc + "\"?\\s*[:=]\\s*", "g");
  var m;
  while ((m = re.exec(html)) !== null) {
    var i = m.index + m[0].length;
    var open = html[i];
    if (open !== "[" && open !== "{") continue;
    var close = open === "[" ? "]" : "}";
    var depth = 0, inStr = null, escaped = false, end = -1;
    for (var j = i; j < html.length; j++) {
      var ch = html[j];
      if (inStr) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === inStr) inStr = null;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === "\`") { inStr = ch; continue; }
      if (ch === open) depth++;
      else if (ch === close) { depth--; if (depth === 0) { end = j; break; } }
      else if (ch === "[" || ch === "{") depth++;
      else if (ch === "]" || ch === "}") depth--;
    }
    if (end === -1) continue;
    var lit = html.slice(i, end + 1);
    try { return JSON.parse(lit); } catch (e) {}
    // Tolerate JS-literal syntax: unquoted keys, single
    // quotes, trailing commas, undefined.
    try {
      var norm = lit
        .replace(/([{,]\s*)([A-Za-z_$][A-Za-z0-9_$]*)\s*:/g, '$1"$2":')
        .replace(/'((?:[^'\\]|\\.)*)'/g, function (_, body) {
          return '"' + body.replace(/"/g, '\\"') + '"';
        })
        .replace(/,\s*([}\]])/g, "$1")
        .replace(/:\s*undefined\b/g, ":null");
      return JSON.parse(norm);
    } catch (e) {}
  }
  return null;
}`;

function runScript(script) {
  const ctx = vm.createContext(Object.create(null));
  vm.runInContext(HELPER_PRELUDE + "\n" + script, ctx, { timeout: 500 });
  return ctx;
}

let failures = [];
const menuURL = config.menuURL || config.baseURL;
console.log(`config: ${config.name} (v${config.version ?? 1})${config.generatedBy ? ` generatedBy=${config.generatedBy}` : ""}`);
console.log(`menu:   ${menuURL}`);
const menu = await fetchText(menuURL);
console.log(`fetch:  HTTP ${menu.status}, ${menu.text.length} chars, final ${menu.finalURL}`);

let boards = [];
let scriptCtx = null;
if (config.version === 2 && config.script) {
  try {
    scriptCtx = runScript(config.script);
    if (typeof scriptCtx.boards !== "function") failures.push("script has no boards()");
    else boards = scriptCtx.boards(menu.text, menu.finalURL) || [];
  } catch (e) { failures.push(`boards() threw: ${e.message}`); }
} else {
  const re = new RegExp(config.boardLinkPattern);
  const seen = new Set();
  for (const a of anchors(menu.text, menu.finalURL)) {
    if (re.test(a.href) || re.test(a.url)) {
      if (!seen.has(a.url) && a.text) { seen.add(a.url); boards.push({ name: a.text, url: a.url }); }
    }
  }
}
boards = boards.filter((b) => b && b.name && abs(b.url, menu.finalURL)).map((b) => ({ ...b, url: abs(b.url, menu.finalURL) }));
const groups = [...new Set(boards.map((b) => b.group).filter(Boolean))];
console.log(`boards: ${boards.length}${groups.length ? ` in ${groups.length} groups (${groups.join(", ")})` : ""}`);
for (const b of boards.slice(0, 5)) console.log(`  - ${b.group ? b.group + " > " : ""}${b.name}  ${b.url}`);
if (menu.status === 403 || menu.status === 0) failures.push(`menu fetch blocked (HTTP ${menu.status}${menu.error ? " " + menu.error : ""}) — many Korean communities block datacenter IPs; re-run from a residential network or rely on the in-app preview`);
if (!boards.length && menu.status === 200) failures.push("0 boards extracted — check menuURL / boardLinkPattern / boards() against the fetched HTML (embedded JS/JSON data? then v2)");

if (boards.length) {
  const board = boardArg
    ? boards.find((b) => b.name === boardArg || b.url === boardArg) || boards[0]
    : boards[0];
  let boardURL = board.url;
  if (scriptCtx && typeof scriptCtx.fetchURL === "function") {
    try { boardURL = scriptCtx.fetchURL(board.url, page, board) || board.url; }
    catch (e) { failures.push(`fetchURL() threw: ${e.message}`); }
  } else if (page > 1 && config.paginationParam) {
    const u = new URL(board.url); u.searchParams.set(config.paginationParam, String(page)); boardURL = u.href;
  }
  console.log(`board:  ${board.name} page ${page} -> ${boardURL}`);
  const pageRes = await fetchText(boardURL);
  console.log(`fetch:  HTTP ${pageRes.status}, ${pageRes.text.length} chars`);

  let posts = [];
  if (scriptCtx) {
    try {
      if (typeof scriptCtx.posts !== "function") failures.push("script has no posts()");
      else posts = scriptCtx.posts(pageRes.text, pageRes.finalURL, page, board) || [];
    } catch (e) { failures.push(`posts() threw: ${e.message}`); }
  } else {
    const re = new RegExp(config.postLinkPattern);
    const seen = new Set();
    const field = (pat, row) => { if (!pat) return ""; const m = row.match(new RegExp(pat)); return m ? stripTags(m[1]) : ""; };
    for (const a of anchors(pageRes.text, pageRes.finalURL)) {
      if ((re.test(a.href) || re.test(a.url)) && !seen.has(a.url) && a.text) {
        seen.add(a.url);
        const row = pageRes.text.slice(Math.max(0, a.index - 500), a.index + a.raw.length + 500);
        posts.push({
          title: a.text, url: a.url,
          author: field(config.authorPattern, row), date: field(config.datePattern, row),
          views: field(config.viewsPattern, row), likes: field(config.likesPattern, row),
          comments: field(config.commentCountPattern, row),
        });
      }
    }
  }
  posts = posts.filter((p) => p && p.title && abs(p.url, pageRes.finalURL));
  console.log(`posts:  ${posts.length}`);
  for (const p of posts.slice(0, 5)) {
    console.log(`  - ${p.title}${p.author ? ` · ${p.author}` : ""}${p.date ? ` · ${p.date}` : ""}${p.views ? ` · 조회 ${p.views}` : ""}${p.comments ? ` · 댓글 ${p.comments}` : ""}`);
    console.log(`    ${abs(p.url, pageRes.finalURL)}`);
  }
  if (pageRes.status === 403 || pageRes.status === 0) failures.push(`board fetch blocked (HTTP ${pageRes.status}${pageRes.error ? " " + pageRes.error : ""}) — likely bot protection against this network; boards extraction above is still meaningful, verify posts from a residential network or in-app preview`);
  else if (!posts.length) failures.push("0 posts extracted — check postLinkPattern / posts() and whether the board page needs a different URL (fetchURL) or encoding");
  const blank = ["author", "date", "views", "comments"].filter((k) => posts.length && posts.every((p) => !p[k]));
  if (blank.length) console.log(`note:   fields blank on every post: ${blank.join(", ")} (fine if the page doesn't show them; otherwise fix patterns)`);
}

if (failures.length) {
  console.error("\nFAIL:");
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log("\nOK: boards and posts extracted from the live site.");
