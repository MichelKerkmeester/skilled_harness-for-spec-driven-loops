---
title: "deep-review: LOOP LIFECYCLE"
description: "Feature catalog for the LOOP LIFECYCLE category of the deep-review skill."
version: 1.11.20.0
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

# deep-review: LOOP LIFECYCLE

These entries cover the end-to-end review loop from spec-folder initialization through dispatch, stop evaluation, synthesis, and continuity save.

## Initialization

Creates the canonical review packet and seeds the first review charter.

Creates the canonical deep-review packet and seeds the first review charter.

This phase turns a requested review target into a working `review/` packet. It decides whether the run is fresh or resumable, resolves scope, orders review dimensions, selects applicable traceability protocols, and writes the initial packet files the loop depends on.

### How It Works

Initialization begins by classifying the prior state as `fresh`, `resume`, `completed-session`, or `invalid-state`. A valid new run creates `review/iterations/`, resolves the target according to one of the five target types, and writes the canonical packet under `{spec_folder}/review/`.

The initializer also applies the live four-dimension priority order: correctness first, security second, traceability third, maintainability fourth. It creates `deep-review-config.json`, seeds the first `deep-review-state.jsonl` config record, creates an empty reducer-owned findings registry, and populates `deep-review-strategy.md` with topic, dimensions, files under review, cross-reference status, known context, and review boundaries.

### Implementation

| File | Layer | Role |
|---|---|---|
| `SKILL.md` | Skill contract | Describes the 3-layer architecture, packet location, lifecycle modes, and required packet files. |
| `references/protocol/loop-protocol.md` | Protocol | Defines Phase 1 initialization, target resolution, dimension ordering, protocol planning, and init outputs. |
| `references/state/state-format.md` | Schema | Defines the config file fields, initial JSONL config record, registry shape, and file protection rules. |
| `assets/deep-review-strategy.md` | Template | Supplies the strategy sections populated during initialization. |
| `assets/review-mode-contract.yaml` | Contract | Declares target types, dimensions, lineage fields, outputs, and reducer IO. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/initialization-and-state-setup/fresh-review-initialization-creates-canonical-state-files.md` | Manual playbook | Exercises the happy-path initialization flow and packet creation. |
| `manual-testing-playbook/initialization-and-state-setup/resume-classification-from-valid-prior-review-state.md` | Manual playbook | Verifies resume classification from a valid prior packet. |
| `manual-testing-playbook/initialization-and-state-setup/invalid-or-contradictory-review-state-halts-for-repair.md` | Manual playbook | Confirms contradictory state halts instead of being guessed into shape. |
| `manual-testing-playbook/initialization-and-state-setup/scope-discovery-and-dimension-ordering.md` | Manual playbook | Checks target resolution, dimension ordering, and initial strategy content. |

### Related

- Primary sources: `SKILL.md`, `references/protocol/loop-protocol.md`, `references/state/state-format.md`, `assets/deep-review-strategy.md`, `assets/review-mode-contract.yaml`
- [Iteration dispatch](#iteration-dispatch)

## Iteration dispatch

Runs one fresh-context review cycle against the current focus.

Runs one fresh-context review cycle against the current focus dimension and file set.

This phase is the steady-state loop body. It reads the packet, summarizes the current state, dispatches the leaf review agent, and requires a new iteration file plus JSONL and strategy updates before the next convergence pass can proceed.

### How It Works

Before each dispatch, the loop reads `deep-review-state.jsonl`, `deep-review-findings-registry.json`, and `deep-review-strategy.md`, then generates a compact state summary with counts, coverage, and next-focus data. The dispatch prompt carries one focus dimension, one focus file set, applicable traceability protocols, and the canonical packet paths.

`@deep-review` stays leaf-only and read-only against the target under review. The agent is expected to perform a bounded review pass, write `review/iterations/iteration-NNN.md`, append the review iteration record to `deep-review-state.jsonl`, update strategy sections, and optionally emit traceability results and graph events. The workflow treats missing iteration output, missing JSONL fields, or missing strategy updates as iteration failures rather than best-effort success.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/protocol/loop-protocol.md` | Protocol | Defines the read-state, state-summary, dispatch, cross-reference execution, evaluation, claim-adjudication, dashboard, and loop-decision steps. |
| `references/state/state-format.md` | Schema | Defines the required JSONL fields, iteration file structure, graph-event payloads, and traceability-check schema. |
| `SKILL.md` | Skill contract | Declares the fresh-context model, leaf-only constraint, iteration rules, and tool-call envelope. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Workflow | Runtime workflow surface for dispatch and evaluation, with approval gates in confirm mode. |
| `.skilled/agents/deep-review.md` | Agent | Runtime leaf-agent contract for one review cycle. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/iteration-execution-and-state-discipline/review-iteration-reads-state-before-review.md` | Manual playbook | Verifies that each iteration reads state before auditing. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/review-iteration-writes-findings-jsonl-and-strategy-update.md` | Manual playbook | Confirms iteration output, JSONL append, and strategy mutation happen together. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/cross-reference-verification-detects-misalignment.md` | Manual playbook | Exercises the traceability-protocol execution path during review. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/graph-events-review.md` | Manual playbook | Verifies graph event emission from review iterations. |

### Related

- Primary sources: `references/protocol/loop-protocol.md`, `references/state/state-format.md`, `SKILL.md`, `.skilled/commands/deep/assets/deep-review.yaml`
- [Initialization](#initialization)
- [Convergence check](feature-catalog-loop-lifecycle-depth-and-convergence.md#convergence-check)

## Synthesis

Compiles iteration output into the final review report and terminal state.

Compiles iteration output into the final review report, verdict, and terminal state.

This phase converts the accumulated review packet into a final deliverable. It consolidates findings, replays the stop decision from stored state, writes the nine-section review report, and marks the packet complete.

### How It Works

Synthesis reads all iteration files, groups duplicate findings by file and root cause, keeps the highest adjudicated severity, and preserves the audit trail back to contributing iterations. It then replays convergence from `deep-review-state.jsonl`, including the coverage vote, traceability status, and gate outcomes, before building `review-report.md`.

The final report follows a fixed nine-section contract covering the executive summary, planning trigger, active finding registry, remediation workstreams, spec seed, plan seed, traceability status, deferred items, and audit appendix. Verdict routing is fixed as FAIL or CONDITIONAL to `/speckit:plan`, or PASS to `/create:changelog`, with `hasAdvisories=true` when only P2 remains.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/protocol/loop-protocol.md` | Protocol | Defines synthesis deduplication, replay validation, review-report generation, verdict determination, and final JSONL emission. |
| `references/state/state-format.md` | Schema | Defines the nine report sections, synthesis event payload, and active-finding registry expectations. |
| `references/convergence/convergence.md` | Protocol | Defines the provisional verdict contract and convergence report content reused at synthesis time. |
| `assets/review-mode-contract.yaml` | Contract | Declares the report sections, verdict conditions, and next-command routing. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/synthesis-save-and-guardrails/review-report-synthesis-has-all-9-sections.md` | Manual playbook | Verifies the report structure and synthesis output. |
| `manual-testing-playbook/synthesis-save-and-guardrails/review-verdict-determines-post-review-workflow.md` | Manual playbook | Confirms verdict routing after synthesis. |
| `manual-testing-playbook/synthesis-save-and-guardrails/finding-deduplication-and-registry.md` | Manual playbook | Exercises synthesis-time deduplication and registry alignment. |

### Related

- Primary sources: `references/protocol/loop-protocol.md`, `references/state/state-format.md`, `references/convergence/convergence.md`, `assets/review-mode-contract.yaml`
- [Convergence check](feature-catalog-loop-lifecycle-depth-and-convergence.md#convergence-check)
- [Memory save](#memory-save)

## Memory save

Preserves the completed review context for future recovery.

Preserves the completed review packet for future recovery without making it part of the verdict path.

This is the final lifecycle phase after synthesis. It hands the completed review context to the continuity system while keeping the on-disk review packet authoritative if the save step fails.

### How It Works

The save step is intentionally narrow. It runs `generate-context.js` with a JSON payload, the spec folder and `--full-auto` after the review report has already been written, and the skill treats that script as the supported continuity handoff. Without `--full-auto` the writer only plans, so the payload carries `recent_action`, `next_safe_action`, `blockers` and `key_files`, the fields a full-auto save writes. The save step is not allowed to rewrite the review conclusions or downgrade the packet if continuity persistence has trouble.

If the save step fails, the current `review/` packet remains the ground truth. The report, JSONL log, strategy, registry, and iteration files stay intact for resume or manual follow-up, so the failure is a continuity problem rather than a review-integrity problem.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/protocol/loop-protocol.md` | Protocol | Defines the save phase, supported script boundary, and failure behavior. |
| `SKILL.md` | Skill contract | Requires `generate-context.js` for continuity saves and marks save as a post-loop phase. |
| `assets/review-mode-contract.yaml` | Contract | Supplies the canonical packet outputs that must remain intact regardless of save result. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/synthesis-save-and-guardrails/final-synthesis-memory-save-and-guardrail-behavior.md` | Manual playbook | Verifies post-synthesis continuity save behavior and guardrails. |
| `manual-testing-playbook/manual-testing-playbook.md` | Manual playbook | Acts as the top-level validation package for the save-and-guardrails category. |

### Related

- Primary sources: `references/protocol/loop-protocol.md`, `SKILL.md`, `assets/review-mode-contract.yaml`
- [Synthesis](#synthesis)
- [Resource map emission](feature-catalog-loop-lifecycle-depth-and-convergence.md#resource-map-emission)

## Executor selection contract

Resolves which executor runs each iteration and enforces per-kind flag compatibility before dispatch.

Decides whether a review iteration runs on the native `@deep-review` agent or is dispatched to an external CLI, and guarantees the chosen executor only receives flags it actually supports.

The contract lets the same review loop run on different model backends without changing the loop logic. It centralizes dispatch-branch selection and flag validation so an unsupported flag fails fast at config parse time rather than mid-dispatch.

### How It Works

#### Entry Point & Routing

Before each dispatch, the workflow resolves the executor via `parseExecutorConfig` from `runtime//lib/deep-loop/executor-config.ts`. The resolved `config.executor.kind` selects the dispatch branch. Every CLI kind runs through `dispatch-iteration.cjs --executor <kind>`:

| Kind | Dispatch |
|---|---|
| `native` | `@deep-review` agent with model Opus |
| `cli-opencode` | the rendered prompt is passed as the `opencode run` message argument with stdin closed, using `run --standalone -m <model>#<effort> --format json`. `--auto` (auto-approve permissions) is always passed. The executor exposes no sandbox flag. An unset or `workspace-write` sandbox adds an inline `OPENCODE_CONFIG_CONTENT` that denies `external_directory`, which stops OpenCode's file tools at the working directory but does not confine Bash, so Bash can still write anywhere, and denies the `question` action, so a lineage that stops to ask does not wait on an answer nobody gives. Those denies are the `questionSurface` `permission-config` that `EXECUTOR_ADAPTER_CAPABILITIES` records for the kind. `danger-full-access` adds no deny. An explicit `read-only` runs with `--agent build` and an inline `OPENCODE_CONFIG_CONTENT` that denies every action with `*`, the `question` action included, then allows only `read`, `grep`, `glob` and `list` and denies `external_directory`, at the top level and on the `build` agent. Before dispatch the builder resolves that agent with `opencode debug agents --standalone` and refuses the lineage when any non-read action is left open. That is a tool gate inside OpenCode, recorded as `sandboxEnforcement` `compensating`, not an OS sandbox. Beyond those permission rules, the only containment is the prompt-level "ALLOWED WRITE PATHS"/"BANNED OPERATIONS" contract (model-obeyed, not OS-enforced) plus post-dispatch validation. Review targets must be treated as potentially adversarial content. |
| `cli-claude-code` | `claude -p` with a permission mode resolved from `--sandbox-mode`, as on research: `acceptEdits` when it is unset or `workspace-write`, `plan` when it is `read-only`, and `bypassPermissions` when it is `danger-full-access`. The default cannot run Bash in `-p` mode, so a run that must record state through the append gateway needs `--sandbox-mode=danger-full-access`. Every mode also passes `--disallowedTools AskUserQuestion`, so a lineage that stops to ask does not wait on an answer nobody gives, and that is the `questionSurface` `deny-flag` the capability record names. It is built by the shared fan-out builder, logs `--output-format stream-json --verbose`, and the stream lands in `iterations/iteration-NNN.out`, masked like a fan-out lineage log; an unset model resolves to `CLAUDE_DEFAULT_MODEL`. |
| `cli-codex`, `cli-pi` | the kind's own CLI, started by `dispatch-iteration.cjs` with the rendered prompt. The requested `--sandbox-mode` uses the kind's own read-only or write surface: unset resolves to `workspace-write`, and a requested `read-only` is never widened, so an iteration that must write fails at the artifact gate instead of gaining write access. Codex uses its OS sandbox. Pi narrows read-only tool access and leaves write modes unconfined, so a Pi `workspace-write` request is recorded as `sandboxMode` `danger-full-access`, `sandboxWidenedFrom` `workspace-write` and `sandboxEnforcement` `none`. The iteration's receipt and state rows record the same fields in their `executor` record. An unset codex model resolves to the builder's `CODEX_DEFAULT_MODEL`, and a missing binary throws an `INPUT_VALIDATION` error before any receipt is written |
| `cli-mistral-vibe` | `vibe` in print mode, started by `dispatch-iteration.cjs` from the artifact folder through the fan-out builder. Its home takes `config.toml` and the rendered guard hooks from the runtime's own checkout and is removed after the run. `--spec-folder` is required, the model must be the `deepseek-flash` roster alias, and a clean exit counts only when `export.json` records exit code 0 and `finished` |

#### Core Behavior

All branches share three steps: pre-dispatch prompt rendering (`renderPromptPack`), post-dispatch validation (`validateIterationOutputs` asserting iteration file plus JSONL delta plus required fields), and an executor audit append (`appendExecutorAuditToLastRecord`, skipped when kind is `native`). On a ledger-backed state log the executor row goes through the append gateway. `verify-iteration.cjs` then fails a non-native iteration whose state log or lineage metadata names no executor, with `executor_missing`.

#### Configuration

Per-kind flag compatibility is enforced at config parse time by `EXECUTOR_KIND_FLAG_SUPPORT`. Setting a flag the chosen kind does not support throws `ExecutorConfigError` before any dispatch. Cross-CLI delegation (a running executor invoking other CLIs through its shell) is documented design intent. Before spawn, every CLI dispatch through `dispatch-iteration.cjs` passes the five-layer recursion guard in `executor-audit.ts` (lineage, stack, ancestry, env, lockfile), which refuses with exit 3 and a `recursion-guard-<layer>` reason. `SPECKIT_ALLOW_HOST_SESSION_EXECUTOR=1` lets an operator dispatch from their own CLI session by skipping only the ancestry and env checks; the other three layers still refuse. A CLI an executor starts straight from its own shell, outside the dispatch runner, passes no guard.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Runtime | `parseExecutorConfig`, `EXECUTOR_KIND_FLAG_SUPPORT`, `ExecutorConfigError`. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Runtime | `validateExecutorDispatchAllowed`, the five-layer recursion guard and the host-session switch. |
| `references/protocol/loop-protocol.md` | Protocol | Executor Resolution section: per-kind dispatch branches and shared steps. |
| `SKILL.md` | Skill contract | Executor Selection Contract and Cross-CLI Delegation subsections. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/entry-points-and-modes/parameterized-invocation-max-iterations-convergence.md` | Manual playbook | Exercises parameterized invocation paths that feed executor config. |
| `manual-testing-playbook/command-flow-stress-tests/write-boundary-reducer-owned-files.md` | Manual playbook | Confirms executor write boundaries against reducer-owned files. |

### Related

- Primary sources: `references/protocol/loop-protocol.md`, `SKILL.md`, `runtime//lib/deep-loop/executor-config.ts`
- [Resource Map Coverage Gate](feature-catalog-loop-lifecycle-depth-and-convergence.md#resource-map-coverage-gate)
- [Fan-out loop dispatch](#fan-out-loop-dispatch)

## Fan-out loop dispatch

Opt-in fan-out dispatch layer: `step_resolve_artifact_root` artifact-dir override branch, `step_fanout_spawn` (CLI pool only; a native lineage is refused), and `step_fanout_merge` with strongest-restriction verdict binding at the top of `phase_synthesis`. Single-executor path is byte-identical to pre-change behavior.

When `config.fanout` is present, three new YAML steps activate in the review loop — the
same structural pattern as the research loop, with one additional review-specific binding.

**`step_resolve_artifact_root`** gains a `branch_on: config.fanout_lineage_artifact_dir`
branch. When the override is present (set by a lineage subprocess), `artifact_dir` is bound
directly. When absent (single-executor mode), the `if_absent` branch runs the byte-identical
original `resolveArtifactRoot` command — zero behavior change for single-executor runs.

**`step_fanout_spawn`** (`skip_when: config.fanout is absent`) spawns CLI lineages via
`fanout-run.cjs` (pool-capped headless subprocesses) with per-lineage isolated artifact dirs.
Its first sub-step, `step_fanout_scope_discovery`, runs `step_scope_discovery`'s resolve rule once
at the root and writes the files to `fanout-review-scope.txt`. The next, `step_fanout_root_config`,
writes the root config from `step_create_config`'s template, that scope as `reviewScopeFiles` and
the fan-out matrix before any lineage spawns. `fanout-run.cjs --review-scope-file` validates the
list, binds it in each lineage as `review_scope_file` and writes it into each lineage config, so
the terminal scope gate inside every lineage reads the run's scope rather than an empty one. A lineage whose kind is `native` is
refused before any lineage spawns, because OpenCode 2 `run` cannot start the registered
`deep/review` command that adapter needed; `native` runs only as the single executor. When
complete, control jumps directly to `phase_synthesis`, skipping `phase_init` and `phase_main_loop`.

A lineage that stopped legally, finished synthesis and wrote its report but whose process does
not exit is reaped. While a lineage runs, the runner checks every 15 seconds that its config is
complete, its state log holds a legal stop and a synthesis row from this attempt, and its report
was written in this attempt. Once those hold and its artifacts stay unchanged for 120 seconds,
the runner ends the process group, then runs the usual completion checks, so the lineage
succeeds with a `lineage_reaped` warning on the status ledger. Silence, a stall warning or an
idle queue never count as finished.

**`step_fanout_merge`** (`skip_when: config.fanout is absent`) sits at the top of
`phase_synthesis`. It calls `fanout-merge.cjs --loop-type review` to produce a consolidated
`deep-review-findings-registry.json` using strongest-restriction: any active P0 across any
lineage → `mergedVerdict=FAIL`. The step includes `bind_from_output: {p0_count: active_p0,
p1_count: active_p1, p2_count: active_p2}` so `step_derive_verdict` uses the merged counts
from the consolidated registry — not an empty single-executor state log.

The merged registry also carries `distinctActiveP0`, `distinctActiveP1`, `distinctActiveP2` and
`findingIdentities`, and the merge's stdout carries `distinct_active_p0` and `distinct_active_p1`.
Each lineage mints its own finding ids, so one defect filed by four lineages is four rows. An
identity groups rows that name the same file with titles sharing at least half their content
words (`runtime/lib/deep-loop/finding-identity.cjs`). The verdict still reads the raw counts.
The distinct counts are what a round-over-round progress check compares.

### Why This Matters

The `bind_from_output` binding is review-specific and critical: without it, `step_derive_verdict`
would read zero counts from the base artifact dir's empty state log, producing an incorrect
PASS verdict even when lineages found P0 issues. The strongest-restriction policy ensures a
P0 in ANY lineage reaches the final verdict.

### How It Works

Fully shipped in `deep-review.yaml`. Parity gate:
`if_absent` branch is byte-identical to the original command; `skip_when` guards ensure
zero behavioral change for single-executor mode. Full vitest suite (197/197) confirms no
single-executor regression. Command surface: `--executor` (repeatable), `--executors <json>`,
`--concurrency N`. Review fan-out verdict note: strongest-restriction means any lineage
active P0, or any lineage required gate still failing at its stop → merged FAIL.
The runner's stdout summary and `orchestration-summary.json` list each lineage as
`{label, status, failure_class, exit_code, rerun_command}`, and after an `--only-lineage` run the
file still lists every settled lineage of the matrix, except a succeeded one recorded on another target, whose
findings the merge then marks untrusted, and a succeeded one whose folder was archived; only a
failed lineage gets a
`rerun_command`, the run's own argv with `--only-lineage LABEL`, to run from the original
working directory. A failed lineage whose config is `complete` gets a null `rerun_command` and a
`rerun_note` instead: archive its folder first.
A finished lineage is skipped before spawn only when its terminal stop row passes the post-attempt
stop-reason check and its recorded `reviewTarget` and executor match this run; one mismatch
refuses the whole run before spawn (exit 3). `--only-lineage` makes that check for the one lineage
it names.
The runner records the target itself and marks an accepted lineage's config `complete`, so the
command that started a stopped run also resumes it. The refusal names `--only-lineage LABEL` for
each open lineage of the same run and `--restart` for a new target.

An optional `--review-focus "TEXT"` (or a pre-bound `review_focus` answer) carries the
operator's focus to every lineage. `step_fanout_spawn_cli` writes it to a file with the
workflow's file tool and passes that file to `fanout-run.cjs` as `--review-focus-file`, so a
quote, backtick or `$()` in it never reaches a shell. The runner collapses control characters
to spaces, bounds it at 1000 characters and adds a `review_focus:` line to each lineage's
setup bindings. Each lineage then stores it as `reviewFocus` in its config, and the render step adds
it under the dimensions of every iteration prompt. Without a focus, the lineage prompts are
byte-identical to the earlier ones, and the iteration prompt differs only by one empty line
under the dimensions.

### Implementation

| File | Role |
|---|---|
| `.skilled/commands/deep/assets/deep-review.yaml` | `step_resolve_artifact_root` (if_present/if_absent), `step_fanout_spawn`, `step_fanout_merge` (with `bind_from_output` for p0/p1/p2 counts), in both execution modes |
| `.skilled/commands/deep/review.md` | `--executor`/`--executors`/`--concurrency` flag docs, strongest-restriction note, fan-out examples |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | CLI lineage pool driver called by `step_fanout_spawn_cli` |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Strongest-restriction merger called by `step_fanout_merge` |

### Validation And Tests

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` | Pool dispatch + lineage dir isolation |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge.vitest.ts` | Review strongest-restriction (5 tests) + attribution |
| `.skilled/skills/system-deep-loop/runtime/tests/fanout-review-focus.vitest.ts` | Review focus in each lineage's setup bindings and rendered iteration prompt, plus the unchanged no-focus prompt |

### Related

- Catalog source: `feature-catalog-loop-lifecycle-run-flow.md#fan-out-loop-dispatch`
- Primary source files: `deep-review.yaml`, `review.md`
- [Executor selection contract](#executor-selection-contract)

## Completed-run extension (--extend)

A completed deep-review run extends in place by N iterations under --extend=N, keeps its session identifier and generation, and keeps the prior review report as a snapshot before re-synthesis.

`--extend=N` reopens a completed review run in the same session and generation and adds `N` iterations. The run keeps its `sessionId` and generation, records one `run_extended` ledger event, and keeps the prior review report as `review/review-report-v{generation}-r{continuedFromRun}.md` before re-synthesis. `--extend-minutes=M` sets the same extension's duration budget to the later of the prior budget and the minutes already elapsed since `createdAt`, plus M.

### How It Works

#### Lineage And Preconditions

The extension uses lineage mode `completed-continue`. The run must already be complete. An unfinished review continues with `--lineage-mode=resume` instead. The extension is refused with fan-out.

#### Iteration And Duration Budget

The iteration cap rises by `N` over the prior count. `--extend-minutes=M` is valid only with `--extend`. The new duration budget is `max(prior, elapsed) + M`, because the clock counts time since `createdAt`. Without `--extend-minutes`, `M` is the prior budget, and a run with no duration budget keeps none.

#### Stop Interaction

Under `stopPolicy: convergence`, an extension with nothing new can stop again at once on `all_dimensions_clean`. The extension keeps the stop policy and convergence mode the run was created with, and a flag passed beside `--extend` does not change them, so create a run you mean to extend with `--convergence-mode=off` or `stopPolicy: max-iterations`.

#### Ledger And Reducer Routing

The `run_extended` stem is part of the deep-review ledger schema, and the deep-review reducer routes it. The schema refuses an event whose `newMaxIterations` is not `continuedFromRun` plus `addedIterations`, the ceiling the extend step derives, since the reducer adopts it as the run's cap. `runtime/scripts/reduce-state.cjs` reads the extension through its live lineage modes.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/review.md` | Command doc | Flag rows for `--extend` and `--extend-minutes`. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Command workflow | Lineage handling and the snapshot of the prior review report. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/deep-review-ledger-schema.ts` | Shared | Defines the `run_extended` stem and its payload. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-review-reducers/deep-review-reducer.ts` | Shared | Routes the `run_extended` stem. |
| `.skilled/skills/system-deep-loop/runtime/lib/legacy-projections/deep-review-state-contract.ts` | Shared | Projects `deep_review.run_extended` into the `extended` state-log row with `lineageMode`, `continuedFromRun` and `extension`. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Script | Live lineage modes that read the extension. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-ledger-schema.vitest.ts` | Vitest | Ledger schema coverage for the review lifecycle event stems. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-reducers.vitest.ts` | Vitest | `run_extended` group: the projected iteration ceiling rises and the run stays live. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/workflow-restart-lifecycle.vitest.ts` | Vitest | The `review:` extension case plus the shared fan-out and lock cases. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/entry-points-and-modes/extend-completed-review-run.md` | Manual playbook | DRV-070: same-session continuation, one `run_extended` event and the report snapshot. |

### Related

- [Initialization](#initialization)
- [Synthesis](#synthesis)
