---
title: "Tasks: Rewrite the root README so every feature leads with its use cases and user value, in a plain marketing voice that follows the Human Voice Rules"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "root readme user value rewrite tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Rewrite the root README so every feature leads with its use cases and user value, in a plain marketing voice that follows the Human Voice Rules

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup
<!-- FILL: Replace the sample tasks with the real setup steps. Each task names a file and a verify command. GOOD: T001 Confirm `logs/archive/` holds 10 archives. Verify: `ls logs/archive | wc -l` prints 10. WEAK: T001 Set up the project. -->

- [ ] T001 Measure the current README with the validator and the HVR scanner (`README.md`). Verify: `hvr_scan.py README.md` prints `hard blockers: 1` and `ceiling: 94/100`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
<!-- FILL: Write one implementation task per file change. Add a `Verify:` line with the command and its expected output. GOOD: T002 Add the `--keep <n>` branch. Verify: `--keep 3` leaves 3 archives. WEAK: T002 Implement the feature. -->

- [ ] T002 Draft the use-case and user-value rewrite in the scratchpad (`README.md`). Verify: `hvr_scan.py` on the draft prints `hard blockers: 0`.
- [ ] T003 Fact-check the draft with DeepSeek V4.1 Flash high through OpenCode Go and fix each confirmed error (`README.md`). Verify: every reported error is fixed or rejected with file evidence in `implementation-summary.md`.
- [ ] T004 Copy the corrected draft over the root README (`README.md`). Verify: `git diff --stat README.md` shows one changed file.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
<!-- FILL: Write one verification task per requirement. Each one runs a command. GOOD: T003 Run both invocations. Verify: `ls logs/archive | wc -l` prints 3 and 10. WEAK: T003 Test everything. -->

- [ ] T005 Validate the new README (`README.md`). Verify: `validate_document.py README.md` prints `VALID` with no issue beyond the baseline warning.
- [ ] T006 Rescan the new README for HVR (`README.md`). Verify: `hvr_scan.py README.md` prints `hard blockers: 0` and a ceiling of at least 85.
- [ ] T007 Rewrite the Skilled v4.2.2.0 changelog in the user-value voice (`.skilled/changelog/skilled/v4.2.2.0.md`). Verify: its heading and anchor lists match the original and `hvr_scan.py` prints `hard blockers: 0`.
- [ ] T008 Rewrite the Barter v4.2.2.0 changelog in the same voice, keeping its own emphasis (`barter/ai-speckit/overlays/framework/changelog/skilled-coder/v4.2.2.0.md`). Verify: its heading and anchor lists match the original and `hvr_scan.py` prints `hard blockers: 0`.
- [ ] T009 Mirror both changelogs to their live v4.2.2.0 GitHub releases after operator approval (`.skilled/changelog/skilled/v4.2.2.0.md`). Verify: `gh release view v4.2.2.0 --json body` matches each file body.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
<!-- FILL: Keep the three completion lines and add the one artifact that proves the phase is done. GOOD: `--keep 3` leaves 3 archives and the suite passes. WEAK: Work is complete. -->

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
<!-- FILL: Name the spec and plan files. Add the decision record when the packet has one. GOOD: Specification: `spec.md`. Plan: `plan.md`. WEAK: See the other docs. -->

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



