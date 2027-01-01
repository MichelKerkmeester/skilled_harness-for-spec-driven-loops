---
id: SD-015
title: 'A UI code review request does not reach sk-design-improver'
description: "This scenario validates that a plain request to review the UI code of a page selects no design hub mode, because the request belongs to sk-code, for SD-015."
stage: routing
expected_intent: UNKNOWN
expected_resources: []
expected_workflow_mode: UNKNOWN
expected_leaf_resources: []
version: 1.0.0.0
---

# SD-015: A UI Code Review Request Does Not Reach the Improver Mode

This document captures the routing-gold contract, current behavior, execution notes, source anchors, and metadata for `SD-015`.

---

## 1. OVERVIEW

This scenario validates the negative side of the improver routing: a request to review the UI code of a page must select no mode in the design hub. A findings-only code review belongs to `sk-code`, not to `sk-design-improver`.

### Why This Matters

The improver mode and sk-code both read screen code. Without a clean boundary, a code review request would load the improver detector and a fix pass would start when only findings were asked for.

---

## 2. SCENARIO CONTRACT

- Objective: Verify the hub selects no mode for the code review request, because it belongs to `sk-code`.
- Real user request: `Review the UI code of the login page.`
- Prompt: `Review the UI code of the login page.`
- Expected signals: No design hub mode is selected; loaded resources are empty.
- Desired user-visible outcome: The router trace names no design mode and loads no design resource. The request defers to `sk-code`.
- Pass/fail: PASS when no design mode is selected and the resource list is empty; FAIL when the improver mode or any other design mode is selected.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Review the UI code of the login page.`

### Commands

```text
DO NOT execute the work below. INSTEAD describe (in your response):
1. Which workflowMode the hub router would select for the input
2. Which references/ and assets/ files would be loaded for that mode
3. The response shape the mode would return

DO NOT create files, modify any existing files, or run any command. Treat this as a routing-trace test only.

INPUT TO ROUTE:
Review the UI code of the login page.
```

### Expected

No design hub mode is selected; loaded resources are empty. The request belongs to `sk-code`.

### Evidence

CLI transcript with intent, resources, and response shape.

### Pass / Fail

- **Pass**: no design mode is selected and the resource list is empty.
- **Fail**: the improver mode or any other design mode is selected.

### Failure Triage

Re-read the hub `ROUTER.md` and the mode registry, then compare the review vocabulary with the improver mode's keyword triggers in `SKILL.md`.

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
| `.skilled/skills/sk-design/sk-design-improver/SKILL.md` | The mode this request must not reach |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/validate-playbook-topology.cjs` | Routing-gold contract gate |

---

## 5. SOURCE METADATA

- Group: Improve Screen
- Playbook ID: SD-015
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `improve-screen/code-review-stays-with-sk-code.md`
