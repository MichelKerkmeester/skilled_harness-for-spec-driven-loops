---
title: "Implementation Plan: Phase 8: run-end-time-and-output-ceiling"
description: "Add one prompt line with the run's absolute end time, swapped on resume like the working-place line, and an opt-in stdout-size ceiling in the runner's control timer that ends a run output-capped and is never retried."
trigger_phrases:
  - "run end time and output ceiling plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 8: run-end-time-and-output-ceiling

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript, the bots runtime |
| **Framework** | The prompt builder, the runner's control timer, the definition parser, the drain's routing |
| **Storage** | None new. The run record gains one exit reason |
| **Testing** | vitest with fake child commands built from `process.execPath`, no real executor |

### Overview
The runner computes the end time from the bound it already has and passes it to the prompt builder, which adds one line with a fixed prefix. A resumed run swaps that line by its prefix. A bot that sets `max_output_mib` has its stdout log's size read each control poll, and a log that reaches the ceiling ends the run as `output-capped`, which the drain quarantines. Fake-child tests prove each step and fail on the code before the change.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The 020/011 schedule-and-queue-guards build is merged into this branch. Check: `rg -n 'STUCK_REPEATING_ERROR' .skilled/skills/system-skilled-bots/runtime/lib/runner.ts` prints at least one line. Evidence: goal log row `020/011 merged`: six lines.
- [x] The baseline vitest count and typecheck result are written in `goal.md` section 4. Evidence: goal log row `Baseline`: 260 passed, typecheck exit 0.
- [x] The build runs in its own numbered worktree off `worktrees/679-bots-claude-code-dark-match`. Evidence: goal decision D5 required it. No record names the worktree, so its number is unknown.

### Definition of Done
- [x] Every row of `acceptance-criteria.md` reads `Met`. Evidence: every row in `acceptance-criteria.md` reads Met.
- [x] The targeted test files print 0 failed and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0. Evidence: goal log row `Verification`: 273 passed, 0 failed.
- [x] spec.md, plan.md and tasks.md name the same files. Evidence: `tasks.md` CHK-040.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One prompt line and one watcher branch.

### Key Components
- **`runEndLine(endsAt, boundMinutes)` in `dispatch.ts`**: builds the one line from a fixed prefix, so the runner can find a parked copy by exact text. Without it, a resumed run would carry a stale end time.
- **`run-end` block in `buildBotPrompt`**: placed after the decision-marker block, so the line sits beside the instruction it points at. It is empty when no `endsAt` is passed.
- **`placeRunEndLine` in `runner.ts`**: swaps or inserts the line in a parked prompt, beside `placeWorkingLine` (`runner.ts:1192`).
- **Ceiling branch in the control timer (`runner.ts:2208-2230`)**: one `statSync` per poll, shared with the stall branch. It sets `ended` to `output-capped` and aborts, the way the stall branch does.

### Data Flow
`boundSeconds` (`runner.ts:1792`) plus `Date.now()` just before `buildBotPrompt` gives `endsAt`. The prompt goes to the child. While the child runs, the control timer reads, in order: the stop request, the stuck judge (from 020/011), the output ceiling, then the stall bound. `ended` becomes the outcome's reason (`runner.ts:2287-2288`). `output-capped` joins the stopped list (`runner.ts:2313`) so no answer is decoded, then the drain routes it to quarantine (`request-drain.ts:208`).

### Decisions
- **End time, not minutes alone**: the child can compare an absolute time against `date -u`. A minute count alone drifts from the moment it is read.
- **Stated time from prompt build, not spawn**: the prompt is built before the child starts, so the stated time is a little earlier than the kill. Early is safe. Late would be wrong.
- **Key `max_output_mib`, 1 to 1024**: MiB matches the existing 20 MiB post-run read in the same unit. A floor of 1 keeps a typo from ending every run at once.
- **Class `budget`, no retry**: the ceiling is a limit the bot chose, like `maxDurationReached`, and a second run would write the same output again.
- **Refused for the kinds `stall_minutes` refuses**: those kinds write only when they end (`definition.ts:159`), so a live ceiling cannot act on them.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes no reported finding, so the addendum lists the surfaces that read what it changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `buildBotPrompt` callers | `runner.ts:2125` and tests | update the runner, tests pass no `endsAt` and keep their pins | `rg -n 'buildBotPrompt\(' .skilled/skills/system-skilled-bots/runtime` lists every caller |
| `FAILED_RUN_REASONS` routing test | `request-queue.vitest.ts:447-532` holds a row per reason | update | The routing cases print 0 failed |
| Status and the bots-tui screen | Show an exit reason as its string | unchanged, not a reason-specific consumer | `rg -n -e '"stalled"' -e maxDurationReached .skilled/skills/system-skilled-bots/runtime/bots-tui/src` prints nothing |
| `run-cost.ts` | Reads 20 MiB of stdout after the run | unchanged; a ceiling above 20 keeps today's `unreported` rule | The run-cost suite prints 0 failed |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms the 020/011 merge and records the baselines. Implementation writes each failing test first, then the end line, the resume swap, the key, the ceiling and the routing, then the docs. Verification runs the targeted files, typecheck and the scope checks.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Sibling seams from the completeness check

Every file below is also changed by the 024 siblings named in its row, per each sibling's spec.md Files to Change. Whichever child merges second rebases onto the first and keeps both changes. Doc files take appended rows or sections only.

| File | Also changed by |
|------|-----------------|
| `USER-GUIDE.md` | 024/001, 024/003, 024/004, 024/006, 024/007, 024/009, 024/010, 024/011, 024/012 |
| `bot-definition.md` | 024/004 |
| `definition.ts` | 024/010 |
| `definition.vitest.ts` | 024/010 |
| `dispatch.ts` | 024/005 |
| `dispatch.vitest.ts` | 024/005 |
| `resume.vitest.ts` | 024/007 |
| `run-record.ts` | 024/001, 024/005, 024/006, 024/007 |
| `runner.ts` | 024/003, 024/004, 024/005, 024/006, 024/007, 024/010 |
| `runner.vitest.ts` | 024/003, 024/006 |

<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `runEndLine`, the `run-end` block, `max_output_mib` parsing and refusals | vitest, `dispatch.vitest.ts`, `definition.vitest.ts` |
| Integration | A stub child's prompt, a resumed prompt, a fake child writing 2 MiB under a 1 MiB ceiling, the same child with no ceiling, the drain's quarantine | vitest, `runner.vitest.ts`, `resume.vitest.ts`, `run-control.vitest.ts`, `request-queue.vitest.ts` |
| Manual | None. No real executor, credential or host is used | - |

Each new case is written and run before its code, and its failure on the old code is recorded in `goal.md`. The full suite is the coordinator's merge gate, not this phase's.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 020/011 schedule-and-queue-guards merged | Internal | Yellow: built, fixing review findings | The timer, the no-retry Set and the reason list conflict |
| 020/012 grants-and-secrets, 020/013 spec-kit-and-git-integration | Internal, in flight | Yellow | Both list `runner.ts` and `dispatch.ts`. A rebase before the merge gate |
| 022/010 credential-gateway | Internal, in flight | Yellow | Lists `dispatch.ts` and `definition.ts` and adds `cost-capped`, likely beside `output-capped` in the no-retry set |
| 024 siblings 006 tool-result-scan and 010 cross-run-spend-window | Internal, planned | Yellow | Likely `runner.ts` post-run code and `definition.ts` keys. Keep each change in its own branch or entry |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A run with neither key set changes in any way but the prompt line, or a ceiling ends a run that stayed under it.
- **Procedure**: Revert the phase commit with `git revert <sha>`. The ceiling has no stored state, and a bot file that still names `max_output_mib` is then refused as an unknown key, so the operator removes the line.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 020/011 merged into this branch | Implementation |
| Implementation | Setup baselines and failing tests | Verification |
| Verification | Implementation | The coordinator's merge gate |
<!-- /ANCHOR:phase-deps -->

---

<!-- ANCHOR:effort -->
## L2: EFFORT ESTIMATION

| Phase | Complexity | Estimated Effort |
|-------|------------|------------------|
| Setup | Low | 30 minutes |
| Implementation | Low | 4 to 6 hours |
| Verification | Low | 1 hour |
| **Total** | | **Under one day** |
<!-- /ANCHOR:effort -->

---

<!-- ANCHOR:enhanced-rollback -->
## L2: ENHANCED ROLLBACK

### Pre-deployment Checklist
- [x] The targeted test files print 0 failed in the build worktree. Evidence: goal log row `Verification`: 273 passed, 0 failed.
- [x] A bot with neither key set runs with only the new prompt line different. Evidence: the absent-key cases in `definition.vitest.ts` and `run-control.vitest.ts` passed.

### Rollback Procedure
1. Revert the phase commit.
2. Rerun `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/run-control.vitest.ts tests/request-queue.vitest.ts)` and read 0 failed.

### Data Reversal
- **Has data migrations?** No
- **Reversal procedure**: None. Old run records keep `output-capped` as a plain reason string.
<!-- /ANCHOR:enhanced-rollback -->
