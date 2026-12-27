---
title: "Implementation Plan: Build a message to a running bot"
description: "The first version of the plan of phase 006 for Pi. One verb and one control file and the RPC transform and the settled watcher and the fallback enqueue."
trigger_phrases:
  - "build message to running bot plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Build a message to a running bot

---

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript and Node |
| **Framework** | The bots runtime and the audited runner of the deep-loop runtime. No new npm package |
| **Storage** | One steer request file beside each lease |
| **Testing** | vitest with a stand-in Pi program on a temp PATH |

### Overview
The first version of the plan of phase 006 for Pi. One verb and one control file and the RPC transform and the settled watcher and the fallback enqueue.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented Evidence: `spec.md` holds the problem and the scope.
- [x] Success criteria measurable Evidence: `spec.md` and `acceptance-criteria.md` name them with a check each.
- [x] Dependencies identified Evidence: section 6 of this file names them.
- [x] The operator approved the build of this phase on 2026-12-26 with "Build both (Recommended)" Evidence: the approval is quoted in this line.

### Definition of Done
- [x] All acceptance criteria met Evidence: all ten rows of `acceptance-criteria.md` read Met.
- [x] The batch run of tests at the end passes on the merged tree Evidence: commit 815baa40888 passed 6563 tests on the Mac and 6547 on Linux, 0 failed, `specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/scratch/final-batch.txt`.
- [x] Docs updated (spec/plan/tasks) Evidence: `spec.md`, `plan.md`, `tasks.md` and `implementation-summary.md` state the same on 2026-12-27.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
The stop request shape mirrored for steer lines. Dispatch owns the stdin holder. The runner polls and enqueues fallbacks.

### Key Components
- **The steer file**: one line per pending message beside the lease
- **The holder**: the write and close functions dispatch registers for one run
- **The watcher**: response attribution and the settled close signal in dispatch

### Data Flow
The verb appends the prepared human message and writes the steer line. The runner forwards each line through the holder. Pi answers on stdout. The watcher credits a delivered steer only from a later user start. The runner enqueues a fallback for every id without a delivered record.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

- **Audited runner**: the keep input open flag changes stdin ownership for opt-in callers only.
- **Dispatch and run steps**: the RPC transform and the line helpers and the watcher carry the Pi shape.
- **Run control and runner**: the steer file and the poll before the early return and the fallback enqueue carry the control path.
- **CLI**: the verb spec and both usage lines and the golden fixture and the CLI-only record carry the surface.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the plan and names the stand-in cases. Implementation builds the audited runner flag and the transform and the watcher and run control and the runner poll and the verb in that order. Verification runs the type check and the targeted suites in the one batch at the end.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Stand-in dispatch | Argument transform and steer and follow-up and settled race and bound | vitest with a temp PATH program |
| Runner and run control | Holder race and fallback shape and secret refusal | vitest |
| CLI | Verb parse and child refusal and secret refusal and selection and help loops | vitest |

The operator word of 2026-12-26 holds for this phase. Tests run once at the end in one batch. No test calls a model and no test runs a real CLI.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The plan of phase 006 | Internal | Green | No settled Pi mechanism for the transform |
| The build of phase 008 | Internal | Green, landed in the same commit | Runner and dispatch files move under this build |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A steered run loses its audit trail or its final answer
- **Procedure**: Revert the phase commits and print mode runs stay untouched by the revert
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

- The audited runner flag first.
- The transform and watcher after the flag.
- Run control and the runner poll after the holder exists.
- The verb last because it writes lines the poll must already read.
<!-- /ANCHOR:phase-deps -->
