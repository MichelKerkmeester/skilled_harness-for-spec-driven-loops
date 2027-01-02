---
id: SD-012
title: 'Loop progress artifact requests for a goal and a spec packet reach sk-design-loop-artifact'
description: "This scenario validates that plain requests for a loop progress artifact of a goal and of a spec packet both route to the sk-design-loop-artifact mode for SD-012."
stage: routing
expected_intent: sk-design-loop-artifact
expected_resources:
  - sk-design-loop-artifact/references/progress-board.md
expected_workflow_mode: sk-design-loop-artifact
expected_leaf_resources:
  - workflow_mode: sk-design-loop-artifact
    leaf_resource_id: references/progress-board.md
version: 1.0.1.0
---

# SD-012: Goal and Packet Artifact Requests Reach the Artifact Mode

This document captures the routing-gold contract, current behavior, execution notes, source anchors, and metadata for `SD-012`.

---

## 1. OVERVIEW

This scenario validates that the two other plain artifact requests, one for a goal and one for a spec packet, route to `sk-design-loop-artifact` and load `references/progress-board.md`. Both requests name the work, not a drawing, so both must reach the artifact mode.

### Why This Matters

The mode serves loops, goals and packets alike. A request that names a goal or a packet must not fall through to a canvas mode or to the unknown fallback.

---

## 2. SCENARIO CONTRACT

- Objective: Verify the hub routes the goal artifact request and the packet artifact request to `sk-design-loop-artifact` with the expected resource.
- Real user request: `Make a progress board for this goal.` and `Update the progress board of this packet.`
- Prompt: `Make a progress board for this goal.`
- Expected signals: Intent resolves to `sk-design-loop-artifact` for both inputs; loaded resources match `expected_resources`.
- Desired user-visible outcome: The router trace names the artifact mode for both phrasings, and nothing else loads.
- Pass/fail: PASS when both inputs resolve to the artifact mode with the expected resource; FAIL for a wrong mode or an empty output.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Make a progress board for this goal.`

### Commands

```text
DO NOT execute the work below. INSTEAD describe (in your response), for each input separately:
1. Which workflowMode the hub router would select
2. Which references/ and assets/ files would be loaded for that mode
3. The response shape the mode would return

DO NOT create files, modify any existing files, or run any command. Treat this as a routing-trace test only.

INPUT TO ROUTE (first):
Make a progress board for this goal.

INPUT TO ROUTE (second):
Update the progress board of this packet.
```

### Expected

Both inputs resolve to `sk-design-loop-artifact`; loaded resources match `expected_resources`.

### Evidence

CLI transcript with intent, resources, and response shape for each input.

### Pass / Fail

- **Pass**: both inputs resolve to the artifact mode with the expected resource.
- **Fail**: either input resolves to a wrong mode or produces an empty output.

### Failure Triage

Re-read the hub `ROUTER.md` and `mode-registry.json`, then compare both phrasings with the mode's keyword triggers in `SKILL.md`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `../../ROUTER.md` | The sk-design router under test |
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | The mode both requests must reach |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/validate-playbook-topology.cjs` | Routing-gold contract gate |

---

## 5. SOURCE METADATA

- Group: Progress Board
- Playbook ID: SD-012
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `progress-board/goal-and-packet-requests.md`
