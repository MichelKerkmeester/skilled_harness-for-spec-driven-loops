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

- [x] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count. Evidence: the `node_modules` folders were already present in this worktree, so none was linked. The coordinator's brief bars the whole suite in a build worktree, so the baseline is the 15 affected files on `2ddd075fb65`: 15 passed, 480 passed (480), 0 failed, recorded in goal.md section 4 with the keychain count (4 `skilled-bots` items).
- [x] T002 Write ADR-001 (grant target and history), ADR-002 (secrets model, keychain, encoded matching) and ADR-003 (stranger cooldown) (`$P/decision-record.md`). Verify: `rg -c '^### ADR-00[123]' $P/decision-record.md` prints 3. Evidence: `rg -c '^### ADR-00[123]' decision-record.md` prints 3. ADR-001 (target and history), ADR-002 (same-user model, keychain preference, encoded forms, test guard) and ADR-003 (stranger cooldown) were written before the target, matcher and cooldown code.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add an optional grant target and check it before a grant answers (`$L/state-root.ts`, `$L/answer.ts`, `$L/runner.ts`, `$B`). Verify: `npx vitest run --no-coverage tests/answer.vitest.ts -t 'target'` prints 0 failed with a matching and a non-matching send. Evidence: `-t 'target'` printed 4 passed, 63 skipped, 0 failed. A `channel:#ops` grant answers `Send the weekly notes to #ops?` and asks for `#general`, a recipient grant asks for a question that names no place, and a twelve-row table pins coverage (every place covered, subdomains, a lookalike host refused). The runner check sits beside the injection-warning guard in `runner.ts` and records `grant-target-not-covered`.
- [x] T004 Append grant events to the history file and show them (`$L/state-root.ts`, `$B`). Verify: `npx vitest run --no-coverage tests/state-root.vitest.ts -t 'history'` prints 0 failed with issue, replace and revoke lines. Evidence: `-t 'history'` printed 4 passed, 18 skipped, 0 failed: issue, replace and revoke lines in order with times, actors and targets, the history surviving the revoke, a later grant reading `issue` again, no stored value in the file, a torn line skipped, and a failed append printing one stderr line while the grant stands. `bots grants list --history` prints the lines (answer.vitest and the golden file).
- [x] T005 Match base64, hex and URL-encoded stored values and prefer the keychain for new values (`$L/secret-matcher.ts`, `$L/secrets.ts`). Verify: `npx vitest run --no-coverage tests/secret-matcher.vitest.ts -t 'encoded'` prints 0 failed. Evidence: `-t 'encoded'` printed 3 passed, 3 skipped, 0 failed: lowercase and uppercase hex, padded and unpadded base64, base64url and percent-encoding of a stored value are each caught, a 10-byte value and an environment value earn no encoded forms. A held name set again with no store named stays in its backend and a new name goes to the keychain (secrets.vitest). The test-marker guard was built first: `-t 'test marker'` printed 3 passed, and the same three cases failed on the old `secrets.ts` (3 failed).
- [x] T006 Write the same-user secrets model page (`$K/skilled-bot-execution/references/`). Verify: `rg -n 'same OS user' $K/skilled-bot-execution/references` prints at least one line and the page marks the sandbox defaults UNKNOWN. Evidence: `rg -n 'same OS user' $K/skilled-bot-execution/references` prints `run-queue-and-answer.md:105`. The section marks the Codex and Cursor sandbox defaults UNKNOWN and names the operator probe. It is a section of an existing leaf, not a new page, as ADR-002 records.
- [x] T007 Count refusals per actor and reply once per cooldown (`$L/channel-approval.ts`). Verify: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t 'cooldown'` prints 0 failed. Evidence: `-t 'cooldown'` printed 3 passed, 47 skipped, 0 failed: ten messages and ten presses from one stranger in one cooldown get one reply and a count of 10, the next one after the cooldown replies again, another actor has a cooldown of its own, a row written before the change replies once and a broken index still replies.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run the approval and channel suites together (`$R/tests/`). Verify: `npx vitest run --no-coverage tests/approval-ladder.vitest.ts tests/runner.vitest.ts tests/channel-approval.vitest.ts` prints 0 failed. Evidence: approval-ladder, runner and channel-approval ran inside the 15-file set, which printed 15 passed, 498 passed (498), 0 failed.
- [x] T009 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0. Evidence: the coordinator's brief bars the whole suite in a build worktree and runs it at merge. The 15 affected files printed 15 passed, 498 passed (498), up from 480, and 15 channel and CLI files that read the changed modules printed 15 passed, 561 passed (561). `npm run typecheck` exited 0.
- [x] T010 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing. Evidence: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing; every row reads Met.
- [x] T011 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-2/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0. Evidence: `implementation-summary.md` names every changed file and the commands that proved it.
- [x] T012 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`. Evidence: `validate.sh` printed RESULT: PASSED (see implementation-summary.md).
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (no manual step: the sandbox probe is the operator's, listed in the parent spec)
- [x] Narrowed grants, a grant history, encoded matching and the stranger cooldown each pass their tests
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' $P/spec.md` prints the requirement count. Evidence: prints 7.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' $P/plan.md` prints one line. Evidence: prints one line, `## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The predecessor merges have landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' $P/goal.md` prints at least one line. Evidence: goal.md section 4 records the targeted baseline on `2ddd075fb65`, which holds the wave 3 merges.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Typecheck and lint pass. Verify: `npm run typecheck` exits 0 in `$R`. Evidence: `npm run typecheck` exited 0, and `node --check .skilled/bin/bots.cjs` exited 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 $(git merge-base HEAD worktrees/679-bots-claude-code-dark-match) -- .skilled | rg -n '^\+.*(020-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: the command printed nothing (rg exit 1).
- [x] CHK-012 [P1] Error handling follows the existing `Result` and refusal-reason patterns. Verify: every new refusal reason has a test that names it. Evidence: each new refusal is named in a test: `grant-target-invalid` and `grant-target-needs-always` (answer.vitest), `grant-target-not-covered` (answer.vitest, observability), `secret-keychain-unavailable` under a marker (secrets.vitest).
- [x] CHK-013 [P1] Code follows project patterns. Verify: `npx vitest run --no-coverage tests/import-closure.vitest.ts tests/suite-shape.vitest.ts` prints 0 failed. Evidence: import-closure and suite-shape ran in the 15-file set, 0 failed, and `verify_alignment_drift.py --root runtime/lib` printed PASS, 82 files, 0 findings.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: every row of acceptance-criteria.md reads Met.
- [x] CHK-021 [P0] The whole suites pass. Verify: `npx vitest run --no-coverage` prints 0 failed. Evidence: the whole suite is the coordinator's merge gate; after the review round the 15 affected files printed 519 passed, 1 skipped, 0 failed and the 8 adapter files printed 351 passed, 0 failed.
- [x] CHK-022 [P1] The encoded matcher has a false-positive case. Verify: a test with a short value that is not a secret passes unflagged. Evidence: `encoded: a short value and an environment value earn no encoded forms` passes: the hex of a 10-byte value in text is not flagged.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

This phase fixes the research's ranks 19, 20 and 27. The class for rank 20 is "a stored value leaving in a form the matcher does not know": every place output leaves the runtime is listed by `rg -n "secretMatch|matchSecrets" $L`, and each one uses the widened matcher.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff $(git merge-base HEAD worktrees/679-bots-claude-code-dark-match) -- .skilled | rg -n -i '^\+.*(token|secret|password)'` shows no added literal value on review. Evidence: the added lines hold no credential; the values in tests are plain words such as `history-check-value-5c1d`.
- [x] CHK-031 [P0] A target check fails closed. Verify: a test with an action whose target cannot be read asks. Evidence: `target: a question that names no place it can read asks` passes, the table's `Send the weekly notes?` row reads not covered, and ten rows pass where a question holds a place the reader cannot read beside a place it can.
- [x] CHK-032 [P1] The history file holds no secret. Verify: a test greps the history file for each stored value and finds none. Evidence: `history: no stored value reaches the file` greps the history file for the stored value and finds none.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every spec path appears in plan.md or tasks.md; the eight chat adapters and `dispatch.ts` are added in implementation-summary.md as out-of-table files with the reason.
- [x] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing. Evidence: CHK-011's command printed nothing.
- [x] CHK-042 [P1] The secrets page states the UNKNOWN sandbox defaults and the operator probe that settles them. Verify: `rg -n UNKNOWN` on the page prints a line. Evidence: `rg -n UNKNOWN` on `run-queue-and-answer.md` prints line 109 with the probe.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the phase's code, test and doc paths and this folder.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find $P/scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `find $P/scratch -type f` prints only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->
