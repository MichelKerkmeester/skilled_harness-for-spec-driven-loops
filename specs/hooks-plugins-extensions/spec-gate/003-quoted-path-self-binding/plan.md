---
title: "Implementation Plan: Bind on the same turn only to a spec folder the prompt names alone and that exists"
description: "Add two conditions at the same-turn self-binding call site in the spec-gate core and prove each with a test that fails on the old code."
trigger_phrases:
  - "quoted path self binding plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Bind on the same turn only to a spec folder the prompt names alone and that exists

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
<!-- FILL: Fill the stack row and write three sentences: what changes, where, and how you will prove it. GOOD: Change one bash script. Add one `--keep <n>` option. Prove it with an archive count. WEAK: This plan describes the implementation. -->

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript (ESM) |
| **Framework** | None |
| **Storage** | Gate state JSON under `.skilled/skills/.state/spec-gate/` |
| **Testing** | `node --test` |

### Overview
The self-binding branch of `classifyIntent()` in `spec-gate-core.mjs` gains two conditions: the prompt names at most one distinct spec path, and the accepted folder exists as a directory. Two new tests in `spec-gate-core.test.mjs` fail on the old code and pass on the new. A replay of the real reviewer notification confirms the fix outside the test fixture.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
<!-- FILL: Turn each gate into a check a command can answer. Keep the boxes unticked until they pass. GOOD: `ls scripts/rotate-logs.sh` prints the path and `ls logs/archive | wc -l` prints 10 before the task starts. WEAK: The team agrees the plan is ready. -->

### Definition of Ready
- [x] Problem reproduced on current main with the real notification text
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `node --test spec-gate-core.test.mjs` reports 0 failures
- [x] Docs updated (spec, plan, tasks, README)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
<!-- FILL: Name the pattern in three words, then list the one component that changes. Name what fails today without each component you add, or drop it. GOOD: Single script branch. The component is `scripts/rotate-logs.sh`. WEAK: Standard architecture. -->

### Pattern
Call-site guard.

### Key Components
- **`classifyIntent()` self-binding branch**: the only place a gate-opening prompt binds itself. Without the guard a quoted path binds a fresh session.

### Data Flow
A prompt opens the gate, `extractSpecFolderCandidate()` picks a candidate, and `acceptPriorAnswerBinding()` validates it. The guard then requires one distinct spec path in the prompt and an existing resolved folder before the state is written as satisfied. Otherwise the gate stays open and the question goes out.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES
<!-- FILL: Point to `tasks.md` and name the three phases in one line. GOOD: Setup reads `scripts/rotate-logs.sh` and counts the archives. Implementation adds `--keep` to `scripts/rotate-logs.sh`. Verification runs `scripts/rotate-logs.sh --keep 3` and counts 3. WEAK: See tasks. -->

Setup reproduces the binding with the real notification and captures the test baseline. Implementation adds the two tests, confirms they fail, then adds the guard. Verification runs the suite, replays the notification and validates this packet. The ordered tasks are in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY
<!-- FILL: Name the one command you will run and the output it must print. GOOD: `ls logs/archive | wc -l` prints 3 after `--keep 3` and 10 after a plain run. WEAK: Test it manually. -->

`node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` must report 0 failures and two more passing tests than the baseline. The full `system-spec-kit/runtime` suite runs once, because the change sits in that package.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES
<!-- FILL: List each tool the change needs, or write `None`. GOOD: `bash` and `awk`. No new package. WEAK: Usual dependencies. -->

None. The guard reuses `SPEC_PATH_GLOBAL_REGEX` and `directoryExists()`, both already in the core.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN
<!-- FILL: Name the trigger and the one command that reverts the change. GOOD: Trigger: `--keep 3` removes an archive newer than the three kept. Revert the one commit. WEAK: Roll back if needed. -->

Trigger: a session that names one existing folder alone is asked instead of bound. Revert the packet's commit with `git revert`. No state migration is needed, because the change only decides whether a new binding is written.
<!-- /ANCHOR:rollback -->

---
