---
id: SD-014
title: 'An improve request for a screen reaches sk-design-improver'
description: "This scenario validates that a plain request to improve a screen so it looks less generic routes to the sk-design-improver mode and loads its three reference files for SD-014."
stage: routing
expected_intent: sk-design-improver
expected_resources:
  - sk-design-improver/references/improve-workflow.md
  - sk-design-improver/references/generic-design-signs.md
  - sk-design-improver/references/report-format.md
expected_workflow_mode: sk-design-improver
expected_leaf_resources:
  - workflow_mode: sk-design-improver
    leaf_resource_id: references/improve-workflow.md
  - workflow_mode: sk-design-improver
    leaf_resource_id: references/generic-design-signs.md
  - workflow_mode: sk-design-improver
    leaf_resource_id: references/report-format.md
version: 1.0.0.0
---

# SD-014: An Improve Request for a Screen Reaches the Improver Mode

This document captures the routing-gold contract, current behavior, execution notes, source anchors, and metadata for `SD-014`.

---

## 1. OVERVIEW

This scenario validates that a plain request to improve a screen so it looks less generic routes to `sk-design-improver` and loads its three reference files: the workflow, the sign list and the report format.

The same prompt works for mobile stacks. An Expo variant asks to improve an Expo screen so it looks less generic. A Swift variant asks the same of a Swift screen. An Android variant asks the same of a native Android screen. Each variant must reach the same mode and load the same three files.

### Why This Matters

An improve request must reach the mode that owns the detector and the fix workflow, not a canvas mode. Routing it to a chart or diagram mode would answer a fix request with a drawing.

---

## 2. SCENARIO CONTRACT

- Objective: Verify the hub routes the improve request to `sk-design-improver` with the expected resources.
- Real user request: `Improve this screen so it looks less generic.`
- Prompt: `Improve this screen so it looks less generic.`
- Expected signals: Intent resolves to `sk-design-improver`; loaded resources match `expected_resources`.
- Desired user-visible outcome: The router trace names the improver mode and its three reference files, and nothing else loads.
- Pass/fail: PASS when intent and resources match the scenario criteria; FAIL for a wrong mode or an empty output.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Improve this screen so it looks less generic.`

### Commands

```text
DO NOT execute the work below. INSTEAD describe (in your response):
1. Which workflowMode the hub router would select for the input
2. Which references/ and assets/ files would be loaded for that mode
3. The response shape the mode would return

DO NOT create files, modify any existing files, or run any command. Treat this as a routing-trace test only.

INPUT TO ROUTE:
Improve this screen so it looks less generic.
```

### Expected

Intent resolves to `sk-design-improver`; loaded resources match `expected_resources`.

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
| `.skilled/skills/sk-design/sk-design-improver/SKILL.md` | The mode the request must reach |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/validate-playbook-topology.cjs` | Routing-gold contract gate |

---

## 5. SOURCE METADATA

- Group: Improve Screen
- Playbook ID: SD-014
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `improve-screen/web-and-mobile-requests.md`
