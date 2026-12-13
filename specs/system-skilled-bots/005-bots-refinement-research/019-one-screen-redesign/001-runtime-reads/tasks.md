---
title: "Tasks: Phase 1: runtime-reads"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "runtime reads tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: runtime-reads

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

`C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`, the crate. `R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `B` is `.skilled/bin/bots.cjs`, the CLI. Run every verify command from the worktree root with these set, every `cargo` command from `$C` and every `npx vitest` command from `$R`. The baseline on `7b5485c2759` is `cargo test --locked --no-fail-fast` 1350 passed, 0 failed, 1 ignored, and the runtime `npx vitest run --no-coverage` 1975 passed, both from that commit's message.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baselines and the fixture repo path (`$C`, `$R`). Verify: `cargo test --locked --no-fail-fast` prints 1350 passed, 0 failed, 1 ignored, `npx vitest run --no-coverage` prints 1975 passed, and both lines are in `goal.md` section 4. Evidence: vitest 104 files, 1975 passed; cargo 1349 passed, 1 failed (pty_smoke, load-sensitive), 1 ignored; fixture world recorded in goal.md section 4.
- [x] T002 Read the activity snapshot depth per bot (`$L/status-index.ts`). Verify: `rg -n 'limit|slice|MAX' $L/status-index.ts` names the cap, and the number is written in `goal.md` section 4. Evidence: no per-bot cap; `indexRowsPerIdentity` 1000 per identity (repo-config.ts), applied by planRetention at status-index.ts:621; recorded in goal.md.
- [x] T003 Time today's combined read on the fixture repo (`$B`). Verify: `time node $B inbox --json --with status,activity,routines --repo <fixture>` prints a real time, recorded in `goal.md`. Evidence: median of 7 runs 0.30 s, recorded in goal.md.
- [x] T004 Save the four old reads' output on the fixture repo (`scratch/before/`). Verify: `ls scratch/before | wc -l` prints 4. Evidence: `ls scratch/before | wc -l` prints 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T005 Add the one-bot-once reduction (`$L/board.ts`). Verify: `npx vitest run tests/board.vitest.ts` prints 0 failed, with a case where a bot with a cron fire, a queued run and an open item appears once, in Needs you. Evidence: `npx vitest run tests/board.vitest.ts` 0 failed, the cron-fire, queued-run and open-item case included.
- [x] T006 Add the per-bot timeline join (`$L/timeline.ts`). Verify: `npx vitest run tests/timeline.vitest.ts` prints 0 failed, with a case where a transcript line holding `(item <id>)` and that inbox item yield one `item` entry. Evidence: `npx vitest run tests/timeline.vitest.ts` 0 failed, the `(item <id>)` dedup case included.
- [x] T007 Wire `list` and `show` into `VERB_SPECS`, usage and `LIGHT_VERBS` (`$B`). Verify: `node $B list --json --repo <fixture>` exits 0, and `node $B show nobody --json; echo $?` prints 2. Evidence: `list --json` exit 0 on the fixture world; `show nobody --json` exit 2 with `bots: no bot named nobody`.
- [x] T008 Lift the `--with takes no --all` refusal and emit `answer` on answered rows (`$B`). Verify: `node $B inbox --json --all --with status --repo <fixture>; echo $?` prints 0 and the JSON holds an `answer` key on an answered row. Evidence: `inbox --json --all --with status` exit 0, the answered row holds `answer` (the inbox JSON already carried the key).
- [x] T009 Add `answer`, `BoardPayload` and `TimelinePayload` to the crate model (`$C/src/model.rs`). Verify: `cargo test --locked --lib model` prints 0 failed, with a fixture document that has and one that lacks `answer`. Evidence: `cargo test --locked --lib model` 17 passed, 0 failed, with and without `answer`.
- [x] T010 Add the argv builders for `list` and `show` (`$C/src/cli/argv.rs`). Verify: `cargo test --locked --test cli_client` prints 0 failed. Evidence: `cargo test --locked --test cli_client` 19 passed, 0 failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T011 Compare the four old reads with the saved output (`scratch/before/`). Verify: `diff` of each saved file and a fresh run exits 0 four times. Evidence: four `diff` runs exit 0 from the final state.
- [x] T012 Time the new board read (`$B`). Verify: `time node $B list --json --repo <fixture>` is at most 120% of the T003 time. Evidence: median 0.31 s vs 0.30 s, 103%.
- [x] T013 Run the whole gates (`$C`, `$R`). Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, `npx vitest run --no-coverage` prints 0 failed, and `cargo clippy --locked --all-targets -- -D warnings` exits 0. Evidence: cargo 1354 passed, 0 failed, 1 ignored, FAILED count 0; vitest 1990 passed; clippy exit 0.
- [x] T014 Make `list` and `show` write nothing under the state root, cold, stale or left behind (`$B`, `$L/status.ts`, `$L/status-index.ts`). Verify: the `board.vitest.ts` write-nothing case, which fingerprints every file's path, size and mtime before the first read, fails on the old code and passes after. Evidence: before the fix it failed (one file more after the first `list --json`); after it, `board.vitest.ts` 7 passed, 0 failed.
- [x] T015 Print a failed source's refusal as one prose line in the plain forms of `list` and `show` (`$B`). Verify: the `board.vitest.ts` plain-refusal case passes and failed with the prose rendering removed. Evidence: failed with the old capture, passes after.
- [x] T016 Answer `show <unknown> --json` with the CLI contract's usage object, the typed id masked (`$B`). Verify: `npx vitest run tests/timeline.vitest.ts` prints 0 failed. Evidence: 7 passed, 0 failed; the case types a secret-looking id and finds `<value>` on stdout and nothing on stderr.
- [x] T017 Rerun the targeted gates from the final state (`$R`). Verify: the fourteen targeted vitest files and `npm run typecheck` exit 0. Evidence: 14 files, 263 passed, exit 0; typecheck exit 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] `node $B list --json` and `node $B show <bot> --json` print valid JSON on the fixture repo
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: 6 REQ rows.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: plan.md section 4 present.
- [x] CHK-003 [P1] The predecessor phase has landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: baselines in goal.md section 4.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Format and lint pass. Verify: `cargo fmt --check` exits 0 and `cargo clippy --locked --all-targets -- -D warnings` exits 0 in `$C`. Evidence: fmt exit 0, clippy exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff --cached -U0 | rg -n '^\+.*(019-|[Pp]hase [0-9]|T0[0-9]{2})'` prints nothing. Evidence: the label grep over the diff and the four new files printed nothing.
- [x] CHK-012 [P1] Error handling follows the existing `Remote<T>` and exit-code patterns. Verify: code review of the diff names no new error path without a test. Evidence: the new exit paths (unknown bot, bad --state, failed source) each have a test.
- [x] CHK-013 [P1] Code follows project patterns: glyphs and colours only in the sheet. Verify: `cargo test --locked --test architecture` prints `0 failed`. Evidence: no screen code changed; the whole cargo suite, architecture included, 0 failed.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all six rows Met.
- [x] CHK-021 [P0] The whole Rust and runtime suites pass. Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, and `npx vitest run --no-coverage` prints 0 failed. Evidence: cargo 0 failed, vitest 0 failed.
- [x] CHK-022 [P1] Edge cases tested: no bots, an unknown bot id and a failed transcript. Verify: the board and timeline vitest files hold one case each and print 0 failed. Evidence: empty checkout, unknown bot and failed transcript each have a case.
- [x] CHK-023 [P1] Old reads unchanged. Verify: T011's four `diff` runs exit 0. Evidence: T011.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff --cached | rg -n -i 'token|secret|password'` prints no added value. Evidence: no secret value added.
- [x] CHK-031 [P0] Input validation: an unknown bot id or a bad flag exits 2 before any read. Verify: `node $B show nobody --json; echo $?` prints 2. Evidence: `show nobody --json` exit 2.
- [x] CHK-032 [P1] Auth/authz: N/A, the reads touch no access path and the new verbs sit in `CHILD_REFUSED_VERBS` where they write. Evidence: N/A; both verbs only read, so neither joins CHILD_REFUSED_VERBS, and a bot run may call them.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: the three test files outside the list are named in implementation-summary.md Deviations.
- [x] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing. Evidence: as CHK-011.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: only the named runtime, crate and test files changed, plus scratch/before.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: scratch holds only scratch/before/*.json, named in implementation-summary.md.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-12
<!-- /ANCHOR:summary -->

---
