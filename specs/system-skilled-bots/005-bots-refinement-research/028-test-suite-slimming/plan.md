---
title: "Implementation Plan: Phase 28: test-suite-slimming"
description: "Take six Astra review findings one commit at a time, measuring each test file before and after, and keep the bots suite green throughout."
trigger_phrases:
  - "test suite slimming plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 28: test-suite-slimming

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node |
| **Framework** | Vitest 4 |
| **Storage** | None (tests use temporary SQLite and Git fixtures) |
| **Testing** | `npm test` in `.skilled/skills/system-skilled-bots/runtime/` |

### Overview
Change only test files and the Vitest config of the bots runtime. Take review findings 1, 2, 3, 7, 9 and 10 in ranked order, one commit each. Prove each with the file's duration before and after and a full green `npm test`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npm test` in `runtime/` prints `0 failed` and a Duration below 465.05s
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Test-only refactor

### Key Components
- **Functional Vitest projects**: run by default and keep the essential coverage.
- **Opt-in performance project**: holds the timing budgets and the high-repetition race, run on request.

### Data Flow
No runtime data flow changes. Tests keep driving the same library entry points with the same fixtures.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records each target file's duration on main. Implementation takes the six findings in ranked order, one commit each. Verification reruns `npm test` and compares the Duration with the 465.05s baseline. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Run `npx vitest run <file>` before and after each finding to record its duration, then `npm test` for the whole suite. The opt-in performance command must pass with the moved budgets.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None beyond the existing dev dependencies of the bots runtime.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a race or contention bug the old repetition count caught slips through. Revert that finding's single commit.
<!-- /ANCHOR:rollback -->

---

