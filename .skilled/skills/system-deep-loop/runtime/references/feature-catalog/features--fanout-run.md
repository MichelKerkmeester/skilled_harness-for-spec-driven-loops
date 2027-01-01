---
title: "runtime/: Fan-out"
description: "Feature catalog for the fan-out category of the runtime skill."
version: 1.4.48.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "fan-out cli lineage driver"
  - "fanout-run.cjs"
  - "spawn fanout lineages"
  - "per-kind state-dir isolation"
  - "cli subprocess fanout dispatch"
---

# runtime/: Fan-out

[All features](feature-catalog.md) · [Fan-out CLI lineage driver](#fan-out-cli-lineage-driver)

---

## Fan-out CLI lineage driver

Use this to run one research or review matrix as several headless CLI subprocesses at once. Each lineage runs the full loop in its own isolated `lineages/{label}/` sub-packet with per-kind state-dir isolation, and a salvage sweep runs after each subprocess exits. If this driver drifts, parallel runs can produce mis-isolated sub-packets, lose the per-kind state-dir isolation or miss the post-subprocess salvage step.

### How it works

- `fanout-run.cjs` bridges the pool primitive and the CLI executor subprocesses. It parses the fanout config JSON.
- It creates `{base}/lineages/{label}/` and `{label}/.executor-state/` directories per lineage and builds a "run the full loop" prompt.
- It constructs the per-kind CLI command: `codex exec` + stdin, `claude -p`, `opencode run` + `</dev/null`, `pi -p --offline` and `vibe --prompt-file`.
- It sets `SPECKIT_FANOUT_LINEAGE_ID={label}` and `SPECKIT_<KIND>_STATE_DIR={stateDir}` to prevent same-kind replica lockfile collisions.
- It runs via `spawnSync` with a generous timeout, saves subprocess stdout to `{lineageDir}/logs/fanout-lineage.out`, then calls `runSalvageSweep` from `fanout-salvage.cjs`.
- Fully shipped. It supports every CLI executor kind (`EXECUTOR_KINDS` in `lib/deep-loop/executor-config.ts`): `cli-codex`, `cli-claude-code`, `cli-opencode`, `cli-pi` and `cli-mistral-vibe`.
- Per-lineage subprocess timeout = `min(iterations * timeoutSeconds * 2, 4h)`.
- TSX bootstrap (mirrors the `convergence.cjs` pattern) ensures TypeScript imports (`parseFanoutConfig`, `expandLineages`) resolve in the CJS context.
- Exit codes: 0=all ok, 2=some failed, 3=all failed or refused before start.

#### Reruns and skips

- `--only-lineage LABEL`, space-separated and not `=`, reruns one lineage of the unedited matrix and keeps the budget and frontier share it had in the full run. A label outside the matrix, or the flag with no label, is refused.
- Before spawning, the runner skips a lineage whose config is `complete` and whose report and iterations are on disk. It records `skipped_complete` in the status ledger and spawns nothing for it, under `--only-lineage` too, so a forced rerun needs that lineage's `lineages/<label>/` folder archived first.
- This pre-spawn check needs only one iteration under the convergence policy.
- A lineage that recorded a terminal stop row must also pass the stop-reason and cap checks the post-attempt check applies to that row. Only a lineage with no terminal row is skipped on its config and artifacts alone. The post-attempt check stays strict.
- A finished lineage is skipped only for the run it finished under.
- At dispatch the runner records the exact topic (research) or review target (review) as `binding` in the lineage's `invocation-metadata.json` and matches a rerun on that value.
- The model writes the lineage config and may shorten a long topic there, so the config's `topic` or `reviewTarget` is read only for a lineage without a `binding`.
- Once every completion check has passed the runner also sets the config's `status` to `complete`, so a finished lineage whose model left the first status is not run again.
- The sandbox is matched on the requested mode (`sandboxWidenedFrom`, else `sandboxNarrowedFrom`, else `sandboxMode`), so a lineage recorded before its builder began reporting a widened or narrowed mode resumes, while a changed request is still refused. A side that recorded no value is not judged on it.

#### Progress heartbeat

- The driver carries an optional per-lineage progress-heartbeat gauge. `startLineageProgressHeartbeat` emits periodic progress events at the configured cadence so a long-running lineage stays operator-readable.
- The cadence comes from the `progressHeartbeatSeconds` config field, whose committed default is **60 seconds**, so the gauge is on unless a caller sets it to 0.
- Each `progress` row also carries the lineage's own progress, read by `readLineageProgressFields`: `iterations` (distinct iterations the gateway committed), `lastCommitAt`, `nodes: {answered, open, total}` from the lineage's `frontier-nodes.jsonl` and `flaggedPasses`.
- `open` counts `open` and `active` nodes. For a review lineage the answered count comes from the reduced registry frontier.
- `flaggedPasses` is the passes `passEvidence` in `fanout-salvage.cjs` marks `unexamined`, or null while any pass cannot be judged.
- An attempt's stdout reaches its log file only when it exits, so the row judges the running attempt from the stdout the runner has kept so far. That copy stops at the 20 MB cap the saved log stops at, so a child that outlives the stop cannot grow it.
- A beat whose fields cannot be read still writes its row without them.
- That default is load-bearing rather than cosmetic. The heartbeat appends to the orchestrator's own ledgers while a lineage is dispatched, which makes those files change inside every containment window. That is why they are named as orchestrator-owned exemptions rather than left to be attributed to whichever leaf was running. Reading that default as opt-in and usually absent is what made that failure look impossible on a single-lineage run.
- Every lineage subprocess gets `DEEP_LOOP_COVERAGE_DB_DIR` set to `graph-db/` inside its own lineage directory, for every depth mode.
- The coverage graph store otherwise defaults to the shared runtime database, which sits outside the lineage write surface, so a leaf that honors the write limit would skip every graph step. Each CLI lineage keeps its coverage graph in its own `graph-db/`.

#### Status and Stop

- `--status` is a read-only view of a run in flight or settled. It needs only `--base-artifact-dir`, reads that directory's `orchestration-status.log`, prints one table row per lineage and exits 0 before any config, lineage or ledger write.
- The columns are `lineage`, `status`, `iterations`, `last commit`, `nodes answered/open/total`, `flagged passes` and `updated`, from the latest progress row that carries the fields. `status` is the latest status a ledger row maps to, and a row that names no state, such as a containment notice, leaves the last known status in place.
- A count the run could not read prints `unknown`, and a lineage with no such row prints `-`.
- A directory with no status ledger is refused with exit 3 and nothing is created there.
- `--stop` ends a live run from a second process. Pass it with the run's own arguments, because it is handled after the run's inputs are validated and each lineage's rerun command is built from them. `--stop` takes no value.
- It reads the ledger's live lineages, the ones a rerun would refuse on, and signals nothing else.
- A live pid is signalled only while the kernel's start time for it still matches the `process_start` its `spawned` row recorded, because a reused pid can belong to an unrelated process group.
- A lineage whose row records no start time, whose start time cannot be read, or whose start time differs is not signalled. It is listed under `refused` with `{label, pid, reason}`, the reason `no_recorded_identity`, `identity_unreadable` or `identity_mismatch`.
- A `no_recorded_identity` refusal also carries a `remedy` naming the way out: stop the runner that spawned the lineage, with Ctrl+C in its console or a signal to its pid, and it ends the lineages it holds.
- When the start time cannot be read because the recorded leader has exited while its process group still answers, each member of that group started at or after the recorded `process_start` is signalled on its own.
- A member started earlier, which cannot be the lineage's, is left alone and listed under `spared` as `{label, pid, process_start}`. With no such member the lineage stays refused as `identity_unreadable`.
- It sends SIGTERM to the runner that spawned the lineages it kept first, found through the kernel's parent link and only when that parent is running `fanout-run.cjs`, and gives that runner up to 5 seconds to stop its own lineages and exit. A lineage ended while its runner still runs could be recorded as `failed`.
- Then each lineage that still answers proves its identity again, with the group members it has by then, and gets SIGTERM, to its process group or to those members. One that cannot be proven before the window ends is never signalled and is listed under `refused` as `identity_unreadable`.
- An exited leader leaves no parent link, so for those members the runner is the `runner_pid` the `spawned` row recorded, signalled only while its start time still matches the row's `runner_start`. That runner closes the lineage itself, so it is not closed twice.
- It waits up to 10 seconds in all for them to stop, judging a lineage stopped member by member by those members alone.
- Each lineage that no longer answers and is still open in the ledger gets a `stopped` ledger row with its `pid` and a `rerun_command`, the run's arguments without `--stop` plus `--only-lineage LABEL`.
- The command prints `{status, stopped, survivors, refused, spared}`, each `stopped` and `survivors` entry `{label, pid}`, and exits 0 with `status: ok`, or 2 with `status: partial` when a lineage still answers or was refused.
- The pool reads a `stopped` row as a closed lineage, so its rerun is not requeued as an orphan or charged a retry.

#### Preempt

- `--preempt <label>` pauses one live lineage at its next iteration boundary. A label that is not live is refused. `--preempt` takes one label.
- Pass it with the run's own arguments, because it is handled after the run's inputs are validated, so `--spec-folder`, `--loop-type`, `--fanout-config-json` and `--base-artifact-dir` must each be present and valid. A call that carries only `--base-artifact-dir` exits as an input error and writes nothing.
- The verb writes that lineage's own pause sentinel (`lineages/<label>/.deep-research-pause` for research, `.deep-review-pause` for review) and appends a `preempt_requested` row naming the label.
- No preempt path sends a signal. The lineage checks the sentinel at each iteration boundary and stops itself there.
- A lineage whose state log then holds its loop's pause record (`event: "userPaused"` for research, a `deep_review.pause_recorded` row with `data.normalizedStopReason: "userPaused"` for review) settles as `preempted`.
- That outcome is not counted failed and keeps its retry count. The pool requeues it, and its next dispatch removes the sentinel, writes `resumed_after_preempt` and resumes its stored session with its iterations kept.
- A `preempted` row consumes its request, so a later exit of the resumed lineage settles as usual. It also closes the attempt for the ledger readers, so a restart neither marks the lineage orphaned nor charges it a retry.
- The running runner reads `preempt_requested` rows for its live lineages on each progress heartbeat. Once `preemptGraceMs` has passed since a request with no `preempted` row after it, it removes the sentinel and appends `preempt_expired`. The lineage is never killed.
- When a preempt lands after an iteration was written but before it was recorded, the runner appends `preempt_uncertain` to record the gap for the operator rather than repair it.

#### Signals

- The bootstrap forwards SIGHUP beside SIGINT and SIGTERM, the signal a closed terminal or a dropped SSH session sends.
- The runner stops its lineages and exits 129 on SIGHUP, 130 on SIGINT and 143 on SIGTERM.
- The TSX child also polls its parent pid every second. When the bootstrap dies, even by SIGKILL, which is never forwarded, the child stops its lineages as it would on a hangup.
- On each of these stops the runner signals its lineages through the same identity check `--stop` uses, reading each start time from the lineage's latest `spawned` row. A leader that still answers gets its group signalled. An exited leader's members started since the recorded spawn are signalled one by one, and a member `--stop` would list under `spared` is left alone.
- It then waits up to 2.5 seconds, well inside the 10-second window of a `--stop` that signalled it, for each lineage to stop answering, judged as `--stop` judges it. It does not escalate to SIGKILL, as `--stop` does not.
- The runner writes one `stopped` row per lineage that stopped, with its `pid`, the `signal` and a `rerun_command`. Its own closing row is `run_stopped`, so the `results` list in `orchestration-summary.json` and `--status` show those lineages as `stopped`.
- A lineage still answering after the wait gets no row, so a later `--stop` or rerun still sees it live. It is listed as `{label, pid}` under `survivors` on `run_stopped` and in the summary, and its result stays `running`.
- The signal handlers stay installed until the runner exits, and the bootstrap forwards each repeat of a signal until its child closes, so a second signal during the wait does not cut the stop short of its rows.

#### Expansive depth

- `--depth-mode` takes `default` or `expansive`, and `normalizeDepthMode` refuses any other value with exit 3. A run without the flag is unchanged. The script takes the flag and its value as two arguments, so write `--depth-mode expansive` and not `--depth-mode=expansive`, which it rejects.
- Under `expansive`, `partitionFrontierNodes` reads `frontier-nodes.jsonl` in the base artifact dir, keeps the depth-1 nodes that are `open` or `active`, sorts them by node id by UTF-16 code unit rather than locale collation, and deals them round-robin across the lineage labels.
- The same seed therefore always gives each lineage the same share.
- The split is written to `orchestration-summary.json` as `frontier_partition`, a map from lineage label to node ids, which the merge's partition guard reads.
- Before a lineage spawns, `writeLineageFrontierStore` writes its share to `{lineageDir}/frontier-nodes.jsonl`. It writes only when the lineage has no store yet and its share is not empty, so a resumed lineage keeps the nodes it already closed.
- A research lineage also gets one `inbox.jsonl` row per node. The inbox is written before the store, which marks the lineage as seeded, so a failed inbox write leaves no store and the next spawn attempt seeds both. A review lineage gets no inbox, because its nodes reach the leaf through the FRONTIER block.
- `depthMode` and the lineage's node ids reach the lineage through its prompt. `buildLoopPrompt` adds `config.depthMode: expansive` and a `frontier_scope` binding that lists the lineage's node ids, or `none`.
- A review lineage also gets `frontier_scope` in its review setup bindings.
- A leaf-contract line tells a research or review lineage to work its `frontier_scope` nodes and to propose children only as `frontier_proposal` delta rows.
- `buildNativeCommandInput` adds `--depth-mode=expansive`, `depth_mode: expansive` and the same `frontier_scope` line.
- `--max-iterations <N>` takes a positive integer, and any other value is an input error. It binds every lineage the matrix gives no `iterations` value, in either depth mode, before any seed-share sizing, and prints one stderr line per lineage it binds.
- The workflow's spawn step passes it only when the budget's source is not `default`, because the root config cannot tell an explicit count from the workflow default.
- For an expansive research or review run, `expansiveLineageBudgets` sets each lineage's iteration count. A matrix `iterations` value is explicit and always kept.
- A lineage with no matrix value and no `--max-iterations` is sized from its own seed share by `expansiveBudget` in `frontier-admit.cjs`.
- The floor is the loop default that lineage would otherwise run, `LOOP_DEFAULT_MAX_ITERATIONS`: 7 for review and 10 for research. Every sized lineage is a CLI lineage, because the runner refuses a native lineage before sizing. A lineage dealt no seed node runs at that floor.
- A lineage with a share runs `min(24, max(floor, 2 × perNode × (share + 2)))` iterations, where `perNode` is 4 for review (the canonical four dimensions) and 1 for research, and `share + 2` comes from the default `maxDepth` of 3.
- `expansiveLineageBudgetNotes` writes one stderr line per derived budget and a warning when there are more lineages than open seed nodes.
- The same caps make the run's one budget table. With no `--max-iterations`, an expansive research or review run rewrites the root config's `maxIterations` (`deep-research-config.json` or `deep-review-config.json` under `--base-artifact-dir`) to the largest lineage cap, computed from the full matrix, so an `--only-lineage` rerun writes the same value.
- `writeRootConfigBudget` runs after every refusal and before the orphan mark and any spawn. It writes nothing under `--preview` or with an explicit `--max-iterations`, leaves a missing or unreadable root config alone (the runner never creates one) and keeps every other field.
- It then prints one stderr line after the per-lineage notes, such as `[fanout-run] budget table: a 14, b 12 iterations; root maxIterations 14, the largest lineage cap`. The seed step prints no whole-seed budget for such a run, so this line is the run's budget.

#### Inputs and lineage config

- The workflow hands the research topic, review focus and review target to the runner as files through `--research-topic-file`, `--review-focus-file` and `--review-target-file`, so shell characters in operator text never reach a shell. The inline flags still work, and passing both forms of one flag is refused with a usage error.
- A `cli-claude-code` lineage runs `claude -p` with `--output-format stream-json --verbose`, so its log is one JSON event per line: tool calls with their timestamps.
- The pending-question and quota checks read that log's final answer, the last `result` event's text, so a completion marker or quota phrase quoted inside a tool result does not decide them.
- After a lineage exits, whatever its exit code, the runner writes the lineage block of that lineage's config from the root config: `generation` (the root's), `parentSessionId` (the root's `sessionId`) and `lineageMode: new`.
- A research config nests them under `lineage`, and a review config keeps them flat. Every other field, the lineage's own session id among them, is kept.
- The model writes that config from the workflow template, which knows nothing of the fan-out, so runtimes used to fill these fields differently. When the root config is missing or lacks a `generation` or `sessionId`, nothing is written.

#### Quota recovery

- A lineage that stops on a provider limit recovers instead of ending.
- A `rate_limit` failure, such as a plain 429, retries after 1, 5 then 15 minutes, at most three recoveries an hour, and a printed reset up to six hours out is waited out with the lineage's pool slot freed.
- A `quota` failure marks the lineage's OpenCode Go account in the shared `exhausted.json` file, writes a `quota_account_exhausted` row and moves the lineage once to a separate pool on the same model, writing a `quota_reroute` row.
- Pools come from the config's `quotaPools` or the operator's `quota-pools.json`, and a new lineage starts past any marked account.
- The retry ladder, the hourly cap and the six-hour wait cap are `QUOTA_RETRY_LADDER_MS`, `QUOTA_RECOVERIES_PER_HOUR` and `QUOTA_WAIT_CAP_MS` in `scripts/lib/quota-recovery.cjs`, which `scripts/fanout-pool.cjs` calls through `decideQuotaAction`.
- The pool rules, the pi account folder and the single-dispatch helper are in [Fallback router](features--executor.md#fallback-router).

#### Preview and sandbox

- `--preview` builds every lineage command without writing. It prints the redacted argv (each prompt replaced by its digest), cwd, session id, iterations, frontier scope, the Claude config dir when set and the model, reasoning effort and sandbox mode, then exits before any directory, ledger or store exists.
- In `effective_config`, `sandboxMode` is the mode the command runs. When that differs from the requested mode, the requested one is kept as `sandboxNarrowedFrom` or `sandboxWidenedFrom` (cli-pi runs a `workspace-write` request with its full-access command, so it reads `danger-full-access`).
- `permissionMode` is the value the command passes after `--permission-mode`, or null for a kind that passes none (cli-codex, cli-opencode, cli-pi).
- `sandboxEnforcement` is `preventive` when the executor's own confinement is on, `compensating` when the builder emits a non-OS restriction and otherwise `none`, and `effortApplied` is `flag` or `none`.
- The preview JSON also carries `dry_run_halt`, the `child-spawn` halt event for `step_fanout_spawn` that the workflow prints when a dry run halts there, and `topic_digest`, the SHA-256 of the collapsed research topic, null for review.
- A `cli-mistral-vibe` lineage prints no command, and a matrix the real run would refuse prints that refusal.
- `--sandbox-widening` takes `allow` or `refuse` and defaults to `allow`. Any other value, or the flag with no value, is a usage error.
- Under `refuse`, one preflight over every lineage, run after the config is parsed and before the preview branch and before any lineage directory, ledger row, lock or spawn, refuses a lineage whose command runs wider than the sandbox it asked for: a `cli-pi` `workspace-write` request, which that kind runs through its full-access command, or a `cli-mistral-vibe` request other than `read-only`.
- A `danger-full-access` request is never refused, because no builder runs it wider than that. The message names the lineage, its kind, the requested mode and that the kind rule refused it.
- The preflight decides from the kind and the requested mode alone, never by building the command, so one missing binary, one model outside its allowlist or one unresolvable agent roster cannot abort a refused run and no builder leaves a workspace or probe behind.
- A lineage with `allowSandboxWidening: true` passes, and its `effective_config` carries `sandboxWideningAllowed: true`, which the preview prints and `invocation-metadata.json` keeps.
- `envGrant` narrows one lineage to the credential keys it names, inside the kind filter. A credential key the kind filter would hand the child and the list omits is dropped, while every non-credential key, PATH and the lineage markers among them, is kept so the child still runs.
- It is a lineage config field. `--env-grant` is the single-dispatch flag and is refused here as an unknown flag.
- A listed key the kind filter could never hand the child is refused in the same preflight under either policy, so a grant is never a narrower promise than the caller asked for.
- The `spawned` ledger row carries `env_grant`, the sorted credential key names read from the environment the spawn uses, and no grant id, because a fan-out lineage keeps no executor-audit receipt.
- The preview's `aggregate_budget` carries a `units` legend for its cost numbers. `upper_bound.estimated_cost_units` is the sum of every lineage's `base_cost_units`, one attempt each, and it is the spend the aggregate cap gates on.
- A lineage's `base_cost_units` is its iterations times the cost units per iteration for one attempt, and its own `estimated_cost_units` is `base_cost_units x (retries + 1)`, the worst case if every retry runs, which is reported and never gated.

#### Completion and results

- A lineage counts as fulfilled only when its state log holds at least one iteration, a terminal stop row from this attempt (`terminal_gates` for review, a closeout synthesis row for research, where `synthesis_incomplete` does not count), every iteration row before that terminal row in the file, and no row whose stamp carries an explicit zone stamped more than two minutes after the lineage process ended.
- Iteration stamps are written by the model, so they are never compared with the terminal row's stamp. A `stamped_after_completion` failure names the stamp it judged, as `claims X, committed Y` when the model's claimed time differs from the gateway's commit time.
- A research lineage writes no stop-check row, so its closeout row must also carry a `stopReason` from the frozen lifecycle enum, and a `maxIterationsReached` stop must have recorded as many distinct iterations as the `maxIterations` cap in the lineage's own config.
- The failures are `missing_stop_reason`, `unknown_stop_reason` and `max_iterations_unproven`, which an unreadable cap also yields. Review keeps its gate-row check, and the lenient pre-spawn skip check is unchanged. Otherwise it fails even at exit 0.
- The executor-group `--sandbox-mode` maps to `sandboxMode`. A `cli-claude-code` lineage keeps `workspace-write`, which runs `acceptEdits` and cannot run Bash in `-p` mode, so the runner warns at launch, and if that lineage records nothing its failure names `--sandbox-mode=danger-full-access`.
- Claude's `--permission-mode` is an approval gate, not an OS confinement, so the preview records `sandboxEnforcement` `compensating` for `acceptEdits` and `plan` and `none` for `bypassPermissions`.
- A `cli-opencode` lineage takes the same `workspace-write` default. It runs `--auto` with an inline `OPENCODE_CONFIG_CONTENT` that denies `external_directory`, merged into any inherited value (one that is unparseable or not a JSON object fails the build).
- That stops OpenCode's file tools at the working directory but not Bash, which can still write anywhere, so the preview records `sandboxEnforcement` `compensating`, never `preventive`. `danger-full-access` is plain `--auto` with no deny.
- An explicit `read-only` runs with `--agent build` and an inline `OPENCODE_CONFIG_CONTENT` that denies every action with `*`, then allows only `read`, `grep`, `glob` and `list` and denies `external_directory`, at the top level and on the `build` agent.
- Before dispatch the builder resolves that agent with `opencode debug agents --standalone` and refuses the lineage when any non-read action is left open. That is a tool gate inside OpenCode, recorded as `sandboxEnforcement` `compensating`, not an OS sandbox.
- A fatally failed lineage prints one stderr line at once with its label and failure class.
- Provider ids, URLs and emails are masked in the ledger, stderr, a rotated log and every kept lineage log, which is masked once its lineage settles as succeeded, failed or stopped.
- A rerun rotates the previous raw log to `logs/fanout-lineage.N.out` instead of overwriting it.
- The runner has no settle-time metadata refresh, so a research or review fan-out never rewrites the packet's `description.json` or `graph-metadata.json`, and `--no-metadata-refresh` is refused as an unknown option.
- The stdout summary and `orchestration-summary.json` carry `lineages`, one `{label, status, failure_class, exit_code, rerun_command}` row per lineage. `status` is `succeeded`, `skipped_complete` or `failed`.
- On an `--only-lineage` run the file also gets a row for every other lineage of the matrix, read from its last result in the status ledger with a null `exit_code` when that lineage succeeded, and `total`, `succeeded`, `failed`, `all_failed` and `failure_classes` count over all those rows.
- A lineage that was started or stopped and never settled gets no row. Neither does a succeeded one whose recorded `binding` differs from this run's topic or target, so the merge marks its findings `runner_unreported` instead of trusting them, nor a succeeded one whose folder was archived.
- A failed lineage keeps its row after its folder was archived. A lineage without a `binding` is not judged on its topic. The stdout summary, the exit code and `total_cli_lineages` stay with the lineage that ran.
- A failed lineage's `failure_class` is its class, or `exit` when the failure names none, and its `rerun_command` is the run's own argv, with any earlier `--only-lineage` pair dropped, plus `--only-lineage LABEL`, so the lineage keeps its share of the matrix.
- The runner path in it is absolute, and so are the values of `--base-artifact-dir` and the `*-file` flags (`--research-topic-file`, `--review-focus-file`, `--review-target-file`, `--fanout-config-json-file`). The other arguments stay as given, so run it from the original working directory.
- A succeeded or `skipped_complete` lineage has a null `failure_class` and no rerun command, because a rerun would skip it as finished.
- A failed lineage whose config is `complete` cannot be rerun in place either, so its `rerun_command` is null and a `rerun_note` says to archive its `lineages/<label>/` folder first and names the command to run after.
- Those two carriers also hold `concurrency`, the width block `{configured, observed_peak, mean_in_flight}` the pool builds, and a top-level `preempted` count.
- `preempted` counts preemption events rather than lineages, so a lineage preempted twice in one run counts twice. A stopped run's summary carries `concurrency: {configured}` alone.

### Limits

- A matrix that holds a `native` lineage is refused with exit 3 before any lineage directory or process exists, naming the offending labels: `native fan-out lineages are not supported`.
- `native` stays the single, in-session executor, so the default `native` executor with `--count` greater than 1 is refused the same way, and every fan-out lineage needs a `cli-*` kind.
- A research or review matrix that expands to one lineage is refused with exit 3 before any lineage directory or process exists, unless `--only-lineage` names its label.
- A lineage's stdout is capped at 20 MB. Past it the process group is stopped and the lineage fails with `stdout passed the <n>-byte cap`, even when the child exits 0, and it is not reported as a timeout.
- When the topic or target, or the executor fields in `invocation-metadata.json` (kind, model, effort, tier, requested sandbox, permission and web search, not the executable path or version), differ from this run's, the whole run is refused with exit 3 and reason `finished_lineage_mismatch`, before any spawn, ledger mark or summary write.
- The message names each mismatched lineage and the ways out: this command with `--only-lineage LABEL` for each open lineage it lists when the run is the same, `/deep:research` or `/deep:review` with `--restart` when it is a new one, and this command with `--stop` for a run that is still going.
- One mismatch refuses every lineage, because the merge reads every lineage folder and a partial refusal would mix old results with new ones.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/fanout-run.cjs` | Code | Main entry: CLI arg parsing, per-kind command construction, pool orchestration, stdout capture and salvage call, plus the per-lineage progress heartbeat via `startLineageProgressHeartbeat`, expansive depth via `normalizeDepthMode`, `partitionFrontierNodes`, `writeLineageFrontierStore`, `expansiveLineageBudgets`, `expansiveLineageBudgetNotes` and `writeRootConfigBudget`, per-lineage `DEEP_LOOP_COVERAGE_DB_DIR`, progress-row fields via `readLineageProgressFields`, `--status` via `formatFanoutStatusTable`, `--stop` via `stopLiveFanoutRun`, signal forwarding and `watchBootstrapParent`, plus the lineage block via `readRootLineageValues` and `writeLineageValues` |
| `scripts/frontier-admit.cjs` | Code | `readNodeStore`, `expansiveBudget` and `LOOP_DEFAULT_MAX_ITERATIONS` used for the frontier partition and lineage budgets, and the node counts on each progress row |
| `scripts/fanout-salvage.cjs` | Code | Called post-subprocess for write-failure recovery. `readLineagePassSummary` gives the progress-row iterations, last commit and flagged passes |
| `scripts/lib/cli-guards.cjs` | Code | `readClaudeStreamFinalText`, which the pending-question and quota checks read a claude stream-json log through |
| `scripts/fanout-pool.cjs` | Code | `runCappedPool` for concurrency cap + ledger, reads a `stopped` row as a closed lineage and routes a quota-family failure through `decideQuotaAction` |
| `scripts/lib/quota-recovery.cjs` | Code | `decideQuotaAction` and the recovery constants `QUOTA_RETRY_LADDER_MS`, `QUOTA_RECOVERIES_PER_HOUR` and `QUOTA_WAIT_CAP_MS` |
| `lib/deep-loop/executor-config.ts` | Code | `parseFanoutConfig`, `expandLineages` imported via TSX |
| `lib/deep-loop/lineage-timestamp-window.ts` | Code | Post-attempt completion check, including the research stop-reason evidence |
| `lib/deep-loop/executor-audit.ts` | Code | `EXECUTOR_STATE_ENV_BY_KIND` constants for per-kind state dir naming |
| `tests/unit/fanout-run.vitest.ts` | Test | Native lineage refusal (exit 3, names the lineage, spawns nothing), bad JSON config exits 3, missing required args exits 3, 2-lineage pool creates distinct dirs + ledger + summary, same-kind replica state dirs are distinct |
| `tests/unit/fanout-run.vitest.ts` | Test | Expansive depth groups: `expansive depth frontier` (the round-robin deal, the reuse of the budget step's partition, the per-lineage node store, the `frontier_scope` binding, the recorded partition and `depthMode` propagation) and `per-lineage expansive budget` (the seed-share budget, the loop-default floor for a lineage dealt no seed node, and the refusal of an expansive matrix that holds a native lineage) |
| `tests/unit/fanout-status.vitest.ts` | Test | Progress-row fields, the heartbeat that still beats when they cannot be read, live stdout handed to the output callback with the kept stdout that stops at the cap, and `--status` printing one row per lineage without writing or refusing a directory with no ledger |
| `tests/unit/fanout-stop.vitest.ts` | Test | SIGHUP stops the lineages and exits 129, a SIGKILL of the bootstrap stops them, `--stop` ends a live run from a second process with a rerun per stopped lineage, and leaves a process alone when its lineage is not live in the ledger |
| `tests/unit/fanout-stop-identity.vitest.ts` | Test | `--stop` signals only a pid whose start time matches its `spawned` row, signals an exited leader's newer members and spares an older one, and a runner stopped by a signal spares the same member and leaves a lineage that ignores SIGTERM open under `survivors` |
| `tests/unit/fanout-lineage-config.vitest.ts` | Test | The lineage block written from the root config for research and review, after a non-zero exit too, and left alone without a root config |
| `tests/unit/fanout-claude-stream-json.vitest.ts` | Test | The claude stream-json argv and the pending-question and quota checks reading the final answer |
| `tests/unit/fanout-pool.vitest.ts` | Test | A `stopped` row closes a lineage rather than leaving it to be requeued as an orphan |
| `manual-testing-playbook/fanout/fanout-run-cli-lineage-spawn.md` | Playbook | DLR-025: lineage spawn and isolation, plus the `--status` table and the `--stop` control |
| `manual-testing-playbook/fanout/fanout-expansive-lineage-budget.md` | Playbook | DLR-066: the seed-share lineage budget, the loop-default floor and the stderr budget notes |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/fanout/fanout-run-preview.md` | Playbook | Scenario that names this feature |

### Related

- [Fan-out worker pool](features--fanout-pool.md#fan-out-worker-pool)
- [Fan-out write-failure salvage](features--fanout-merge.md#fan-out-write-failure-salvage)
