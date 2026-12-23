---
title: "Feature Specification: Phase 3: step-recorder-and-follow"
description: "A working bot shows nothing but that it runs. This phase records its steps in a cleaned events.jsonl per run for Codex, Claude Code and OpenCode and prints them live with bots show --follow."
trigger_phrases:
  - "step recorder and follow"
  - "phase 3 step recorder and follow"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: step-recorder-and-follow

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-22 |
| **Branch** | `worktrees/795-live-run-view` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 7 |
| **Predecessor** | 001-multi-line-secret-scan |
| **Successor** | 004-pi-and-vibe-steps and 005-live-view-screen |
| **Handoff Criteria** | To 004: the step readers have one shared shape per runtime and the `run-steps` tests pass for three runtimes. To 005: `--follow --jsonl` prints the contract's records, its exit codes are fixed and the command's tests pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Live view of what each bot does and a terminal app that works in small windows specification.

**Scope Boundary**: The bots runtime and the `bots` command. No change in the terminal app. Pi and Vibe write no steps yet.

**Dependencies**:
- Phase 001 is built first. It gives `createSecretRedactor` in `runtime/lib/secret-matcher.ts`. Both phases change `runtime/lib/runner.ts`.
- Phase 002 works on the app and touches no file of this phase. It runs beside it.
- `../shared-contract.md` fixes the shape of the steps file and the rules. This phase builds that shape and changes none of it.

**Deliverables**:
- `events.jsonl` in the run folder of every Codex, Claude Code and OpenCode run
- `bots show <bot> --follow` with readable text and with `--jsonl`
- The contract files, the tests and the three approved paid test runs
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
While a bot works, no command shows what it does. The run folder holds only the raw output, which may still hold a stored secret, and Codex prints nothing there before its final answer.

### Purpose
An operator runs `bots show <bot> --follow` in any terminal and sees each thinking summary, tool call, result and file change as it happens, with known secrets removed.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/bin/bots.cjs show demo --follow 2>&1 | head -1
bots: unknown option: --follow
(exit 2, commit 88e52e0408b)

$ node specs/system-skilled-bots/008-live-run-view/scratch/live-view/notes/stuck.mjs
codex same failing command x3: null
codex same non-fatal warning x3: {"detail":"the same tool error came 3 times in a row","executorError":false}

$ (cd .skilled/skills/system-skilled-bots/runtime && ./node_modules/.bin/vitest run --no-coverage tests/dispatch.vitest.ts tests/tool-result-scan.vitest.ts tests/repo-config.vitest.ts tests/definition.vitest.ts)
 Test Files  4 passed (4)
      Tests  151 passed (151)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Turn the output of Codex, Claude Code and OpenCode into the step records of the shared contract
- Clean and cut every record in a worker thread and write it to `events.jsonl` while the run goes
- Ask the three runtimes for steps and thinking summaries, with `live_steps: false` as the switch that gives today's command line
- Keep the Codex final answer safe in a file Codex writes itself, and settle the three side effects of its JSON output
- Print the steps with `bots show <bot> --follow`, refused inside a bot run

### Out of Scope
- Steps of Pi and Vibe - phase 004
- `progress.step` in the normal poll - phase 006
- Any screen of the terminal app - phases 005 to 007
- Live steps from the E2B and Daytona sandboxes - they return their output at the end, so their steps appear then
- Steps of delegated cloud runs - they write no log here
- The shared command builders in `system-deep-loop` and the login probe - other callers read their output as text

### Files to Change

Paths without a leading folder start at `.skilled/skills/system-skilled-bots/`.

| File Path | Change Type | Unit | Description |
|-----------|-------------|------|-------------|
| `runtime/lib/run-steps.ts` | Create | A | Readers, cleaning, cutting, numbering. Without it nothing turns raw output into steps |
| `runtime/tests/run-steps.vitest.ts` | Create | A | Its tests |
| `runtime/tests/fixtures/run-steps/` | Create | A | Four sample streams, copied from the packet's samples |
| `runtime/vitest.config.ts` | Modify | A | The pure test file joins the light list |
| `runtime/lib/run-steps-recorder.ts` | Create | B | The worker and the file. Cleaning in the runner's own loop would hold up the stop button |
| `runtime/lib/runner.ts` | Modify | B | Start, stop, end record, final answer |
| `runtime/lib/run-record.ts` | Modify | B | `outputFormat` and `answer-unreadable` |
| `runtime/lib/request-drain.ts` | Modify | B | `answer-unreadable` is never retried |
| `runtime/tests/run-steps-recorder.vitest.ts` | Create | B | Recorder tests |
| `runtime/tests/run-steps-runner.vitest.ts` | Create | B | Run tests with the stub executor |
| `runtime/tests/request-queue.vitest.ts` | Modify | B | One row in the quarantine table |
| `runtime/tests/secrets.vitest.ts` | Modify | B | One case for an environment value as JSON escapes it |
| `runtime/lib/dispatch.ts` | Modify | C | Extra arguments and the Codex answer |
| `runtime/lib/sandbox.ts` | Modify | C | The same in a sandbox, answer file copied back |
| `runtime/lib/gateway.ts` | Modify | C | The run token is handed out by name |
| `runtime/lib/stuck-judge.ts` | Modify | C | Codex warnings do not count |
| `runtime/lib/tool-result-scan.ts` | Modify | C | A reader for Codex |
| `runtime/lib/definition.ts` | Modify | C | `live_steps` in a `BOT.md` |
| `runtime/lib/repo-config.ts` | Modify | C | `live_steps` in `bots/config.json` |
| `runtime/tests/fixtures/stub-executor/codex-stub.cjs` | Modify | C | Answers `--json` and `-o` as Codex does |
| `runtime/tests/fixtures/tool-results/codex-web-hit.jsonl` | Create | C | One hostile web result in Codex form |
| `runtime/tests/` `dispatch`, `sandbox`, `tool-result-scan`, `runner-hardening`, `definition` and `repo-config` `.vitest.ts` | Modify | C | One `live steps` block each |
| `runtime/lib/run-follow.ts` | Create | D | Tail and readable lines. Kept out of `bots.cjs` so a test can drive it without a process |
| `.skilled/bin/bots.cjs` | Modify | D | `show --follow`, refusal, help |
| `runtime/lib/run-control.ts` | Modify | D | Header comment only |
| `runtime/tests/run-follow.vitest.ts`, `runtime/tests/cli-follow.vitest.ts` | Create | D | Tests of the command |
| `runtime/tests/fixtures/golden/cli-plain-output.txt` | Modify | D | The new help lines |
| `specs/system-skilled-bots/003-openbot-parity-build/contracts/` `cli-json.md`, `versioning.md`, `refusals.md`, `records.md` | Modify | D | The shapes, written before the code |
| Two lines in closed specs of `004-continuous-improvement`, named in T030 and T031 | Modify | D | They say progress never carries text |
| Eleven documents of the hub, named in T039 and T040 | Modify | D | The key and the command |
| `runtime/tests/` `runner`, `session-resume` and `egress` `.vitest.ts` | Modify | B, C | Expectations and stub output that follow from the steps file, the JSON output and the new arguments |
| `.skilled/commands/bots/assets/` `bots-status-auto.yaml` and `bots-status-confirm.yaml` | Modify | D | Name the follow step |
| `specs/system-skilled-bots/004-continuous-improvement/` `003-open-items-closeout/005-logic-recommendations/graph-metadata.json` and `004-chat-ux-redesign/002-chat-and-font-build/002-stop-and-progress/graph-metadata.json` | Modify | D | Metadata of the two closed specs |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts
.skilled/skills/system-skilled-bots/runtime/lib/run-steps-recorder.ts
.skilled/skills/system-skilled-bots/runtime/lib/run-follow.ts
.skilled/skills/system-skilled-bots/runtime/lib/runner.ts
.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
.skilled/bin/bots.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A Codex, Claude Code or OpenCode run writes `events.jsonl` in its run folder, mode 0600, in the shape of `../shared-contract.md` section 1. `seq` counts from 1 without holes. The first record is `run` and the second is `task` |
| REQ-002 | No string of any record holds a stored secret, a token made for this run or text shaped like a key. This also holds with a colour code or an invisible character inside the value, with a value of several lines and with a value cut at the size limit |
| REQ-003 | The recorder never changes a run. When it fails, the run ends as it would have, the file gets one `gap` with `recorder-stopped` and no raw text is written. A stop request ends a run in its normal time while the recorder cleans slow text |
| REQ-004 | With steps on, a Codex question still parks the run, and a Codex run whose final answer cannot be read ends `failed` with the reason `answer-unreadable`. It never ends `completed` and its request is never run again |
| REQ-005 | `live_steps: false` in `bots/config.json` or in the `BOT.md` gives the exact command line of today and writes no `events.jsonl` |
| REQ-006 | `bots show <bot> --follow` and `--follow --jsonl` print what `plan.md` section 3 fixes and exit with the codes fixed there |
| REQ-007 | Inside a bot run `bots show --follow` prints nothing on stdout, says `child-read-refused` on stderr and exits 2 |
| REQ-008 | A run closed by its runner has `end` as the last record, and no `tool` record stays `running` before it. This holds for a completed, parked, refused, stopped and failed run |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-009 | Limits hold: 256 KB read per tick, a line over 1 MB becomes a `gap` or closes its step as `ended`, bodies are cut to 500 characters from 4 MB and at 8 MB one `gap` with `file-full` is written |
| REQ-010 | Three equal harmless Codex warnings do not end a run with `stuck_repeats: 3`. A hostile web result in a Codex run is recorded as a scan hit. A metered Codex bot with a spending window counts its cost |
| REQ-011 | `bots runs show` still reads the answer of a Codex run recorded before this phase |
| REQ-012 | No channel message, notice or prompt holds text from `events.jsonl` |
| REQ-014 | After a run no file of the run folder holds an environment secret in its JSON-escaped form. Codex now writes JSON to `stdout.log`, so a value with a double quote or a backslash stands there only in that form |
| REQ-015 | A prompt, message or remembered fact that holds part of a stored value of several lines is refused: one long line of it, or the whole value with other line ends. An armor line and a line of one repeated character stay allowed. The operator added this on 2026-12-22 ("Yes, add it") |
| REQ-013 | The three approved paid runs are done once each, and `plan.md` section 5 names what each must show. The result says for each runtime whether thinking text arrives |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `bots show <bot> --follow` started while a run works prints its first tool call before the run ends and exits 0 after the `end` line
- **SC-002**: The whole runtime suite has the pass count of T001 plus the tests of this phase, and `npm run typecheck` exits 0
- **SC-003**: Each of the three paid runs leaves a file that ends in `end` and holds at least one `tool` record
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `createSecretRedactor` of phase 001 | Units A and B cannot remove a secret without it | Start this phase after 001 passes. Units C and D do not use it |
| Risk | The Codex answer changes its place. A lost question would read as `completed` | High | Codex writes the answer to a file itself. The last message is the second source. With neither, the run fails by name |
| Risk | About a hundred test files run the stub `codex`, which prints plain text | High | T012 teaches the stub `--json` and `-o`. Arguments are added only to a command line of the known shape |
| Risk | A CLI update changes its events | Medium | Unknown events are counted and shown as one `gap` with `unread`. The run goes on |
| Risk | A metered Codex bot with a spending window can now be paused by it, because its cost becomes known | Medium | Wanted. The release note says it |
| Risk | JSON output is larger than a final answer, so a Codex bot reaches `max_output_mib` sooner | Medium | Say it in the user guide row of that key |
| Risk | Codex in JSON mode is quiet on stderr, so the stall clock rests on the log alone. A long silent command looks as it did before | Low | No change. Codex prints a line at each start and end |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A whole line in the log is in `events.jsonl` within 1 second when the recorder is not behind
- **NFR-P02**: `--follow` looks at the file every 250 ms and starts no other process while the runner lives

### Security
- **NFR-S01**: `events.jsonl` is created with create-new, no-follow and mode 0600 before the child starts. The reader refuses a link and a file that is not regular
- **NFR-S02**: Cleaning uses only expressions whose cost grows in line with the text. 160 KB costs at most 40 times what 20 KB costs

### Reliability
- **NFR-R01**: The runner waits at most 2 seconds for the recorder after the child ends, and at most 500 ms on a path that did not stop it before
- **NFR-R02**: A worker never keeps the process alive after a run

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a run whose child prints nothing has `run`, `task` and `end`. An old run without the file gives `steps-not-kept` and exit 4.
- Empty answer: Codex wrote an empty answer file and no message. The run fails as `answer-unreadable`.
- Maximum input: a 40 MB line without an end leaves one `gap` and the next step is still recorded.
- Failure path: the runner is killed with no time to close. `--follow` prints what stands there, says `follow-incomplete` and exits 1.
- Replaced file: the end-of-run scan may rename a new file over the old one. The reader opens it again and repeats no record.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 22/25 | About 45 files, half of them tests and documents. Four units |
| Risk | 20/25 | The runner, the final answer and secrets |
| Research | 6/20 | Done in the plan of record. The thinking text under real logins is open |
| **Total** | **48/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does thinking text arrive under the operator's real logins? UNKNOWN until T055 to T057.
- The key is `live_steps` in both files, as the shared contract says. Every other key of `bots/config.json` is camelCase. Should it be `liveSteps` there? This phase follows the contract until someone changes it.
- What does Codex do when it cannot write the `-o` file? UNKNOWN. The run then uses the last message or fails by name, so no answer is lost in silence.
<!-- /ANCHOR:questions -->
