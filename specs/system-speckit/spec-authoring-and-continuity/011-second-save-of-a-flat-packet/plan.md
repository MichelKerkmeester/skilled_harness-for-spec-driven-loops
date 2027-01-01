---
title: "Implementation Plan: Second save of a packet directly under specs"
description: "One change to a pattern, proven by a failing test and by two saves in a row."
trigger_phrases:
  - "second save of a flat packet plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Second save of a packet directly under specs

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript |
| **Framework** | None |
| **Storage** | Markdown frontmatter |
| **Testing** | Vitest |

### Overview
The pattern of `packet_pointer` in the save tool takes one or more segments instead of two or more. A test case fails before and passes after. Two full-auto saves in a row prove it on a real packet.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The fault is reproduced with its exact error
- [x] The operator asked for the repair

### Definition of Done
- [x] The new test case failed before the repair and passes after it
- [x] Two full-auto saves in a row exit 0
- [x] `validate.sh --strict` on this folder prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One shape, two readers

### Key Components
- **`PACKET_POINTER_RE`**: the check of the save tool, now equal to the one of the spec-doc validator

### Data Flow
The save reads the `packet_id` from `graph-metadata.json`, checks it and writes it as `packet_pointer`.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The test file of the save record, two real saves in a row and the scenario `save-refresh` as a real session.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: an unsafe path gets through. Revert the commit of this packet and build the runtime again.
<!-- /ANCHOR:rollback -->

---

