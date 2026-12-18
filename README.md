# commuse-config-skill

An AI skill for generating [Commuse](https://github.com/kewlbear/commuse)
site configs (`.commuse.json`): extraction metadata that lets the Commuse
community reader app list a site's boards and posts without app code changes.

## Use with an AI agent

Point your agent at this repo (or install `SKILL.md` where your agent reads
skills) and ask:

> Add https://example-community.com/ to Commuse — generate a site config.

The agent fetches the site, summarizes its structure (including embedded
JS/JSON data that link-only analysis misses), chooses Mode A (v1 regex) or
Mode B (v2 extraction script), self-validates against the live site, and
returns a `사이트명.commuse.json` file. Open that file in Commuse: import
preview shows the real board list and sample posts before you apply.

## Contents

- [SKILL.md](SKILL.md) — the workflow, in agentskills format
- [contract.md](contract.md) — the config contract (revision 1 +
  `generatedBy`); hosted version:
  https://muse.ai/s/commuse-site-config-contract-xri6xq8xdxv3qxgxl/0TpcGoN7q26i3eypI6zcrvm7BYbzT7y3GJ-XxbpIPh8
- [examples/](examples/) — 뽐뿌 (v1 regex), 다모앙 (v2 script)
- [scripts/validate.mjs](scripts/validate.mjs) — live validation

## Validate a config yourself

```sh
node scripts/validate.mjs examples/다모앙.commuse.json
node scripts/validate.mjs my-site.commuse.json --board 자유게시판 --page 2
```

Fetches the menu and a board page, runs the config's extraction, and prints
board/post counts with samples. Exit 0 means boards and posts were found.

Note: many Korean communities block datacenter IPs (HTTP 403). If validation
reports a blocked fetch, re-run from a residential network, or use the
in-app import preview as the check. Board extraction may still succeed when
post pages are blocked, and the script says which part was blocked.

## Rules that matter

- File attachment first. Deep links (`commuse://import?…`) are v1-only;
  script configs are file-only — the app rejects script deep links.
- Stamp `generatedBy` with the generating AI's name/model.
- Never invent fields or endpoints; blank beats guessed.
- Nothing applies without the in-app preview and explicit confirmation.
