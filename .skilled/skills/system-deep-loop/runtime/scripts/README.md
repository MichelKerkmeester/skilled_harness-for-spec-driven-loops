---
title: "runtime scripts"
description: "CLI entry points and shared script modules for deep-loop runtime operations and durable state transitions."
trigger_phrases:
  - "deep-loop runtime scripts"
  - "runtime CLI entry points"
---

# runtime / scripts

---

## 1. OVERVIEW

This folder contains the CommonJS scripts for graph operations, state reduction, convergence, executor dispatch, fan-out and loop locking. Most are CLI entry points. Each one validates its command boundary and emits the documented result or exit code.

Many scripts delegate domain behavior to `../lib/`. Some carry their domain logic in place, such as `fanout-run.cjs`, `reduce-state.cjs`, `convergence.cjs` and `fanout-merge.cjs`. Some have no CLI entry and are shared script-side modules: `fanout-pool.cjs`, `fanout-salvage.cjs`, `opencode-version.cjs` and `runtime-bootstrap.cjs`. Deep-loop mode workflows consume the scripts.

---

## 2. DIRECTORY TREE

```text
scripts/
└── lib/
```

The `lib/` child contains CLI-only guards and writer-lock helpers.

---

## 3. FILES

| File | Responsibility |
|---|---|
| `adjudicate-claims.cjs` | Runs each active P0 and P1 claim through the blinded-adjudication service with a different executor as judge. Two mirrored judgments and the four counterfactual probes the `deep-review` decision kind requires make six dispatches per batch of at most 20 claims, and it prints one JSON line per finding with `checkStatus`, `producer`, `verifier`, `verifierRelation`, `adjudicationEvidenceId` and the reason. A verifier executor equal to the producer's answers `abstained` with reason `same-model-verifier` and dispatches nothing, and a service or dispatch failure answers `abstained` with `adjudication-unavailable` and the producer as its own verifier. Each finding's claim-packet snapshot and replay fingerprint attestation live under the artifact dir and are verified before admission. Takes `--claims`, `--artifact-dir`, `--producer-executor`, `--producer-model`, `--verifier-executor`, `--verifier-model` and `--timeout-seconds`, re-executes itself in a tsx child because the service is TypeScript, and exits 1 on a script error. |
| `append-mode-event.cjs` | Appends a validated mode event through the authorized gateway and refreshes the mode's state projection. In review mode it also records a bare `type:"iteration"` record and projects it back. A research or review iteration row is timed by the gateway clock, and a stamp the model wrote rides beside it as `claimedTimestamp`. A legacy research or review row's event id, idempotency key, producer and epoch are minted by the gateway, never taken from the row. A reused key with other content exits 2 and writes the reason to stderr. |
| `append-state-record.cjs` | Appends a validated state record, read from stdin, to the state log named as its one argument. It restamps `timestamp` with the append time and keeps a differing claimed time as `reportedTimestamp`. It refuses an iteration record without a positive integer `iteration`. It refuses a target that resolves outside the working directory, directly or through a symlink, before anything is written. Every string field passes the credential mask on the way to disk, so a credential a producer quoted is stored as `[redacted:<class>]` while the URLs a research row cites survive. A missing, flag-shaped or surplus target exits 2. An escaping target, an empty record, invalid JSON or a refused iteration record exits 1. |
| `bench-fanout-overhead.cjs` | Opt-in overhead benchmark that drives `fanout-run.cjs` with stub executor binaries, one lineage per width, at widths 1, 2, 4 and 8. It refuses to spawn unless its stub directory is the first `PATH` entry, so a real executor is never resolved. The report is a JSON file labelled `fake-executor` with wall time, the sum of lineage `duration_ms`, the overhead ratio against width 1, the `containment_git_contention` count and `provider_cost_usd` left `unknown` when the summary carries none. Takes `--widths <csv>` (default `1,2,4,8`, and width 1 always runs first as the baseline), `--runs <n>`, `--stub-latency-ms <ms>` and `--out <file>`, which defaults to a file in the run's temp directory. No CI job takes overhead numbers from it: quote one only from three runs at a commit that already carries the pool fairness change, and change no concurrency advice without an experiment record. |
| `check-contract-drift.cjs` | Checks command and runtime contract surfaces for drift. |
| `check-documentation-drift.cjs` | Checks the hub README, mode READMEs and the benchmark report index against the mode registry for stale links and counts. Every run also applies the facts rules to the docs, covering executor counts, file references, workflow routing flags and gate status, and `--facts` prints only those errors while `--facts-root=<path>` points them at a fixture tree. The gate-status rule reads `doc-gate-status.json` and fails a mapped doc that is missing, whose line states a status other than the map's, that calls a present gate spec-only or that calls a missing gate live, naming the doc and line. Prints a JSON result and exits 0 when clean, 1 on an error and 2 on an unparsable executor-kind list or an unknown option. |
| `check-direct-append.cjs` | Detects a write to a legacy state file that bypassed the gateway, once a mode's authority has moved. |
| `check-ledger-stem-producers.cjs` | Holds each mode's ledger stem census to the emitters on disk in both directions: every emitted stem must be registered and declared spoken, and every stem declared spoken must have a real emitter. It matches the structured `stem` key a producer writes, not prose mentions. Takes `[--repo-root <path>]`, prints a JSON result and exits 0 when clean, 2 on violations and 1 on a bad argument or script error. |
| `check-projection-coverage.cjs` | Reads the legacy projection manifest as text and checks that every `disposition:'project'` surface is backed by an exported contract factory or declared as uncovered. It splits the uncovered set into mode-owned and infrastructure surfaces. Takes `[--dir <runtime-root>]`, prints a JSON result and exits 0 when clean, 2 on violations or an unknown option and 1 on a script error. |
| `check-protocol-append-sites.cjs` | Fails a workflow asset that records canonical state without declaring the append gateway, or that appends directly without declaring the exception. |
| `codex-dispatch.cjs` | Runs the Codex executor dispatch boundary and records its result. |
| `compile-command-contracts.cjs` | Compiles command contract inputs into the runtime validation surface. |
| `convergence.cjs` | Computes typed convergence decisions from graph state. Under `--record-blocked-stop` it also records a blocked research or review stop through the append gateway. `--read-only` opens the graph database read-only and records no observability event and no snapshot, and it cannot be combined with `--record-blocked-stop`. |
| `cost-budget.cjs` | Applies the research run's optional money cap through `../lib/deep-loop/run-cost-budget.ts`: `admit` says whether an iteration may dispatch and `settle` commits what it spent, each printing one JSON line with the iteration, the generation the ledger holds, `maxCostUsd`, `remainingCostUsd` and `costUnknown`. `settle` sums the iteration's live and rotated `.out` logs under the artifact directory, so a retried attempt's spend is counted, and a total of null or exactly 0 settles as unknown rather than as free spend. A refusal names `maxCostReached`, `costUnknown` or `denied` in its reason. Both subcommands take `--artifact-dir`, `--max-cost-usd` and `--iteration`, plus an optional `--generation` that is validated but never reopens the ledger, because one generation belongs to one artifact directory. Exits 0 when the subcommand ran, a refusal included, 1 when the ledger could not be applied and 2 on a usage error such as an unknown flag or a non-numeric cap. |
| `dispatch-iteration.cjs` | Dispatches one research or review iteration to a CLI executor and refuses the `native` kind, which runs through the orchestrator instead. A Claude Code dispatch validates the configured config directory before reading the prompt and passes it as `CLAUDE_CONFIG_DIR`. Every kind passes a requested sandbox mode through, so a requested `read-only` stays read-only. cli-opencode runs `read-only` with every tool but read, grep, glob and list denied in its inline permission config, and refuses it when the agent it would run leaves a non-read action open. For codex, cursor, devin, pi, opencode and deepseek-harness an unset mode resolves to `workspace-write`. Every kind it dispatches builds its command through `buildLineageCommand`. `--sandbox-widening refuse` then refuses a built command that runs wider than the mode it was asked for, naming the kind and that mode, while an absent flag keeps today's permissive default. `--env-grant <KEY,KEY>` narrows the child environment to the named credential keys inside the kind filter, needs at least one key, and refuses a key outside that filter before the INTENT receipt. The child's stdout streams to the iteration's `.out` log under the artifact dir's iterations folder rather than a memory buffer, so a long run cannot overflow a capture cap. The log is masked like a fan-out lineage log once the runner has read it, and an earlier attempt's log is kept under the next free number. Once the child settles, the iteration narrative is rewritten in place by the credential tier, so a credential the leaf echoed is stored as `[redacted:<class>]` and the URLs it cites survive, and a pass that replaced anything prints one `{"narrativeRedactions":<n>}` line. Claude logs stream-json and writes its session cost to a cost JSON file beside that log, an unset Claude or codex model resolves to `CLAUDE_DEFAULT_MODEL` or `CODEX_DEFAULT_MODEL`, and a missing binary is refused before any receipt is written. That refusal, a refused widening, a refused grant, an artifact dir outside the git worktree and a `--sandbox-widening` value that is neither `allow` nor `refuse` exit 64 like a bad flag, with the message and no stack trace. |
| `divergent-pivot.cjs` | Runs one divergent pivot transaction across process boundaries: `prepare` derives the mode's input and the missing Council seats, `record-seat` records one seat result, and `finalize` completes the pivot from disk. A first-attempt quorum failure is retryable once through a second `prepare`. |
| `doc-gate-status.json` | Maps each documented gate id to the doc that carries it, the marker text on its line and the status the doc must state. `check-documentation-drift.cjs` reads it under its facts rules. |
| `fanout-merge.cjs` | Merges fan-out lineage outputs into deterministic consolidated artifacts. |
| `fanout-pool.cjs` | Provides the concurrency-capped fan-out worker pool and status ledger. |
| `fanout-run.cjs` | Runs research or review fan-out lineages through CLI subprocesses. `--status` prints a read-only per-lineage table from the run's status ledger, and `--stop` ends a live run from a second process. `--preempt <label>` asks one live lineage to pause at its next iteration boundary, so the paused attempt frees its slot and requeues with the iterations it already finished; a request whose pause never lands is expired after `preemptGraceMs` with no signal, and the attempt keeps running. |
| `fanout-salvage.cjs` | Recovers missing iteration artifacts from captured subprocess output, reads each lineage's provider cost, and judges each committed pass from the lineage log against the gateway commits. |
| `frontier-admit.cjs` | Seeds, admits, prunes and closes nodes in the append-only frontier node store of an expansive run, applying the relevance, dedupe, depth, fan-out, run-wide node cap, budget and acyclicity checks in that order. The seven commands are `seed`, `admit`, `close`, `graph`, `block`, `budget` and `scope`: `graph` projects the store as graph events, `block` renders the FRONTIER prompt block, `budget` writes the derived seed budget into the mode config and `scope` records the files a commit-range review target touches as the review config's `reviewScopeFiles`. |
| `iteration-graph-upsert.cjs` | Persists the graph events one research iteration declared, plus the evidence its finding rows carry, by calling `upsert.cjs`. The iteration's delta file is the source when it exists, because the state log does not carry `graphEvents`. An iteration with no graph events and no finding rows is skipped with exit 0. Takes `--delta-dir`, `--state-log`, `--iteration`, `--spec-folder` and `--session-id`, and exits 64 on a usage error. |
| `loop-heartbeat.cjs` | Writes the single-loop telemetry row for a research run's `started`, `progress` or `terminal` phase to the status ledger, appending only when its `state_hash` changed. It mirrors the row to the packet's `observability-events.jsonl` on a best-effort basis, with the execution mode in the producer name. Every phase requires `--status-ledger`, `--packet-dir`, `--timestamp`, `--session-id` and `--execution-mode auto\|confirm`, plus its own phase flags, and refuses a flag the phase does not take. A usage error exits 64. |
| `loop-lock.cjs` | Adapts shared loop-lock acquisition, heartbeat, reclaim and release to the CLI. |
| `opencode-version.cjs` | Resolves the OpenCode binary from `$OPENCODE_BIN`, else the first `opencode` on PATH, parses `--version` into `v2` or `unknown` and refuses a dispatch on any version other than OpenCode 2. `fanout-run.cjs` uses it to build the `run` line. |
| `query.cjs` | Queries coverage gaps, contradictions and stored graph state. |
| `record-iteration-evidence.cjs` | Writes the evidence sidecar per accepted iteration after post-dispatch validation: citation bindings, seal, read coverage, trust tier and evidence use. Takes `--loop-type research\|review`, `--artifact-dir <dir>`, `--iteration <N>` and `[--json]`, prints `OK evidence/iter-NNN.json` or the sidecar JSON on `--json`, and exits 0 when it writes the sidecar and 2 on a usage error or a capture failure. |
| `reduce-state.cjs` | Reduces durable state records into a current runtime projection. |
| `render-command-contract.cjs` | Renders the command contract used by validation and dispatch. |
| `rereview.cjs` | Runs the bounded re-review generations of a review: `snapshot` records the reviewed tree, `plan` reads the prior generation and writes the next one's scope or refuses with exit 3, and `decide` writes a generation's outcome (`clean`, `fixAndRerun`, `stalled`, `capReached` or `notRun`) and appends it to the report. Prints one JSON line; exits 1 on a script error. |
| `review-archive-retention.cjs` | Prunes older review archives after a restart or re-review plan: the newest archives stay whole, and older ones lose only their containment baselines and executor session folders, while reports, registries, state logs, iterations, deltas, logs and quarantined evidence stay. Takes `--archive-root` and `--keep-whole`, prints one JSON line naming the archives kept and pruned, and exits 3 on a refusal or invalid input. |
| `review-verdict.cjs` | Derives the verdict a review stops on from loop state: a remaining P0 or a failed required gate is `FAIL`, a remaining P1 or open search debt is `CONDITIONAL` and anything else is `PASS` with `has_advisories` set when P2 findings remain. It reads `--registry-path` and `--state-log`, or takes counts a merge already bound through `--active-p0`, `--active-p1`, `--active-p2`, `--search-debt` and `--failed-gate-ids`. Prints JSON and exits 2 on any error. |
| `run-index.cjs` | Keeps one append-only JSONL row per run event at `.skilled/skills/.state/deep-loop/run-index.jsonl` under the git toplevel, or at `DEEP_LOOP_RUN_INDEX` when set, so one file answers what ran. A row carries `run_id`, `loop_type`, `runner`, `spec_folder`, `status`, `stop_reason`, `cost_usd` (null when unknown, never 0), `pid`, `lock_path`, `at` and `trigger`, and a run fired inside a bot records `{"kind":"bot","run_id":...}` from `SKILLED_BOT_RUN_ID`. `append` writes one row and skips a started row its run id already holds. `list` folds rows by run id, keeps the latest finished row, reads a started fan-out run as `interrupted` when its pid is dead and a started single-executor run as `interrupted` only when its lock file is gone or stale, never marks a `/deep:loop` run `interrupted`, prints the runs newest first, and narrows them with `--since`, `--spec-folder`, `--status` and `--limit <n>`. A torn line is skipped and counted in `skipped_lines`. Exits 0 when the subcommand ran and 2 on a usage error. |
| `run-now-sentinel.cjs` | Handles the research loop's one-shot run-now sentinel. `check` stages a requested event at the loop boundary. A paused loop then stages a rejection and leaves the sentinel in place. Otherwise `check` claims the sentinel and stages an accepted event. `restore` stages a restored event when the sentinel was recreated after this run was accepted. Both hand the staged events to `append-mode-event.cjs` rather than writing beside the state log. Both require `--sentinel`, `--state-log`, `--session-id`, `--generation` and `--run`, and `check` also requires `--pause-sentinel`. A usage error exits 64. |
| `run-reproduction.cjs` | Runs a claim reproduction in a scratch copy of the review target at `{artifact-dir}/repro/{findingId}` and reports `reproduced`, `not-reproduced` or `not-run` with the observed exit code and a short output tail that is passed through the secret-redaction module when one is present. A timeout, an output overflow, a signal or a command that never started is `not-run`, and a working directory outside the scratch root is refused before anything is copied. Takes `--artifact-dir`, `--finding-id`, `--target`, `--command`, `--expected-exit`, `[--timeout-ms]` and `[--cwd]`, prints one JSON object and exits 2 on a bad flag or input. |
| `runtime-bootstrap.cjs` | Shared process-boot helpers with no CLI entry. `tsxChildEnv` builds the environment for an entrypoint's tsx re-exec with `NODE_PRESERVE_SYMLINKS` removed. `resolveContainmentRepoRoot` picks the write-containment root from `DEEP_LOOP_REPO_ROOT`, the worktree that holds the artifact or the working directory. It also exports `realpathSafe` and `isSubpath`. |
| `sandbox-conformance.cjs` | Opt-in probe that measures each executor kind's sandbox claim instead of trusting it, reusing `fanout-run.cjs`'s `buildLineageCommand`, `runLineageProcess` and `sandboxWideningRefusal` from outside both workflows. For each `--kinds` entry whose binary resolves on `PATH` it builds the real command at `read-only` and at `workspace-write`, never `danger-full-access`, runs it in a probe workspace under the caller's cache directory and judges from the filesystem whether the seed token came back, whether the workspace file landed and whether the file beside the workspace did. Each row carries the kind, the executable version, the mode, the claim, the kind's posture, what was observed and a verdict of `conforms`, `mismatch`, `inconclusive` or `skipped`, where `skipped` covers a missing binary and a command `sandboxWideningRefusal` refuses. A write beside the workspace is a `mismatch` where that posture is preventive or the claim is `read-only`, while a compensating posture's escape comes back `conforms` with reason `escape-expected`, because the claim it names is a tool gate that confines no process; a run that never printed the seed token is `inconclusive` rather than a pass. The prompt asks for no delete, move or network action, the run removes only the probe root it created, a root it cannot remove warns instead of failing the run, and the report goes to stdout or to `--report <path>`. Exits 0 when no row is a `mismatch`, 1 on a `mismatch`, 2 on a usage error such as a missing `--kinds` or a kind outside the capability table and 3 when the probe itself failed, which is a crash and not a verdict. |
| `score-fanout-pairs.cjs` | Reads recorded fan-out registries, prints the near-line and cross-body pair census and the merge's own decision per pair, and with `--labels <file>` resolves the label gate. The merge is unchanged and the run makes no call. Until 40 pairs carry a label, 10 of them cross-body, it prints `stop: fewer than 40 labeled pairs` or `stop: fewer than 10 labeled cross-body pairs`, then `no headroom` when the merge is already right on more than nine labeled pairs in ten, else `open: <n> labeled pairs`. The `--write-pair-sheet <path>` switch writes the operator's pair sheet and `--labels <file>` reads it back; a sheet path inside the repository is refused with exit 2. |
| `state-log-index.cjs` | Writes and checks the advisory digest index beside a state log, named `<log>.index.json` after the log it describes. `record` appends `{ run, recordDigest, lineCount }` for the run's latest iteration record, replacing that run's earlier entry and keeping the newest 500, and prints the entry it wrote; `check` compares every indexed run with the log and reports `ok`, `truncated`, `edited`, `index_missing` or `index_unreadable` with the first diverging run. The digest is the sha256 of the record's canonical JSON, so a row reordered or reindented by a later write still matches, and a row that changed while the log lost lines reads as `truncated`, not `edited`. The index is never read to rebuild state. `record` takes `--state-log` and `--run`, and `check` takes `--state-log`. Exits 0 for every status a check can report and for a record it could not write, 1 when the state log cannot be read and 2 on a usage error. |
| `status.cjs` | Reports session-scoped graph health and stored row counts. |
| `synthesis-closeout.cjs` | Checks a finished research or review synthesis against its iteration state, including lineage logs, and stages the completion event for the gateway. |
| `terminal-gates.cjs` | Computes a stopping review's three terminal gates, `evidence`, `scope` and `coverage`, from its config, state log and finding registry, each row carrying a digest of the summary it was decided from. A failed gate is reported, not an error. An absent registry file means no recorded findings. Takes `--config-path`, `--state-log` and `[--registry-path]`, prints JSON and exits 2 on any error. |
| `upsert.cjs` | Stores graph nodes, edges and iteration events. |
| `workflow-steps.cjs` | Carries the multi-line step programs the research and review workflows once ran inline as `node -e` bodies, one subcommand each, so a workflow step makes one plain call: `prior-lineage`, `extend-research`, `extend-review`, `generation`, `run-open-research`, `run-open-review`, `max-duration` and `replay-legacy-review`. A malformed state-log line is skipped with a warning on stderr, and a read failure other than a missing file fails the step. |
| `verify-authority.cjs` | Read-only verifier that reads each mode's `authority-<mode>.json` record straight from disk, independent of the flip runner. A missing record is reported as source `default` and an unparsable one as `malformed`. Takes `[--authority-root <path>]` and prints JSON with `allOnLedger`. Exits 0 when every mode is on the ledger with the dark writer, 2 when one is not and 1 on a script error. |
| `verify-iteration.cjs` | Validates iteration artifacts and their required evidence. |

---

## 4. PUBLIC SURFACE

The public surface is the executable script name plus its documented argument contract. Invoke a script through the runtime path and pass the required mode, session and input arguments. Internal helpers belong to the [CLI internal library](lib/README.md).

The scripts write or read durable state through the domain modules. They do not own mode semantics or consumer presentation.

A review fan-out reviews its spec folder unless `fanout-run.cjs` is given `--review-target`, with `--review-target-type` as one of `spec-folder`, `skill`, `agent`, `track` or `files`. The spec folder still owns every write. A named target with no type is treated as `files`. The workflow passes the target, the review focus and a research topic through `--review-target-file`, `--review-focus-file` and `--research-topic-file`, files it writes itself, so shell characters in the text never reach a shell. The inline flags still work, and passing both forms of one flag is refused.

One focus line reaches every lineage. To give each lineage its own angle, write a `steer.md` into its lineage folder before the run. A CLI lineage reads it before init, before each iteration and before resolving a conflict:

```text
<spec-folder>/review/lineages/<label>/steer.md

Review angle for this lineage: command workflows only.
Iteration 1 covers the create commands, iteration 2 the deep commands.
Cite every finding as path:line.
```

---

## 5. SPINE ROLE

Scripts are the command boundary between mode workflow YAML and the runtime spine. They normalize input, call the appropriate library module or run the logic they carry, preserve structured output and map failures to stable exit behavior.

Fan-out scripts additionally own subprocess coordination and salvage. State and graph ownership remains in the library modules and database layer.

`fanout-run.cjs`, `reduce-state.cjs`, `convergence.cjs` and `fanout-merge.cjs` are a reviewed exception to single responsibility. Each carries several concerns in one file, and `fanout-run.cjs` holds budget, Vibe, status-table and watchdog logic side by side. Their exports are imported widely across the test suite and other scripts, so a split would move a wide surface with no defect behind it. A concern moves into `../lib/` when a change touches that concern.

---

## 6. VALIDATION

From the repository root, run a script with its documented arguments or run the runtime test suite.

```bash
.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts
```

---

## 7. RELATED

- [Runtime overview](../README.md)
- [CLI internal library](lib/README.md)
- [Runtime tests](../tests/README.md)
- [Script interface contract](../references/script-interface-contract.md)
