<!-- GENERATED_COMMAND_CONTRACT_HEADER_START
{
  "id": "deep/research",
  "command": "/deep:research",
  "version": 1,
  "generatedBy": ".skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs",
  "sourceDigests": [
    {
      "path": ".skilled/commands/deep/research.md",
      "sha256": "068fa6d7b715db505e53429abc4d689869ba9b7dabad7e0764fee0d24a59fb66",
      "section": "full"
    },
    {
      "path": ".skilled/commands/deep/assets/deep-research-presentation.txt",
      "sha256": "457a88d4b765ddb8ba996dc2ee9cfa2faffb84938d5590fd12f78e4a5937e648",
      "section": "full"
    },
    {
      "path": ".skilled/skills/system-spec-kit/references/workflows/auto-mode-contract.md",
      "sha256": "7dc7f10404b5420fef031b2dad3070068cc6700492ad53097dd4eb993778acf4",
      "section": "full"
    },
    {
      "path": ".skilled/commands/deep/assets/deep-research.yaml",
      "sha256": "7ae63fae82dc4c4b24140c0402acea64e82a0592c7deea6077f422bfbbbb6f74",
      "section": "full"
    },
    {
      "path": ".skilled/skills/system-deep-loop/mode-registry.json",
      "sha256": "5593bae484b77118ada539041afbaab78a82ce4f2864c579782e809b4789cc16",
      "section": "full"
    },
    {
      "path": ".skilled/skills/system-deep-loop/SKILL.md",
      "sha256": "358da9f13d7c234ce1c1761fe607d7b9de909cc7cc91afc37e42fa6ca6689f00",
      "section": "full"
    },
    {
      "path": ".skilled/skills/system-deep-loop/deep-research/SKILL.md",
      "sha256": "9b307773ed999517deb948e3e23144eed4860d595e0654f5e0bc2cdc84144e06",
      "section": "full"
    },
    {
      "path": ".skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md",
      "sha256": "34b621ef903908e7b95dbf14e94f5354d2349ee8711740041b2ae087acbc9fde",
      "section": "full"
    },
    {
      "path": ".skilled/skills/system-deep-loop/deep-research/references/protocol/spec-check-protocol.md",
      "sha256": "da8ac1645639bc8337e7a1c308dbb1b800dfa182fa8a454fa15f45e38fed7337",
      "section": "full"
    },
    {
      "path": ".skilled/skills/system-deep-loop/deep-research/references/state/state-format.md",
      "sha256": "e08e0fe27786e4b677071958b8230c6cdd434ea6c1a99e736ca316b6158493ec",
      "section": "full"
    },
    {
      "path": ".skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md",
      "sha256": "93a113ef19ee6ef8014d13e8ee2551f8534c75d97fd0fe77aa5a7662e25dedf7",
      "section": "full"
    },
    {
      "path": ".skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json",
      "sha256": "3c56f2bfe5bd94a1f095d3cb1f899e6a9d267167d49fd364f7fa0deb5422c869",
      "section": "full"
    },
    {
      "path": ".skilled/skills/system-deep-loop/deep-research/assets/deep-research-strategy.md",
      "sha256": "e7a1843c9857828f2b5573af90033214b155110392691876abd0f646b343e3fc",
      "section": "full"
    },
    {
      "path": ".skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl",
      "sha256": "eb7ae0d19cc1053e65013a5ae2ac36cee8dd9cabb8080d8e45381295be33ec6a",
      "section": "full"
    },
    {
      "path": ".skilled/agents/deep-research.md",
      "sha256": "ca72f6af19a2af22616aa64d96cb0aeb692af1b1a85b69d100fa39f66a92c0b5",
      "section": "full"
    },
    {
      "path": ".skilled/skills/system-deep-loop/shared/rollout/resolve-injection-mode.cjs",
      "sha256": "83523379ee7037ffdc4b041315c9cc1442acd0fd7a6d28f6d4c963b3a05774c6",
      "section": "full"
    }
  ],
  "compiledBodyDigest": "1be5db62bc5f1196265d80bdb34be4c4052c9e94f1b06a7bf9ba97c49a5bb4bf"
}
GENERATED_COMMAND_CONTRACT_HEADER_END -->
# Compiled Command Contract: /deep:research

This generated contract collapses the maintained command authority chain into one grep-checkable executor contract. Maintained sources remain authoritative; regenerate this file when any source digest changes.

## autonomousExecutionDirective

> Read this first. It is an imperative to you, the executor — not background information.

You were invoked as `/deep:research` with the `:auto` suffix and a bound spec_folder and target in your message. The `:auto` suffix plus the bound spec_folder mean setup is ALREADY resolved. Therefore:

- DO NOT emit the consolidated setup question (target/mode, research topic, Spec Folder A/B/C/D, execution mode, max iterations, executor). The bound spec_folder is your write authority; do not ask which spec folder should own the writes.
- DO NOT halt for the repo-wide `CLAUDE.md` Gate-3 documentation gate. Under AUTONOMOUS execution with a validated prebound spec folder, Gate 3 is already satisfied by that folder (see gate3Precedence below).
- PROCEED immediately: load the auto workflow YAML and dispatch the `deep-research` agent to run ONE iteration of the research loop over the bound target.
- DISPATCH ONLY: you dispatch `deep-research` to run one iteration; you do NOT read, edit, patch, or run the research loop over the target yourself. The auto workflow YAML owns the loop itself — setup, dispatch-per-iteration, reducer sync, convergence checks, synthesis, and all loop-level artifact writes; the `deep-research` leaf owns only its own single-iteration artifacts — mixing your own inline work with the dispatch is a route violation.
- ROUTE PROOF: dispatch through the auto workflow with its prompt pack so `deep-research` writes each iteration state record with the route-proof fields present — `target_agent: "deep-research"`, `resolved_route`, `agent_definition_loaded: true`, and `mode: "research"`. A completed run whose iteration state records omit these fields is an incomplete delegation and does not pass.

Your job is to DISPATCH `deep-research` to run ONE iteration of the research loop over the bound target — NOT to run the loop yourself, and NOT to review, analyze, or summarize this contract. The auto workflow YAML owns the loop itself (setup, dispatch-per-iteration, reducer sync, convergence, synthesis, and loop-level writes). This contract is your instruction set; the research target is the bound spec_folder/target named in your message, never this document.

## sourceAuthority

1. `.skilled/commands/deep/research.md`
2. `.skilled/commands/deep/assets/deep-research-presentation.txt`
3. `.skilled/skills/system-spec-kit/references/workflows/auto-mode-contract.md`
4. `.skilled/commands/deep/assets/deep-research.yaml`
5. `.skilled/skills/system-deep-loop/mode-registry.json`
6. `.skilled/skills/system-deep-loop/SKILL.md`
7. `.skilled/skills/system-deep-loop/deep-research/SKILL.md`
8. `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md`
9. `.skilled/skills/system-deep-loop/deep-research/references/protocol/spec-check-protocol.md`
10. `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md`
11. `.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md`
12. `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json`
13. `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-strategy.md`
14. `.skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl`
15. `.skilled/agents/deep-research.md`
16. `.skilled/skills/system-deep-loop/shared/rollout/resolve-injection-mode.cjs`

## gate3Precedence

```yaml
block: gate3Precedence
classifierPath: .skilled/skills/system-spec-kit/shared/gate-3-classifier.ts
classifierLines:
  commandContractShape: "67-72"
  autonomousSatisfaction: "653-680"
command: /deep:research
executionMode: AUTONOMOUS
commandContract:
  declaresAutonomousExecution: true
  ownsSpecFolderSetup: true
  allowedSpecFolderSources:
    - flag
    - marker
    - scope_extract
  writeBoundary: "{artifact_dir} resolved from spec_folder for research"
rule: "When the classifier receives AUTONOMOUS execution, a validated prebound spec folder, and this command contract, Gate 3 is satisfied by the prebound folder before any write."
```

## renderBlocks.auto

Rule: render the marked block verbatim; do not paraphrase, summarize, reorder, or substitute inside the START/END boundary.

<!-- START renderBlocks.auto -->
~~~markdown
### `:auto` Setup Resolution

Setup contract: see `.skilled/skills/system-spec-kit/references/workflows/auto-mode-contract.md`.

Under `execution_mode = AUTONOMOUS` (from the `:auto` suffix), follow the three-tier flow:

1. **Tier 1 — Resolve confidently** (contract §1): parse `$ARGUMENTS` flags + `PRE-BOUND SETUP ANSWERS:` block (§2) + the Default Resolution Table below (§3). When every required field is resolved, bind the values the workflow writes to `{artifact_dir}/deep-research-config.json` in `step_create_config`, or in `step_fanout_root_config` on a fan-out run (shape: `topic`, `specFolder`, `maxIterations`, `convergenceThreshold`, `minIterations`, `antiConvergence.convergenceMode`, `antiConvergence.depthMode`, `expansiveDepth.*` (`maxDepth`, `maxChildrenPerNode`, `budgetSplit`, `maxFrontierNodes`), reserved `antiConvergence.divergent: {}`, `executionMode: "auto"`, `resource_map.emit`, `config.executor.*`), bind runtime YAML placeholders, set `STATUS: PASSED`, load `.skilled/commands/deep/assets/deep-research.yaml` with `execution_mode` bound to `auto`. End §0.

2. **Tier 2 — Targeted ask** (contract §1): when 1-2 required fields are genuinely ambiguous AND no default exists, emit ONE narrow question per ambiguous field. Command-specific Tier-2-eligible fields (per the Default Resolution Table below): `spec_folder`, `maxIterations`. `maxIterations` has no default, so an unresolved cap is always asked: ask it as Q3 below, with its options, and never fill it from a number. **Ordering rule**: none needed. Missing `research_topic` is absence, not ambiguity — go to Tier 3.

3. **Tier 3 — Fail fast** (contract §4): emit the named-missing-inputs error format with `/deep:research:auto` as the command name. Exit non-zero. Do not load YAML. A dispatched run that cannot ask lists `maxIterations` among the missing inputs when no flag, marker or matrix value set the cap, and names `--max-iterations=N` and the `maxIterations` marker as the fix.

`:confirm` path stays unchanged — see the consolidated setup prompt section below.

### Dry-Run Halt

`--dry-run` binds `dry_run=true` in both execution modes.
With fan-out executors, `--dry-run` first runs `fanout-run.cjs --preview`. For each lineage it prints the command a real run would start: the argv with every prompt replaced by its digest, plus cwd, session id, iterations, frontier scope, the Claude config dir when set, and the model, reasoning effort and sandbox mode. Its `permissionMode` is the value a Claude command passes after `--permission-mode`, or null for a kind that passes none; `sandboxEnforcement` is `preventive`, `compensating` or `none`, and `effortApplied` is `flag` or `none`. Runner warnings are printed too. Nothing is written to the packet. The run then halts at the first side-effect step as before. The preview JSON carries `dry_run_halt`, the runner's halt event for `step_fanout_spawn` (boundary `child-spawn`): when the halt lands there the workflow prints that line, and a halt at an earlier boundary step prints the workflow's own. Its `topic_digest` is the SHA-256 of the research topic with whitespace collapsed and trimmed, the form the prompts embed.
Under `--restart`, session ids come from the packet about to be archived. With `--depth-mode=expansive`, frontier scopes are empty and iterations show the unseeded default because seeding happens after the preview. A `cli-mistral-vibe` lineage shows no command. A matrix the real run would refuse prints that refusal instead. Single-executor runs and runs without `--dry-run` are unchanged.
Setup then binds its values in memory only. The config is written by `step_create_config`, or by `step_fanout_root_config` on a fan-out run, and the dry run halts before either, so no `deep-research-config.json` is written.
The workflow then prints `dry_run_halt` preview lines and stops before any dispatch or state write.
Show the operator the halt line and say that nothing was written.
Both execution modes run the telemetry heartbeat and the run-now check.

### PRE-BOUND SETUP ANSWERS Schema (for `:auto` non-interactive dispatch)

The dispatched prompt body may contain one structured marker block. Parse it before applying defaults. Grammar: see `auto-mode-contract.md` §2.

```yaml
PRE-BOUND SETUP ANSWERS:
  research_topic: WebSocket reconnection strategies  # string
  spec_folder: <spec-folder>  # a track, phase parent or phase child; setup binds the runFolder phased-folder.cjs resolve --apply prints
  execution_mode: AUTONOMOUS  # from :auto suffix
  maxIterations: 10  # positive integer, or seed with depth_mode expansive; required, no default
  convergenceThreshold: 0.05  # decimal 0..1
  convergence_mode: default  # default | off | sliding-window | divergent
  depth_mode: default  # default | expansive (opt-in frontier growth)
  frontier_scope: none  # internal, written by fan-out for an expansive lineage: comma-separated frontier node ids, or none
  lineage_mode: auto  # one of: auto | resume | restart | completed-continue (set by --extend=N)
  extend: ""  # optional positive integer N from --extend=N: extends a completed run by N iterations
  extend_minutes: ""  # optional positive integer M from --extend-minutes=M: minutes added to the later of the prior budget and the minutes elapsed, default the prior budget
  frontier_max_depth: ""  # optional positive integer N from --frontier-max-depth=N, expansive depth only: expansiveDepth.maxDepth, default 3
  frontier_max_nodes: ""  # optional positive integer N from --frontier-max-nodes=N, expansive depth only: expansiveDepth.maxFrontierNodes, default half the iteration budget
  lineage_timeout_hours: ""  # optional per-lineage wall-clock ceiling in hours for fan-out runs, at most 4; default unset keeps the 4 hour ceiling
  executor: native  # native | cli-codex | cli-claude-code | cli-opencode | cli-pi | cli-mistral-vibe (`EXECUTOR_KINDS` in `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts`)
  executor_model: ""  # optional executor-specific model id (cli-opencode e.g. opencode-go/deepseek-v4.1-flash or minimax/MiniMax-M3)
  executor_config_dir: ""  # optional, cli-claude-code only; maps to CLAUDE_CONFIG_DIR
  executor_reasoning: ""  # optional reasoning effort
  executor_service_tier: ""  # optional service tier
  executor_timeout: 900  # optional positive integer seconds
  resource_map_emit: true  # boolean
```

Rules: see `auto-mode-contract.md` §2 (unspecified fields fall back to default, except `maxIterations`, which has none and goes to Tier 2 or Tier 3; marker fields take precedence over `$ARGUMENTS` flags; unknown fields warn; malformed lines parse-error).

### Default Resolution Table

| Field                   | Required | Resolves Via                                                                                                                                                                                           | Default                            | Tier-2 Candidate                                        |
| -------------------------| ----------| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------| ------------------------------------| ---------------------------------------------------------|
| `research_topic`        | Y        | `$ARGUMENTS` positional topic, or marker `research_topic`                                                                                                                                              | none                               | N                                                       |
| `spec_folder`           | Y        | flag `--spec-folder`, marker `spec_folder`, `scope-extract` → a spec-folder path named in the topic/`$ARGUMENTS` that resolves to an existing folder (auto-bound + stripped, per `auto_mode_contract` §1 source 3), or targeted choice among a suggested track, phase parent or phase child; every value then binds to the runFolder `phased-folder.cjs resolve --apply` prints | none | Y, ONLY when topic is present, names no resolvable spec folder, and the folder choice is ambiguous |
| `execution_mode`        | Y        | attached suffix `:auto` or marker `execution_mode`                                                                                                                                                     | `AUTONOMOUS` under `:auto`         | N                                                       |
| `maxIterations`         | Y        | flag `--max-iterations=N`, marker `maxIterations`, a single-lineage matrix `iterations` value, the Q3 answer, or the seed option: `--max-iterations=seed`, the marker value `seed` or the Q3 seed answer, each valid only with `--depth-mode=expansive` and a usage error without it. `--extend=N` computes its own ceiling and an explicit `--lineage-mode=resume` keeps the cap stored in the run's config, bound with source `setup`; any other run with a stored config still asks Q3, offering the stored cap as the recommended answer. A fan-out whose every lineage carries a matrix `iterations` value needs no cap. The setup-only binding `max_iterations_source` names the source (`flag`, `marker`, `setup`, `matrix` or `default`) and is never written to the config; `default` now means only the seed option. Under `--depth-mode=expansive` a `default` budget is resized after the seed step to `min(24, max(10, 2·c·(S + maxDepth − 1)))`, with S the depth-1 nodes the seed admitted and c = 1. That is the single-executor budget: a fan-out lineage with no matrix `iterations` value is sized the same way from its own round-robin share of the open seed nodes, with maxDepth at its default of 3 and the loop default of 10 as its floor, which a lineage dealt no node runs at, but only when the source is `default`; any other source is kept as given, and in a fan-out it reaches the runner as `--max-iterations`, which binds every lineage the matrix gives no `iterations` value in either depth mode, while a matrix `iterations` value is always kept                                                                                                                                            | none                               | Y, whenever no source above sets it                     |
| `convergenceThreshold`  | Y        | flag `--convergence`, marker `convergenceThreshold`, or default                                                                                                                                        | `0.05`                             | N                                                       |
| `convergence_mode`      | Y        | flag `--convergence-mode=default|off|sliding-window|divergent`, marker `convergence_mode`, or default                                                                                                  | `default`                          | N                                                       |
| `depth_mode`            | Y        | flag `--depth-mode=default|expansive`, marker `depth_mode`, or default `default`                                                                                                                       | `default`                          | N                                                       |
| `stop_policy`           | Y        | flag `--stop-policy=convergence|max-iterations`, marker `stop_policy`, or default                                                                                                                      | `convergence`                      | N                                                       |
| `lineage_mode`          | Y        | flag `--restart`, flag `--lineage-mode=auto|resume|restart`, marker `lineage_mode`, or default                                                                                                         | `auto`                             | N                                                       |
| `extend` | N | flag `--extend=N` (positive integer); sets `lineage_mode=completed-continue` on a completed run; refused with fan-out | none | N |
| `extend_minutes` | N | flag `--extend-minutes=M` (positive integer), valid only with `--extend` | the prior `maxDurationMinutes` | N |
| `frontier_max_depth` | N | flag `--frontier-max-depth=N` or marker `frontier_max_depth` (positive integer), valid only with `--depth-mode=expansive` on a single-executor run; written to `expansiveDepth.maxDepth` | `3` | N |
| `frontier_max_nodes` | N | flag `--frontier-max-nodes=N` or marker `frontier_max_nodes` (positive integer), valid only with `--depth-mode=expansive` on a single-executor run; written to `expansiveDepth.maxFrontierNodes` | `null`, half the iteration budget | N |
| `lineage_timeout_hours` | N | flag `--lineage-timeout-hours=N` or marker `lineage_timeout_hours` (at most 4 hours; a higher value is rejected) | none, which keeps the 4 hour ceiling | N |
| `executor`              | N        | flag `--executor`, marker `executor`, config file, or default                                                                                                                                          | `native`                           | N                                                       |
| `executor_model`        | N        | flag `--model`, marker `executor_model`, or executor-specific validation                                                                                                                               | none                               | N                                                       |
| `executor_config_dir`   | N        | flag `--config-dir`, marker `executor_config_dir`, or executor-specific default                                                                                                                        | none                               | N                                                       |
| `executor_reasoning`    | N        | flag `--reasoning-effort`, marker `executor_reasoning`, or executor default                                                                                                                            | none                               | N                                                       |
| `executor_service_tier` | N        | flag `--service-tier`, marker `executor_service_tier`, or executor default                                                                                                                             | none                               | N                                                       |
| `executor_timeout`      | N        | flag `--executor-timeout`, marker `executor_timeout`, or default                                                                                                                                       | `900`                              | N                                                       |
| `executor_context_budget`| N        | flag `--context-budget=<json>` or `--context-budget=off`, marker `executor_context_budget`, or the repo default from `DEEP_LOOP_CONTEXT_BUDGET`, else the config template                                                                                     | `{"compactAtTokens":160000,"toolOutputBytes":16000,"skipProjectContext":null}`| N                                                       |
| `resource_map_emit`     | N        | flag `--no-resource-map`, marker `resource_map_emit`, or default                                                                                                                                       | `true`                             | N                                                       |
| `frontier_scope` | N | internal marker `frontier_scope`, written by `fanout-run.cjs` for an expansive fan-out lineage | none | N |
| `fanout_executors`      | N        | repeatable `--executor=<type>` flags or `--executors=<json>`; each group accepts `--model`, `--config-dir`, `--reasoning-effort`, `--service-tier`, `--executor-timeout`, `--iters`, `--label`, `--count`; one expanded lineage selects `config.executor`, two or more select `config.fanout` | none (single-executor when absent) | N                                                       |
| `fanout_concurrency`    | N        | flag `--concurrency=N`                                                                                                                                                                                 | `2`                                | N                                                       |

**Lifecycle policy:** `lineage_mode=auto` preserves the existing classifier behavior, `lineage_mode=resume` continues a valid packet, and `lineage_mode=restart` archives the resolved `{artifact_dir}` before any config write, phase init, or fan-out spawn. In `:auto`, an explicit `--restart` or `--lineage-mode=restart` flag is operator authorization for this archive move, so do not ask for a second confirmation. Preserve rollback by moving the timestamped archive back to `research/` if needed. A restart request must never silently downgrade to resume; if the archive step cannot run, halt with `STATUS=FAIL`.

**Fan-out default policy:** 0–1 `--executor` flags and no `--executors`, or an `--executors` matrix that expands to exactly one lineage → `config.executor` (single-executor, default, unchanged). 2+ `--executor` flags, an `--executors` matrix that expands to two or more lineages, or any `--count > 1` → `config.fanout`. Every fan-out lineage needs a `cli-*` executor: CLI fan-out runs N headless subprocesses concurrently in the capped pool. A native fan-out lineage is refused before any lineage spawns, because OpenCode 2 `run` cannot start the registered `deep/research` command that adapter needed; `native` runs only as the single executor, and the default `native` executor with `--count > 1` is refused the same way.
~~~
<!-- END renderBlocks.auto -->

## renderBlocks.confirm

Rule: render the marked block verbatim; do not paraphrase, summarize, reorder, or substitute inside the START/END boundary.

<!-- START renderBlocks.confirm -->
~~~markdown
### Consolidated Prompt Template

**STATUS: ☐ BLOCKED**

```
EXECUTE THIS SINGLE CONSOLIDATED PROMPT:

1. CHECK for mode suffix:
   |-- ":auto"         -> execution_mode = "AUTONOMOUS"
   |-- ":confirm"      -> execution_mode = "INTERACTIVE"
   +-- No suffix       -> execution_mode = "ASK"

2. CHECK $ARGUMENTS for topic:
   |-- Has content (ignoring suffixes and flags):
   |     -> research_topic = $ARGUMENTS, omit Q0
   +-- Empty -> include Q0

3. PARSE optional flags from $ARGUMENTS:
   |-- --max-iterations=N -> maxIterations = N, max_iterations_source = flag, omit Q3
   |-- --max-iterations=seed -> max_iterations_source = default, omit Q3 (valid only with --depth-mode=expansive, otherwise a usage error naming the flag; the seed step sizes the budget, between 10 and 24)
   |-- --convergence=N -> convergenceThreshold = N
   |-- --convergence-mode=default|off|sliding-window|divergent -> antiConvergence.convergenceMode = value
   |-- --depth-mode=default|expansive -> antiConvergence.depthMode = value
   |-- --spec-folder=PATH -> spec_path = the runFolder phased-folder.cjs resolve prints for PATH, omit Q1 unless it exits 2
   |-- --restart -> lineage_mode = restart
   |-- --lineage-mode=auto|resume|restart -> lineage_mode = value
   |-- --extend=N -> extend = N, lineage_mode = completed-continue (positive integer only; a completed run only; refused with fan-out)
   |-- --extend-minutes=M -> extend_minutes = M (positive integer only; valid only with --extend)
   |-- --frontier-max-depth=N -> frontier_max_depth = N -> expansiveDepth.maxDepth (positive integer only; valid only with --depth-mode=expansive; refused with fan-out)
   |-- --frontier-max-nodes=N -> frontier_max_nodes = N -> expansiveDepth.maxFrontierNodes (positive integer only; valid only with --depth-mode=expansive; refused with fan-out)
   |-- --lineage-timeout-hours=N -> lineage_timeout_hours = N (at most 4 hours; narrows the per-lineage wall-clock ceiling below the 4-hour hard maximum)
   |-- --executor=<type> -> config.executor.kind (`native` | `cli-codex` | `cli-claude-code` | `cli-opencode` | `cli-pi` | `cli-mistral-vibe`. Every kind runs in `:auto` and `:confirm`; `cli-mistral-vibe` supports a single lineage or a fan-out. `EXECUTOR_KINDS` in `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` is authoritative)
   |-- --model=<id> -> config.executor.model (for example `gpt-5.4`)
   |-- --config-dir=<path> -> config.executor.configDir (cli-claude-code only; must resolve under ~/.claude* or a repository .claude* folder; fan-out sets CLAUDE_CONFIG_DIR)
   |-- --sandbox-mode=<mode> -> config.executor.sandboxMode (`read-only` / `workspace-write` / `danger-full-access`; default `workspace-write`; cli-opencode also defaults to `workspace-write`, which denies its file tools outside the working directory but not Bash; `read-only` runs the `build` agent with only the read tools allowed, recorded as `compensating`)
   |-- --reasoning-effort=<level> -> config.executor.reasoningEffort (`none` | `minimal` | `low` | `medium` | `high` | `xhigh` | `max` | `ultra`)
   |-- --service-tier=<tier> -> config.executor.serviceTier (`priority` | `standard` | `fast`)
   |-- --executor-timeout=<seconds> -> config.executor.timeoutSeconds (positive integer, default `900`)
   |-- --context-budget=<json>|off -> config.executor.contextBudget for a single executor, and the root contextBudget of config.fanout for a fan-out, which every lineage without its own budget takes (a JSON object with any of compactAtTokens, toolOutputBytes, skipProjectContext; `off` writes null, which runs every executor with its own defaults; absent writes the repo default that `node .skilled/skills/system-deep-loop/runtime/scripts/lib/context-budget.cjs resolve-default --template .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` prints on stdout: `DEEP_LOOP_CONTEXT_BUDGET` from the environment, else from `.skilled/hooks/hook-flags.env`, else the config template default `{"compactAtTokens":160000,"toolOutputBytes":16000,"skipProjectContext":null}`; copy its stdout verbatim, and stop with its stderr when it exits 2)
   |-- --no-resource-map -> config.resource_map.emit = false
   |-- --executor=<type> [--model=X] [--config-dir=PATH] [--reasoning-effort=Y] [--service-tier=Z] [--sandbox-mode=MODE] [--executor-timeout=N] [--iters=N] [--label=X] [--count=N]
   |     (repeatable; one occurrence binds config.executor, two or more add one entry each to config.fanout.executors; route by lineage count below)
   |-- --executors=<json> -> parse(json), then route by lineage count below: one lineage -> config.executor, two or more -> config.fanout.executors
   |-- --concurrency=N -> config.fanout.concurrency (default 2)
   |
   |   Fan-out default policy:
   |   - 0 or 1 --executor (no --executors, no count>1): write config.executor (single, unchanged)
   |   - --executors matrix that expands to exactly one lineage (one entry, count 1 or absent): write config.executor from that entry (kind, model, configDir, reasoningEffort, serviceTier, sandboxMode, timeoutSeconds, contextBudget); its iterations value binds to config.maxIterations with max_iterations_source = matrix, and leave config.fanout unset
   |   - 2+ --executor flags, an --executors matrix that expands to two or more lineages, or any count>1: write config.fanout
   |
   +-- Defaults: none for maxIterations, which Q3 asks when no flag, marker, matrix value, --extend or explicit --lineage-mode=resume sets it; convergenceThreshold=0.05, minIterations=3, antiConvergence.convergenceMode=`default`, antiConvergence.depthMode=`default`, antiConvergence.divergent=`{}`, lineage_mode=`auto`, config.executor.kind=`native`, config.executor.timeoutSeconds=900, config.resource_map.emit=`true`

   Executor precedence for setup resolution:
   - CLI flag > config file > schema defaults
   - The generated `deep-research-config.json` stores executor settings under `config.executor.*`

   Parsing to config mapping:
   - `--executor` -> `config.executor.kind`
   - `--model` -> `config.executor.model`
   - `--config-dir` -> `config.executor.configDir`
   - `--reasoning-effort` -> `config.executor.reasoningEffort`
   - `--service-tier` -> `config.executor.serviceTier`
   - `--executor-timeout` -> `config.executor.timeoutSeconds`
   - `--context-budget` -> `config.executor.contextBudget`, and for a fan-out also `config.fanout.contextBudget`
     (no flag and no marker: the stdout of the resolve-default call above, never a value worked out by hand)
   - `--convergence-mode` -> `antiConvergence.convergenceMode`
   - `--depth-mode` -> `antiConvergence.depthMode`

   Validation hook:
   - `parseExecutorConfig` from `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` runs at config-write time
   - Invalid combinations fail fast with clear errors: an unknown executor kind (schema enum), a field the kind does not support (`EXECUTOR_KIND_FLAG_SUPPORT`, e.g. `--service-tier` on `cli-pi`), an off-allowlist model on `cli-pi`, and a missing executor binary

4. Search for related spec folders across alias roots:
   $ find specs .opencode/specs -mindepth 2 -maxdepth 2 -type d 2>/dev/null | sort | tail -10

5. Search for prior work (background):
   $ rg --no-config --files-with-matches --max-count 1 --fixed-strings --ignore-case --glob '*.md' --glob '!**/z_archive/**' --glob '!**/node_modules/**' -- "$RESEARCH_TOPIC" specs .skilled
   - Exit 0 is a hit set, exit 1 is a clean no-hit, exit 2 or higher is a failure to surface rather than report as no-hit
   - Store: prior_work_found = [yes/no]

6. Ask only the applicable questions, together in one turn, through the question tool that `.skilled/repo-rules/communication-handoff.md` §5 names for your runtime. Each question below becomes one tool question with its lettered options as the choices, and a free-text item such as a topic or a path is answered through the tool's own free-text option. When the tool caps how many questions one call holds, make consecutive calls in the same turn. Only where §5 names no tool for this session, print the form below as text. Do not split these questions across turns.
   - No question carries more than four lettered options, so each fits a tool that takes two to four. Mark the recommended option in each.
   - Include Q-Exec only when `--executor` is NOT present and the topic text does NOT already mention executor hints such as `cli-opencode`, `cli-claude-code`, or `gpt-5.4`
   - If Q-Exec is omitted and no executor is otherwise resolved, default to `native`

   Q0. Research Topic (if not in command): What topic to research deeply?

   Q1. Spec Folder (required). The run always lives in a child phase of a phase parent. A plain packet is refused, because a standard packet may not gain phase children:
     A) Existing phase parent: the run becomes its next child [suggest if found]
     B) New phase parent in a track: `specs/[track]/[###]-[slug]/` with the run as its first child `001-research-[slug]/`, only for new or unrelated work
     C) Related phase child: the run becomes the next child beside it under the same parent, or resumes a `research-` run child that already holds its state [if match found]

   Q2. Execution Mode (if no suffix):
     A) Autonomous (Recommended) -- runs every iteration, then reports
     B) Interactive -- stops for approval before each iteration, up to the iteration cap

   Q3. Max Iterations (required whenever no flag, marker, matrix value, --extend or explicit --lineage-mode=resume sets the cap; there is no default to fall back on):
     A) 10 (Recommended) -- or the cap stored in this run's config, when one exists
     B) 5 -- a short pass
     C) 15 -- a longer run
     D) Size from the seed, at most 24 -- offered only with --depth-mode=expansive
     Any other number goes through the free-text option.

   Q-Exec. Executor (optional):
     A) Native (Recommended, default) — dispatch via @deep-research agent with Opus.
     B) cli-opencode — runs `opencode run`, with the model given as `provider/model`.
     C) cli-claude-code — runs `claude -p`, with the model and an optional config dir.
     D) cli-codex — runs `codex`, with optional reasoning effort and service tier.
     Name cli-pi or cli-mistral-vibe, with its model, through the free-text option.

   What each executor needs:
     - cli-opencode: `opencode run --standalone -m X[#Y] --format json --auto "PROMPT"`, started in `{repo_root}`, with `reasoningEffort` Y on the model id. `--auto` is always passed; under `workspace-write` (the default) an inline `OPENCODE_CONFIG_CONTENT` denies `external_directory` to the file tools, and Bash is not confined. `read-only` passes `--agent build` with an inline `OPENCODE_CONFIG_CONTENT` that denies every action with `*`, allows only `read`, `grep`, `glob` and `list`, and denies `external_directory`. Before dispatch, `opencode debug agents --standalone` must show no non-read action left open, or the lineage is refused. That tool gate is recorded as `compensating`, not as an OS sandbox. DeepSeek V4 and V4.1 Flash are pinned to `max`. Under the other sandbox modes no `--agent` is passed, so the default agent runs. No service-tier.
     - cli-claude-code: `claude -p "PROMPT" --model X --permission-mode X`, where the permission mode is `acceptEdits` at the default `workspace-write` and `bypassPermissions` with `--sandbox-mode=danger-full-access`; the default cannot run Bash in `-p` mode, so a lineage that must record state needs the flag. Optional --effort and optional `--config-dir=PATH` for CLAUDE_CONFIG_DIR. No service-tier. It logs `--output-format stream-json --verbose`.
     - cli-codex: requires the `codex` binary on PATH. Supports `--reasoning-effort` and `--service-tier`.
     - cli-pi: requires `pi`, run as `pi -p --offline --model SELECTOR` (`provider/model`). Model must be on the enforced allowlist. `reasoningEffort` maps to `--thinking`. No `--service-tier`. Pi has no OS sandbox: `--sandbox-mode=read-only` narrows its tools to `read,grep,find,ls` and passes `--no-extensions --no-skills --no-prompt-templates` (a compensating control), and the other modes pass no restriction.
     Every CLI executor builds its command through the shared fan-out command builder (`LINEAGE_COMMAND_ADAPTERS` in `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`). Per-kind flag support (`EXECUTOR_KIND_FLAG_SUPPORT`) and the cli-pi model allowlist (`PI_SUPPORTED_MODELS`) are owned by `executor-config.ts`; this contract does not restate them. Off-allowlist model or missing binary fails closed — a requested CLI executor never degrades to native.

   Reply format examples, for the printed-text fallback only:
   - `"A, A"`
   - `"WebSocket research, A, B, 15"`
   - `"WebSocket reconnection strategies, B, A, 10, 0.05, B, gpt-5.4, high, fast"`
   - `"agent execution guardrails research, B, A, 15, 0.05, C, gpt-5.4, _, _"`

7. WAIT for user response (DO NOT PROCEED)

8. Parse response and store ALL results:
   - research_topic = [from Q0 or $ARGUMENTS]
   - spec_choice = [A/B/C from Q1]
   - spec_path = [the runFolder `phased-folder.cjs resolve --apply` prints for the Q1 answer; on exit 2 ask Q1 again with the printed reason]
   - execution_mode = [AUTONOMOUS/INTERACTIVE]
   - lineage_mode = [auto/resume/restart from flag, marker, or default auto; completed-continue from --extend=N]
   - extend = [N from --extend=N, else unset]
   - extend_minutes = [M from --extend-minutes=M, else unset; valid only with --extend]
   - frontier_max_depth = [N from --frontier-max-depth=N or marker, else unset; valid only with depth_mode `expansive`]
   - frontier_max_nodes = [N from --frontier-max-nodes=N or marker, else unset; valid only with depth_mode `expansive`]
   - lineage_timeout_hours = [N from --lineage-timeout-hours=N or marker, else unset; at most 4]
   - maxIterations = [from flag, marker, matrix value or Q3; never a fallback number]; a Q3 number sets max_iterations_source = setup, a marker sets it to marker, and only the seed option (Q3 D, `--max-iterations=seed` or the marker value `seed`) sets it to default. With no cap bound and no way to ask, stop with the fail-fast display naming maxIterations
   - convergenceThreshold = [from flag or default 0.05]
   - convergence_mode = [from flag, marker, or default `default`; one of `default`, `off`, `sliding-window`, `divergent`]
   - depth_mode = [from flag, marker, or default `default`; one of `default`, `expansive`]
    - executor config = [CLI flags, compact reply, config file, or default `native`; map compact reply fields to `config.executor.kind/model/configDir/reasoningEffort/serviceTier`, and accept an optional volunteered convergence value before executor fields]

9. SET STATUS: PASSED

STOP HERE - Wait for user answers before continuing.

DO NOT proceed until user explicitly answers
NEVER create a spec folder except through phased-folder.cjs resolve --apply on a folder the operator named or chose
NEVER split these questions across turns
```

**Phase Output:**
- `research_topic` | `spec_choice` | `spec_path`
- `execution_mode` | `maxIterations` | `max_iterations_source` | `convergenceThreshold` | `convergence_mode` | `depth_mode`
- `lineage_timeout_hours`
~~~
<!-- END renderBlocks.confirm -->

## setup

```yaml
block: setup
mode: "AUTONOMOUS for :auto, INTERACTIVE for :confirm, ASK when no suffix is supplied"
requiredFields:
  - "research_topic"
  - "spec_folder"
  - "execution_mode"
  - "maxIterations"
  - "convergenceThreshold"
optionalFields:
  - "dry_run"
  - "executor"
  - "executor_model"
  - "executor_config_dir"
  - "executor_reasoning"
  - "executor_service_tier"
  - "executor_timeout"
  - "lineage_timeout_hours"
  - "resource_map_emit"
  - "fanout_executors"
  - "fanout_concurrency"
workflow: .skilled/commands/deep/assets/deep-research.yaml
```

## outputTemplate

```yaml
block: outputTemplate
promptPackPath: .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl
requiredArtifacts:
  - "{state_paths_iteration_pattern} iteration narrative markdown"
  - "{state_paths_state_log} append-only canonical JSONL iteration record"
  - "{state_paths_delta_pattern} per-iteration delta JSONL"
validation: "YAML-owned post-dispatch validation rejects missing or malformed artifacts."
```

## writeBoundary

```yaml
block: writeBoundary
approvedRoot: "{artifact_dir} resolved from spec_folder for research"
allowed:
  - "{state_paths_iteration_pattern}"
  - "{state_paths_state_log} append only"
  - "{state_paths_delta_pattern}"
  - "{state_paths.research_output} only when progressive synthesis is enabled"
  - "idea capture files only when explicitly allowed and packet-local"
readOnly:
  - "{state_paths_strategy}"
  - "{state_paths_registry}"
  - "{state_paths_dashboard}"
  - "command Markdown"
  - "workflow YAML assets"
  - "agent definitions"
  - "compiled contracts other than the selected build target"
banned:
  - "delete, rename, move, or truncate operations outside the allowed list"
  - "writes outside the resolved research packet"
  - "implementation fixes during research execution"
```

## executorContract

```yaml
block: executorContract
appliesWhen:
  executionMode: AUTONOMOUS
  writeBoundaryResolved: true
rules:
  - "The command Markdown resolves setup and selects YAML; YAML owns dispatch, workflow steps, and artifact writes."
  - "Executor dispatch must preserve route intent, selected mode, target agent, write boundary, and artifact paths."
  - "Native and CLI executors must produce only the required prompt-pack artifacts inside the resolved boundary."
  - "Fan-out receipt parity is not claimed here; fan-out remains governed by the workflow runner and merge contract."
  - "Missing or invalid receipt evidence makes route claims advisory only and forbids findings output."
```

## refs

```yaml
block: refs
dispatchReceipt:
  writer: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts
  validator: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/post-dispatch-validate.ts
  rule: "Reference the existing intent/completion receipt pair and validator; do not copy receipt logic into the command contract."
progressRecord:
  writer: .skilled/skills/system-deep-loop/shared/progress/progress-record.cjs
  rule: "Reference additive started/completed progress records as liveness evidence; progress records are not iteration, convergence, or completion records."
```

## tools

```yaml
block: tools
allowed:
  - "Read"
  - "Write"
  - "Edit"
  - "Bash"
  - "Grep"
  - "Glob"
  - "Task"
  - "WebFetch"
permittedByExecutor:
  native:
    - "Read"
    - "Write"
    - "Edit"
    - "Bash"
    - "Grep"
    - "Glob"
    - "WebFetch"
  cli-opencode:
    - "headless command execution through YAML-owned audited dispatch only"
  cli-claude-code:
    - "headless command execution through YAML-owned audited dispatch only"
```

## absorptionAbort

```yaml
block: absorptionAbort
rule: "Producing findings without a dispatch receipt is role absorption; write no findings."
writePolicy: "If receipt evidence is absent, invalid, or mismatched to command intent, emit an abort status and leave finding artifacts unwritten."
```
