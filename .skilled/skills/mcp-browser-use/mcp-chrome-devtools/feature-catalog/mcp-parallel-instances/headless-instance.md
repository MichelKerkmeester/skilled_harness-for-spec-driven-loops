---
title: "Headless Instance (Signed In, No Window)"
description: "chrome_devtools_headless drives the headless signed-in browser that the hub script starts on port 9333, so signed-in work runs without touching any screen."
trigger_phrases:
  - "chrome_devtools_headless"
  - "chrome devtools headless"
  - "headless signed-in chrome"
version: 1.0.0.0
---

# Headless Instance (Signed In, No Window)

---

## 1. OVERVIEW

`chrome_devtools_headless` runs `chrome-devtools-mcp --browserUrl http://127.0.0.1:9333`. It connects to a browser that is already running instead of launching one: the headless signed-in browser that the hub script `mcp-browser-use/shared/scripts/headless-profile.sh` starts. Signed-in work then runs with no window, so it never changes a screen the user is looking at. The isolated manuals stay the default for work that needs no login.

---

## 2. HOW IT WORKS

The script starts the browser with `--headless=new` and a loopback debug port, and prints the `browserUrl` this manual connects to. Two profile models exist. `start --browser aside` runs a copy of the user's Aside profile, so every Aside login works at once, and `refresh` takes a new copy after the user signs in to another site. `start --browser chrome` runs a dedicated Chrome agent profile, because branded Chrome gives a copied data folder a different cookie key. The user signs that profile in once with `login --browser chrome --url <site>`, the one step that opens a window.

Start the browser before the first call, because the manual fails to connect while nothing listens on port 9333. Both profiles default to that port, so one runs at a time, and the script refuses a second start on a busy port. `stop` ends the browser and keeps the profile folder, and `wipe` deletes it. `bdg --chrome-ws-url <page websocket from /json/list>` attaches the CLI to the same browser.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §3 "Headless Instance (Signed In, No Window)" | MCP | Start order, profile models and the one-at-a-time rule |
| `assets/utcp-chrome-devtools-manuals.md` | Config | Registered `chrome_devtools_headless` entry |
| `../shared/scripts/headless-profile.sh` | Script | Starts, checks, stops and wipes the headless signed-in browser |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../shared/scripts/tests/headless-profile.test.sh` | Automated test | Exercises the script against a fake browser |
| `manual-testing-playbook/mcp-parallel-instances/headless-instance.md` | Manual playbook | Headless signed-in run through Code Mode (BDG-023) |

---

## 4. SOURCE METADATA

- Group: MCP Parallel Instances
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `mcp-parallel-instances/headless-instance.md`
Related references:
- [live-instance.md](../../feature-catalog/mcp-parallel-instances/live-instance.md): Live Instance (Your Own Chrome)
- [session-cleanup.md](../../feature-catalog/mcp-parallel-instances/session-cleanup.md): Session Cleanup (MCP)
