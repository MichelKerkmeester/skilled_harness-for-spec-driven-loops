---
title: "CM-028 -- Peekaboo via CM: permissions check"
description: "This scenario validates the shipped Peekaboo manual through Code Mode for `CM-028`. It focuses on discovery of the peekaboo tools and one read-only permissions call that touches no screen."
version: 1.0.0.0
id: CM-028
category: third_party_via_cm
stage: routing
expected_workflow_mode: mcp-code-mode
expected_leaf_resources: []
---

# CM-028 -- Peekaboo via CM: permissions check

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `CM-028`.

---

## 1. OVERVIEW

This scenario validates the `peekaboo` manual that Skilled ships in `.utcp_config.json`. It confirms that `list_tools()` shows `peekaboo.peekaboo.*` names and that `peekaboo.peekaboo_permissions({})` reports the Screen Recording and Accessibility state. The permissions call is read-only: it switches no Desktop, moves no pointer and focuses no window.

### Why This Matters

Peekaboo is the macOS screen automation manual. It needs no API key, so a registration fault shows only when a call fails. The permissions call is the one Peekaboo call that proves the manual works without changing anything on the user's screens.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `CM-028` and confirm the expected signals without contradictory evidence.

- Objective: Verify `list_tools()` names the peekaboo tools and `peekaboo.peekaboo_permissions({})` returns the Screen Recording and Accessibility state.
- Real user request: `"Is Peekaboo set up and does it have the macOS permissions it needs?"`
- Prompt: `As a manual-testing orchestrator, list the Code Mode tools, confirm the peekaboo manual is present, then call its permissions check through Code Mode. Report which permissions are granted. Return a concise user-facing pass/fail verdict with the main reason.`
- Expected execution process: one `list_tools()` call and one `call_tool_chain` invocation on macOS. Call no other Peekaboo tool, because the rest can change the user's screens.
- Expected signals: `list_tools()` includes `peekaboo.peekaboo.permissions`; the chain returns a result naming Screen Recording and Accessibility with no `[ERROR] Code execution failed` line.
- Desired user-visible outcome: A short report naming each permission and whether it is granted, with a PASS verdict.
- Pass/fail: PASS if the tools are listed and the permissions result names both permissions. FAIL if no peekaboo tool is listed or the call errors. A permission reported as missing is still a PASS for this scenario, and the report names it.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `As a manual-testing orchestrator, list the Code Mode tools, confirm the peekaboo manual is present, then call its permissions check through Code Mode. Report which permissions are granted. Return a concise user-facing pass/fail verdict with the main reason.`

### Commands

1. `list_tools()` and filter the names that start with `peekaboo.`
2. `call_tool_chain({ code: "return peekaboo.peekaboo_permissions({});" })`
3. Read the Screen Recording and Accessibility state from the result

### Expected

- Step 1: `peekaboo.peekaboo.permissions` is in the list
- Step 2: the chain returns a result with no error log line
- Step 3: both permissions are named with their state

### Evidence

Capture the filtered tool names and the permissions result.

### Pass / Fail

- **Pass**: the peekaboo tools are listed AND the permissions result names both permissions.
- **Fail**: no `peekaboo.` tool is listed, or the call errors.

### Failure Triage

1. If no peekaboo tool is listed: check the `peekaboo` entry in `.utcp_config.json` and run `/doctor:mcp`, whose Peekaboo block reports PASS, WARN or SKIP. Restart Code Mode after a config change.
2. If the call errors on first use: `npx` may still be fetching `@steipete/peekaboo`. Retry once.
3. If a permission is missing: grant it in System Settings, then confirm with `npx -y --package=@steipete/peekaboo@4.9.10 peekaboo permissions --no-remote`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-code-mode/INSTALL-GUIDE.md` | Peekaboo section: the shipped entry and the two permissions |
| `.skilled/commands/doctor/scripts/mcp-doctor.sh` | The Peekaboo block of `/doctor:mcp` |

---

## 5. SOURCE METADATA

- Group: THIRD-PARTY VIA CM
- Playbook ID: CM-028
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `third-party-via-cm/peekaboo-permissions-check.md`
