---
title: "Implementation Plan: Phase 18: verify-review-cap"
description: "Adds a judging threshold to the review prompt, caps the verify review at two failed reviews before a pin and makes the workflow and its displays agree."
trigger_phrases:
  - "verify review cap plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 18: verify-review-cap

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS |
| **Framework** | None, the runner is one script |
| **Storage** | The packet `loop-state.jsonl` log |
| **Testing** | `node --test` |

### Overview
Change one runner script, its test file, two command assets and the documents that describe a failed review. Add threshold lines to the review prompt and a refusal of a third prompt after two failed reviews. Prove it with the runner test suite and the spec validator.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` prints `pass 229` and `fail 0`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single runner script plus workflow YAML.

### Key Components
- **`scripts/loop.cjs`**: `buildReviewPrompt` prints the threshold lines and `assertReviewLimit` refuses a third prompt after two failed reviews
- **`deep-loop.yaml`**: `step_verify_review` carries the limit rule and `step_auto_ready` agrees on a failed review

### Data Flow
The runner reads `loop-state.jsonl`, counts the `verify_review` rows with verdict fail after the latest rebind row and refuses the prompt at two. The workflow records every answer with the review command, so the count is the audit record.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup reads the runner, its tests and the command assets and runs the suite once before the first edit. Implementation adds the prompt lines, the limit, the tests, the workflow rule, the display and the document sentences. Verification runs the suite through `heavy-run`, the document validator, the router and mirror checks and the spec validator.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` prints `pass 229` and `fail 0`, including the two new tests for the prompt lines and the limit.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None beyond Node.js and the existing test fixtures. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: the suite fails after the edit. Revert the scoped change to `scripts/loop.cjs`, `scripts/tests/loop.test.cjs`, the two command assets and the edited documents.
<!-- /ANCHOR:rollback -->

---
