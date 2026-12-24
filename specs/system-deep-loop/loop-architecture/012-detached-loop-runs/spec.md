---
title: "Feature Specification: Detached loop runs: a deep loop led by a process of its own that goes on after a session handover"
description: "A deep loop run dies with the session that started it, because a subagent, a Workflow run and a background task all die with the session process. This packet adds a detached form in which a process of its own leads the loop beside the chat, and the run goes on after a handover or a closed chat."
trigger_phrases:
  - "detached loop runs"
  - "detached loop runs a deep loop led"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Detached loop runs: a deep loop led by a process of its own that goes on after a session handover

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-24 |
| **Branch** | `worktrees/829-detached-loop-runs` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A loop of `/deep:loop` is led by the chat that started it. A subagent, a Workflow run and a background task of the session cannot lead it either: the Stop hook parks the handover while one runs, and it dies with the session process. A long loop therefore dies when the chat hands over to a new session or closes.

### Purpose
A loop can run detached: a process of its own leads it in parallel with the chat that started it, and it goes on when that chat hands over to a new session or closes. The user can start it, see it, stop it and find it again.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
The contract for this packet records the facts below as tested on 24 December 2026. No fresh command output is quoted for them here, because the build runs in this same worktree and the contract is the shared source for every worker.

- A subagent, a Workflow run and a background task of the session cannot lead such a loop. The Stop hook parks the handover while one runs, and it dies with the session process.
- A process started with its own session and group, from a foreground call that returns, does not park the handover and survives the exit of the parent.
- A pid alone does not prove identity. The start time is compared with the recorded one, by the rule of `processStartToken` in `runtime/lib/deep-loop/loop-lock.ts` (`ps -o lstart= -p <pid>` with `PATH=/bin:/usr/bin LC_ALL=C TZ=UTC`, spaces collapsed).
- `claude -p` ends background work after a while unless `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0`.
- A child inherits `SKILLED_LOOP_*`, `CLAUDE_PID`, `CLAUDE_CODE_SESSION_ID`, the messaging socket and token and `CLAUDECODE` from the parent, so it starts with an allow list of variables instead.

N/A: no verbatim output of the changed command is quoted, because the build runs in this same worktree and only the contract records the tested facts. The versions this packet moves were read before the build started:

```text
$ grep -n 'version' .skilled/skills/system-deep-loop/deep-loop/SKILL.md
5:version: 1.0.1.0
$ grep -n 'version' .skilled/skills/system-deep-loop/SKILL.md
3:version: 2.3.18.0
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `detached.cjs` under `.skilled/skills/system-deep-loop/deep-loop/scripts/` with the subcommands `start`, `status`, `stop` and `note-line`. CommonJS, only Node built-ins, the header and comment style of `loop.cjs`, JSON on standard output like `loop.cjs` and messages for people on standard error.
- Add `detached-driver.cjs`, the process that leads the loop in wakes of `claude -p`, with the two forms of the lead `one` and `fresh`.
- Add the run files under `<packet>/.detached/`, with a `.gitignore` that contains `*`, so nothing of a run is committed.
- Give `loop.cjs status` a block `detached` when `<packet>/.detached/driver.json` exists and leave it unchanged when it does not. The shared reads live in one place, not twice.
- Add the flags `--detached`, `--lead=one|fresh` and `--lead-model=<id>` to `/deep:loop`, with the question in `:confirm` and the rule for `:auto`.
- Name the detached form in the handoff command and protocol, beside the existing worker form and leave the parser of `prepare` unchanged.
- Say in the docs, in one line, that `/deep:research` and `/deep:review` do not support detached runs in this version.
- Move every version by one patch step and write the changelogs.

### Out of Scope
- Lead kinds other than `claude-code` in version one - `one` needs a conversation that can be resumed by id, and another kind is refused with exit 2 and a message that says so.
- Detached runs for `/deep:research` and `/deep:review` - their fan-out runner ends with its parent.
- A second round cap - the round cap is the one the loop has recorded, never a second one.
- Changes to the parser of `prepare` - `pid <digits>` stays the only thing it needs.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs` | Create | The CLI with `start`, `status`, `stop` and `note-line` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Create | The driver that leads the loop in wakes |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modify | A `detached` block in `status` when `driver.json` exists |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/` | Modify | Tests with a fake `claude` first in `PATH`, no test calls a model |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md`, its README and references | Modify | The detached form, the lead forms, version 1.0.2.0 and its changelog |
| `.skilled/skills/system-deep-loop/SKILL.md` and its routing JSON | Modify | Hub version 2.3.19.0 and its changelog |
| `.skilled/commands/deep/loop.md` and `.skilled/commands/deep/assets/` | Modify | The flags, the `:confirm` question, the `:auto` rule and the presentations |
| `.skilled/hooks/session-handover/handoff-protocol.md` and its README | Modify | The detached form beside the existing worker form |
| `.skilled/skills/system-deep-loop/deep-research/SKILL.md` and `deep-review/SKILL.md` | Modify | One line each: no detached support in this version |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set

```text
.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs
.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs
.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs
.skilled/commands/deep/loop.md
.skilled/hooks/session-handover/handoff-protocol.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `detached.cjs start` refuses with exit 1 when `loop.cjs status` for the packet does not exit 0, when its stop is not `continue`, when the state log has no `rebind` row, when a detached run for this packet is alive already or when `STOP` exists. Check: the start refusal cases in `deep-loop/scripts/tests/`. |
| REQ-002 | `start` requires `--allow-unattended`, because the lead runs without permission prompts. Missing exits 2 with the reason, and the words go into `driver.json`. Check: a start without the flag exits 2 in the tests. |
| REQ-003 | `start` spawns the driver with `spawn(process.execPath, [...], {detached: true, stdio: [ignore, log, log]})` and `unref`, with only `HOME USER LOGNAME PATH SHELL TMPDIR LANG` from the parent. It writes its own pid file before `start` returns, prints `{ok, pid, startToken, packet, lead, model, statusFile, noteLine}` and returns at once. `--max-hours` defaults to 48. Check: the spawn, env and output cases in the tests. |
| REQ-004 | Identity compares the start time with the recorded one, by the rule of `processStartToken` in `runtime/lib/deep-loop/loop-lock.ts`. `stop` sends TERM to the process group only when the start time still matches and never searches for a process by name. Check: the stop cases with a mismatched start time in the tests. |
| REQ-005 | One wake runs `claude -p <short prompt> --model <id>` with `--permission-mode bypassPermissions`, `--permission-prompts none`, `--disallowedTools AskUserQuestion`, `--output-format stream-json` and `--verbose`, plus `--session-id <uuid>` the first time and `--resume <uuid>` after that with lead `one`. With lead `fresh` it uses a new `--session-id` each time. It sets `AI_SESSION_CHILD=1`, `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0` and `DEEP_LOOP_STOP_FILE=<path of STOP>`. Output goes to a file, never to a pipe. Check: the wake argv cases in the tests, with a fake `claude` first in `PATH`. |
| REQ-006 | After each wake the driver reads `loop.cjs status`. `done`, `capped` and `no_progress` end the run. Three wakes in a row that add no row to `loop-state.jsonl` end it as `stuck`. A sign-in error ends it as `needs-sign-in`. A usage limit waits 20 minutes and tries again, at most 40 times. A model other than the asked one in the first init line ends it as `wrong-model`. Check: the end-state cases in the tests, with the waits shortened by `DEEP_LOOP_DETACHED_TEST_` variables. |
| REQ-007 | `status --packet <dir>` prints `{state: "alive"\|"dead"\|"reused"\|"none", pid, phase, wake, heartbeatAgeSeconds, loopStop, reason, startedAt, lead, model, session}` and exits 0 for each of these states. Check: the status cases in the tests. |
| REQ-008 | `stop --packet <dir> [--grace-seconds <n>]` makes `STOP`, waits up to the grace (default 60), then sends TERM to the process group, only when the start time still matches. It prints how it ended and exits 0 when it no longer runs. Check: the stop cases in the tests. |
| REQ-009 | `note-line --packet <dir>` prints one plain line, the exact entry for `Running workers:` of a handoff note, with no ` \| ` inside, because that separates entries. It exits 1 when no run is recorded. Check: the note-line cases in the tests. |
| REQ-010 | `<packet>/.detached/.gitignore` contains `*`, so nothing of a run is committed. Check: `git status` on a packet with a run shows no `.detached` file. |
| REQ-011 | `loop.cjs status` gets a block `detached` with the output of the status read when `<packet>/.detached/driver.json` exists and is unchanged when it does not. The shared reads live in one place, not twice. Check: the status cases of `loop.test.cjs`. |
| REQ-012 | Version one supports the lead `claude-code` only, because `one` needs a conversation that can be resumed by id. Another kind is refused with exit 2 and a message that says so. The items of the loop keep their own executors from `loop.md`, any kind. Check: the lead kind refusal case in the tests. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-013 | `/deep:loop` gets the flags `--detached`, `--lead=one\|fresh` and `--lead-model=<id>`. `:confirm` asks "Where should this loop run?" with A) here in this chat and B) on its own beside this chat. With B it asks the form of the lead and its model. The approval display asks for the yes to run without permission prompts, naming what that means. Check: the command contract tests. |
| REQ-014 | `:auto` runs attached, always, unless `--detached` was given. With `--detached` and no recorded yes it stops and asks for it once, it never invents one. Check: the command contract tests. |
| REQ-015 | After a start the chat prints the state, how to look and how to stop and does not dispatch items itself: one lead per packet. A resume of a packet whose detached run is alive shows the status and does not start a second lead. Check: the command docs and tests name one lead per packet. |
| REQ-016 | The handoff command and protocol name the detached form beside the existing worker form. Nothing in the parser of `prepare` changes: `pid <digits>` stays the only thing it needs. The receiver compares the start time when the entry carries one, treats a mismatch as dead and starts a dead run again only when its status names no end. Check: the handover tests exit 0 and `rg -n 'pid <digits>'` on the parser prints the unchanged rule. |
| REQ-017 | The docs say in one line that `/deep:research` and `/deep:review` do not support detached runs in this version, because their fan-out runner ends with its parent. Check: `rg -n 'detached'` on both SKILL.md files prints the line. |
| REQ-018 | The docs say plainly that a worker the lead started in a session of its own is not in the driver's child group and that it has to watch `DEEP_LOOP_STOP_FILE`. Check: `rg -n 'DEEP_LOOP_STOP_FILE'` on the deep-loop docs prints the line. |
| REQ-019 | The waits can be shortened for tests by environment variables that start with `DEEP_LOOP_DETACHED_TEST_`, and a test puts a fake `claude` first in `PATH`. No test calls a model. Check: `rg -n 'DEEP_LOOP_DETACHED_TEST_'` on the tests prints the uses. |
| REQ-020 | Every version moves by one patch step: `deep-loop` 1.0.1.0 to 1.0.2.0, hub `system-deep-loop` to 2.3.19.0, others from their own `SKILL.md`. Changelogs follow `.skilled/skills/sk-doc/sk-create-changelog`. Check: the version lines and the new changelog files. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs status --packet <dir>` exits 0 and prints a state for a packet with no run, a live run, a dead run and a reused pid.
- **SC-002**: The tests of `deep-loop/scripts/tests/` pass with a fake `claude` first in `PATH`, and no test calls a model.
- **SC-003**: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/012-detached-loop-runs --strict` prints `RESULT: PASSED`.
- **SC-004**: A handoff note carries the `note-line` entry under `Running workers:`, and a later session finds the run again from it.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `claude -p` with `--resume` | A lead `one` needs a conversation that can be resumed by id | Version one supports `claude-code` only and refuses another kind with exit 2 |
| Dependency | The rule of `processStartToken` in `runtime/lib/deep-loop/loop-lock.ts` | Identity must not rest on a pid alone | The shared reads use that one rule, in one place |
| Risk | The lead runs with `--permission-mode bypassPermissions` | A run without a recorded yes would skip every permission prompt | `--allow-unattended` is required, its words go into `driver.json` and `:auto` never invents a yes |
| Risk | A child inherits `SKILLED_LOOP_*`, `CLAUDE_PID`, `CLAUDE_CODE_SESSION_ID`, the messaging socket and token and `CLAUDECODE` | A detached child could act as the parent session | The driver starts with an allow list of variables instead |
| Risk | `stop` signals the wrong process when a pid was reused | A foreign process group gets TERM | TERM goes only when the start time still matches, and no search by name happens |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: `start` returns at once and does not wait for the first wake.
- **NFR-P02**: Heartbeat and `status.json` are written every 20 seconds while the driver lives.

### Security
- **NFR-S01**: The driver starts with only `HOME USER LOGNAME PATH SHELL TMPDIR LANG` from the parent, not the inherited session variables.
- **NFR-S02**: The lead runs without permission prompts only after the recorded yes of the operator, and the words are stored in `driver.json`.

### Reliability
- **NFR-R01**: A pid alone never proves identity. The start time is compared by the `processStartToken` rule.
- **NFR-R02**: A wake whose output is quiet for 60 minutes is ended and woken again.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `status` for a packet with no run recorded prints state `none` and exits 0. `note-line` with no run recorded exits 1.
- Maximum input: `--max-hours` defaults to 48. A usage limit waits 20 minutes and tries again at most 40 times.
- Failure path: a missing `--allow-unattended` exits 2 with the reason. A lead kind other than `claude-code` exits 2 with a message that says so. Wrong use exits 2 and a refusal exits 1.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 20/25 | About 15 files across scripts, tests, command, handover and docs. Three systems: the deep-loop runtime, the deep command and the session handover |
| Risk | 15/25 | The lead runs without permission prompts after a recorded yes. Process signalling rests on a start time comparison |
| Research | 8/20 | The facts are tested and recorded in the contract. No new investigation is needed |
| **Total** | **43/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The contract fixes the names, flags, files and exit codes.
<!-- /ANCHOR:questions -->

---

