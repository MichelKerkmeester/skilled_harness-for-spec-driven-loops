---
title: "deep-research: LOOP LIFECYCLE"
description: "Feature catalog for the LOOP LIFECYCLE category of the deep-research skill."
version: 1.14.7.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "initialization"
  - "packet setup"
  - "set up research session"
  - "canonical state files"
  - "lineage mode"
  - "iteration dispatch"
  - "dispatch research iteration"
  - "fresh-context iteration"
  - "reducer-owned packet state"
  - "loop body execution"
  - "convergence check"
  - "check convergence"
  - "legal-stop gates"
  - "blocked-stop handling"
  - "statistical stop vote"
  - "synthesis"
  - "compile research output"
  - "final research document"
  - "eliminated alternatives table"
  - "close loop state"
  - "memory save"
  - "save research context"
  - "generate-context.js"
  - "continuity artifact"
  - "preserve research packet"
  - "fan-out loop dispatch"
  - "fanout dispatch"
  - "step_fanout_spawn"
  - "parallel lineage execution"
  - "multi-executor research"
  - "run-now control"
  - "deep-research-run-now"
  - "run_now_requested"
  - "forced run sentinel"
  - "run_now_accepted"
  - "per-iteration lineage context refresh"
  - "step_refresh_lineage_context"
  - "lineage context prompt line"
  - "iteration evidence persistence"
  - "incremental research context"
  - "loop-wide dry-run"
  - "--dry-run deep research"
  - "dry_run_halt"
  - "dry-run mutation boundary"
  - "confirm dry-run preview"
  - "resource map emission"
  - "emit resource map"
  - "resource-map.md"
  - "coverage ledger"
  - "delta evidence opt-out"
  - "--extend"
  - "--extend=N"
  - "extend completed research run"
  - "run_extended"
  - "--extend-minutes"
---

# deep-research: LOOP LIFECYCLE

These entries cover the command-managed loop from spec-folder setup through final continuity save.

## Initialization

Sets up a research packet and locks the lineage contract before the first iteration runs.

Sets up the deep research packet, canonical state files, and lineage mode before the loop begins.

Initialization is the workflow-owned entry into a research session. It creates the packet directory, seeds the state surfaces that the LEAF agent will read later, and decides whether the run is a fresh start, a resume, or a restart.

### How It Works

The live initialization contract classifies the packet state before it writes anything. It distinguishes fresh state, resumable state, completed-session state, and invalid state. Fresh runs create `research/deep-research-config.json`, the first JSONL line in `research/deep-research-state.jsonl`, `research/deep-research-strategy.md`, and `research/findings-registry.json`. Confirm mode adds a charter review gate before the first iteration continues.

Lineage handling is narrower than some older drafts. The runtime supports `new`, `resume`, `restart`, and `completed-continue`. Resume keeps the same session identifier and appends a typed `resumed` event. Restart archives the old research tree, mints a fresh session identifier, increments generation, and appends a typed `restarted` event. `completed-continue` is live through `--extend=N` on a completed run: it keeps the session identifier and generation, sets `maxIterations` to the iterations run so far plus N, appends a typed `run_extended` event, and copies the prior synthesis to a versioned snapshot before the first new iteration.

`fork` remains deferred and is not exposed as a live mode.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/research.md` | Command | Defines the init phase inputs, packet outputs, and setup contract before the YAML workflow loads. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Creates canonical state files on the initialization path. Confirm mode adds charter review and state checks. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Reference | Documents session classification, canonical names, and the resumed or restarted lifecycle event contract. |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` | Asset | Supplies the default config shape written during initialization. |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-strategy.md` | Asset | Supplies the initial strategy structure and anchor layout. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/initialization-and-state-setup/fresh-initialization-creates-canonical-state-files.md` | Manual playbook | Verifies fresh initialization creates the canonical packet files. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/initialization-and-state-setup/resume-classification-from-valid-prior-state.md` | Manual playbook | Verifies resume classification and restart-safe continuation from valid state. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/initialization-and-state-setup/invalid-or-contradictory-state-halts-for-repair.md` | Manual playbook | Verifies contradictory packet state halts instead of guessing. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/initialization-and-state-setup/research-charter-validation.md` | Manual playbook | Verifies the research charter sections exist before the loop proceeds. |

### Related

- [Iteration dispatch](#iteration-dispatch)

## Iteration dispatch

Runs one fresh-context research cycle through the LEAF agent and reducer sync path.

Dispatches one fresh-context deep-research iteration, captures its evidence, and syncs reducer-owned packet state afterward.

Iteration dispatch is the main loop body. It gives the LEAF agent a clean context window for one focused pass, then hands the new evidence to the capture step and the reducer-owned packet surfaces.

### How It Works

Before each dispatch, the workflow reads `deep-research-config.json`, `deep-research-state.jsonl`, and `deep-research-strategy.md`, checks the optional pause sentinel, and builds a short state summary for the agent prompt. The agent contract is strict. `.skilled/agents/deep-research.md` reads the packet files first, chooses one focus, performs 3 to 5 research actions, writes a new `iteration-NNN.md` file, appends one JSONL record, and only updates `research/research.md` when `progressiveSynthesis` is enabled.

Once `post_dispatch_validate` exits 0, the workflow runs `record-iteration-evidence.cjs` for the accepted iteration. The capture step masks the narrative with `redactSecrets` when that library resolves, hashes each file citation's cited lines and binds its quote, redacts and hashes any leaf snapshot under `source-snapshots/iter-NNN/`, and records read coverage from the executor log: citations are compared only for a claude or opencode log, a fan-out lineage records `deferred`, and every other format records `unsupported`. It then records each finding's declared `oracleKind` and the runner-derived `trustTier` from the delta, copies the `evidenceUse` declaration, and derives a seal over the narrative and the delta. It writes one `evidence/iter-NNN.json` sidecar and keeps snapshot text and log text out of it.

After the agent finishes, the loop does not treat the strategy, dashboard, or findings registry as agent-owned surfaces. Instead, the workflow runs `reduce-state.cjs`, which rewrites the machine-owned strategy anchors, refreshes `findings-registry.json`, and regenerates `deep-research-dashboard.md`. The reducer also reads every evidence sidecar, so the registry carries an `evidenceIntegrity` block of drifted and `quote_not_found` citations, tier-ordered findings and contaminated iterations, and the dashboard prints the matching warning sections. Each later iteration's validation re-checks the earlier sidecars for citation drift and a seal mismatch, and the reducer re-checks every sidecar, including the last iteration's. That reducer pass is the live sync point between raw iteration output and the readable packet state.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/research.md` | Command | Describes the iterate phase, state-summary injection, capture and reducer sync boundary. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Dispatches the LEAF agent, checks the pause sentinel, runs the capture step after validation and runs the reducer after each iteration. Confirm mode adds pause and review gates. |
| `.skilled/agents/deep-research.md` | Agent | Defines the single-iteration read, research, write, and progressive-synthesis rules. |
| `.skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs` | Capture | Writes the `evidence/iter-NNN.json` sidecar with citation hashes and quote statuses, snapshot hashes, read coverage, oracle kinds and trust tiers, evidence use and the seal. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Reducer | Synchronizes strategy, findings registry, and dashboard from iteration artifacts, evidence sidecars and events. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/iteration-reads-state-before-research.md` | Manual playbook | Verifies every iteration reads state before researching. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/iteration-writes-iteration-jsonl-and-strategy-update.md` | Manual playbook | Verifies the iteration file and JSONL append contract. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/strategy-next-focus-and-exhausted-approach-discipline.md` | Manual playbook | Verifies next-focus selection and exhausted-approach discipline. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-research-reducer.vitest.ts` | Vitest | Verifies reducer sync writes stable registry, strategy, and dashboard outputs from iteration state. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/record-iteration-evidence.vitest.ts` | Vitest | Verifies citation binding, snapshot redaction, seal derivation, read coverage, trust tiers and evidence use. |

### Related

- [Initialization](#initialization)
- [Convergence check](#convergence-check)

## Convergence check

Chooses whether the loop continues, enters stuck recovery, or reaches a legal stop.

Applies the statistical stop vote, legal-stop gates, and blocked-stop handling before research can end.

Convergence checking is the control point between one finished iteration and the next decision. It decides whether the loop continues, enters recovery mode, or can move into synthesis.

### How It Works

The live loop applies convergence in layers. Hard stops for `maxIterations` and all-questions-answered run first. convergence.cjs evaluates the weighted `shouldContinue()` signals from `features--convergence.md`, and when those signals or full question coverage nominate STOP, it applies the legal-stop bundle rather than stopping on novelty math alone.

That legal-stop bundle is workflow-visible, not only prose guidance. The workflow runs convergence.cjs with `--persist-snapshot`, `--stop-decision` and `--record-blocked-stop` (live run only; a dry run passes `--read-only` instead, so it appends no blocked-stop row, persists no snapshot and writes no observability event), and records the graph convergence result. On a blocked decision the script itself appends a first-class `blocked_stop` event through the append gateway, so a leaf that skips the workflow's blocked-stop step still leaves the block in the state log. That event carries gate results, blockers, recovery guidance, session identifier, and generation so the reducer and dashboard can show why the loop had to continue.

The script writes one row per run and blocker set: a decision recomputed for a run that already holds a row with the same blockers writes nothing, and a changed blocker set is a new attempt with its own row. Its output reports the write as `blocked_stop_record`, with status `recorded`, `already_recorded` or `failed`, the run and the recovery strategy. The recovery strategy names any iteration that recorded findings but left no FINDING node in the graph, which points at a graph upsert that did not run. A `failed` record makes the script exit with the gateway's status after printing the decision, and the workflow halts on it rather than writing the row by hand. The flag needs loop type `research` and a positive `--iteration`, and it is refused with `--read-only`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md` | Reference | Defines the hard stops, weighted signals, legal-stop bundle, and stop labels. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Reference | Defines the loop ordering, guard step, and blocked-stop persistence contract. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Runs convergence.cjs for the stop decision with `--record-blocked-stop` (live run only; a dry run passes `--read-only` instead, so it appends no blocked-stop row, persists no snapshot and writes no observability event) and logs the recorded block. Confirm mode adds approval gates. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Script | Computes the stop decision and, under `--record-blocked-stop`, appends the `blocked_stop` row through the append gateway once per run and blocker set. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/composite-convergence-stop-behavior.md` | Manual playbook | Verifies the composite convergence stop behavior. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/convergence-passes-guard-fails-override.md` | Manual playbook | Verifies that a nominated stop is overridden when the legal-stop guards fail. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Manual playbook | Verifies blocked-stop events surface through reducer-owned packet outputs. |

### Related

- [Iteration dispatch](#iteration-dispatch)
- [Synthesis](#synthesis)

## Synthesis

Consolidates the iteration trail into the canonical research document.

Compiles iteration findings into the canonical research output and closes the loop state.

Synthesis is the workflow-owned consolidation pass at the end of research. It turns the iteration trail into the final research document and records that the loop reached its terminal content state.

### How It Works

The synthesis phase reads every iteration file plus the final strategy state, then writes the canonical `research/research.md` document in the standard 17-section format. This phase owns deduplication and final organization even when progressive synthesis has already been updating the file during earlier iterations.

Negative knowledge is part of the live contract here. Synthesis must consolidate `ruledOut` entries and `Dead Ends` sections into a required `Eliminated Alternatives` table. It also updates the config status to `complete` and appends a `synthesis_complete` event so later tooling can tell the packet has reached terminal synthesis.

Claim honesty is part of the same contract. Synthesis must write `## Supported Claims`, where each claim carries its SOURCE tags and the iterations that hold its evidence, and `## Non-Claims`, which states what the evidence does not show, including what the stop reason does not prove. Both sections sit after `## Divergence Map` and before Open Questions.

When the registry `evidenceIntegrity.contaminatedIterations` list is not empty, `## Non-Claims` names each listed iteration and its declared flags. The closeout checks for both headings and records the invariant code `missing_claim_sections` when either is absent, which stages `synthesis_incomplete` and exits 2.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Reference | Defines the synthesis phase steps, required output shape, and terminal event contract. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Reference | Defines the `research/research.md` lifecycle and progressive update rules. |
| `.skilled/commands/deep/research.md` | Command | Publishes the synth phase as a canonical command output. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Drives the synthesis phase and config-status update. Confirm mode adds review gates. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/final-synthesis-memory-save-and-guardrail-behavior.md` | Manual playbook | Verifies final synthesis and the handoff into save behavior. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/ruled-out-directions-in-synthesis.md` | Manual playbook | Verifies negative knowledge is consolidated into the final research output. |

### Related

- [Convergence check](#convergence-check)
- [Memory save](#memory-save)

## Memory save

Preserves the finished packet through the supported continuity save boundary.

Refreshes the deep research continuity artifact through the supported `generate-context.js` save path.

Memory save is the loop's final preservation step. It hands the finished packet to the broader continuity system without making the research workflow responsible for ad hoc memory authoring.

### How It Works

The live save contract is narrow. After synthesis, the workflows call `node .skilled/skills/system-spec-kit/runtime/cli/dist/continuity/generate-context.js /tmp/save-context-data-<session-id>.json {spec_folder} --full-auto` and treat that command as the supported save boundary. Without `--full-auto` the writer only plans, so the payload also carries `recent_action`, `next_safe_action`, `blockers` and `key_files`, the fields a full-auto save writes. The loop does not define an additional indexing phase inside its own contract.

The save rules also reject manual writes under `memory/`. The command entrypoint and YAML workflows explicitly mark hand-authored continuity artifacts as unsupported for this path. The workflow expects the save script to produce the support artifact and then verifies the result instead of building those files itself.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/research.md` | Command | Defines the save phase and memory integration notes for the command entrypoint. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Reference | Defines the save phase and its verification step. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Runs `generate-context.js` and marks manual memory authoring as invalid. Confirm mode adds review gates. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/final-synthesis-memory-save-and-guardrail-behavior.md` | Manual playbook | Verifies the save phase uses the supported continuity path after synthesis. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-research-contract-parity.vitest.ts` | Vitest | Verifies the command assets stay aligned on reducer execution and canonical deep-research packet references. |

### Related

- [Synthesis](#synthesis)
- [Resource Map Emission](#resource-map-emission)

## Fan-out loop dispatch

Opt-in fan-out dispatch layer: `step_resolve_artifact_root` artifact-dir override branch, `step_fanout_spawn` (CLI pool only; a native lineage is refused), and `step_fanout_merge` at the top of `phase_synthesis`. Single-executor path is byte-identical to pre-change behavior.

When `config.fanout` is present, three new YAML steps activate in the research loop.

**`step_resolve_artifact_root`** gains a `branch_on: config.fanout_lineage_artifact_dir`
branch. When the override is present (set by a lineage subprocess), `artifact_dir` is bound
directly. When absent (single-executor mode), the `if_absent` branch runs the byte-identical
original `resolveArtifactRoot` command — zero behavior change for single-executor runs.

**`step_fanout_spawn`** (`skip_when: config.fanout is absent`) spawns CLI lineages via
`fanout-run.cjs` (pool-capped headless subprocesses) with per-lineage isolated artifact dirs.
Its first sub-step, `step_fanout_root_config`, writes the root config from `step_create_config`'s
template and the fan-out matrix before any lineage spawns. A lineage whose kind is `native` is
refused before any lineage spawns, because OpenCode 2 `run` cannot start the registered
`deep/research` command that adapter needed; `native` runs only as the single executor. When
complete, control jumps directly to `phase_synthesis`, skipping `phase_init` and `phase_main_loop`.

**`step_fanout_merge`** (`skip_when: config.fanout is absent`) sits at the top of
`phase_synthesis`. It calls `fanout-merge.cjs --loop-type research` to produce a
consolidated `deep-research-findings-registry.json` from all lineage registries before the
existing `step_compile_research` runs.

### Why This Matters

These three YAML steps are the sole integration point between the research loop and the
fan-out runtime primitives. If any drift or lose their `skip_when` guard, single-executor
behavior breaks or lineage isolation fails.

### How It Works

Fully shipped in `deep-research.yaml` for both execution modes. Parity
gate: `if_absent` branch is byte-identical to the original command; `skip_when` guards
ensure zero behavioral change for single-executor mode. Full vitest suite (197/197) confirms
no single-executor regression. Command surface: `--executor` (repeatable, with
`--model/--count/--label/--iters`), `--executors <json>` escape hatch, `--concurrency N`.
Default policy: 0–1 executor, or an `--executors` matrix that expands to exactly one lineage →
`config.executor`; 2+ executors, an `--executors` matrix that expands to two or more lineages,
or `count>1` → `config.fanout`. A direct runner call whose matrix expands to one research or review lineage is refused unless `--only-lineage` names its label,
and the refusal message names the single-executor workflow. `--only-lineage LABEL`, space-separated and not `=`, reruns
one lineage of the unedited matrix, without packet init, synthesis or save. A lineage whose config is `complete` and whose
artifacts pass the completion check is skipped before spawn and recorded as `skipped_complete`, under `--only-lineage`
too, so a forced rerun needs that lineage's `lineages/<label>/` folder archived first. A lineage that recorded a
terminal stop row is skipped only when that row also passes the post-attempt stop-reason and cap checks. A finished
lineage whose recorded topic or executor differs from this run's refuses the whole run before spawn (exit 3).
`--only-lineage` makes that check for the one lineage it names. The runner records the topic itself and marks an accepted lineage's config
`complete`, so the command that started a stopped run also resumes it. The refusal names `--only-lineage LABEL` for each
open lineage of the same run and `--restart` for a new topic. The prompt sends each iteration through
`record-iteration-evidence.cjs` before the reducer and asks for a `ref` and a `quote` on each finding.
The runner's stdout summary and `orchestration-summary.json` list each lineage as
`{label, status, failure_class, exit_code, rerun_command}`, and after an `--only-lineage` run the file still lists every
settled lineage of the matrix, except a succeeded one recorded on another topic, whose findings the merge then marks untrusted, and
a succeeded one whose folder was archived; only a failed lineage gets a
`rerun_command`, the run's own argv with `--only-lineage LABEL`, to run from the original
working directory. A failed lineage whose config is `complete` gets a null `rerun_command` and a
`rerun_note` that says to archive its folder first.

### Implementation

| File | Role |
|---|---|
| `.skilled/commands/deep/assets/deep-research.yaml` | `step_resolve_artifact_root` (if_present/if_absent branches), `step_fanout_spawn`, `step_fanout_merge` |
| `.skilled/commands/deep/research.md` | `--executor`/`--executors`/`--concurrency` flag docs, default policy, fan-out examples |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | CLI lineage pool driver called by `step_fanout_spawn_cli` |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Cross-lineage merger called by `step_fanout_merge` |

### Validation And Tests

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` | Pool dispatch + lineage dir isolation |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge.vitest.ts` | Research registry dedup + attribution |

### Related

- Catalog source: `features--loop-lifecycle.md#fan-out-loop-dispatch`
- Primary source files: `deep-research.yaml`, `research.md`
- [Resource Map Emission](#resource-map-emission)

## Run-now control

Consumes a one-shot sentinel to force the next iteration out of cadence.

Adds a consume-once `.deep-research-run-now` sentinel for out-of-cadence iteration dispatch.

Run-now control gives operators a file-based way to request one immediate iteration without restarting the loop or conflating forced-run intent with scheduled cadence state.

### How It Works

The workflow declares `{artifact_dir}/.deep-research-run-now` as `state_paths.run_now_sentinel`. At the loop boundary, `step_run_now_check` detects the sentinel, emits `run_now_requested`, checks pause precedence, and consumes the sentinel atomically before dispatch when the run is accepted.

If the loop is paused, the workflow emits `run_now_rejected` with reason `loop_paused` and leaves the sentinel in place. After dispatch, `step_run_now_restore_check` can detect that an operator recreated the sentinel mid-run and records `run_now_restored` for the next boundary.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Defines the sentinel path, run-now check, pause precedence, consume-once behavior, and restore detection. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/run-now-yaml-control.vitest.ts` | Vitest | Verifies accepted, rejected, and restored run-now event behavior. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/pause-resume-and-fault-tolerance/run-now-control.md` | Manual playbook | Verifies operator-visible forced-run sentinel behavior. |

### Related

- [Iteration dispatch](#iteration-dispatch)
- [Convergence check](#convergence-check)

## Per-iteration lineage context refresh

Refreshes the next prompt's context line from lineage-local state.

Refreshes the next prompt's context line from the lineage-local state the reducer just rewrote.

Iteration evidence is already durable the moment the iteration file and its JSONL record land in the lineage directory, so nothing has to be shipped elsewhere to survive an interrupted loop. What the loop still needs each pass is a current summary to hand the next prompt, and that comes from the same directory.

### How It Works

The workflow runs `step_refresh_lineage_context` after iteration validation, reducer refresh, and graph upsert, and before result evaluation. `step_reduce_state` has just rewritten the dashboard, the findings registry and the strategy file, so the freshest view of the lineage is on disk when this step reads it.

If the read succeeds, its concise summary becomes the `lineage_context_prompt_line` for the next iteration; if a state file is missing or unreadable, the workflow keeps the previous context line and continues. No index, daemon or network call takes part, so there is no failure mode that can stall the loop from outside the lineage directory.

An earlier version of this step indexed each iteration through an MCP memory upsert and then re-queried that index for the summary. Both halves are gone: the evidence never left the lineage directory, and the summary now comes from the reducer's own output.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Declares the lineage context refresh step and the prompt line it feeds. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-memory-upsert-yaml.vitest.ts` | Vitest | Verifies step ordering, non-fatal behavior, and prompt context injection. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/per-iteration-memory-upsert.md` | Manual playbook | Verifies lineage-local evidence persistence and context refresh behavior. |

### Related

- [Memory save](#memory-save) - Continuity save
- [Iteration dispatch](#iteration-dispatch)

## Loop-wide dry-run

Previews workflow work while halting before mutation boundaries.

Adds `--dry-run` preflight behavior that performs safe reads and halts at mutation boundaries.

Dry-run is a flag in both execution modes, not a third execution mode. It lets operators inspect setup, focus selection, prompt rendering, and convergence reads without dispatching executors or writing packet state.

### How It Works

`/deep:research` normalizes `--dry-run` into a boolean workflow input. When enabled, the workflow keeps non-mutating setup and read work live, then emits terminal JSONL preview events instead of appending to the state log or touching persistent artifacts.

The dry-run control layer defines halt hooks for dispatch, state mutation, reducer refresh, and child-spawn boundaries. Each halted boundary emits a `dry_run_halt` event with the boundary label and step name, then stops before executor dispatch, reducer refresh, state or queue mutation, child-lineage spawn, or memory writes. With fan-out executors the halt at `step_fanout_spawn` prints the `dry_run_halt` line `fanout-run.cjs --preview` returned instead of composing one; a halt at an earlier boundary step prints the workflow's own.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/research.md` | Command | Documents `--dry-run` as a first-class flag and describes preflight semantics. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Defines dry-run halt hooks and terminal preview event policies. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/loop-wide-dry-run.md` | Manual playbook | Verifies dry-run reads, previews, and mutation-boundary halts. |

### Related

- [Iteration dispatch](#iteration-dispatch)
- [Fan-out loop dispatch](#fan-out-loop-dispatch)

## Resource Map Emission

Emits a convergence-time resource-map.md from research delta evidence with a clean opt-out path.

Emits a convergence-time `resource-map.md` from research delta evidence with a clean opt-out path.

This feature gives the research loop a compact coverage ledger beside `research.md`. Synthesis turns citation evidence from converged delta files into a ten-category `resource-map.md`, grouped by category and annotated with per-file citation counts.

### How It Works

The live contract is workflow-owned. Research iterations keep using the reducer for registry, dashboard, and strategy refreshes, while synthesis triggers one explicit `--emit-resource-map` reducer pass that reads converged delta files and writes `{artifact_dir}/resource-map.md`.

The emitter is enabled by default through `config.resource_map.emit = true`. Operators can disable the write for a run with `--no-resource-map`, and the reducer will skip cleanly without mutating or partially creating the output file.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/resource-map/extract-from-evidence.cjs` | Shared script | Normalizes research evidence and renders the ten-category resource map. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Reducer | Adds the `--emit-resource-map` path and honors `config.resource_map.emit`. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Triggers emission during synthesis before final `research.md` compilation. Confirm mode adds approval gates. |
| `.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md` | Reference | Documents the convergence-to-synthesis emission step and operator opt-out. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/tests/resource-map-extractor.vitest.ts` | Vitest | Covers research-shape normalization, category classification, and deterministic output. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/resource-map-emission.md` | Manual playbook | Verifies synthesis emits the research resource map and that opt-out skips cleanly. |

### Related

- Primary sources: `.skilled/skills/system-spec-kit/runtime/cli/resource-map/extract-from-evidence.cjs`, `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs`, `.skilled/commands/deep/assets/deep-research.yaml`
- [Memory save](#memory-save)
- [Fan-out loop dispatch](#fan-out-loop-dispatch)

## Completed-run extension (--extend)

A completed deep-research run extends in place by N iterations under --extend=N, keeps its session identifier and generation, and records one run_extended event.

`--extend=N` reopens a completed research run in the same session and generation and adds `N` iterations. The run keeps its `sessionId` and generation, records one `run_extended` ledger event, and keeps the prior synthesis as `research/synthesis-v{generation}-r{continuedFromRun}.md`. `--extend-minutes=M` sets the same extension's duration budget to the later of the prior budget and the minutes already elapsed since `createdAt`, plus M.

### How It Works

#### Lineage And Preconditions

The extension uses lineage mode `completed-continue`. The run must already be complete. An unfinished run continues with `--lineage-mode=resume` instead. The extension is refused with fan-out.

#### Iteration And Duration Budget

The iteration cap rises by `N` over the prior count. `--extend-minutes=M` is valid only with `--extend`. The new duration budget is `max(prior, elapsed) + M`, because the clock counts time since `createdAt`, so an extension started after the old budget still runs. Without `--extend-minutes`, `M` is the prior budget, and a run with no duration budget keeps none.

#### Stop Interaction

Under `stopPolicy: convergence`, an extension with nothing new can stop again at once on `all_questions_answered`. The extension keeps the stop policy and convergence mode the run was created with, and a flag passed beside `--extend` does not change them. Add questions to `research/inbox.jsonl` before you extend, or create a run you mean to extend with `--convergence-mode=off` or `stopPolicy: max-iterations`.

#### Ledger And Reducer Routing

The `run_extended` stem is part of the deep-research ledger schema, and the deep-research reducer routes it. The schema refuses an event whose `newMaxIterations` is not `continuedFromRun` plus `addedIterations`, the ceiling the extend step derives, since the reducer adopts it as the run's cap. The lifecycle event filters in `deep-research/scripts/reduce-state.cjs` read the same event.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/research.md` | Command doc | Flag rows for `--extend` and `--extend-minutes`. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Command workflow | Lineage handling and the snapshot of the prior synthesis. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts` | Shared | Defines the `run_extended` stem and its payload. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-research-reducers/deep-research-reducer.ts` | Shared | Routes the `run_extended` stem. |
| `.skilled/skills/system-deep-loop/runtime/lib/legacy-projections/deep-research-contract.ts` | Shared | Projects `deep_research.run_extended` into the `extended` state-log row with `lineageMode`, `continuedFromRun` and `extension`. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Script | Lifecycle event filters that read the extension event. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-ledger-schema.vitest.ts` | Vitest | `run_extended` payload: the new ceiling must equal `continuedFromRun` plus `addedIterations`; the legacy extended row upcast refuses one without a full budget. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reducers.vitest.ts` | Vitest | Reducer routing for the run lifecycle event stems. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/workflow-restart-lifecycle.vitest.ts` | Vitest | `completed-run extension` group: fan-out refusal, not-complete refusal, positive-integer flags and the `--extend-minutes` budget. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/extend-completed-research-run.md` | Manual playbook | DR-065: same-session continuation, the `run_extended` event and the synthesis snapshot. |

### Related

- [Initialization](#initialization) - Initialization and lineage modes
- [Synthesis](#synthesis)
