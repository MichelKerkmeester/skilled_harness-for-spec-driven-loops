---
title: "CO-007 -- External dispatch from OpenCode into OpenCode (use case 1)"
description: "An OpenCode-originated dispatch routes to use case 1 and the session calls Code Graph search."
id: "CO-007"
version: 1.0.0.0
---

# CO-007 -- External dispatch from OpenCode into OpenCode (use case 1)

**Version note.** These commands target OpenCode 2 (pinned at 2.6.7). Check that `opencode models --standalone` lists the `<provider>/` prefix of the model you pass to `-m` first.

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `CO-007`.

---

## 1. OVERVIEW

This scenario validates External dispatch from OpenCode into OpenCode (use case 1) for `CO-007`. It focuses on confirming that an OpenCode-originated cli-opencode dispatch routes to use case 1 (general full-runtime) when the prompt does not name a spec-kit subsystem, and that the dispatched OpenCode session loads the project plugin runtime to call Code Graph structural query + Grep.

### Why This Matters

Use case 1 is the canonical cross-AI dispatch path. This scenario proves the path works when the calling runtime is OpenCode itself (from a fresh shell, not from inside an active OpenCode session). If the routing decision between use case 1 and use case 3 breaks, OpenCode-led orchestration regresses. The distinction matters: use case 1 is the general full-runtime path, while use case 3 targets a named spec-kit subsystem. This test proves the router picks use case 1 when no spec-kit subsystem is named.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `CO-007` and confirm the expected signals without contradictory evidence.

- Objective: Verify a OpenCode-originated cli-opencode dispatch routes to use case 1 (general full-runtime) when the prompt does not name a spec-kit subsystem and the dispatched OpenCode session loads the project plugin runtime to call Code Graph structural query + Grep.
- Real user request: `From a fresh shell, dispatch into a new OpenCode session via cli-opencode. Have the session confirm Code Graph structural query + Grep MCP is loaded and reachable, then run a single small semantic search to validate.`
- Prompt: `You are OpenCode dispatching from a fresh shell into a new OpenCode session via cli-opencode use case 1. Goal: have OpenCode confirm Code Graph structural query + Grep MCP is loaded and reachable, then run a single small semantic search to validate. Context: this is use case 1 (general full-runtime), not use case 3 (spec-kit handback).`
- Expected execution process: The operator confirms the originating runtime is a fresh shell (no OPENCODE_* env vars other than OPENCODE_API_KEY), dispatches via the cli-opencode default invocation shape with a prompt that does not name a spec-kit subsystem, captures the JSON event stream and verifies a tool call event for Code Graph search appears.
- Expected signals: Dispatch exits 0. Tool.call event for Code Graph search MCP appears. Session.completed references the search snippets.
- Desired user-visible outcome: Verdict confirming the dispatch routed to use case 1 and the Code Graph search returned snippets.
- Pass/fail: PASS if exit 0 AND a tool call event for Code Graph search appears AND the session references the search snippets. FAIL if dispatch fails, the router picks use case 3 instead, or no Code Graph search tool call appears.

---

## 3. TEST EXECUTION

### Recommended Orchestration Process

1. Restate the user request in plain user language.
2. Confirm the originating runtime is a fresh shell (no `OPENCODE_*` env var other than `OPENCODE_API_KEY`).
3. Dispatch via the cli-opencode default invocation shape with the use case 1 prompt.
4. Parse the JSON event stream and look for a Code Graph search tool call event.
5. Inspect the final text event for references to the search snippets.
6. Return a verdict confirming use case 1 routing and Code Graph search results.

| Feature ID | Feature Name | Scenario Name / Objective | Exact Prompt | Exact Command Sequence | Expected Signals | Evidence | Pass/Fail Criteria | Failure Triage |
|---|---|---|---|---|---|---|---|---|
| CO-007 | External dispatch from OpenCode into OpenCode (use case 1) | Confirm use case 1 routing from a fresh shell with Code Graph search validation | `You are OpenCode dispatching from a fresh shell into a new OpenCode session via cli-opencode use case 1. Goal: have OpenCode confirm Code Graph structural query + Grep MCP is loaded and reachable, then run a single small semantic search to validate. Context: this is use case 1 (general full-runtime), not use case 3 (spec-kit handback).` | 1. `bash: env \| grep -v '^OPENCODE_API_KEY=' \| grep -q '^OPENCODE_' && echo "ABORT: in-OpenCode" \|\| echo "OK: fresh shell"` -> 2. `bash: opencode run --standalone -m opencode-go/deepseek-v4.1-flash#max --format json "Confirm Code Graph structural query + Grep MCP is loaded and reachable, then run a single small semantic search to validate. This is use case 1 (general full-runtime), not use case 3 (spec-kit handback)." > /tmp/co-007-events.jsonl 2>&1 </dev/null; echo "Exit: $?"` -> 3. `bash: jq -r 'select(.type == "tool_use") \| .part.tool' /tmp/co-007-events.jsonl \| sort -u` -> 4. `bash: jq -r 'select(.type == "text") \| .part.text' /tmp/co-007-events.jsonl` | Step 1: prints `OK: fresh shell`. Step 2: events captured, exit 0. Step 3: tool_use events include a Code Graph search tool. Step 4: text output references search snippets | `/tmp/co-007-events.jsonl`, terminal transcript with runtime detection | PASS if exit 0 AND Code Graph search tool_use appears AND text references search snippets. FAIL if dispatch fails, no Code Graph tool call appears, or routing went to use case 3 | 1. If the dispatch is refused with self-invocation message, the originating runtime IS OpenCode. Switch to a fresh shell. 2. If no Code Graph tool call appears, the MCP server may not be registered. Check `.utcp_config.json` and `opencode.json`. 3. If routing went to use case 3, the prompt may have named a spec-kit subsystem. Re-prompt without spec-kit keywords. 4. Confirm `opencode models --standalone` lists the `opencode-go/` prefix |

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |
| `../../references/integration-patterns.md` (§2 USE CASE 1: EXTERNAL RUNTIME TO OPENCODE) | The canonical use case 1 contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `../../SKILL.md` | §1 activation triggers (full plugin/skill/MCP runtime), §3 default invocation |
| `../../references/integration-patterns.md` (§5 SMART-ROUTER DECISION TREE) | Routing decision between use case 1 and use case 3 |

---

## 5. SOURCE METADATA

- Group: External Dispatch
- Playbook ID: CO-007
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `external-dispatch/from-opencode-into-opencode.md`
