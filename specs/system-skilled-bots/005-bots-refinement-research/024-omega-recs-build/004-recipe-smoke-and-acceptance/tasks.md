---
title: "Tasks: Phase 4: recipe-smoke-and-acceptance"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "recipe smoke and acceptance tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: recipe-smoke-and-acceptance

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

`B` is `.skilled/skills/system-skilled-bots`. `R` is `$B/runtime`. `L` is `$R/lib`. `T` is `$R/tests`. `C` is `.skilled/bin/bots.cjs`, the CLI. Run every verify command from the worktree root with these set. A `npx vitest` command runs from `$R`. No task calls a paid API, a real credential, a real message or a real host: every executor is the stub first on `PATH`, and every network check targets a listener on 127.0.0.1.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run tests/recipe-gate.vitest.ts tests/bot-check.vitest.ts tests/cli-golden-output.vitest.ts)` prints 0 failed and `npm --prefix $R run typecheck` exits 0, and both are written in `goal.md` section 4 as `Baseline`.
- [ ] T002 Probe the network-off modes against a loopback listener (scratch script under `scratch/`). Verify: for each of `sandbox-exec -p '(version 1)(allow default)(deny network-outbound (remote ip))'`, `unshare -rn` and the Node preload guard, the connect to a `node -e` listener on 127.0.0.1 prints refused under the mode and connected without it, and the per-mode result is in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Add the Node preload guard that refuses every non-loopback socket and DNS lookup (`$T/fixtures/network-off/deny-net.cjs`). Verify: `node --require $T/fixtures/network-off/deny-net.cjs -e "require('net').connect(80,'192.0.2.1').on('error',e=>console.log(e.code))"` prints a refusal code and opens no socket.
- [ ] T004 Write the smoke with the mode probe and one case per recipe folder (`$T/recipe-smoke.vitest.ts`). Verify: `(cd $R && npx vitest run tests/recipe-smoke.vitest.ts)` prints one passing case per folder under `$B/assets/recipes/` and a `network-off: <mode>` line.
- [ ] T005 Add the deep-loop admission rule and the fake-secret leak scan (`$T/recipe-smoke.vitest.ts`). Verify: the `scheduled-deep-review` case asserts only record, posture and workflow line, and the leak case prints 0 failed.
- [ ] T006 Add the stub parser and judge (`$L/acceptance.ts`). Verify: the parser and judge cases in `tests/acceptance.vitest.ts` print 0 failed.
- [ ] T007 Add the optional manual `prompt` at the queued-prompt seam (`$L/runner.ts`). Verify: `npm --prefix $R run typecheck` exits 0 and the acceptance run case shows the stub's marker in the stub receipt's prompt.
- [ ] T008 Add `--acceptance` and `--yes` to the run verb with the cost line and the verdict (`$C`, `$T/fixtures/golden/cli-plain-output.txt`). Verify: the preview, pass, fail, missing and invalid cases print 0 failed, and `(cd $R && npx vitest run tests/cli-golden-output.vitest.ts)` prints 0 failed.
- [ ] T009 Add the checker rule and its defect fixture (`$B/scripts/bot-check.cjs`, `$B/scripts/fixtures/acceptance-invalid/`, `$T/bot-check.vitest.ts`). Verify: `(cd $R && npx vitest run tests/bot-check.vitest.ts)` prints 0 failed with the new fixture.
- [ ] T010 Add the never-automatic guard case (`$T/acceptance.vitest.ts`). Verify: the guard case prints 0 failed.
- [ ] T011 [P] Document the stub, the options and the cost line (`$B/skilled-bot-creation/references/bot-definition.md`, `$B/USER-GUIDE.md`, `$T/README.md`). Verify: `rg -n 'acceptance.json' $B/skilled-bot-creation/references/bot-definition.md $B/USER-GUIDE.md` prints at least one line per file, and `rg -n 'recipe-smoke.vitest.ts|acceptance.vitest.ts' $T/README.md` prints two lines.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T012 Confirm each new case fails on HEAD before the change (base commit of the worktree). Verify: on a scratch checkout of the base commit with only the new test files copied in, the named cases fail, and the counts are in `goal.md` section 4.
- [ ] T013 Run the targeted gates (`$R`). Verify: `(cd $R && npx vitest run tests/recipe-smoke.vitest.ts tests/acceptance.vitest.ts tests/bot-check.vitest.ts tests/cli-golden-output.vitest.ts tests/recipe-gate.vitest.ts)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0.
- [ ] T014 Run the smoke ten times (`$T/recipe-smoke.vitest.ts`). Verify: ten runs print 0 failed each and each duration line is under 120 s.
- [ ] T015 Check the whole diff for bypass flags, ephemeral labels and secrets (all changed files). Verify: the CHK-011, CHK-013 and CHK-030 commands in this file print nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Every row of `acceptance-criteria.md` reads `Met`
- [ ] Every recipe folder runs once through the codex stub with the network off, and the mode used is in `goal.md`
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

A `[B]` task names its blocker in `goal.md` section 4, and the phase cannot close until that blocker clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 9.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 3' plan.md` prints one line.
- [ ] CHK-003 [P1] Baselines and the probe result are recorded. Verify: `rg -n 'Baseline|network-off' goal.md` prints at least two lines.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Types pass. Verify: `npm --prefix $R run typecheck` exits 0.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff -U0 | rg -n '^\+.*(024-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|[Rr]ank 1[23])'` prints nothing.
- [ ] CHK-012 [P1] Every new refusal has a named cause and a test. Verify: `acceptance-needs-yes`, `acceptance-missing` and `acceptance-invalid` each appear in `tests/acceptance.vitest.ts`.
- [ ] CHK-013 [P0] No executor command line gains a bypass or skip-permission mode. Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo)'` prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The targeted files pass. Verify: T013's command prints 0 failed.
- [ ] CHK-022 [P1] Each edge case in spec.md has a test. Verify: the empty, maximum and failure-path stub cases and the worktree, precheck and skill-reference recipe cases print 0 failed.
- [ ] CHK-023 [P1] No test reaches a real host or a paid API. Verify: `rg -n -e 'https?://' $T/recipe-smoke.vitest.ts $T/acceptance.vitest.ts` finds no URL other than a 127.0.0.1 or `.invalid` one.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff | rg -n -i '^\+.*(token|secret|password|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` prints nothing except the smoke's labelled fake value.
- [ ] CHK-031 [P0] The fake secret reaches no record, log or output. Verify: the leak case in `tests/recipe-smoke.vitest.ts` prints 0 failed.
- [ ] CHK-032 [P1] A live acceptance run needs `--yes` after the cost line. Verify: the preview case prints 0 failed with a stub receipt count of 0.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] User-facing docs describe the change. Verify: `rg -n -- '--acceptance' $B/USER-GUIDE.md` prints at least one line.
- [ ] CHK-042 [P2] The create mode says it may write a stub and never runs it. Verify: `rg -n 'acceptance' $B/skilled-bot-creation/references/bot-definition.md` prints a line saying so.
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
| P0 Items | 9 | 0/9 |
| P1 Items | 9 | 0/9 |
| P2 Items | 1 | 0/1 |

**Verification Date**: not yet verified
<!-- /ANCHOR:summary -->
