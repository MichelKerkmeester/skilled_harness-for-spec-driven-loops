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

- [ ] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` and `cargo test --locked` print their pass counts, and `rg -n 'baseline' $P/goal.md` prints both counts.
- [ ] T002 Survey every reader of a bots exit code in command assets, hooks, the drain job and the crate, in `$P/scratch/exit-readers.md` (`.skilled/commands/bots/assets/`, `.skilled/scripts/git-hooks/`, `$C/src/`). Verify: `test -s $P/scratch/exit-readers.md` and each listed reader names file and line.
- [ ] T003 Snapshot the human output of run, answer, enqueue, stop and schedule preview on a temp state root in `$P/scratch/human-output.txt` (`$B`). Verify: `test -s $P/scratch/human-output.txt`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Print a usage refusal object under --json (`$B`). Verify: `npx vitest run --no-coverage tests/cli-json-error.vitest.ts -t 'usage'` prints 0 failed and the output parses as JSON.
- [ ] T005 Add the internal-error exit code and its table row, adjusting any reader the survey found (`$B`, `$C/src/`). Verify: `npx vitest run --no-coverage tests/cli-json-error.vitest.ts -t 'internal'` prints 0 failed and `cargo test --locked` prints no FAILED line.
- [ ] T006 Answer per-verb help (`$B`). Verify: `npx vitest run --no-coverage tests/cli-logic.vitest.ts -t 'verb help'` prints 0 failed.
- [ ] T007 Add --json to run, answer, enqueue, stop and schedule preview (`$B`). Verify: `npx vitest run --no-coverage tests/cli-run.vitest.ts -t 'json'` prints 0 failed with one case per verb.
- [ ] T008 Widen the /bots:status allowlist and its docs (`$K/mode-registry.json`, `.skilled/commands/bots/status.md`). Verify: `npx vitest run --no-coverage tests/hub-routing.vitest.ts tests/command-assets.vitest.ts` prints 0 failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Compare the human output with the setup snapshot (`$P/scratch/human-output.txt`). Verify: `diff` of the two runs prints nothing.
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
- [ ] A usage error under --json is one object, a crash has its own exit, and /bots:status runs every pure read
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
- [ ] CHK-022 [P1] Each --json output parses. Verify: the new cases call `JSON.parse` on stdout and pass.
- [ ] CHK-023 [P1] Human output is unchanged. Verify: the snapshot diff prints nothing.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

This phase fixes the research's rank 15 and rank 16 findings. The class is "a refusal that is not machine-readable under --json": every refusal path is listed by `rg -n "usageExit|process.exit\(" $B`, and each one is covered by a test or named as out of scope in implementation-summary.md.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff $(git merge-base HEAD worktrees/679-bots-claude-code-dark-match) -- .skilled | rg -n -i '^\+.*(token|secret|password)'` shows no added literal value on review.
- [ ] CHK-031 [P1] A refusal object echoes no secret argument. Verify: a test passes a fake token as an unknown option and the object does not contain it.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing.
- [ ] CHK-042 [P1] help all names the internal-error code. Verify: `node $B help all` prints the new code in its exit table.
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
| P1 Items | 11 | 0/11 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not yet verified, planned 2026-12-12
<!-- /ANCHOR:summary -->
