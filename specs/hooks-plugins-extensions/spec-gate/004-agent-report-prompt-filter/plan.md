---
title: "Implementation Plan: Keep agent reports delivered as prompts out of the spec gate"
description: "Strip <task-notification> blocks from the prompt at the top of classifyIntent() so every runtime adapter classifies only the operator's own text."
trigger_phrases:
  - "agent report prompt filter plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Keep agent reports delivered as prompts out of the spec gate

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
`classifyIntent()` in `spec-gate-core.mjs` is the one function every runtime adapter calls with prompt text, so the filter goes there: `operatorTextOf()` drops every `<task-notification>` block, and a turn left empty returns the gate's current status without a state write. Three new tests fail on the old code and pass on the new. A replay of the real reviewer notification confirms the fix outside the test fixture.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
<!-- FILL: Turn each gate into a check a command can answer. Keep the boxes unticked until they pass. GOOD: `ls scripts/rotate-logs.sh` prints the path and `ls logs/archive | wc -l` prints 10 before the task starts. WEAK: The team agrees the plan is ready. -->

### Definition of Ready
- [x] The binding traced to the notification by timestamps
- [x] Success criteria measurable
- [x] Every caller that classifies prompt text listed

### Definition of Done
- [x] All acceptance criteria met
- [x] `node --test spec-gate-core.test.mjs` reports 0 failures
- [x] Docs updated (spec, plan, tasks, decision record, README)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
<!-- FILL: Name the pattern in three words, then list the one component that changes. Name what fails today without each component you add, or drop it. GOOD: Single script branch. The component is `scripts/rotate-logs.sh`. WEAK: Standard architecture. -->

### Pattern
Input provenance filter.

### Key Components
- **`operatorTextOf()`**: removes agent-report blocks and returns any other prompt unchanged. Without it a report reaches the classifier and the answer parser.
- **`classifyIntent()` entry**: classifies only that text and returns early when nothing is left.

### Data Flow
A runtime adapter passes the prompt to `classifyIntent()`. The core strips every `<task-notification>` block, and when nothing else remains it returns the stored status with no question and no write. Otherwise the remaining operator text runs through the answer parser, the typed rebind, the classifier and the same-turn binding exactly as before.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES
<!-- FILL: Point to `tasks.md` and name the three phases in one line. GOOD: Setup reads `scripts/rotate-logs.sh` and counts the archives. Implementation adds `--keep` to `scripts/rotate-logs.sh`. Verification runs `scripts/rotate-logs.sh --keep 3` and counts 3. WEAK: See tasks. -->

Setup proves the prompt hooks ran on the notification and lists every caller that classifies prompt text. Implementation adds the three tests, confirms they fail, then adds the filter. Verification runs the suites, replays the notification and validates this packet. The ordered tasks are in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY
<!-- FILL: Name the one command you will run and the output it must print. GOOD: `ls logs/archive | wc -l` prints 3 after `--keep 3` and 10 after a plain run. WEAK: Test it manually. -->

`node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` must report 0 failures and three more passing tests. The DSH, menu parity, Vibe and OpenCode spec-gate tests and the full `system-spec-kit/runtime` suite run once, because every adapter goes through the changed function.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES
<!-- FILL: List each tool the change needs, or write `None`. GOOD: `bash` and `awk`. No new package. WEAK: Usual dependencies. -->

None.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN
<!-- FILL: Name the trigger and the one command that reverts the change. GOOD: Trigger: `--keep 3` removes an archive newer than the three kept. Revert the one commit. WEAK: Roll back if needed. -->

Trigger: an operator's typed answer stops binding, or a prompt that should open the gate stays closed. Revert the packet's commit with `git revert`. No state migration is needed, because the filter only decides which text is read.
<!-- /ANCHOR:rollback -->

---
