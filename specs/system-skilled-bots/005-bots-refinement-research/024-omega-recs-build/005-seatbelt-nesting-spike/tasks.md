---
title: "Tasks: Phase 5: seatbelt-nesting-spike"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "seatbelt nesting spike tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: seatbelt-nesting-spike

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

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. `F` is this phase folder, `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike`. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. No task calls a real executor, a model, a vendor account or the network: every executor is a stub shell script on a temp `PATH`, and the only real binaries are `/usr/bin/sandbox-exec`, `/bin/sh` and `git`.

Tasks T009 to T015 are the ship half. Run them only when ADR-001 says ship. On a stop verdict, mark them `[x]` with the note `not built, ADR-001 stop` and waive their acceptance rows by ADR-001.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm the host and record the baseline before any edit (`goal.md`). Verify: `test -x /usr/bin/sandbox-exec && sw_vers -productName` prints `macOS`, and `(cd $R && npx vitest run tests/posture.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts)` prints 0 failed with its passed count written in `goal.md` section 4 as `Baseline`.
- [ ] T002 Record typecheck before any edit (`goal.md`). Verify: `npm --prefix $R run typecheck` exits 0, written in `goal.md` section 4.
- [ ] T003 Add the stub executors and the darwin skip helper (`$T/seatbelt.vitest.ts`). Verify: a smoke case runs a stub that prints `stub-ok` through `/bin/sh` and prints 0 failed.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

Spike:

- [ ] T004 Add `buildSeatbeltProfile` with resolved roots, the device paths and trailing protected denies, refusing a missing root `seatbelt-root-missing` (`$L/seatbelt.ts`). Verify: `(cd $R && npx vitest run tests/seatbelt.vitest.ts -t "profile")` prints 0 failed.
- [ ] T005 Add `wrapCommand` and prove confinement and pid equality with stubs (`$L/seatbelt.ts`, `$T/seatbelt.vitest.ts`). Verify: the `confines writes`, `resolves symlinked roots` and `adds no process` cases print 0 failed.
- [ ] T006 Add `isNestedSandboxFailure` and the nested stub case (`$L/seatbelt.ts`, `$T/seatbelt.vitest.ts`). Verify: the `nested seatbelt` case prints 0 failed and asserts exit 71.
- [ ] T007 Prove worktree git under the wrapper (`$T/seatbelt.vitest.ts`). Verify: the `worktree git` case commits through a stub and is denied on `hooks/` and `config`, and prints 0 failed.
- [ ] T008 Write ADR-001 with each spike case's observed output and the verdict, plus the probe table from spec section 11 with every row `Pending` (`$F/decision-record.md`). Verify: `rg -n '^### ADR-001|^\*\*Status\*\*|Pending' $F/decision-record.md` prints the heading, a status and four `Pending` rows.

Ship, only on a ship verdict:

- [ ] T009 Add the `seatbelt` key, `off` or `required`, absent means `off` (`$L/repo-config.ts`, `$T/repo-config.vitest.ts`). Verify: `(cd $R && npx vitest run tests/repo-config.vitest.ts)` prints 0 failed with the parse and refusal cases.
- [ ] T010 Admit `workspace-write` for the four gate-only kinds under `required` on darwin and refuse `seatbelt-unavailable` elsewhere (`$L/posture.ts`, `$T/posture.vitest.ts`). Verify: `(cd $R && npx vitest run tests/posture.vitest.ts)` prints 0 failed with the flag-off matrix, flag-on and `linux` cases.
- [ ] T011 Add optional `confinement` to `HonoredPosture` (`$L/run-record.ts`). Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] T012 Wrap the built command in `dispatchInLineage` after the session args, refuse a missing `sandbox-exec`, and end a nested failure `seatbelt-nested` (`$L/dispatch.ts`, `$T/dispatch.vitest.ts`). Verify: `(cd $R && npx vitest run tests/dispatch.vitest.ts)` prints 0 failed with the wrapped, unwrapped, missing-binary and nested cases.
- [ ] T013 Pass the honored confinement into `dispatchHeadless` (`$L/runner.ts`). Verify: `npm --prefix $R run typecheck` exits 0 and the dispatch suite still prints 0 failed.
- [ ] T014 [P] Document the key, what it confines and what it leaves open, and that `required` is for a probed kind only (`$S/INSTALL-GUIDE.md`). Verify: `rg -n 'seatbelt' $S/INSTALL-GUIDE.md` prints the key and the word `required`.
- [ ] T015 Add the profile timing case (`$T/seatbelt.vitest.ts`). Verify: the `timing` case asserts under 10 ms per wrap over 100 calls and prints 0 failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T016 Rerun the targeted suites and typecheck (`$R`). Verify: `(cd $R && npx vitest run tests/seatbelt.vitest.ts tests/posture.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts)` prints 0 failed with no darwin case skipped, and `npm --prefix $R run typecheck` exits 0.
- [ ] T017 Check the diff for bypass flags, ephemeral labels and secrets (all changed files). Verify: the CHK-011, CHK-013 and CHK-030 commands print nothing.
- [ ] T018 Confirm no deep-loop file changed (`git diff`). Verify: `git diff --name-only | rg 'system-deep-loop'` prints nothing.
- [ ] T019 Mark each acceptance row Met or Waived with its evidence (`$F/acceptance-criteria.md`). Verify: `rg -c '\| (Met|Waived) \|' $F/acceptance-criteria.md` prints 10.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] ADR-001 names a verdict, and every acceptance row is Met or Waived by it
- [ ] The operator probe stays outside the gate: its four rows may read `Pending` at closure
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Decision Record**: `decision-record.md`, written by T008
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

A `[B]` task names its blocker. A ship-half item on a stop verdict is closed by ADR-001, not left open.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' $F/spec.md` prints 10.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 3. ARCHITECTURE' $F/plan.md` prints one line.
- [ ] CHK-003 [P1] Host and baselines recorded. Verify: `rg -n 'Baseline' $F/goal.md` prints at least one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|ADR-0)'` prints nothing outside `$F`.
- [ ] CHK-012 [P1] Every new refusal (`seatbelt-root-missing`, `seatbelt-unavailable`, `seatbelt-nested`) has a named cause and a test. Verify: `rg -n 'seatbelt-(root-missing|unavailable|nested)' $T` prints at least one line each.
- [ ] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria Met or Waived. Verify: every row of `acceptance-criteria.md` reads `Met` or `Waived` with an ADR.
- [ ] CHK-021 [P0] The targeted suites pass on macOS. Verify: the T016 command prints 0 failed with no darwin case skipped.
- [ ] CHK-022 [P1] Each edge case in spec.md has a case. Verify: the seatbelt and dispatch suites hold the symlink, missing root, nested, worktree git, 200 KB prompt and `linux` cases.
- [ ] CHK-023 [P1] No test runs a real executor or reaches the network. Verify: `rg -n -e 'claude ' -e 'opencode run' -e 'devin -p' -e 'https://' $T/seatbelt.vitest.ts` prints nothing.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing.
- [ ] CHK-031 [P0] The profile holds no environment value and no state root, vault, `~/.ssh`, home folder, `.git/hooks` or `.git/config` allow. Verify: the `profile` cases in the seatbelt suite print 0 failed.
- [ ] CHK-032 [P0] `required` fails closed. Verify: the `linux` posture case and the missing-binary dispatch case print 0 failed.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] On ship, the install guide names the key and its limits. Verify: the T014 command prints the key.
- [ ] CHK-042 [P2] ADR-001 names 024/004's `sandbox-exec` use as a later merge candidate. Verify: `rg -n 'recipe' $F/decision-record.md` prints one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the named paths and `$F/scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find $F/scratch -type f` prints only `.gitkeep` or files the summary names.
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
