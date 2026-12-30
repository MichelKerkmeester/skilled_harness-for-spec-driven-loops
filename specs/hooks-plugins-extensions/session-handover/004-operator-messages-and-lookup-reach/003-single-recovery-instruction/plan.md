---
title: "Implementation Plan: Phase 3: single-recovery-instruction"
description: "Give a compacted Claude or Pi session one resume instruction instead of two."
trigger_phrases:
  - "single recovery instruction plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: single-recovery-instruction

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS for the handover, TypeScript for the history engine and spec-kit hooks |
| **Framework** | None |
| **Storage** | Handoff note frontmatter and the existing hook state files |
| **Testing** | `node:test` for the handover, Vitest for the history engine and spec-kit hooks |

### Overview
Give a compacted Claude or Pi session one resume instruction instead of two. About 40 source lines, in one commit.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] The spec-kit hook suites report 0 failures against a baseline taken before the first edit
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Extend existing paths. No new module, command, switch or dependency.

### Key Components
- **Compaction brief** (`.skilled/skills/system-spec-kit/runtime/hooks/claude/session-prime.ts:67-108`, `.skilled/skills/system-spec-kit/runtime/hooks/pi/session-compact-context.ts:75`): ask the handover library whether it will point to an open note. If so, leave out the resume line. Any error keeps today's text.

### Data Flow
A compacted session gets one recovery instruction.
<!-- /ANCHOR:architecture -->

---



---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`: baseline, change, then verification.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit and integration | spec-kit hook suites | `node --test` or Vitest, on the server |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None outside the repository.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a requirement fails in live use.
- **Procedure**: revert this phase's one commit.
<!-- /ANCHOR:rollback -->

---


---


