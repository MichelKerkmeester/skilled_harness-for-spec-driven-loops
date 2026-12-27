---
title: "Implementation Plan: Loop, build and landing"
description: "The loop runner decides what is ready and runs the checks itself. The lead starts the workers, reads each diff and does the landings. Nothing lands on the word of a worker."
trigger_phrases:
  - "loop build and landing plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Loop, build and landing

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, JSON and one Node program |
| **Framework** | The loop runner of system-deep-loop |
| **Storage** | `loop-state.jsonl` |
| **Testing** | node --test and the loop runner |

### Overview
The loop runner decides what is ready and runs the checks itself. The lead starts the workers, reads each diff and does the landings. Nothing lands on the word of a worker.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] The operator approved the build of this phase

### Definition of Done
- [x] All acceptance criteria met Evidence: every box of `goal.md` is ticked.
- [x] `loop.cjs status` prints `"stop":"done"` and no open item Evidence: `scratch/loop-status.txt` prints `"stop":"done"` with 18 of 18 steps and no open item, saved on 2026-12-27 before these boxes were ticked.
- [x] Docs updated (spec/plan/tasks) Evidence: `spec.md`, `plan.md`, `tasks.md` and `implementation-summary.md` state the same on 2026-12-27.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A graph of steps with one checker.

### Key Components
- **`loop.md`**: the steps, what each waits for and the command that proves it
- **`items.json`**: what a work order may touch and must show, so the checker holds no knowledge of a phase
- **`check-item.cjs`**: new, because a test run alone cannot show that a test would fail without the change

### Data Flow
Copy, build, review, land, trial and whole suite. A failed step goes back to its worker with the printed reason.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup writes the contract, tests the checker and has it judged. Implementation runs the rounds. Verification reads the final status and closes the phases with their evidence.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The checker against small copies with planted faults | `node --test` |
| Review | Can each landing check fail? | A second model |
| Loop | Every step | `loop.cjs record --run` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The loop runner | Internal | Green | The work goes on by hand with the same checker |
| OpenCode Go | External | Green | The workers wait |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A landed change is wrong
- **Procedure**: Take the row back with `loop.cjs rollback` and revert the commit of that work order
<!-- /ANCHOR:rollback -->
