---
title: "Feature Specification: Phase 8: run-end-time-and-output-ceiling"
description: "A bot run is never told when it will be killed, so it learns its time bound only when the timeout ends it with nothing to show. A child can also write output without limit while it runs. This phase adds a prompt line with the run's absolute end time and an opt-in stream-byte ceiling that ends a run output-capped, never retried."
trigger_phrases:
  - "run end time and output ceiling"
  - "phase 8 run end time and output ceiling"
  - "run end time prompt line"
  - "max_output_mib output-capped"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 8: run-end-time-and-output-ceiling

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Implemented |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 8 of 12 |
| **Predecessor** | 007-withdrawn-and-success-line |
| **Successor** | 009-bot-readiness-report |
| **Handoff Criteria** | A fake child's prompt carries the run's end time, a fake child that writes past its ceiling ends `output-capped` and its request is quarantined, and the bots suite passes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the Omega recommendations build. It carries Omega research ranks 8 and 9 (sections 2.8 and 2.9 of `../../023-omega-research/research/research.md`). Both are effort S and risk Low. The research placed them as amendments to `020-bots-logic-build/011-schedule-and-queue-guards`. That phase is already built, so they land here, on top of it.

**Scope Boundary**: The prompt builder, the runner's control timer and its exit routing, the definition parser and the drain's no-retry set. The child's own tool loop, the stdout file descriptor and the stall watchdog's rule stay as they are.

**Dependencies**:
- The merge of `020-bots-logic-build/011-schedule-and-queue-guards` into this branch. It adds the stuck-loop judge to the same control timer and `stuck-repeating-error` to the same no-retry set and reason list this phase extends.

**Deliverables**:
- A prompt line that states the run's absolute end time in ISO UTC and asks for a partial answer or a decision line before it
- An opt-in `max_output_mib` key that ends a run whose stdout log reaches the ceiling as `output-capped`
- `output-capped` in the drain's no-retry set, so the request is quarantined at once
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A run never learns when it will be killed. The runner computes the bound at `runner.ts:1789-1792`, builds the prompt at `runner.ts:2124-2125`, and only the side file's kill deadline at `runner.ts:2264` holds the time. `buildBotPrompt` at `dispatch.ts:608` joins the exemption, spec-folder, working-place, checkout, memory, skills, decision-marker, recovery, agents, body and request blocks, and none states a time bound. A child that runs to its bound ends `maxDurationReached` with no answer. Separately, the child writes stdout straight to a file descriptor (`system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1842-1849`), so nothing caps its output while it runs. The only caps are after the fact: the 20 MiB post-run read (`run-cost.ts:432`), past which a summed kind's cost reads `unreported` (`run-cost.ts:471`), and the 1 MiB trim of job logs (`state-root.ts:676`).

### Purpose
A run is told its end time up front and can hand back what it has, and an operator who sets an output ceiling gets a run that stops at it by name and is not retried.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'ends at|end time|deadline|minutes left|time limit' .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
(no output, exit 1)
$ rg -n 'output-capped|max_output|maxOutput' .skilled/skills/system-skilled-bots/runtime/lib
(no output, exit 1)
$ rg -n 'export const STDOUT_READ_BYTES' .skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts
432:export const STDOUT_READ_BYTES = 20 * 1024 * 1024;
```

Measured on `3dde91c9091`, 2026-12-13, from the checkout root. The first search shows the prompt builder states no time bound. The second shows no output ceiling exists.
<!-- /ANCHOR:measured-behavior -->

### Omega Reference
- Rank 8: Omega's `packages/core/src/run-deadline.ts:26-27` sends one in-loop message at 90% of the deadline: "Finish now: give your final answer or run your last command." Bots has no tool-loop seam, so it takes the weaker up-front form: one prompt line with the absolute end time.
- Rank 9: Omega's `SandboxPolicy.maxOutputBytes` (`packages/core/src/types.ts:1414-1419`) truncates one command's result and marks it `truncated: true`. Bots cannot truncate, because the child owns the file descriptor, so it can only end the run, opt-in, under its own no-retry reason.

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a `run-end` prompt block built by one exported function, with a fixed line prefix, that states the end time in ISO UTC, the bound in minutes, a pointer to `date -u`, and asks for a partial answer or a `[NEEDS-DECISION]` line before the end.
- Pass the end time from the runner: the time just before the prompt is built plus the run's bound, so the stated time is never later than the real kill.
- Swap the line in a resumed run's parked prompt by its exact prefix, the way `placeWorkingLine` (`runner.ts:1192`) swaps the working-place line, or insert it when the parked prompt has none.
- Add an optional `max_output_mib` key, a whole number from 1 to 1024, read by the runner's control timer from the stdout log's size, that ends the run as `output-capped`, class `budget`.
- Add `output-capped` to the drain's no-retry set, the runner's failed-reason list, its detailed exits and its stopped list, so no answer is decoded from a cut stream.

### Out of Scope
- A mid-run nudge at 90% of the bound - it needs a tool-loop seam bots does not have, and the research eliminated it.
- Truncating output and letting the run go on - the child owns the file descriptor.
- Turning the ceiling on by default - an existing bot must run as today.
- A ceiling on stderr - the audited runner already stops collecting stderr at 10 MiB (`executor-audit.ts:2046`).
- Status, screen or feature-catalog rendering of the new reason - status shows the reason string as it does for `stalled`, and the catalog is a later docs pass.

### Files to Change

`$S` is `.skilled/skills/system-skilled-bots`, `$L` is `$S/runtime/lib` and `$T` is `$S/runtime/tests`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$L/dispatch.ts` | Modify | `runEndLine`, its prefix constant and the `endsAt` input of `buildBotPrompt` |
| `$L/runner.ts` | Modify | Compute `endsAt`, swap it on resume, check the ceiling in the control timer, route `output-capped` |
| `$L/run-record.ts` | Modify | The `OUTPUT_CAPPED` exit constant |
| `$L/definition.ts` | Modify | `max_output_mib` key, `maxOutputMib` field, its two refusals |
| `$L/request-drain.ts` | Modify | `output-capped` joins `NO_RETRY_FAILURES` |
| `$S/assets/bot-template.txt` | Modify | The commented `max_output_mib` key |
| `$S/skilled-bot-creation/references/bot-definition.md` | Modify | The key, its refusals and the end-time line |
| `$S/USER-GUIDE.md` | Modify | One paragraph on the end-time line and the ceiling |
| `$T/dispatch.vitest.ts` | Modify | The end line, present and absent |
| `$T/runner.vitest.ts` | Modify | The stub child's prompt carries the end time |
| `$T/resume.vitest.ts` | Modify | A resumed prompt carries one current end line |
| `$T/definition.vitest.ts` | Modify | `max_output_mib` parse and refusals |
| `$T/run-control.vitest.ts` | Modify | The ceiling ends a run, no ceiling leaves it alone |
| `$T/request-queue.vitest.ts` | Modify | The routing row for `output-capped` |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `buildBotPrompt` given `endsAt` adds exactly one line that starts with the exported prefix, holds the ISO UTC time it was given, the bound in whole minutes, `date -u` and `[NEEDS-DECISION]`. Without `endsAt` the prompt is byte-identical to today's. |
| REQ-002 | A dispatched run that is not a resume hands its child a prompt whose end time lies between the time before `runBot` was called plus the bound and the child deadline in its side file minus `DISPATCH_KILL_GRACE_MS`. |
| REQ-003 | A resumed run's prompt carries exactly one end line, the current one, whether the parked prompt held an older line or none. |
| REQ-004 | `max_output_mib` absent reads as no ceiling. A whole number from 1 to 1024 is kept. Any other value is refused `max_output_mib-invalid`, and the key on `native`, `cli-pi`, `cli-cursor`, `cli-devin` or `cli-mistral-vibe` is refused `max_output_mib-unsupported`. |
| REQ-005 | A run whose stdout log reaches its ceiling is ended through the abort signal and recorded failed with reason `output-capped`, class `budget`, and a detail that names the bytes and the ceiling and holds no output text. No answer is decoded or delivered from it. |
| REQ-006 | The drain quarantines an `output-capped` request at once and never runs it again. `FAILED_RUN_REASONS` lists the reason and the routing test holds its row. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-007 | A run under its ceiling, or with no ceiling, keeps today's behavior: a child that writes 2 MiB completes clean with no key set and with `max_output_mib: 4`. |
| REQ-008 | The bot template, the definition reference and the user guide name `max_output_mib`, its range, `output-capped` and the end-time line. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Every new test fails on the code before the change and passes after it.
- **SC-002**: `(cd $S/runtime && npx vitest run --no-coverage)` prints 0 failed and `npm --prefix $S/runtime run typecheck` exits 0 in the build worktree.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `020-bots-logic-build/011-schedule-and-queue-guards` merged | Its stuck judge and `stuck-repeating-error` change the same timer, Set literal and reason list, so a build before it conflicts | Build after the merge. The Definition of Ready checks for `STUCK_REPEATING_ERROR` in `runner.ts`. |
| Risk | A test that pins a whole composed prompt breaks when every run gains the line | Med | The line is added only when `endsAt` is passed. Only the runner passes it, and the builder fixes any runner-level prompt pin in the same task. |
| Risk | A prompt near the 32,000-character budget now crosses it and is refused `prompt-over-budget` | Low | The line stays under 300 characters, and the refusal already names the block that crossed. |
| Risk | Sibling phases edit `runner.ts`, `dispatch.ts`, `definition.ts` and `request-drain.ts` at the same time | Med | Each addition is its own entry or branch. plan.md names the siblings, and the builder rebases before the merge gate. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The ceiling adds at most one `statSync` of the stdout log per control poll, shared with the stall check when both are set.
- **NFR-P02**: The end line adds under 300 characters to a prompt.

### Security
- **NFR-S01**: The ceiling reads only the stdout log's size, never its content. The `output-capped` detail and the run record hold byte counts only. A test greps the record for a marker the fake child wrote and finds none.
- **NFR-S02**: The end line carries only a time and a minute count. No environment value, secret or path enters it, and no secret is ever logged by either change.

### Reliability
- **NFR-R01**: The ceiling is off unless a bot sets it. The stated end time comes from the same host clock as the kill and is never later than it.
- **NFR-R02**: The ceiling may overshoot by one control poll of output, about one second. The reference doc says the ceiling is approximate by that much.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a bot with no `max_output_mib` gets no ceiling, and a caller that passes no `endsAt` gets today's prompt.
- Maximum input: `max_output_mib: 1024` is kept, and 1025 is refused `max_output_mib-invalid`. A child that writes a burst past the ceiling inside one poll is ended at the next poll, and the detail names the size it reached.
- Failure path: a stdout log not yet written reads as 0 bytes and never trips the ceiling. A stop request in the same poll keeps `stopped-by-operator`, and the stuck judge, once merged, is read before the ceiling.
- Resume: a parked prompt built before this change has no end line, so the current one is inserted after the working-place line. A parked prompt with an old line gets it replaced, never doubled.
- Boundary: a log whose size equals the ceiling in bytes trips it. One byte under does not.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | Five runtime files, three docs, six test files, about 150 lines of code |
| Risk | 8/25 | No auth or API change. Off by default. A hot shared runner seam |
| Research | 4/20 | The research settled both designs |
| **Total** | **22/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does `output-capped` count toward the failure streak? Proposed yes: the ceiling is the bot's own choice and a bot that keeps hitting it is the author's to fix, as `maxDurationReached` is. The builder confirms it against `STREAK_EXEMPT_REASONS` and records the outcome in `goal.md`.
- Should a kind with no shell tool still get the `date -u` pointer? Proposed yes: the line still states the end time, and the pointer reads "when you can".
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../023-omega-research/research/research.md`, sections 2.8 and 2.9
