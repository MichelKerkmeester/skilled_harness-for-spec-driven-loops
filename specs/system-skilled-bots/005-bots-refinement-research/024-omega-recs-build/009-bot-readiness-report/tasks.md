---
title: "Tasks: Phase 9: bot-readiness-report"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "bot readiness report tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 9: bot-readiness-report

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. `B` is `.skilled/bin/bots.cjs`, the CLI. `C` is `.skilled/commands/doctor`. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. The build runs in this phase's own numbered worktree off `worktrees/679-bots-claude-code-dark-match`, never in the coordinator's checkout. No task calls a paid API, a real credential, a real chat or a real host: the vault is file-backed in a temp state root, the login prober is a spy, and the host check is a fake.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm 022/004 merged and record its host check's exported name and signature (`$L/setup-steps.ts`, `goal.md`). Verify: `rg -n -i 'linger' $L/setup-steps.ts` prints at least one line, and `goal.md` section 4 names the function.
- [ ] T002 Record the targeted baseline before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage tests/status.vitest.ts tests/setup-steps.vitest.ts tests/delivery.vitest.ts tests/cli-golden-output.vitest.ts)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`.
- [ ] T003 Write the failing cases first, one per REQ, on a temp checkout and state root built from `status-support.ts` (`$T/readiness.vitest.ts`). Verify: `(cd $R && npx vitest run tests/readiness.vitest.ts)` fails, and every case fails for the missing module or option, not for a fixture error.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Export `targetLinkedWhereRequired`, body unchanged (`$L/delivery.ts`). Verify: `git diff -U0 $L/delivery.ts` shows one changed line, and `(cd $R && npx vitest run tests/delivery.vitest.ts)` prints 0 failed.
- [ ] T005 Add `provenKinds(detail)`, the inverse of `provenDetail`, with a round-trip case (`$L/setup-steps.ts`, `$T/setup-steps.vitest.ts`). Verify: `(cd $R && npx vitest run tests/setup-steps.vitest.ts)` prints 0 failed.
- [ ] T006 Create `readiness.ts` with the gap types, `botReadiness`, the `definition` and `secret` adapters (`$L/readiness.ts`). Verify: the REQ-001 and REQ-009 cases print 0 failed.
- [ ] T007 Add the `approval` and `executor-login` adapters (`$L/readiness.ts`). Verify: the REQ-002 and REQ-003 cases print 0 failed, and the spy prober's call count is 0.
- [ ] T008 Add the `channel` and `schedule` adapters (`$L/readiness.ts`). Verify: the REQ-004 and REQ-005 cases print 0 failed.
- [ ] T009 Add the `host` list from the 022/004 check named in T001, and `formatReadiness` (`$L/readiness.ts`). Verify: the REQ-006 case prints 0 failed.
- [ ] T010 Add `--ready` and `--bot` to `bots status`: `STATUS_OPTIONS`, `FLAG_OPTIONS`, the usage line and a `--ready` branch in `statusVerb` (`$B`). Verify: the REQ-007 cases print 0 failed.
- [ ] T011 Regenerate the plain golden once and read the diff (`$T/fixtures/golden/cli-plain-output.txt`). Verify: `(cd $R && BOTS_GOLDEN_UPDATE=1 npx vitest run --no-coverage tests/cli-golden-output.vitest.ts)` then `git diff $T/fixtures/golden/` shows only the `status` usage line changed, and a plain rerun prints 0 failed.
- [ ] T012 [P] Add the readiness leg to the doctor route (`$C/assets/doctor-bots-auto.yaml`, `$C/assets/doctor-bots-confirm.yaml`, `$C/assets/doctor-bots-presentation.txt`, `$C/bots.md`). Verify: `rg -n 'status --ready' $C/assets/doctor-bots-auto.yaml $C/assets/doctor-bots-confirm.yaml` prints one line per file.
- [ ] T013 [P] Document `bots status --ready` with one example line per gap kind (`$S/USER-GUIDE.md`). Verify: `rg -n -e 'status --ready' $S/USER-GUIDE.md` prints at least one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T014 Run the no-leak and no-write cases (`$T/readiness.vitest.ts`). Verify: the REQ-008 cases print 0 failed.
- [ ] T015 Run the unchanged-status guard (`$T/status.vitest.ts`, `$T/cli-golden-output.vitest.ts`). Verify: the REQ-011 command in `acceptance-criteria.md` prints 0 failed.
- [ ] T016 Run the targeted gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage tests/readiness.vitest.ts tests/status.vitest.ts tests/setup-steps.vitest.ts tests/delivery.vitest.ts tests/cli-golden-output.vitest.ts)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0.
- [ ] T017 Check the whole diff for ephemeral labels, bypass flags and stray files (all changed files). Verify: the CHK-011, CHK-013 and CHK-050 commands in this file print nothing outside the named paths.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Every row of `acceptance-criteria.md` reads `Met`
- [ ] `bots status --ready --json` on the fake world lists each gap kind once with its fix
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

A `[B]` task names its blocker, and the phase cannot close until that blocker clears or the user approves a deferral recorded in `goal.md`.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 11.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^### Gap Adapters' plan.md` prints one line.
- [ ] CHK-003 [P1] 022/004 has merged and the baseline is in `goal.md` section 4. Verify: `rg -n 'Baseline' goal.md` prints at least one line with a count.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|022-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0)'` prints nothing.
- [ ] CHK-012 [P1] No readiness rule is copied. Each adapter calls an existing check. Verify: code review of `$L/readiness.ts` names the called function for every gap reason.
- [ ] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The targeted suites pass. Verify: the T016 command prints 0 failed.
- [ ] CHK-022 [P1] The four edge cases in spec.md each have a test. Verify: `tests/readiness.vitest.ts` holds one case per edge case and prints 0 failed.
- [ ] CHK-023 [P1] No test touches a real account, network service or host. Verify: `rg -n -e 'https://' -e 'api\.' $T/readiness.vitest.ts` prints nothing a test calls.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing outside test fakes.
- [ ] CHK-031 [P0] No secret value is read or shown. Verify: the REQ-008 leak case prints 0 failed, and `rg -n 'resolveSecret|knownSecretValues' $L/readiness.ts` prints nothing.
- [ ] CHK-032 [P0] The report writes nothing. Verify: the REQ-008 snapshot case prints 0 failed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or this file.
- [ ] CHK-041 [P1] The user guide and the doctor route describe the option. Verify: `rg -n 'status --ready' $S/USER-GUIDE.md $C/bots.md` prints a line in each file.
- [ ] CHK-042 [P2] The doctor mirror stays in step. Verify: `/doctor:runtime-mirrors` reports no drift for `doctor/bots.md`.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside spec.md's Files to Change and this folder.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 10 | 0/10 |
| P1 Items | 8 | 0/8 |
| P2 Items | 1 | 0/1 |

**Verification Date**: not yet verified
<!-- /ANCHOR:summary -->

---
