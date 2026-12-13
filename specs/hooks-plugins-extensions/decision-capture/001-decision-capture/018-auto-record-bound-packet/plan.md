---
title: "Implementation Plan: Phase 18: auto-record-bound-packet"
description: "Add a bound-packet check to the Claude Stop hook's automatic answer record, read through the spec gate's own state reader, and prove it with two tests that fail on the old code."
trigger_phrases:
  - "auto record bound packet plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 18: auto-record-bound-packet

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
<!-- FILL: Fill the stack row and write three sentences: what changes, where, and how you will prove it. GOOD: Change one bash script. Add one `--keep <n>` option. Prove it with an archive count. WEAK: This plan describes the implementation. -->

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript |
| **Framework** | None |
| **Storage** | Gate state JSON under `.skilled/skills/.state/spec-gate/`, read only |
| **Testing** | Vitest |

### Overview
`autoRecordDecisions()` in `session-stop.ts` gains one check after it has found the single folder the tail names: the spec gate must report the session satisfied and bound to that folder. The check imports the gate core from the project tree, the same way the hook already imports the capture core, and any failure reads as not bound. Two new Vitest cases fail on the old code and pass on the new, and the runtime is rebuilt because the hook runs from `dist/`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
<!-- FILL: Turn each gate into a check a command can answer. Keep the boxes unticked until they pass. GOOD: `ls scripts/rotate-logs.sh` prints the path and `ls logs/archive | wc -l` prints 10 before the task starts. WEAK: The team agrees the plan is ready. -->

### Definition of Ready
- [x] Misfiled rows traced to `autoRecordDecisions()` and its tail scan
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `hook-session-stop.vitest.ts` reports 34 passed (34), typecheck and build exit 0
- [x] Docs updated (spec, plan, tasks, both READMEs)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
<!-- FILL: Name the pattern in three words, then list the one component that changes. Name what fails today without each component you add, or drop it. GOOD: Single script branch. The component is `scripts/rotate-logs.sh`. WEAK: Standard architecture. -->

### Pattern
Owner-read guard.

### Key Components
- **`isSessionBoundPacket()`**: reads the session's gate state through `resolveGuardPaths()` and `readGateState()` and compares the bound folder with the tail's folder. Without it the hook trusts the tail alone.

### Data Flow
Stop runs, the hook loads the pending answers, finds exactly one folder in the transcript tail and checks its `spec.md`. It then asks the gate state whether the session is bound to that folder, by its validated resolved path or its bound path. Only a match takes the save lock and writes the rows. Every other outcome returns `not_bound_packet` and leaves the answers for the nudge.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES
<!-- FILL: Point to `tasks.md` and name the three phases in one line. GOOD: Setup reads `scripts/rotate-logs.sh` and counts the archives. Implementation adds `--keep` to `scripts/rotate-logs.sh`. Verification runs `scripts/rotate-logs.sh --keep 3` and counts 3. WEAK: See tasks. -->

Setup traces the misfiled rows and captures the test baseline. Implementation binds the fixture sessions, adds the two failing cases, then adds the check. Verification runs the suite, typechecks, builds and validates this packet. The ordered tasks are in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY
<!-- FILL: Name the one command you will run and the output it must print. GOOD: `ls logs/archive | wc -l` prints 3 after `--keep 3` and 10 after a plain run. WEAK: Test it manually. -->

`npx vitest run tests/hook-session-stop.vitest.ts` from `system-spec-kit/runtime` must report 34 passed (34). The new cases are run once against the old hook source to prove they fail. The full runtime suite runs once, because the change sits in that package.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES
<!-- FILL: List each tool the change needs, or write `None`. GOOD: `bash` and `awk`. No new package. WEAK: Usual dependencies. -->

The spec-gate core's exported `resolveGuardPaths()` and `readGateState()`. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN
<!-- FILL: Name the trigger and the one command that reverts the change. GOOD: Trigger: `--keep 3` removes an archive newer than the three kept. Revert the one commit. WEAK: Roll back if needed. -->

Trigger: a session bound to the packet its tail names stops getting its answers recorded. Revert the packet's commit with `git revert` and rebuild the runtime with `npm run build`. Answers queued meanwhile stay pending, so nothing is lost.
<!-- /ANCHOR:rollback -->

---
