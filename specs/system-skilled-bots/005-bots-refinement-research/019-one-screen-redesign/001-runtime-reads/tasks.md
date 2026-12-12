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

- [ ] T001 Record the baselines and the fixture repo path (`$C`, `$R`). Verify: `cargo test --locked --no-fail-fast` prints 1350 passed, 0 failed, 1 ignored, `npx vitest run --no-coverage` prints 1975 passed, and both lines are in `goal.md` section 4.
- [ ] T002 Read the activity snapshot depth per bot (`$L/status-index.ts`). Verify: `rg -n 'limit|slice|MAX' $L/status-index.ts` names the cap, and the number is written in `goal.md` section 4.
- [ ] T003 Time today's combined read on the fixture repo (`$B`). Verify: `time node $B inbox --json --with status,activity,routines --repo <fixture>` prints a real time, recorded in `goal.md`.
- [ ] T004 Save the four old reads' output on the fixture repo (`scratch/before/`). Verify: `ls scratch/before | wc -l` prints 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T005 Add the one-bot-once reduction (`$L/board.ts`). Verify: `npx vitest run tests/board.vitest.ts` prints 0 failed, with a case where a bot with a cron fire, a queued run and an open item appears once, in Needs you.
- [ ] T006 Add the per-bot timeline join (`$L/timeline.ts`). Verify: `npx vitest run tests/timeline.vitest.ts` prints 0 failed, with a case where a transcript line holding `(item <id>)` and that inbox item yield one `item` entry.
- [ ] T007 Wire `list` and `show` into `VERB_SPECS`, usage and `LIGHT_VERBS` (`$B`). Verify: `node $B list --json --repo <fixture>` exits 0, and `node $B show nobody --json; echo $?` prints 2.
- [ ] T008 Lift the `--with takes no --all` refusal and emit `answer` on answered rows (`$B`). Verify: `node $B inbox --json --all --with status --repo <fixture>; echo $?` prints 0 and the JSON holds an `answer` key on an answered row.
- [ ] T009 Add `answer`, `BoardPayload` and `TimelinePayload` to the crate model (`$C/src/model.rs`). Verify: `cargo test --locked --lib model` prints 0 failed, with a fixture document that has and one that lacks `answer`.
- [ ] T010 Add the argv builders for `list` and `show` (`$C/src/cli/argv.rs`). Verify: `cargo test --locked --test cli_client` prints 0 failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T011 Compare the four old reads with the saved output (`scratch/before/`). Verify: `diff` of each saved file and a fresh run exits 0 four times.
- [ ] T012 Time the new board read (`$B`). Verify: `time node $B list --json --repo <fixture>` is at most 120% of the T003 time.
- [ ] T013 Run the whole gates (`$C`, `$R`). Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, `npx vitest run --no-coverage` prints 0 failed, and `cargo clippy --locked --all-targets -- -D warnings` exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `node $B list --json` and `node $B show <bot> --json` print valid JSON on the fixture repo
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

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line.
- [ ] CHK-003 [P1] The predecessor phase has landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Format and lint pass. Verify: `cargo fmt --check` exits 0 and `cargo clippy --locked --all-targets -- -D warnings` exits 0 in `$C`.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff --cached -U0 | rg -n '^\+.*(019-|[Pp]hase [0-9]|T0[0-9]{2})'` prints nothing.
- [ ] CHK-012 [P1] Error handling follows the existing `Remote<T>` and exit-code patterns. Verify: code review of the diff names no new error path without a test.
- [ ] CHK-013 [P1] Code follows project patterns: glyphs and colours only in the sheet. Verify: `cargo test --locked --test architecture` prints `0 failed`.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The whole Rust and runtime suites pass. Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, and `npx vitest run --no-coverage` prints 0 failed.
- [ ] CHK-022 [P1] Edge cases tested: no bots, an unknown bot id and a failed transcript. Verify: the board and timeline vitest files hold one case each and print 0 failed.
- [ ] CHK-023 [P1] Old reads unchanged. Verify: T011's four `diff` runs exit 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff --cached | rg -n -i 'token|secret|password'` prints no added value.
- [ ] CHK-031 [P0] Input validation: an unknown bot id or a bad flag exits 2 before any read. Verify: `node $B show nobody --json; echo $?` prints 2.
- [ ] CHK-032 [P1] Auth/authz: N/A, the reads touch no access path and the new verbs sit in `CHILD_REFUSED_VERBS` where they write.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 0/8 |
| P1 Items | 10 | 0/10 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not yet verified, planned 2026-12-12
<!-- /ANCHOR:summary -->

---
