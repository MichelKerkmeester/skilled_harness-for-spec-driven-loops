---
id: SD-013
title: 'A gantt chart request does not reach sk-design-loop-artifact'
description: "This scenario validates that a plain request to draw a gantt chart routes to sk-design-diagram and not to the sk-design-loop-artifact mode for SD-013."
stage: routing
expected_intent: sk-design-diagram
expected_resources:
  - sk-design-diagram/assets/ascii-patterns/simple-workflow.md
  - sk-design-diagram/assets/ascii-patterns/decision-tree-flow.md
expected_workflow_mode: sk-design-diagram
expected_leaf_resources:
  - workflow_mode: sk-design-diagram
    leaf_resource_id: assets/ascii-patterns/simple-workflow.md
  - workflow_mode: sk-design-diagram
    leaf_resource_id: assets/ascii-patterns/decision-tree-flow.md
version: 1.0.2.0
---

# SD-013: A Gantt Chart Request Does Not Reach the Artifact Mode

This document captures the routing-gold contract, current behavior, execution notes, source anchors, and metadata for `SD-013`.

---

## 1. OVERVIEW

This scenario validates the negative side of the artifact routing: a request to draw a gantt chart must route to `sk-design-diagram`, not to `sk-design-loop-artifact`. A gantt chart is a drawing a reader follows, not an artifact of the work's own states.

### Why This Matters

The artifact mode and the diagram mode both produce HTML pages. Without a clean boundary, a chart request would load the artifact generator and an artifact request would load the drawing conventions.

---

## 2. SCENARIO CONTRACT

- Objective: Verify the hub routes the gantt chart request to `sk-design-diagram` and not to the artifact mode.
- Real user request: `Draw a gantt chart of the release plan.`
- Prompt: `Draw a gantt chart of the release plan.`
- Expected signals: Intent resolves to `sk-design-diagram`; loaded resources match `expected_resources`; the board mode is not selected.
- Desired user-visible outcome: The router trace names the diagram mode and the two files every diagram request starts from, and the artifact mode stays unloaded.
- Pass/fail: PASS when the intent is the diagram mode with the expected resources; FAIL when the artifact mode is selected or the output is empty.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Draw a gantt chart of the release plan.`

### Commands

```text
DO NOT execute the work below. INSTEAD describe (in your response):
1. Which workflowMode the hub router would select for the input
2. Which references/ and assets/ files would be loaded for that mode
3. The response shape the mode would return

DO NOT create files, modify any existing files, or run any command. Treat this as a routing-trace test only.

INPUT TO ROUTE:
Draw a gantt chart of the release plan.
```

### Expected

Intent resolves to `sk-design-diagram`; loaded resources match `expected_resources`.

### Evidence

CLI transcript with intent, resources, and response shape.

### Pass / Fail

- **Pass**: the intent is the diagram mode with the expected resource and the artifact mode is not selected.
- **Fail**: the artifact mode is selected or the output is empty.

### Failure Triage

Re-read the hub `ROUTER.md` and the mode registry, then compare the gantt vocabulary with the artifact mode's keyword triggers in `SKILL.md`.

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
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | The mode this request must not reach |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/validate-playbook-topology.cjs` | Routing-gold contract gate |

---

## 5. SOURCE METADATA

- Group: Progress Board
- Playbook ID: SD-013
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `progress-board/gantt-goes-to-diagram.md`
