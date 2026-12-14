---
title: "Implementation Plan: Let the stdin-redirect-required dispatch lint rule accept a redirected command split with backslash line continuations"
description: "Teach the dispatch segmenter that an unquoted, unescaped backslash-newline is a line continuation, and prove it with a regression test that fails on the old code."
trigger_phrases:
  - "dispatch line continuation plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Let the stdin-redirect-required dispatch lint rule accept a redirected command split with backslash line continuations

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript, Node ESM |
| **Framework** | None |
| **Storage** | None |
| **Testing** | `node --test`, vitest 5.1.1 |

### Overview
One branch is added to `shellSegments` in `dispatch-audit.mjs`, the segmenter that both `evaluate()` and the direct `CHECKS` calls read through `resolveDispatchCommands`. Fixing it there corrects packet resolution and every rule check at once. A regression test in `dispatch-rule-checks.test.mjs` proves the change.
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
- [x] `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` prints 66 pass, 0 fail
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single tokenizer branch.

### Key Components
- **`shellSegments` (`dispatch-audit.mjs`)**: splits a raw command into segments. Without the new branch a backslash-newline ends a segment.

### Data Flow
Raw command, then `shellSegments`, then `resolveSegment` per segment, then the resolved dispatch texts that `stdin-redirect-required` reads.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reproduces the failure with a probe on the old code. Implementation adds the continuation branch to `shellSegments` and the regression test. Verification runs both test suites and reruns the test with the code change reverted. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` must print 66 pass and `.skilled/node_modules/.bin/vitest run .skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs` must print 133 passed. With the `dispatch-audit.mjs` change reverted, the rule suite must print 65 pass and 1 fail.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a dispatch that used to resolve stops resolving. Revert the one commit.
<!-- /ANCHOR:rollback -->

---
