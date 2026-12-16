---
title: "SKD-016 -- An MCP doctor prompt routes to system-skilled-doctor"
description: "This scenario validates that a request to run the MCP doctor ranks system-skilled-doctor first, while a request about MCP server code still ranks sk-code first."
catalog_applicable: false
version: 1.0.0.0
---

# SKD-016 -- An MCP doctor prompt routes to system-skilled-doctor

This file is the canonical operator contract for routing an MCP doctor request to this skill.

---

## 1. OVERVIEW

This scenario verifies that the advisor ranks `system-skilled-doctor` first for a request to run the MCP doctor.

### Why This Matters

`sk-code` once carried a bare `mcp` signal that matched any prompt with the word. "Run the mcp doctor" ranked `sk-code` first and this skill third. The signal is now `mcp server` and `mcp tool handler`, and this skill names the MCP doctor itself. The control prompt proves MCP server work did not move off `sk-code`.

---

## 2. SCENARIO CONTRACT

- Objective: Prove an MCP doctor request ranks this skill first and MCP server code still ranks `sk-code` first.
- Real user request: `run the mcp doctor`
- Prompt: `run the mcp doctor`
- Expected execution process: Run the advisor once on the prompt and once on the control prompt `build an MCP server in TypeScript`, then read each first recommendation.
- Expected signals: Both commands exit zero. The prompt's first recommendation names `system-skilled-doctor`, and the control prompt's first recommendation names `sk-code`.
- Desired user-visible outcome: The operator is pointed at `/doctor:mcp`, and a request to write MCP server code still reaches the coding skill.
- Pass/fail: PASS if both first recommendations match. FAIL if either names another skill or a list is empty. SKIP when the advisor cannot start, with its error named as the blocker.

---

## 3. TEST EXECUTION

### Exact Command Sequence

1. Run `node .skilled/bin/skill-advisor.cjs advisor_recommend --json '{"prompt":"run the mcp doctor"}' --format json`.
2. Run `node .skilled/bin/skill-advisor.cjs advisor_recommend --json '{"prompt":"build an MCP server in TypeScript"}' --format json`.

| Feature ID | Feature Name | Scenario Name / Objective | Exact Prompt | Exact Command Sequence | Expected Signals | Evidence | Pass/Fail Criteria | Failure Triage |
|---|---|---|---|---|---|---|---|---|
| SKD-016 | MCP doctor prompt routing | Prove an MCP doctor request ranks this skill first and MCP server code still ranks `sk-code` first. | `run the mcp doctor` | 1. `bash: node .skilled/bin/skill-advisor.cjs advisor_recommend --json '{"prompt":"run the mcp doctor"}' --format json` 2. `bash: node .skilled/bin/skill-advisor.cjs advisor_recommend --json '{"prompt":"build an MCP server in TypeScript"}' --format json` | Both exit zero. The first names `system-skilled-doctor` and the second names `sk-code`. | Both JSON outputs and their exit status. | PASS if both first recommendations match. FAIL if either names another skill or a list is empty. SKIP when the advisor cannot start, with its error named. | 1. Run `node .skilled/bin/skill-advisor.cjs skill_graph_scan --trusted` and retry once. 2. Check the `mcp` signals in this skill's and `sk-code`'s `graph-metadata.json`. 3. Escalate with both JSON outputs. |

### Evidence Review

The first recommendation of each run is the load-bearing signal. A lower rank for the expected skill is a FAIL even when it appears in the list.

---

## 4. SOURCE FILES

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Package policy and scenario index. |
| [Graph metadata](../../graph-metadata.json) | Holds the MCP doctor intent signals the advisor scores. |
| [Router](../../ROUTER.md) | Names the MCP doctor phrases under `DOCTOR_COMMANDS`. |
| [sk-code graph metadata](../../../sk-code/graph-metadata.json) | Holds the narrowed `mcp server` and `mcp tool handler` signals. |

---

## 5. SOURCE METADATA

- Group: Routing
- Playbook ID: SKD-016
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `routing/mcp-doctor-prompt-routing.md`
- Prompt equality requirement: the SCENARIO CONTRACT prompt equals the 9-column table Exact Prompt cell and the root summary prompt.
