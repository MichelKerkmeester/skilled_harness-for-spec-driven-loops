---
title: "CO-021 -- Cross-AI orchestration handback (use case 3)"
description: "An OpenCode-originated dispatch routes to use case 3 and runs the spec-kit trigger index lookup."
id: "CO-021"
version: 1.0.0.0
---

# CO-021 -- Cross-AI orchestration handback (use case 3)

**Version note.** These commands target OpenCode 2 (pinned at 2.6.7). Check that `opencode models --standalone` lists the `<provider>/` prefix of the model you pass to `-m` first.

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `CO-021`.

---

## 1. OVERVIEW

This scenario validates Cross-AI orchestration handback (use case 3) for `CO-021`. It focuses on confirming that an OpenCode-originated cli-opencode dispatch routes to use case 3 (cross-AI handback) when the prompt names a spec-kit subsystem (the trigger index lookup) and the dispatched OpenCode session runs it successfully.

### Why This Matters

Use case 3 is the cross-AI handback path: a non-Anthropic runtime (OpenCode, Copilot) dispatches into OpenCode for a spec-kit-specific workflow. The non-Anthropic CLI cannot load the project's plugins on its own. cli-opencode is the documented bridge. If the routing decision between use case 1 and use case 3 breaks, or if the dispatched session cannot run spec-kit tools, every cross-AI handback workflow regresses. This test proves the router picks use case 3 when a spec-kit subsystem is named and the dispatched session executes the lookup successfully.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `CO-021` and confirm the expected signals without contradictory evidence.

- Objective: Verify a OpenCode-originated cli-opencode dispatch routes to use case 3 (cross-AI handback) when the prompt names a spec-kit subsystem (the trigger index lookup) and the dispatched OpenCode session runs it successfully.
- Real user request: `From a fresh shell, dispatch into OpenCode via cli-opencode for a spec-kit workflow. Have OpenCode run the trigger index lookup for "self-invocation guard" and return the top 3 packet pointers.`
- Prompt: `You are OpenCode (or a non-Anthropic external runtime) dispatching from a fresh shell into OpenCode for a spec-kit-specific workflow via cli-opencode use case 3. Goal: have OpenCode run the trigger index lookup for "self-invocation guard" and return the top 3 packet pointers.`
- Expected execution process: The operator confirms the originating runtime is a fresh shell, dispatches via the cli-opencode default invocation shape with a prompt that names a spec-kit subsystem (the trigger index lookup), captures the JSON event stream and verifies a tool_use event running the lookup script appears.
- Expected signals: Exit 0. A `tool_use` event running the lookup script appears. The final `text` event references results, or attests a clean no-hit.
- Desired user-visible outcome: Verdict confirming the dispatch routed to use case 3 and the lookup returned packet pointers or a clean no-hit.
- Pass/fail: PASS if exit 0 AND a tool_use event running the lookup script appears AND the final text references results or a clean no-hit. FAIL if dispatch fails, the router picks use case 1 instead, or no lookup tool_use appears.

---

## 3. TEST EXECUTION

### Recommended Orchestration Process

1. Restate the user request in plain user language.
2. Confirm the originating runtime is a fresh shell (no `OPENCODE_*` env var other than `OPENCODE_API_KEY`).
3. Confirm `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs` exists on disk.
4. Dispatch via the cli-opencode default invocation shape with the use case 3 prompt.
5. Parse the JSON event stream and look for a tool_use event running the lookup script.
6. Inspect the final text event for packet pointers or a clean no-hit attestation.
7. Return a verdict confirming use case 3 routing and lookup results.

| Feature ID | Feature Name | Scenario Name / Objective | Exact Prompt | Exact Command Sequence | Expected Signals | Evidence | Pass/Fail Criteria | Failure Triage |
|---|---|---|---|---|---|---|---|---|
| CO-021 | Cross-AI orchestration handback (use case 3) | Confirm use case 3 routing with spec-kit trigger index lookup | `You are OpenCode (or a non-Anthropic external runtime) dispatching from a fresh shell into OpenCode for a spec-kit-specific workflow via cli-opencode use case 3. Goal: have OpenCode run the trigger index lookup for "self-invocation guard" and return the top 3 packet pointers.` | 1. `bash: env \| grep -v '^OPENCODE_API_KEY=' \| grep -q '^OPENCODE_' && echo "ABORT: in-OpenCode" \|\| echo "OK: fresh shell"` -> 2. `bash: ls .skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs` -> 3. `bash: opencode run --standalone -m opencode-go/deepseek-v4.1-flash#max --format json "Run node .skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs --json -- \"self-invocation guard\" and return the top 3 packet pointers." > /tmp/co-021-events.jsonl 2>&1 </dev/null; echo "Exit: $?"` -> 4. `bash: jq -r 'select(.type == "tool_use") \| .part.tool' /tmp/co-021-events.jsonl \| sort -u` -> 5. `bash: jq -r 'select(.type == "text") \| .part.text' /tmp/co-021-events.jsonl` | Step 1: prints `OK: fresh shell`. Step 2: file exists. Step 3: events captured, exit 0. Step 4: tool_use events include a bash or command execution tool. Step 5: text output references packet pointers or attests a clean no-hit | `/tmp/co-021-events.jsonl`, terminal transcript with runtime detection and file check | PASS if exit 0 AND lookup tool_use appears AND text references results or clean no-hit. FAIL if dispatch fails, no lookup tool_use appears, or routing went to use case 1 | 1. If the dispatch is refused with self-invocation message, the originating runtime IS OpenCode. Switch to a fresh shell. 2. If the lookup script is missing, the system-spec-kit skill is not installed. Install it first. 3. If routing went to use case 1, the prompt did not name a spec-kit subsystem strongly enough. Re-prompt with explicit spec-kit wording. 4. Confirm `opencode models --standalone` lists the `opencode-go/` prefix |

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |
| `../../references/integration-patterns.md` (§4 USE CASE 3: CROSS-AI HANDBACK) | The canonical use case 3 contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `../../SKILL.md` | §1 activation triggers (cross-AI handback), §3 default invocation |
| `../../references/integration-patterns.md` (§5 SMART-ROUTER DECISION TREE) | Routing decision between use case 1 and use case 3 |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs` | The lookup script this scenario exercises |

---

## 5. SOURCE METADATA

- Group: Integration Patterns
- Playbook ID: CO-021
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `integration-patterns/cross-ai-orchestration-handback.md`
