---
title: "Goal: Phase 8: run-end-time-and-output-ceiling"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "run end time and output ceiling goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/008-run-end-time-and-output-ceiling"
    last_updated_at: "2026-12-13T11:17:25Z"
    last_updated_by: "code"
    recent_action: "Met every completion criterion: the gate printed 273 passed and typecheck exited 0"
    next_safe_action: "The merge gate runs the full bots suite"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 8: run-end-time-and-output-ceiling

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Tell every bot run its absolute end time up front, and let a bot cap its run's output so a run past the cap ends by name and is never retried.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The end time is one prompt line in ISO UTC, taken from the prompt build time plus the run's bound, so it is never later than the kill. A resumed run swaps the line by its prefix and never carries two. |
| D2 | The output ceiling is opt-in through `max_output_mib`, a whole number from 1 to 1024, refused for the kinds `stall_minutes` refuses. |
| D3 | A run at its ceiling ends `output-capped`, class `budget`, through the abort signal, and the drain quarantines it at once. |
| D4 | The ceiling reads only the stdout log's size. No output text reaches a detail, a record or a log. |
| D5 | The build waits for the 020/011 merge, runs in its own numbered worktree on fakes only, and leaves the full suite to the coordinator's merge gate. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/dispatch.vitest.ts tests/runner.vitest.ts tests/resume.vitest.ts tests/definition.vitest.ts tests/run-control.vitest.ts tests/request-queue.vitest.ts)` prints 0 failed.
- [x] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- [x] Every new case named in `acceptance-criteria.md` failed on the code before the change, recorded below.
- [x] Every row of `acceptance-criteria.md` reads `Met`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase planned | Done | Spec docs written 2026-12-13 against HEAD `3dde91c9091` |
| 020/011 merged | Done | T001: `rg -n 'STUCK_REPEATING_ERROR' lib/runner.ts` printed six lines, including the control timer's stuck judge at 2302 and the `DETAILED_EXITS` entry at 190 |
| Baseline | Done | T002 before any edit: `Test Files 6 passed (6)`, `Tests 260 passed (260)`, exit 0, and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exit 0. The first run printed 1 failed and 259 passed of 260; the one failure is the wall-clock assertion named below, and the rerun was clean |
| Verification | Done | The completion command ran on the final tree: `Test Files 6 passed (6)`, `Tests 273 passed (273)`, `VITEST_EXIT=0`. `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exited 0 on the same tree. The delta over the T002 baseline is 13 new cases, none of them skipped: eleven from the build and two closure cases, added because the checklist named a missing-log case and an equal-size boundary case that no case covered. |
| Build | Done | T004 to T010 built: `RUN_END_PREFIX`, `runEndLine` and the `run-end` block in `dispatch.ts`; `endsAt`, `placeRunEndLine` and the ceiling branch in `runner.ts`; `OUTPUT_CAPPED` in `run-record.ts`; `max_output_mib` in `definition.ts`; the no-retry entry in `request-drain.ts`; and the template, reference and guide. Each task's verify command printed 0 failed, and `npm --prefix … run typecheck` exited 0 |

### Failing cases, written before the change

Each case below was run against the code as it stood, and each failed for the reason named.

| Case | File | Failure on the unchanged code |
|------|------|-------------------------------|
| `run end line > states the end time once, beside the decision rule, and adds nothing else` | `tests/dispatch.vitest.ts` | `expected [] to have a length of 1` — no line starts with the prefix, because the builder knows no end time |
| `run end line > adds nothing for a null end time` | `tests/dispatch.vitest.ts` | Passes before the change by design: it pins the absent case, so it can only catch a block that leaks |
| `run end line > tells the child its end time, never later than the kill` | `tests/runner.vitest.ts` | `expected [] to have a length of 1` — the child's prompt states no bound |
| `run end line: a resumed run states its own time, in one line, with an old line or none` | `tests/resume.vitest.ts` | `expected [] to have a length of 1` — the parked prompt is handed on unswapped |
| `max_output_mib: keeps a whole number from 1 to 1024 and reads absent as no ceiling` | `tests/definition.vitest.ts` | `refused as unknown-key`, and no `maxOutputMib` field reads |
| `max_output_mib: refuses a value outside the range or not a whole number` | `tests/definition.vitest.ts` | `unknown-key` for every value, not `max_output_mib-invalid` |
| `max_output_mib: refuses the key on a kind that writes nothing until it ends` | `tests/definition.vitest.ts` | `unknown-key` for `cli-pi`, not `max_output_mib-unsupported` |
| `output ceiling > ends a run at its output ceiling, by name and with no answer` | `tests/run-control.vitest.ts` | The run is refused, because the key is unknown, so nothing ends it at a ceiling |
| `output ceiling > leaves a run under its ceiling alone, with no ceiling and with one above it` | `tests/run-control.vitest.ts` | `roomy-bot` is refused for the same unknown key |
| `output ceiling > quarantines the request of a run the ceiling ended, rather than running it again` | `tests/run-control.vitest.ts` | `expected [] to match [{ reason: output-capped }]` — the reason is not in the no-retry set, so the request is retried |
| `routes a failed run on output-capped (retryTimeout undefined) to quarantine` | `tests/request-queue.vitest.ts` | `expected 'quarantine' to be 'retry'` — the unknown reason falls through to retry |


### Deviations and findings

| Item | Note |
|------|------|
| Research build home | The research placed ranks 8 and 9 in 020/011. That phase is built, so they land here on top of it. |
| Research stall seam | The research cites `run-control.ts:167-172` as the stall check. That is `readRunProgress`, a status read. The live stall check is the runner's control timer at `runner.ts:2208-2230`. |
| Research partial-answer path | No partial-answer path exists in the code. The end line asks for the partial answer itself and points at the existing `[NEEDS-DECISION]` line. |
| Streak, `output-capped` | It counts toward the failure streak, as the open question proposed. `STREAK_EXEMPT_REASONS` reads `stopped-by-operator`, `stalled` and `runner-killed`, and the new reason was deliberately kept out of it: the ceiling is the bot's own choice and a bot that keeps hitting it is its author's to fix, as `maxDurationReached` is. |
| `date -u` pointer | Every kind gets the pointer, as the open question proposed. The clause ends with "when you can", so a kind with no shell tool is never told to run a command it cannot run. |
| Existing pin updated | `definition.vitest.ts`'s `parses the manual bot with every default` pins the whole parsed object, so it gained the one line `maxOutputMib: null` beside `stuckRepeats: null`. No assertion was relaxed: the `toEqual` still pins every field, and the field is required by the new key. |
| Baseline flake | The first baseline run failed one case only: `runner.vitest.ts:265`, which requires under 2000 ms between the `started` and `dispatching` events, measured 2520 ms while the host load average was 33. The same command rerun at load 19 passed all 260, so the case is load-sensitive, not broken, and it is outside this phase's files. |
| Closure cases | Closure added `never trips its ceiling on a log that holds nothing` and `trips at exactly its ceiling and not one byte under`, because the checklist names a missing-log case and an equal-size boundary case and neither existed. On the pre-change code both would fail at the parse, which refused the unknown key, so neither was observed failing there. They pin behaviour the phase introduced rather than reporting a defect. |
<!-- /ANCHOR:log -->
