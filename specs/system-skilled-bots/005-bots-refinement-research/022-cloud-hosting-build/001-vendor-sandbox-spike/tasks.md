---
title: "Tasks: Phase 1: vendor-sandbox-spike"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "vendor sandbox spike tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: vendor-sandbox-spike

<!-- SPECKIT_LEVEL: 1 -->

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

- [ ] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`.
- [ ] T002 Copy the documented vendor shapes into the two fakes (`$S/scripts/fixtures/cloud-spike/`). Verify: `$S/scripts/fixtures/cloud-spike/claude -p x --cloud s1 --output-format json` prints a JSON object with `ok`, `session_id` and `url`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Add the harness with the claude adapter and the live switch (`$S/scripts/cloud-spike.cjs`). Verify: with the fakes first on PATH, `node $S/scripts/cloud-spike.cjs --vendor claude --task noop` exits 0 and prints `"finished":true`.
- [ ] T004 Add the codex adapter (`$S/scripts/cloud-spike.cjs`). Verify: the same command with `--vendor codex` exits 0 and prints a non-empty `id`.
- [ ] T005 Add the routine adapter that reads its URL and token from the environment (`$S/scripts/cloud-spike.cjs`). Verify: against a loopback fake, `--vendor routine` exits 0 and its output holds no copy of the token.
- [ ] T006 Add the test file with one case per vendor, the live refusal and the missing binary (`$T/cloud-spike.vitest.ts`). Verify: `(cd $R && npx vitest run tests/cloud-spike.vitest.ts)` prints 0 failed.
- [ ] T007 Document the harness and `--live` (`$S/scripts/README.md`). Verify: `rg -n -- "--live" $S/scripts/README.md` prints one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Check the live switch refuses a real binary (`$S/scripts/cloud-spike.cjs`). Verify: with an executable named `claude` outside the fixtures folder first on PATH, the harness without `--live` exits 2.
- [ ] T009 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0.
- [ ] T010 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo|022-|T0[0-9]{2})'` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Every success criterion in `spec.md` holds, with its evidence in `goal.md` section 4
- [ ] The harness field mapping is written in `plan.md` section 3
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---
