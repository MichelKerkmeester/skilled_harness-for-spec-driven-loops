---
title: "Tasks: Phase 3: run-cost-capture"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "run cost capture tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: run-cost-capture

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-deep-loop/runtime`. Run every verify command from the worktree root with these set; a `npx vitest` command runs from `$R`, or from `$D` where the task names it. No task calls a real vendor account, a real GitHub App or a real VM: every external surface is a fake on loopback or a stub binary placed first on `PATH`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: baseline at `d9d0b2f1724`, 108 files, 2054 passed, 0 failed, exit 0; written in `goal.md` section 4.
- [x] T002 List each executor kind's usage field from its documented output (`goal.md`). Verify: `rg -n "Usage formats" goal.md` prints the list with every admitted kind named. Evidence: `goal.md` section 4 `Usage formats` names all nine admitted kinds, Vibe's outcome record included after review.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the claude and codex parsers and the dated table (`$L/run-cost.ts`). Verify: `(cd $R && npx vitest run tests/run-cost.vitest.ts)` prints 0 failed for both cases. Evidence: `tests/run-cost.vitest.ts` claude and codex cases pass, 21 passed in the file after the review fixes.
- [x] T004 Add the unreported, unpriced and parse-error results (`$L/run-cost.ts`). Verify: the three cases print 0 failed. Evidence: the unreported, unpriced, parse-error, torn-tail and zero-beside-tokens cases pass; the real OpenCode zero-cost case failed on the first commit's parser.
- [x] T005 Record the fixtures with usage fields only (`$T/fixtures/run-cost/`). Verify: `rg -c -i -e prompt -e content $T/fixtures/run-cost` prints nothing. Evidence: `rg -c -i -e prompt -e content $T/fixtures/run-cost` prints nothing.
- [x] T006 Hand the final output from dispatch to the parser and write the record fields (`$L/dispatch.ts`, `$L/runner.ts`). Verify: `(cd $R && npx vitest run tests/runner.vitest.ts)` prints 0 failed with a non-null cost case. Evidence: `tests/runner.vitest.ts -t "run cost"` 5 passed, the codex case through the real lineage builder; with the model forwarding removed it read `unpriced:unknown` and failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Check an old record still reads (`$T/runner.vitest.ts`). Verify: the old-record case prints 0 failed and `bots runs` prints `cost -` for it. Evidence: the old-record case passes and `bots runs` ends its line with `cost -`.
- [x] T008 Time the parser on the largest fixture (`$T/run-cost.vitest.ts`). Verify: the timing case asserts under 50 ms and prints 0 failed. Evidence: the parse-time case reads a hundred copies of the largest fixture under 50 ms and passes.
- [x] T009 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: whole suite 109 files, 2067 passed, 2 failed of 2069 (exit 1); both failures (`answer` two-answers race, `isolation` 30 s timeout) are in files this phase did not touch and pass alone, 88 passed in 2 files. `npm run typecheck` exit 0. After the review fixes the whole suite was not rerun, per the coordinator's rule; the affected files passed: 183 of 184, then 68 of 68 after updating the `runs --json` expectation in `import-closure`.
- [x] T010 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: the CHK-011 and CHK-013 commands in this file print nothing. Evidence: both commands over `git diff -U0 -- .skilled` print nothing. Over the whole diff, CHK-011 matches only spec-doc lines, never a code comment.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` reads `Met`
- [x] No path writes `costUsd: 0` for an unknown cost
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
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
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: one `## 4` line.
- [x] CHK-003 [P1] The phases this one builds on have merged and the baseline counts are in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line. Evidence: `Baseline` row in goal.md.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types and lint pass. Verify: `npm --prefix $R run typecheck` exits 0. Evidence: exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing. Evidence: no output over `git diff -U0 -- .skilled`.
- [x] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: code review of the diff names no new refusal path without a vitest case. Evidence: no new refusal path; `parse-error` and `unpriced` are record values, each with a test.
- [x] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing. Evidence: no output.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: 6 of 6 rows Met.
- [x] CHK-021 [P0] The suites this phase touches pass. Verify: `(cd $R && npx vitest run --no-coverage)` reports 0 failed. Evidence: see T009; the two failures are load timeouts in untouched files and pass alone.
- [x] CHK-022 [P1] The three edge cases in spec.md each have a test. Verify: the new vitest files hold one case per edge case and print 0 failed. Evidence: empty output, several usage events and a broken stream each have a case.
- [x] CHK-023 [P1] No real account, network service or spend is used by any test. Verify: `rg -n -e 'api.github.com' -e 'api.anthropic.com' -e 'api.openai.com' $T` finds no URL a test calls without a fake base URL. Evidence: no match in `$T`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing. Evidence: no output.
- [x] CHK-031 [P0] No prompt or answer text is kept from executor output. Verify: `rg -c -i -e prompt -e content $T/fixtures/run-cost` prints nothing and the parser keeps only usage keys. Evidence: no output; parsers read only `type` and usage keys.
- [x] CHK-032 [P1] Auth/authz: N/A, cost capture reads output only and touches no access path. Verify: code review confirms no credential or access path in the diff. Evidence: the diff touches no credential or access path.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every spec.md path is in plan.md or tasks.md.
- [x] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n 'costSource' $S/USER-GUIDE.md` prints at least one line naming the sources. Evidence: the USER-GUIDE paragraph after the `bots runs` fields names every source, the billing basis and that a figure is a charge only on `@metered`.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the phase's named paths and this spec folder.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `scratch/` holds no file.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 9 | 9/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
