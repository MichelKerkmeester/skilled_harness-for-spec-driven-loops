---
title: "Tasks: Phase 5: listener-health-and-retention"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "listener health and retention tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: listener-health-and-retention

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

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/005-listener-health-and-retention`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

The job render change affects installed listeners only on their next install, so setup records today's renders to compare.

- [ ] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` and `cargo test --locked` print their pass counts, and `rg -n 'baseline' $P/goal.md` prints both counts.
- [ ] T002 Record today's rendered listener plist and unit in `$P/scratch/listener-renders.txt` (`$L/plist-render.ts`, `$L/systemd-render.ts`). Verify: `rg -c 'KeepAlive|Restart=' $P/scratch/listener-renders.txt` prints a number above 1.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Write the listener health file on every poll and connect (`$L/state-root.ts`, `$L/channel-telegram.ts`, `$L/channel-slack.ts`, `$L/channel-signal.ts`). Verify: `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t 'health'` prints 0 failed.
- [ ] T004 Derive the four listener states (`$L/status.ts`). Verify: `npx vitest run --no-coverage tests/status.vitest.ts -t 'listener'` prints 0 failed with one case per state.
- [ ] T005 Restart listener jobs on failure only (`$L/installer.ts`, `$L/plist-render.ts`, `$L/systemd-render.ts`). Verify: `npx vitest run --no-coverage tests/installer.vitest.ts tests/systemd-backend.vitest.ts` prints 0 failed with SuccessfulExit false and Restart=on-failure.
- [ ] T006 Flag unhealthy listeners in /doctor:bots and the screen health line (`.skilled/commands/doctor/bots.md`, `$C/src/state/health.rs`). Verify: `cargo test --locked --lib health` prints 0 failed and `npx vitest run --no-coverage tests/command-assets.vitest.ts` prints 0 failed.
- [ ] T007 Cap agent logs in the retention pass (`$L/status-index.ts`). Verify: `npx vitest run --no-coverage tests/status-index.vitest.ts -t 'agent log'` prints 0 failed with an over-cap log trimmed.
- [ ] T008 Add channels.conversationDays and prune in the retention pass (`$L/repo-config.ts`, `$L/status-index.ts`, `$L/conversation.ts`). Verify: `npx vitest run --no-coverage tests/status-index.vitest.ts -t 'conversation'` prints 0 failed with 0 keeping all.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Re-render the listener jobs and compare with setup (`$P/scratch/listener-renders.txt`). Verify: the new render differs only in the restart lines.
- [ ] T010 Run the whole gates for the suites this phase touches (`$R`, `$C`). Verify: `npx vitest run --no-coverage` prints 0 failed, `cargo test --locked 2>&1 | rg -c 'test result: FAILED'` prints nothing, and `cargo clippy --locked --all-targets -- -D warnings` exits 0.
- [ ] T011 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing.
- [ ] T012 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-2/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0.
- [ ] T013 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] Status shows degraded and credential-rejected, logs and conversations are trimmed by a status read, and both suites pass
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

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' $P/spec.md` prints the requirement count.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' $P/plan.md` prints one line.
- [ ] CHK-003 [P1] The predecessor merges have landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' $P/goal.md` prints at least one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Typecheck and lint pass. Verify: `npm run typecheck` exits 0 in `$R`, and `cargo fmt --check` and `cargo clippy --locked --all-targets -- -D warnings` exit 0 in `$C`.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 $(git merge-base HEAD worktrees/679-bots-claude-code-dark-match) -- .skilled | rg -n '^\+.*(020-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
- [ ] CHK-012 [P1] Error handling follows the existing `Result` and refusal-reason patterns. Verify: every new refusal reason has a test that names it.
- [ ] CHK-013 [P1] Code follows project patterns. Verify: `npx vitest run --no-coverage tests/import-closure.vitest.ts tests/suite-shape.vitest.ts` prints 0 failed.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The whole suites pass. Verify: `npx vitest run --no-coverage` prints 0 failed and `cargo test --locked` prints no FAILED line.
- [ ] CHK-022 [P1] No test sleeps for a real poll interval. Verify: `rg -n 'setTimeout\(.*[0-9]{4}' $R/tests/status*.vitest.ts` prints nothing new.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

This phase fixes the research's rank 6 and rank 13 findings. The class is "state that grows or goes stale with no reader": the same class covers needs-you items (already pruned) and seen markers (kept on purpose). Every file under the identity state root that grows is listed by `rg -n "join\(.*base" $L/state-root.ts`, and the summary names each one with its retention rule.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff $(git merge-base HEAD worktrees/679-bots-claude-code-dark-match) -- .skilled | rg -n -i '^\+.*(token|secret|password)'` shows no added literal value on review.
- [ ] CHK-031 [P1] Trimmed logs and pruned transcripts are removed, not moved. Verify: `npx vitest run --no-coverage tests/status-index.vitest.ts -t 'retention'` asserts the removed bytes are gone.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing.
- [ ] CHK-042 [P1] The bot template or setup docs name channels.conversationDays and its default. Verify: `rg -n 'conversationDays' $K` prints at least two lines.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find $P/scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 0/7 |
| P1 Items | 10 | 0/10 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not yet verified, planned 2026-12-12
<!-- /ANCHOR:summary -->
