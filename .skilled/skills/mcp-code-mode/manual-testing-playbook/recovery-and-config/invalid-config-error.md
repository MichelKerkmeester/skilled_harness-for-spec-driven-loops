---
title: "CM-021 -- Invalid config error (DESTRUCTIVE)"
description: "This scenario validates the invalid-config error path for `CM-021`. It focuses on confirming Code Mode warns and starts without tools when `.utcp_config.json` has malformed JSON, then restores cleanly."
version: 1.0.0.7
id: CM-021
category: recovery_and_config
stage: routing
expected_workflow_mode: mcp-code-mode
expected_leaf_resources:
  - workflow_mode: mcp-code-mode
    leaf_resource_id: references/configuration.md
---

# CM-021 -- Invalid config error (DESTRUCTIVE)

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `CM-021`.

---

## 1. OVERVIEW

This scenario validates the invalid-config error path for `CM-021`. It focuses on confirming that when `.utcp_config.json` contains malformed JSON, Code Mode logs a JSON parse warning that names the config file, still connects and offers no tools, and that restoring the original file recovers normal operation.

**WARNING — Destructive scenario**: corrupts `.utcp_config.json`. Always back up before, restore after; never run during active development.

### Why This Matters

Operators inevitably break `.utcp_config.json` during edits (missing comma, trailing comma, unbalanced brace). The session still connects, so the only sign in the chat is an empty tool list. The warning in the server log names the file and the parse error, which turns a 30-minute debug into a 30-second fix.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `CM-021` and confirm the expected signals without contradictory evidence.

- Objective: Verify that corrupted `.utcp_config.json` makes Code Mode start without tools and log a JSON parse warning naming the file, and that restoring fixes it.
- Real user request: `"My Code Mode broke after I edited .utcp_config.json — what's wrong?"` (debugging session)
- RCAF Prompt: `As a manual-testing orchestrator, back up .utcp_config.json, corrupt it (delete a closing brace), restart Code Mode, list the tools and read the server log, then restore and list again. Verify the corrupted run lists no tools and logs a warning with the config file and the JSON parse failure. Return a concise user-facing pass/fail verdict with the main reason.`
- Expected execution process: backup → corrupt → restart Code Mode → list tools and read the server log → restore → restart → verify recovery.
- Expected signals: the corrupted-state restart connects and logs a JSON parse warning referencing `.utcp_config.json`, `list_tools()` then returns an empty list, and the restored-state restart returns the configured tools.
- Desired user-visible outcome: A short report quoting the parse warning and confirming recovery with a PASS verdict.
- Pass/fail: PASS if all three signals hold AND restore is complete. FAIL if the server does not connect, the log holds no parse warning (Code Mode silently ignored bad JSON), or restore fails.

---

## 3. TEST EXECUTION

### Prompt

- RCAF Prompt: `As a manual-testing orchestrator, back up .utcp_config.json, corrupt it (delete a closing brace), restart Code Mode, list the tools and read the server log, then restore and list again. Verify the corrupted run lists no tools and logs a warning with the config file and the JSON parse failure. Return a concise user-facing pass/fail verdict with the main reason.`

### Commands

1. `bash: cp .utcp_config.json .utcp_config.json.bak` — back up
2. `bash: head -c -2 .utcp_config.json.bak > .utcp_config.json` — drop trailing closing brace (corrupt)
3. Restart Code Mode runtime, call `list_tools()` and capture the server log
4. `bash: mv .utcp_config.json.bak .utcp_config.json` — restore
5. Restart Code Mode runtime
6. `list_tools()` — confirm recovery

### Expected

- Step 3: Code Mode connects, the server log (stderr) contains `Could not read or parse .utcp_config.json. Error:` followed by the parse error, and `list_tools()` returns `{ "tools": [] }`
- Step 6: returns non-empty array (per CM-001)

### Evidence

Capture the corrupted-state log warning and `list_tools()` answer verbatim. Capture the post-restore `list_tools()` count.

### Pass / Fail

- **Pass**: Corrupted state logs a named JSON parse failure and lists no tools, and restore returns Code Mode to working state.
- **Fail**: The server does not connect, the log holds no parse warning (silent ignore), or restore fails (`.bak` was lost — investigate `git status`).

### Failure Triage

1. If the log holds no warning: check that the corruption actually broke JSON syntax (`bash: cat .utcp_config.json | jq '.'` should fail).
2. If the runtime hides the server log: run `jq '.' .utcp_config.json`, which names the same parse error.
3. If restore fails: check `git diff .utcp_config.json`; if backup is gone, hand-restore from `git show HEAD:.utcp_config.json > .utcp_config.json`.

### Optional Supplemental Checks

- After restore, run CM-001 to confirm full recovery before continuing other scenarios.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-code-mode/SKILL.md` | Config validation guidance |
| `.utcp_config.json` (project root) | Subject of corruption |

---

## 5. SOURCE METADATA

- Group: RECOVERY AND CONFIG
- Playbook ID: CM-021
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `recovery-and-config/invalid-config-error.md`
