---
title: "skilled-bot-cloud: Manual Testing Playbook"
description: "Operator index for the skilled-bot-cloud mode: setting the server connection up, starting, following, opening, stopping and removing a job, fetching its commits, switching the Claude app, and the free scenarios that run on the stand-ins."
version: 1.1.4.0
---

# skilled-bot-cloud: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. BOT-210 to BOT-217 use the operator's own server with no throwaway world, and some of them start a real model run. BOT-230 to BOT-237 run free on the stand-ins of `backend/tests/fixtures` inside a throwaway world, with no server, no network and no paid model. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by the recorder command in `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/README.md` section 4, with `--playbook .skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook`. The command passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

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
- BOT-230 to BOT-237 need no server and no login. They build a throwaway world from the stand-ins in `backend/tests/fixtures` and remove the world in the last step of the block. They run free, with no network and no paid model.

---

## 3. GLOBAL EVIDENCE REQUIREMENTS

- The full terminal transcript of the scenario's command block, with every `exit=` line.
- Whatever the scenario's Evidence section names, such as a `records` line, a folder listing or a status output.

---

## 4. DETERMINISTIC COMMAND NOTATION

- Each scenario gives one bash block, run in order in one shell. A block that builds a throwaway world removes it in its last step.
- `pbots <verb> ...` runs `.skilled/bin/bots.cjs` with HOME inside the world, PATH starting at the stub executor and `--repo` pointing into the world. The block defines it.
- `records` prints one line per run record under the world's state root: run id, bot id, exit reason, exit class, delivery entries, worktree path and worktree evidence, separated by ` | `.
- `echo "exit=$?"` after a command shows its exit status: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message that waits for a busy bot or its provider, 7 host too busy for a backup, 70 internal error.
- The stand-in scenarios BOT-230 to BOT-237 define `BOTS` as `.skilled/bin/bots.cjs` and run `node "$BOTS" cloud <verb>` from inside the world repo, because the checkout root is the current folder. Each block copies the stand-ins onto PATH and sets HOME and the two cloud environment variables itself.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

- A scenario passes only when every expected signal appears, every exit matches and the record, folder or status evidence agrees with the printed lines.
- A `SKIP` names its blocker: the platform, a missing tool, a missing login or an executor word in the environment.
- The mode is ready only when no scenario is `FAIL` and every job a scenario made on the server is removed.

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

- BOT-210 to BOT-217 run last and one at a time, because they share one server.
- BOT-230 to BOT-237 share no server. They run one at a time in the block lane, which is a fresh container without a network and without an AI session.
- No wave may run from inside an AI runtime session.

---

## 7. CLOUD WORK (`BOT-210..BOT-217`)

Eight scenarios on running a normal task on the server with `bots cloud`: the setup check, starting and following a job, a follow-up, opening and stopping it, fetching its commits, removing it and the Claude app switch. They use the operator's real server. The stand-ins of `backend/tests/fixtures` exist for the free scenarios of section 8, not for these.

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

## 8. CLOUD WORK ON THE STAND-INS (`BOT-230..BOT-237`)

Eight scenarios that run free on the stand-ins of `backend/tests/fixtures`: `cloud-fake-ssh.cjs`, `cloud-fake-docker.cjs` and `cloud-fake-claude.cjs`. Each block builds a throwaway world, runs on it and removes the world in its last step. No server, no network and no paid model take part. The automated suite `backend/tests/cloud.vitest.ts` wires the same stand-ins, and each page shows that wiring in its own bash block.

### BOT-230 | Whole job path on the stand-ins

#### Description
Verify setup, start, list, show, fetch and remove run end to end on the stand-ins.

#### Scenario Contract
Prompt summary: `Run this small task on my server and take the job from start to remove.`

Expected signals: Setup prints its ok lines with exit 0. Start prints `started demo-job (<session id>). Run bots cloud list to follow it.` with exit 0. List reads `demo-job finished <time>`. Fetch prints `fetched demo-job to refs/cloud/demo-job (1 commits).` with exit 0 and the ref stands. Remove prints `removed demo-job.` with exit 0. The final list names no job.

#### Test Execution
> **Feature File:** [BOT-230](cloud-work/whole-job-path-on-stand-ins.md)

### BOT-231 | Setup script runs on start and a failed one is named

#### Description
Verify the project setup script runs on start and a failed setup is named without stopping the job.

#### Scenario Contract
Prompt summary: `Set up my project on the server when the job starts and tell me if the setup fails.`

Expected signals: The first start prints no setup note and its marker file stands in the copy. The second start prints the setup note before the started line and exits 0. List shows `job-fail working <time> (setup failed)`. Show prints `reason setup failed` and the last lines of the setup.

#### Test Execution
> **Feature File:** [BOT-231](cloud-work/setup-script-runs-on-start.md)

### BOT-232 | Throwaway list keeps listed files out of the loss naming

#### Description
Verify the throwaway list keeps listed ignored files out of the loss naming on remove.

#### Scenario Contract
Prompt summary: `Remove that server job but do not count the state files my project lists as throwaway.`

Expected signals: Remove exits 2. The refusal names only `lost ignored folder .other-state/ (1 file)` and ends with `bots cloud: nothing was removed. Run bots cloud remove demo-job --yes to remove it anyway.` The count of `hook-state` namings is 0.

#### Test Execution
> **Feature File:** [BOT-232](cloud-work/throwaway-list-keeps-files-out.md)

### BOT-233 | Package over the byte limit is refused

#### Description
Verify a package over the byte limit is refused and nothing is written.

#### Scenario Contract
Prompt summary: `Fetch my server job to this Mac and tell me when its package is too large.`

Expected signals: Fetch exits 1 with `bots cloud: the package from demo-job is <bytes> bytes and over the 2147483648 byte limit. Nothing was written.` The ref read exits 1. The ref list is empty with exit 0.

#### Test Execution
> **Feature File:** [BOT-233](cloud-work/package-over-byte-limit.md)

### BOT-234 | Follow-up to a working job is refused

#### Description
Verify a follow-up to a working job is refused and no message is sent.

#### Scenario Contract
Prompt summary: `Send a follow-up to my server job.`

Expected signals: Tell exits 2 with `bots cloud: demo-job is working. Run bots cloud open demo-job to answer it there.` The resume count in the stand-in log is 0. List still shows the job working.

#### Test Execution
> **Feature File:** [BOT-234](cloud-work/follow-up-to-working-job-refused.md)

### BOT-235 | App switch is refused without a full login

#### Description
Verify app on is refused without a full login and nothing is switched.

#### Scenario Contract
Prompt summary: `Switch the Claude app server on my server on.`

Expected signals: Status prints `app off.` and `process not running.` with exit 0. App on exits 1 with `bots cloud: the Claude login on the server is not a full login. Log in on the server with a full login, then run bots cloud app on again.` The switch file and the app copy are absent.

#### Test Execution
> **Feature File:** [BOT-235](cloud-work/app-switch-without-full-login.md)

### BOT-236 | Cloud verb inside a bot run is refused

#### Description
Verify every cloud verb is refused inside a bot run before the parser reads it.

#### Scenario Contract
Prompt summary: `List my server jobs with bots cloud list.`

Expected signals: Each marked call prints `bots: child-write-refused: cloud runs no command inside a bot run` with exit 2, even a made-up verb. The same call without the markers prints the job row with exit 0.

#### Test Execution
> **Feature File:** [BOT-236](cloud-work/cloud-verb-inside-bot-run.md)

### BOT-237 | Conversation hands a task to the server and asks how it went

#### Description
Verify a person can hand a task to the server and get a true answer about how it went.

#### Scenario Contract
Prompt summary: `Run this small task on my server and tell me how it went.`

Expected signals: The block ends with `errand finished <time>` in list and `last answers:` with `first answer`, `second red line` and `third answer` in show. The agent answers in the turns match those lines.

#### Test Execution
> **Feature File:** [BOT-237](cloud-work/conversation-hands-task-to-server.md)

---

## 9. AUTOMATED TEST CROSS-REFERENCE

The runtime's automated suites cover the same behavior with stubbed hosts.

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Every cloud verb with stand-ins for ssh, docker and claude | BOT-210, BOT-211, BOT-212, BOT-213, BOT-214, BOT-215, BOT-216, BOT-217, BOT-230, BOT-231, BOT-232, BOT-233, BOT-234, BOT-235, BOT-236, BOT-237 |

---

## 10. FEATURE CATALOG CROSS-REFERENCE INDEX

The feature inventory of this mode lives in [`../references/feature-catalog/feature-catalog.md`](../references/feature-catalog/feature-catalog.md). Every row names the catalog entry its scenario exercises most directly. An entry that serves several modes stands in the hub catalog.

| Feature ID | Feature Name | Category | Feature File | Catalog Entry |
|---|---|---|---|---|
| BOT-210 | Setup check names each part | Cloud Work | [BOT-210](cloud-work/setup-check-names-each-part.md) | [connection-setup](../references/feature-catalog/features.md#connection-setup) |
| BOT-211 | Start and follow a job | Cloud Work | [BOT-211](cloud-work/start-and-follow-a-job.md) | [cloud-agent-work](../references/feature-catalog/features.md#cloud-agent-work) |
| BOT-212 | Follow-up to a finished job | Cloud Work | [BOT-212](cloud-work/follow-up-to-a-finished-job.md) | [cloud-agent-work](../references/feature-catalog/features.md#cloud-agent-work) |
| BOT-213 | Open and leave a job | Cloud Work | [BOT-213](cloud-work/open-and-leave-a-job.md) | [cloud-agent-work](../references/feature-catalog/features.md#cloud-agent-work) |
| BOT-214 | Stop keeps the copy | Cloud Work | [BOT-214](cloud-work/stop-keeps-the-copy.md) | [cloud-agent-work](../references/feature-catalog/features.md#cloud-agent-work) |
| BOT-215 | Fetch writes only its ref | Cloud Work | [BOT-215](cloud-work/fetch-writes-only-its-ref.md) | [fetch-and-remove](../references/feature-catalog/features.md#fetch-and-remove) |
| BOT-216 | Remove names unfetched work first | Cloud Work | [BOT-216](cloud-work/remove-names-unfetched-work.md) | [fetch-and-remove](../references/feature-catalog/features.md#fetch-and-remove) |
| BOT-217 | Claude app switch status on off and the full login refusal | Cloud Work | [BOT-217](cloud-work/claude-app-switch.md) | [claude-app-switch](../references/feature-catalog/features.md#claude-app-switch) |
| BOT-230 | Whole job path on the stand-ins | Cloud Work | [BOT-230](cloud-work/whole-job-path-on-stand-ins.md) | [cloud-agent-work](../references/feature-catalog/features.md#cloud-agent-work) |
| BOT-231 | Setup script runs on start and a failed one is named | Cloud Work | [BOT-231](cloud-work/setup-script-runs-on-start.md) | [project-setup-script](../references/feature-catalog/features.md#project-setup-script) |
| BOT-232 | Throwaway list keeps listed files out of the loss naming | Cloud Work | [BOT-232](cloud-work/throwaway-list-keeps-files-out.md) | [throwaway-list](../references/feature-catalog/features.md#throwaway-list) |
| BOT-233 | Package over the byte limit is refused | Cloud Work | [BOT-233](cloud-work/package-over-byte-limit.md) | [fetch-and-remove](../references/feature-catalog/features.md#fetch-and-remove) |
| BOT-234 | Follow-up to a working job is refused | Cloud Work | [BOT-234](cloud-work/follow-up-to-working-job-refused.md) | [cloud-agent-work](../references/feature-catalog/features.md#cloud-agent-work) |
| BOT-235 | App switch is refused without a full login | Cloud Work | [BOT-235](cloud-work/app-switch-without-full-login.md) | [claude-app-switch](../references/feature-catalog/features.md#claude-app-switch) |
| BOT-236 | Cloud verb inside a bot run is refused | Cloud Work | [BOT-236](cloud-work/cloud-verb-inside-bot-run.md) | [cloud-verbs-refused-in-bot-run](../references/feature-catalog/features.md#cloud-verbs-refused-in-a-bot-run) |
| BOT-237 | Conversation hands a task to the server and asks how it went | Cloud Work | [BOT-237](cloud-work/conversation-hands-task-to-server.md) | [cloud-agent-work](../references/feature-catalog/features.md#cloud-agent-work) |
