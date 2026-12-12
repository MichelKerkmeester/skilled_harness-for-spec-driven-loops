---
title: "Tasks: Phase 12: grants-and-secrets"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "grants and secrets tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 12: grants-and-secrets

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

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/012-grants-and-secrets`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

The research asks for a short design note before each wave 4 item, so the ADRs come first.

- [ ] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count.
- [ ] T002 Write ADR-001 (grant target and history), ADR-002 (secrets model, keychain, encoded matching) and ADR-003 (stranger cooldown) (`$P/decision-record.md`). Verify: `rg -c '^### ADR-00[123]' $P/decision-record.md` prints 3.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Add an optional grant target and check it before a grant answers (`$L/state-root.ts`, `$L/answer.ts`, `$L/runner.ts`, `$B`). Verify: `npx vitest run --no-coverage tests/answer.vitest.ts -t 'target'` prints 0 failed with a matching and a non-matching send.
- [ ] T004 Append grant events to the history file and show them (`$L/state-root.ts`, `$B`). Verify: `npx vitest run --no-coverage tests/state-root.vitest.ts -t 'history'` prints 0 failed with issue, replace and revoke lines.
- [ ] T005 Match base64, hex and URL-encoded stored values and prefer the keychain for new values (`$L/secret-matcher.ts`, `$L/secrets.ts`). Verify: `npx vitest run --no-coverage tests/secret-matcher.vitest.ts -t 'encoded'` prints 0 failed.
- [ ] T006 Write the same-user secrets model page (`$K/skilled-bot-execution/references/`). Verify: `rg -n 'same OS user' $K/skilled-bot-execution/references` prints at least one line and the page marks the sandbox defaults UNKNOWN.
- [ ] T007 Count refusals per actor and reply once per cooldown (`$L/channel-approval.ts`). Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t 'cooldown'` prints 0 failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Run the approval and channel suites together (`$R/tests/`). Verify: `npx vitest run --no-coverage tests/approval-ladder.vitest.ts tests/runner.vitest.ts tests/channel-approval.vitest.ts` prints 0 failed.
- [ ] T009 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0.
- [ ] T010 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing.
- [ ] T011 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-2/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0.
- [ ] T012 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] Narrowed grants, a grant history, encoded matching and the stranger cooldown each pass their tests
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

- [ ] CHK-010 [P0] Typecheck and lint pass. Verify: `npm run typecheck` exits 0 in `$R`.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 $(git merge-base HEAD worktrees/679-bots-claude-code-dark-match) -- .skilled | rg -n '^\+.*(020-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
- [ ] CHK-012 [P1] Error handling follows the existing `Result` and refusal-reason patterns. Verify: every new refusal reason has a test that names it.
- [ ] CHK-013 [P1] Code follows project patterns. Verify: `npx vitest run --no-coverage tests/import-closure.vitest.ts tests/suite-shape.vitest.ts` prints 0 failed.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The whole suites pass. Verify: `npx vitest run --no-coverage` prints 0 failed.
- [ ] CHK-022 [P1] The encoded matcher has a false-positive case. Verify: a test with a short value that is not a secret passes unflagged.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

This phase fixes the research's ranks 19, 20 and 27. The class for rank 20 is "a stored value leaving in a form the matcher does not know": every place output leaves the runtime is listed by `rg -n "secretMatch|matchSecrets" $L`, and each one uses the widened matcher.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff $(git merge-base HEAD worktrees/679-bots-claude-code-dark-match) -- .skilled | rg -n -i '^\+.*(token|secret|password)'` shows no added literal value on review.
- [ ] CHK-031 [P0] A target check fails closed. Verify: a test with an action whose target cannot be read asks.
- [ ] CHK-032 [P1] The history file holds no secret. Verify: a test greps the history file for each stored value and finds none.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing.
- [ ] CHK-042 [P1] The secrets page states the UNKNOWN sandbox defaults and the operator probe that settles them. Verify: `rg -n UNKNOWN` on the page prints a line.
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
| P0 Items | 8 | 0/8 |
| P1 Items | 10 | 0/10 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not yet verified, planned 2026-12-12
<!-- /ANCHOR:summary -->
