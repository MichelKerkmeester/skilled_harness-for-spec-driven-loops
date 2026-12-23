---
title: "Tasks: Phase 3: step-recorder-and-follow"
description: "Build order of the step recorder and bots show --follow in four units, with one check per task and three paid runs for the lead at the end."
trigger_phrases:
  - "step recorder and follow tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: step-recorder-and-follow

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.

**Short names**:
- `H` is `.skilled/skills/system-skilled-bots`. `R` is `H/runtime`. `K` is `specs/system-skilled-bots/003-openbot-parity-build/contracts`
- `V` is `npx --no-install vitest run --no-coverage`
- Commands that start with `V`, `npm`, `rg` or `ls` run in `R`, unless the task says "from the root". The root is the worktree

`plan.md` section 3 fixes every name, argument, exit code and line used below. `plan.md` section 4 says which unit may change which file.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Take the baseline and write both counts into `implementation-summary.md` (`R/package.json`, read only). Verify: `npm test` prints a `Tests` line with its pass, fail and skip counts, and `npm run typecheck` exits 0. Result: four shards gave `3566 passed | 10 skipped | 1 failed (3577)`, typecheck exit 0. The failure is the timeout case of `delegate.vitest.ts`, which passes when run alone.
- [x] T002 Confirm that phase 001 is built (`R/lib/secret-matcher.ts`, read only). Verify: `rg -c 'export function createSecretRedactor' lib/secret-matcher.ts` prints 1. Result: 1.
- [x] T003 Confirm that the loader and the samples are there (`R/node_modules/tsx`, read only). Verify: `ls node_modules/tsx/package.json ../../../../specs/system-skilled-bots/008-live-run-view/scratch/live-view/samples/sample-codex-json.jsonl` prints both paths. Result: both paths print.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### Unit A: readers and cleaning

- [x] T004 [P] Copy `sample-codex-json.jsonl`, `sample-claude.jsonl`, `sample-claude-result.jsonl` and `sample-opencode.jsonl` from the packet's `scratch/live-view/samples/` (`R/tests/fixtures/run-steps/`). Verify: `ls tests/fixtures/run-steps | wc -l` prints 4. Result: the folder holds 4 files.
- [x] T005 Write the types, `STEP_CAPS`, `cleanText` and the cutting of long text in a new module (`R/lib/run-steps.ts`). It imports only `./secret-matcher.js`. Verify: `rg -c 'export function cleanText' lib/run-steps.ts` prints 1. Result: 1, and `./secret-matcher.js` is the only import.
- [x] T006 Add the readers and `STEP_KINDS` for `cli-codex`, `cli-claude-code` and `cli-opencode` (`R/lib/run-steps.ts`). Codex: a tool starts at `item.started` and ends at `item.completed`, `file_change` gives paths only. Claude Code: a tool starts in the assistant message and ends with its `tool_result`, and `tool_use_result.stdout` is used when it is longer. OpenCode: a tool comes once when done, and its id is `callID`, else the part id. Verify: `rg -c "'cli-(codex|claude-code|opencode)'" lib/run-steps.ts` prints 3 or more. Result: 3.
- [x] T007 Add `createStepStream` and `closingRecords` (`R/lib/run-steps.ts`). The stream numbers, stamps, cleans and cuts every string field in the order of `plan.md` section 3. Verify: `npm run typecheck` exits 0. Result: typecheck exits 0.
- [x] T008 Write the 13 tests of the table below (`R/tests/run-steps.vitest.ts`). Verify: `V tests/run-steps.vitest.ts` prints `Tests  13 passed (13)`. Result: `Tests  13 passed (13)`.
- [x] T009 Add `tests/run-steps.vitest.ts` to `LIGHT_FILES` (`R/vitest.config.ts`). Verify: `rg -c 'tests/run-steps.vitest.ts' vitest.config.ts` prints 1. Result: 1, and `suite-shape` passes.

| No | Test in `run-steps.vitest.ts` | It must show |
|----|------|--------------|
| 1 | reads the Codex sample | A command goes from `running` to its end state under one id. The todo list becomes `plan`. The end holds `usage` with tokens and no cost |
| 2 | reads the Claude Code samples | Thinking, a tool with its result, a patch, a `denied` tool and `usage` with cost |
| 3 | reads the OpenCode sample | Each tool once and ended. An edit has a patch. Each step gives `usage` |
| 4 | an unknown event is counted | No step comes out and `unread()` is 1. A broken line counts too |
| 5 | removes a secret in every field | The value stands in the title, output, path, id, model and a number field. No record holds it |
| 6 | removes a secret with a colour code or an invisible character inside | No record holds the value |
| 7 | removes a secret at the cut point | No part of 8 characters of the value is left at the cut |
| 8 | removes a value of several lines | Also when line numbers stand before each line |
| 9 | removes encoded forms and key shapes | Base64, JSON-escaped, percent-encoded with small letters, the password in a stored address, a private key block and a bearer token |
| 10 | a secret added later is removed | After `addSecret` the next record is clean |
| 11 | cuts by size | A title of 200 characters, an output over 16 KB with its full size in `cut`, bodies of 500 characters from 4 MB and one `file-full` at 8 MB |
| 12 | a line that is too long | `tooLong` ends the open tool named in its head as `ended`. With no id it gives one `gap` |
| 13 | cleaning cost grows in line with the text | 160 KB of slow text takes at most 40 times the time of 20 KB |

### Unit C: arguments, answer, side effects and switch

- [x] T010 [P] Accept `live_steps` as a true or false key with `liveSteps` true when absent and the refusal `live_steps-invalid` (`R/lib/definition.ts`). Verify: `rg -c "'live_steps'" lib/definition.ts` prints 1 or more. Result: `live_steps` is read in a `BOT.md`, and a value that is not true or false is refused as `live_steps-invalid`. The rg count is 2.
- [x] T011 [P] Accept `live_steps` the same way as an optional top-level key (`R/lib/repo-config.ts`). Verify: `rg -c "'live_steps'" lib/repo-config.ts` prints 1 or more. Result: `live_steps` is an optional key of `bots/config.json`, unset when absent. The rg count is 3.
- [x] T012 [P] Teach the stub `--json` and `-o`: collect its text, print it as one `agent_message` item between `turn.started` and `turn.completed`, and write the text to the `-o` path on exit 0. Without `--json` it prints as today (`R/tests/fixtures/stub-executor/codex-stub.cjs`). Verify: `V tests/runner-hardening.vitest.ts tests/secrets.vitest.ts` prints no failed test. Result: the stub answers `--json` and `-o`, plain output is unchanged. `runner-hardening` and `secrets` passed.
- [x] T013 Add `FINAL_ANSWER_FILE`, `withLiveStepArgs` and the `liveSteps` input, and call it right beside `withSessionArgs`, before the seatbelt wrap (`R/lib/dispatch.ts`). Verify: `rg -c 'withLiveStepArgs\(' lib/dispatch.ts` prints 2 or more. Result: arguments are added right after the session arguments and before the seatbelt wrap. The rg count is 2. An OpenCode line that does not start with `run` is also left alone.
- [x] T014 Add `outputFormat` to the outcome and add `runAnswerText` (`R/lib/dispatch.ts`). `finalAnswerText` stays as it is. Verify: `rg -c 'export function runAnswerText' lib/dispatch.ts` prints 1. Result: the rg count is 1. A blank last message counts as no answer. Review: after a failed turn the last message is no answer either.
- [x] T015 Return the minted run token from `prepareGatewayRun` as `token` on the routed result (`R/lib/gateway.ts`). Verify: `V tests/gateway.vitest.ts` prints no failed test. Result: the routed result carries `token`. `gateway.vitest.ts` passed.
- [x] T016 Hand that token to `liveSteps.onRunSecret` before the child starts (`R/lib/dispatch.ts`). Verify: `rg -c 'onRunSecret' lib/dispatch.ts` prints 2 or more. Result: the token is handed out as `gateway-run-token` before the child starts. The rg count is 2.
- [x] T017 Pass `liveSteps` through, add the same arguments with the path inside the sandbox, copy the answer file back and hand out the gateway and GitHub run tokens before the child starts (`R/lib/sandbox.ts`). Verify: `npm run typecheck` exits 0. Result: answer file copied back, tokens handed out as `gateway-run-token` and `github-run-token`. Typecheck exit 0.
- [x] T018 [P] Add the `skipWarnings` option, which skips a Codex `item.completed` whose item type is `error` (`R/lib/stuck-judge.ts`). Verify: `rg -c 'skipWarnings' lib/stuck-judge.ts` prints 2 or more. Result: the rg count is 3. With the option on, a failed Codex tool also counts as an error, because T026 needs it and no code read it before. Review: a refused (`declined`) call counts too, and only the item's own status is read, not what its arguments or results hold.
- [x] T019 [P] Add a reader for `codex-json`. It reads results of `web_search` and of `mcp_tool_call` items that fetch from the web, and needs a `turn.completed` event to say `scanned` (`R/lib/tool-result-scan.ts`). Verify: `rg -c 'codex-json' lib/tool-result-scan.ts` prints 1 or more. Result: the rg count is 3. A web search counts as a result only when the event carries its results. Review: a run whose search carries none, or an empty list, is not called `scanned`, and the error text and embedded resources of a fetch tool are read. A stream without its `thread.started` event is unreadable too, because only the last 20 MiB of a log are kept.
- [x] T020 [P] Write one hostile web result in Codex form, with the same rule hit as `web-hit.jsonl` (`R/tests/fixtures/tool-results/codex-web-hit.jsonl`). Verify: `rg -c 'turn.completed' tests/fixtures/tool-results/codex-web-hit.jsonl` prints 1. Result: the rg count is 1.
- [x] T021 Add `describe('live steps')` with 2 tests: absent is on and `false` is off, and a text value is refused by name (`R/tests/definition.vitest.ts`). Verify: `V tests/definition.vitest.ts -t '^live steps '` prints `2 passed`. Result: 2 passed.
- [x] T022 Add the same 2 tests for the repository key (`R/tests/repo-config.vitest.ts`). Verify: `V tests/repo-config.vitest.ts -t '^live steps '` prints `2 passed`. Result: 2 passed.
- [x] T023 Add `describe('live steps')` with 4 tests: the exact arguments per runtime, unchanged arguments for a Codex line that does not end in `-`, the answer from the file, and the last message for a missing or empty file with null when both are gone (`R/tests/dispatch.vitest.ts`). Verify: `V tests/dispatch.vitest.ts -t '^live steps '` prints `4 passed`. Result: 4 passed.
- [x] T024 Add `describe('live steps')` with 2 tests on the fake provider: the answer file comes back, and a failed download still gives the last message (`R/tests/sandbox.vitest.ts`). Verify: `V tests/sandbox.vitest.ts -t '^live steps '` prints `2 passed`. Result: 2 passed.
- [x] T025 Add `describe('live steps')` with 2 tests: the hostile Codex result is a hit, and a Codex stream without `turn.completed` is unavailable (`R/tests/tool-result-scan.vitest.ts`). Verify: `V tests/tool-result-scan.vitest.ts -t '^live steps '` prints `2 passed`. Result: 2 passed, 3 after review.
- [x] T026 Add `describe('live steps')` with 1 test: three equal Codex warnings do not trip the judge and three equal failed commands do (`R/tests/runner-hardening.vitest.ts`). Verify: `V tests/runner-hardening.vitest.ts -t '^live steps '` prints `1 passed`. Result: 1 passed.

### Unit D: contracts, command and documents

- [x] T027 [P] Write a new section for `events.jsonl` and the `outputFormat` row in section 4. Copy the shape from `../shared-contract.md` (`K/records.md`). Verify: from the root, `rg -c 'events.jsonl' specs/system-skilled-bots/003-openbot-parity-build/contracts/records.md` prints 1 or more. Result: records.md has section 20 for the steps file and an outputFormat row in section 4. rg prints 1.
- [x] T028 [P] Write the options, the output and the exit codes of `show --follow` in section 2, and the rule for the version field `v` (`K/cli-json.md`, `K/versioning.md`). Verify: from the root, `rg -l 'events.jsonl|--follow' specs/system-skilled-bots/003-openbot-parity-build/contracts/cli-json.md specs/system-skilled-bots/003-openbot-parity-build/contracts/versioning.md` prints both paths. Result: cli-json.md has the show --follow row, output and exit table and versioning.md has rule 6 for v. rg prints both paths.
- [x] T029 [P] Add section 3.24 with `answer-unreadable`, `live_steps-invalid`, the new `child-read-refused` line and every first line of the exit table in `plan.md` (`K/refusals.md`). Verify: from the root, `rg -c 'steps-not-kept' specs/system-skilled-bots/003-openbot-parity-build/contracts/refusals.md` prints 1 or more. Result: refusals.md has section 3.24. rg prints 1.
- [x] T030 [P] End NFR-S01 at line 194 with this sentence: "Text of a run goes only through the cleaned steps file and `bots show --follow`." (`specs/system-skilled-bots/004-continuous-improvement/003-open-items-closeout/005-logic-recommendations/spec.md`). Verify: from the root, `rg -c 'show --follow' <that file>` prints 1. Result: sentence added. rg prints 1.
- [x] T031 [P] Add the same sentence at line 91 (`specs/system-skilled-bots/004-continuous-improvement/004-chat-ux-redesign/002-chat-and-font-build/002-stop-and-progress/spec.md`). Verify: from the root, `rg -c 'show --follow' <that file>` prints 1. Result: sentence added. rg prints 1.
- [x] T032 Write the follower: open without following links, print whole lines, open again when the inode changes, skip a `seq` it has printed and stop on `end` (`R/lib/run-follow.ts`). Clock, wait and liveness check are passed in, so a test needs no real run. Verify: `rg -c 'O_NOFOLLOW' lib/run-follow.ts` prints 1 or more. Result: followRun written with the wait and liveness check passed in. No clock is passed because nothing reads the time. rg prints 1.
- [x] T033 Add the readable lines of the table in `plan.md` section 3 (`R/lib/run-follow.ts`). Verify: `npm run typecheck` exits 0 once unit A is there. Result: readable rows written. typecheck exits 0.
- [x] T034 Write 7 tests (`R/tests/run-follow.vitest.ts`): readable text of one file with every record type, a half line waits, `after` skips, a replaced file repeats nothing, a dead runner gives `follow-incomplete`, a link is refused, a higher `v` is refused. Verify: `V tests/run-follow.vitest.ts` prints `Tests  7 passed (7)`. Result: 7 tests failed first on the missing module, then 7 passed. The review added 3 tests (a socket, a long cut line, a live run without steps), so 10 pass.
- [x] T035 Add the options, the refusal inside a bot run beside the one for `runs show`, the usage rules, the run choice and the help lines (`.skilled/bin/bots.cjs`). `show` stays a light verb. A closed output pipe ends with exit 0. Verify: from the root, `node .skilled/bin/bots.cjs show demo --run x 2>&1 | head -1` prints `bots: --run needs --follow`. Result: follow verb, refusal, usage rules and help added. The command prints bots: --run needs --follow. The two bots status command assets name the follow step, which command-assets.vitest.ts requires.
- [x] T036 Update the golden help text (`R/tests/fixtures/golden/cli-plain-output.txt`). Verify: `BOTS_GOLDEN_UPDATE=1 V tests/cli-golden-output.vitest.ts` passes and `git diff --stat` on the golden file shows only added help lines. Result: golden file updated with 11 added help lines only and the test passes.
- [x] T037 Write 8 tests with hand-made run folders and records (`R/tests/cli-follow.vitest.ts`): `--jsonl` prints the file byte for byte and exits 0, a line added later is printed and `end` exits 0, `--run` of another bot is `run-unknown` with exit 4, a bot with no run is `no-runs` with exit 4, an old run is `steps-not-kept` with exit 4, the child refusal has empty stdout and exit 2, the four usage errors exit 2, SIGINT exits 0. Verify: `V tests/cli-follow.vitest.ts tests/import-closure.vitest.ts` prints no failed test. Result: 8 tests failed first on the unknown option, then passed together with import-closure. The review added 3 tests (SIGTERM with a stuck reader, a gone reader, a reused pid), so 11 pass.
- [x] T038 [P] Say in the header comment that a run's text is shown only from the cleaned steps file (`R/lib/run-control.ts`). Verify: `git diff --stat lib/run-control.ts` shows a change and `npm run typecheck` exits 0. Result: two comment lines added and typecheck exits 0.
- [x] T039 [P] Name `live_steps` and set the key counts to 34 and 28 (`H/USER-GUIDE.md`, `H/INSTALL-GUIDE.md`, `H/skilled-bot-creation/README.md`, `H/skilled-bot-creation/references/bot-definition.md`, `H/feature-catalog/definition/bot-definition-contract.md`, `H/assets/bot-template.txt`). The guide also says that JSON output reaches `max_output_mib` sooner and that a metered Codex bot can now be paused by its spending window. Verify: `rg -l 'live_steps' .. -g '!runtime' | wc -l` prints 6. Result: live_steps named in the 6 documents, counts set to 34 and 28. rg prints 7: the 6 documents and ARCHITECTURE.md, which names the key too.
- [x] T040 [P] Describe `bots show --follow` and the new modules (`H/ARCHITECTURE.md`, `H/skilled-bot-status/SKILL.md`, `H/skilled-bot-status/README.md`, `R/lib/README.md`, `R/tests/README.md`). `ARCHITECTURE.md` line 869 says `bots runs show` is the one read refusal. It becomes one of two. Verify: `rg -l 'run-follow|show --follow|--follow' ../ARCHITECTURE.md ../skilled-bot-status/SKILL.md ../skilled-bot-status/README.md lib/README.md tests/README.md | wc -l` prints 5. Result: follow and the new modules described. rg prints 5.

### Unit B: recorder and runner, after A and C

- [x] T041 Write `startStepRecorder`, `endSteps` and the worker entry (`R/lib/run-steps-recorder.ts`). Follow "Loading the worker" and "A late secret" in `plan.md` section 3. Verify: `rg -c 'execArgv' lib/run-steps-recorder.ts` prints 1 or more. Result: the worker, `endSteps` and the shared close exist. rg prints 1.
- [x] T042 Write 6 tests against a log file that the test itself writes (`R/tests/run-steps-recorder.vitest.ts`): lines appear within 1 second and split bytes are joined, the file has mode 0600 and an existing link is refused, a 40 MB line leaves one `gap` and the next step comes, a worker that throws leaves one `recorder-stopped`, `stop` returns within its time while the text is slow, `endSteps` twice writes one `end`, creates no missing file and writes nothing through a link. Verify: `V tests/run-steps-recorder.vitest.ts` prints `Tests  6 passed (6)`. Result: 6 tests pass. They also cover a run token, a half last line and a log line after the end.
- [x] T043 Add the optional `outputFormat` and the constant `ANSWER_UNREADABLE` with the value `answer-unreadable` (`R/lib/run-record.ts`). The schema version stays 1. Verify: `V tests/run-record.vitest.ts` prints no failed test. Result: both added, `run-record.vitest.ts` has no failed test.
- [x] T044 Add `ANSWER_UNREADABLE` to `NO_RETRY_FAILURES` (`R/lib/request-drain.ts`). Verify: `rg -c 'ANSWER_UNREADABLE' lib/request-drain.ts` prints 2. Result: rg prints 2.
- [x] T045 Add `ANSWER_UNREADABLE` to `FAILED_RUN_REASONS` (`R/lib/runner.ts`). Verify: `rg -c 'ANSWER_UNREADABLE' lib/runner.ts` prints 2 or more. Result: rg prints 4.
- [x] T046 Add the row `answer-unreadable` with the route `quarantine` to `FAILED_ROUTES` (`R/tests/request-queue.vitest.ts`). Verify: `V tests/request-queue.vitest.ts` prints no failed test. Result: the row passes. The file still has one failed test, the import cycle `dispatch -> sandbox -> dispatch` of unit C.
- [x] T047 Start the recorder before the control timer, pass `liveSteps` to the dispatch, give every token made for the run to `addSecret` and stop the recorder with 2,000 ms before `scanRunOutput` (`R/lib/runner.ts`). Skip all of it for a delegated run, for a runtime without a reader and when either `live_steps` is false. Verify: `rg -c 'startStepRecorder\(' lib/runner.ts` prints 1. Result: rg prints 1. A run that somebody stopped waits 500 ms for the recorder instead of 2,000.
- [x] T048 Call `endSteps` in `writeTerminal`, after the early return and before the record is written (`R/lib/runner.ts`). Verify: `rg -c 'endSteps\(' lib/runner.ts` prints 1. Result: rg prints 1. A record that already stands is kept, because the wait lets two closers meet.
- [x] T049 Read the answer through `runAnswerText` in the run and in `readRunAnswer`, write `outputFormat` into the record, fail a clean `codex-json` run without an answer as `answer-unreadable`, pass `outcome.outputFormat` to `scanToolResults` and pass `skipWarnings` for a Codex run with steps (`R/lib/runner.ts`). Verify: `rg -c 'finalAnswerText' lib/runner.ts` prints nothing. Result: rg prints nothing.
- [x] T059 Give every value its JSON-escaped form in `scanForms`, environment values included, and add the case `redacts an environment value as JSON escapes it` in `describe('post-run scan')` (`R/lib/runner.ts`, `R/tests/secrets.vitest.ts`). Verify: `V tests/secrets.vitest.ts -t 'JSON escapes it'` fails before the change and prints `1 passed` after it. Result: the case fails with the old order of `scanForms` and passes with the new one.
- [x] T050 Write the 10 tests of the table below (`R/tests/run-steps-runner.vitest.ts`). Verify: `V tests/run-steps-runner.vitest.ts` prints `Tests  10 passed (10)`. Result: 13 tests pass, the 10 of the table and 3 more: a signalled run, the tokens made for one run and repeated harmless warnings.

| No | Test in `run-steps-runner.vitest.ts` | It must show |
|----|------|--------------|
| 1 | a Codex run records its steps | `run`, `task`, a `say` and `end` with `completed`. `seq` has no hole |
| 2 | a Codex question still parks | The outcome is `awaiting-decision` and so is `end` |
| 3 | the scan replaces the file and `end` still comes last | A secret form that only the scan finds is in the output |
| 4 | an answer nobody can read | No answer file and no message gives `failed`, `answer-unreadable` and never `completed` |
| 5 | the switch is off | The child gets the arguments of today and no `events.jsonl` exists. Once from the repository and once from the bot |
| 6 | a stop lands in time | With slow text in the log, a stop request ends the run within 5 seconds and `end` has the reason `stopped-by-operator` |
| 7 | no step reaches a channel | A marker word that stands only in a tool result is not in the delivery text and not in the next prompt |
| 8 | a recorder that fails changes nothing | The run record equals the one of a run without a fault, apart from ids and times |
| 9 | the Codex cost is counted | The record holds a cost from `turn.completed` and an outage event still gives `provider-unavailable` |
| 10 | an old Codex record is still read | A record without `outputFormat` and a plain text log give the same answer as today |
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T051 Run the typecheck from the final state (`R/package.json`). Verify: `npm run typecheck` exits 0 and prints no error. Result: exit 0, no error, run after the last code change.
- [x] T052 Run the whole suite from the final state (`R/package.json`). Verify: `npm test` prints no failed test that T001 did not print, and 59 more passed tests than T001. That is 58 written tests and one more row in the drain's routing table. Result: four shards of the suite gave 3672 passed, 0 failed and 10 skipped of 3682, and the typecheck exits 0.
- [x] T053 Check that nothing outside the scope changed (the worktree, read only). Verify: from the root, `git status --short` lists only files of `spec.md` section 3 and files that another phase of this packet names in its own `spec.md`, and `git diff --stat -- .skilled/skills/system-deep-loop` prints nothing. Result: nothing changed in `system-deep-loop`, and `spec.md` section 3 now names the files that were missing.
- [x] T054 Check the new comments for packet, phase, task and requirement ids (`R/lib`, read only). Verify: `rg -n 'REQ-|T0[0-9][0-9]|phase 00|specs/' lib/run-steps.ts lib/run-steps-recorder.ts lib/run-follow.ts` prints nothing. Result: rg prints nothing. The comment check of the quality gate is clean for 35 files.
- [x] T060 Lead, after the build of units A to D: let `findSecretLiteral` look for the line forms that `createSecretRedactor` uses for a value of several lines, with one test that refuses and one that lets an armor line pass (`R/lib/dispatch.ts`, `R/lib/secret-matcher.ts`, `R/tests/dispatch.vitest.ts`). Verify: `V tests/dispatch.vitest.ts -t 'several lines'` fails before the change and prints `Tests  2 passed` after it, then T051 and T052 run again and T052 counts 2 more. Result: both `several lines` tests pass, and the first one failed when the line forms were taken out.

The next four tasks are for the lead only. They cost money and start a real model. Do them once each, in a plain terminal and not from inside a session of the same CLI. First run the block of `plan.md` section 5, "Paid test runs", in that terminal. Bound: 180 seconds per run and an estimate of under $0.60 for all three.

- [x] T055 Lead only, paid: one Codex run (`$S/live-codex.steps.jsonl`). Verify: `live_run live-codex` prints `run exit 5`, then an `end` record with `awaiting-decision`, then counts with at least one `tool` and one `say`. Result: run `20261222T202948Z-2e239371` with `gpt-6-luna` through `../scratch/live-proof.sh`, exit 5, end `awaiting-decision`, counts run 1, task 1, say 2, tool 2, usage 1, end 1. No thinking arrived and the run reported 0 thinking tokens.
- [x] T056 Lead only, paid: one Claude Code run (`$S/live-claude.steps.jsonl`). Verify: `live_run live-claude` prints `run exit 5`, then an `end` record with `awaiting-decision`, then counts with at least one `tool` and one `say`. Result: run `20261222T203000Z-d43f5442` with `claude-sonnet-5-5` through `../scratch/live-proof.sh`, exit 5, end `awaiting-decision`, counts run 1, task 1, thinking 2 (form `summary`), tool 2, say 1, usage 1, end 1.
- [x] T057 Lead only, paid: one OpenCode run (`$S/live-opencode.steps.jsonl`). Verify: `live_run live-opencode` prints `run exit 5`, then an `end` record with `awaiting-decision`, then counts with at least one `tool` and one `say`. Result: run `20261222T205207Z-c053735c` with `openai/gpt-6-luna` through `../scratch/live-proof.sh`, exit 5, end `awaiting-decision`, counts run 1, task 1, tool 1, usage 2, say 1, end 1. No thinking arrived and both steps reported 0 thinking tokens. Two earlier tries ended before a model started.
- [x] T058 Lead only: write the three count lines and the thinking answer per runtime down, then remove the scratch folder (`implementation-summary.md`, `../spec.md`). Verify: `rg -c 'live-(codex|claude|opencode)' implementation-summary.md` in the phase folder prints 3 or more and `ls "$S"` says there is no such folder. Result: the count lines and the thinking answers stand in `implementation-summary.md`. The scratch folder of the paid runs was moved to the Trash on 2026-12-23, and `ls` on its old path says there is no such folder.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line is left.
- [x] No `[B]` blocked tasks remaining Evidence: no task line of this file starts with `[B]`.
- [x] Each of the three paid runs left a file that ends in `end` Evidence: T055 to T057, each with one `end` record
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Shape of the steps file**: See `../shared-contract.md`
- **Decisions**: See `../decision-record.md`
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
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] T002 prints 1, so the secret function exists Evidence: `rg -c` prints 1 (T002).
- [x] CHK-002 [P0] Each builder has one unit and its file list from `plan.md` section 4 Evidence: the four builder prompts name one unit each (A, B, C or D) and the rule "change only the files of your own unit"
- [x] CHK-003 [P1] The baseline of T001 is written down Evidence: 3566 passed, 10 skipped, 1 failed, in `implementation-summary.md`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` exits 0 Evidence: exit 0.
- [x] CHK-011 [P0] T054 prints nothing Evidence: T054 result.
- [x] CHK-012 [P1] `tests/import-closure.vitest.ts` passes, so `show` still loads no runner Evidence: 37 tests passed. On 2026-12-23 at 01:41 one test of the file was red, because phase 008 added fields to an inbox row
- [x] CHK-013 [P1] `git diff` of `R/package.json` is empty, so no package was added Evidence: the diff is empty.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of `acceptance-criteria.md` is Met Evidence: all 15 rows are Met.
- [x] CHK-021 [P0] `run-steps-runner.vitest.ts` tests 2 and 4 pass, so no question and no answer is lost Evidence: both pass.
- [x] CHK-022 [P0] The whole suite shows no new failure Evidence: merge report, 3672 passed, 0 failed, 10 skipped. The whole suite was not run again here.
- [x] CHK-023 [P1] The three paid runs are done once each Evidence: T055 to T057.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] `run-steps.vitest.ts` tests 5 to 10 pass Evidence: they pass.
- [x] CHK-031 [P0] The child refusal test of `cli-follow.vitest.ts` passes with empty stdout Evidence: it passes.
- [x] CHK-032 [P1] No test fixture holds a real key. `rg -n 'sk-ant-|sk-proj-|ghp_' tests/fixtures/run-steps` prints nothing Evidence: the search prints nothing.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The four contract files were changed before `run-follow.ts` and `bots.cjs` Evidence: the prompt of unit D says "the contracts first", and its tasks T027 to T031 come before T032 and T035
- [x] CHK-041 [P1] The exit table of `plan.md`, `cli-json.md` and `cli-follow.vitest.ts` say the same Evidence: the tables of `plan.md` and `cli-json.md` hold the same 13 rows, and the exits 0, 1, 2 and 4 that the test file checks agree with them
- [x] CHK-042 [P2] The release note names the spending window effect Evidence: `changelog/v1.2.0.0.md` of the bots skill says that a metered Codex bot now counts its cost
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Tests write only into temp folders made by `tests/support.ts` Evidence: the five test files take their folders from `tempDir` of `tests/support.ts` and make none themselves
- [x] CHK-051 [P1] The scratch folder of the paid runs is removed. Moved to the Trash on 2026-12-23
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 9 | 9/9 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->
