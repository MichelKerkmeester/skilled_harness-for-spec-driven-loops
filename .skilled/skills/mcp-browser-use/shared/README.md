---
title: "mcp-browser-use shared tier"
description: "Reserved folder for workflow-layer helpers that more than one mcp-browser-use mode packet needs; not a packet and never in mode-registry.json."
trigger_phrases:
  - "mcp-browser-use shared tier"
  - "browser hub shared helpers"
version: 1.0.2.0
---

# mcp-browser-use shared tier

## 1. OVERVIEW

This folder holds helpers that more than one mode packet can use. It is not discoverable as a skill, so it carries no `graph-metadata.json` and no `description.json`.

Add a helper here only when two or more mode packets need the same workflow-layer material. Never place per-mode logic in this folder.

---

## 2. HELPERS

| Helper | Used by | What it does |
|--------|---------|--------------|
| `scripts/headless-profile.sh` | Aside and Chrome DevTools | Starts a signed-in browser with no window on a loopback debug port. Aside runs from a copy of the real profile, and Chrome runs from a dedicated agent profile the user signs in to once. Commands: `start`, `status`, `stop`, `refresh`, `login` and `wipe`. Run it with `--help` for the options. |
| `scripts/tests/headless-profile.test.sh` | Maintainers | Tests `headless-profile.sh` against a fake browser, so neither Aside nor Chrome needs to be installed. It covers the usage errors, the JSON output, both profile models, a stale pid file and the startup failures. Run it with `bash .skilled/skills/mcp-browser-use/shared/scripts/tests/headless-profile.test.sh`. |

The script keeps its profile folders under `${XDG_STATE_HOME:-~/.local/state}/skilled/headless-browser`, or under `SKILLED_HEADLESS_STATE` when that is set. Those folders hold live session cookies, so the root is `0700` and never sits inside a repository.
