---
title: "Tasks: Phase 24: faster-ci-after-push"
description: "Ordered tasks for dividing two CI jobs and giving the bots git-hook harnesses their own workflow."
trigger_phrases:
  - "faster ci after push tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 24: faster-ci-after-push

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the step times and per-file times of the recent runs (`spec.md`). Verify: the Measured Behavior block of `spec.md` holds them.
- [x] T002 Find every reference to the changed jobs and the required status checks (`.github/workflows/README.md`). Verify: `gh api` on the two rulesets names one required context, the message contract.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Move the `.skilled/bin`, skill and Code Mode steps to a second job (`.github/workflows/opencode-plugin-tests.yml`). Verify: `actionlint` prints nothing for this file.
- [x] T004 Split the deep-loop job into two matrix entries (`.github/workflows/deep-loop-runtime.yml`). Verify: `npx vitest list --filesOnly` counts 11 files for `serial`, 223 for `!serial` and 234 without a project.
- [x] T005 Move the git-hook harnesses to their own workflow (`.github/workflows/bots-git-hooks.yml`). Verify: matching every tracked path against the old and new filters lists 0 lost paths and 4 that start the harness job alone.
- [x] T006 Correct the counts and cited lines (`.github/workflows/README.md`). Verify: `check_readme_references.py` and `check_derived_readme_counts.py` print `fail=0`.
- [x] T010 Move the four manifest and before-image tests to their own file (`upgrade-legacy-core-c.vitest.ts`). Verify: the two files hold 17 and 4 tests, 21 as before.
- [x] T011 Divide the CLI shards by recorded time (`helpers/weighted-shard-sequencer.ts`). Verify: `npx vitest run --project cli tests/weighted-shard-sequencer.vitest.ts` passes 4 tests.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run every step of the edited jobs once (`.github/workflows/`). Verify: each step prints `### EXIT 0`.
- [x] T008 Get the operator's answer on splitting the slowest CLI test file (`spec.md`). Verify: Open Questions in `spec.md` says `None`.
- [x] T009 Compare the first run on main with the run on `501c9c4380a` (`implementation-summary.md`). Verify: the passed, skipped and file totals are equal and each slowest job is at least 10% shorter.
- [x] T012 Run the three CLI shards with the CI command (`runtime/cli/tests/`). Verify: 213 files, none twice and none missing, 0 failed.
- [ ] T013 Compare the CLI shards on main with the run on `22899391c3a` (`implementation-summary.md`). Verify: equal totals plus the 4 new tests, slowest shard below 187 s.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The first run on main is green with equal test totals
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
<!-- FILL: Name the spec and plan files. Add the decision record when the packet has one. GOOD: Specification: `spec.md`. Plan: `plan.md`. WEAK: See the other docs. -->

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



