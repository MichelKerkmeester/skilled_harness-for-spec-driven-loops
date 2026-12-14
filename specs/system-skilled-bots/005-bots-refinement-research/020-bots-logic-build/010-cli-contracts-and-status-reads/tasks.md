---
title: "Tasks: Phase 10: cli-contracts-and-status-reads"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "cli contracts and status reads tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 10: cli-contracts-and-status-reads

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/010-cli-contracts-and-status-reads`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

The research asks who reads exit 1 before the code changes, so the survey is the first task.

- [x] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` and `cargo test --locked` print their pass counts, and `rg -n 'baseline' $P/goal.md` prints both counts. Evidence: six missing `node_modules` links added. Baselines on `4507185e285` before any change: the 33 runtime test files that load the CLI by name 1040 passed, 0 failed; 15 more files that run the CLI through the test helpers, run on an archive of the base, 181 of 184 passed, the misses being environment artifacts of the archive (`approval-ladder`, `memory` and `hub-routing` found no `specs/` or `.opencode/` in the archive and three Mistral Vibe cases of `runner` failed there; all of them pass in the worktree); typecheck exit 0; `cargo test --locked --no-fail-fast` 1311 passed, 0 failed, 1 ignored. Recorded in goal.md section 4. The whole vitest suite is not run in a builder worktree by the build brief's rule.
- [x] T002 Survey every reader of a bots exit code in command assets, hooks, the drain job and the crate, in `$P/scratch/exit-readers.md` (`.skilled/commands/bots/assets/`, `.skilled/scripts/git-hooks/`, `$C/src/`). Verify: `test -s $P/scratch/exit-readers.md` and each listed reader names file and line. Evidence: 15 readers listed with file and line. The two run workflows and the exit table they cite name codes one by one and now name 70; every other reader tests zero against non-zero or restarts on any non-zero exit, so a crash exiting 70 behaves as a crash exiting 1 did.
- [x] T003 Snapshot the human output of run, answer, enqueue, stop and schedule preview on a temp state root in `$P/scratch/human-output.txt` (`$B`). Verify: `test -s $P/scratch/human-output.txt`. Evidence: 12 calls on a throwaway world whose `SKILLED_BOTS_STATE_ROOT`, `HOME` and `XDG_STATE_HOME` sit in a temp folder the script removes; two runs of the script on the base were byte-identical.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Print a usage refusal object under --json (`$B`). Verify: `npx vitest run --no-coverage tests/cli-json-error.vitest.ts -t 'usage'` prints 0 failed and the output parses as JSON. Evidence: 5 passed, 0 failed; each case parses stdout with `JSON.parse` and checks stderr is empty.
- [x] T005 Add the internal-error exit code and its table row, adjusting any reader the survey found (`$B`, `$C/src/`). Verify: `npx vitest run --no-coverage tests/cli-json-error.vitest.ts -t 'internal'` prints 0 failed and `cargo test --locked` prints no FAILED line. Evidence: 3 passed, 0 failed; the crash case exits 70 with one stderr line where the base exited 1 (probed on the base before the change), and a throw in a timer and an unawaited rejection exit 70 too. No crate reader needed a change; `cargo test --locked --no-fail-fast` 1311 passed, 0 failed, 1 ignored, as at the base.
- [x] T006 Answer per-verb help (`$B`). Verify: `npx vitest run --no-coverage tests/cli-logic.vitest.ts -t 'verb help'` prints 0 failed. Evidence: 3 passed, 0 failed; every verb of the verb table prints its own entries.
- [x] T007 Add --json to run, answer, enqueue, stop and schedule preview (`$B`). Verify: `npx vitest run --no-coverage tests/cli-run.vitest.ts -t 'json'` prints 0 failed with one case per verb. Evidence: 6 passed, 0 failed: one case each for run, answer, enqueue, stop and schedule preview, plus the existing inbox grant row case the filter also matches.
- [x] T008 Widen the /bots:status allowlist and its docs (`$K/mode-registry.json`, `.skilled/commands/bots/status.md`). Verify: `npx vitest run --no-coverage tests/hub-routing.vitest.ts tests/command-assets.vitest.ts` prints 0 failed. Evidence: 13 passed, 0 failed (4 and 9); each added read runs plain and with `--json` and changes no file. The routing manifest was refreshed to the new policy hash and `compiled-route-manifest.cjs freshness` reads `fresh`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Compare the human output with the setup snapshot (`$P/scratch/human-output.txt`). Verify: `diff` of the two runs prints nothing. Evidence: the final run of the snapshot script and `scratch/human-output.txt` are identical under `diff`.
- [x] T010 Run the whole gates for the suites this phase touches (`$R`, `$C`). Verify: `npx vitest run --no-coverage` prints 0 failed, `cargo test --locked 2>&1 | rg -c 'test result: FAILED'` prints nothing, and `cargo clippy --locked --all-targets -- -D warnings` exits 0. Evidence: 48 targeted runtime test files, 1288 passed, 0 failed: the 33 files that load the CLI by name 1048 (base 1040, +8 new cases) and 15 more that run it through the test helpers 240. The whole runtime suite is the coordinator's merge gate by the build brief, and clippy is not rerun because the crate is untouched.
- [x] T011 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing. Evidence: every row reads Met.
- [x] T012 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-2/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0. Evidence: written in the level 2 example's shape, naming every changed file.
- [x] T013 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED`, Errors 0, Warnings 0.
- [x] T014 Close the review's asks before merge (`$B`, `$R/tests`, the short-help catalog entry, `review/review.md`). A usage object echoes only words the help uses, a crash outside main exits 70, the catalog states what per-verb help prints, and a golden-output test holds the plain output of the main verbs. Verify: `npx vitest run --no-coverage tests/cli-json-error.vitest.ts tests/cli-golden-output.vitest.ts` passes. Evidence: 8 targeted files 118 passed, 0 failed; changing one golden line fails `cli-golden-output.vitest.ts` on that call; typecheck exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] A usage error under --json is one object, a crash has its own exit, and /bots:status runs every pure read
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A `[B]` task names its blocker, and the phase cannot close until that blocker clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' $P/spec.md` prints the requirement count. Evidence: 6 REQ rows.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' $P/plan.md` prints one line. Evidence: one line, `## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The predecessor merges have landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' $P/goal.md` prints at least one line. Evidence: 001 to 006 are on `4507185e285`; goal.md section 4 holds the baselines.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Typecheck and lint pass. Verify: `npm run typecheck` exits 0 in `$R`, and `cargo fmt --check` and `cargo clippy --locked --all-targets -- -D warnings` exit 0 in `$C`. Evidence: `npm run typecheck` exit 0. The crate is untouched, so fmt and clippy are not rerun.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 $(git merge-base HEAD worktrees/679-bots-claude-code-dark-match) -- .skilled | rg -n '^\+.*(020-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the command printed nothing.
- [x] CHK-012 [P1] Error handling follows the existing `Result` and refusal-reason patterns. Verify: every new refusal reason has a test that names it. Evidence: the one new refusal reason, `usage`, is named by the cli-json-error cases; the five verbs' refusals reuse the existing refusal object, and `schedule-not-cron` and `no-live-run` are named by the cli-run cases.
- [x] CHK-013 [P1] Code follows project patterns. Verify: `npx vitest run --no-coverage tests/import-closure.vitest.ts tests/suite-shape.vitest.ts` prints 0 failed. Evidence: both files pass in the targeted run, import-closure 33 and suite-shape 4.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 to AC-007 read Met.
- [x] CHK-021 [P0] The whole suites pass. Verify: `npx vitest run --no-coverage` prints 0 failed and `cargo test --locked` prints no FAILED line. Evidence: 48 targeted runtime test files, 1288 passed, 0 failed: the 33 files that load the CLI by name 1048 (base 1040, +8 new cases) and 15 more that run it through the test helpers 240; `cargo test --locked --no-fail-fast` 1311 passed, 0 failed, 1 ignored, as at the base. The whole runtime suite is the coordinator's merge gate by the build brief.
- [x] CHK-022 [P1] Each --json output parses. Verify: the new cases call `JSON.parse` on stdout and pass. Evidence: every new `--json` case calls `JSON.parse` on its stdout or stderr line.
- [x] CHK-023 [P1] Human output is unchanged. Verify: the snapshot diff prints nothing. Evidence: `diff` printed nothing.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

This phase fixes the research's rank 15 and rank 16 findings. The class is "a refusal that is not machine-readable under --json": every refusal path is listed by `rg -n "usageExit|process.exit\(" $B`, and each one is covered by a test or named as out of scope in implementation-summary.md.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff $(git merge-base HEAD worktrees/679-bots-claude-code-dark-match) -- .skilled | rg -n -i '^\+.*(token|secret|password)'` shows no added literal value on review. Evidence: the added lines name `--token`, the secret verb and a fake `FAKE_s3cret_VALUE_0000` test value; no real value.
- [x] CHK-031 [P1] A refusal object echoes no secret argument. Verify: a test passes a fake token as an unknown option and the object does not contain it. Evidence: the cli-json-error case passes three stand-in secrets as `--token=<value>`, `--<value>`, a stray argument, the verb, a `--with` value and list part, a channel sub-verb, a help word and an `--unregister` value, and no usage object contains one. Only a value the full help names is echoed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: each Files to Change path is named in tasks.md; the crate callers row is unused because the survey found none.
- [x] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing. Evidence: CHK-011's command printed nothing.
- [x] CHK-042 [P1] help all names the internal-error code. Verify: `node $B help all` prints the new code in its exit table. Evidence: `node $B help all` prints `... 6 chat message saved and waiting for a free bot, 70 internal error`.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: the only new files are `implementation-summary.md` and the two scratch files.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find $P/scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `.gitkeep`, `exit-readers.md` and `human-output.txt`, the last two named in the summary.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 7/7 |
| P1 Items | 11 | 11/11 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->
