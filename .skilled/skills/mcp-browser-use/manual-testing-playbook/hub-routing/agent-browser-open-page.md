---
title: "MT-015 -- agent-browser request routes to mcp-agent-browser"
description: "This scenario validates hub routing for `MT-015`. It focuses on a named agent-browser request landing on mcp-agent-browser."
stage: routing
id: MT-015
expected_intent: mcp-agent-browser
expected_resources:
  - mcp-agent-browser/references/cli-reference.md
  - mcp-agent-browser/references/eye-and-hand.md
expected_workflow_mode: mcp-agent-browser
expected_leaf_resources:
  - workflow_mode: mcp-agent-browser
    leaf_resource_id: references/cli-reference.md
  - workflow_mode: mcp-agent-browser
    leaf_resource_id: references/eye-and-hand.md
version: 1.0.0.0
---

# MT-015 -- agent-browser request routes to mcp-agent-browser

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `MT-015`.

---

## 1. OVERVIEW

The prompt names agent-browser, so the hub routes to `mcp-agent-browser` and loads its CLI reference and its eye-and-hand guide. Page text is untrusted data in this mode.

### Why This Matters

agent-browser is second in the hub order. Without this scenario the hub has no gold for it.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `MT-015` and confirm the expected signals without contradictory evidence.

- Objective: Route a named agent-browser request to mcp-agent-browser.
- Real user request: `Use agent-browser to open example.com and click the Learn more link.`
- Prompt: `Use agent-browser to open example.com and click the Learn more link.`
- Expected execution process: run the command in section 3 from the repository root, read the JSON the router prints and its exit status, then judge them against the pass/fail criteria.
- Expected signals: the router prints `action: "route"` with one target whose `workflowMode` is `mcp-agent-browser` under `skillId: "mcp-browser-use"`
- Desired user-visible outcome: The request lands on `mcp-agent-browser`.
- Pass/fail: PASS if the router routes to `mcp-agent-browser`. FAIL if it defers or routes elsewhere. SKIP only when the router cannot start, naming the failure.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Use agent-browser to open example.com and click the Learn more link.`

### Commands

1. `node .skilled/bin/compiled-route.cjs --hub mcp-browser-use --prompt "Use agent-browser to open example.com and click the Learn more link."`

| Feature ID | Feature Name | Scenario Name / Objective | Exact Prompt | Exact Command Sequence | Expected Signals | Evidence | Pass/Fail Criteria | Failure Triage |
|---|---|---|---|---|---|---|---|---|
| MT-015 | Hub Routing | agent-browser request routes to mcp-agent-browser | `Use agent-browser to open example.com and click the Learn more link.` | 1. `node .skilled/bin/compiled-route.cjs --hub mcp-browser-use --prompt "Use agent-browser to open example.com and click the Learn more link."` | the router prints `action: "route"` with one target whose `workflowMode` is `mcp-agent-browser` under `skillId: "mcp-browser-use"` | The exact command, its exit status and the full JSON. | PASS if the router routes to `mcp-agent-browser`. FAIL if it defers or routes elsewhere. SKIP only when the router cannot start, naming the failure. | Check the phrases this prompt carries against the classes in `hub-router.json` and the aliases in `mode-registry.json`. A miss is a routing finding for the routing owner. Never reword the prompt or the gold to make it pass. |

### Expected

- `"action":"route"`
- `"workflowMode":"mcp-agent-browser"`
- Exit 0

### Evidence

The exact command, its exit status and the full JSON.

### Pass / Fail

- **Pass**: the router routes to `mcp-agent-browser`.
- **Fail**: it defers or routes elsewhere. SKIP only when the router cannot start, naming the failure.

### Failure Triage

1. Check the phrases this prompt carries against the classes in `hub-router.json` and the aliases in `mode-registry.json`.
2. A miss is a routing finding for the routing owner. Never reword the prompt or the gold to make it pass.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `hub-routing/agent-browser-open-page.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/hub-router.json` | The stage-two vocabulary the compiled router reads |
| `.skilled/skills/mcp-browser-use/mode-registry.json` | The workflow modes and their aliases |
| `.skilled/skills/mcp-browser-use/ROUTER.md` | The prose router and its resource map |
| `.skilled/bin/compiled-route-admission.cjs` | Replays this page prompt against its gold |

---

## 5. SOURCE METADATA

- Group: Hub Routing
- Playbook ID: MT-015
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `hub-routing/agent-browser-open-page.md`
