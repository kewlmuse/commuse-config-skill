---
name: commuse-config
description: Generate a Commuse site config (.commuse.json) for a community website so the Commuse app can list its boards and posts. Use when asked to add a site/community to Commuse, create or fix a Commuse site config, or analyze a site's structure for Commuse. Produces a validated config file, never a deep link for script configs.
---

# Commuse site config generation

Commuse is a community reader app (iOS/macOS). Each community can carry an
extraction config (`SiteConfig`) so the app can list boards and posts without
app code changes. Your job: analyze a site and return a config file that
passes the app's import preview (real board list + tappable sample posts).

Full contract (revision 3):
https://muse.ai/s/commuse-site-config-contract-xri6xq8xdxv3qxgxl/0TpcGoN7q26i3eypI6zcrvm7BYbzT7y3GJ-XxbpIPh8
The same contract is in [contract.md](contract.md) in this repo. If you can
browse, follow the hosted version; the app supports up to revision 3.

## Workflow

1. **Fetch** the site's homepage and one sample board page. Note the final
   URLs after redirects (mobile host? https?) and the encoding actually
   served (some Korean sites declare euc-kr but serve windows-949).
2. **Summarize the structure** before writing anything:
   - link path patterns with counts and samples,
   - heading tags and frequent class names,
   - **embedded data**: large JS/JSON literals (`menus:[...]`, `postsData`,
     `__NEXT_DATA__`, …) — name, size, how many name/title keys and URL
     candidates, and 2–3 sanitized sample objects (structure only; replace
     post titles/authors/IDs with placeholders).
   - ⚠️ If embedded candidates exceed link-visible boards, links alone will
     miss boards — that is a v2 signal.
   - **pagination evidence**: page links actually observed on the sample
     board (`?page={n}`, `/board/{n}`, …) with counts/examples, and any
     embedded `pagination` object. Without this, generators see a
     `pagination` field but no URL rule, refuse to invent one, and ship a
     page-1-only config (`fetchURL` returning null past page 1).
   - **API URL shapes**: quoted `/api/...` URLs scanned from raw HTML
     (not just anchors), numeric segments generalized to `{n}`, query
     keys only. If an API shape carries a page param and no page-link
     pattern was observed, prefer it for `fetchURL` page>1 over the
     `?page=N` fallback, and make `posts()` handle the JSON response.
   - **distinct slug-like values** for board/category/slug/type/kind/
     group fields across the whole posts/notices arrays (counts, caps;
     author/token-like keys excluded) — e.g. `source_board = free×12`.
     Aggregate-board post URLs may use such a field when its values are
     board slugs; still prefer a per-post URL field when present.
   - **full field-name list** for embedded post data (e.g. every key of a
     `postsData` post object), not just the sanitized samples — samples are
     capped, so a comment-count field can be cut off and look absent. Note
     comment/reply candidates explicitly, or state there is none.
   - In v2 scripts, extract embedded literals with the host helper
     `extractLiteral(html, "menus")` (contract rev 3) — never slice nested
     literals with a non-greedy regex, and don't swallow exceptions into `[]`.
3. **Choose the mode**:
   - **Mode A (v1 regex)** — static server-rendered HTML, boards and posts
     are anchors, pagination is `?page=N`. Prefer v1 when it can express
     the site.
   - **Mode B (v2 script)** — SPA, embedded JS/JSON board/post data, nested
     board groups, path pagination (`/board/2`), or API pagination.
4. **Write the config** per [contract.md](contract.md). Stamp
   `generatedBy` with your name/model (e.g. `"ChatGPT (GPT-5)"`).
   Never invent fields, endpoints, or values you did not observe; leave
   missing fields empty/null. Aggregate boards with no author in the page
   keep a blank author — never fill from adjacent text. A pagination rule
   taken from observed page links is evidence, not invention: implement
   `fetchURL`/`paginationParam` from it instead of returning null past
   page 1. On aggregate boards (새글/모아보기/공감글…), building post URLs
   as `board URL + "/" + id` can 404 — use a per-post URL/board-path field
   from the sample when one exists.
5. **Self-validate before returning**:
   `node scripts/validate.mjs <사이트명>.commuse.json`
   It fetches the live site and runs boards/posts extraction. Iterate until
   boards > 0 and posts > 0 with plausible samples. If the site blocks your
   network (HTTP 403 from datacenter IPs is common on Korean communities),
   say so and rely on the user's in-app preview — do not guess around it.
6. **Return format**:
   - Preferred: a file attachment named `사이트명.commuse.json`.
   - v1 only, if files are impossible: one plain line
     `commuse://import?config=<base64url JSON, padding stripped>`.
   - **v2 script configs must never use the deep link** — the app rejects
     them. File, or raw JSON to paste, only.
7. **On feedback**: the user may paste back a failure report from the app
   (counts, your script, structure summary). Fix the config against that
   evidence and return a corrected file; do not ask for information already
   in the report.

## Examples

- [examples/뽐뿌.commuse.json](examples/뽐뿌.commuse.json) — v1 regex config
  for a classic server-rendered board site.
- [examples/다모앙.commuse.json](examples/다모앙.commuse.json) — v2 script
  config: boards from an embedded `menus:[...]` literal, posts from
  embedded `postsData` + a JSON board API for pages 2+.
