---
title: "skilled-bot-cloud: Manual Testing Playbook"
description: "Operator index for the skilled-bot-cloud mode: setting the server connection up, starting, following, opening, stopping and removing a job, fetching its commits, switching the Claude app, and the free scenarios that run on the stand-ins."
version: 1.1.5.0
---

# skilled-bot-cloud: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. BOT-210 to BOT-217 use the operator's own server with no throwaway world, and some of them start a real model run. BOT-230 to BOT-237 run free on the stand-ins of `backend/tests/fixtures` inside a throwaway world, with no server, no network and no paid model. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

This is the operator index for setting the server connection up, starting, following, opening, stopping and removing a job, fetching its commits and switching the Claude app. The routing scenarios of this mode and the scenarios of the terminal screen stand in the [hub playbook](../../manual-testing-playbook/manual-testing-playbook.md). A scenario id is unique across the hub playbook and all five mode playbooks, so a new scenario takes the next free number of the hub.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| cloud-work | BOT-210 | [Setup check names each part](cloud-work/setup-check-names-each-part.md) | One line per part with stored settings. It also covers the refusal with no settings file. | single |
| cloud-work | BOT-211 | [Start and follow a job](cloud-work/start-and-follow-a-job.md) | A small harmless task for `pb-follow-job` reaching the finished state. | single |
| cloud-work | BOT-212 | [Follow-up to a finished job](cloud-work/follow-up-to-a-finished-job.md) | A working-job refusal naming `open` and a finished job continuing on the same session after `tell`. | single |
| cloud-work | BOT-213 | [Open and leave a job](cloud-work/open-and-leave-a-job.md) | The no-terminal refusal and the attach view keeping the job working after the operator leaves. | single |
| cloud-work | BOT-214 | [Stop keeps the copy](cloud-work/stop-keeps-the-copy.md) | `stopped pb-stop-job.` with `list` reading stopped and `show` still reading the job after the stop. | single |
| cloud-work | BOT-215 | [Fetch writes only its ref](cloud-work/fetch-writes-only-its-ref.md) | A fetch that writes only `refs/cloud/<job>` and a job with no commits that exits 0. | single |
| cloud-work | BOT-216 | [Remove names unfetched work first](cloud-work/remove-names-unfetched-work.md) | Naming work this Mac does not have and failing closed with no terminal. | single |
| cloud-work | BOT-217 | [Claude app switch status on off and the full login refusal](cloud-work/claude-app-switch.md) | Status and on and off and the refusal with no full Claude login. | single |
| cloud-work | BOT-230 | [Whole job path on the stand-ins](cloud-work/whole-job-path-on-stand-ins.md) | Setup, start, list, show, fetch and remove on the stand-ins. | single |
| cloud-work | BOT-231 | [Setup script runs on start and a failed one is named](cloud-work/setup-script-runs-on-start.md) | A passing setup that runs on start and a failed setup that is named without stopping the job. | single |
| cloud-work | BOT-232 | [Throwaway list keeps listed files out of the loss naming](cloud-work/throwaway-list-keeps-files-out.md) | Listed ignored files staying out of the loss naming when a job is removed. | single |
| cloud-work | BOT-233 | [Package over the byte limit is refused](cloud-work/package-over-byte-limit.md) | A package over the limit being refused with nothing written to the local refs. | single |
| cloud-work | BOT-234 | [Follow-up to a working job is refused](cloud-work/follow-up-to-working-job-refused.md) | A tell to a working job being refused with no message sent to the server. | single |
| cloud-work | BOT-235 | [App switch is refused without a full login](cloud-work/app-switch-without-full-login.md) | App on being refused when the server login is a setup token and not a full login. | single |
| cloud-work | BOT-236 | [Cloud verb inside a bot run is refused](cloud-work/cloud-verb-inside-bot-run.md) | Every cloud verb being refused inside a bot run before the parser reads it. | single |
| cloud-work | BOT-237 | [Conversation hands a task to the server and asks how it went](cloud-work/conversation-hands-task-to-server.md) | A person handing a task to the server and asking how it went, answered from the job state. | single |

Scenarios: 16 across 1 categories. Next free ID: BOT-238.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. An operator phrases a request the way a user would.
2. The operator runs the commands of the scenario and records each command, its output and its exit status.
3. The scenario passes only when every expected signal appears and nothing contradicts it.

### Command notation

- Each scenario gives one bash block, run in order in one shell. A block that builds a throwaway world removes it in its last step.
- `pbots <verb> ...` runs `.skilled/bin/bots.cjs` with HOME inside the world, PATH starting at the stub executor and `--repo` pointing into the world. The block defines it.
- `records` prints one line per run record under the world's state root: run id, bot id, exit reason, exit class, delivery entries, worktree path and worktree evidence, separated by ` | `.
- `echo "exit=$?"` after a command shows its exit status: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message that waits for a busy bot or its provider, 7 host too busy for a backup, 70 internal error.
- The stand-in scenarios BOT-230 to BOT-237 define `BOTS` as `.skilled/bin/bots.cjs` and run `node "$BOTS" cloud <verb>` from inside the world repo, because the checkout root is the current folder. Each block copies the stand-ins onto PATH and sets HOME and the two cloud environment variables itself.

### Run order

- BOT-210 to BOT-217 run last and one at a time, because they share one server.
- BOT-230 to BOT-237 share no server. They run one at a time in the block lane, which is a fresh container without a network and without an AI session.
- No wave may run from inside an AI runtime session.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by the recorder command in `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/README.md` section 4, with `--playbook .skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook`. The command passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

## Rules

### Preconditions

- The working directory is the repository root.
- BOT-210 to BOT-217 need a real server set up with `bots cloud setup --server user@host`, ssh access from this Mac, an unlocked vault, the running `agents` container and a Claude login in it. BOT-210 runs its first step with no settings. An OpenCode Go login is optional.
- BOT-211 to BOT-214 each start a real model run that costs plan usage. BOT-215 needs a finished job with commits and a job with none, and BOT-216 needs a job the list marks `unfetched`. Creating such a job also costs a model run. BOT-217 turns the Claude app switch on only with a full Claude login, and otherwise proves the refusal.
- BOT-213 needs a real interactive terminal.
- BOT-210 to BOT-217 reach outside this Mac. They create, change and remove jobs on the server, and BOT-215 and BOT-216 write one `refs/cloud/<job>` ref here and delete it at the end.
- BOT-230 to BOT-237 need no server and no login. They build a throwaway world from the stand-ins in `backend/tests/fixtures` and remove the world in the last step of the block. They run free, with no network and no paid model.

### Evidence

- The full terminal transcript of the scenario's command block, with every `exit=` line.
- Whatever the scenario's Evidence section names, such as a `records` line, a folder listing or a status output.

### Review

- A scenario passes only when every expected signal appears, every exit matches and the record, folder or status evidence agrees with the printed lines.
- A `SKIP` names its blocker: the platform, a missing tool, a missing login or an executor word in the environment.

## Release

- The mode is ready only when no scenario is `FAIL` and every job a scenario made on the server is removed.

## Automated test cross-reference

The runtime's automated suites cover the same behavior with stubbed hosts.

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Every cloud verb with stand-ins for ssh, docker and claude | BOT-210, BOT-211, BOT-212, BOT-213, BOT-214, BOT-215, BOT-216, BOT-217, BOT-230, BOT-231, BOT-232, BOT-233, BOT-234, BOT-235, BOT-236, BOT-237 |

## Feature catalog

The feature inventory of this mode lives in [`../references/feature-catalog/feature-catalog.md`](../references/feature-catalog/feature-catalog.md). Every scenario file names the catalog entry it exercises most directly in its own source table. An entry that serves several modes stands in the hub catalog.
