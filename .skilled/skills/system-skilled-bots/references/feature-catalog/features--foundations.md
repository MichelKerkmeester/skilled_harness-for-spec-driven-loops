---
title: "system-skilled-bots: Foundations"
description: "Feature catalog for the foundations category of the system-skilled-bots skill."
version: 1.0.12.0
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

# system-skilled-bots: Foundations

[All features](feature-catalog.md) · [Repository config and identity](#repository-config-and-identity) · [State layout](#state-layout) · [First-run setup](#first-run-setup) · [Capability report](#capability-report) · [CLI short help and verb aliases](#cli-short-help-and-verb-aliases) · [Five-mode hub routing](#five-mode-hub-routing)

---

## Repository config and identity

Tells the bots runtime which repository it is serving and which policy file governs it. Every label, queue and state folder keys on the identity this resolves.

### How it works

- Every other module takes its policy and identity from these two readers, so the checker, the runner, the queue, the installer and the status index never parse the file themselves or disagree on a default.
- A repository with no remote and no declared identity is refused, never given a fallback key, because two such repositories would otherwise share one state folder.

#### Config reading

- A consumer repository keeps its bot policy in `bots/config.json`. A missing file is a valid state and yields the defaults.
- An unreadable or malformed file is a refusal with a named reason, never a silent fall back to defaults, because a typo in a policy file must not quietly widen what an unattended run may do.
- The file can restrict which executor kinds a bot may use, move the user-level state root, set a default isolation, declare an `owner/name` identity, opt in to git-hook triggers, set the needs-you expiry, set the fatigue threshold and bound retention.
- It can also replace the list of paths a bot worktree links from the main checkout.
- It can set `drainLanes`, how many bots one drain pass runs side by side, a whole number from 1 to 8 that is refused `drainLanes-invalid` otherwise.
- It can name the Skilled tree in `skilledTree`, a non-empty string the CLI reads after the `--skilled-tree` flag and before its default, resolved against the checkout, so a linked worktree need not pass the flag on every call.

#### Defaults

- Git-hook triggers stay off unless the file opts in.
- A needs-you item expires after seven days by default.
- A routine bot stops after ten failed runs in a row unless the file sets `fatigueThreshold`, a positive integer whose other values are refused `fatigueThreshold-invalid`.
- Retention bounds the status index rows per identity, the run folders kept per bot, the skipped slots listed per summary, the closed needs-you items kept per identity, the finished request files kept per identity in the queue's done folder and the days a seen marker of a source that signs a timestamp is kept, each with a fixed default.
- `retention.seenMarkerDays` is a positive whole number and null by default, which keeps every marker, and any other value is refused `retention.seenMarkerDays-invalid`.

#### Identity resolution

- An installed job pins the identity it was installed under in `SKILLED_BOTS_IDENTITY`, and that value wins over the config, because a run with write access could edit `bots/config.json` to move every lookup under another identity's empty folders.
- A pinned value that is not `owner/name` is refused as `identity-unknown` rather than skipped.
- Outside a job, the declared `identity` field in the config wins. Without it the resolver asks the shared repository-identity module, which reads the environment and then the origin remote. When neither answers, resolution returns the refusal `identity-unknown`.
- Install and enqueue both call one guard that reads the config itself and refuses while the identity is unknown, so no caller can skip the declared identity.
- A shell that carries `SKILLED_BOTS_IDENTITY` without the job's pinned state root is checked against the repository. When the pin names another identity than the config or the origin remote, the CLI and install refuse with exit 4, before any state is read or pinned.
- The refusal message is `bots: identity-mismatch: SKILLED_BOTS_IDENTITY is <env> but this repository is <repo>; unset SKILLED_BOTS_IDENTITY, or set "identity" in bots/config.json`. A matching pin is accepted.

#### Identity key

- Every state folder name comes from the identity through one key function, so two checkouts of the same origin resolve to the same queue, leases and records.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/repo-config.ts` | Code | The one reader of `bots/config.json`: field parsing, defaults and named refusals |
| `.skilled/skills/system-skilled-bots/backend/lib/identity.ts` | Code | Resolves identity from a job's pinned value, then the config and then the shared resolver, refusing an unknown identity and a shell pin that names another repository |
| `.skilled/skills/system-skilled-bots/backend/tests/repo-config.vitest.ts` | Test | Missing, malformed and valid config files with their defaults |
| `.skilled/skills/system-skilled-bots/backend/tests/identity.vitest.ts` | Test | Shared resolver shape, the identity guard and two checkouts of one origin |
| `.skilled/skills/system-skilled-bots/backend/tests/identity-refusal.vitest.ts` | Test | Enqueue refuses while the repository identity is unknown. Enqueue, run and install refuse a mismatched shell pin |

### Related

- [State layout](#state-layout) - where the identity keys the user-level state folders
- [BOT.md definition contract](../../skilled-bot-creation/references/feature-catalog/features.md#botmd-definition-contract) - the per-bot file the config sets defaults for

---

## State layout

A bot run can write its own checkout, so a stop switch or a needs-you item kept there would be one the run could clear. This feature puts every control file where no run can reach it and fixes where each kind of state lives.

### How it works

#### The state root

- The user-level state root is `${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots`, or the absolute `stateRoot` the repository config names.
- An installed job pins the root it was installed under in `SKILLED_BOTS_STATE_ROOT`, and that absolute path outranks the config, so a run that edits `bots/config.json` cannot point the next fire's switches, holds and leases somewhere empty.
- Every caller takes its paths from one module, so no path is joined by hand.

#### Per-identity folders

- Under the root each repository identity gets its own folders for requests, leases, switches, needs-you items, run records, install records, definition approvals under `approvals/` and dispatch receipts.
- Further folders hold per-schedule fire records under `slots/`, delivery entries under `deliveries/`, routine state under `routines/`, memory under `memory/`, the vault under `secrets/` and skill proposals under `proposals/`.
- More folders hold conversations under `conversations/`, agent logs under `agent-logs/`, channel config under `channels/`, standing grants under `grants/`, spend windows under `spend-windows/`, cron cursors under `cursors/`, watch states under `watches/`, ticket state under `tickets/` and the drain backoff.
- Requests, leases, switches, needs-you items, run records, install records, dispatch receipts, the vault and conversations are made with the identity, and the rest appear on their first write.
- The status index, the registered-roots file, the result ledger's authority root and the shared memory file at `memory/shared.md` sit at the top of the state root and span every identity.
- Folders are created owner-only, the same rule the environment-secret guard applies to its own state.
- Dispatch receipts take one folder per run, because a receipt records the command line and for some executor kinds that line is the whole prompt.

#### State files

- The routine state file at `<identity>/routines/<bot>.json` records `untilMetAt`, the fatigue stop and its notice, when the operator last enabled the bot and the last run's `lastRunId`, `lastRunAt` and `lastRunOutcome`, written after every run.
- A refusal with no failure class never becomes the last run.
- The watch state file at `<identity>/watches/<rule id>.json` records the rule id, its state, the instants of the last change and the last reading with its observation time.
- The watch file is written whole through the same atomic writer as every other state file, at mode 0600.
- A missing or damaged watch file reads as armed and is rewritten on the next good check.
- The ticket state file at `<identity>/tickets/<bot id>.json` records the notes folder, the ClickUp list id, the notes seen and pending with their digests, every proposal with its status and the normal forms of the refused titles.
- The ticket file is written whole on every change at mode 0600 and only by the tickets verb and the run that collects for that bot.
- Every write holds the lock file `<identity>/tickets/<bot id>.lock` beside it, so two writers never interleave.
- A damaged ticket file is refused and never overwritten. A bot without the tickets commands has no file and no read.

#### Run evidence

- Only run evidence a child may read without harm (ledgers, logs and transcripts) lives in the Skilled tree, under the gitignored `.state` folder beside the skill.
- It sits next to the code that produced it and never reaches `git status`.
- The request queue uses sibling folders under one directory (inbox, tmp, claimed, done, quarantine and seen), so every state change is a rename on one filesystem.

#### Path safety

- A path segment taken from a bot id or an item id is checked before use, and an unsafe segment is refused instead of joined.
- A generation stamp per identity is advanced whenever state changes that the status index must notice.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Code | Resolves both roots with the pinned one first and names every state path, the request folders, the approval files and the generation stamp |
| `.skilled/skills/system-skilled-bots/backend/lib/watch.ts` | Code | Writes one watch state file through the shared atomic writer |
| `.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` | Code | Writes one ticket state file per bot and judges the proposals against the pending notes |
| `.skilled/skills/system-skilled-bots/backend/lib/repo-config.ts` | Code | Supplies the optional `stateRoot` override |
| `.skilled/skills/system-skilled-bots/backend/tests/state-root.vitest.ts` | Test | The user-level root resolution, the per-identity layout and run folders |
| `.skilled/skills/system-skilled-bots/backend/tests/watch.vitest.ts` | Test | The watch state file, its owner-only mode and the armed read of a damaged file |
| `.skilled/skills/system-skilled-bots/backend/tests/ticket-proposals.vitest.ts` | Test | The ticket state file, the scan, the collect refusals and the ClickUp confirm through a fake fetch |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-tickets.vitest.ts` | Test | The child write refusal as its own process and one whole run of a tickets bot |

### Related

- [Repository config and identity](#repository-config-and-identity) - the identity and override this layout is keyed by
- [Stop switches](../../skilled-bot-scheduling/references/feature-catalog/features--schedules.md#stop-switches) - switch files that rely on this layout to stay out of a run's reach

---

## First-run setup

One command installs what is missing, writes the config and a first bot and starts the drain job. The operator sees every change before it lands.

**Example:** `bots setup`

### How it works

#### Stage one

- `bots setup` runs in two stages. The first needs no installed package.
- It checks the Node range, `npm` on `PATH` and `tsx` in both runtime folders. After a typed yes it runs `npm ci` in each.

#### Stage two

- The second walks one step table and re-checks every step live, so a rerun resumes where the last one stopped. The steps run in this order:

1. The state root
2. `bots/config.json`
3. The worktree base
4. A first bot from a recipe, `nightly-report` by default
5. The commit trigger offer when a bot starts on a git hook
6. The definition checker
7. The drain job
8. `cargo` and the terminal screen build
9. The Nerd Font the screen's window opens in on macOS
10. One question per chat channel

- On Linux the host checks follow the channels, and the run closes with a login proof that sends one test prompt to each executor a bot uses.
- Every change to the repository or the host shows the exact commands first and waits for a typed yes. The state root is created owner-only with no question.
- The screen is optional: a declined build, a declined `brew install rust` or a host with neither cargo nor brew records the step skipped with the command that builds it later, and the run goes on to the channels.
- A drain job the operator installed, enabled or not, is left as found. One that a stopped setup installed and never enabled is enabled by the rerun.
- A run killed in the moment between installing the drain job and recording it leaves a job the rerun reads as found, so its check row reads `installed, not enabled`. `--remove` leaves the job file and `bots enable drain` finishes it.
- Setup ends by naming the next commands.

#### Check and remove

- `bots setup --check` reads local state only and prints one line per step, or with `--json` one document whose `next` names `bots setup` until every step settles, and it exits 0 only then.
- `bots setup --remove` reverses only what setup did, in reverse order, deletes a file only while it still reads as setup wrote it and never touches the state root.
- `/doctor:install` names it as its sixth step and `/doctor:bots` runs its check form.

#### The setup record

- The record of what setup did lives in `setup.json` under the state root, in the `first-run` scope beside each channel's own scope.
- It holds who did each step, the undo for a job or a brew install and the digest of each repository file setup wrote. It never holds a secret value.

### Limits

- Setup never runs a bot and never enables a bot's schedule.
- A stopped run exits 1 when a step failed and 5 when a step waits for the operator.
- When an operator declines a step in a live `bots setup` walk, the final result line is `bots: setup-waiting: <step>: setup-waiting` and the command exits 5. It does not print `bots: nothing changed`.
- Without a tty the run prints every pending command and exits 4 with `bots: setup-needs-tty: nothing changed`.
- Inside a bot run every form is refused `child-write-refused`.
- A record that does not have that shape is refused `setup-record-malformed` and never read as empty.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Code | The `setup` verb, its child bar and the `bots ui` build offer |
| `.skilled/skills/system-skilled-bots/backend/scripts/setup-bootstrap.cjs` | Code | Stage one: the Node, npm and runtime dependency checks and the `npm ci` install, with no installed package |
| `.skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts` | Code | The step table, the check, the plan and the removal |
| `.skilled/skills/system-skilled-bots/backend/lib/setup-steps.ts` | Code | The step engine and the `setup.json` record shared with the channel setup |
| `.skilled/skills/system-skilled-bots/backend/lib/host-tools.ts` | Code | The `cargo` row and its brew plan |
| `.skilled/skills/system-skilled-bots/backend/tests/setup-bootstrap.vitest.ts` | Test | Stage one and its consent |
| `.skilled/skills/system-skilled-bots/backend/tests/first-run-setup.vitest.ts` | Test | Every step, the check and the removal |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-setup.vitest.ts` | Test | The verb, its guards, the check document and the doctor reach |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-ui.vitest.ts` | Test | The `bots ui` build offer |
| `.skilled/skills/system-skilled-bots/backend/tests/setup-steps.vitest.ts` | Test | The engine and the record |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/foundations/first-run-setup-declined-step-waits.md` | Playbook | BOT-201 A declined first-run setup step returns one waiting result |

### Related

- [State layout](#state-layout) - the state root setup creates
- [Repository config and identity](#repository-config-and-identity) - the config and identity setup writes
- [Messaging channels](../../skilled-bot-execution/references/feature-catalog/features--messages-and-tickets.md#messaging-channels) - the channel setup each offer hands its yes to
- [Terminal screen](features--terminal-screen.md#terminal-screen) - the screen the build makes

---

## Capability report

The catalog lists each feature's tests, but not which features have a passing test today. This report answers that question from results a run already produced.

**Example:** `node .skilled/skills/system-skilled-bots/scripts/capability-report.cjs [--catalog <dir>] [--vitest <report.json>] [--cargo <test.log>] [--json]`

### How it works

- It reads every feature file of the hub catalog and of the five mode catalogs, or only of the one `--catalog` names.
- It takes the test rows of each feature's Source table, or of its "Validation And Tests" table in an unconverted package.
- A `.vitest.ts` row is matched to the vitest JSON report by its path.
- A crate `tests/<name>.rs` row is matched to the cargo log's `Running tests/<name>.rs` block and its `test result:` line.
- A `Manual playbook` row is counted as a manual scenario. Fixtures, harnesses and references are not tests and are left out.
- A feature reads `pass` only when every automated test it lists passed in the given results, `fail` when one failed and `not run` otherwise.
- A feature that lists no automated test, or one whose test is absent from the results, never reads as a pass.
- Each row prints the feature, its verdict, the automated tests that passed out of those listed and the manual scenario count, and a last line counts the verdicts.
- `--json` prints the same rows with each test's status.
- The vitest report comes from `npx vitest run --reporter=json --outputFile=<file>` in the runtime. The cargo log comes from `cargo test` piped to a file.

### Limits

- It runs no test itself.
- It exits 1 when a feature failed, 0 otherwise and 2 when a catalog is missing or a results file does not read.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/scripts/capability-report.cjs` | Code | Reads the catalog tables and the two result formats and prints the rows |
| `.skilled/skills/system-skilled-bots/backend/tests/capability-report.vitest.ts` | Test | Every verdict from a five-feature catalog, no results read as not run, the shipped catalogs read by default and the two input refusals |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/foundations/capability-report-rows.md` | Playbook | The report over the shipped catalogs with a real vitest report and a cargo log |

### Related

- [Terminal screen](features--terminal-screen.md#terminal-screen) - the crate whose cargo results the report reads

---

## CLI short help and verb aliases

The full help was one flat list of every verb, so the ten an operator reaches for each day were hard to find. The short help names the daily verbs first, and the old names stay as working aliases.

**Example:** `bots --help`

### How it works

#### The help forms

- `bots --help` and `bots help` print the short help: `list`, `show`, `run`, `stop`, `chat`, `answer`, `schedule`, the switches `enable`, `disable`, `pause` and `resume` as one line, `setup` and `ui`, in under 40 lines.
- `bots help all` prints the full list with every verb's options and the exit codes.
- `bots help <verb>` and `bots <verb> --help` print only that verb's lines of the full list, and `bots help <word>` for a word that is no verb exits 2.
- A usage refusal, such as an unknown verb, exits 2 with the short help on stderr.

#### Old names

- Four reads, `status`, `activity`, `routines` and `inbox`, described one picture that `bots list` now draws, and channel setup lived under two verbs.
- An old name runs its own read and prints the same stdout with the same exit code as before, so nothing an installed job runs changes.
- When a person types it, one line on stderr, after the verb's own output, names the new verb, for example `bots: 'activity' is now 'bots list'; the old name keeps working`.
- `status`, `activity`, `routines` and `inbox` point at `bots list`, `activity --explain` and `runs show` at `bots show <bot>` and `channel setup` at `setup channel`.

#### Bare bots and channel setup

- Bare `bots` opens the screen, as `bots ui` does, when both stdin and stdout are a terminal. Otherwise it prints what `bots list` prints.
- `bots setup channel <channel>` takes the options of the old `bots channel setup <channel>` and does the same work, and a bot run is refused both forms.

### Limits

- No notice prints under `--json` or `--with`, so the screen's reads and every JSON consumer stay clean, and none prints when `SKILLED_BOTS_SCHEDULED_FIRE` is set.
- None prints inside a bot run either, where `SKILLED_BOT_RUN_ID` is set or `AI_SESSION_CHILD` is 1, because a bot's own child writes that stderr to a log.
- The forms installed jobs and the git hook run, `run --schedule-index`, `drain --scheduled`, `channel listen`, `intake listen` and `enqueue --git-commit`, are current names and never print one.
- The payload contract is 2, so `bots ui` refuses a screen binary built for contract 1 and `bots ui --download` refuses a contract-1 release manifest.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Code | The short help, the alias table and its notice, bare `bots` and `setup channel` |
| `.skilled/skills/system-skilled-bots/backend/lib/contract.ts` | Code | The payload contract number every read prints and the screen must speak |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-verb-aliases.vitest.ts` | Test | The short help and help all, the one notice and its silences, the job forms, bare `bots` and `setup channel` |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-logic.vitest.ts` | Test | `bots help <verb>` and `bots <verb> --help` print that verb's lines |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-ui.vitest.ts` | Test | A screen binary of another contract is refused |
| `.skilled/skills/system-skilled-bots/backend/tests/ui-release.vitest.ts` | Test | A release manifest of another contract is refused |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/foundations/short-help-and-help-all.md` | Playbook | The short help and help all from a terminal |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/foundations/old-verb-names-notice.md` | Playbook | An old read name with its notice and its silence under `--json` |

### Related

- [First-run setup](#first-run-setup) - the setup verb that `setup channel` joins
- [Five-mode hub routing](#five-mode-hub-routing) - the commands that name the new verbs

---

## Five-mode hub routing

The hub is one skill with one advisor identity and five workflow modes. It holds no per-mode logic. Each mode keeps its contract in its own packet and calls the runtime, and the hub only picks the mode.

### How it works

#### The router

- `hub-router.json` scores a request against its vocabulary classes and selects one `workflowMode`, an ordered bundle or a defer outcome.
- `mode-registry.json` maps that mode to its packet folder, its command and its tool surface. The root router then picks the selected mode's leaves.
- Every mode routes by hub membership, so the advisor routes the hub and the hub picks the mode.

#### The modes

- Create writes or edits a definition from the template, or copies one from a recipe with `--recipe`, through `/bots:create` and grants no Bash.
- Its aliases name a bot recipe, `bot recipe`, `a bot from a recipe` and the trigger phrase `make a bot that triggers when`.
- Run, schedule, status and cloud each run verbs of `.skilled/bin/bots.cjs` through `/bots:run`, `/bots:schedule`, `/bots:status` and `/bots:cloud`, limited to that CLI by the Bash allowlist each mode declares in `mode-registry.json`.
- The cloud mode runs normal Claude Code jobs on the operator's server, follows them and fetches their commits under `refs/cloud/<job>` for review before landing through `sk-git` on the Mac.
- The command files grant plain `Bash`, so the allowlist is the declared contract the workflow steps follow, not a permission the runtime enforces.
- `bots inbox` belongs to status and `bots answer` belongs to run, and neither has a mode of its own.

#### The signals

- Almost every signal is anchored on the word bot or the bot-only term needs-you, because bare verbs like run, schedule and status also name unrelated work.
- The exceptions name a chat channel, a grant, a listener, the factory or a narrow server job phrase rather than a bot.
- In the execution aliases they are `~link chat`, the `link my` channel aliases, `standing grant`, `revoke the grant` and `approve the workflow`.
- In the scheduling aliases the one exception is `channel listener`.
- The factory signals `factory recipe`, `software factory` and `setup factory` are exceptions too.
- The cloud signals stay narrow to server job phrases such as `run this on the server`, `bots cloud` and `fetch the job from the server`.
- A request can therefore reach a mode without naming a bot.

#### Defers and other routes

- A bot request that names no mode defers and asks which mode the reader means.
- Checking definitions as a doctor task goes to `/doctor:bots`.

#### Command assets

- The `/bots` workflow assets are checked against the CLI parser exported by `parseArgs`.
- `command-assets.vitest.ts` verifies every command a route names, checks that owned CLI options appear in a step or have a current waiver and fails on deliberate drift mutations.
- It also checks that every CLI verb has a route owner or an explicit CLI-only record.
- `/bots:run` accepts `--skilled-tree <path>` and passes it only to `run` and `drain`. `/bots:schedule` accepts it and passes it only to `schedule install`. Each workflow passes the flag only when the operator supplies it.
- Each of the five `/bots` presentation files also carries a `STATUS=CANCELLED` result block, so a confirm route the operator cancels reports that, not a failure.

### Limits

- A request that names only a workflow or a loop does not route to create through this hub, because the create aliases carry no workflow or loop word.
- A request that matches no keyword, such as running tests or scheduling a meeting, routes elsewhere.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/hub-router.json` | Config | Stage-one policy, signals, vocabulary classes and tie-break order |
| `.skilled/skills/system-skilled-bots/mode-registry.json` | Config | Mode identity, packet, command, aliases and tool surface |
| `.skilled/skills/system-skilled-bots/ROUTER.md` | Document | The hub routing directive and stage-two maps |
| `.skilled/skills/system-skilled-bots/SKILL.md` | Document | The hub contract and its mode table |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/SKILL.md` | Document | The cloud mode contract and its workflow |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Playbook | The hub-routing scenario index |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/hub-only-defer.md` | Playbook | A bot request naming no mode defers |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/out-of-domain-defer.md` | Playbook | A request that matches no keyword routes elsewhere |
| `.skilled/skills/system-skilled-bots/backend/tests/command-assets.vitest.ts` | Test | Route commands parse, owned options are covered and drift mutations fail |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/cloud-request-routes-to-cloud.md` | Playbook | A server task request routes to the cloud mode |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/command-assets-match-cli.md` | Playbook | The command asset suite checks routes, option coverage and deliberate drift |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/status-last-run.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/status-bot-inbox.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/schedule-weekday-bot.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/run-named-bot.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/run-answer-question.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/author-new-bot.md` | Playbook | Scenario that names this feature |

### Related

- [BOT.md definition contract](../../skilled-bot-creation/references/feature-catalog/features.md#botmd-definition-contract) - what the create mode writes
- [Bot runner](../../skilled-bot-execution/references/feature-catalog/features--running-a-bot.md#bot-runner) - what the run mode starts
- [Cloud agent work](../../skilled-bot-cloud/references/feature-catalog/features.md#cloud-agent-work) - what the cloud mode runs on the server
