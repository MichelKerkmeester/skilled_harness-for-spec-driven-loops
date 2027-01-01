---
title: "system-skilled-bots: FOUNDATIONS"
description: "Feature catalog for the FOUNDATIONS category of the system-skilled-bots skill."
version: 1.0.10.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "repository config and identity"
  - "bots config.json"
  - "bot repository identity"
  - "identity-unknown refusal"
  - "identity-mismatch refusal"
  - "state layout"
  - "bots state root"
  - "user-level state root"
  - "bot run folder"
  - "first-run setup"
  - "bots setup"
  - "setup check"
  - "setup remove"
  - "capability report"
  - "which features have passing tests"
  - "feature test coverage report"
  - "bots short help"
  - "bots help all"
  - "bots verb aliases"
  - "bots setup channel"
  - "bare bots command"
---

# system-skilled-bots: FOUNDATIONS

These check the interactive first-run setup contract when the operator declines a step, the CLI's short help, the old verb names that keep working and the capability report that joins the feature catalogs to a test run.

## Repository config and identity

**Repository config and identity (bots/config.json)**

Reads the per-repository bots/config.json policy and resolves the repository identity that keys every label, queue and state folder.

Every other module takes its policy and its identity from these two readers, so the checker, the runner, the queue, the installer and the status index never parse the file themselves or disagree on a default. A repository with no remote and no declared identity is refused, never given a fallback key, because two such repositories would otherwise share one state folder.

### How It Works

#### Config Reading

A consumer repository keeps its bot policy in `bots/config.json`. A missing file is a valid state and yields the defaults. An unreadable or malformed file is a refusal with a named reason, never a silent fall back to defaults, because a typo in a policy file must not quietly widen what an unattended run may do. The file can restrict which executor kinds a bot may use, move the user-level state root, set a default isolation, declare an `owner/name` identity, opt in to git-hook triggers, set the needs-you expiry, set the fatigue threshold and bound retention. It can also replace the list of paths a bot worktree links from the main checkout, and set `drainLanes`, how many bots one drain pass runs side by side, a whole number from 1 to 8 that is refused `drainLanes-invalid` otherwise. It can name the Skilled tree in `skilledTree`, a non-empty string the CLI reads after the `--skilled-tree` flag and before its default, resolved against the checkout, so a linked worktree need not pass the flag on every call.

#### Defaults

Git-hook triggers stay off unless the file opts in. A needs-you item expires after seven days by default. A routine bot stops after ten failed runs in a row unless the file sets `fatigueThreshold`, a positive integer whose other values are refused `fatigueThreshold-invalid`. Retention bounds the status index rows per identity, the run folders kept per bot, the skipped slots listed per summary, the closed needs-you items kept per identity, the finished request files kept per identity in the queue's done folder and the days a seen marker of a source that signs a timestamp is kept, each with a fixed default. `retention.seenMarkerDays` is a positive whole number and null by default, which keeps every marker, and any other value is refused `retention.seenMarkerDays-invalid`.

#### Identity Resolution

An installed job pins the identity it was installed under in `SKILLED_BOTS_IDENTITY`, and that value wins over the config, because a run with write access could edit `bots/config.json` to move every lookup under another identity's empty folders. A pinned value that is not `owner/name` is refused as `identity-unknown` rather than skipped. Outside a job, the declared `identity` field in the config wins. Without it the resolver asks the shared repository-identity module, which reads the environment and then the origin remote. When neither answers, resolution returns the refusal `identity-unknown`. Install and enqueue both call one guard that reads the config itself and refuses while the identity is unknown, so no caller can skip the declared identity. A shell that carries `SKILLED_BOTS_IDENTITY` without the job's pinned state root is checked against the repository: when the pin names another identity than the config or the origin remote, the CLI and install refuse with exit 4, `bots: identity-mismatch: SKILLED_BOTS_IDENTITY is <env> but this repository is <repo>; unset SKILLED_BOTS_IDENTITY, or set "identity" in bots/config.json`, before any state is read or pinned. A matching pin is accepted.

#### Identity Key

Every state folder name comes from the identity through one key function, so two checkouts of the same origin resolve to the same queue, leases and records.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/repo-config.ts` | Shared | The one reader of `bots/config.json`: field parsing, defaults and named refusals |
| `.skilled/skills/system-skilled-bots/backend/lib/identity.ts` | Shared | Resolves identity from a job's pinned value, then the config and then the shared resolver, refusing an unknown identity and a shell pin that names another repository |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/repo-config.vitest.ts` | Vitest | Missing, malformed and valid config files with their defaults |
| `.skilled/skills/system-skilled-bots/backend/tests/identity.vitest.ts` | Vitest | Shared resolver shape, the identity guard and two checkouts of one origin |
| `.skilled/skills/system-skilled-bots/backend/tests/identity-refusal.vitest.ts` | Vitest | Enqueue refuses while the repository identity is unknown; enqueue, run and install refuse a mismatched shell pin |

### Related

- [State layout](#state-layout) - where the identity keys the user-level state folders
- [BOT.md definition contract](../../skilled-bot-creation/references/feature-catalog/features.md#botmd-definition-contract) - the per-bot file the config sets defaults for

## State layout

Keeps everything a run must not write under a user-level state root outside every checkout, and run evidence in the Skilled tree's gitignored state folder.

A bot run may write its checkout, so a stop switch or a needs-you item kept in that checkout would be one the run could clear. The layout puts every control file where no run can reach it, and every caller takes its paths from one module so no path is joined by hand.

### How It Works

The user-level state root is `${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots`, or the absolute `stateRoot` the repository config names. An installed job pins the root it was installed under in `SKILLED_BOTS_STATE_ROOT`, and that absolute path outranks the config, so a run that edits `bots/config.json` cannot point the next fire's switches, holds and leases somewhere empty. Under the root each repository identity gets its own folders for requests, leases, switches, needs-you items, run records, install records, definition approvals under `approvals/`, dispatch receipts, per-schedule fire records under `slots/`, delivery entries under `deliveries/`, routine state under `routines/`, memory under `memory/`, the vault under `secrets/`, skill proposals under `proposals/`, conversations under `conversations/`, agent logs under `agent-logs/`, channel config under `channels/`, standing grants under `grants/`, spend windows under `spend-windows/`, cron cursors under `cursors/`, watch states under `watches/`, ticket state under `tickets/` and the drain backoff. Requests, leases, switches, needs-you items, run records, install records, dispatch receipts, the vault and conversations are made with the identity, and the rest appear on their first write. The status index, the registered-roots file, the result ledger's authority root and the shared memory file at `memory/shared.md` sit at the top of the state root and span every identity. Folders are created owner-only, the same rule the environment-secret guard applies to its own state. Dispatch receipts live here too, one folder per run, because a receipt records the command line and for some executor kinds that line is the whole prompt.

The routine state file at `<identity>/routines/<bot>.json` records `untilMetAt`, the fatigue stop and its notice, when the operator last enabled the bot and the last run's `lastRunId`, `lastRunAt` and `lastRunOutcome`, written after every run. A refusal with no failure class never becomes the last run.

The watch state file at `<identity>/watches/<rule id>.json` records the rule id, its state, the instants of the last change and the last reading with its observation time. It is written whole through the same atomic writer as every other state file, at mode 0600. A missing or damaged file reads as armed and is rewritten on the next good check.

The ticket state file at `<identity>/tickets/<bot id>.json` records the notes folder, the ClickUp list id, the notes seen and pending with their digests, every proposal with its status and the normal forms of the refused titles. It is written whole on every change at mode 0600, and only by the tickets verb and the run that collects for that bot. Every write holds the lock file `<identity>/tickets/<bot id>.lock` beside it, so two writers never interleave. A damaged file is refused and never overwritten. A bot without the tickets commands has no file and no read.

Only run evidence a child may read without harm (ledgers, logs and transcripts) lives in the Skilled tree, under the gitignored `.state` folder beside the skill. It sits next to the code that produced it and never reaches `git status`. The request queue uses sibling folders under one directory (inbox, tmp, claimed, done, quarantine and seen), so every state change is a rename on one filesystem.

A path segment taken from a bot id or an item id is checked before use, and an unsafe segment is refused instead of joined. A generation stamp per identity is advanced whenever state changes that the status index must notice.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Shared | Resolves both roots, the pinned one first, and names every state path, the request folders, the approval files and the generation stamp |
| `.skilled/skills/system-skilled-bots/backend/lib/watch.ts` | Shared | Writes one watch state file through the shared atomic writer |
| `.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` | Shared | Writes one ticket state file per bot and judges the proposals against the pending notes |
| `.skilled/skills/system-skilled-bots/backend/lib/repo-config.ts` | Shared | Supplies the optional `stateRoot` override |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/state-root.vitest.ts` | Vitest | The user-level root resolution, the per-identity layout and run folders |
| `.skilled/skills/system-skilled-bots/backend/tests/watch.vitest.ts` | Vitest | The watch state file, its owner-only mode and the armed read of a damaged file |
| `.skilled/skills/system-skilled-bots/backend/tests/ticket-proposals.vitest.ts` | Vitest | The ticket state file, the scan, the collect refusals and the ClickUp confirm through a fake fetch |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-tickets.vitest.ts` | Vitest | The child write refusal as its own process and one whole run of a tickets bot |

### Related

- [Repository config and identity](#repository-config-and-identity) - the identity and override this layout is keyed by
- [Stop switches](../../skilled-bot-scheduling/references/feature-catalog/feature-catalog.md#stop-switches) - switch files that rely on this layout to stay out of a run's reach

## First-run setup

Takes a repository from nothing to a first bot with one command, bots setup, with a check form that changes nothing and an undo.

Takes a repository from nothing to a first bot with one command, `bots setup`, with a check form that changes nothing and an undo.

An operator who wants bots working in a repository needs one command that installs what is missing, writes the config and a first bot, and starts the drain job, and needs to see every change before it lands. The command walks one step table and re-checks every step live, so a rerun resumes where the last one stopped.

### How It Works

`bots setup` runs in two stages. The first needs no installed package: it checks the Node range, `npm` on `PATH` and `tsx` in both runtime folders, and after a typed yes runs `npm ci` in each.

The second walks the steps in order: the state root, `bots/config.json`, the worktree base, a first bot from a recipe (`nightly-report` by default), the commit trigger offer when a bot starts on a git hook, the definition checker, the drain job, `cargo` and the terminal screen build, the Nerd Font the screen's window opens in on macOS, then one question per chat channel. On Linux the host checks follow the channels, and the run closes with a login proof that sends one test prompt to each executor a bot uses. Every change to the repository or the host shows the exact commands first and waits for a typed yes, and the state root is created owner-only with no question. The screen is optional: a declined build, a declined `brew install rust` or a host with neither cargo nor brew records the step skipped with the command that builds it later, and the run goes on to the channels. A drain job the operator installed, enabled or not, is left as found, and one that a stopped setup installed and never enabled is enabled by the rerun. A run killed in the moment between installing the drain job and recording it leaves a job the rerun reads as found, so its check row reads `installed, not enabled`, `--remove` leaves the job file and `bots enable drain` finishes it. Setup never runs a bot and never enables a bot's schedule, and it ends by naming the next commands.

`bots setup --check` reads local state only and prints one line per step, or with `--json` one document whose `next` names `bots setup` until every step settles, and it exits 0 only then. `bots setup --remove` reverses only what setup did, in reverse order, deletes a file only while it still reads as setup wrote it and never touches the state root.

A stopped run exits 1 when a step failed and 5 when a step waits for the operator. When an operator declines a step in a live `bots setup` walk, the final result line is `bots: setup-waiting: <step>: setup-waiting` and the command exits 5; it does not print `bots: nothing changed`. Without a tty the run prints every pending command and exits 4 with `bots: setup-needs-tty: nothing changed`, and inside a bot run every form is refused `child-write-refused`. `/doctor:install` names it as its sixth step and `/doctor:bots` runs its check form.

The record of what setup did lives in `setup.json` under the state root, in the `first-run` scope beside each channel's own scope. It holds who did each step, the undo for a job or a brew install and the digest of each repository file setup wrote, and never a secret value. A record that does not have that shape is refused `setup-record-malformed` and never read as empty.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | CLI | The `setup` verb, its child bar and the `bots ui` build offer |
| `.skilled/skills/system-skilled-bots/backend/scripts/setup-bootstrap.cjs` | Script | Stage one: the Node, npm and runtime dependency checks and the `npm ci` install, with no installed package |
| `.skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts` | Setup | The step table, the check, the plan and the removal |
| `.skilled/skills/system-skilled-bots/backend/lib/setup-steps.ts` | Setup | The step engine and the `setup.json` record shared with the channel setup |
| `.skilled/skills/system-skilled-bots/backend/lib/host-tools.ts` | Setup | The `cargo` row and its brew plan |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/setup-bootstrap.vitest.ts` | Vitest | Stage one and its consent |
| `.skilled/skills/system-skilled-bots/backend/tests/first-run-setup.vitest.ts` | Vitest | Every step, the check and the removal |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-setup.vitest.ts` | Vitest | The verb, its guards, the check document and the doctor reach |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-ui.vitest.ts` | Vitest | The `bots ui` build offer |
| `.skilled/skills/system-skilled-bots/backend/tests/setup-steps.vitest.ts` | Vitest | The engine and the record |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/foundations/first-run-setup-declined-step-waits.md` | Manual playbook | BOT-201 A declined first-run setup step returns one waiting result |

### Related

- [State layout](#state-layout) - the state root setup creates
- [Repository config and identity](#repository-config-and-identity) - the config and identity setup writes
- [Messaging channels](../../skilled-bot-execution/references/feature-catalog/features--messages-and-tickets.md#messaging-channels) - the channel setup each offer hands its yes to
- [Terminal screen](features--terminal-screen.md#terminal-screen) - the screen the build makes

## Capability report

Joins each catalog feature's listed tests to a vitest report and a cargo test log and prints one row per feature, where a feature with no passing automated test never reads as a pass.

The catalog names each feature's test files and the playbook its manual scenarios, but nothing said which feature has a passing automated test today and which rests on a manual scenario alone. The report answers that from results a run already produced, and it runs no test itself.

### How It Works

`node .skilled/skills/system-skilled-bots/scripts/capability-report.cjs [--catalog <dir>] [--vitest <report.json>] [--cargo <test.log>] [--json]` reads every feature file of the hub catalog and of the five mode catalogs, or only of the one `--catalog` names, and the rows of its "Validation And Tests" table. A `.vitest.ts` row is matched to the vitest JSON report by its path, a crate `tests/<name>.rs` row to the cargo log's `Running tests/<name>.rs` block and its `test result:` line, and a `Manual playbook` row is counted as a manual scenario. Fixtures, harnesses and references are not tests and are left out.

A feature reads `pass` only when every automated test it lists passed in the given results, `fail` when one failed and `not run` otherwise: a feature that lists no automated test, or one whose test is absent from the results, never reads as a pass. Each row prints the feature, its verdict, the automated tests that passed out of those listed and the manual scenario count, and a last line counts the verdicts. `--json` prints the same rows with each test's status. The report exits 1 when a feature failed, 0 otherwise, and 2 when a catalog is missing or a results file does not read. The vitest report comes from `npx vitest run --reporter=json --outputFile=<file>` in the runtime, and the cargo log from `cargo test` piped to a file.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/scripts/capability-report.cjs` | Script | Reads the catalog tables and the two result formats and prints the rows |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/capability-report.vitest.ts` | Vitest | Every verdict from a five-feature catalog, no results read as not run, the shipped catalogs read by default and the two input refusals |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/foundations/capability-report-rows.md` | Manual playbook | The report over the shipped catalogs with a real vitest report and a cargo log |

### Related

- [Terminal screen](features--terminal-screen.md#terminal-screen) - the crate whose cargo results the report reads
- [State layout](#state-layout) - the foundations group this entry sits in

## CLI short help and verb aliases

Shows the daily verbs first in the CLI's help and keeps every replaced verb name working with one stderr notice.

The bots CLI's help shows the daily verbs first, its replaced names keep working with one stderr notice, bare bots opens the screen or prints the list, and setup channel is channel setup's new name.

The full help was one flat list of every verb, so the ten an operator reaches for each day were hard to find. Four reads, `status`, `activity`, `routines` and `inbox`, described one picture that `bots list` now draws, and channel setup lived under two verbs. The short help names the daily verbs, the old names stay as working aliases, and nothing an installed job runs changes.

### How It Works

`bots --help` and `bots help` print the short help: `list`, `show`, `run`, `stop`, `chat`, `answer`, `schedule`, the switches `enable`, `disable`, `pause` and `resume` as one line, `setup` and `ui`, in under 40 lines. `bots help all` prints the full list with every verb's options and the exit codes. `bots help <verb>` and `bots <verb> --help` print only that verb's lines of the full list, and `bots help <word>` for a word that is no verb exits 2. A usage refusal, such as an unknown verb, exits 2 with the short help on stderr.

An old name runs its own read and prints the same stdout with the same exit code as before. When a person types it, one line on stderr, after the verb's own output, names the new verb, for example `bots: 'activity' is now 'bots list'; the old name keeps working`. `status`, `activity`, `routines` and `inbox` point at `bots list`, `activity --explain` and `runs show` at `bots show <bot>`, and `channel setup` at `setup channel`. No notice prints under `--json` or `--with`, so the screen's reads and every JSON consumer stay clean, and none prints when `SKILLED_BOTS_SCHEDULED_FIRE` is set. None prints inside a bot run either, where `SKILLED_BOT_RUN_ID` is set or `AI_SESSION_CHILD` is 1, because a bot's own child writes that stderr to a log. The forms installed jobs and the git hook run, `run --schedule-index`, `drain --scheduled`, `channel listen`, `intake listen` and `enqueue --git-commit`, are current names and never print one.

Bare `bots` opens the screen, as `bots ui` does, when both stdin and stdout are a terminal, and otherwise prints what `bots list` prints. `bots setup channel <channel>` takes the options of the old `bots channel setup <channel>` and does the same work, and a bot run is refused both forms. The payload contract is 2, so `bots ui` refuses a screen binary built for contract 1 and `bots ui --download` refuses a contract-1 release manifest.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | CLI | The short help, the alias table and its notice, bare `bots` and `setup channel` |
| `.skilled/skills/system-skilled-bots/backend/lib/contract.ts` | Runtime | The payload contract number every read prints and the screen must speak |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cli-verb-aliases.vitest.ts` | Vitest | The short help and help all, the one notice and its silences, the job forms, bare `bots` and `setup channel` |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-logic.vitest.ts` | Vitest | `bots help <verb>` and `bots <verb> --help` print that verb's lines |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-ui.vitest.ts` | Vitest | A screen binary of another contract is refused |
| `.skilled/skills/system-skilled-bots/backend/tests/ui-release.vitest.ts` | Vitest | A release manifest of another contract is refused |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/foundations/short-help-and-help-all.md` | Manual playbook | The short help and help all from a terminal |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/foundations/old-verb-names-notice.md` | Manual playbook | An old read name and its notice, and its silence under `--json` |

### Related

- [First-run setup](#first-run-setup) - the setup verb that `setup channel` joins
- [Five-mode hub routing](feature-catalog.md#five-mode-hub-routing) - the commands that name the new verbs
