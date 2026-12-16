---
title: "Review: 008-run-end-time-and-output-ceiling"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "008-run-end-time-and-output-ceiling review"
importance_tier: "normal"
contextType: "general"
---

# Review: 008-run-end-time-and-output-ceiling

Reviewed commit `107e629307b` against base `76778e179c3` (the `679-bots-claude-code-dark-match` merge-base), reading the whole diff and every changed file. No P0 and no P1. Four P2s, all cosmetic or test-shape. All eight acceptance rows hold as written, and both completion commands pass on this tree.

## 1. Findings

| ID | Severity | Location | What is wrong | Why it matters | Suggested fix |
|----|----------|----------|---------------|----------------|---------------|
| R1 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2209` | `boundMinutes` is `Math.round(boundSeconds / 60)`, so a `timeoutSeconds` that is not a multiple of 60 rounds up: 100 s states "2 minutes" and 101 s states "2 minutes". | The end line is the only bound a child sees before its kill. Rounding up states more time than exists, which is the direction the spec's own rule rejects, and only the ISO time stays exact. A child that plans to the minute count overruns by up to 30 s before the kill lands. | `Math.max(1, Math.floor(boundSeconds / 60))`, so the stated minutes never exceed the real bound. |
| R2 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1293` | `placeRunEndLine` replaces the first line that starts with `RUN_END_PREFIX`, wherever it sits, so a body line, an AGENTS.md line or an escaped request-block line that begins `Your run ends at ` is silently replaced on a resume. | The function beside it, `placeWorkingLine`, deliberately refuses to replace body text and places by position instead. Prefix-only matching is the one way the new line can drop authored prompt text, and the untrusted request block is the one place that text can come from outside the bot. | Match the shape as well as the prefix: `line.startsWith(RUN_END_PREFIX) && /^\d{4}-\d{2}-\d{2}T/.test(line.slice(RUN_END_PREFIX.length))`, and insert by position when nothing matches. |
| R3 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1299` | The `place === -1 ? 2` fallback is unreachable: `placeWorkingLine` always leaves a working-place line behind and its refusal returns before this runs. Index 2 is a magic position no test can reach. | Dead code in a hot resume path, and if it ever did run it would land the end line above the goal block rather than beside the working place. | Drop the fallback and splice at `place + 1`, or keep it and give it a case that builds a prompt with no working-place line. |
| R4 | P2 | `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts:1483`, and the AC-002 row it backs | The upper bound is checked against `record.dispatch.dispatchedAt + bound`, not against the side file's `child.deadline - DISPATCH_KILL_GRACE_MS`, which is what REQ-002 and AC-002 name. | The proxy is sound only while the deadline stays `spawn + bound + grace`. A later change to the grace, or to where the deadline is stamped, moves the real kill and leaves this test green while the stated time drifts past it. | Read the child deadline from the run's side file, the way `tests/side-file-before-token.vitest.ts` already does, and assert against it directly. |

## 2. What I verified, and how

Every command ran with `SKILLED_BOTS_STATE_ROOT` and `HOME` pointed at a fresh folder under `$TMPDIR`. The revert and mutation runs used a copy of the skill tree under my own scratch subfolder with `node_modules` symlinked, never this worktree and never the real bots state.

### The two completion commands

| Command | Result |
|---------|--------|
| `npx vitest run --no-coverage` over the six named files | `Test Files 6 passed (6)`, `Tests 273 passed (273)`, exit 0 (789.58 s) |
| `npm run typecheck` | exit 0, no output |
| `npx vitest run --no-coverage tests/cli-golden-output.vitest.ts` | `Test Files 1 passed (1)`, `Tests 1 passed (1)`, exit 0 |

273 is the 260 baseline plus the 13 new cases: twelve new `it` blocks and one new row in the `it.each` routing table. The number reconciles with the diff, so nothing was added or dropped silently.

### Each acceptance row against the code

- AC-001: the `run-end` block is `[]` without `endsAt`, `blocks.filter((block) => block.lines.length > 0)` drops it, so the prompt is byte-identical, and the test proves it by comparing the prompt with the one line removed. The line measures 270 characters, under the 300 NFR. I ran `dispatch.vitest.ts -t 'run end line'`: `2 passed | 42 skipped (44)`, exactly the count the row records.
- AC-002: `endsAt` is `Date.now() + boundSeconds` stamped before `buildBotPrompt`, and the child deadline is stamped later in `onSpawn` as `Date.now() + boundSeconds + DISPATCH_KILL_GRACE_MS`, so the stated time is never later than the kill. The test covers it through the dispatch stamp; see R4 for the shape it does not read.
- AC-003: `placeRunEndLine` replaces by prefix or inserts after the working-place line, and the resume test parks a real run, rewrites the item's prompt with and without the line, and reads the stub receipt. Exactly one line, with the resumed run's own time.
- AC-004: the parse mirrors `stall_minutes` and `stuck_repeats` line for line, including the `runtime !== null` guard, and `maxOutputMib` is carried as `null` when absent. 1 and 1024 are kept; 0, 1025, 1.5 and `"big"` are refused `max_output_mib-invalid`; `cli-pi` is refused `max_output_mib-unsupported` through the same `STALL_UNJUDGED_KINDS` set the spec names.
- AC-005: the ceiling branch sits in the control timer after the stop request and the stuck judge, aborts `control`, and sets `{reason: OUTPUT_CAPPED, class: 'budget', detail: "<size> bytes written of a <ceiling> byte ceiling"}`. `OUTPUT_CAPPED` is in `DETAILED_EXITS`, so the detail reaches `record.exit.detail`, and in the `stopped` list, so `decoded` is null and no answer leaves a cut stream. The drain and the record carry sizes only.
- AC-006: `NO_RETRY_FAILURES` routes to `quarantine` before the retry fallback, and `output-capped` is in both the set and `FAILED_RUN_REASONS`. The existing `holds a row for every reason a failed run can end on` test fails if either side forgets the other, so the pair cannot drift.
- AC-007: the fake child writes 2 MiB and exits; with no key and with `max_output_mib: 4` the run completes. The ceiling is off unless the key is set, and a bot that sets neither still pays no extra `statSync`.
- AC-008: `rg -c 'max_output_mib'` prints 1 for the template, 1 for the definition reference and 3 for the user guide, and the reference names `output-capped`, the class, the streak and the end line. Those three files are the only places outside `runtime/lib` and `runtime/tests` that name the key set, so no key listing is left stale.

### The new tests fail without the change

Two independent checks, because reverting the library files alone mostly proves that new exports did not exist.

Reverted the five library files to the base commit and kept the tests:

| Filter | Result |
|--------|--------|
| `definition.vitest.ts -t 'max_output_mib'` | `3 failed | 51 skipped (54)`, exit 1. The failures are the real defect: `expected undefined to be null`, and both refusal cases fail because the base parser refuses the key as unknown. |
| `request-queue.vitest.ts -t 'output-capped'` | `1 failed | 61 skipped (62)`, exit 1, `expected 'retry' to be 'quarantine'`. |
| `run-control.vitest.ts -t 'no ceiling'` | `1 failed | 11 skipped (12)`, exit 1, `roomy-bot: expected { kind: 'refused' } to match { kind: 'completed' }`, the unknown-key refusal the row predicts. |

Removed one behaviour at a time from the HEAD code, keeping every export:

| Mutation | Result |
|----------|--------|
| Drop `endsAt` and `boundMinutes` from the `buildBotPrompt` call | `runner.vitest.ts -t 'run end line'`: `1 failed | 93 skipped (94)`, `expected [] to have a length of 1` |
| Do not call `placeRunEndLine` on a resume | `resume.vitest.ts -t 'run end line'`: `1 failed | 6 skipped (7)`, `an old line: expected [] to have a length of 1` |
| Disable the ceiling branch | `run-control.vitest.ts -t 'output ceiling'`: `3 failed | 2 passed | 7 skipped (12)`, the two capping cases by 60 s timeout and the drain case by assertion |
| Remove `OUTPUT_CAPPED` from `NO_RETRY_FAILURES` | `request-queue.vitest.ts -t 'output-capped'`: `1 failed | 61 skipped (62)`, `expected 'retry' to be 'quarantine'` |

So each new case is load-bearing for its own behaviour, not merely for a new export.

### Failure paths and edges

An absent or unwritten stdout log reads as 0 bytes in the `statSync` catch and can never reach a ceiling; a stop request in the same poll keeps `stopped-by-operator` and the stuck judge is read first; one `statSync` serves both the ceiling and the stall bound; the equality case trips and one byte under does not, and the detail then names the same number twice. A resumed prompt weighs against the prompt budget after the line is swapped. A ceiling hit after the child has already exited still records `output-capped` and discards the answer, which the spec specifies ("a log whose size equals the ceiling in bytes trips it", "no answer is decoded from a cut stream"), so I record it as intended rather than as a finding.

### Security

No secret, environment value or path enters the line: it holds a time, a minute count and fixed prose. The ceiling reads `statSync(...).size` only, so no output text reaches a detail, a record or a log, and the new case greps the record file for the marker the fake child wrote and finds none. Every added child is `process.execPath -e`; no new test starts an executor, opens a socket or names a host. No bypass or skip-permission flag is added.

### Backward compatibility

`buildBotPrompt` gains two optional inputs and its `run-end` block is empty without them, so `conversation.prepareHumanMessage` still composes byte-identical text. The prompt-order docstring matches the new block order. `max_output_mib` joins the closed key set, so no existing BOT.md changes meaning, and the run record keeps `exit.reason` as a free string, which `status.ts` and `status-index.ts` render without a reason allowlist. `cli-golden-output.vitest.ts` passes, so no CLI text moved.

### Comment hygiene

`git diff -U0 ... -- .skilled/` filtered for spec numbers, phase numbers, task ids, requirement ids and ADR references prints nothing. The new comments explain the why (the safe direction of the stated time, one size read serving two checks, sizes only).

## 3. Residual risk

The full bots suite belongs to the coordinator's merge gate and was not run here. The two boundary cases and the ceiling cases are wall-clock and load sensitive: their 60 s timeouts held on this machine but they are the first candidates for a flake under heavy load. R4's proxy is the only place where a green test could survive a change to the kill it is meant to bound.

COUNTS p0=0 p1=0
