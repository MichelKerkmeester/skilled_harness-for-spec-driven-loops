---
title: "Feature Specification: Phase 4: pi-and-vibe-steps"
description: "Pi and Vibe print only their final answer at the end of a run. This phase records their steps while they work and keeps the final answer and the question of a bot safe."
trigger_phrases:
  - "pi and vibe steps"
  - "phase 4 pi and vibe steps"
  - "vibe output streaming"
  - "pi session file steps"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: pi-and-vibe-steps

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
| **Phase** | 4 of 7 |
| **Predecessor** | 003-step-recorder-and-follow |
| **Successor** | 005-live-view-screen |
| **Handoff Criteria** | To 006-chat-and-bots-list-steps: all five runtimes write steps and the `run-steps` tests pass for five runtimes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Live view of what each bot does and a terminal app that works in small windows specification.

**Scope Boundary**: The runtime only. Steps of Pi and Vibe and the stall and output limits of these two kinds. The app and `bots show --follow` do not change.

**Dependencies**:
- Phase 003 is built. It provides `runtime/lib/run-steps.ts`, `runtime/lib/run-steps-recorder.ts`, the `events.jsonl` writer, the `live_steps` switch, the `answer-unreadable` failure and the record of the output format a run used.
- `../shared-contract.md` fixes the record shapes. `../decision-record.md` Q003 approves one short paid run for Pi and one for Vibe.

**Deliverables**:
- A Vibe step reader and a Vibe final-answer reader
- A Pi step reader and a tail of the Pi session file
- The stall and output limits that a live check allows
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Pi and Vibe print only their final answer and they print it at the end of a run. The operator sees no step of such a bot while it works. A bot on these kinds also cannot set a stall bound or an output cap.

### Purpose
The operator follows the steps of a Pi bot and a Vibe bot the same way as for the other three runtimes. No run gets a wrong result because of it.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Run in the worktree at commit 88e52e0408b.
```text
$ cd .skilled/skills
$ rg -n "STALL_UNJUDGED_KINDS: |logFormat: 'text'," system-skilled-bots/runtime/lib/definition.ts system-deep-loop/runtime/lib/deep-loop/executor-config.ts
system-deep-loop/runtime/lib/deep-loop/executor-config.ts:228:    logFormat: 'text',
system-deep-loop/runtime/lib/deep-loop/executor-config.ts:258:    logFormat: 'text',
system-deep-loop/runtime/lib/deep-loop/executor-config.ts:268:    logFormat: 'text',
system-skilled-bots/runtime/lib/definition.ts:233:export const STALL_UNJUDGED_KINDS: ReadonlySet<string> = new Set(['native', 'cli-pi', 'cli-mistral-vibe']);
$ rg -n "'--output'|--output streaming|events\.jsonl" system-skilled-bots/runtime/lib
(no output, exit 1)
```
Line 258 is `cli-pi` and line 268 is `cli-mistral-vibe`. Both are plain text kinds. No bot code asks Vibe for streaming output and no steps file exists.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `--output streaming` to the Vibe command of a bot run when live steps are on
- Read the final answer and the question of a Vibe bot from that stream
- Turn Vibe stream entries and Pi session entries into the records of the shared contract
- Tail the Pi session file that carries the session id the runner passed
- Lift the limits that the live check supports

### Out of Scope
- `fanout-run.cjs`, `executor-config.ts`, `executor-audit.ts` and `cli-guards.cjs` - the deep-loop runtime shares them. The change stays in the bot layer
- `pi --mode json` - it repeats command output many times and changes what stdout holds
- Vibe's private session journal - its format is not documented
- Steps of Pi in a remote sandbox - its session file stays inside the sandbox
- `stuck_repeats` for Pi and Vibe - the stuck judge reads `stdout.log`. Pi writes nothing there before the end. Vibe reports a failed tool in a shape the judge reads as success
- `max_output_mib` for Pi - it caps `stdout.log`, which holds only the final answer for Pi
- Output of a running command and word-by-word text

### Files to Change

Paths are under `.skilled/skills/system-skilled-bots/` unless they start with `specs/`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `runtime/lib/run-steps.ts` | Modify | Readers for `cli-mistral-vibe` and `cli-pi` |
| `runtime/lib/run-steps-recorder.ts` | Modify | Find and tail the Pi session file from a start offset |
| `runtime/lib/dispatch.ts` | Modify | Vibe streaming argument and Vibe final-answer reader |
| `runtime/lib/runner.ts` | Modify | Pi start offset, stall rules for Pi and Vibe, `answer-unreadable` for a streaming Vibe run |
| `runtime/lib/run-record.ts` | Modify | `outputFormat` also accepts `vibe-stream` |
| `runtime/lib/definition.ts` | Modify | Which limits each kind accepts. Only after the live check |
| `runtime/tests/run-steps.vitest.ts` | Modify | Tests of this phase |
| `runtime/tests/definition.vitest.ts` | Modify | Refusals that stay |
| `runtime/tests/run-logic-review.vitest.ts` | Modify | The stall refusal test at line 80 uses `cli-pi` |
| `runtime/tests/fixtures/stub-executor/vibe-stub.cjs` | Modify | Print a stream when asked. Without it every stubbed Vibe run becomes `answer-unreadable` |
| `USER-GUIDE.md`, `ARCHITECTURE.md`, `skilled-bot-creation/references/bot-definition.md`, `feature-catalog/runs/run-control-and-recovery.md`, `manual-testing-playbook/run-control/stall-watchdog-and-progress.md`, `manual-testing-playbook/manual-testing-playbook.md` | Modify | They say Pi and Vibe refuse the limits |
| `specs/system-skilled-bots/003-openbot-parity-build/contracts/records.md` | Modify | Name the step source of Pi and Vibe |

No new file, dependency or config key.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A Vibe bot run with live steps on gets `--output streaming`. With `live_steps: false` its arguments are exactly those of today. The login probe and the fan-out runner never get the argument |
| REQ-002 | A streaming Vibe run takes its answer from the last assistant `message` entry that was not discarded. A `[NEEDS-DECISION]` line there parks the run. A stream with no readable answer fails as `answer-unreadable` and never completes. Old text logs and runs without the argument read as today |
| REQ-003 | The Vibe export check stays. An export record with a non-zero `exit_code` still ends the run `vibe-run-unfinished` |
| REQ-004 | A Pi run writes steps from the session file whose name ends in `_<session id>.jsonl`. The Pi command line and the source of its final answer do not change |
| REQ-005 | A Pi run that reopens a session records only what was appended after the file size read before the child started |
| REQ-006 | After a run neither `events.jsonl` nor `stdout.log` holds a stored secret, also when the value holds a double quote and Vibe prints it inside JSON |
| REQ-007 | A missing Pi session file or an unknown entry shape never changes the outcome of a run. The steps file starts with `run`, holds a `gap` with `why` `unread` and ends with `end` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-008 | Both readers write only records of `shared-contract.md` section 1. Vibe `shares` is thinking `unknown`, `toolStart` false, diff `text`, cost `none`. Pi `shares` is thinking `unknown`, `toolStart` true, diff `patch`, cost `step` |
| REQ-009 | After the live check `cli-mistral-vibe` accepts `stall_minutes` and `max_output_mib` and `cli-pi` accepts `stall_minutes`. A limit whose check did not show growth during the run stays refused. `stuck_repeats` stays refused for both |
| REQ-010 | A stall bound counts growth of the Pi session file. It never ends a Pi run before that file was seen. It is not judged for Vibe without the streaming argument or for either kind in a sandboxed run |
| REQ-011 | One short paid run for Pi and one for Vibe, done by the lead, record three facts each: whether thinking text arrived, whether the final answer came through and whether steps arrived before the run ended |
| REQ-012 | Every document in the files table states the limits as they are after the change |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run tests/run-steps.vitest.ts` in `runtime/` passes with readers of all five runtimes.
- **SC-002**: `bots show <bot> --follow` prints at least one tool step of a real Pi run and of a real Vibe run before each run ends.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 003 modules and switches | Nothing to build on | Do not start before phase 003 passes. Task T001 records its real names |
| Risk | A Vibe question is inside a JSON string, so a raw read misses it and the run completes | High | REQ-002 and its two tests |
| Risk | `stdout.log` of Vibe now holds tool output and whole old files | High | The end-of-run scan walks the file. REQ-006. The steps reader never copies `previousContent` |
| Risk | The Vibe stream reaches an output cap sooner than plain text did | Low | A bot sets the cap itself. The guide says what the log now holds |
| Risk | A Pi bot with a seatbelt may not write under `~/.pi` (inference, not tested) | Medium | A `gap` of `unread` and no stall judgement (REQ-007, REQ-010) |
| Risk | A Pi setting moves the session folder | Low | Same `gap`. The path is not read from Pi settings |
| Risk | A CLI update changes an entry shape | Medium | Unknown entries count as unread and the run goes on |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: A recorder tick lists at most one Pi session folder, the one of the run's working folder.
- **NFR-P02**: A recorder tick reads at most 256 KB, as phase 003 sets it.

### Security
- **NFR-S01**: The recorder opens the Pi session file read-only and refuses a symbolic link.
- **NFR-S02**: Every string of every record goes through the redaction of phase 003.

### Reliability
- **NFR-R01**: A fault in a reader or in the tail writes a `gap` and never changes the run outcome.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a run that ends before Pi wrote its session file gets `run`, `gap` and `end`.
- Maximum input: a Vibe entry over 1 MB is skipped with a `gap` of `line-too-long`. The answer is still read from the last message.
- Failure path: a Pi session file that shrinks or is replaced stops the tail with a `gap`. The run goes on.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 13/25 | Six source files, four test files and docs in one runtime |
| Risk | 17/25 | Final answer and question path of Vibe, secrets, limits that end runs |
| Research | 9/20 | Two facts need a live run |
| **Total** | **39/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does thinking text arrive under the operator's logins for Pi and Vibe? UNKNOWN until the two paid runs.
- Does Vibe 3.2.4 print each entry when it completes or all at the end? Source says when it completes. The paid run settles it.
- Is lifting `stall_minutes` for Pi wanted, given that a long command writes nothing to the session file until it ends? This plan lifts it, as for the other kinds that write whole steps.
<!-- /ANCHOR:questions -->

---
