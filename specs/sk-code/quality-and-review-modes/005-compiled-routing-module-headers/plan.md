---
title: "Implementation Plan: Add the MODULE header to the headerless compiled-routing code files"
description: "A one-pass script adds the SKILLED module header to each headerless compiled-routing file and its authored copy, after any shebang, and the routing gates confirm nothing else moved."
trigger_phrases:
  - "compiled routing module headers plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Add the MODULE header to the headerless compiled-routing code files

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS |
| **Framework** | Compiled routing engine under `.skilled/bin/lib/compiled-routing` |
| **Storage** | None |
| **Testing** | `node --check`, `node --test` |

### Overview
A script lists the tracked `.cjs` files, skips any whose first four lines hold `MODULE:` or a box header, and writes the header to the served file and its authored copy. The module name comes from the hub and the file role, such as `MCP Tooling Router`.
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
- [x] `node --test .skilled/bin/tests/*.test.cjs` prints `fail 0`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Served copies under `.skilled/bin/lib` mirror an authored program under `specs/`

### Key Components
- **Served copies**: what the compiled router loads at runtime
- **Authored copies**: the source the sync check compares the served copies against

### Data Flow
The sync check reads both trees and fails on any byte difference, so both get the same edit.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

A header is a comment, so the proof is that nothing else moved: syntax checks, the route guard, the sync check and the full bin test gate.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

N/A. No dependency beyond the two copies named in the architecture.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Revert the commit. Only comment lines change.
<!-- /ANCHOR:rollback -->

---
