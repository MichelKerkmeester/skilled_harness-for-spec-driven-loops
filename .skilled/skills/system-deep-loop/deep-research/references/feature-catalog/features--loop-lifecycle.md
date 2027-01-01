---
title: "deep-research: Loop lifecycle"
description: "Feature catalog for the loop lifecycle category of the deep-research skill."
version: 1.14.9.0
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

# deep-research: Loop lifecycle

[All features](feature-catalog.md) · [Initialization](#initialization) · [Iteration dispatch](#iteration-dispatch) · [Convergence check](#convergence-check) · [Synthesis](#synthesis) · [Memory save](#memory-save) · [Fan-out loop dispatch](#fan-out-loop-dispatch) · [Run-now control](#run-now-control) · [Per-iteration lineage context refresh](#per-iteration-lineage-context-refresh) · [Loop-wide dry-run](#loop-wide-dry-run) · [Resource Map Emission](#resource-map-emission) · [Completed-run extension (--extend)](#completed-run-extension---extend)

---

## Initialization

Use this to start a research session. It creates the packet, writes the first state files and sets the lineage mode before the first iteration runs.

### How it works

- The live initialization contract classifies the packet state before it writes anything. It distinguishes fresh state, resumable state, completed-session state and invalid state.
- Fresh runs create the canonical `deep-research-*` artifacts: `research/deep-research-config.json`, the first JSONL line in `research/deep-research-state.jsonl`, `research/deep-research-strategy.md` and `research/findings-registry.json`.
- Confirm mode adds a charter review gate before the first iteration continues.
- The runtime supports `new`, `resume`, `restart` and `completed-continue`.
- Resume keeps the same session identifier and appends a typed `resumed` event.
- Restart archives the old research tree, mints a fresh session identifier, increments generation and appends a typed `restarted` event.
- `completed-continue` is live through `--extend=N` on a completed run. It keeps the session identifier and generation, sets `maxIterations` to the iterations run so far plus N, appends a typed `run_extended` event and copies the prior synthesis to a versioned snapshot before the first new iteration.

### Limits

- `fork` remains deferred and is not exposed as a live mode.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/research.md` | Document | Defines the init phase inputs, packet outputs and setup contract before the YAML workflow loads. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Creates canonical state files on the initialization path. Confirm mode adds charter review and state checks. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Document | Documents session classification, canonical names and the resumed or restarted lifecycle event contract. |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` | Config | Supplies the default config shape written during initialization. |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-strategy.md` | Document | Supplies the initial strategy structure and anchor layout. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/initialization-and-state-setup/fresh-initialization-creates-canonical-state-files.md` | Playbook | Verifies fresh initialization creates the canonical packet files. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/initialization-and-state-setup/resume-classification-from-valid-prior-state.md` | Playbook | Verifies resume classification and restart-safe continuation from valid state. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/initialization-and-state-setup/invalid-or-contradictory-state-halts-for-repair.md` | Playbook | Verifies contradictory packet state halts instead of guessing. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/initialization-and-state-setup/research-charter-validation.md` | Playbook | Verifies the research charter sections exist before the loop proceeds. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/extend-completed-research-run.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/pause-resume-and-fault-tolerance/resume-after-pause-sentinel-removal.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/confirm-mode-checkpointed-execution.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/auto-mode-deep-research-kickoff.md` | Playbook | Scenario that names this feature |

### Related

- [Iteration dispatch](#iteration-dispatch)

---

## Iteration dispatch

Use this to run one research pass. It gives the LEAF agent a clean context for one focused iteration, then captures the evidence and syncs the packet state.

### How it works

#### Dispatch

- Before each dispatch the workflow reads `deep-research-config.json`, `deep-research-state.jsonl` and `deep-research-strategy.md`. It checks the optional pause sentinel and builds a short state summary for the agent prompt.
- The agent contract in `.skilled/agents/deep-research.md` is strict. It reads the packet files first, chooses one focus, performs 3 to 5 research actions, writes a new `iteration-NNN.md` file and appends one JSONL record.

#### Evidence capture

- Once `post_dispatch_validate` exits 0, the workflow runs `record-iteration-evidence.cjs` for the accepted iteration.
- The capture step masks the narrative with `redactSecrets` when that library resolves. It hashes each file citation's cited lines and binds its quote. It also redacts and hashes any leaf snapshot under `source-snapshots/iter-NNN/`.
- It records each finding's declared `oracleKind` and the runner-derived `trustTier` from the delta, copies the `evidenceUse` declaration and derives a seal over the narrative and the delta.
- It writes one `evidence/iter-NNN.json` sidecar.

#### Reducer sync

- The strategy, dashboard and findings registry are not agent-owned surfaces. The workflow runs `reduce-state.cjs`, which rewrites the machine-owned strategy anchors, refreshes `findings-registry.json` and regenerates `deep-research-dashboard.md`.
- The reducer also reads every evidence sidecar. The registry then carries an `evidenceIntegrity` block of drifted and `quote_not_found` citations plus tier-ordered findings and contaminated iterations. The dashboard prints the matching warning sections.
- Each later iteration's validation re-checks the earlier sidecars for citation drift and a seal mismatch, and the reducer re-checks every sidecar including the last iteration's. That reducer pass is the live sync point between raw iteration output and the readable packet state.

### Limits

- The agent updates `research/research.md` only when `progressiveSynthesis` is enabled.
- Read coverage comes from the executor log. Citations are compared only for a claude or opencode log, a fan-out lineage records `deferred` and every other format records `unsupported`.
- The sidecar keeps snapshot text and log text out of it.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/research.md` | Document | Describes the iterate phase, state-summary injection and the capture and reducer sync boundary. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Dispatches the LEAF agent, checks the pause sentinel, runs the capture step after validation and runs the reducer after each iteration. Confirm mode adds pause and review gates. |
| `.skilled/agents/deep-research.md` | Document | Defines the single-iteration read, research, write and progressive-synthesis rules. |
| `.skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs` | Code | Writes the `evidence/iter-NNN.json` sidecar with citation hashes and quote statuses, snapshot hashes, read coverage, oracle kinds and trust tiers, evidence use and the seal. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Synchronizes strategy, findings registry and dashboard from iteration artifacts, evidence sidecars and events. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/iteration-reads-state-before-research.md` | Playbook | Verifies every iteration reads state before researching. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/iteration-writes-iteration-jsonl-and-strategy-update.md` | Playbook | Verifies the iteration file and JSONL append contract. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/strategy-next-focus-and-exhausted-approach-discipline.md` | Playbook | Verifies next-focus selection and exhausted-approach discipline. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-research-reducer.vitest.ts` | Test | Verifies reducer sync writes stable registry, strategy and dashboard outputs from iteration state. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/record-iteration-evidence.vitest.ts` | Test | Verifies citation binding, snapshot redaction, seal derivation, read coverage, trust tiers and evidence use. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/pause-resume-and-fault-tolerance/pause-sentinel-halts-between-iterations.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/dashboard-generation-after-iteration.md` | Playbook | Scenario that names this feature |

### Related

- [Initialization](#initialization)
- [Convergence check](#convergence-check)

---

## Convergence check

Use this to decide what happens after an iteration. It chooses whether the loop continues, enters stuck recovery or reaches a legal stop.

### How it works

- Hard stops for `maxIterations` and all-questions-answered run first.
- `convergence.cjs` evaluates the weighted `shouldContinue()` signals from `features--convergence.md`. When those signals or full question coverage nominate STOP, it applies the legal-stop bundle rather than stopping on novelty math alone. A failed quality guard reports reasonDetail `qualityGuardFailed`.
- The workflow runs `convergence.cjs` with `--persist-snapshot`, `--stop-decision` and `--record-blocked-stop`. It also records the graph convergence result.
- On a blocked decision the script itself appends a first-class `blocked_stop` event through the append gateway, so a leaf that skips the workflow's blocked-stop step still leaves the block in the state log. The event carries gate results, blockers, recovery guidance, session identifier and generation, so the reducer and dashboard can show why the loop had to continue.
- The script writes one row per run and blocker set. A decision recomputed for a run that already holds a row with the same blockers writes nothing, and a changed blocker set is a new attempt with its own row.
- Its output reports the write as `blocked_stop_record`, with status `recorded`, `already_recorded` or `failed`, the run and the recovery strategy. The recovery strategy names any iteration that recorded findings but left no FINDING node in the graph, which points at a graph upsert that did not run.
- A `failed` record makes the script exit with the gateway's status after printing the decision, and the workflow halts on it rather than writing the row by hand.

### Limits

- `--record-blocked-stop` is for a live run only. A dry run passes `--read-only` instead, so it appends no blocked-stop row, persists no snapshot and writes no observability event.
- The flag needs loop type `research` and a positive `--iteration`. It is refused with `--read-only`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md` | Document | Defines the hard stops, weighted signals, legal-stop bundle and stop labels. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Document | Defines the loop ordering, guard step and blocked-stop persistence contract. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Runs convergence.cjs for the stop decision with `--record-blocked-stop` and logs the recorded block. Confirm mode adds approval gates. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Code | Computes the stop decision and, under `--record-blocked-stop`, appends the `blocked_stop` row through the append gateway once per run and blocker set. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/composite-convergence-stop-behavior.md` | Playbook | Verifies the composite convergence stop behavior. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/convergence-passes-guard-fails-override.md` | Playbook | Verifies that a nominated stop is overridden when the legal-stop guards fail. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Playbook | Verifies blocked-stop events surface through reducer-owned packet outputs. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/stop-when-all-key-questions-are-answered.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/convergence-and-recovery/stop-on-max-iterations.md` | Playbook | Scenario that names this feature |

### Related

- [Iteration dispatch](#iteration-dispatch)
- [Synthesis](#synthesis)

---

## Synthesis

Use this to turn the iteration trail into the final research document. It is the workflow-owned consolidation pass at the end of research.

### How it works

- The phase reads every iteration file plus the final strategy state, then writes the canonical `research/research.md` document in the standard 17-section format. It owns deduplication and final organization even when progressive synthesis has already been updating the file during earlier iterations.
- It consolidates `ruledOut` entries and `Dead Ends` sections into a required `Eliminated Alternatives` table.
- It updates the config status to `complete` and appends a `synthesis_complete` event so later tooling can tell the packet has reached terminal synthesis.
- It writes `## Supported Claims`, where each claim carries its SOURCE tags and the iterations that hold its evidence. It also writes `## Non-Claims`, which states what the evidence does not show, including what the stop reason does not prove. Both sections sit after `## Divergence Map` and before Open Questions.
- When the registry `evidenceIntegrity.contaminatedIterations` list is not empty, `## Non-Claims` names each listed iteration and its declared flags.
- The closeout checks for both headings and records the invariant code `missing_claim_sections` when either is absent, which stages `synthesis_incomplete` and exits 2.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Document | Defines the synthesis phase steps, required output shape and terminal event contract. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Document | Defines the `research/research.md` lifecycle and progressive update rules. |
| `.skilled/commands/deep/research.md` | Document | Publishes the synth phase as a canonical command output. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Drives the synthesis phase and config-status update. Confirm mode adds review gates. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/final-synthesis-memory-save-and-guardrail-behavior.md` | Playbook | Verifies final synthesis and the handoff into save behavior. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/ruled-out-directions-in-synthesis.md` | Playbook | Verifies negative knowledge is consolidated into the final research output. |

### Related

- [Convergence check](#convergence-check)
- [Memory save](#memory-save)

---

## Memory save

Use this to preserve the finished packet after synthesis. It hands the packet to the continuity system through the supported save path, so the research workflow does not author memory files itself.

### How it works

- After synthesis the workflows call `node .skilled/skills/system-spec-kit/runtime/cli/dist/continuity/generate-context.js /tmp/save-context-data-<session-id>.json {spec_folder} --full-auto` and treat that command as the supported save boundary.
- Without `--full-auto` the writer only plans, so the payload also carries `recent_action`, `next_safe_action`, `blockers` and `key_files`, the fields a full-auto save writes.
- The loop does not define an additional indexing phase inside its own contract.
- The workflow expects the save script to produce the support artifact and then verifies the result instead of building those files itself.

### Limits

- The save rules reject manual writes under `memory/`. The command entrypoint and YAML workflows explicitly mark hand-authored continuity artifacts as unsupported for this path.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/research.md` | Document | Defines the save phase and memory integration notes for the command entrypoint. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Document | Defines the save phase and its verification step. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Runs `generate-context.js` and marks manual memory authoring as invalid. Confirm mode adds review gates. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/final-synthesis-memory-save-and-guardrail-behavior.md` | Playbook | Verifies the save phase uses the supported continuity path after synthesis. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-research-contract-parity.vitest.ts` | Test | Verifies the command assets stay aligned on reducer execution and canonical deep-research packet references. |

### Related

- [Synthesis](#synthesis)
- [Resource Map Emission](#resource-map-emission)

---

## Fan-out loop dispatch

Use this to run several research lineages in parallel from one command. It adds three opt-in workflow steps that activate when `config.fanout` is present, and the single-executor path stays byte-identical to pre-change behavior.

### How it works

#### Artifact root

- `step_resolve_artifact_root` gains a `branch_on: config.fanout_lineage_artifact_dir` branch. When the override is present (set by a lineage subprocess), `artifact_dir` is bound directly.
- When the override is absent (single-executor mode), the `if_absent` branch runs the byte-identical original `resolveArtifactRoot` command, so single-executor runs see zero behavior change.

#### Spawn

- `step_fanout_spawn` (`skip_when: config.fanout is absent`) spawns CLI lineages via `fanout-run.cjs` (pool-capped headless subprocesses) with per-lineage isolated artifact dirs.
- Its first sub-step, `step_fanout_root_config`, writes the root config from `step_create_config`'s template and the fan-out matrix before any lineage spawns.
- When complete, control jumps directly to `phase_synthesis`, skipping `phase_init` and `phase_main_loop`.

#### Merge

- `step_fanout_merge` (`skip_when: config.fanout is absent`) sits at the top of `phase_synthesis`. It calls `fanout-merge.cjs --loop-type research` to produce a consolidated `deep-research-findings-registry.json` from all lineage registries before the existing `step_compile_research` runs.

#### Command surface

- The layer is fully shipped in `deep-research.yaml` for both execution modes. The parity gate keeps the `if_absent` branch byte-identical to the original command, and the `skip_when` guards ensure zero behavioral change for single-executor mode. The full vitest suite (197/197) confirms no single-executor regression.
- Flags: `--executor` (repeatable, with `--model/--count/--label/--iters`), `--executors <json>` as the escape hatch and `--concurrency N`.
- Default policy: 0–1 executor, or an `--executors` matrix that expands to exactly one lineage → `config.executor`. 2+ executors, an `--executors` matrix that expands to two or more lineages, or `count>1` → `config.fanout`.

#### Lineage rules

- `--only-lineage LABEL`, space-separated and not `=`, reruns one lineage of the unedited matrix, without packet init, synthesis or save.
- A lineage whose config is `complete` and whose artifacts pass the completion check is skipped before spawn and recorded as `skipped_complete`, under `--only-lineage` too, so a forced rerun needs that lineage's `lineages/<label>/` folder archived first.
- A lineage that recorded a terminal stop row is skipped only when that row also passes the post-attempt stop-reason and cap checks.
- The runner records the topic itself and marks an accepted lineage's config `complete`, so the command that started a stopped run also resumes it. The refusal names `--only-lineage LABEL` for each open lineage of the same run and `--restart` for a new topic.
- The prompt sends each iteration through `record-iteration-evidence.cjs` before the reducer and asks for a `ref` and a `quote` on each finding.
- The runner's stdout summary and `orchestration-summary.json` list each lineage as `{label, status, failure_class, exit_code, rerun_command}`. After an `--only-lineage` run the file still lists every settled lineage of the matrix. Two succeeded lineages are left out. One was recorded on another topic, so the merge marks its findings untrusted. The other had its folder archived.
- Only a failed lineage gets a `rerun_command`, the run's own argv with `--only-lineage LABEL`, to run from the original working directory. A failed lineage whose config is `complete` gets a null `rerun_command` and a `rerun_note` that says to archive its folder first.

### Limits

- A lineage whose kind is `native` is refused before any lineage spawns, because OpenCode 2 `run` cannot start the registered `deep/research` command that adapter needed. `native` runs only as the single executor.
- A direct runner call whose matrix expands to one research or review lineage is refused unless `--only-lineage` names its label, and the refusal message names the single-executor workflow.
- A finished lineage whose recorded topic or executor differs from this run's refuses the whole run before spawn (exit 3). `--only-lineage` makes that check for the one lineage it names.
- These three YAML steps are the sole integration point between the research loop and the fan-out runtime primitives. If any of them drifts or loses its `skip_when` guard, single-executor behavior breaks or lineage isolation fails.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | `step_resolve_artifact_root` (if_present/if_absent branches), `step_fanout_spawn` and `step_fanout_merge`. |
| `.skilled/commands/deep/research.md` | Document | `--executor`/`--executors`/`--concurrency` flag docs, default policy, fan-out examples. |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Code | CLI lineage pool driver called by `step_fanout_spawn_cli`. |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Code | Cross-lineage merger called by `step_fanout_merge`. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` | Test | Pool dispatch and lineage dir isolation. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge.vitest.ts` | Test | Research registry dedup and attribution. |

### Related

- [Resource Map Emission](#resource-map-emission)

---

## Run-now control

Use this to force one immediate iteration out of cadence. It reads a one-shot sentinel file, so you can request a run without restarting the loop.

### How it works

- The workflow declares `{artifact_dir}/.deep-research-run-now` as `state_paths.run_now_sentinel`.
- At the loop boundary, `step_run_now_check` detects the sentinel, emits `run_now_requested`, checks pause precedence and consumes the sentinel atomically before dispatch when the run is accepted.
- After dispatch, `step_run_now_restore_check` can detect that an operator recreated the sentinel mid-run and records `run_now_restored` for the next boundary.

### Limits

- If the loop is paused, the workflow emits `run_now_rejected` with reason `loop_paused` and leaves the sentinel in place.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Defines the sentinel path, run-now check, pause precedence, consume-once behavior and restore detection. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/run-now-yaml-control.vitest.ts` | Test | Verifies accepted, rejected and restored run-now event behavior. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/pause-resume-and-fault-tolerance/run-now-control.md` | Playbook | Verifies operator-visible forced-run sentinel behavior. |

### Related

- [Iteration dispatch](#iteration-dispatch)
- [Convergence check](#convergence-check)

---

## Per-iteration lineage context refresh

Use this to give the next iteration a current summary of the lineage. It reads the state the reducer just rewrote, so the next prompt starts from the freshest view on disk.

### How it works

- Iteration evidence is already durable the moment the iteration file and its JSONL record land in the lineage directory, so nothing has to be shipped elsewhere to survive an interrupted loop.
- The workflow runs `step_refresh_lineage_context` after iteration validation, reducer refresh and graph upsert. The step runs before result evaluation. `step_reduce_state` has just rewritten the dashboard, the findings registry and the strategy file, so the freshest view of the lineage is on disk when this step reads it.
- If the read succeeds, its concise summary becomes the `lineage_context_prompt_line` for the next iteration.
- No index, daemon or network call takes part, so there is no failure mode that can stall the loop from outside the lineage directory.
- An earlier version of this step indexed each iteration through an MCP memory upsert and then re-queried that index for the summary. Both halves are gone: the evidence never left the lineage directory, and the summary now comes from the reducer's own output.

### Limits

- If a state file is missing or unreadable, the workflow keeps the previous context line and continues.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Declares the lineage context refresh step and the prompt line it feeds. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-memory-upsert-yaml.vitest.ts` | Test | Verifies step ordering, non-fatal behavior and prompt context injection. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/per-iteration-memory-upsert.md` | Playbook | Verifies lineage-local evidence persistence and context refresh behavior. |

### Related

- [Memory save](#memory-save)
- [Iteration dispatch](#iteration-dispatch)

---

## Loop-wide dry-run

Use this to preview a run before it changes anything. It performs the safe reads and halts at every mutation boundary, in both execution modes.

### How it works

- `/deep:research` normalizes `--dry-run` into a boolean workflow input. It is a flag in both execution modes, not a third execution mode.
- When enabled, the workflow keeps non-mutating setup and read work live, then emits terminal JSONL preview events instead of appending to the state log or touching persistent artifacts. You can inspect setup, focus selection, prompt rendering and convergence reads without dispatching executors or writing packet state.
- The dry-run control layer defines halt hooks for dispatch, state mutation, reducer refresh and child-spawn boundaries. Each halted boundary emits a `dry_run_halt` event with the boundary label and step name, then stops before executor dispatch, reducer refresh, state or queue mutation, child-lineage spawn or memory writes.
- With fan-out executors the halt at `step_fanout_spawn` prints the `dry_run_halt` line `fanout-run.cjs --preview` returned instead of composing one. A halt at an earlier boundary step prints the workflow's own.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/research.md` | Document | Documents `--dry-run` as a first-class flag and describes preflight semantics. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Defines dry-run halt hooks and terminal preview event policies. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/loop-wide-dry-run.md` | Playbook | Verifies dry-run reads, previews and mutation-boundary halts. |

### Related

- [Iteration dispatch](#iteration-dispatch)
- [Fan-out loop dispatch](#fan-out-loop-dispatch)

---

## Resource Map Emission

Use this to get a compact coverage ledger beside `research.md`. Synthesis turns citation evidence from converged delta files into a ten-category `resource-map.md`, grouped by category and annotated with per-file citation counts.

### How it works

- Research iterations keep using the reducer for registry, dashboard and strategy refreshes, while synthesis triggers one explicit `--emit-resource-map` reducer pass that reads converged delta files and writes `{artifact_dir}/resource-map.md`.
- The emitter is enabled by default through `config.resource_map.emit = true`.

### Limits

- Operators can disable the write for a run with `--no-resource-map`, and the reducer will skip cleanly without mutating or partially creating the output file.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/resource-map/extract-from-evidence.cjs` | Code | Normalizes research evidence and renders the ten-category resource map. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Adds the `--emit-resource-map` path and honors `config.resource_map.emit`. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Triggers emission during synthesis before final `research.md` compilation. Confirm mode adds approval gates. |
| `.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md` | Document | Documents the convergence-to-synthesis emission step and operator opt-out. |
| `.skilled/skills/system-spec-kit/runtime/tests/resource-map-extractor.vitest.ts` | Test | Covers research-shape normalization, category classification and deterministic output. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/resource-map-emission.md` | Playbook | Verifies synthesis emits the research resource map and that opt-out skips cleanly. |

### Related

- [Memory save](#memory-save)
- [Fan-out loop dispatch](#fan-out-loop-dispatch)

---

## Completed-run extension (--extend)

Use this to add more iterations to a run that already completed. `--extend=N` reopens the run in the same session and generation and adds `N` iterations.

### How it works

#### Preconditions and ledger event

- The extension uses lineage mode `completed-continue`. The run must already be complete.
- The run keeps its `sessionId` and generation, records one `run_extended` ledger event and keeps the prior synthesis as `research/synthesis-v{generation}-r{continuedFromRun}.md`.

#### Budgets

- The iteration cap rises by `N` over the prior count.
- `--extend-minutes=M` sets the same extension's duration budget to the later of the prior budget and the minutes already elapsed since `createdAt`, plus M.
- The new duration budget is `max(prior, elapsed) + M`, because the clock counts time since `createdAt`, so an extension started after the old budget still runs. Without `--extend-minutes`, `M` is the prior budget. A run with no duration budget keeps none.

#### Stop interaction

- Under `stopPolicy: convergence`, an extension with nothing new can stop again at once on `all_questions_answered`.
- The extension keeps the stop policy and convergence mode the run was created with, and a flag passed beside `--extend` does not change them. Add questions to `research/inbox.jsonl` before you extend, or create a run you mean to extend with `--convergence-mode=off` or `stopPolicy: max-iterations`.

#### Ledger routing

- The `run_extended` stem is part of the deep-research ledger schema, and the deep-research reducer routes it.
- The schema refuses an event whose `newMaxIterations` is not `continuedFromRun` plus `addedIterations`, the ceiling the extend step derives, since the reducer adopts it as the run's cap.
- The lifecycle event filters in `deep-research/scripts/reduce-state.cjs` read the same event.

### Limits

- An unfinished run continues with `--lineage-mode=resume` instead.
- The extension is refused with fan-out.
- `--extend-minutes=M` is valid only with `--extend`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/research.md` | Document | Flag rows for `--extend` and `--extend-minutes`. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Lineage handling and the snapshot of the prior synthesis. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts` | Code | Defines the `run_extended` stem and its payload. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-research-reducers/deep-research-reducer.ts` | Code | Routes the `run_extended` stem. |
| `.skilled/skills/system-deep-loop/runtime/lib/legacy-projections/deep-research-contract.ts` | Code | Projects `deep_research.run_extended` into the `extended` state-log row with `lineageMode`, `continuedFromRun` and `extension`. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Code | Lifecycle event filters that read the extension event. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-ledger-schema.vitest.ts` | Test | `run_extended` payload: the new ceiling must equal `continuedFromRun` plus `addedIterations`. The legacy extended row upcast refuses one without a full budget. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reducers.vitest.ts` | Test | Reducer routing for the run lifecycle event stems. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/workflow-restart-lifecycle.vitest.ts` | Test | `completed-run extension` group: fan-out refusal, not-complete refusal, positive-integer flags and the `--extend-minutes` budget. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/extend-completed-research-run.md` | Playbook | DR-065: same-session continuation, the `run_extended` event and the synthesis snapshot. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/entry-points-and-modes/live-extend-expansive-research-run.md` | Playbook | Scenario that names this feature |

### Related

- [Initialization](#initialization)
- [Synthesis](#synthesis)
