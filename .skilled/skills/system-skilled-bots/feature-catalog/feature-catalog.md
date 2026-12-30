---
title: "system-skilled-bots: Feature Catalog"
description: "Current-state inventory of file-defined headless bots and cloud agent work: definitions, schedules, runs, requests, the operator loop, status, hub routing, conversations, routines, activity, the terminal screen, the working place, memory, apps, the vault, skills, the software factory and the agents container."
trigger_phrases:
  - "system-skilled-bots feature catalog"
  - "headless bots features"
  - "bot runner capabilities"
  - "bots cli inventory"
  - "feature catalog"
  - "recipe gallery"
  - "first-run setup"
  - "software factory"
  - "cloud agent work"
last_updated: "2026-12-29"
version: 1.0.51.0
---

# system-skilled-bots: Feature Catalog

This document is the current feature inventory for the `system-skilled-bots` hub, which defines, runs, schedules and reports on file-defined headless bots and runs normal agent work on the server. Each entry summarizes one shipped capability and links to a per-feature reference that carries its source files and tests.

---

## 1. OVERVIEW

A bot is one `BOT.md` file under a repository's `bots/` folder. It runs headless through a deep-loop executor by hand, on a launchd schedule or from a queued request. The runtime under `backend/lib/` holds every rule and the `bots` CLI at `.skilled/bin/bots.cjs` is its front door. The hub routes a request to one of five modes. The sections below group the capabilities from the shared foundations through definitions, scheduling, runs, requests, the operator loop and status to hub routing, then the conversations, routines, activity, terminal screen, working place, memory, apps, vault and skills a bot can use. The last sections cover the software factory and cloud agent work.

---

## 2. FOUNDATIONS

### Repository config and identity

#### Description

Reads the per-repository bots/config.json policy and resolves the repository identity that keys every label, queue and state folder.

#### Current Reality

`bots/config.json` is optional. A missing file yields the defaults, and a malformed one is refused rather than read as defaults. It can restrict executor kinds, move the state root, set a default isolation, declare an identity, opt in to git-hook triggers and bound retention. Identity comes from the value an installed job pins first, then the declared field, the environment and the origin remote. An unknown identity is the refusal `identity-unknown`, never a fallback key.

#### Source Files

See [`foundations/repository-config-and-identity.md`](foundations/repository-config-and-identity.md) for full implementation and test file listings.

---

### State layout

#### Description

Keeps everything a run must not write under a user-level state root outside every checkout, and run evidence in the Skilled tree's gitignored state folder.

#### Current Reality

Requests, leases, switches, needs-you items, run records, install records, definition approvals and receipts live under `${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots`, keyed by identity and created owner-only. An installed job pins its state root, which outranks the config's `stateRoot`. Ledgers, logs and transcripts live in the Skilled tree's gitignored state folder. Every caller takes its paths from one module.

#### Source Files

See [`foundations/state-layout.md`](foundations/state-layout.md) for full implementation and test file listings.

---

### First-run setup

#### Description

Takes a repository from nothing to a first bot with one command, `bots setup`, with a check form that changes nothing and an undo.

#### Current Reality

`bots setup` runs in two stages. The first needs no installed package: it checks the Node range, `npm` on `PATH` and `tsx` in both runtime folders, and after a typed yes runs `npm ci` in each. The second walks the steps in order: the state root, `bots/config.json`, the worktree base, a first bot from a recipe (`nightly-report` by default), the commit trigger offer when a bot starts on a git hook, the definition checker, the drain job, `cargo` and the terminal screen build, then one question per chat channel. Every change to the repository or the host shows the exact commands first and waits for a typed yes, and the state root is created owner-only with no question. The screen is optional: a declined build, a declined `brew install rust` or a host with neither cargo nor brew records the step skipped with the command that builds it later, and the run goes on to the channels. A drain job the operator installed, enabled or not, is left as found, and one that a stopped setup installed and never enabled is enabled by the rerun. Setup never runs a bot and never enables a bot's schedule, and it ends by naming the next commands. `bots setup --check` reads local state only and prints one line per step, or with `--json` one document whose `next` names `bots setup` until every step settles, and it exits 0 only then. `bots setup --remove` reverses only what setup did, in reverse order, deletes a file only while it still reads as setup wrote it and never touches the state root. A stopped run exits 1 when a step failed and 5 when a step waits for the operator. Without a tty the run prints every pending command and exits 4 with nothing changed, and inside a bot run every form is refused `child-write-refused`. `/doctor:install` names it as its sixth step and `/doctor:bots` runs its check form.

#### Source Files

See [`foundations/first-run-setup.md`](foundations/first-run-setup.md) for the two stages, the step table and the setup record, with full implementation and test file listings.

---

### Capability report

#### Description

Joins each catalog feature's listed tests to a vitest report and a cargo test log and prints one row per feature, where a feature with no passing automated test never reads as a pass.

#### Current Reality

`scripts/capability-report.cjs` reads every feature's "Validation And Tests" table, matches each vitest file to a vitest JSON report and each crate test file to a cargo test log, and counts the manual playbook rows apart. A feature passes only when every automated test it lists passed, fails when one failed and otherwise reads not run. It runs no test and exits 1 when a feature failed.

#### Source Files

See [`foundations/capability-report.md`](foundations/capability-report.md) for full implementation and test file listings.

---

### CLI short help and verb aliases

#### Description

Shows the daily verbs first in the CLI's help and keeps every replaced verb name working with one stderr notice.

#### Current Reality

`bots --help` prints about ten daily verbs in under 40 lines, `bots help all` prints every verb, and `bots help <verb>` or `bots <verb> --help` prints one verb's lines. `status`, `activity`, `routines` and `inbox` now point at `bots list`, `activity --explain` and `runs show` at `bots show <bot>`, and `channel setup` at `bots setup channel <channel>`; each old name prints its old output and one stderr line naming the new verb, and none prints under `--json`, `--with` or a scheduled fire. Bare `bots` opens the screen on a terminal and prints `bots list` otherwise. The payload contract is 2, so a screen built for contract 1 is refused.

#### Source Files

See [`foundations/cli-short-help-and-aliases.md`](foundations/cli-short-help-and-aliases.md) for full implementation and test file listings.

---

## 3. DEFINITION

### BOT.md definition contract

#### Description

Parses one BOT.md into a typed bot definition and returns a named refusal for every field defect instead of throwing.

#### Current Reality

A bot is `bots/<id>/BOT.md` with frontmatter fields for id, trigger, runtime, budget, delivery, isolation, sandbox, precheck and spec folder, plus a non-empty body that becomes the prompt. Triggers are `cron`, `queue`, `git-hook`, `manual` or `event`. Unknown keys are refused, and an undeclared isolation with no repository default is refused as `isolation-undeclared`. The create mode writes from the shipped template or a recipe and hands the check to `/doctor:bots`.

#### Source Files

See [`definition/bot-definition-contract.md`](definition/bot-definition-contract.md) for the field rules, trigger kinds and template, with full implementation and test file listings.

---

### Definition checker

#### Description

Audits a repository's bots/ folder read-only with the runtime's own predicates and names each failed invariant.

#### Current Reality

`bot-check.cjs` reads a repository's `bots/` folder with the runtime's own parser, config reader, identity resolver, posture check, cron translator, label grammar and delivery list, so a bot the runner refuses before dispatch fails here first. It prints one line per finding. It exits 0 when every hard invariant passes, 1 on a failure and 2 when the audit cannot finish. A folder whose name differs from its bot id fails. It also checks the workflow files beside the bot folders. For each workflow it also says how many steps the drain follows once the file is approved, and names a first step that needs another step or a workflow over the step cap of 8. Two advisory findings print as `WARN`, and `--strict` turns them into failures.

#### Source Files

See [`definition/definition-checker.md`](definition/definition-checker.md) for the invariant list, output format and exit codes, with full implementation and test file listings.

---

### Recipe gallery

#### Description

Ships BOT.md recipes that /bots:create copies into a new bot with --recipe.

#### Current Reality

General recipes and software factory recipes ship under `assets/recipes/`, each as a `bot.txt` and a `recipe.json`. A recipe is copied when a bot is created, so no `BOT.md` points at one. The create route prints the recipe's operator commands and runs none. `scripts/recipe-instantiate.cjs --check` fills every recipe with its samples and runs the definition checker on each, and `backend/tests/recipe-gate.vitest.ts` runs that gate in the suite.

#### Source Files

See [`definition/recipe-gallery.md`](definition/recipe-gallery.md) for the recipes, their format and the gate, with full implementation and test file listings.

---

## 4. SCHEDULING

### Cron translation

#### Description

Turns a cron expression into launchd calendar dictionaries that fire exactly as cron would, or refuses it with a named invariant id.

#### Current Reality

Every-minute cron becomes `StartInterval 60`, and other expressions expand to a capped, ordered list of `StartCalendarInterval` dictionaries. `@reboot`, power macros, malformed fields and day-field combinations launchd would read differently are refused by id. A schedule that restricts only one day field, such as weekdays, is emitted with that key alone, as a live fire log confirmed launchd fires it only on matching days.

#### Source Files

See [`scheduling/cron-translation.md`](scheduling/cron-translation.md) for the expansion rules and every refusal id, with full implementation and test file listings.

---

### launchd installer

#### Description

Installs a cron bot, the queue-drain job, a channel's kept-alive listener, one provider's event intake, the Signal daemon, the WhatsApp and event intake tunnels, the credential gateway, the shared state service's bridge or the software factory as a launchd agent through one preflighted transaction, held disabled on first install.

#### Current Reality

Every install reruns its preflight, then renders, lints, boots out, moves, bootstraps and reads back the job in one transaction. Every job pins the state root and identity, and a bot job carries the scheduled-fire marker. The install record pins the bot's executor path, which a scheduled fire puts first on its otherwise bare PATH. The drain job pins every executor the shell resolves for the queued runs it starts. Install and enable approve the bot's definition. A first install stays disabled until `bots enable`. Labels carry the identity, bot id and schedule index. The id `drain` is the per-identity queue-drain job. The id `listen:<channel>` is one channel's kept-alive listener job, which runs `bots channel listen <channel>` under the label `com.skilled.bots.<identity key>.listen-<channel>` with `RunAtLoad` true and `KeepAlive` set to `{ SuccessfulExit: false }` and a 60-second restart throttle. A channel no listener job runs is refused `listen-channel-invalid`. The id `intake:<provider>` is one provider's kept-alive webhook listener job. It runs `bots intake listen <provider>` under the label `com.skilled.bots.<identity key>.intake-<provider>` with `RunAtLoad` true and `KeepAlive` true and a 60-second restart throttle. It holds no secret value. A provider the intake does not serve is refused `intake-provider-invalid`. The id `daemon:signal` is the Signal daemon job, which runs `signal-cli daemon --http 127.0.0.1:8080` with no account flag, and the id `tunnel:whatsapp` is the WhatsApp tunnel job, the named `skilled-bots` tunnel by default and a quick tunnel on request. Both pin their host tool's path at install, so an install with no tool is refused `tool-path-invalid` and a tunnel with no recorded kind is refused `tunnel-kind-invalid`. Install records let status name a stale install that needs a reinstall. On Linux the same transaction writes systemd user units through `systemctl --user`: a timer with `Persistent=true` for a schedule, a path unit for the drain and a restarting service for a kept-alive job, and a held label writes no unit. `bots schedule preview <id>` is a pure read that prints the phrase, the cron, the local zone and the next five fire times, and it refuses `schedule-not-cron` for a start that is not cron or for `drain`.

#### Source Files

See [`scheduling/launchd-installer.md`](scheduling/launchd-installer.md) for the transaction, the hold, labels and install records, with full implementation and test file listings.

---

### Missed-slot accounting

#### Description

Names the slot each scheduled fire stands for, classifies how late it ran and summarizes missed slots without running them.

#### Current Reality

A scheduled fire records the slot it stands for and classes itself `on-time`, `late` or `catch-up` against a grace window. Slots missed while the host slept are summarized and never backfilled. The per-schedule fire record is written before dispatch, so a held or refused fire is still counted once.

#### Source Files

See [`scheduling/missed-slot-accounting.md`](scheduling/missed-slot-accounting.md) for slot listing, lateness classes and the fire record, with full implementation and test file listings.

---

## 5. RUNS

### Bot runner

#### Description

Runs one bot once in a fixed order of checks, with distinct exit codes for a completed, failed, refused, recursion-guarded or parked run.

#### Current Reality

The runner checks approval, disable, the completed switch, the needs-you hold, the lease, pause, precheck, posture, secrets and skills before dispatch. `bots run` exits 0 completed, 1 failed, 2 usage, 3 recursion guard, 4 refused and 5 awaiting decision. The run is bounded by its budget and timeout. A killed run's lease is reclaimed and its record closed as unknown, so every run ends in exactly one record.

#### Source Files

See [`runs/bot-runner.md`](runs/bot-runner.md) for the check order, exit codes, lease and guards, with full implementation and test file listings.

---

### Definition approval

#### Description

Lets an unattended run use only the BOT.md and bots/config.json an operator approved, and refuses one whose files are unapproved or changed since.

#### Current Reality

Installing a schedule, enabling a bot and every hand-typed `bots run` record the hashes of the bot's `BOT.md` and the checkout's `bots/config.json` under the user-level state root. A scheduled, queued or resumed run with no approval is refused as `definition-unapproved`, and one whose files changed since is refused as `definition-drifted`. A manual run is never refused for drift.

#### Source Files

See [`runs/definition-approval.md`](runs/definition-approval.md) for what is hashed, who approves and the two refusals, with full implementation and test file listings.

---

### Executor posture and secret guard

#### Description

Refuses before dispatch any isolation or sandbox posture the chosen executor kind cannot honor, and any prompt that carries a known secret literal.

#### Current Reality

The `native` executor kind is never admitted. Approval-gated kinds may run read-only only. On macOS a `seatbelt: required` setting admits a `workspace-write` posture for `cli-claude-code`, `cli-opencode` and `cli-pi` under `sandbox-exec`. Otherwise only a kind with an OS-level sandbox may write. A kind whose output cannot carry the decision marker never dispatches. A prompt or answer holding a known secret value is refused, naming the key and never the value.

#### Source Files

See [`runs/executor-posture-and-secret-guard.md`](runs/executor-posture-and-secret-guard.md) for the posture matrix and the secret check, with full implementation and test file listings.

---

### Worktree isolation

#### Description

Gives a bot that declares worktree isolation its own numbered worktree, and removes it only when clean.

#### Current Reality

A `worktree` bot gets a tree numbered by sk-git's script under the configured worktree base, with shared paths linked instead of installed. The tree is removed only when clean, gitignored files included, at its base commit and without a stash, after every recorded link is unlinked. Anything else is kept and named in the record and the notice. A queued request may name a `workCommit`, and the tree is then made at that commit after its checks, never at HEAD instead. `releaseBotWorktree` removes a tree whose work is published or given up.

#### Source Files

See [`runs/worktree-isolation.md`](runs/worktree-isolation.md) for creation, the removal rule and resume, with full implementation and test file listings.

---

### Run record and result ledger

#### Description

Writes one run record per run under the user-level state root and one idempotent result event through the deep-loop append gateway.

#### Current Reality

One record per run under the user-level state root joins the request, the dispatch, the exit, the evidence and the delivery entries, and it adds the `awaiting-decision` exit. One result event per run goes through the deep-loop append gateway under the run id, so a retried write is a replay and never a second dispatch.

#### Source Files

See [`runs/run-record-and-result-ledger.md`](runs/run-record-and-result-ledger.md) for the record shape and the ledger, with full implementation and test file listings.

---

### Run control and recovery

#### Description

Ends, explains, continues and recovers runs: provider waits, postchecks, no-update answers, orphan triage, harness session resume, `bots stop`, drain lanes, the stall watchdog, until continuations and the reads that show why.

#### Current Reality

A provider outage is recorded as `provider-unavailable` and its request waits at least ten minutes with no attempt counted. `postcheck` fails a clean run whose check fails, and a `[NO-UPDATE]` answer completes without delivery. An orphaned claim is retried only when nothing shows it dispatched. Pi and Claude Code resumes reopen their session. `bots stop` and `stall_minutes` end a run's process group and record why, and live rows show progress. `drainLanes` runs bots that cannot collide side by side, and `continue` in a routine runs to its count. Activity rows carry `reason` and `detail`, `bots runs show` prints one run, and `bots status --json` counts items waiting in other repositories.

#### Source Files

See [`runs/run-control-and-recovery.md`](runs/run-control-and-recovery.md) for each piece, with full implementation and test file listings.

---

### Steer a running bot

#### Description

Sends one operator message to a bot run in flight with bots steer and queues it for the next run when the tool takes no live message.

#### Current Reality

`bots steer <bot> --message <text>` appends the message to a conversation and writes one steer line beside the lease of the one live run it picks. It refuses before any write when no run is live and when several runs are live with no `--run-id` and when the pending cap of 20 lines is full. Only a Pi run that shows its steps with a read-only sandbox on the host takes the message live over RPC stdin. Every other run queues the text once for its next run when it ends. A delivered line gets a `delivered` ack beside the lease and an undelivered line gets a queued chat request with the key `chat:<message id>`.

#### Source Files

See [`runs/steer-a-running-bot.md`](runs/steer-a-running-bot.md) for the run pick and the refusals and live delivery and the acks, with implementation and test file listings.

---

## 6. REQUESTS

### Request queue

#### Description

Queues run requests as files under the user-level state root, where each state change is one rename and a re-sent event is stored once.

#### Current Reality

`bots enqueue` writes a `run` or `resume` request keyed by its source and event id or a caller key, never a body hash. The queue moves a request between sibling folders by rename, so only one consumer can claim it. A seen-key marker makes a re-sent event a duplicate.

#### Source Files

See [`requests/request-queue.md`](requests/request-queue.md) for the record, folders and dedupe, with full implementation and test file listings.

---

### Queue drain

#### Description

Claims every queued request once, runs it and routes the outcome to done, retry or quarantine.

#### Current Reality

`bots drain` and the installed drain job claim each request once and run it. A completed or parked run is done. A refusal or hold is quarantined with its reason, while a failure, a held lease or a wait for an answered item's resume retries until the bound. A run that already ran or an empty decision marker is quarantined at once. A setup failure that would hit every request, a missing executor included, stops the pass and puts the request back. After a completed run the drain also queues the next steps of an approved workflow, at most 8 per chain run and each once, and stops when the workflow file changed since approval.

#### Source Files

See [`requests/queue-drain.md`](requests/queue-drain.md) for routing, the retry bound and setup failures, with full implementation and test file listings.

---

### Commit-triggered requests

#### Description

Queues one run request per commit for each git-hook bot in a repository that opts in, without ever running a bot from the hook.

#### Current Reality

The post-commit hook's bots leg runs only when `bots/config.json` sets `gitHookTrigger`, outside a bot run and through the trusted source root. It enqueues one request per git-hook bot keyed by the commit sha, swallows every failure and never blocks the commit.

#### Source Files

See [`requests/commit-triggered-requests.md`](requests/commit-triggered-requests.md) for the opt-in, the skips and the enqueue, with full implementation and test file listings.

---

## 7. OPERATOR LOOP

### Needs-you items

#### Description

Parks a run that needs a human decision as an item under the user-level state root, and holds the bot's later runs until it is answered or expires.

#### Current Reality

A child that prints `[NEEDS-DECISION] ` parks: the runner writes one item with the question and options and ends the run at exit 5. Up to eight blocks park as one batch item and a batch that holds an approval block or a fixed factory question parks nothing. Item state is derived on read, and items expire after seven days by default. An open decision item, a damaged item that may be the bot's or an unlistable folder holds the bot's later runs, while a review item and a failure notice hold no bot. The kinds are `decision`, `memory-proposal`, `skill-proposal`, `failure-notice` and `fixture-candidate`.

#### Source Files

See [`operator-loop/needs-you-items.md`](operator-loop/needs-you-items.md) for parking, expiry and the hold, with full implementation and test file listings.

---

### Needs-you answer

#### Description

Records the operator's answer on a needs-you item and queues one resume request so the parked run continues.

#### Current Reality

`bots answer` checks the answer for secrets, records it on the item, then enqueues one `resume` request keyed by the item id. A batch item takes the `--answers` list form instead and one send stores the whole set with that one request. A repeated answer stores one request. A `failure-notice` takes only `dismiss`, which closes it and queues no run. The resumed run's prompt carries the parked prompt, the question and the answer, with the same spec folder and any kept worktree.

#### Source Files

See [`operator-loop/needs-you-answer.md`](operator-loop/needs-you-answer.md) for the write order and the resumed run, with full implementation and test file listings.

---

### Run delivery

#### Description

Announces each run's outcome to its declared targets at most once, after the terminal record is written.

#### Current Reality

Delivery runs after the terminal record and sends to the bot's targets, or its failure targets on a failed run. A failed run tells its declared targets only on the first failure in a row, and later failures declare nothing, so a run with no asking chat records the no-send entry with the evidence `failure-streak`. A local-only bot's first failure lands in the inbox as a `failure-notice` item. The shipped channels are `desktop` plus every network channel in `CHANNEL_NAMES` (every entry except `terminal`; [messaging channels](../skilled-bot-execution/references/messaging-channels.md) names them all). `local-only` is a delivery mode that sends nothing to a channel. A desktop notice is recorded `attempted` and never `delivered`, and a chat channel queues its notice. A desktop send is claimed before it is made, a chat notice is keyed by its run and channel, and an uncertain result is `unknown` and never retried. No notice carries a command line or an environment value, and a body holding a known secret literal is withheld rather than sent.

#### Source Files

See [`operator-loop/run-delivery.md`](operator-loop/run-delivery.md) for targets, channels and the at-most-once claim, with full implementation and test file listings.

---

### Messaging channels

#### Description

Lets a roster member answer a bot's needs-you question from any configured network channel or the terminal, with every prompt indexed, every send queued before it goes out and each channel's listener kept alive and shown as up or down.

#### Current Reality

`bots channel link` pairs a chat to an actor by a one-time code and `bots channel roster` names who may answer. `bots setup channel <channel>` takes a channel from nothing to a linked chat in one command, installs and enables its jobs and asks for one typed yes before any install, and a rerun re-checks every step from the top and resumes at the first that is not done. Every prompt has an approval index entry before it is sent and every outbound message is a queue file before it is sent. An uncertain send is `unknown` and never retried, and an operation a transport does not declare reaches no provider. `bots schedule install listen:<channel>` keeps each channel's listener alive, and `bots channel list` and `bots status` say whether it is up, both reading that state from the channel's listen lease. `bots channel list` also prints one `held <channel> <conversation> <count>` line per chat holding a prompt and one `notApprover <actor> <count>` line per actor a chat refused, and `--json` carries `held`, `listener`, `listenerSince` and a top-level `notApprover` list. It also prints one `window whatsapp <chatId> ...` line per linked WhatsApp chat, and `--json` carries a top-level `windows` list. Every channel whose `CAPABILITY_MATRIX` row declares edit (Telegram, Slack, Discord, Teams and Matrix) rewrites an answered prompt in place, a Slack run's later messages post in its thread, and a WhatsApp send to a chat silent for 24 hours ends `failed` with `whatsapp-window-closed` before any call. A message that starts a run gets one `Received, run started.` line before the run's reply, with a typing action on Telegram and a typing notice on Signal. A link made from a group can carry one warning line, a path each chat transport is wired for and no reply carries today because a group message is dropped before pairing.

#### Source Files

See [`operator-loop/messaging-channels.md`](operator-loop/messaging-channels.md) for the link, the roster, the index, the queue and every transport, with full implementation and test file listings.

---

### Stop switches

#### Description

Disables or pauses a bot through switch files under the user-level state root that no run can reach.

#### Current Reality

`bots disable` and `bots enable` set and clear the disable switch, which the runner reads before the lease. They also hold or release an installed schedule. `bots pause` and `bots resume` set and clear the pause switch, read after the lease. A damaged switch reads as set.

#### Source Files

See [`operator-loop/stop-switches.md`](operator-loop/stop-switches.md) for disable, pause and their effects, with full implementation and test file listings.

---

## 8. STATUS

### Status index

#### Description

Keeps a derived SQLite index of run records and needs-you items under the user-level state root that a rebuild can always restore.

#### Current Reality

The index is one SQLite file under the user-level state root. Run rows are written once and delivery and item changes live in their own tables. The generation stamp tells status when to suggest `bots status --rebuild`. Retention bounds rows, run folders and closed items per identity and bot, and a failed build deletes nothing. `bots status --unregister <owner/name>` hides an identity's rows and reports how many it hid, read from the same rows a status read draws, and it deletes nothing.

#### Source Files

See [`status/status-index.md`](status/status-index.md) for rows, retention and the rebuild, with full implementation and test file listings.

---

### Status and inbox report

#### Description

Joins the status index, the install records and launchctl print into one bots status report and the needs-you inbox.

#### Current Reality

`bots status` shows every installed bot with its last run, delivery and one row state such as `ok`, `never-run`, `held`, `completed`, `needs-reinstall` or `run-folder-gone`. A row ends with `branch <name>` when the last run recorded a branch and `worktree <path>` when it ran in a worktree, and it ends with `duration <n>m` after those parts when the last run measured its elapsed minutes, at most one decimal. `bots status --json` carries both as `lastRun.branch` and `lastRun.worktreePath` and the measured minutes as `lastRun.durationMinutes`. `bots status` also prints one line per configured channel as `listener <identity> <channel> <state>`, where the state is `up`, `degraded`, `credential-rejected`, `halted` or `down`, and one tab-separated `quarantined <identity> <reason> <count> <id,id,...>` line per identity and quarantine reason, while `--json` carries them as a top-level key `listeners` and a top-level key `quarantined`, and a listener job never draws a bot row. Status reads three fields from `launchctl print` and answers `unknown` otherwise. `bots inbox` lists open and expired needs-you items. Neither opens a run folder. `bots runs` is the read over every run record, newest first, one line per run with its exit reason, `duration <n>m` or `duration -` and `cost $<n>` or `cost -`, and it writes nothing. The status mode's other read, `bots activity`, groups what every bot is doing and has its own entry.

#### Source Files

See [`status/status-and-inbox-report.md`](status/status-and-inbox-report.md) for row states, launchctl reading and the inbox, with full implementation and test file listings.

---

### Bot list and timeline

#### Description

Bots list shows every bot of the checkout once in its most urgent group. Bots show prints one timeline in text or JSON and can follow a run as its steps land.

#### Current Reality

`bots list` folds the inbox and status and activity and routines reads into one row per bot of this checkout. Groups run from `needs_you` to `failed` to `working` to `scheduled` to `done` to `idle` and the first group that applies wins. `--state <group>` filters the rows and `--json` prints the same payload as one document. `bots show <bot>` joins its schedule with its messages and runs and questions into one oldest-first timeline. `--answered` adds answered items and `--follow` prints a run cleaned steps as they are written.

#### Source Files

See [`status/bot-list-and-timeline.md`](status/bot-list-and-timeline.md) for the group precedence and the timeline join and the follow forms, with implementation and test file listings.

---

## 9. HUB ROUTING

### Five-mode hub routing

#### Description

Routes a request to the create, run, schedule, status or cloud mode through the hub router and mode registry, and defers when no mode is named.

#### Current Reality

`hub-router.json` picks one of five modes, a bundle or a defer, and `mode-registry.json` maps it to its packet and command: `/bots:create`, `/bots:run`, `/bots:schedule`, `/bots:status` or `/bots:cloud`. Every signal but `~link chat`, the `link my` channel aliases, `standing grant`, `revoke the grant`, `approve the workflow`, `factory recipe`, `software factory`, `setup factory` and `channel listener` is anchored on the word bot or the bot-only term needs-you, and the cloud signals stay narrow to server job phrases. A bot request that names no mode defers.

#### Source Files

See [`hub-routing/four-mode-hub-routing.md`](hub-routing/four-mode-hub-routing.md) for the five modes, the two stages and defer, with full implementation and test file listings.

---

## 10. CONVERSATIONS

### Bot conversations

#### Description

Sends each chat message to one bot as one run, keeps the exchange in one append-only conversation file per identity and prints the stored transcript back.

#### Current Reality

`bots chat <id>` sends one message to one bot and each message is one run. The message is appended to the conversation file first and then exactly that request is drained, so the reply printed at the terminal answers this message. `--message -` reads the text from stdin, and with none of `--message`, `--transcript`, `--list`, `--search`, `--rename`, `--reset`, `--delete` or `--prune` the verb opens a loop that `/exit` or `/quit` leaves. The exit is the run's own, 0 completed, 1 failed, 2 usage, 4 refused, 5 parked and 6 waiting for a free bot, and a send inside a bot run is refused `child-write-refused`. One conversation is one append-only file under the identity's `conversations` folder, one JSON message per line with nine keys, and a line that does not parse is skipped and counted rather than repaired. A message that starts with `@<bot-id>` routes to that bot for that one message, and a name with no `BOT.md` is refused `bot-unknown`. The run receives the newest 40 messages within 8,000 characters inside one labelled block, and `--transcript` prints the stored messages back.

#### Source Files

See [`conversations/bot-conversations.md`](conversations/bot-conversations.md) for the message record, the at-bot address, the prompt block and the transcript, with full implementation and test file listings.

---

### Bot identity and session titles

#### Description

Names each chat conversation by its first message with an operator rename, gives a bot an optional unique alias it is shown and addressed by, and reads an optional per-bot `AGENTS.md` before the body of every run and chat.

#### Current Reality

A conversation's title is the operator's from `bots chat <id> --rename <title>`, kept in `<id>.title.json` beside the conversation file, or else its first human message, address dropped and cut at a word to 60 characters, never one that holds a secret. `--list`, `--list --json` and `--search` show it, and a reset, a delete or a prune drops it. `alias` is an optional `BOT.md` key, unique in the checkout and equal to no id, that `@<alias>` addresses in the CLI and every chat and that replies, notices and the status payload show. An optional `bots/<id>/AGENTS.md`, at most 8,192 bytes and covered by the definition approval, comes after the memory and before the body in every run and chat. Each bot already has its own memory file beside the shared one.

#### Source Files

See [`conversations/bot-identity-and-titles.md`](conversations/bot-identity-and-titles.md) for titles, aliases and the per-bot `AGENTS.md`, with full implementation and test file listings.

---

## 11. ROUTINES

### Routine layer

#### Description

Lets one block in a BOT.md say what the bot is for, when it starts, whether it acts or only tells and when it is done, with a fifteen-minute cron floor, an until check that decides completion and a stop at the repository's fatigue threshold, ten failed runs by default.

#### Current Reality

A `routine` block carries six keys: `what`, `starts`, `does`, `until`, `until_check` and `continue`, the number of runs, from 1 to 10, queued in a row while the `until_check` still fails. `starts` holds one start, several cron starts or one cron start beside one event start, and several cron starts merge into the one job the installer writes, with the first one the trigger and the 15-minute floor read over their merged slots, while two or more cron starts beside any other start are refused `routine-starts-multiple-cron`. A cron start beside an event start is the poll start, where the event start stays the trigger and the cron start is when the ClickUp intake polls for a status move it missed with `bots intake listen clickup --team <id>` and never runs the bot by itself, and the start that renders the trigger is the one the installer, slot accounting and status read, so a routine beside a `trigger` key is refused `routine-trigger-conflict`. `does: tell` sends nothing and maps to local-only delivery, so a `delivery` key beside it is refused `routine-tell-with-targets`. After a completed run the runner runs `until_check`, and exit 0 records `until.met` true, stamps `untilMetAt` and sets the `completed` switch, while a later run of a completed bot is refused `routine-completed` and the state file also records the last run's id, instant and outcome. A cron start may not fire more often than every 900 seconds, and the repository's `fatigueThreshold` failed runs in a row, ten by default, write one needs-you item asking `This bot failed <n> runs in a row, most often <reason>. Enable it again?`, set the `disabled` switch and refuse later runs `routine-fatigued`. `bots routines` lists every bot with a routine block, one tab-separated row each from the bot id and `what` to `streak <n>`, and `--json` prints the same rows as one document with `nextFireAt`, `lastRun`, `lastFire` and `missed` beside the row fields.

#### Source Files

See [`routines/routine-layer.md`](routines/routine-layer.md) for the six keys, the floor, the until outcome and the fatigue stop, with full implementation and test file listings.

---

## 12. ACTIVITY

### Activity report

#### Description

Shows what every bot is doing, grouped into needs you, working, scheduled, done, stopped, failed and recurring, with the actor and the run on every row.

#### Current Reality

`bots activity` prints its rows under seven group ids in one fixed order: `needs_you`, `working`, `scheduled`, `done`, `stopped`, `failed` and `recurring`. Each group is fed by one source, and a group with no rows is left out, so an empty read prints `bots: no activity`. Every row carries the same ten fields: `botId`, `identity`, `state`, `at`, `actor`, `runId`, `schedule`, `reason`, `detail` and `progress`. `actor` names the person a run belongs to, resolved from an explicit `--as`, then the operator pinned into a scheduled job's environment, then the OS user. The read refreshes the status index on the way, and the only deletion it can cause is the first read on a state root with no index, which builds the index and applies retention the way `bots status --rebuild` does; `bots activity --json` prints the same read as one document.

#### Source Files

See [`activity/activity-report.md`](activity/activity-report.md) for the seven groups, the row fields and the actor, with full implementation and test file listings.

---

## 13. TERMINAL SCREEN

### Terminal screen

#### Description

Draws the bots runtime as one terminal screen with a full-page conversation and the bots, health and settings lists in the place of the input, reads the CLI's JSON verbs and answers a needs-you item without leaving the screen.

#### Current Reality

`bots ui` resolves the screen binary at `.skilled/skills/system-skilled-bots/app/target/release/bots-ui` and refuses `ui-unavailable`, `ui-not-built` or `ui-contract-mismatch` before it touches the terminal. At a terminal and outside a bot run, a missing binary is first offered a `cargo build --release --locked` that only a typed `yes` runs. The screen reads the board with `bots list --json`, the shown bot's timeline with `bots show --json`, the chat with `bots chat --transcript --json` and the status, activity, inbox and routines surfaces through `--json`. It keeps the settings the operator changes on screen in `skilled-bots/ui.json` under the user's config folder. The help panel, the permissions page and the page of a question in another repository keep a header line. It carries the brand `BOTS` and what needs the operator at the left, `Questions not read` when the first read of the questions failed, then one flag: `status failed`, the stale label or `listener down: <channels>` in the error colour, and from 60 columns `<n> waiting elsewhere` when other identities hold waits. The right end holds one thing: an answer that did not leave, `Ctrl+X Take back`, `Ctrl+N Next question` or the age of a reading that is a minute old. A conversation draws no header line and no key legend. The bots list stands in the place of the input with `Option+S` or `/bots` and closes with `Esc`, which clears the search else gives the draft back. It lists every bot once in attention order, typing narrows it to the bots whose name or id holds the text, and what acts on a bot stands in the command menu behind `/`. A bot takes one main row with its mark, name, status and age, and news that does not fit wraps whole on the rows under it. No row draws the open bots. Bots stay open in an order that `Ctrl+Left`, `Ctrl+Right` and `Ctrl+W` use, and nothing on the page closes them by mouse. The conversation takes the whole terminal. Its transcript opens on a blank row and the day line, with one timeline of messages, replies, run events and open questions. A blank row and a day line mark each day. An operator turn opens on `❯` on the `#221f1e` band. A plain reply opens on `●`, a needs-you reply on `?`, and a failed reply on `×`. A turn's head row draws empty while only one speaker talks, and names the speaker quiet when a second bot talks. The input grows to 30 percent of the terminal rows, at least five, and stands between two accent rules, with two quiet footer lines under it. From 24 rows on, one blank row stands above the input's upper rule, and one blank row stands above the working line. A run at work draws no transcript row. Its working line at the foot is the only row that says a run works. While a send is out, its sent line carries `sending…` at its right end, or on a row of its own where the text leaves no room. At rest a transcript taller than the window shows its end, with the hidden lines counted in the day divider or the earlier marker above the cut. While a card holds the keys over the talk, a reply taller than the transcript shows from its start with `↓ <n> more lines · /transcript read all` on its last row. `Ctrl+O` opens every folded tool output on the page or folds them all again. A letter typed on the page starts a message. A waiting question of the shown bot opens by itself on a resting page as a screen in the place of the input, with the conversation above it. A card opened with `Ctrl+N`, a click or `Enter` takes keys at once. A card that opened by itself is a guest: it takes no number in its first second without a key, its arrows choose nothing and a letter or a paste goes to the message box, so a sentence and `Enter` never send an answer. The question screen draws one rule above and one below and no box, with who asks as `<bot> asks`, the deadline, the question, the evidence and numbered answers with a description under each. Arrows move the highlight and `Enter` chooses the highlighted row. A number or a click chooses an answer at once. A chosen answer stands marked `❯` with `Enter to send   Esc to change` under it, and a standing permission adds `←/→ to change the end`. Typed own words confirm on the send line on the first `Enter` and send on the second. A No without words sends on the first `Enter`. A No with words reads `No, “<words>”` when confirmed. No single click sends, and a permission never takes typed words as a yes. Only when the screen cannot hold what an answer needs, in a small window or under a very long question, the question takes the whole window. Nothing is sent before the whole question was drawn, and the answer is recorded through `bots answer`. A closed question keeps its rows above the input: `? <bot> asks` with its deadline, the question, and `Ctrl+] brings it back · typing does not answer the question`, and the empty input draws a bare `❯`. Typing never answers the question itself. `Ctrl+P` or `/` opens the command menu. From the list or on the page, it rides in a list under the input, with at most five rows around the picked one. The picked row starts with `→` and draws in the picked weight, and a quiet row beneath reads `(1/<n>)` while more commands match than the list shows. Its filter ranks word-start matches first, then matches inside a word, then the first letters of a name's words. A filter that matches only inside a word or by first letters arms no row until an arrow picks one. On a screen with no composer, or while the bots list is open, the menu docks in its panel with the `Commands` title and its `1 of <n>` count. Entries cover the six verbs, `print`, the health and settings entries, `ask`, `permissions`, `no questions`, `take back`, `run detail`, `expired`, the named conversations, one `answer` per waiting item and the keys of the current context. A verb waits for a second `Enter` on its confirm line. The screen draws in a terminal of at least 24 columns and 8 rows, and below either bound it draws one line naming the exit key and nothing else.

#### Source Files

See [`terminal-screen/terminal-screen.md`](terminal-screen/terminal-screen.md) for the verb, the conversation page and the bots list, the answer path and the size floor, with full implementation and test file listings.

---

## 14. WORKING PLACE

### Working place line

#### Description

Tells every run which checkout or worktree it works in, which branch that directory is on and where its run folder is, and records the branch and the tree on the run record.

#### Current Reality

`workingPlaceLine` builds one line from the directory the child starts in, the branch that directory is on and the run folder. A directory on a branch reads `Your working place is <path> on branch <branch>. This run's folder is <folder>.`, and a directory with no branch drops the clause. The line is one block of the prompt, after the spec-folder line and before the checkout line. The runner resolves the directory and the branch once and hands the same pair to the record and to the prompt, so a detached HEAD, an empty answer and a git that cannot answer all read as no branch. The record carries `evidence.branch` and `evidence.worktreePath`, and `bots status` appends `branch <name>` and `worktree <path>` to a row whose last run recorded them.

#### Source Files

See [`working-place/working-place-line.md`](working-place/working-place-line.md) for the line, the branch resolution and the record fields, with full implementation and test file listings.

---

## 15. MEMORY

### Bot memory

#### Description

Lets an operator record a fact once and have every bot read it, from a shared file and a per-bot file, with a bounded entry line and a proposal review that keeps the write with the operator.

#### Current Reality

`bots remember <fact>` appends one line to the shared memory file, and `--bot <id>` appends to that bot's own file instead. The line carries five fields: type, date, actor, source and text. A file holds at most 60 entries and 3,600 bytes, and one text holds at most 400 characters, and an append past either bound is refused `memory-full`. A fact holding a stored secret literal is refused `memory-secret`, and a bot run's own child may read memory and may not write it. A run whose definition sets `memory: true` receives the shared block and then its own file's block, each inside one labelled element. A completed run may print one `[REMEMBER] <type> <fact>` line, which writes a `memory-proposal` item rather than an entry, so the write stays with the operator. An entry written from a confirmed memory proposal ends with a sixth field ` | run:<runId>`, the run that proposed it, while `bots remember` writes five fields, a five-field line still reads and `bots remember --list --json` carries `runId` when the line has the field.

#### Source Files

See [`memory/bot-memory.md`](memory/bot-memory.md) for the entry line, the two bounds, the prompt block and the proposal review, with full implementation and test file listings.

---

## 16. APPS

### Per-bot apps

#### Description

Lets a bot name the connector servers it may reach, hands each run a filtered UTCP config holding only those and refuses a name the repository config does not hold.

#### Current Reality

`apps` is a frontmatter key holding a list of server names, and a value that is not a list of non-empty strings is refused `apps-invalid`. Every run resolves the declared names against the checkout's `.utcp_config.json`, and a name the config does not hold is refused `apps-unknown-server`. Every run writes `<runFolder>/utcp.json` before any tree exists, keeping every top-level key of the source and filtering one list, and the child receives `UTCP_CONFIG_FILE` naming that file. A declaration on any isolation but a worktree is refused `apps-unenforceable`, because a filtered config narrows only a child that starts in its own tree. The run record carries the honored names in `posture.apps`, and the definition checker runs the same resolver.

#### Source Files

See [`apps/per-bot-apps.md`](apps/per-bot-apps.md) for the declaration, the filtered config and the two refusals, with full implementation and test file listings.

---

## 17. VAULT

### Secret vault

#### Description

Stores a named secret in the OS keychain or a 0600 file, hands it to one bot as an environment key and redacts it from everything a run prints.

#### Current Reality

`bots secret set <name>` reads the value from a prompt with echo off or from one piped line and never from an argument, and `--store` picks the keychain or a 0600 file. `bots secret list` prints each name with its store and its two timestamps and never a value, and `bots secret forget <name>` drops the name from the index and then from both stores. `secrets` in a `BOT.md` names one entry, which the runner resolves after the precheck and passes to the child as `SKILLED_BOT_SECRET_<NAME>`. After the run every stored value is searched for in the child's two streams, in every file of the run and receipt folders and in the decoded answer, and each stretch becomes `[redacted: <name>]`. A run that matched records `secret-in-output` and its delivery is withheld.

#### Source Files

See [`vault/secret-vault.md`](vault/secret-vault.md) for the two stores, the environment key and the post-run redaction, with full implementation and test file listings.

---

## 18. SKILLS

### Bot skills

#### Description

Lets a bot carry named skill bodies into its prompt whole, inside one labelled block each, with two byte caps that refuse by name and a digest pin that refuses a body that changed.

#### Current Reality

`skills` is a frontmatter key holding a list of skill names, and an absent key reads as an empty list. Each named body is read from `.skilled/skills/<name>/SKILL.md`, or from the bots-owned `bot-skills` folder of the Skilled tree when no Skilled skill holds the name, and reaches the prompt whole inside one `<skill_content name="<name>">` block, in the order the definition lists the names. One body is capped at 16,384 bytes and one list at 20,480 bytes, and neither cap truncates. A body's digest is the lower-case SHA-256 hex of its bytes, and a body that differs from its pin refuses `skill-changed`. `bots skill propose <run-id>` turns one finished run into a draft `SKILL.md` and raises one needs-you item to answer with confirm or reject, and a confirm installs the reviewed draft in that `bot-skills` folder, which appears on the first confirm, once its placeholder description is rewritten.

#### Source Files

See [`skills/bot-skills.md`](skills/bot-skills.md) for the name grammar, the two byte caps, the digest pin and the draft proposal, with full implementation and test file listings.

---

## 19. SOFTWARE FACTORY

### Software factory

#### Description

Takes tickets and pull requests of one GitHub repository, runs one bot at a time in a factory clone and publishes what a second program has checked as a pull request.

#### Current Reality

`bots setup factory` writes `bots/factory.json` and the bots, stores the secrets, waits until both are on the base branch, makes the factory clone, asks for the approvals and installs the job. `factory.cjs cycle` finishes old work and starts at most one new run, and `factory.cjs run` repeats it. Tickets come from GitHub issues and ClickUp. A ticket is built only after a person approves its plan, and the fix, review and upkeep rules start the other runs. A factory bot gets no token. The publisher checks the exact tree and pushes it as a GitHub App. `factory.cjs parity <entry> --branch <name>` compares a branch with its Figma design and writes a local page. A full design check starts from a tagged ClickUp task or from `factory.cjs parity <task id>` and repairs in a separate pull request. A check of the coding rules files issues for stale rules, and a person approves a change by label.

#### Source Files

See [`factory/software-factory.md`](factory/software-factory.md) for the steps, the verbs and the limits, with implementation and test file listings.


---

## 20. CLOUD AGENT WORK

### Cloud agent work

#### Description

Runs a normal Claude Code task on the server in its own `agents` container, follows the job and fetches its commits under `refs/cloud/<job>` for review on the Mac.

#### Current Reality

`bots cloud` starts a task from standard input through a quoted heredoc or with `--file <path>`, lists and shows jobs, sends a follow-up with `tell`, opens a session with `open`, stops it with `stop`, fetches its commits with `fetch` and removes its copy with `remove`. The `agents` service in `docker/compose.yaml` uses the same image as `bots`, keeps its own home and work folder, joins its own bridge network, opens no port and has a 12 GiB memory limit. Its source lives in `backend/lib/cloud.ts` on the Mac and `backend/scripts/cloud-server.cjs` in the container. An agent sees one commit and no older history. It gets the project `.mcp.json` servers only when its copy setup passed and that file is present. It has no GitHub login. `fetch` writes only `refs/cloud/<job>` and changes no branch and no file of the Mac checkout. Landing and pushing happen on the Mac after the commits are read. The Claude app switch is off after setup, opens no port, works on the reserved job `app` and needs a full Claude login.

#### Source Files

See [`cloud/cloud-agent-work.md`](cloud/cloud-agent-work.md) for the container, the verbs, the transfer and the tests, with full implementation and test file listings.

---

### Connection setup

#### Description

Stores the server connection in one owner-only settings file and reports each part of the connection in order with the next step for a missing part.

#### Current Reality

`bots cloud setup --server <user@host>` stores the target in `~/.local/share/bots-cloud/server.json` at mode 0600. `bots cloud setup --check` changes nothing and reports settings and connection and vault and container and both logins in order. A missing Claude login blocks with exit 1. A missing OpenCode Go login warns only.

#### Source Files

See [`cloud/connection-setup.md`](cloud/connection-setup.md) for the settings file and each check part and exit, with full implementation and test file listings.

---

### Fetch and remove

#### Description

Fetches a job's commits under refs/cloud/<job> after a bundle check and removes a job copy only after naming work this Mac does not have.

#### Current Reality

`bots cloud fetch <job>` checks the bundle and writes only `refs/cloud/<job>`. It names each changed path that can act on this Mac. `bots cloud remove <job>` names work this Mac does not have on stderr first. When such work exists, `--yes` is absent and there is no terminal it exits 2 and deletes nothing. The server recomputes a sha256 fingerprint at deletion time and refuses when the job changed.

#### Source Files

See [`cloud/fetch-and-remove.md`](cloud/fetch-and-remove.md) for the bundle check and risky paths and loss naming and fingerprint, with full implementation and test file listings.

---

### Claude app switch

#### Description

Switches the Claude app server on the reserved job app with app on and app off and reports the switch with app status.

#### Current Reality

`bots cloud app status` prints `app on.` or `app off.` plus the process state. `bots cloud app on` needs a full Claude login and writes `/srv/agents/app-on`. The start script then runs the remote control process in the reserved copy `app` and restarts it after it ends, by default 30 seconds later. `bots cloud app off` clears the file and the copy stays.

#### Source Files

See [`cloud/claude-app-switch.md`](cloud/claude-app-switch.md) for the switch file and reserved job and login limits, with full implementation and test file listings.
