---
title: "deep-review: Loop lifecycle, run flow"
description: "Feature catalog for the loop lifecycle category of the deep-review skill."
version: 1.11.24.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "initialization"
  - "create review packet"
  - "review charter setup"
  - "dimension ordering"
  - "fresh review session"
  - "iteration dispatch"
  - "dispatch review iteration"
  - "fresh-context review cycle"
  - "leaf review agent"
  - "focus dimension dispatch"
  - "synthesis"
  - "compile review report"
  - "final review report"
  - "verdict determination"
  - "nine-section report"
  - "memory save"
  - "save review context"
  - "generate-context.js"
  - "review packet continuity"
  - "post-synthesis preservation"
  - "executor selection contract"
  - "parseExecutorConfig"
  - "select review executor"
  - "per-kind flag compatibility"
  - "native cli-opencode dispatch"
  - "fan-out loop dispatch"
  - "fanout dispatch"
  - "step_fanout_spawn"
  - "strongest-restriction verdict"
  - "multi-executor review"
  - "--extend"
  - "--extend=N review"
  - "extend completed review run"
  - "review run_extended"
  - "--extend-minutes review"
---

# deep-review: Loop lifecycle, run flow

[All features](feature-catalog.md) · [Initialization](#initialization) · [Iteration dispatch](#iteration-dispatch) · [Synthesis](#synthesis) · [Memory save](#memory-save) · [Executor selection contract](#executor-selection-contract) · [Fan-out loop dispatch](#fan-out-loop-dispatch) · [Completed-run extension (--extend)](#completed-run-extension---extend)

---

## Initialization

Use this when a review run starts. It turns the requested target into a working `review/` packet and writes the initial packet files the loop depends on.

### How it works

- Classifies the prior state as `fresh`, `resume`, `completed-session` or `invalid-state`.
- Decides whether the run is fresh or resumable and resolves the scope.
- A valid new run creates `review/iterations/`, resolves the target as one of the five target types and writes the canonical packet under `{spec_folder}/review/`.
- Orders the review dimensions and selects the applicable traceability protocols.
- Applies the four-dimension priority order: correctness first, security second, traceability third, maintainability fourth.
- Creates `deep-review-config.json` and seeds the first `deep-review-state.jsonl` config record.
- Creates an empty reducer-owned findings registry.
- Populates `deep-review-strategy.md` with topic, dimensions, files under review, cross-reference status, known context and review boundaries.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` | Document | Describes the 3-layer architecture, packet location, lifecycle modes and required packet files. |
| `references/protocol/loop-protocol.md` | Document | Defines Phase 1 initialization, target resolution, dimension ordering, protocol planning and init outputs. |
| `references/state/state-format.md` | Document | Defines the config file fields, initial JSONL config record, registry shape and file protection rules. |
| `assets/deep-review-strategy.md` | Document | Supplies the strategy sections populated during initialization. |
| `assets/review-mode-contract.yaml` | Config | Declares target types, dimensions, lineage fields, outputs and reducer IO. |
| `manual-testing-playbook/initialization-and-state-setup/fresh-review-initialization-creates-canonical-state-files.md` | Playbook | Exercises the happy-path initialization flow and packet creation. |
| `manual-testing-playbook/initialization-and-state-setup/resume-classification-from-valid-prior-review-state.md` | Playbook | Verifies resume classification from a valid prior packet. |
| `manual-testing-playbook/initialization-and-state-setup/invalid-or-contradictory-review-state-halts-for-repair.md` | Playbook | Confirms contradictory state halts instead of being guessed into shape. |
| `manual-testing-playbook/initialization-and-state-setup/scope-discovery-and-dimension-ordering.md` | Playbook | Checks target resolution, dimension ordering and initial strategy content. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/entry-points-and-modes/confirm-mode-checkpointed-review.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/entry-points-and-modes/auto-mode-deep-review-kickoff.md` | Playbook | Scenario that names this feature |

### Related

- [Iteration dispatch](#iteration-dispatch)

---

## Iteration dispatch

Use this for the steady-state loop body. Each pass reads the packet, summarizes the current state and dispatches the leaf review agent.

### How it works

- Before each dispatch, the loop reads `deep-review-state.jsonl`, `deep-review-findings-registry.json` and `deep-review-strategy.md`.
- It generates a compact state summary with counts, coverage and next-focus data.
- The dispatch prompt carries one focus dimension, one focus file set, applicable traceability protocols and the canonical packet paths.
- `@deep-review` stays leaf-only and read-only against the target under review.
- The agent performs a bounded review pass and writes `review/iterations/iteration-NNN.md`.
- It appends the review iteration record to `deep-review-state.jsonl` and updates strategy sections.
- It optionally emits traceability results and graph events.
- Missing iteration output, missing JSONL fields or missing strategy updates count as iteration failures, not best-effort success.
- The next convergence pass waits for the new iteration file plus the JSONL and strategy updates.

### Source

| File | Type | Role |
|---|---|---|
| `references/protocol/loop-protocol.md` | Document | Defines the read-state, state-summary, dispatch, cross-reference execution, evaluation, claim-adjudication, dashboard and loop-decision steps. |
| `references/state/state-format.md` | Document | Defines the required JSONL fields, iteration file structure, graph-event payloads and traceability-check schema. |
| `SKILL.md` | Document | Declares the fresh-context model, leaf-only constraint, iteration rules and tool-call envelope. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | Runtime workflow surface for dispatch and evaluation, with approval gates in confirm mode. |
| `.skilled/agents/deep-review.md` | Document | Runtime leaf-agent contract for one review cycle. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/review-iteration-reads-state-before-review.md` | Playbook | Verifies that each iteration reads state before auditing. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/review-iteration-writes-findings-jsonl-and-strategy-update.md` | Playbook | Confirms iteration output, JSONL append and strategy mutation happen together. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/cross-reference-verification-detects-misalignment.md` | Playbook | Exercises the traceability-protocol execution path during review. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/graph-events-review.md` | Playbook | Verifies graph event emission from review iterations. |

### Related

- [Initialization](#initialization)
- [Convergence check](features--depth-and-convergence.md#convergence-check)

---

## Synthesis

Use this after the loop stops. It converts the accumulated review packet into the final deliverable and marks the packet complete.

### How it works

- Reads all iteration files and groups duplicate findings by file and root cause.
- Keeps the highest adjudicated severity and preserves the audit trail back to contributing iterations.
- Replays convergence from `deep-review-state.jsonl`, including the coverage vote, traceability status and gate outcomes.
- Builds `review-report.md` on a fixed nine-section contract: executive summary, planning trigger, active finding registry, remediation workstreams, spec seed, plan seed, traceability status, deferred items and audit appendix.
- Routes the verdict to `/speckit:plan` for FAIL or CONDITIONAL and to `/create:changelog` for PASS.
- Sets `hasAdvisories=true` when only P2 remains.

### Source

| File | Type | Role |
|---|---|---|
| `references/protocol/loop-protocol.md` | Document | Defines synthesis deduplication, replay validation, review-report generation, verdict determination and final JSONL emission. |
| `references/state/state-format.md` | Document | Defines the nine report sections, synthesis event payload and active-finding registry expectations. |
| `references/convergence/convergence.md` | Document | Defines the provisional verdict contract and convergence report content reused at synthesis time. |
| `assets/review-mode-contract.yaml` | Config | Declares the report sections, verdict conditions and next-command routing. |
| `manual-testing-playbook/synthesis-save-and-guardrails/review-report-synthesis-has-all-9-sections.md` | Playbook | Verifies the report structure and synthesis output. |
| `manual-testing-playbook/synthesis-save-and-guardrails/review-verdict-determines-post-review-workflow.md` | Playbook | Confirms verdict routing after synthesis. |
| `manual-testing-playbook/synthesis-save-and-guardrails/finding-deduplication-and-registry.md` | Playbook | Exercises synthesis-time deduplication and registry alignment. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/synthesis-save-and-guardrails/zero-iteration-review-report.md` | Playbook | Scenario that names this feature |

### Related

- [Convergence check](features--depth-and-convergence.md#convergence-check)
- [Memory save](#memory-save)

---

## Memory save

Use this after synthesis to hand the completed review context to the continuity system for future recovery.

### How it works

- Runs `generate-context.js` with a JSON payload, the spec folder and `--full-auto` after the review report has been written.
- The skill treats that script as the supported continuity handoff.
- Without `--full-auto` the writer only plans, so the payload carries `recent_action`, `next_safe_action`, `blockers` and `key_files`, the fields a full-auto save writes.
- The save step is not allowed to rewrite the review conclusions or downgrade the packet if continuity persistence has trouble.

### Limits

- If the save step fails, the current `review/` packet remains the ground truth.
- The report, JSONL log, strategy, registry and iteration files stay intact for resume or manual follow-up.
- The failure is a continuity problem rather than a review-integrity problem.

### Source

| File | Type | Role |
|---|---|---|
| `references/protocol/loop-protocol.md` | Document | Defines the save phase, supported script boundary and failure behavior. |
| `SKILL.md` | Document | Requires `generate-context.js` for continuity saves and marks save as a post-loop phase. |
| `assets/review-mode-contract.yaml` | Config | Supplies the canonical packet outputs that must remain intact regardless of save result. |
| `manual-testing-playbook/synthesis-save-and-guardrails/final-synthesis-memory-save-and-guardrail-behavior.md` | Playbook | Verifies post-synthesis continuity save behavior and guardrails. |
| `manual-testing-playbook/manual-testing-playbook.md` | Playbook | Acts as the top-level validation package for the save-and-guardrails category. |

### Related

- [Synthesis](#synthesis)
- [Resource map emission](features--depth-and-convergence.md#resource-map-emission)

---

## Executor selection contract

Use this to decide which executor runs each review iteration, on the native `@deep-review` agent or an external CLI. It centralizes dispatch-branch selection and flag validation. The same loop runs on different model backends without changing the loop logic. An unsupported flag fails fast at config parse time rather than mid-dispatch.

### How it works

#### Entry point and routing

Before each dispatch, the workflow resolves the executor via `parseExecutorConfig` from `runtime//lib/deep-loop/executor-config.ts`. The resolved `config.executor.kind` selects the dispatch branch. Every CLI kind runs through `dispatch-iteration.cjs --executor <kind>`:

| Kind | Dispatch |
|---|---|
| `native` | `@deep-review` agent with model Opus |
| `cli-opencode` | the rendered prompt is passed as the `opencode run` message argument with stdin closed, using `run --standalone -m <model>#<effort> --format json`. `--auto` (auto-approve permissions) is always passed. The executor exposes no sandbox flag. An unset or `workspace-write` sandbox adds an inline `OPENCODE_CONFIG_CONTENT` that denies `external_directory`, which stops OpenCode's file tools at the working directory but does not confine Bash, so Bash can still write anywhere. It also denies the `question` action, so a lineage that stops to ask does not wait on an answer nobody gives. Those denies are the `questionSurface` `permission-config` that `EXECUTOR_ADAPTER_CAPABILITIES` records for the kind. `danger-full-access` adds no deny. An explicit `read-only` runs with `--agent build` and an inline `OPENCODE_CONFIG_CONTENT` that denies every action with `*`, the `question` action included, then allows only `read`, `grep`, `glob` and `list` and denies `external_directory`, at the top level and on the `build` agent. Before dispatch the builder resolves that agent with `opencode debug agents --standalone` and refuses the lineage when any non-read action is left open. That is a tool gate inside OpenCode, recorded as `sandboxEnforcement` `compensating`, not an OS sandbox. Beyond those permission rules, the only containment is the prompt-level "ALLOWED WRITE PATHS"/"BANNED OPERATIONS" contract (model-obeyed, not OS-enforced) plus post-dispatch validation. Review targets must be treated as potentially adversarial content. |
| `cli-claude-code` | `claude -p` with a permission mode resolved from `--sandbox-mode`, as on research: `acceptEdits` when it is unset or `workspace-write`, `plan` when it is `read-only` and `bypassPermissions` when it is `danger-full-access`. The default cannot run Bash in `-p` mode, so a run that must record state through the append gateway needs `--sandbox-mode=danger-full-access`. Every mode also passes `--disallowedTools AskUserQuestion`, so a lineage that stops to ask does not wait on an answer nobody gives. That is the `questionSurface` `deny-flag` the capability record names. It is built by the shared fan-out builder and logs `--output-format stream-json --verbose`. The stream lands in `iterations/iteration-NNN.out`, masked like a fan-out lineage log. An unset model resolves to `CLAUDE_DEFAULT_MODEL`. |
| `cli-codex`, `cli-pi` | the kind's own CLI, started by `dispatch-iteration.cjs` with the rendered prompt. The requested `--sandbox-mode` uses the kind's own read-only or write surface: unset resolves to `workspace-write`. A requested `read-only` is never widened, so an iteration that must write fails at the artifact gate instead of gaining write access. Codex uses its OS sandbox. Pi narrows read-only tool access and leaves write modes unconfined, so a Pi `workspace-write` request is recorded as `sandboxMode` `danger-full-access`, `sandboxWidenedFrom` `workspace-write` and `sandboxEnforcement` `none`. The iteration's receipt and state rows record the same fields in their `executor` record. An unset codex model resolves to the builder's `CODEX_DEFAULT_MODEL`. A missing binary throws an `INPUT_VALIDATION` error before any receipt is written. |
| `cli-mistral-vibe` | `vibe` in print mode, started by `dispatch-iteration.cjs` from the artifact folder through the fan-out builder. Its home takes `config.toml` and the rendered guard hooks from the runtime's own checkout and is removed after the run. `--spec-folder` is required. The model must be the `deepseek-flash` roster alias. A clean exit counts only when `export.json` records exit code 0 and `finished`. |

#### Core behavior

- All branches share three steps: pre-dispatch prompt rendering (`renderPromptPack`), post-dispatch validation (`validateIterationOutputs` asserting iteration file plus JSONL delta plus required fields) and an executor audit append (`appendExecutorAuditToLastRecord`, skipped when kind is `native`).
- On a ledger-backed state log the executor row goes through the append gateway.
- `verify-iteration.cjs` fails a non-native iteration whose state log or lineage metadata names no executor, with `executor_missing`.

#### Configuration

- Per-kind flag compatibility is enforced at config parse time by `EXECUTOR_KIND_FLAG_SUPPORT`. Setting a flag the chosen kind does not support throws `ExecutorConfigError` before any dispatch.
- Cross-CLI delegation (a running executor invoking other CLIs through its shell) is documented design intent.
- Before spawn, every CLI dispatch through `dispatch-iteration.cjs` passes the five-layer recursion guard in `executor-audit.ts` (lineage, stack, ancestry, env, lockfile). It refuses with exit 3 and a `recursion-guard-<layer>` reason.
- `SPECKIT_ALLOW_HOST_SESSION_EXECUTOR=1` lets an operator dispatch from their own CLI session by skipping only the ancestry and env checks. The other three layers still refuse.
- A CLI an executor starts straight from its own shell, outside the dispatch runner, passes no guard.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Code | `parseExecutorConfig`, `EXECUTOR_KIND_FLAG_SUPPORT`, `ExecutorConfigError`. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Code | `validateExecutorDispatchAllowed`, the five-layer recursion guard and the host-session switch. |
| `references/protocol/loop-protocol.md` | Document | Executor Resolution section: per-kind dispatch branches and shared steps. |
| `SKILL.md` | Document | Executor Selection Contract and Cross-CLI Delegation subsections. |
| `manual-testing-playbook/entry-points-and-modes/parameterized-invocation-max-iterations-convergence.md` | Playbook | Exercises parameterized invocation paths that feed executor config. |
| `manual-testing-playbook/command-flow-stress-tests/write-boundary-reducer-owned-files.md` | Playbook | Confirms executor write boundaries against reducer-owned files. |

### Related

- [Resource Map Coverage Gate](features--depth-and-convergence.md#resource-map-coverage-gate)
- [Fan-out loop dispatch](#fan-out-loop-dispatch)

---

## Fan-out loop dispatch

Use this when one review should run on several executors at once. Three YAML steps fan the work out to CLI lineages and merge their findings.

### How it works

When `config.fanout` is present, three YAML steps activate in the review loop. They follow the same structural pattern as the research loop, with one additional review-specific binding.

#### Steps

- `step_resolve_artifact_root` gains a `branch_on: config.fanout_lineage_artifact_dir` branch. When the override is present (set by a lineage subprocess), `artifact_dir` is bound directly.
- When the override is absent (single-executor mode), the `if_absent` branch runs the byte-identical original `resolveArtifactRoot` command, so single-executor runs see zero behavior change.
- `step_fanout_spawn` (`skip_when: config.fanout is absent`) spawns CLI lineages via `fanout-run.cjs` (pool-capped headless subprocesses) with per-lineage isolated artifact dirs.
- Its first sub-step, `step_fanout_scope_discovery`, runs `step_scope_discovery`'s resolve rule once at the root and writes the files to `fanout-review-scope.txt`.
- The next sub-step, `step_fanout_root_config`, writes the root config from `step_create_config`'s template, that scope as `reviewScopeFiles` and the fan-out matrix before any lineage spawns.
- `fanout-run.cjs --review-scope-file` validates the list, binds it in each lineage as `review_scope_file` and writes it into each lineage config, so the terminal scope gate inside every lineage reads the run's scope rather than an empty one.
- When complete, control jumps directly to `phase_synthesis`, skipping `phase_init` and `phase_main_loop`.
- `step_fanout_merge` (`skip_when: config.fanout is absent`) sits at the top of `phase_synthesis`. It calls `fanout-merge.cjs --loop-type review` to produce a consolidated `deep-review-findings-registry.json` using strongest-restriction. Any active P0 across any lineage gives `mergedVerdict=FAIL`.
- The step includes `bind_from_output: {p0_count: active_p0, p1_count: active_p1, p2_count: active_p2}` and binds `p0_count/p1_count/p2_count` from the merged result, so `step_derive_verdict` uses the merged counts from the consolidated registry, not an empty single-executor state log.
- The merged registry also carries `distinctActiveP0`, `distinctActiveP1`, `distinctActiveP2` and `findingIdentities`. The merge's stdout carries `distinct_active_p0` and `distinct_active_p1`.
- Each lineage mints its own finding ids, so one defect filed by four lineages is four rows.
- An identity groups rows that name the same file with titles sharing at least half their content words (`runtime/lib/deep-loop/finding-identity.cjs`).
- The verdict still reads the raw counts. The distinct counts are what a round-over-round progress check compares.

#### Lineage lifecycle

- A lineage that stopped legally, finished synthesis and wrote its report but whose process does not exit is reaped.
- While a lineage runs, the runner checks every 15 seconds that its config is complete, that its state log holds a legal stop and a synthesis row from this attempt and that its report was written in this attempt.
- Once those hold and its artifacts stay unchanged for 120 seconds, the runner ends the process group and runs the usual completion checks.
- The lineage then succeeds with a `lineage_reaped` warning on the status ledger.
- The runner's stdout summary and `orchestration-summary.json` list each lineage as `{label, status, failure_class, exit_code, rerun_command}`.
- After an `--only-lineage` run the file still lists every settled lineage of the matrix, except a succeeded one recorded on another target (whose findings the merge then marks untrusted) and a succeeded one whose folder was archived.
- Only a failed lineage gets a `rerun_command`, the run's own argv with `--only-lineage LABEL`, to run from the original working directory.
- A failed lineage whose config is `complete` gets a null `rerun_command` and a `rerun_note` instead. Archive its folder first.
- A finished lineage is skipped before spawn only when its terminal stop row passes the post-attempt stop-reason check and its recorded `reviewTarget` and executor match this run. `--only-lineage` makes that check for the one lineage it names.
- The runner records the target itself and marks an accepted lineage's config `complete`, so the command that started a stopped run also resumes it.
- The refusal names `--only-lineage LABEL` for each open lineage of the same run and `--restart` for a new target.

#### Command surface and parity

- Fully shipped in `deep-review.yaml`.
- Parity gate: the `if_absent` branch is byte-identical to the original command. `skip_when` guards ensure zero behavioral change for single-executor mode.
- Full vitest suite (197/197) confirms no single-executor regression.
- Command surface: `--executor` (repeatable), `--executors <json>`, `--concurrency N`.
- Verdict note: strongest-restriction means any lineage active P0 or any lineage required gate still failing at its stop gives merged FAIL.

#### Review focus

- An optional `--review-focus "TEXT"` (or a pre-bound `review_focus` answer) carries the operator's focus to every lineage.
- `step_fanout_spawn_cli` writes it to a file with the workflow's file tool and passes that file to `fanout-run.cjs` as `--review-focus-file`, so a quote, backtick or `$()` in it never reaches a shell.
- The runner collapses control characters to spaces, bounds it at 1000 characters and adds a `review_focus:` line to each lineage's setup bindings.
- Each lineage then stores it as `reviewFocus` in its config. The render step adds it under the dimensions of every iteration prompt.
- Without a focus, the lineage prompts are byte-identical to the earlier ones. The iteration prompt differs only by one empty line under the dimensions.

#### Why the binding matters

- The `bind_from_output` binding is review-specific and critical. Without it, `step_derive_verdict` would read zero counts from the base artifact dir's empty state log, producing an incorrect PASS verdict even when lineages found P0 issues.
- The strongest-restriction policy ensures a P0 in any lineage reaches the final verdict.

### Limits

- A lineage whose kind is `native` is refused before any lineage spawns, because OpenCode 2 `run` cannot start the registered `deep/review` command that adapter needed. `native` runs only as the single executor.
- Silence, a stall warning or an idle queue never count as finished.
- One mismatch on a finished lineage refuses the whole run before spawn (exit 3).

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | `step_resolve_artifact_root` (if_present/if_absent), `step_fanout_spawn`, `step_fanout_merge` (with `bind_from_output` for p0/p1/p2 counts), in both execution modes |
| `.skilled/commands/deep/review.md` | Document | `--executor`/`--executors`/`--concurrency` flag docs, strongest-restriction note, fan-out examples |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Code | CLI lineage pool driver called by `step_fanout_spawn_cli` |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Code | Strongest-restriction merger called by `step_fanout_merge` |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` | Test | Pool dispatch + lineage dir isolation |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge.vitest.ts` | Test | Review strongest-restriction (5 tests) + attribution |
| `.skilled/skills/system-deep-loop/runtime/tests/fanout-review-focus.vitest.ts` | Test | Review focus in each lineage's setup bindings and rendered iteration prompt, plus the unchanged no-focus prompt |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/fanout/fan-out-merged-coverage-surfaces.md` | Playbook | Scenario that names this feature |

### Related

- [Executor selection contract](#executor-selection-contract)

---

## Completed-run extension (--extend)

Use this when a finished review needs more rounds. The run reopens in the same session and generation. The prior review report is kept as a snapshot before re-synthesis.

### How it works

#### Lineage and iterations

- The extension uses lineage mode `completed-continue`.
- `--extend=N` reopens a completed review run in the same session and generation and adds `N` iterations. The iteration cap rises by `N` over the prior count.
- The run keeps its `sessionId` and generation and records one `run_extended` ledger event.
- It keeps the prior review report as `review/review-report-v{generation}-r{continuedFromRun}.md` before re-synthesis.

#### Duration budget

- `--extend-minutes=M` sets the same extension's duration budget to the later of the prior budget and the minutes already elapsed since `createdAt`, plus M.
- The new duration budget is `max(prior, elapsed) + M`, because the clock counts time since `createdAt`.
- Without `--extend-minutes`, `M` is the prior budget. A run with no duration budget keeps none.

#### Stop interaction

- Under `stopPolicy: convergence`, an extension with nothing new can stop again at once on `all_dimensions_clean`.
- The extension keeps the stop policy and convergence mode the run was created with. A flag passed beside `--extend` does not change them.
- Create a run you mean to extend with `--convergence-mode=off` or `stopPolicy: max-iterations`.

#### Ledger and reducer routing

- The `run_extended` stem is part of the deep-review ledger schema. The deep-review reducer routes it.
- The schema refuses an event whose `newMaxIterations` is not `continuedFromRun` plus `addedIterations`, the ceiling the extend step derives, since the reducer adopts it as the run's cap.
- `runtime/scripts/reduce-state.cjs` reads the extension through its live lineage modes.

### Limits

- The run must already be complete. An unfinished review continues with `--lineage-mode=resume` instead.
- The extension is refused with fan-out.
- `--extend-minutes=M` is valid only with `--extend`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/review.md` | Document | Flag rows for `--extend` and `--extend-minutes`. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | Lineage handling and the snapshot of the prior review report. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/deep-review-ledger-schema.ts` | Code | Defines the `run_extended` stem and its payload. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-review-reducers/deep-review-reducer.ts` | Code | Routes the `run_extended` stem. |
| `.skilled/skills/system-deep-loop/runtime/lib/legacy-projections/deep-review-state-contract.ts` | Code | Projects `deep_review.run_extended` into the `extended` state-log row with `lineageMode`, `continuedFromRun` and `extension`. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Code | Live lineage modes that read the extension. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-ledger-schema.vitest.ts` | Test | Ledger schema coverage for the review lifecycle event stems. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-reducers.vitest.ts` | Test | `run_extended` group: the projected iteration ceiling rises and the run stays live. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/workflow-restart-lifecycle.vitest.ts` | Test | The `review:` extension case plus the shared fan-out and lock cases. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/entry-points-and-modes/extend-completed-review-run.md` | Playbook | DRV-070: same-session continuation, one `run_extended` event and the report snapshot. |

### Related

- [Initialization](#initialization)
- [Synthesis](#synthesis)
