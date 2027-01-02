---
id: SD-011
title: 'Loop progress artifact request for a loop reaches sk-design-loop-artifact'
description: "This scenario validates that a plain request for a loop progress artifact of a loop routes to the sk-design-loop-artifact mode and loads its rule reference for SD-011."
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

# SD-011: Loop Progress Artifact Request for a Loop Reaches the Artifact Mode

This document captures the routing-gold contract, current behavior, execution notes, source anchors, and metadata for `SD-011`.

---

## 1. OVERVIEW

This scenario validates that a plain request for a loop progress artifact of a loop routes to `sk-design-loop-artifact` and loads `references/progress-board.md`, the rule reference that holds the one agreed question.

### Why This Matters

An artifact request must reach the mode that owns the artifact generator, not a canvas mode. Routing it to a diagram or chart mode would answer an artifact request with a drawing.

---

## 2. SCENARIO CONTRACT

- Objective: Verify the hub routes the loop artifact request to `sk-design-loop-artifact` with the expected resource.
- Real user request: `Make a progress board for this loop.`
- Prompt: `Make a progress board for this loop.`
- Expected signals: Intent resolves to `sk-design-loop-artifact`; loaded resources match `expected_resources`.
- Desired user-visible outcome: The router trace names the artifact mode and its rule reference, and nothing else loads.
- Pass/fail: PASS when intent and resources match the scenario criteria; FAIL for a wrong mode or an empty output.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Make a progress board for this loop.`

### Commands

```text
DO NOT execute the work below. INSTEAD describe (in your response):
1. Which workflowMode the hub router would select for the input
2. Which references/ and assets/ files would be loaded for that mode
3. The response shape the mode would return

DO NOT create files, modify any existing files, or run any command. Treat this as a routing-trace test only.

INPUT TO ROUTE:
Make a progress board for this loop.
```

### Expected

Intent resolves to `sk-design-loop-artifact`; loaded resources match `expected_resources`.

### Evidence

CLI transcript with intent, resources, and response shape.

### Pass / Fail

- **Pass**: intent and resources match the scenario criteria.
- **Fail**: wrong mode or empty output.

### Failure Triage

Re-read the hub `ROUTER.md` and `mode-registry.json`, then compare the routed prompt with the mode's activation triggers in `SKILL.md`.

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
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | The mode the request must reach |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/validate-playbook-topology.cjs` | Routing-gold contract gate |

---

## 5. SOURCE METADATA

- Group: Progress Board
- Playbook ID: SD-011
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `progress-board/loop-request.md`
