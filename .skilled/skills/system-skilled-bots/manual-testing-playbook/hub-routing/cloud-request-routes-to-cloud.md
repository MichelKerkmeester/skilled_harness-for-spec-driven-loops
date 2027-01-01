---
title: "BOT-209 -- Server task request routes to cloud"
description: "This scenario validates hub routing for `BOT-209`. It focuses on a server task request landing on the cloud mode."
stage: routing
id: BOT-209
expected_intent: skilled-bot-cloud
expected_resources:
  - skilled-bot-cloud/references/cloud-jobs.md
expected_workflow_mode: skilled-bot-cloud
expected_leaf_resources:
  - workflow_mode: skilled-bot-cloud
    leaf_resource_id: references/cloud-jobs.md
version: 1.0.6.0
---

# BOT-209 -- Server task request routes to cloud

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-209`.

---

## 1. OVERVIEW

The prompt hands a normal task to an agent on the operator's server. It names the server, so the hub routes to `skilled-bot-cloud`. It names no bot and no `BOT.md`, so it must not land on create, run, schedule or status.

### Why This Matters

A request for ordinary agent work on the server must reach the cloud mode, not the bot modes.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-209` and confirm the expected signals without contradictory evidence.

- Objective: Route a normal server task request to cloud.
- Real user request: `run this task on my server`
- Prompt: `run this task on my server`
- Expected execution process: run the command in section 3 from the repository root, read the JSON the router prints and its exit status, then judge them against the pass/fail criteria.
- Expected signals: the router prints `action: "route"` with one target whose `workflowMode` is `skilled-bot-cloud` under `skillId: "system-skilled-bots"`
- Desired user-visible outcome: The request lands on `skilled-bot-cloud`.
- Pass/fail: PASS if the router routes to `skilled-bot-cloud`. FAIL if it defers or routes elsewhere. SKIP only when the router cannot start, naming the failure.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `run this task on my server`

### Commands

1. `node .skilled/bin/compiled-route.cjs --hub system-skilled-bots --prompt "run this task on my server"`

| Feature ID | Feature Name | Scenario Name / Objective | Exact Prompt | Exact Command Sequence | Expected Signals | Evidence | Pass/Fail Criteria | Failure Triage |
|---|---|---|---|---|---|---|---|---|
| BOT-209 | Hub Routing | Server task request routes to cloud | `run this task on my server` | 1. `node .skilled/bin/compiled-route.cjs --hub system-skilled-bots --prompt "run this task on my server"` | the router prints `action: "route"` with one target whose `workflowMode` is `skilled-bot-cloud` under `skillId: "system-skilled-bots"` | The exact command, its exit status and the full JSON. | PASS if the router routes to `skilled-bot-cloud`. FAIL if it defers or routes elsewhere. SKIP only when the router cannot start, naming the failure. | Check the phrases this prompt carries against the classes in `hub-router.json` and the aliases in `mode-registry.json`. A miss is a routing finding for the routing owner. Never reword the prompt or the gold to make it pass. |

### Expected

- `"action":"route"`
- `"workflowMode":"skilled-bot-cloud"`
- Exit 0

### Evidence

The exact command, its exit status and the full JSON.

### Pass / Fail

- **Pass**: the router routes to `skilled-bot-cloud`.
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
| `hub-routing/cloud-request-routes-to-cloud.md` | Canonical per-feature execution contract |
| [Cloud agent work](../../skilled-bot-cloud/references/feature-catalog/features.md#cloud-agent-work) | Feature-catalog entry for cloud agent work |
| [Five-mode hub routing](../../references/feature-catalog/features--foundations.md#five-mode-hub-routing) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/hub-router.json` | The stage-two vocabulary the compiled router reads |
| `.skilled/skills/system-skilled-bots/mode-registry.json` | The workflow modes and their aliases |
| `.skilled/skills/system-skilled-bots/ROUTER.md` | The prose router and its resource map |
| `.skilled/bin/compiled-route-admission.cjs` | Replays this page prompt against its gold |

---

## 5. SOURCE METADATA

- Group: Hub Routing
- Playbook ID: BOT-209
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `hub-routing/cloud-request-routes-to-cloud.md`
