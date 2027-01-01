---
title: "ASD-031 -- Headless signed-in run"
description: "This scenario validates that a headless copy of the Aside profile opens a signed-in page with no window and that `stop` ends the copy."
version: 1.0.1.0
---

# ASD-031 -- Headless signed-in run

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `ASD-031`.

---

## 1. OVERVIEW

This scenario validates the headless route for Aside. It confirms that `headless-profile.sh start --browser aside` copies the Aside profile and runs it with no window, that `chrome_devtools_headless` reads a page the user is signed in to in Aside as signed in, and that `stop` ends the copy.

> **PRECONDITION**: A session with the code_mode MCP loaded and `chrome_devtools_headless` registered in `.utcp_config.json`, the Aside app installed with the operator signed in to the target site, and port 9333 free. Without a Code Mode session the correct outcome is SKIP with the blocker "no Code Mode session available".

### Why This Matters

Aside's agent, REPL and MCP all work in the visible Aside app, so each of them can change a screen the user is looking at. The headless copy is the one Aside route that keeps every screen still. If the copy arrives signed out or opens a window, signed-in work that must stay off screen has no Aside route.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `ASD-031` and confirm the expected signals without contradictory evidence.

- Objective: Verify `start --browser aside --json` reports `running` on `http://127.0.0.1:9333`, a signed-in page reads as signed in through `chrome_devtools_headless`, no window appears and `stop` leaves no pid file.
- Real user request: `"Look at my ClickUp task in Aside's logins, but don't open anything on my screen."`
- Prompt: `As a manual-testing orchestrator, start the headless Aside copy with headless-profile.sh, then read a page the operator is signed in to in Aside through chrome_devtools_headless in Code Mode. Verify the page shows a signed-in marker and that no window opened. Stop the copy afterwards. Return a concise user-facing pass/fail verdict with the main reason.` (RCAF format)
- Expected execution process: run `start --browser aside --json`, confirm `state` is `running`, call `new_page` and `evaluate_script` on `chrome_devtools_headless`, read a signed-in marker and run `stop --browser aside`.
- Expected signals: the start JSON carries `"state":"running"` and `"browserUrl":"http://127.0.0.1:9333"`. The chain returns the signed-in marker with no `[ERROR] Code execution failed` line. No window appears on any Desktop. `stop` exits 0.
- Desired user-visible outcome: A short report naming the signed-in marker, "no window opened" and "stopped", with a PASS verdict.
- Pass/fail: PASS if all four signals hold. FAIL if the start fails, the manual cannot connect, the page arrives signed out, a window appears or the copy survives `stop`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `As a manual-testing orchestrator, start the headless Aside copy with headless-profile.sh, then read a page the operator is signed in to in Aside through chrome_devtools_headless in Code Mode. Verify the page shows a signed-in marker and that no window opened. Stop the copy afterwards. Return a concise user-facing pass/fail verdict with the main reason.` (RCAF format)

### Commands

1. `bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh start --browser aside --json`
2. Code Mode script, dispatched via `call_tool_chain`:
   ```js
   chrome_devtools_headless.chrome_devtools_headless_new_page({ url: '<signed-in site>', background: true });
   return chrome_devtools_headless.chrome_devtools_headless_evaluate_script({
     function: "() => document.title + ' | ' + document.body.innerText.slice(0, 400)"
   });
   ```
3. Confirm the returned text carries a signed-in marker, such as the account name, and that no window appeared.
4. `bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh stop --browser aside`

### Expected

- Step 1: exit 0 with `"state":"running"` and `"browserUrl":"http://127.0.0.1:9333"`
- Step 2: page text with no `[ERROR] Code execution failed` line
- Step 3: the signed-in marker is present and no window opened
- Step 4: exit 0, and the pid file under the state folder is gone

### Evidence

Capture the start JSON, the Code Mode script, its returned text with personal data redacted, a note that no window appeared and the stop output.

### Pass / Fail

- **Pass**: the start reports running on port 9333 AND the page reads as signed in AND no window opened AND `stop` exits 0.
- **Fail**: the start exits non-zero, the chain cannot connect, the page shows a sign-in form, a window appears or the copy still runs after `stop`.

### Failure Triage

1. If the page arrives signed out: the copy predates the login. Sign in to the site in Aside, then run `headless-profile.sh refresh --browser aside`.
2. If the chain cannot connect: run `headless-profile.sh status --browser aside --json`. Exit 3 means nothing runs on the port, so start the copy first.
3. If the start reports the port is in use: another browser holds port 9333. Stop it, or start the copy with `--port` and point the manual's `--browserUrl` at the same port.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |
| `.skilled/skills/mcp-browser-use/mcp-chrome-devtools/manual-testing-playbook/mcp-parallel-instances/headless-instance.md` | BDG-023 drives the same headless route from the Chrome DevTools side |
| [Headless signed-in runs](../../references/feature-catalog/features--install-and-mcp.md#headless-signed-in-runs) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-aside-devtools/SKILL.md` | Headless Signed-In Runs section |
| `.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh` | Starts and stops the headless copy |
| `.skilled/skills/mcp-browser-use/shared/scripts/tests/headless-profile.test.sh` | Automated coverage of the script against a fake browser |

---

## 5. SOURCE METADATA

- Group: MCP TRANSPORT
- Playbook ID: ASD-031
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `mcp-transport/headless-signed-in-run.md`
