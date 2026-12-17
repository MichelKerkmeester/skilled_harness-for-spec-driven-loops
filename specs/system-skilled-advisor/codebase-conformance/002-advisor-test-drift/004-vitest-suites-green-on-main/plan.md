---
title: "Implementation Plan: Phase 4: vitest-suites-green-on-main"
description: "Set the clone up the way the suites expect, then fix each remaining failure in its test data or test helper. No runtime source changes."
trigger_phrases:
  - "vitest suites green on main plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: vitest-suites-green-on-main

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript and Node CommonJS scripts |
| **Framework** | vitest |
| **Storage** | The advisor skill graph SQLite file, generated and gitignored |
| **Testing** | vitest per package, `node --test` for the bin tests |

### Overview
Setup first: build the advisor and spec-kit `dist/`, link `.skilled/node_modules` and scan the skill graph. Then each failure that remains is fixed where it lives, in a slice row, a timing check or a hook bound.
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
- [x] `npm test` in each of the four packages prints 0 failed, and the bin tests print 218 pass and 0 fail
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Test maintenance. No runtime component changes.

### Key Components
- **Doctor routing slice**: JSONL rows the doctor routing test scores against the live scorer.
- **Test harnesses**: the adapter fan-out fixture, the upgrade-legacy sandbox and the drift script spawner.

### Data Flow
Each test reads source and generated state from the clone, so a missing build or graph reads as a code failure. Setup removes that noise before any test change.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup builds both runtimes, links `.skilled/node_modules` and scans the skill graph. Implementation changes the five slice rows and the three test helpers. Verification runs all four suites and the bin tests from the final state. `tasks.md` holds the ordered work.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The upgrade-legacy files also ran while the full deep-loop suite ran beside them, to prove the hook bound holds under load.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The routing commit b818b6137e2 sets the expected doctor order. Its body is the source for the five slice rows.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Revert the commit. The setup steps leave only gitignored files.
<!-- /ANCHOR:rollback -->

---
