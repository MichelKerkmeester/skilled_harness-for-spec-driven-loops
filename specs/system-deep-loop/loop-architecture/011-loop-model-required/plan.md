---
title: "Implementation Plan: Refuse an OpenCode or Pi deep-loop run that names no model"
description: "Drop the two default models, refuse a missing one in the parser and the builder, and correct the tests and documents that relied on them."
trigger_phrases:
  - "loop model required plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Refuse an OpenCode or Pi deep-loop run that names no model

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript and CommonJS on Node |
| **Framework** | None |
| **Storage** | None |
| **Testing** | vitest |

### Overview
Remove the OpenCode and Pi default models from the shared deep-loop code. Refuse a missing model in the config parser and in the command builder. Prove it with the deep-loop suite and the bots suite, because bots use the same code.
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
- [x] Both suites print 0 failed and exit 0
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Fail-closed input check.

### Key Components
- **`parseExecutorConfig`**: refuses the config that commands and bots pass in.
- **`requireLineageModel`**: refuses a lineage that reaches the builder without the parser, by throwing `ModelRequiredError`.
- **`dispatch-iteration.cjs`**: turns that error into a usage exit.

### Data Flow
A command or a bot gives an executor config to the parser. A valid config becomes a lineage, and the builder turns the lineage into a command line.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `executor-config.ts` | Parses every executor config | update | `executor-config.vitest.ts` |
| `fanout-run.cjs` | Builds the command line | update | `fanout-run.vitest.ts` |
| `dispatch-iteration.cjs` | Runs one iteration | update | `dispatch-iteration.vitest.ts` |
| Bots `dispatch.ts` | Uses the shared parser and builder | unchanged | `posture.vitest.ts` |
| `loop.cjs review` | Records the kind and model of a hand-made dispatch | not a consumer | Read of the script |

The command `git grep -n 'PI_DEFAULT_MODEL\|OPENCODE_DEFAULT_MODEL' -- ':!specs'` finds one old changelog line only.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads who uses the two defaults. Implementation removes them, adds the refusals and corrects tests and documents. Verification runs both type checks and both suites. `tasks.md` holds the ordered work.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Parser, builder and dispatcher refusals | vitest |
| Integration | Whole deep-loop suite and whole bots suite | vitest |
| Manual | The two commands of the Measured Behavior block | node |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A setup that names its model is refused.
- **Procedure**: `git revert` the code commit.
<!-- /ANCHOR:rollback -->

---


---

