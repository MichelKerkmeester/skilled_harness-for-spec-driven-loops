---
title: "skilled-bot-execution: RUNS"
description: "Feature catalog for the RUNS category of the skilled-bot-execution skill."
version: 1.0.9.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "bot runner"
  - "bots run"
  - "run a bot manually"
  - "/bots:run"
  - "bot run exit codes"
  - "definition approval"
  - "definition-unapproved"
  - "definition-drifted"
  - "approve a bot definition"
  - "bot definition drift"
  - "executor posture and secret guard"
  - "bot posture matrix"
  - "posture-unhonorable"
  - "bot secret literal check"
  - "worktree isolation"
  - "bot worktree"
  - "isolation worktree"
  - "kept bot worktree"
  - "Run guards"
  - "stuck judge"
  - "output cap"
  - "child-write-refused"
  - "retry timeout"
  - "bot cursor"
---

# skilled-bot-execution: RUNS

## Bot runner

**Bot runner (bots run)**

Runs one bot once in a fixed order of checks, with distinct exit codes for a completed, failed, refused, recursion-guarded or parked run.

Every way a run starts (by hand, from a schedule or from a queued request) ends in the same runner. A stop before dispatch is a refusal with a named cause and never a run failure, so a scheduler or the queue drain can tell "did not start" from "broke". The run mode reaches it through `bots run <id>`.

### How It Works

#### Check Order

The runner checks definition approval, the disable and completed switches, the needs-you hold, the lease, the pause switch, the precheck, the posture and the secret check, loads and pins the bot's skills, then dispatches and records the result. Each refusal records a cause such as `definition-unapproved`, `definition-drifted`, `disabled`, `routine-completed`, `lease-held`, `precheck-failed`, `precheck-silent`, `posture-refused` or `body-secret`. An unknown bot id is refused without a record, and a malformed definition is refused with one. A failed run tells its declared targets only on the first failure in a row, and a local-only bot's first failure raises one `failure-notice` item in the inbox.

Approval applies to a scheduled fire, a queued request and a resume. A manual run is never refused for drift, and it approves the definition and config it runs. A scheduled or queued run, but never a resume or a manual run, also waits as `awaiting-resume-hold` while an answered needs-you item of the same bot still waits for its resume, so the resume finds the lease free and no newer question in its way.

#### Precheck

The precheck is a shell command that runs in the checkout in a process group of its own, for up to 60 seconds. A nonzero exit refuses the run as `precheck-failed`, and output holding `[SILENT]` refuses it as `precheck-silent`. On timeout the whole group gets SIGTERM, then SIGKILL after 2 seconds, so a process the command left in the background cannot keep working in the checkout while the run goes on.

#### Exit Codes

`bots run` exits 0 when the run completed, 1 on a run failure, 2 on a usage error, 3 when the recursion guard refused, 4 when the run was refused before dispatch and 5 when the run parked a needs-you item. A run that ends at exit 5 holds every later run of that bot until its item is answered or expires. Only the installed schedule may pass `--schedule-index`, because its job file sets `SKILLED_BOTS_SCHEDULED_FIRE`. A hand-typed `bots run --schedule-index` is a usage error and exits 2, and so does a fire of a job file installed before that marker existed, which `bots schedule install <id>` repairs.

When `--skilled-tree` names a linked worktree, `bots run <id>` refuses before dispatch with `bots: run-folder-refused: the Skilled tree is a linked worktree; pass --skilled-tree <primary checkout> or set "skilledTree" in bots/config.json` and exit 4. Pass the primary Skilled checkout instead, or set `skilledTree` in the repository config.

#### Lease, Timeout And Kill

The lease is the deep-loop loop lock, keyed by bot, repository and spec target and never by a checkout path, and it is released on every exit path the process survives. It lives for 10 minutes past its last heartbeat and reads stale after 20 minutes with no heartbeat, or at once when its owner is gone. A timer that belongs to the run refreshes it every 15 seconds, and the dispatch leaves the event loop free, so the heartbeat lands while the child works and the lease stays short. Two runs in flight in one process each hold their own timer, so neither one refreshes the other's lease. The refresh renames a fresh record over the lease rather than moving the lease aside, so a drain or a scheduled fire never finds the lease missing while the run lives, including a run that slept through its heartbeats for up to one and a half TTLs. A refresh that fails prints one `lost its lease` line on stderr and the run finishes without refreshing.

The lease records the start token of its owner, the time that process started, read with `ps -o lstart=` under `LC_ALL=C` and `TZ=UTC` so one process always gives the same token. A lease whose pid now belongs to a later process is as stale as one whose pid is gone, because the live process under that pid started at another time than the recorded token. A record with no token keeps the pid-only rule, and a token that cannot be read counts as alive rather than gone.

A run is bounded by the shorter of its budget duration and its `timeoutSeconds`. At the bound the whole process group of the dispatch gets SIGTERM, then SIGKILL after a 5 second grace, even when the group leader has already exited, so a run that hits its bound ends every process its executor started. The grace timer keeps the process open until it fires, so `bots run` sends that SIGKILL even when it has nothing else left to do. A stuck invocation is classed as a timeout and a budget stop keeps its own class, even when the child printed a decision marker first. A run killed outright leaves a lease that the pid, start token, nonce and heartbeat rule reclaims, and only then, with the owner proved gone by the same rule, is the killed run's record closed as unknown.

#### Recursion Guard And Resilience

Dispatch goes through the deep-loop audited runner, whose recursion guard refuses a dispatch before spawn when the executor kind is already in the process ancestry, the dispatch stack, its own session variables, a fan-out lineage or a dispatch lockfile. That refusal exits 3 and dispatches nothing. The dispatch takes the asynchronous form of that runner, which runs the child in a process group of its own and gives what the blocking form gives: stdout to a file, both output sinks, the caller's environment keys behind the same gate, the echo switch, the completion check, the unavailable marker and the provenance check. A key outside the gate throws before any receipt is written. The deep-loop iteration dispatch still takes the blocking form. The child also receives the `SKILLED_BOT_RUN_ID` run marker and the child-session flag, and a commit made inside a bot run enqueues nothing, so a bot cannot trigger itself. A throw anywhere inside the run still ends in exactly one record and a released lease, so no run vanishes without a trace.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Shared | Check order, refusal causes, exit codes, precheck process group, the failure-streak delivery gate, lease, bound and killed-run reclaim |
| `.skilled/skills/system-skilled-bots/backend/lib/approval.ts` | Shared | The approval check that opens the order for unattended runs |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Shared | `itemAwaitingResume`, the answered item that holds scheduled and queued runs |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Shared | The guard environment with the run marker and the audited dispatch |
| `.skilled/bin/bots.cjs` | Handler | The `run` verb and the outcome-to-exit mapping |
| `.skilled/commands/bots/run.md` | Handler | The `/bots:run` command router |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Vitest | Happy path, refusals, exit codes, recursion guard, timeout and budget classes and a timed-out precheck ended with its process group |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Vitest | A hand-typed `--schedule-index` exits 2 and the scheduled-fire marker admits it |
| `.skilled/skills/system-skilled-bots/backend/tests/resume.vitest.ts` | Vitest | Scheduled and queued runs held while an answered item waits for its resume |
| `.skilled/skills/system-skilled-bots/backend/tests/runner-kill.vitest.ts` | Vitest | A run killed mid-dispatch is reclaimed and closed as unknown |
| `.skilled/skills/system-skilled-bots/backend/tests/dispatch-group.vitest.ts` | Vitest | A timed-out run ends the grandchild it started, the event loop turns while a child works and the lease stays short and names its owner start token |
| `.skilled/skills/system-skilled-bots/backend/tests/runner-hardening.vitest.ts` | Vitest | A throwing run ends in one record and releases its lease |
| `.skilled/skills/system-skilled-bots/backend/tests/lease-refresh-window.vitest.ts` | Vitest | A second acquirer never takes the lease while its holder refreshes it |
| `.skilled/skills/system-skilled-bots/backend/tests/lease-heartbeat.vitest.ts` | Vitest | The heartbeat moves forward during a dispatch, and a reclaimed lease whose pid is alive under another start time closes the killed run |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/run-queue-and-answer.md` | Reference | Run verbs and exit codes for operators |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/run-named-bot.md` | Manual playbook | Routes a run request to the run mode |

### Related

- [Definition approval](#definition-approval) - the approval check that opens the order
- [Executor posture and secret guard](#executor-posture-and-secret-guard) - the posture and secret checks before dispatch
- [Run record and result ledger](feature-catalog-runs-control-and-results.md#run-record-and-result-ledger) - the record every run ends in

## Definition approval

Lets an unattended run use only the BOT.md and bots/config.json an operator approved, and refuses one whose files are unapproved or changed since.

A run with write access to the checkout can edit its own `BOT.md` or the repository's `bots/config.json`. Without approval the next scheduled fire or queued run would obey that edit: a rewritten precheck would run as plain shell, and a dropped isolation would go unenforced. Approval ties every unattended run to the exact bytes an operator last saw.

### How It Works

#### What Gets Approved

An approval is the `sha256` hash of the bot's `BOT.md`, of the bot's `AGENTS.md` (recorded as `absent` when the bot has none) and of the checkout's `bots/config.json`, with the time and the operator act that wrote it. It also pins one digest per `{ref: ...}` skill reference the definition lists, so an edit to a referenced `SKILL.md` drifts the approval even when the bot's files did not change. A config file that does not exist hashes as `absent`, so adding one later reads as a change. The record lives at `<stateRoot>/<identity>/approvals/<bot>.json`, under the user-level state root where no run can write.

Three operator acts write it. `bots schedule install <id>` approves the bytes its preflight vetted. `bots enable <id>` approves the files as they are now, and it does so for a bot with no installed schedule too, so its queued requests may run. Every hand-typed `bots run <id>` approves the files it is about to run, because the operator typing it is the approval.

#### What Gets Refused

The runner checks approval first in its check order, ahead of the definition parse and the disable switch, for a scheduled fire, a queued request and a resume. A bot with no readable approval is refused as `definition-unapproved`, so a damaged approval file fails closed. A `BOT.md` or `bots/config.json` whose hash differs from the approval is refused as `definition-drifted`, and the detail names the changed file and the approval it no longer matches. A refusal never approves anything, so the bot stays refused while the file stays changed.

A manual run is never refused for drift. The queue drain quarantines both refusals under their own reason, so a drifted request is never replayed after the change is approved. The fix is to review the change, then run `bots enable <id>` or run the bot by hand once.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/approval.ts` | Shared | Digests, `approveDefinition`, `readApproval` and `checkApproval` with its two refusals |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Shared | Checks approval first for unattended runs and approves on a manual run |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | Shared | Approves on install and on enable, with or without a schedule |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Shared | `approvalFile`, the per-bot approval path |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Shared | Quarantines a refused queued run under its cause |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/approval.vitest.ts` | Vitest | Unapproved and drifted refusals for queued, scheduled and resume runs, a planted precheck never run and approval by a manual run |
| `.skilled/skills/system-skilled-bots/backend/tests/installer.vitest.ts` | Vitest | Install approves the vetted definition and config, and enable approves the current ones |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/drift-refused-before-run.md` | Manual playbook | A queued request for a bot whose BOT.md changed after approval is quarantined and never dispatched |

### Related

- [Bot runner](#bot-runner) - the check order approval opens
- [Queue drain](feature-catalog-requests.md#queue-drain) - where a refused queued run is quarantined
- [launchd installer](../../skilled-bot-scheduling/references/feature-catalog-scheduling.md#launchd-installer) - the install and enable that write an approval

## Executor posture and secret guard

Refuses before dispatch any isolation or sandbox posture the chosen executor kind cannot honor, and any prompt that carries a known secret literal.

A bot declares how it is isolated and which sandbox class it needs. The posture matrix reads the deep-loop executor tables at run time instead of copying them, so a kind's capability changes in one place. The secret guard runs before any prompt can reach a process table.

### How It Works

The `native` executor kind is never admitted, because its child inherits the full parent environment and the environment allowlist would not hold. A kind outside the repository's `allowedExecutorKinds` is refused. A body that passes `--executor=<kind>` to a deep-loop command while `runtime.kind` is another kind is refused `executor-runtime-mismatch`, because the workflow would start that other CLI from inside the run. A kind whose sandbox is only an approval or tool gate is admitted for a read-only posture alone. On macOS a `seatbelt: required` setting admits a `workspace-write` posture for `cli-claude-code`, `cli-opencode` and `cli-pi` under `sandbox-exec`. Otherwise only a kind with an OS-level boundary may write. A kind whose output the runner cannot read for the decision marker never dispatches, because a child that asks a question and exits 0 must park. Each refusal names its reason, such as `executor-kind-native`, `posture-unhonorable` or `decision-marker-unreadable`.

The prompt carries the child-dispatch exemption, the bound spec folder and the decision-marker rule. The child's environment passes only through the deep-loop allowlist, and the command line and audited spawn are the deep-loop runtime's own, so a bot run is confined and receipted like a loop iteration.

Known secret values are collected from the environment, the checkout and the identity's vault, and the prompt is searched for any of them before dispatch. A body that holds one is refused as `body-secret`, naming the key and never the value. A resumed run's answer gets the same check.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/posture.ts` | Shared | Posture matrix over the deep-loop executor tables |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Shared | Prompt build, allowlisted environment, secret-literal detector and decision-marker parser |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/posture.vitest.ts` | Vitest | The posture matrix for every executor kind |
| `.skilled/skills/system-skilled-bots/backend/tests/dispatch.vitest.ts` | Vitest | Secret-literal detector, bot prompt and decision-marker parser |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Vitest | Unhonorable posture and secret-bearing body refused before dispatch |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook/bot-authoring/native-runtime-refused.md` | Manual playbook | BOT-011 A bot left on the native runtime is refused before dispatch |

### Related

- [Bot runner](#bot-runner) - the check order these guards sit in
- [Worktree isolation](#worktree-isolation) - the tree a `worktree` posture receives

## Worktree isolation

Gives a bot that declares worktree isolation its own numbered worktree, and removes it only when clean.

An unattended run with `isolation: worktree` edits in a tree of its own, so it never writes into the operator's working tree. A bot with `isolation: shared` runs in the checkout itself. Losing a bot's work is worse than a tree left on disk, so removal is conservative.

### How It Works

The tree comes from sk-git's numbering script, which allocates the number under a lock and creates the branch, because a bot must never create a branch with git primitives and two concurrent runs must never share a number. It is placed under the configured worktree base, outside the checkout and outside the Skilled tree. It gets the repository's `worktreeSharedPaths`, else the paths in `SPECKIT_WORKTREE_SHARED_PATHS`, else the launcher's shared paths, as links instead of a full install, so setup needs no network. With `worktreeLeaveOut` in `bots/config.json` the tree leaves out the folders it names. Their files stay in the history, and a change a bot makes to one of them still keeps the tree. The runner creates the tree just before dispatch, after every refusal but the executor's own.

Every link made is recorded, and a tree is removed only after each recorded link is unlinked as a link and never followed, so a removal cannot walk into the main checkout's dependencies. A tree is removed only when it is clean, still at its base commit and has no stash. Clean includes gitignored files, because removing the tree deletes them and a bot's report or build output often lands in an ignored folder: a tree whose only changes are ignored is kept as `ignored-changes`, and one with other changes as `dirty`. Anything else is kept and reported with its path and branch, and git's own refusal is a reason to keep it. A killed run's tree is never removed by the reclaim.

#### A tree at a commit

A queued request may carry `workCommit`, a full lower-case commit id. The runner then makes the tree at that commit and never falls back to HEAD. It still reads the definition, the config and every rule from the checkout root. Before the tree is made the commit is checked, and git hooks are off while it is made. The refusals are `worktree-refused` with one of these details: `work-commit-missing` for an id that is not a full id of a commit the repository holds, `work-commit-unrelated` when it shares no history with HEAD, `work-commit-instructions` when it changes a file a coding CLI loads on its own (such as `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.codex/` or `.mcp.json`) or when git cannot say whether it does, and `work-commit-unsupported` for shared isolation, `deliver: pull-request` or a cloud delegate. The record keeps the commit, `bots runs show` prints its first 12 characters beside a kept tree, and a resumed run reopens the same tree.

A clean tree made at a commit loses its branch only while the branch still stands at that commit. `releaseBotWorktree` removes a tree whose work is published or given up, changes included. No run calls it. The software factory does, and it can repeat the call after a kill.

#### Removal and resume

The tree is removed or kept before the terminal record, so the record and the delivery notice both say which. A parked run keeps its tree, and the resumed run reopens it. A resumed run whose parked tree is gone is refused as `parked-worktree-missing`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/isolation.ts` | Shared | Shared-path resolution, worktree base, create, reopen, inspect and finish |
| `.skilled/skills/sk-git/scripts/worktree-naming.sh` | Script | Allocates the worktree number under a lock and creates the branch |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Shared | Creates the tree before dispatch and settles it before the terminal record |
| `.skilled/skills/system-skilled-bots/backend/lib/request-record.ts` | Shared | Carries `workCommit` in a queued request and refuses a malformed one |
| `.skilled/skills/system-skilled-bots/backend/factory/clone-prep.ts` | Shared | Releases the trees of ended factory work |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/isolation.vitest.ts` | Vitest | Worktree placement, removal rules, a tree kept for gitignored changes, a tree at a commit, its refusals, the release and worktree runs through the runner |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/worktree-shared-paths-unresolved` | Fixture | A definition whose shared paths do not resolve |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/worktree-and-delivery/worktree-run-cleans-up.md` | Manual playbook | BOT-016 A worktree bot runs in its own tree and the clean tree is removed |

### Related

- [Executor posture and secret guard](#executor-posture-and-secret-guard) - the posture check that admits the isolation value
- [Run record and result ledger](feature-catalog-runs-control-and-results.md#run-record-and-result-ledger) - the worktree evidence the record carries

## Run guards

Keeps a run inside its bounds: the child bar that refuses a write from inside a bot run, the stuck judge that ends a run looping on one error, the output cap, the retry timeout and the cursor handoff.

Five guards sit around the runner. The child bar stops a bot's own child from writing through the CLI. The stuck judge ends a run whose tool error repeats. The output cap ends a run whose log passes its ceiling. The retry timeout decides whether a timed-out request gets another pass. The cursor hands a cron routine the place its last completed run stopped.

### How It Works

#### The child bar

Every verb whose every form writes is refused when the process is a bot's own child: `answer`, `enable`, `skill`, `fixture`, `run`, `disable`, `pause`, `resume`, `stop`, `steer`, `enqueue`, `drain`, `schedule`, `intake`, `gateway`, `host`, `bridge` and `cloud`. A process reads as a child when `SKILLED_BOT_RUN_ID` is set to a run id or `AI_SESSION_CHILD` is `1`, and the refusal is `bots: child-write-refused` with exit 2. The reads stay open, so a child may still list, show and read the inbox. The bar is a marker and not an authentication: a child that clears the marker is not stopped by it.

#### The stuck judge

A bot that declares `stuck_repeats` has its child's output read line by line on the control timer, which polls every second. A plain line holding the word `error` counts as a tool error, any other non-blank plain line counts as a success and resets the count, and a JSON event is read by its fields. When the same error comes as many times in a row as the key allows, from 3 to 50, the run is ended with reason `stuck-repeating-error` and class `author`. The record's detail names the count only, `the same tool error came <n> times in a row`, and never the error text. The key is refused for the kinds whose failed tools the judge cannot read on stdout: `native`, `cli-pi` and `cli-mistral-vibe`.

#### The output cap

A bot that declares `max_output_mib`, from 1 to 1024 MiB, gets a byte ceiling on what its child may write to the run log. The runner adds up the bytes written while the child works, and when the sum passes the ceiling the run is ended with reason `output-capped` and class `budget`. The record's detail names the bytes written and the ceiling, `<n> bytes written of a <ceiling> byte ceiling`. The key is refused for the kinds whose stdout log stays empty until they end, `native` and `cli-pi`, because the cap would come too late for them.

#### The retry timeout

A request whose run hit its time budget ends as a timeout, and the drain quarantines it with that reason unless the bot declares `retry_timeout: true`. A bot that declares it gets another pass: the drain puts the request back in the inbox with its attempt count raised and a not-before time one retry delay out. The delay starts at 30 seconds, doubles with each attempt already counted, caps at 15 minutes, and a request that passes the bound of 3 retries is quarantined as `retry-bound`. The full routing sits in [queue-drain](feature-catalog-requests.md#queue-drain).

#### The cursor handoff

A bot that declares `cursor: true` on a cron trigger is handed the place its last completed run stopped, as the environment key `SKILLED_BOT_CURSOR`. The cursor is read from the file `cursors/<botId>.json` under the identity's state folder before dispatch, and a file that cannot be read refuses the run before dispatch as `cursor-unreadable` with exit 4. Only a completed run that produced an answer moves the cursor, and the value is the last `[CURSOR] <value>` line of that answer. A failed or parked run leaves the cursor where the last completed one stopped. A cursor on any trigger but cron is refused `cursor-needs-cron`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | CLI | The child bar: `CHILD_REFUSED_VERBS` and `isBotChild` refuse the writing verbs inside a bot run |
| `.skilled/skills/system-skilled-bots/backend/lib/stuck-judge.ts` | Library | The line outcomes, the repeat count and the verdict detail |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Library | The control timer, the byte count against the ceiling, the cursor environment and the cursor write |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Library | The `stuck_repeats`, `max_output_mib` and `cursor` keys, their bounds and their refused kinds |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Library | The timeout outcome and the retry decision |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | Library | The retry delay, the attempt count and the retry bound |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Library | The cursor file, `readBotCursor` and `lastCursorLine` |
| `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts` | Library | The reason and class constants |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Vitest | The child refusal through the CLI |
| `.skilled/skills/system-skilled-bots/backend/tests/take-back.vitest.ts` | Vitest | The child refusal on the answer verb |
| `.skilled/skills/system-skilled-bots/backend/tests/runner-hardening.vitest.ts` | Vitest | The stuck judge verdict |
| `.skilled/skills/system-skilled-bots/backend/tests/run-control.vitest.ts` | Vitest | The output ceiling |
| `.skilled/skills/system-skilled-bots/backend/tests/request-queue.vitest.ts` | Vitest | The capped, stuck and retried run records |
| `.skilled/skills/system-skilled-bots/backend/tests/state-root.vitest.ts` | Vitest | `lastCursorLine` and the cursor file |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Vitest | The cursor environment |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Vitest | The keys' bounds and refusals |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/run-inside-bot-run-refused.md` | Manual playbook | BOT-353 the writing verbs refused inside a bot run |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/cursor-moves-on-completed-runs.md` | Manual playbook | BOT-354 the cursor moves only on completed runs |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/stuck-judge-ends-run.md` | Manual playbook | BOT-355 the stuck judge ends a repeating error |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/output-cap-cuts-long-output.md` | Manual playbook | BOT-356 the output cap cuts a long output |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/retry-timeout-opt-in.md` | Manual playbook | BOT-357 the retry timeout gives a timed-out request another pass |

### Related

- [Run control and recovery](feature-catalog-runs-control-and-results.md#run-control-and-recovery) - the stop verb, the stall watchdog and the other run endings
- [Queue drain](feature-catalog-requests.md#queue-drain) - the drain, its retry bound and the retry timeout in full
- [Bot runner](#bot-runner) - the run path the guards sit on
