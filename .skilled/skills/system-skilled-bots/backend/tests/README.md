---
title: "system-skilled-bots backend tests"
description: "Vitest suites, shared test worlds and the post-commit hook harness for the system-skilled-bots backend."
trigger_phrases:
  - "skilled bots backend tests"
  - "bots vitest suites"
---

# system-skilled-bots / backend / tests

---

## 1. OVERVIEW

This folder is the executable test surface for the bots backend. Each .vitest.ts file covers one `lib/` module, one module of the software factory or one end-to-end behavior of a verb. Six support files at the top of the folder back the bots suites, five building the temp worlds they share and one switching the stress run on. The factory suites have their own worlds, fakes and drivers in `support/`. A shell harness drives the post-commit hook leg, and another drives the post-rewrite leg.

Every test works in temp folders outside the checkout: a temp state root, temp repositories, a temp Skilled tree and a temp agents folder. Executors are stubs first on a PATH that holds nothing else, and `launchctl` is answered by an in-process stand-in. Channel suites send through a scripted fake transport and open no socket. The factory suites reach ClickUp, GitHub and Figma through loopback fakes and git through local repositories. No test calls a model or the real scheduler, and none writes the operator's state root or agents folder.

---

## 2. DIRECTORY TREE

```text
tests/
├── fixtures/                 # BOT.md inputs, stub binaries and child drivers
├── support/                  # Factory test world, fake APIs and process drivers
├── support.ts                # Temp worlds and isolated git
├── runner-support.ts         # Runner worlds with a stub codex on PATH
├── queue-support.ts          # Queue folders, records and one drain pass
├── status-support.ts         # Run records, install records and a launchctl stand-in
├── channel-support.ts        # Channel worlds, a fake transport and the conformance driver
├── stress-support.ts         # The stress-run switch and the repetitions a case asks for
├── post-commit-leg.test.sh   # Hook harness, run in CI and by hand
├── post-rewrite-leg.test.sh  # Amend and rebase harness, run in CI and by hand
├── factory-*.vitest.ts       # Software factory suites for ../factory/ and factory.cjs
└── *.vitest.ts               # One suite per module or behavior
```

---

## 3. FILES

### Support

| File | Responsibility |
|---|---|
| `support.ts` | Creates temp state roots, temp repositories and a temp Skilled tree, and runs git with a temp HOME and no system config. |
| `runner-support.ts` | Builds runner worlds from `fixtures/bots/` with the stub executors from `fixtures/stub-executor/` first on PATH. |
| `queue-support.ts` | Names a world's queue folders and run records, writes needs-you items to the state root and runs one drain pass with the recursion guard's host reads pinned empty. |
| `status-support.ts` | Builds run records, needs-you items, install records with their job files and a stand-in for `launchctl`, all in temp folders. |
| `channel-support.ts` | Builds a temp state root with the bots CLI pointed at it, a scripted fake transport that opens no socket, the capability-matrix driver and a fake platform standing where each provider's API stands. The fake platform answers the Telegram and Slack edit calls, and a conformance edit case names a message id in each channel's own form. |
| `stress-support.ts` | The stress-run switch, read from `SKILLED_BOTS_STRESS=1`: the cases and groups that run only under it and the repetition count a case asks for. |

### Contracts and Schedule

| File | Responsibility |
|---|---|
| `definition.vitest.ts` | Worked BOT.md shapes, rejected definitions, isolation resolution, the author template, executor bounds and the event start. Also the `locked_start` and `secret_max_age` keys. |
| `repo-config.vitest.ts` | `readRepoConfig` defaults, the `fatigueThreshold` key with its default of 10 and named refusals. |
| `identity.vitest.ts` | The shared resolver shape, `identityGuard`, two checkouts of one origin and `identityKey`. |
| `identity-refusal.vitest.ts` | A repository with no remote and no declared identity cannot enqueue and writes nothing. |
| `host-nightly-backup.vitest.ts` | `bots host backup --give-role-back`: a real kill at each step followed by a start of the serve process, a due job and a listener during the packing, a busy run, a standby host, a role set by hand and the encrypted stream. |
| `mac-backup.vitest.ts` | The nightly job on the Mac with stand-ins for ssh, date and launchctl: a whole and a broken stream, 16 files that become 14, the retry times and one notice after two missed nights. |
| `host-backup.vitest.ts` | `bots host backup` and `bots host restore` with a stand-in for age: the round trip, each refusal by name, crafted archives and what a restore sets aside. |
| `state-root.vitest.ts` | `userStateRoot`, the user-level layout, run folders and placement guards. |
| `approval.vitest.ts` | Unattended runs refuse a bot nobody approved and a `BOT.md` or bots config changed since approval, never run a planted precheck and run again once a manual run approves the change. |
| `run-record.vitest.ts` | Record validation, the `awaiting-decision` exit and worktree evidence. The event key and workflow fields. The `workCommit` of a tree made at a given commit and its refusal when it is no full commit id. |
| `switches.vitest.ts` | The disable and pause stop files. |
| `needs-you.vitest.ts` | Needs-you item validation, derived state and the `failure-notice` kind that holds no bot. Also batch records with up to eight questions and the one entry lists derived for a legacy item. |
| `cron-translator.vitest.ts` | Cron field forms expanded to calendar dictionaries with each refusal asserted by id, plus the preview of a cron string's next five fire times in its zone. |
| `slot-lister.vitest.ts` | Slot listing under a fixed time zone across both daylight-saving changes of 2026, checked against a minute-by-minute cron walk. |
| `slot-accounting.vitest.ts` | Grace windows, lateness classes and skipped-slot summaries on records the runner writes. |
| `label.vitest.ts` | Bot labels, drain labels and the refusal to parse foreign labels. |

### Runner, Dispatch and Isolation

| File | Responsibility |
|---|---|
| `runner.vitest.ts` | Manual runs, refusals before dispatch, a timed-out precheck ended with its whole process group, stops during dispatch, needs-you decisions and lineage cleanup. |
| `watch.vitest.ts` | One watch rule and its check: rule validation, the pure transition table, record mode, missing readings that hold a secret, the timeout that ends the reading process group, damaged state and two checks at one instant. |
| `cli-watch.vitest.ts` | `bots watch check` as its own process for the exit codes 0, 2 and 4. A bot run whose watch precheck gets exactly the two resolved state pins, refuses while quiet and dispatches when the rule fires. |
| `ticket-proposals.vitest.ts` | The ticket state file, the scan rules, the collect refusals in one table, the untrusted read with its tag escape and secret redaction, the confirm states through a fake fetch, two confirms at once under the state lock, and the way back after a failed confirm. |
| `cli-tickets.vitest.ts` | The child write refusal as its own process, and one whole run of a tickets bot from the precheck through the collect to the review items a completed run raises, with the way back after a failed confirm. |
| `cli-run.vitest.ts` | `bots run --schedule-index` is a usage error unless the scheduled-fire marker is set, the job values stay out of the child and the precheck, and the run usage text names both the shared checkout and the worktree. It also runs the routines text row, the routines clock payload and `bots schedule preview` with its five slots, its fewer-than-five line and its `schedule-not-cron` exit. |
| `acceptance.vitest.ts` | The `acceptance.json` reader with its refusals and the expected-versus-actual judge, a manual run carrying a request prompt and refusing one that holds a stored secret, `bots run --acceptance` printing the cost line then the verdict with `--yes` and refusing without it, and one case proving no schedule, drain, chain, checker or create path runs a stub. |
| `cli-steer.vitest.ts` | `bots steer` picks the one live run first and writes nothing on a refusal. An accepted steer appends the human line and writes one steer line beside the lease of the picked run. Several live runs without a run id refuse and list the run ids. A child run and a secret text and a text that addresses another bot each write nothing. |
| `cli-logic.vitest.ts` | `bots stop` ending a live run and saying there is nothing to stop for an idle bot, `bots activity --explain` printing every row of a bot with its reason and detail, and `bots runs show` printing what one run did with its answer in text and as JSON, plus the refusal of a run id no record names. `bots status --json` counting the open items of other identities without naming their questions, and a chat message to a busy bot saying the message waits instead of ending with no reply. `bots help <verb>` and `bots <verb> --help` printing that verb's lines of the full help. |
| `runner-hardening.vitest.ts` | A run that throws or cannot record its result ends with one record and a released lease, and an unreadable needs-you item holds the bot without dispatch. |
| `runner-kill.vitest.ts` | A run killed mid-dispatch holds its lease while alive, then is reclaimed and closed as unknown once its owner is proved gone by pid and start token. |
| `postcheck.vitest.ts` | The `postcheck` key parsed beside the precheck and refused when empty. A run that claimed success fails when its postcheck exits non-zero and counts in the streak, a run whose postcheck exits 0 stays completed with the check run in the working folder, no postcheck runs after a failed run, and the request of a run that failed its postcheck quarantines at once. |
| `run-steps.vitest.ts` | The step readers for the Codex, Claude Code and OpenCode sample streams and for Vibe entries and Pi events, an unknown event counted, secrets removed from every field in each form, the size limits and a line that is too long. Vibe runs with the stub: the stream argument, the answer and its loss, the export and a secret with a quote. Pi runs with a child that prints events: a failed answer with exit 0, a provider outage and a failed run in a sandbox. The stall bound is judged with the steps on and, for Pi without them, by its session file. |
| `run-steps-live.vitest.ts` | A thought and an answer that grow: no more letters than the text holds, one id for the pieces and the finished block, a secret that comes in pieces, a rule that fails, no pieces once the file holds 2 MB. The output of a command at work: finished lines alone, a line that is written over, a secret over two lines, the stop at 16 KB and a late update. Then one recorded run each of Claude Code, Codex and Pi, and how a Pi run in JSON mode ended. |
| `hold-back.vitest.ts` | The hold-back rule over invented secrets of twelve kinds and random cuts: what is shown is always a beginning of the finished text, and of the output of a command only finished lines. Also secrets that are too long together and the time a long text takes. |
| `live-lines.vitest.ts` | The live lines of a log: known by their first bytes, counted while the log grows, taken out with every other byte and the file mode kept, and a log that cannot be replaced left as it was. |
| `run-steps-diff.vitest.ts` | The changes of one file against the run's base commit, the files that show nothing, no program started from the repository's config, and no line of a stored secret in the steps. |
| `run-steps-recorder.vitest.ts` | The recorder over a log the test writes: steps within a second, the file mode and a refused link, a line too long, a growing thought, a worker that throws, a timely stop and one `end`. |
| `run-steps-runner.vitest.ts` | Runs with the stub executor: the steps of a Codex run, a parked question, an unreadable answer, the switch off for each kind, pieces above `max_output_mib` that do not stop a run, a saved log without them, a stop, no step in a delivery or a prompt and the counted cost. |
| `run-follow.vitest.ts` | The follower of `bots show --follow` over hand-written steps files: every record type as readable rows, a growing thought shown once when it is finished, a half line that waits, `--after`, a replaced file that repeats nothing, a gone runner, a live run that has no file yet or keeps no steps, a link and a socket refused, a higher version refused and a cut inside one long line named by its size. |
| `cli-follow.vitest.ts` | `bots show --follow` as its own process: the file printed byte for byte, a line added while the run is in flight, another bot's run, a bot with no run, an old run with no steps, the refusal inside a bot run, the usage errors, exit 0 on SIGINT, on SIGTERM with a reader that takes nothing and with a reader that went away, and a dead runner whose pid another process took. |
| `steer.vitest.ts` | A message to a Pi run in flight against a stand-in Pi program that reads stdin commands and prints RPC lines. The runner cases tie the steer file beside the lease to the delivered acknowledgment and to the fallback request queued for the next run. A secret line is refused with no fallback and a settled race queues one copy. No case calls a model. |
| `run-control.vitest.ts` | `bots stop` answering there is no live run for an idle bot and ending a live run that names the operator and stays out of the streak, a stop request read only for the run it names, and a live run given a progress field from its output log without its text. A child that writes nothing for its stall bound ends the run and is classed stalled, and the request of a run an operator stopped quarantines rather than running again. |
| `run-logic-review.vitest.ts` | A stalled run kept out of the failure streak, a run that reports on stderr and still works left alone, and a stall bound refused for a kind that writes nothing until it ends. A provider wait with no queue behind it counts toward the streak and tells the failure targets on a manual run, while a queued run leaves it to the queue. `bots stop` says stopped only for a run the stop ended, the until continuation series carries through a parked continuation and its resume, and `bots runs show` refuses another repository's run without `--all` and is refused inside a bot run. |
| `leftover-child.vitest.ts` | A dead run's child that still works, shown in the activity read as a leftover child that holds the bot and ended by `bots stop`. A child whose group outlives SIGKILL is never reported ended. |
| `side-file-before-token.vitest.ts` | The child a run spawns is named in the lease side file before its start token is read, so a run that dies inside the `ps` read still leaves a child the next drain can see. |
| `dispatch.vitest.ts` | The secret-literal detector, the bot prompt, the decision marker parser and the final answer reader. Also the start command a bot run gets, locked by default, and the read folder of a read-only Claude run. |
| `dispatch-group.vitest.ts` | The bots dispatch awaits an asynchronous audited runner that runs the child in its own process group, so a timed-out run ends the grandchild its executor started after a 5-second kill grace. The event loop keeps turning while it runs, so the lease heartbeat lands. A run's 10-minute lease records the owner start token in `owner_start_token`. |
| `executor-login.vitest.ts` | One login probe per executor kind through the real dispatch, with fake executors first on PATH and HOME an empty folder: a claude fake passes with `CLAUDE_CODE_OAUTH_TOKEN` and fails `not logged in` without it, a fake whose status command passes still fails, and a hung fake reports `timeout`, and a fake that echoes the prompt fails. A Vibe fake on Linux runs on a sign-in file without a key. The vault fills the claude token, each metered provider key is refused `metered-key-in-run` or `vibe-metered-key` unless the bot sets `metered: true`, and the `executor-login` setup step probes every kind after a failure, read-only, from the environment a scheduled run gets, so a key or token only the setup shell holds never passes and no file the walk wrote holds the credential. `bots schedule install --metered` reaches the installer and the other schedule actions refuse it. |
| `no-update.vitest.ts` | The no-update marker read only at the start of a line. A run that reports no update completes, marks its record and tells no declared target, while a run with news still tells its targets, the reply to a chat that asked is kept, and the quiet outcome is named on the activity row. |
| `posture.vitest.ts` | The posture matrix over executor kinds. The opt-out of the locked start. |
| `result-ledger.vitest.ts` | Result events through the append gateway, stored once per key. |
| `browser.vitest.ts` | One run browser in its own network space against stand-ins for bubblewrap and agent-browser so the unit cases run on any host. Live cases drive the real Chromium in a Linux container and skip by name elsewhere. The proxy allows one host only and demands the run token. |
| `browser-run.vitest.ts` | The browser token reaches only the sites the bot listed. The hand-over splices the way in for each tool including the Pi extension file and refuses the modes that cannot call the browser tools with `browser-tool-unsupported`. The client script passes on none of the environment of the tool. A bot that asks for no browser keeps the command line and environment it had. The runner cases use stub executors and a stand-in browser starter. |
| `isolation.vitest.ts` | Worktree placement, removal, a tree kept for gitignored changes, worktree runs through the runner and a parked worktree run with its resume. Also a tree at a work commit with its refusals, `releaseBotWorktree` and a release that was killed halfway. |
| `session-resume.vitest.ts` | Each executor kind that can name its session mapped to its arguments and every other kind mapped to none. A pi bot runs under the session id its record keeps and reopens that session after the answer, a claude session resumes only while the harness still holds its transcript, and a kind with no session flag gets no session and a cold resume. |
| `delivery.vitest.ts` | Target resolution, the one notice a failure streak gets, the fatigue threshold reached through a run and the desktop channel sent to a stub that counts calls. Off macOS a desktop target goes to the chat linked first, or records local-only with `desktop unavailable on linux`, and macOS keeps the desktop sender. |
| `import-closure.vitest.ts` | The module graph of a light verb. `status`, `installer`, `event-intake`, `run-context`, `run-history`, `needs-you` and `request-queue` reach none of `runner`, `request-drain`, `answer` or `channel-whatsapp`, and every listener entry reaches no runner either. Each light verb prints the document and the exit a full load prints. Started from `bots.cjs`, `status`, `activity`, `runs`, `routines`, `inbox`, an empty `drain` and each listener load no runner module, and every listener refuses `secret-unknown` before it binds a port. |

### Request Pipeline

| File | Responsibility |
|---|---|
| `request-record.vitest.ts` | The idempotency key comes from the event, never the body, and a resume keys on its item. The `workCommit` of a request. |
| `request-queue.vitest.ts` | Every queue move is one rename between sibling folders. Quarantined requests grouped by reason. |
| `queue-priority.vitest.ts` | The request priority field and its validation, the cost guess from past run records, the slot-preserving order helper and the drain reorder for a bot with a short spend window. |
| `pid-reuse.vitest.ts` | A claim whose owner pid now belongs to a later process reads as orphaned. An owner sidecar with no `startToken` keeps the pid rule, and a claim records the `startToken` of the process that took it. |
| `lease-refresh-window.vitest.ts` | A holder refreshing its lease in a tight loop in its own process is never displaced by a second acquirer, because the refresh renames a fresh record over the lease. |
| `lease-heartbeat.vitest.ts` | The lease heartbeat moves forward while the executor works, and a reclaimed lease whose pid is alive under another start time closes the killed run's record. |
| `live-run-token.vitest.ts` | The activity read lists no working run for a lease whose pid is alive under another start time, and a lease with no token keeps the pid rule. |
| `orphan-triage.vitest.ts` | An orphaned claim triaged by its dispatch evidence. An orphan no run ever started returns to the inbox with one more attempt and runs once it is due, while an orphan a lease side file names, one a recorded run names, or an undispatched orphan with no attempt left quarantines. |
| `orphan-race.vitest.ts` | A pass carrying on with the watched folder after another pass quarantined the orphan it was about to take. |
| `orphan-recovery.vitest.ts` | Opt-in recovery of an orphan that had started, read as a boolean and off by default. An opted-in bot's orphan goes back to the queue naming the interrupted run, twice through real passes without spending attempts and quarantined the third, and the recovery run is told what it is and reopens the interrupted run's pi session. A bot that did not opt in still quarantines its orphan, and a recovery whose evidence named no run names none and reopens no session. |
| `orphan-live-child.vitest.ts` | An orphan whose child's group still lives is not recovered, is neither retried nor quarantined on a bot without recovery, and keeps a new run off the bot's lease. A child past its deadline ends the way a timeout does and the request is then recovered, and the child a run spawns is recorded in the lease side file. |
| `dedupe.vitest.ts` | One source event sent twice with a changed payload runs once. |
| `quarantine.vitest.ts` | Every refused request leaves the watched folder with its reason and is never replayed. |
| `retry.vitest.ts` | A failing request runs at most the retry bound, then quarantines. Each retry waits before it runs again. A run that already ran or an author error quarantines at once, and a missing executor stops the pass without spending an attempt. |
| `busy-wait.vitest.ts` | A `lease-held`, `awaiting-resume-hold` or `disk-low` refusal sends a request back as `deferred` with a `notBefore` time and no attempt counted, and a chat request waits the same way. The wait doubles with each deferral up to 15 minutes, and a request still waiting after six hours quarantines as `wait-bound`. A failed run still counts its attempt and waits before each retry. |
| `disk-space.vitest.ts` | The daily clean-up removes only a finished copy and keeps a questioned copy and a leased copy and an unmerged copy and a personal copy. The stamp holds it to once a day unless the disk is low. Unreadable free space refuses nothing. A low disk refuses a worktree run as `disk-low` before its copy exists. The kept-copies list shows size and reason through the module and through `bots host trees`. |
| `provider-wait.vitest.ts` | A rate-limited run recorded under its own reason with the marker it matched, a plain crash kept a crash, and a queued run's provider waits left out of the failure streak. The request goes back with a long not-before time and no attempt counted, a request inside the retry bound is never quarantined while the provider stays down, the wait is named on the queued request's activity row, and a chat request waits rather than quarantining. |
| `provider-reset-delay.vitest.ts` | Structured and prose provider reset extraction, `resetAt` carried from a failure row through dispatch and the runner only for provider-unavailable, the exact seven-day cap and floor fallback, cost-capped quarantine unchanged, and the persisted wait surviving a drain restart. |
| `race.vitest.ts` | Two drain processes released together against one request leave exactly one run. |
| `drain-lanes.vitest.ts` | `drainLanes` read from the config and refused outside 1 to 8. A quick bot runs beside a slow one when lanes are configured, two bots that write the shared checkout share one serial lane, one bot's requests run one after another inside its lane, the cap holds, and no `drainLanes` key runs serial. |
| `injection-scan.vitest.ts` | The six injection rules and their severities, ordinary messages with no warning, the list on the request and the run record, a malformed list refused on read-back, a flagged request still run and the `runs show` warning line. |
| `systemd-backend.vitest.ts` | Golden systemd units for a calendar bot, an interval bot, the drain, a listener and the event intake's tunnel, the calendar mapping and the quoting, the property-list reader against `plutil` on macOS, and a whole install, enable, disable and uninstall through the Linux seams with a fake `systemctl`, the intake tunnel on a named port included. |
| `serve.vitest.ts` | The process that runs the installed jobs without systemd: all ten job kinds through the Linux seams, calendar times against `systemd-analyze` output, clock changes, restart and throttle, one running process per account, a reused process number, stopping on SIGTERM, a job that cannot start and the health check. |
| `host-check.vitest.ts` | The Linux host group of the setup walk with fake loginctl, mount, socket and user manager reads: linger, a state root on the host's own disk, bots ports on loopback only and no unchosen metered key, each passing or failing with its fix line, a read that does not answer failing closed, the group placed before `executor-login` on Linux and absent on macOS, and a failing row making the check exit 1. |
| `host-deploy.vitest.ts` | The host file under the state root at mode 0600 with an active hostname default, invalid host files refusing `host-file-invalid` and rewritten by role, the host file refused inside a checkout, the drift listing over approvals and skill pins with `definition-drifted` and `skill-changed`, the reinstall loop preserving full-access and metered consent, scoping the checker per bot, leaving clean records byte-identical, a failed reinstall reported while the rest still reinstall and naming its left state with a restore command, a standby host refusing scheduled fires and drains with `host-not-active` and no executor start while a manual run still runs, the CLI relaunch under the job environment, the `host` verb's status, role, git-clean write and child refusal, and an empty listing. |
| `ui-release.vitest.ts` | The release manifest, the target map, each verify refusal, a download from a release folder that installs an executable only when verified, the release step's two commands and the typed yes of `bots ui --download` with its refusals. |
| `capability-report.vitest.ts` | One row per catalog feature from a vitest report and a cargo log: pass only when every listed test passed, fail on any failure, not run for a feature with no automated test or a missing result, and the shipped catalogs of the hub and the five modes read by default with no results. |
| `payload-contract.vitest.ts` | The chat transcript, the conversation list and the inbox with grants printed by a real CLI, held to their frozen shapes in `fixtures/payload-shapes.json` under one payload contract, every key of the crate's samples still printed, and the keys a crate sample still lacks named exactly. A batch row alone carries the `questions` key and an answered batch row alone carries `answers` inside its answer. |
| `queue-property.vitest.ts` | A `fast-check` property test over random enqueue, claim, crash, retry and drain sequences, with seed 20261205 and 60 runs. A request sits in one folder. No request is dispatched again once a run of it has completed or a drain died holding it. Attempts stay within the retry bound. Every request ends in done or quarantine. |
| `queued-run.vitest.ts` | A drained request's prompt reaches the run, and the runner writes its record once. A queued run at a work commit. |
| `resume.vitest.ts` | Resume requests keyed by the needs-you item, drained like any request, and scheduled or queued runs held while an answered item waits for its resume. |
| `answer.vitest.ts` | `bots answer` records the answer before one resume request, refuses any answer but `dismiss` on a failure notice, and items can expire. The surface stored on the answer. Also a batch submit with one resume request and every wrong form refusal with the item still open. |
| `event-intake.vitest.ts` | The three adapter rows, the listener's size, signature and timestamp checks, one request per matched bot, the seen marker prune at start and the `intake:<provider>` job install. |
| `event-poll-clickup.vitest.ts` | The ClickUp poll fetcher failing closed. A first pass records the time and sends no request, a newer or damaged cursor is refused untouched, a pass enqueues the entry and advances the cursor, entries changed since the cursor or entered exactly at it are skipped, every page is read to the last, 499, 500 and 4,999 changed tasks pass in one pass while 5,000 are refused as `intake-poll-backlog`, every status move is queued while tasks are edited or deleted during the pass, a list that never settles and a request or cursor that cannot be written are refused, the last refusal is kept until a pass succeeds, time in status is asked in chunks of 100 ids, and a 429 backs off by its `Retry-After` or fails closed after three retries. The token stays out of every output while the intake polls on the slots of the poll start, arms the next slot, waits at most one day on one timer and names a bot the floor left out once. |

### Installer, Status and Checker

| File | Responsibility |
|---|---|
| `installer.vitest.ts` | The install transaction, the disabled default, preflight with its `registered-roots-unreadable` refusal, uninstall, the drain job, the pinned state root and identity, the approval install and enable write, and job environments resolved from other shells. Also a channel listener's kept-alive job, its `listen.<channel>` record key and its refusal of a channel no listener job runs. Also the held `daemon:signal` and `tunnel:whatsapp` jobs with their `daemon.signal` and `tunnel.whatsapp` records, the daemon's loopback address and its lack of an account argument, a quick and a named tunnel command line with no token, the tool taken from PATH, a tunnel reinstall keeping the kind its record holds, and the `tool-path-invalid` and `tunnel-kind-invalid` refusals. Also `tunnel:intake`, the named `skilled-bots-intake` tunnel to the intake's port with its port kept on reinstall, its quick, service-port and missing-tool refusals and `--tunnel own`, which installs nothing. Also the `metered-key-in-unit` refusal of a job that would start with each metered provider key, the `scheduler-env-unreadable` refusal when the scheduler's environment cannot be read, the launchd read one key at a time, and the same install under `--metered`. Also the software factory job: install, reinstall, enable, uninstall and its refusals. |
| `setup-bootstrap.vitest.ts` | Stage one of `bots setup` driven in process with a fake Node version, a fake resolver and a fake runner, so no case runs npm or touches a real tree. The check names the missing deps with both `npm ci` commands and never the module error, a ready tree proceeds and prints nothing, a node outside the engines range fails before any npm call, and a yes runs exactly the two calls in order after the consent names the tree's real path and says npm runs install scripts. A failed first call stops before the second, and a recheck that still finds tsx missing fails. |
| `server-space.vitest.ts` | The disk check of a server with stand-ins for df and docker: the limits, a failed measurement, the Docker settings that `setup` keeps and each refusal that changes nothing. |
| `server-update.vitest.ts` | `server-update.sh` with stand-ins for docker, systemctl and flock that answer as the real programs do and a clock the case passes in: the typed yes, the three proofs, the pauses and their 24 hour cap, the way back in order with its report, a check killed mid-rollback, a failed step and its five tries, a docker outage, a corrupt record, state data left byte for byte, nothing planted in the state root steering a check, the refusals and the read-only status. |
| `cli-setup.vitest.ts` | The `bots setup` verb driven in process with no tty, so the plan prints one command per line, `setup-needs-tty` exits 4 and the state root stays byte-identical. The guards refuse a bot child before any parse or check and a missing dependency before the runtime loads, `--check` prints one line per step with its exit and its `--json` document, a record entry with no undo is refused by name, a `skilledTree` the config step writes is the tree the later steps use, and the FS-11 doctor routes reach setup read-only with no writing form. Also `bots setup factory`. |
| `first-run-setup.vitest.ts` | The first run walked end to end over a temp checkout. FS-03 config is shown and written only after yes, with an identity two remote-less repos do not share and state folders at 0700, FS-04 lands a first bot from the default recipe that the real checker passes, FS-05 installs and enables the drain job after one yes and takes it back when enable fails, FS-06 offers the commit trigger only for a git-hook bot, FS-07 builds the screen from source and offers `brew install rust` when cargo is missing, FS-08 asks one question per channel, and FS-10 removes only what setup itself did. Every write and delete stays inside the checkout. |
| `status-index.vitest.ts` | Index build and rebuild parity, retention bounds and what retention never deletes. The row count of one identity. |
| `status.vitest.ts` | Reading `launchctl print`, every row state, needs-you rows, the routine next fire, the reinstall flag and unregister. Each configured channel's listener in the report and its text line. The rule that a listener job draws no bot row. The note that names the last refused ClickUp poll. The duration part on a row, quarantined requests by reason and the count `--unregister` hid. |
| `run-history.vitest.ts` | Run records newest first with the tie order between two runs of one instant and an unmeasured duration or cost kept null, and the `bots runs` verb in text, in JSON and inside a bot run. The work commit of a kept tree. |
| `bot-check.vitest.ts` | Runs `../../scripts/bot-check.cjs` on a temp copy of every fixture under `../../scripts/fixtures/` and checks one defect per hard invariant, a folder that differs from its bot id included, and the workflow fixtures with their seven hard ids and two advisories. A bot named `factory` is refused as a reserved id. |
| `recipe-gate.vitest.ts` | The general recipes, each with its plain-text definition and `recipe.json` and no markdown, filled with their samples so the definition checker passes every one, and a fill that keeps the origin comment and prints the operator commands. The gate fails the recipe whose definition carries an unknown frontmatter key, lost its origin line or gained a fourth parameter key. A fill refuses an invalid, parent-relative or absolute bot id, a bots or bot folder that is a link, a dangling `BOT.md` link, a value holding a line feed or carriage return or a shell command, a second fill of one id, an unknown recipe and an undeclared parameter. The `forgotten-promises` precheck is extracted from a filled copy and run under `/bin/sh` in one temp folder for its three cases and a missing folder, with paths that hold a space, and the filled body is checked for the model notice and the data rule. |
| `recipe-smoke.vitest.ts` | Every shipped recipe folder read off disk and run once through the stub codex on PATH as a manual run with the network off, the guard that ran printed as one `network-off:` line chosen from `sandbox-exec`, `unshare -rn` and a Node preload. The `/deep:*` recipe is smoked for admission only, and a fake secret stored for a run reaches no run record, run folder or printed line. |
| `post-commit-leg.test.sh` | Commits through the real post-commit hook in temp repositories and counts what lands in the watched folder of a temp state root. Vitest does not collect it. |
| `post-rewrite-leg.test.sh` | Amends and rebases through the real post-commit and post-rewrite hooks in temp repositories, and counts the live request each bot keeps for the new sha. Vitest does not collect it. |

### Channels

| File | Responsibility |
|---|---|
| `channel.vitest.ts` | The undeclared-operation refusal, the message model, the config entry, every reply golden and a token redacted in a URL. Listener health read from the listen lease, up while the lease's process is alive and started since boot. |
| `cli-questions.vitest.ts` | What the command prints about a question and takes as its answer beside the screen fields it decides nothing about. A batch row carries its own facts per question and the yes or no fact of one question does not leak from another. The `--answers` parser also refuses a text beside the list. |
| `channel-approval.vitest.ts` | A press resolved after a restart, refused past `expiresAt` and refused from a group, the fall-through to `answerItem`, the reply grammar and the rule that answers only a delivered prompt. |
| `channel-conformance.vitest.ts` | The capability matrix walked one case per transport and operation, an undeclared operation returning the unsupported result without reaching a platform, a declared operation returning one receipt under one key, and the hardening rows. Every transport queues the receipt line before a started run's own reply. Telegram and Signal also send their typing action once. Every chat transport answers on its own named surface. The edit rows run on Telegram and Slack, and a run's later message reaches the wire threaded on Slack alone. |
| `channel-link.vitest.ts` | A chat locked after five wrong codes and a chat whose actor is off the roster refused. A link completed from a group carrying one warning line. |
| `channel-queue.vitest.ts` | An uncertain send recorded as unknown, the backoff ladder, a prompt holding a secret withheld, the button and text forms and the reply target. |
| `channel-queue-retry-ceiling.vitest.ts` | The ceiling on the wait a provider asks for: an ask one millisecond above it ends the send `failed` as a dead letter with no next attempt, an ask at it and a short ask still schedule their wait, the chat behind a failed head goes at once, the failed hook runs once for a prompt and the stored error keeps its five fields with the wait in whole seconds. Also an over-ceiling ask on the fifth attempt, an uncertain send left `unknown`, and the resend of the dead letter. |
| `channel-transports.vitest.ts` | The Telegram, Slack, terminal, Signal and WhatsApp transports against their wire tables, the credential probe before the first poll, the shared send rules and the golden set. The receipt line a started run gets and the Signal typing notice. The WhatsApp window that refuses a send outside 24 hours with no call, the in-place rewrite of an answered prompt on Slack and Telegram with the whole answer line, an edit with no message id that reaches no platform, and a Slack run threaded under its first message in its own chat. |
| `cli-channel.vitest.ts` | `bots channel link`, `unlink`, `roster`, `list`, `send` and `drain` with their exit codes. In `list`, the listener line, the held counts, the `notApprover` document and the WhatsApp window lines with their `windows` document, plus enable and disable of a listener id. A drain that rewrites a prompt answered on the host. |
| `cli-intake.vitest.ts` | `bots intake listen` refused `child-write-refused` in every form inside a bot run before its own argument checks, the usage refusals, a listener on loopback under the default secret name and a secret the vault does not hold. |
| `cli-json-error.vitest.ts` | A refusal under `--json` is one object on stderr with the prose reason, its class from `REFUSAL_CAUSES` and the same exit code. A usage error under `--json` is one usage object on stdout with exit 2, and its detail echoes only words the help uses, never a typed value. An error nothing caught, in main, a timer callback or a rejection nobody awaits, exits 70 with one stderr line. |

### Channel Setup

| File | Responsibility |
|---|---|
| `setup-steps.vitest.ts` | The setup record written at 0600 in the identity folder with `setup.lock` beside it and no secret value in it, the resume at the first step whose live check fails even when the record says it was done, a waiting step ending the walk before a later step is checked, setup kept as the author of a step a later check finds done, a check that applies nothing and writes nothing, the `setup-record-malformed` refusal for a bad record or a later schema version, and `setup-busy` while another setup holds the lock. |
| `channel-setup.vitest.ts` | A stopped setup resumed at the probe with no stored secret asked for again, a host tool installed only after a typed yes and a second yes before `brew uninstall`, the shipped Slack manifest and a step sheet per channel, secrets walked through the vault with the WhatsApp verify token shown once, the probe naming the exact failing secret or daemon address, the link code and its wait, the handshake and callback URL on loopback and through a tunnel, every planted value kept inside the secrets folder under the state root and `--remove` reversing only what setup itself did. |
| `cli-channel-setup.vitest.ts` | The verb driven in process with no tty and a fetch that throws, so no case reaches a network or a host change. `child-write-refused` with exit 2 for all five forms inside a bot run and no usage line printed, the pending commands with `setup-needs-tty` and exit 4 leaving the state root byte-identical, a line per step from `--check` with its exit and its `--json` document, a malformed hostname refused with exit 4 and `confirmChange` taking only a typed yes after the commands print. |

### Conversation and Chat

| File | Responsibility |
|---|---|
| `conversation.vitest.ts` | The nine-key message, the append-only file at mode 0600, the eight routing rules, the id block with its escape and bound, the injection rows and two appenders interleaving. |
| `cli-chat.vitest.ts` | `bots chat` appending a human and a bot message, routing an addressed message, the `bot-unknown` and usage exits, `/exit`, `transcript`, the parked and failed forms, a duplicate message id, the resumed reply, a stored secret refused and a three-line paste. |
| `bot-identity.vitest.ts` | A conversation title derived from the first human message with the address dropped, cut at a word under the cap and removed by a reset, `bots chat --rename` with `--list` and `--search`, and an empty, long or secret title refused. An alias parsed with the id grammar and resolved after an id, `@alias` routing a chat message with the alias in the reply and notice, and the checker failing a duplicate alias or an alias equal to an id. `AGENTS.md` placed before the body and after the memory, read as a regular file under its cap, a file over the cap or holding a secret refusing the run, and a file added after approval drifting an unattended run. A title checked against every stored value at display and cut on a character boundary, with bidi overrides and zero-width characters dropped. |

### Memory, Skills and Secrets

| File | Responsibility |
|---|---|
| `memory.vitest.ts` | The shared and per-bot append, the bound, `list`, `forget`, the owner-only rule, the line grammar, a torn line, a stored secret refused and the state root. The optional run field. |
| `skills.vitest.ts` | `parseSkillList` and its refusals, `loadSkills` with the per-skill and total caps and the pinned digest, and `renderSkillsPrompt` with a closing tag escaped. |
| `skill-proposal.vitest.ts` | `writeProposal` writing the draft then the proposal then the item, its refusals, the repair of an interrupted proposal and the pin that refuses a stale target. |
| `secret-matcher.vitest.ts` | The indexed matcher finding the same stretches as a per-value scan, overlapping matches merged and touching ones kept apart, `findSecretLiteral` in one pass, and `createSecretRedactor` on several-line values: whole, lines apart with armor and short lines left alone, both line ends, JSON-escaped text and a stress-only time bound. |
| `secrets.vitest.ts` | The file and keychain backends, the index reader, the write rule and its orphans, the known-secret map, the scratch keychain, injection and its keys, the post-run scan, the vault boundary, the dispatch env gate, the leak surfaces, an unreadable vault and the `secret` verb. |

### Activity, Actor and Approval

| File | Responsibility |
|---|---|
| `activity.vitest.ts` | The group order, the empty read, one data set compared against the screen's own sample, the refresh on read and the row sources. |
| `actor.vitest.ts` | The actor resolution matrix, the pinned operator and the adversarial rows. |
| `action-kind.vitest.ts` | `classifyAction` over the six kinds in order, a whole-word match only, the declaration tokens removed before the scan and the `ACTION` line taking the declared kind as a floor. |
| `approval-ladder.vitest.ts` | `decideApproval` with the first answer winning, never returning rungs 2 to 4, the 21-row matrix, the scope rule and the adversarial questions. |

### Apps, Routines and the Screen

| File | Responsibility |
|---|---|
| `apps.vitest.ts` | The apps declaration and its refusals, resolution against the UTCP config, the filtered file written into the run folder and the worktree root with its restore, the record, the child environment and the `apps-refused` and `apps-unenforceable` refusals. |
| `routine.vitest.ts` | The routine block, the trigger rendered from the first start, the fifteen-minute floor, the `does` to delivery mapping and each parse refusal by name and the event start. |
| `routine-state.vitest.ts` | The state file at mode 0600, the `until` outcome, the fatigue streak and its one item, the repository threshold and the question that names the most frequent reason, the last run the file records, a refusal with no failure class, runs counted only after `enabledAt`, the streak read from one records listing and the repair of an interrupted write. |
| `until-continue.vitest.ts` | The continue count parsed and refused outside 1 to 10 or without an `until` check. One continuation keyed by the series after an unmet check, the series stopping at its count, nothing queued when the check is met or the routine sets no count, and a continuation refused once a newer run of the bot has started. |
| `workflow.vitest.ts` | The workflow file shape and its refusals, the cross-file step check, the `bots workflow check` verb with its exit codes and `--json` document, and the precheck gate that starts no run. |
| `chain.vitest.ts` | WF-10. The step after one completes queued exactly once, even before the finished step leaves the claimed folder, a step waiting for every step it needs, two workflows one run starts kept apart, and nothing queued once the workflow file drifted or no workflow is approved. The approval owner-only and hashed from the bytes it parsed, the chain lock waited on then taken over, and a ninth step, a second queueing of one step, a chain start from chat or a resume, a continuation after a failed step and a progress file that is torn or names another chain all refused. `bots enqueue` and `bots drain` are refused with exit 2 inside a bot run. The workflow and step recorded on the run the chain queued. A ready chain step whose enqueue fails is reported in one `chain step lost:` notice line, with a normal enqueue and a real duplicate staying quiet and several lost steps listed in one line. A step that handed its task to a vendor queues nothing, and each step that waits for it is named. |
| `cli-ui.vitest.ts` | `bots ui` handing the screen binary the resolved repo and the Skilled tree, passing its exit code through, `--mono` under `NO_COLOR`, `--ascii`, the `ui-unavailable`, `ui-not-built` and `ui-contract-mismatch` refusals and the unknown-option exit. |
| `ui-window.vitest.ts` | Where `bots ui` opens: the current terminal by default, a new ghostty, wezterm, kitty or Terminal window when `--terminal` names one, the argv each window gets and a named terminal that runs in place where there is no desktop, each case on a fake filesystem and env so no window opens. |

### Command Assets

| File | Responsibility |
|---|---|
| `command-assets.vitest.ts` | Every CLI call a `/bots:*` workflow asset names, parsed by the exported `parseArgs` so an unknown verb, option or extra argument fails. The reverse direction holds every option of an owned verb to a step that names it or a waiver with its reason, a stale waiver fails, and every CLI verb is either owned by a route or recorded as CLI or screen only. |
| `hub-routing.vitest.ts` | The plural `bots runs` scored through the hub's compiled router and its built snapshot lands on the status mode, and `bots run` with a bot name on the run mode, so the run keyword's prefix match cannot take the status phrase. The status mode's allowlist holds the pure reads, and each one, plain and with `--json`, changes no file. |
| `cli-golden-output.vitest.ts` | The plain output of the main verbs and their common refusals, run in order on one throwaway world and compared call by call with `fixtures/golden/cli-plain-output.txt`, so a change to an existing verb's output fails. `BOTS_GOLDEN_UPDATE=1` rewrites the file for a change meant to alter it. |

### Suite Shape

| File | Responsibility |
|---|---|
| `suite-shape.vitest.ts` | The three projects the config declares. Each holds a numeric worker cap and `process` never gets more than `light`. The group orders are 0, 1 and 2. Every .vitest.ts file in this folder is matched by exactly one project. |
| `engine-door.vitest.ts` | No backend code file outside `engine/` loads an engine module by a direct path. Planted direct paths in each form fail the check. Plain folder path reads stay listed by file with a reason. |
| `engine-files.vitest.ts` | The closure script lists the same sorted engine files on two runs. It names the fanout runner, the package files and the type settings of the engine. Every listed file exists in the checkout. |
| `public-export.vitest.ts` | The public export builds the same tree twice from one commit and sets the release address. It refuses a full output folder, a file with no rule, a planted secret, a planted private name, a missing gitleaks, a missing names file and a link that leads nowhere. A link to a file that stays is rewritten to the source commit. One case runs the real HEAD commit and skips without gitleaks. |

### Documentation Truth

| File | Responsibility |
|---|---|
| `doc-truth-markers.vitest.ts` | The `verified-by` markers on the three guides: counted through the deep-loop marker parser, then handed to the deep-loop marker rule, with a missing target, a target that never names the fence script and a named guide path that is not a file failing by file and line, plus the parent-skill check run over this hub. The benchmark recording section, its marked fence whose flag set is run through the recorder, and one recorder run with `--grader operator --evidence-class fake-executor` into a temp reports folder with a synthetic index, which has to write both rows into `source.md` and add a six-cell index row. The playbook completion line and this index naming the same labels. |

### Locked Start and Host Access

| File | Responsibility |
|---|---|
| `github-app.vitest.ts` | Token minting for a GitHub App, a key stored as DER included, the token sweep and the credential helper. |
| `sandbox.vitest.ts` | The sandboxed dispatch path against a fake provider, its isolation boundary, the removal of a sandbox and the start a sandboxed bot gets. |
| `tsx-own-tsconfig.vitest.ts` | A `tsconfig.json` in the working folder redirects no import of `bots.cjs` or the definition checker. |

### Software Factory

| File | Responsibility |
|---|---|
| `factory-profile.vitest.ts` | The profile's fields and defaults, the way from a checkout to its profile, the refusal of a secret in a file, the `check` verb and the example profile of the factory README. |
| `factory-profile-source.vitest.ts` | The committed `bots/factory.json` in the HEAD commit of the clone against the profile file in the state folder. Also the approval of the committed settings. |
| `factory-propose.vitest.ts` | The proposal of a profile from a repository's manifests, git and `bots/config.json`. Also the proposed `allowedPaths`. |
| `factory-setup.vitest.ts` | The steps that fit a factory to a repository, with a fake terminal, vault and token. Also a second repository taken from setup to one pull request. |
| `factory-state.vitest.ts` | The state folder's file writes and the repository lock, with real processes. |
| `factory-records.vitest.ts` | The parsers of the work item, bot job, publish job, review record, parity block and standards report, the result line and the plan digest. |
| `factory-github-client.vitest.ts` | The token purposes, the pull request, comment, issue and check calls, the App's own issues and the token files of a push and a fetch. |
| `factory-tracker.vitest.ts` | The cases both tracker adapters pass, then what only the ClickUp or the GitHub adapter does, and the clipping of ticket text. Also the App's own issues and the rule issue exception. |
| `factory-clone-prep.vitest.ts` | The refusals before a reset, the kept work, what a reset removes, the setup command and the parked digest. Also a branch by its name and the packages of a merged commit. |
| `factory-host-check.vitest.ts` | Each refusal of the host check, with start commands built against the stub executors. |
| `factory-feeder.vitest.ts` | The ticket rule on plain objects, then whole cycles in a temporary repository against fake ClickUp and GitHub: start, holds, questions, endings, the plan stop and the drain. Also the rule order, the fix rule in a cycle and the repair count. |
| `factory-feeder-restart.vitest.ts` | What the next cycle makes of one that died, with a real process killed at each checkpoint, a lost resume and a request of a dead cycle. |
| `factory-verbs.vitest.ts` | `approve`, `approve --profile`, `answer`, `status`, `run`, `ui` and `parity`, mostly by starting `factory.cjs` itself. |
| `factory-commit-build.vitest.ts` | The clone baseline, the tree and commit built beside the real index and the push to a bare repository. |
| `factory-diff-guard.vitest.ts` | One planted diff per guard word, a clean diff and the ways a change could hide. Also a change to a rule file and the two rules of a design repair. |
| `factory-outgoing-text.vitest.ts` | Commit, pull request, comment and ticket comment text, the message rules and the secret scan. Also the text of a rule issue. |
| `factory-publisher.vitest.ts` | One publish job that opens a pull request, the trees it refuses and the publish program itself. |
| `factory-publisher-guard.vitest.ts` | A publish that fails part way, one that needs a person's approval and a change to a rule file. |
| `factory-publisher-pull-request.vitest.ts` | An update of an open pull request, a comment on it and the check of the source commit. |
| `factory-publisher-start.vitest.ts` | A start without the lock and a kill at every point. |
| `factory-work-folder.vitest.ts` | A publish from the tree of a bot at the head of a pull request, what can happen in between and a kill. Also the fetch of a pull request head, the release of trees and the reads of its checks. |
| `factory-ticket-bot.vitest.ts` | Every way a ticket run ends without a publish job and the longest ticket prompt with the shipped recipe. |
| `factory-recipes.vitest.ts` | The recipes of the factory pass the gate, carry the posture the publisher and the review rule rely on and print the approve command. |
| `factory-review.vitest.ts` | Reading a reviewer's answer, the verdict, the comment and the review rule. |
| `factory-fix-rule.vitest.ts` | When a repair of an open pull request starts and what its end means. |
| `factory-upkeep.vitest.ts` | When a chore is due, its packet and what each end of its run means. |
| `factory-standards.vitest.ts` | Which rule file is checked against which code and which answers of the bot are believed. Also the filing of rule issues and kills around it. |
| `factory-design-figma.vitest.ts` | The frozen design read from a loopback Figma and each refusal. |
| `factory-design-map.vitest.ts` | The design map, its Figma links, each refusal by field name and the changes a branch makes to it. |
| `factory-component-use.vitest.ts` | Whether a page uses the approved component, with each planted fault under its own cause. |
| `factory-capture.vitest.ts` | One commit of a hostile site built, served and photographed by a real Chrome under confinement. |
| `factory-parity-compare.vitest.ts` | One clean page and one planted fault per compared property. |
| `factory-parity-report.vitest.ts` | The handover page, the pull request part and the picture sheet of a design check. |
| `factory-parity-rule.vitest.ts` | Which repair round is kept, how a check ends and what a killed step finds again. Also the start of a round, the check of the branch, the preparation, the arrival of a task, a request by its id and kills at the checkpoints of a whole check. |

The factory suites use these files.

| File | Responsibility |
|---|---|
| `support/factory-support.ts` | A temporary repository as the factory meets it: clone, bare remote, state folder and profile, with options for approved stub bots, a tracker and a runtime tree. |
| `support/recipe-support.ts` | Fills a shipped recipe as an operator does and reads the filled copy. The gate over the general recipes uses it too. |
| `support/fake-github.ts` | A loopback GitHub with token exchange, pull requests, issues with labels and events, permissions, checks and planned failures, plus job logs, branch rules, own issues and new issues. |
| `support/fake-clickup.ts` | A loopback ClickUp with the tasks of a list, comments, status writes, tags, attachments, the token's user and planned failures. |
| `support/factory-publisher-support.ts` | What the publisher suites share: a publish call, a publish that dies at a named point and the readers of what it stored. |
| `support/factory-publish-driver.cjs` | Runs one publish job in its own process and can kill it at a named point. |
| `support/factory-feeder-driver.cjs` | Calls one factory function in its own process with the fakes of a world and can kill it at a checkpoint. |

The stub codex takes two directives for these suites. `STUB:write=<file>|<line>` writes one line of a file in the working folder, one directive per line, and exits 8 for a path outside that folder. `STUB:last=<line>` prints that line last, as a bot prints its result line.

To run the factory suites alone, use `npx vitest run tests/factory-` in `backend/`.

---

## 4. VALIDATION

Run from the repository root. Vitest collects only the .vitest.ts files.

```bash
cd .skilled/skills/system-skilled-bots/backend && npm test
```

Expected result: every suite passes and Vitest exits 0.

The suite runs as three projects. `light` holds the files that start no process and runs first with 8 workers. `process` holds every other suite file that starts a process and runs after it with 6. `timing` holds the file that asserts a wall-clock bound, `tests/spend-window-timing.vitest.ts`, and runs last with 1 worker. Whether a file starts a process or measures a clock decides the split, and `suite-shape.vitest.ts` holds the split to a partition.

The hook harnesses are separate scripts. Each prints one `PASS:` or `FAIL:` line per row and exits 0 only when every row passes.

```bash
bash .skilled/skills/system-skilled-bots/backend/tests/post-commit-leg.test.sh
bash .skilled/skills/system-skilled-bots/backend/tests/post-rewrite-leg.test.sh
```

---

## 5. RELATED

- [Runtime overview](../README.md)
- [Runtime library](../lib/README.md)
- [Test fixtures](fixtures/README.md)
- [Checker fixtures](../../scripts/fixtures/README.md)

<!-- readme-check
allow-count Six support files | the six support files are named in the DIRECTORY TREE and the Support table, and the folder also holds the .vitest.ts suites and the two shell harnesses
-->
