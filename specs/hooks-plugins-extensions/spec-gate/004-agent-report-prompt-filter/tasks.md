---
title: "Tasks: Keep agent reports delivered as prompts out of the spec gate"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "agent report prompt filter tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Keep agent reports delivered as prompts out of the spec gate

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation
<!-- FILL: Keep the prefix table and add the two shell variables this task list uses. GOOD: `R` is `scripts/rotate-logs.sh`. `A` is `logs/archive/`. WEAK: Variables are defined below. -->

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup
<!-- FILL: Replace the sample tasks with the real setup steps. Each task names a file and a verify command. GOOD: T001 Confirm `logs/archive/` holds 10 archives. Verify: `ls logs/archive | wc -l` prints 10. WEAK: T001 Set up the project. -->

- [x] T001 Prove the prompt hooks ran on the reviewer notification (session transcript). Verify: a `UserPromptSubmit` hook output at 17:04:12.781Z follows the notification at 17:04:12.117Z, and the gate state mtime is 17:04:12. [EVIDENCE: transcript entries and state mtime]
- [x] T002 Reset this session's gate state (`.skilled/skills/.state/spec-gate/`). Verify: the state file is backed up to the scratchpad and removed, and the next spec-folder answer binds a real folder. [EVIDENCE: rebound to `../003-quoted-path-self-binding/`]
- [x] T003 List every caller that classifies prompt text (runtime adapters). Verify: Claude, Codex, Cursor, Devin, OpenCode, Vibe, Pi and DSH all reach `classifyIntent()`, and no other gate function reads prompt text. [EVIDENCE: rg over adapters]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
<!-- FILL: Write one implementation task per file change. Add a `Verify:` line with the command and its expected output. GOOD: T002 Add the `--keep <n>` branch. Verify: `--keep 3` leaves 3 archives. WEAK: T002 Implement the feature. -->

- [x] T004 Add the three agent-report tests (`spec-gate-core.test.mjs`). Verify: on the old code all three print `✖`. [EVIDENCE: three failures before the fix]
- [x] T005 Add `operatorTextOf()` and use it in `classifyIntent()` (`spec-gate-core.mjs`). Verify: `rg -n 'operatorTextOf' <file>` prints the definition and the call. [EVIDENCE: git diff]
- [x] T006 Describe what the classifier reads (`hooks/lib/spec-gate/README.md`). Verify: `validate_document.py` prints 0 issues. [EVIDENCE: 0 issues]
- [x] T010 Add the inline-tag test for the round 1 review finding (`spec-gate-core.test.mjs`). Verify: on the code that matched the tag anywhere it prints `actual: 'open'`. [EVIDENCE: failed with the committed core swapped back in]
- [x] T011 Match a block only where its tag opens a line, keeping the line break (`spec-gate-core.mjs`, README). Verify: `rg -n 'AGENT_REPORT_BLOCK_REGEX = /\(\^\|\\n\)' <file>` prints one line. [EVIDENCE: git diff]
- [x] T013 Add the quoted-closing-tag test for the round 2 review finding (`spec-gate-core.test.mjs`). Verify: on the round 1 code it fails, the gate bound to the quoted folder. [EVIDENCE: committed core swapped back in]
- [x] T014 End a block only at a closing tag on a line of its own (`spec-gate-core.mjs`, README). Verify: `rg -nF '\n<\/task-notification>[ \t]*' <file>` prints the regex line. [EVIDENCE: git diff]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
<!-- FILL: Write one verification task per requirement. Each one runs a command. GOOD: T003 Run both invocations. Verify: `ls logs/archive | wc -l` prints 3 and 10. WEAK: T003 Test everything. -->

- [x] T007 Run the core suite (`spec-gate-core.test.mjs`). Verify: 159 tests, 156 pass, 0 fail, 3 skipped. [EVIDENCE: worktree run]
- [x] T008 Replay the real notification against the fixed core (`spec-gate-core.mjs`). Verify: fresh session `closed` with no state, open gate stays `open`, bound session keeps `specs/track/001-bound`. [EVIDENCE: temp-repo replay]
- [x] T009 Rerun the core suite on main after the merge (`spec-gate-core.test.mjs`). Verify: the same counts as the last worktree run, exit 0. [EVIDENCE: main at merge `09bf1c78696`: 166 tests, 163 pass, 0 fail, 3 skipped; the other spec-gate tests 102 of 102]
- [x] T012 Rerun the core suite after the review fixes (`spec-gate-core.test.mjs`). Verify: 162 tests, 159 pass, 0 fail, 3 skipped. [EVIDENCE: worktree run, exit 0]
- [x] T015 Rerun every spec-gate suite after the round 2 fixes. Verify: core 166 tests, 163 pass, 0 fail, 3 skipped; the other runtimes' spec-gate tests 88 of 88; the OpenCode plugin 14 of 14. [EVIDENCE: worktree run, exit 0]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
<!-- FILL: Keep the three completion lines and add the one artifact that proves the phase is done. GOOD: `--keep 3` leaves 3 archives and the suite passes. WEAK: Work is complete. -->

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The core suite passes in the worktree
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
<!-- FILL: Name the spec and plan files. Add the decision record when the packet has one. GOOD: Specification: `spec.md`. Plan: `plan.md`. WEAK: See the other docs. -->

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Decision record**: See `decision-record.md`
- **Related**: `../003-quoted-path-self-binding/`, which limits what the turn that opens the gate can bind
<!-- /ANCHOR:cross-refs -->

---
