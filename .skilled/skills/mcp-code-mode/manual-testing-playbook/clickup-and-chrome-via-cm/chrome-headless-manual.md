---
title: "CM-029 -- Chrome DevTools headless manual via CM"
description: "This scenario validates the chrome_devtools_headless manual through Code Mode for `CM-029`. It focuses on discovery of the manual and one read against the headless signed-in browser on port 9333."
version: 1.0.0.0
id: CM-029
category: clickup_and_chrome_via_cm
stage: routing
expected_workflow_mode: mcp-code-mode
expected_leaf_resources: []
---

# CM-029 -- Chrome DevTools headless manual via CM

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `CM-029`.

---

## 1. OVERVIEW

This scenario validates the `chrome_devtools_headless` manual. The manual runs `chrome-devtools-mcp --browserUrl http://127.0.0.1:9333`, so it connects to the headless browser that `headless-profile.sh` starts and never launches a browser of its own. The scenario confirms discovery, then lists the pages of a running headless browser.

### Why This Matters

The headless manual is the Code Mode route to a signed-in browser that shows no window. Unlike `chrome_devtools_1`, it fails when nothing listens on port 9333. That failure has to read as "start the headless browser first", not as a broken manual.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `CM-029` and confirm the expected signals without contradictory evidence.

- Objective: Verify `list_tools()` names the `chrome_devtools_headless` tools and `list_pages()` returns the page list of the headless browser.
- Real user request: `"Check the background browser manual is wired up."`
- Prompt: `As a manual-testing orchestrator, start the headless browser with headless-profile.sh, confirm chrome_devtools_headless is listed in Code Mode, list its pages through call_tool_chain, then stop the browser. Return a concise user-facing pass/fail verdict with the main reason.`
- Expected execution process: one `start`, one `list_tools()`, one `call_tool_chain` and one `stop`.
- Expected signals: the start JSON carries `"state":"running"`; `list_tools()` includes `chrome_devtools_headless.chrome_devtools_headless.list_pages`; the chain returns a page list with no `[ERROR] Code execution failed` line; `stop` exits 0.
- Desired user-visible outcome: A short report naming the page count and "stopped", with a PASS verdict.
- Pass/fail: PASS if all four signals hold. FAIL if the manual is not listed, the chain cannot connect while the browser runs, or the browser survives `stop`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `As a manual-testing orchestrator, start the headless browser with headless-profile.sh, confirm chrome_devtools_headless is listed in Code Mode, list its pages through call_tool_chain, then stop the browser. Return a concise user-facing pass/fail verdict with the main reason.`

### Commands

1. `bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh start --browser aside --json`, or `--browser chrome` when the Chrome agent profile is set up
2. `list_tools()` and filter the names that start with `chrome_devtools_headless.`
3. `call_tool_chain({ code: "return chrome_devtools_headless.chrome_devtools_headless_list_pages({});" })`
4. `bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh stop --browser aside`

### Expected

- Step 1: exit 0 with `"state":"running"` and `"browserUrl":"http://127.0.0.1:9333"`
- Step 2: `chrome_devtools_headless.chrome_devtools_headless.list_pages` is in the list
- Step 3: a page list with at least one page and no error log line
- Step 4: exit 0

### Evidence

Capture the start JSON, the filtered tool names, the page list with URLs redacted and the stop output.

### Pass / Fail

- **Pass**: all four steps match.
- **Fail**: the manual is not listed, the chain errors while the browser runs, or `stop` fails.

### Failure Triage

1. If the manual is not listed: check the `chrome_devtools_headless` entry in `.utcp_config.json` and restart Code Mode.
2. If the chain cannot connect: run `headless-profile.sh status --json`. Exit 3 means nothing runs on port 9333.
3. If the browser started on another port: the manual's `--browserUrl` must name the same port.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |
| `.skilled/skills/mcp-browser-use/mcp-chrome-devtools/manual-testing-playbook/mcp-parallel-instances/headless-instance.md` | BDG-023 reads a signed-in page through the same manual |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh` | Starts and stops the headless browser |
| `.skilled/skills/mcp-browser-use/mcp-chrome-devtools/assets/utcp-chrome-devtools-manuals.md` | The four Chrome DevTools manuals, the headless one among them |

---

## 5. SOURCE METADATA

- Group: CLICKUP AND CHROME VIA CM
- Playbook ID: CM-029
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `clickup-and-chrome-via-cm/chrome-headless-manual.md`
