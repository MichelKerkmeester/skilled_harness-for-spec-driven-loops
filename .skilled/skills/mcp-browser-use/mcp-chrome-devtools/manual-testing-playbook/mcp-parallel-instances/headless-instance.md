---
title: "BDG-023 -- Headless signed-in instance"
description: "This scenario validates that chrome_devtools_headless drives the headless signed-in browser started by headless-profile.sh for `BDG-023`. It focuses on a signed-in page loading with no window and on a clean stop."
version: 1.0.1.0
---

# BDG-023 -- Headless signed-in instance

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `BDG-023`.

---

## 1. OVERVIEW

This scenario validates the headless signed-in route for `BDG-023`. It focuses on confirming that `headless-profile.sh` starts a browser with no window, that `chrome_devtools_headless` connects to it through Code Mode, that a page the user is signed in to loads as signed in, and that `stop` ends the browser.

### Why This Matters

Agent browsing must never change a screen the user is looking at. The isolated manuals start logged out, and the live manual works in the user's own visible Chrome. The headless instance is the one MCP route that is both signed in and off every screen. If it fails to connect or arrives signed out, signed-in agent work falls back to a route that moves the user's windows.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BDG-023` and confirm the expected signals without contradictory evidence.

- Objective: Verify `headless-profile.sh start` reports `running` with `browserUrl` `http://127.0.0.1:9333`, `chrome_devtools_headless` navigates to a site the user is signed in to and reads a signed-in marker, no browser window appears, and `stop` leaves no pid file.
- Real user request: `"Check my signed-in dashboard in a browser you run in the background, without opening anything on my screen."`
- Prompt: `As a manual-testing orchestrator, start the headless signed-in browser with headless-profile.sh, then navigate chrome_devtools_headless to a site the operator is signed in to through Code Mode. Verify the page shows a signed-in marker and that no browser window opened. Stop the browser afterwards. Return a concise user-facing pass/fail verdict with the main reason.` (RCAF format)
- Expected execution process: run `start --browser aside --json` (or `--browser chrome` for a signed-in agent profile); confirm `state` is `running`; call `new_page` and `evaluate_script` on `chrome_devtools_headless` with plain synchronous calls; read a signed-in marker such as the account name; run `stop`.
- Expected signals: the start JSON carries `"state":"running"` and `"browserUrl":"http://127.0.0.1:9333"`; the chain returns the signed-in marker with no `[ERROR] Code execution failed` log line; no new window appears on any Desktop; `stop` exits 0 and the pid file is gone.
- Desired user-visible outcome: A short report naming the signed-in marker read from the page, "no window opened", and "stopped" with a PASS verdict.
- Pass/fail: PASS if all four signals hold; FAIL if the start fails, the manual cannot connect, the page arrives signed out, a window appears or the browser survives `stop`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `As a manual-testing orchestrator, start the headless signed-in browser with headless-profile.sh, then navigate chrome_devtools_headless to a site the operator is signed in to through Code Mode. Verify the page shows a signed-in marker and that no browser window opened. Stop the browser afterwards. Return a concise user-facing pass/fail verdict with the main reason.` (RCAF format)

### Commands

1. Precondition: `chrome_devtools_headless` is registered in `.utcp_config.json`, and the operator is signed in to the target site in Aside (or has signed the Chrome agent profile in with `login --browser chrome --url <site>`).
2. `bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh start --browser aside --json`
3. Code Mode script, dispatched via `call_tool_chain`:
   ```js
   chrome_devtools_headless.chrome_devtools_headless_new_page({ url: '<signed-in site>', background: true });
   const marker = chrome_devtools_headless.chrome_devtools_headless_evaluate_script({
     function: "() => document.title + ' | ' + document.body.innerText.slice(0, 400)"
   });
   return marker;
   ```
4. Confirm the returned text carries the signed-in marker, such as the account name or a sign-out link, and that no browser window appeared.
5. `bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh stop --browser aside` and confirm the pid file under the state folder is gone.

### Expected

- Step 2: exit 0 with `"state":"running"` and `"browserUrl":"http://127.0.0.1:9333"`
- Step 3: the chain returns page text with no `[ERROR] Code execution failed` log line
- Step 4: the signed-in marker is present and no window opened
- Step 5: exit 0 with `stopped: stopped; the profile folder is kept`

### Evidence

Capture the start JSON, the Code Mode script and its returned text with personal data redacted, a note that no window appeared, and the stop output.

### Pass / Fail

- **Pass**: the start reports running on port 9333 AND the page reads as signed in AND no window opened AND `stop` exits 0.
- **Fail**: the start exits non-zero; the chain cannot connect to port 9333; the page shows a sign-in form; a window appears; or the browser is still running after `stop`.

### Failure Triage

1. If the chain cannot connect: run `headless-profile.sh status --json`. Exit 3 means nothing runs on port 9333, so start the browser first. Cross-reference BDG-014 for the single-instance baseline.
2. If the page arrives signed out on the Aside profile: the copy predates the login. Sign in to the site in Aside, then run `headless-profile.sh refresh --browser aside`.
3. If the page arrives signed out on the Chrome profile: branded Chrome never accepts a copied profile, so run `headless-profile.sh login --browser chrome --url <site>` once and sign in in the window it opens.
4. If the start reports the port is in use: another browser holds port 9333. Stop it, or start this one with `--port` and point the manual's `--browserUrl` at the same port.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |
| `.skilled/skills/mcp-code-mode/manual-testing-playbook/manual-testing-playbook.md` | CM playbook for the Code Mode invocation contract |
| [Headless instance](../../references/feature-catalog/features--mcp-parallel-instances.md#headless-instance) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-chrome-devtools/SKILL.md` | §3 Headless Instance (Signed In, No Window) |
| `.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh` | Starts and stops the headless signed-in browser |
| `.skilled/skills/mcp-browser-use/shared/scripts/tests/headless-profile.test.sh` | Automated coverage of the script against a fake browser |

---

## 5. SOURCE METADATA

- Group: MCP PARALLEL INSTANCES
- Playbook ID: BDG-023
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `mcp-parallel-instances/headless-instance.md`
