---
title: "skilled-bot-cloud: Manual Testing Playbook"
description: "Operator index for the skilled-bot-cloud mode: setting the server connection up, starting, following, opening, stopping and removing a job, fetching its commits and switching the Claude app."
version: 1.0.0.0
---

# skilled-bot-cloud: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. BOT-210 to BOT-217 use the operator's own server with no throwaway world and no stand-in model, and some of them start a real model run. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/benchmark/reports/<dated-run-label>/` by the recorder command in `.skilled/skills/system-skilled-bots/benchmark/README.md` section 4, with `--playbook .skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook`. The command passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

This is the operator index for setting the server connection up, starting, following, opening, stopping and removing a job, fetching its commits and switching the Claude app. The routing scenarios of this mode and the scenarios of the terminal screen stand in the [hub playbook](../../manual-testing-playbook/manual-testing-playbook.md).

---

## 1. OVERVIEW

Each scenario stands in one file with its prompt, its commands and its expected signals. A scenario id is unique across the hub playbook and all five mode playbooks, so a new scenario takes the next free number of the hub.

### Realistic Test Model

1. An operator phrases a request the way a user would.
2. The operator runs the commands of the scenario and records each command, its output and its exit status.
3. The scenario passes only when every expected signal appears and nothing contradicts it.

---

## 2. GLOBAL PRECONDITIONS

- The working directory is the repository root.
- BOT-210 to BOT-217 need a real server set up with `bots cloud setup --server user@host`, ssh access from this Mac, an unlocked vault, the running `agents` container and a Claude login in it. BOT-210 runs its first step with no settings. An OpenCode Go login is optional.
- BOT-211 to BOT-214 each start a real model run that costs plan usage. BOT-215 needs a finished job with commits and a job with none, and BOT-216 needs a job the list marks `unfetched`. Creating such a job also costs a model run. BOT-217 turns the Claude app switch on only with a full Claude login, and otherwise proves the refusal.
- BOT-213 needs a real interactive terminal.
- BOT-210 to BOT-217 reach outside this Mac. They create, change and remove jobs on the server, and BOT-215 and BOT-216 write one `refs/cloud/<job>` ref here and delete it at the end.

---

## 3. GLOBAL EVIDENCE REQUIREMENTS

- The full terminal transcript of the scenario's command block, with every `exit=` line.
- Whatever the scenario's Evidence section names, such as a `records` line, a folder listing or a status output.

---

## 4. DETERMINISTIC COMMAND NOTATION

- Each scenario gives one bash block, run in order in one shell. A block that builds a throwaway world removes it in its last step.
- `pbots <verb> ...` runs `.skilled/bin/bots.cjs` with HOME inside the world, PATH starting at the stub executor and `--repo` pointing into the world. The block defines it.
- `records` prints one line per run record under the world's state root: run id, bot id, exit reason, exit class, delivery entries, worktree path and worktree evidence, separated by ` | `.
- `echo "exit=$?"` after a command shows its exit status: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message that waits for a busy bot or its provider, 70 internal error.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

- A scenario passes only when every expected signal appears, every exit matches and the record, folder or status evidence agrees with the printed lines.
- A `SKIP` names its blocker: the platform, a missing tool, a missing login or an executor word in the environment.
- The mode is ready only when no scenario is `FAIL` and every job a scenario made on the server is removed.

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

- BOT-210 to BOT-217 run last and one at a time, because they share one server.
- No wave may run from inside an AI runtime session.

---

## 7. CLOUD WORK (`BOT-210..BOT-217`)

Eight scenarios on running a normal task on the server with `bots cloud`: the setup check, starting and following a job, a follow-up, opening and stopping it, fetching its commits, removing it and the Claude app switch. They use a real server and no stand-in.

### BOT-210 | Setup check names each part

#### Description
Verify `bots cloud setup --check` names each part with stored settings and refuses with no settings file while writing nothing.

#### Scenario Contract
Prompt summary: `Is my server ready for cloud jobs?`

Expected signals: `missing settings: no server is stored. Run bots cloud setup --server user@host.` with exit 1 and no file written. Then `ok settings`, `ok connection`, `ok vault`, `ok container` and `ok Claude login` with exit 0.

#### Test Execution
> **Feature File:** [BOT-210](cloud-work/setup-check-names-each-part.md)

### BOT-211 | Start and follow a job

#### Description
Verify `bots cloud start` prints the started line and `list` and `show` follow the job to finished.

#### Scenario Contract
Prompt summary: `Run this small task on my server and show me the job.`

Expected signals: `started pb-follow-job (<session id>). Run bots cloud list to follow it.` with exit 0. List reaches `pb-follow-job finished`. Show prints `session <session id>` and `last answers:` with `ready`.

#### Test Execution
> **Feature File:** [BOT-211](cloud-work/start-and-follow-a-job.md)

### BOT-212 | Follow-up to a finished job

#### Description
Verify `bots cloud tell` refuses a working job and names `open`. Verify a finished job continues on the same session id after `tell`.

#### Scenario Contract
Prompt summary: `Send a follow-up to my server job.`

Expected signals: Working refusal with exit 2 naming `bots cloud open pb-tell-job`. Then `told pb-tell-job (<session id>).` with the same session id as `show` prints before the tell.

#### Test Execution
> **Feature File:** [BOT-212](cloud-work/follow-up-to-a-finished-job.md)

### BOT-213 | Open and leave a job

#### Description
Verify `bots cloud open` needs a terminal and attaches the session there. Verify the job still works after the operator leaves the attach view.

#### Scenario Contract
Prompt summary: `Open my server job in my terminal.`

Expected signals: No-terminal refusal with `needs a terminal` and exit 2. Attach view on the terminal. After leaving, `list` prints `pb-open-job working` with a start time.

#### Test Execution
> **Feature File:** [BOT-213](cloud-work/open-and-leave-a-job.md)

### BOT-214 | Stop keeps the copy

#### Description
Verify `bots cloud stop` ends the session and `list` then reads `stopped`. Verify `show` still reads the job after the stop.

#### Scenario Contract
Prompt summary: `Stop my server job but keep its copy.`

Expected signals: `stopped pb-stop-job.` with exit 0. Then `pb-stop-job stopped` in `list`. A second stop prints `pb-stop-job is not running.` with exit 0.

#### Test Execution
> **Feature File:** [BOT-214](cloud-work/stop-keeps-the-copy.md)

### BOT-215 | Fetch writes only its ref

#### Description
Fetch writes only `refs/cloud/<job>` and a job with no commits exits 0.

#### Scenario Contract
Prompt summary: `Fetch my finished server job to this Mac without landing anything.`

Expected signals: fetch prints `fetched <job> to refs/cloud/<job> (<count> commits).` with exit 0 and head and status and branches unchanged. The empty fetch prints `nothing to fetch for <job>.` with exit 0.

#### Test Execution
> **Feature File:** [BOT-215](cloud-work/fetch-writes-only-its-ref.md)

### BOT-216 | Remove names unfetched work first

#### Description
Remove names work this Mac does not have and fails closed with no terminal.

#### Scenario Contract
Prompt summary: `Remove that server job but stop and tell me first if this Mac is missing any of its work.`

Expected signals: the first remove prints `removing <job> would lose work this Mac does not have:` and `lost <label>` lines and exits 2. After fetch the second remove prints `removed <job>.` and exits 0.

#### Test Execution
> **Feature File:** [BOT-216](cloud-work/remove-names-unfetched-work.md)

### BOT-217 | Claude app switch status on off and the full login refusal

#### Description
Status reads the switch and on refuses with no full login and on and off round-trip with a full login.

#### Scenario Contract
Prompt summary: `Check the Claude app switch on my server and switch it on and then off.`

Expected signals: status prints `app off.` at the start. With no full login on exits 1 with the not a full login line. With a full login on prints the Anthropic note and `app on.` and off restores `app off.`

#### Test Execution
> **Feature File:** [BOT-217](cloud-work/claude-app-switch.md)

---

## 8. AUTOMATED TEST CROSS-REFERENCE

The runtime's automated suites cover the same behavior with stubbed hosts.

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Every cloud verb with stand-ins for ssh, docker and claude | BOT-210, BOT-211, BOT-212, BOT-213, BOT-214, BOT-215, BOT-216, BOT-217 |

---

## 9. FEATURE CATALOG CROSS-REFERENCE INDEX

The feature inventory of this mode lives in [`../feature-catalog/feature-catalog.md`](../feature-catalog/feature-catalog.md). Every row names the catalog entry its scenario exercises most directly. An entry that serves several modes stands in the hub catalog.

| Feature ID | Feature Name | Category | Feature File | Catalog Entry |
|---|---|---|---|---|
| BOT-210 | Setup check names each part | Cloud Work | [BOT-210](cloud-work/setup-check-names-each-part.md) | [connection-setup](../feature-catalog/cloud/connection-setup.md) |
| BOT-211 | Start and follow a job | Cloud Work | [BOT-211](cloud-work/start-and-follow-a-job.md) | [cloud-agent-work](../feature-catalog/cloud/cloud-agent-work.md) |
| BOT-212 | Follow-up to a finished job | Cloud Work | [BOT-212](cloud-work/follow-up-to-a-finished-job.md) | [cloud-agent-work](../feature-catalog/cloud/cloud-agent-work.md) |
| BOT-213 | Open and leave a job | Cloud Work | [BOT-213](cloud-work/open-and-leave-a-job.md) | [cloud-agent-work](../feature-catalog/cloud/cloud-agent-work.md) |
| BOT-214 | Stop keeps the copy | Cloud Work | [BOT-214](cloud-work/stop-keeps-the-copy.md) | [cloud-agent-work](../feature-catalog/cloud/cloud-agent-work.md) |
| BOT-215 | Fetch writes only its ref | Cloud Work | [BOT-215](cloud-work/fetch-writes-only-its-ref.md) | [fetch-and-remove](../feature-catalog/cloud/fetch-and-remove.md) |
| BOT-216 | Remove names unfetched work first | Cloud Work | [BOT-216](cloud-work/remove-names-unfetched-work.md) | [fetch-and-remove](../feature-catalog/cloud/fetch-and-remove.md) |
| BOT-217 | Claude app switch status on off and the full login refusal | Cloud Work | [BOT-217](cloud-work/claude-app-switch.md) | [claude-app-switch](../feature-catalog/cloud/claude-app-switch.md) |
