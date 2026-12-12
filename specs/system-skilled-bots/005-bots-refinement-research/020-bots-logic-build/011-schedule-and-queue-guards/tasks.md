---
title: "Tasks: Phase 11: schedule-and-queue-guards"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "schedule and queue guards tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 11: schedule-and-queue-guards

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

`K` is `.skilled/skills/system-skilled-bots`, the skill. `R` is `$K/runtime`, the runtime. `L` is `$R/lib`. `C` is `$R/bots-tui`, the crate. `B` is `.skilled/bin/bots.cjs`, the CLI. `A` is `.skilled/skills/system-skilled-advisor/runtime`, the advisor. Run every verify command from the build worktree root with these set, every `npx vitest` command from `$R` and every `cargo` command from `$C`. No package is installed: T001 links the checkout's gitignored `node_modules` folders into the worktree. `P` is `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/011-schedule-and-queue-guards`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

The research asks for a short design note before each wave 4 item, so the ADRs come first.

- [ ] T001 Link every gitignored `node_modules` folder under `.skilled/` from the checkout into this worktree, then record the suite baselines in `goal.md` section 4 before any change (`$P/goal.md`). Verify: `npx vitest run --no-coverage` prints its pass count, and `rg -n 'baseline' $P/goal.md` prints that count.
- [ ] T002 Write ADR-001 (misfire policy), ADR-002 (claim race) and ADR-003 (stuck judge) (`$P/decision-record.md`). Verify: `rg -c '^### ADR-00[123]' $P/decision-record.md` prints 3.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Add catch_up and refuse a stale fire as misfire-skipped (`$L/definition.ts`, `$L/slot-accounting.ts`, `$L/runner.ts`, `$K/assets/bot-template.txt`). Verify: `npx vitest run --no-coverage tests/slot-accounting.vitest.ts -t 'catch_up'` prints 0 failed with run, skip and lateness cases.
- [ ] T004 Write the two-claimer test with a planted dead sidecar and a request older than 5 minutes (`$R/tests/race.vitest.ts`). Verify: it fails or passes on the old code, and the ADR-002 entry records which.
- [ ] T005 Remove only the claimer's own sidecar and age a bare claim from its claim time (`$L/request-queue.ts`). Verify: `npx vitest run --no-coverage tests/race.vitest.ts -t 'sidecar'` prints 0 failed.
- [ ] T006 Add the opt-in stuck judge and its no-retry reason (`$L/runner.ts`, `$L/definition.ts`, `$L/request-drain.ts`). Verify: `npx vitest run --no-coverage tests/runner-hardening.vitest.ts tests/request-queue.vitest.ts -t 'stuck|routeOutcome'` prints 0 failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T007 Check the judge leaves a varying error alone (`$R/tests/runner-hardening.vitest.ts`). Verify: `npx vitest run --no-coverage tests/runner-hardening.vitest.ts -t 'varying error'` prints 0 failed.
- [ ] T008 Run the whole gates for the suites this phase touches (`$R`). Verify: `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0.
- [ ] T009 Mark each acceptance row Met with the evidence observed (`$P/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' $P/acceptance-criteria.md` prints nothing.
- [ ] T010 Write `implementation-summary.md` in the shape of `.skilled/skills/system-spec-kit/templates/examples/level-1/implementation-summary.md`, naming every changed file and the commands that proved it (`$P/implementation-summary.md`). Verify: `rg -c '0 failed' $P/implementation-summary.md` prints a number above 0.
- [ ] T011 Validate this phase folder (`$P`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] Each guard has its ADR and a passing test, and both new keys are off by default
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->
