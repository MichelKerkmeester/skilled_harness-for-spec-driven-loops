---
title: "Spec Kit: Doctor flags and governance"
description: "Feature catalog for doctor commands, configuration contracts and governance."
version: 2.0.11.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "doctor commands"
  - "/doctor"
  - "run doctor subsystem diagnostic"
  - "skill advisor rebuild doctor"
  - "how do I diagnose and repair a spec-kit subsystem"
  - "runtime config contract"
  - "config.jsonc"
  - "workflow config loader"
  - "script runtime configuration"
  - "filter config contract"
  - "filters.jsonc"
  - "content-filter pipeline"
  - "noise dedupe quality thresholds"
  - "feature flag governance"
  - "manage feature flags"
  - "flag sunset and audit"
  - "compiled routing kill switch"
  - "SPECKIT_COMPILED_ROUTING"
---

# Spec Kit: Doctor flags and governance

[All features](feature-catalog.md) · [Doctor commands overview](#doctor-commands-overview) · [Runtime config contract](#runtime-config-contract) · [Filter config contract](#filter-config-contract) · [Feature flag governance](#feature-flag-governance)

---

## Doctor commands overview

Run one of these commands to diagnose and repair a spec-kit subsystem. Each router owns the routes of one subsystem, and all of them read one route manifest that one CI assertion checks.

**Example:** `/doctor:setup`

### How it works

#### The routers

- The eighteen routers split checks by subsystem and dispatch to their subsystem routes, from `/doctor:speckit` and `/doctor:skill-advisor` to `/doctor:setup`, `/doctor:install` and `/doctor:overlay`.
- `/doctor:speckit` takes no target and diagnoses spec-kit retrieval: the trigger index, its lookup and the ripgrep recipes.
- `/doctor:skill-advisor <target>` owns six targets: `tune`, `rebuild`, `skill-graph-freshness`, `router-reach`, `skill-budget` and `parent-skill`. The `rebuild` target rebuilds `skill-graph.sqlite` through the advisor CLI behind a backup.
- `/doctor:deep-loop` takes only `--scope`, and `/doctor:runtime-mirrors` takes no arguments.
- `/doctor:ci <report|scaffold|toggle>` owns three targets for GitHub Actions workflows. `report` (the default, read-only) lists every workflow with its switch state. `scaffold` writes one new workflow after a yes. `toggle` changes one switch variable after a yes, but it refuses to switch off the master or message-contract switch.
- `/doctor:sk-skill <check|convert>` covers skill format work, and `/doctor:agents-md <check|embed|restore>` covers the root instruction file.
- `/doctor:helper` names the command that fits a described problem.
- `/doctor:setup` takes no target. It is the read-only onboarding check across all of them: it lists every doctor command and runs the sk-code setup, sk-git setup, trigger index, runtime mirror, skill advisor status and hook delivery checks read-only, naming one repair command per failing check.
- Standalone `/doctor:update` carries check, align, gated apply, rollback, record-base and compat actions and owns release migration.
- `/doctor:mcp install|debug`, `/doctor:env`, `/doctor:sk-code` and `/doctor:git <hooks|standards|setup>` follow. `/doctor:symlink <check|link|unlink>`, `/doctor:install` and `/doctor:overlay <status|apply|repin>` complete the set, and the last three put Skilled into a project repo and keep a vendored copy's overlays current.
- The spec-kit retrieval, skill-advisor, deep-loop, runtime-mirrors, update, MCP-infrastructure, skill-format and root instruction-file routes survive. The memory and causal-graph routes were removed with the engine, and the standalone rebuild orchestrator was removed in favor of `/doctor:skill-advisor rebuild`.

#### How dispatch works

- The route manifest declares every target's location and mutation class so Gate 3 can be answered per-route before execution.
- Routes marked `read-only` may inspect and report without a spec-folder write path.
- `add-only` routes may create scoped logs, snapshots or evidence after Gate 3 is satisfied.
- `mutates` routes follow the same spec-folder discipline as any other file or database mutation.
- A CI assertion verifies the manifest against the router source.

#### The agents-md targets

- `/doctor:agents-md <check|embed|restore>` reads the root instruction file against the shipped manifest, embeds the shipped sections plus one repository block after a plan digest and restores the paths one recorded run wrote.
- `check` is the default and read-only. It reports twelve rows from the shipped manifest: the install state, the sections lost or reordered, how current each shipped body is, every pin, the size ceiling, the shape of the repository block, the lines only the repository carries, each runtime copy and the template's own purity. It reads `UNKNOWN` rather than `PASS` for a row it cannot prove.
- A section Skilled shipped before and no longer ships is `retired`: the check lists it and an embed removes it.
- A document that carries the line `<!-- skilled:adapted -->` is `adapted`: the check reports its sections without judging them, and an embed refuses to write it and names `git merge-file` instead.
- `embed` composes every target in memory and prints the targets, the diffs, the new block, the budget, the preservation ledger and a plan digest. It writes only when that digest comes back. It backs up every path it will touch, writes inside its own allowlist and proves against the bytes on disk that no repository line was dropped, restoring from the backup itself when one was.
- `restore` puts back exactly the paths one recorded run's `manifest.json` names. A repository already in its target state gets `NOTHING TO DO`, and no route stages or commits anything.

#### Where the scenarios live

- Every command's `DOC` scenarios live in the `system-skilled-doctor` playbook, the skill that owns every doctor command. The playbook peer at `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/` holds them, including the live-session rows for `/doctor:agents-md`, which record what a real session actually sees rather than what the engines write.
- Scenarios that test a skill mode through its doctor command stay in that skill's playbook, such as `CQ-023` in sk-code-quality and the two foreign-repository scenarios in sk-code-ci. `/doctor:overlay` is covered by the `system-skilled-doctor` playbook's `overlays/` category instead.
- The `/doctor:ci` script tests are `ci-report.test.cjs` and `doctor-ci-contract.test.cjs` in `.skilled/commands/doctor/scripts/tests/`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/speckit.md` | Document | `/doctor:speckit` spec-kit retrieval diagnostic, no target |
| `.skilled/commands/doctor/skill-advisor.md` | Document | `/doctor:skill-advisor <target>` argv-positional dispatch for the six advisor targets |
| `.skilled/commands/doctor/deep-loop.md` | Document | `/doctor:deep-loop` coverage-graph and convergence diagnostic |
| `.skilled/commands/doctor/runtime-mirrors.md` | Document | `/doctor:runtime-mirrors` mirror-parity diagnostic |
| `.skilled/commands/doctor/sk-code.md` | Document | `/doctor:sk-code setup` read-only sk-code setup check |
| `.skilled/commands/doctor/setup.md` | Document | `/doctor:setup` read-only onboarding check that lists every doctor target and runs six setup checks |
| `.skilled/commands/doctor/helper.md` | Document | `/doctor:helper` free-text routing over the route manifest, with a read-only pick run in place and a writing pick handed back as one line |
| `.skilled/commands/doctor/agents-md.md` | Document | `/doctor:agents-md <check\|embed\|restore>` three targets over one shipped manifest, with `check` as the bare-command target |
| `.skilled/commands/doctor/symlink.md` | Document | `/doctor:symlink <check\|link\|unlink>` framework links into another project repo, with the read-only `check` as the bare-command target |
| `.skilled/commands/doctor/install.md` | Document | `/doctor:install` read-only guide that checks the two builds, runs the symlink check and prints the ordered setup commands |
| `.skilled/commands/doctor/overlay.md` | Document | `/doctor:overlay <status\|apply\|repin>` overlay check, apply and re-pin to a newer upstream commit for a vendored Skilled tree, with the read-only `status` as the bare-command target |
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | Config | The shipped sections, pins, runtime copies, size ceiling and router rows, plus the generated `derived` key that carries each body's hash |
| `.skilled/commands/doctor/scripts/agents-md-check.cjs` | Code | The read-only check: twelve rows A1 to A12, `--root` and `--json` and exit 0, 1 or 2 |
| `.skilled/commands/doctor/scripts/agents-md-embed.cjs` | Code | `plan`, `apply --plan-digest` and `restore --run`, with the backup, the write allowlist and the post-write preservation proof |
| `.skilled/commands/doctor/scripts/agents-md-manifest.cjs` | Code | `--write` and `--check` for the manifest's `derived` key and the refusal of a heading the authored rows do not cover |
| `.skilled/commands/doctor/_routes.yaml` | Config | Route manifest exposing each target's location and mutation class |
| `.skilled/commands/doctor/update.md` | Document | `/doctor:update` release-aware check, align, apply, rollback, record-base and compat workflows |
| `.skilled/commands/doctor/mcp.md` | Document | `/doctor:mcp install\|debug` MCP infra surface |
| `.skilled/commands/doctor/env.md` | Document | `/doctor:env` guided environment switches |
| `.skilled/commands/doctor/git.md` | Document | `/doctor:git <hooks\|standards\|setup>` hook gate settings, `.sk-git/` rule changes and a read-only setup check |
| `.skilled/commands/doctor/ci.md` | Document | `/doctor:ci report\|scaffold\|toggle` GitHub Actions workflow report, scaffold and switch toggle |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/README.md` | Playbook | Scope of the doctor scenarios and the shared DOC- ID series |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-setup-run.md` | Playbook | Tries the `/doctor:setup` umbrella run: every target listed, the six read-only legs and one repair command per failing leg |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-helper-read-only-pick.md` | Playbook | Tries `/doctor:helper` ranking a described problem over the route manifest, with a read-only pick run in place |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-speckit-retrieval-healthy.md` | Playbook | Tries `/doctor:speckit` against a fresh trigger index, with a working lookup and ripgrep recipes |
| `.skilled/commands/doctor/scripts/route-validate.sh` | Code | CI assertion that verifies the route manifest against the router source |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs` | Playbook | Operator-scenario contract check for the playbook that holds the doctor scenarios |
| `.skilled/skills/sk-doc/scripts/validate_document.py` | Code | Markdown structure and HVR validator for the playbook README and category overview |
| `.skilled/commands/doctor/scripts/tests/agents-md-manifest.test.cjs` | Code | The manifest generator: the 38 sections, the match prefixes, the pins, the release history and every refusal |
| `.skilled/commands/doctor/scripts/tests/agents-md-check.test.cjs` | Code | The check engine over the nine composed fixture recipes: the state each one plants, the retired and adapted states, the row it must fail, the exit codes, JSON parity and the tree digests |
| `.skilled/commands/doctor/scripts/tests/agents-md-embed.test.cjs` | Code | The embed engine: the plan writing nothing, the digest refusal, the allowlist, the preservation proof, the retired sections, the adapted refusal, the restore and the second run's `NOTHING TO DO` |

---

## Runtime config contract

Use this to change a script runtime setting in `config/config.jsonc`, such as `maxResultPreview` or `timezoneOffsetHours`. The loader in `runtime/cli/core/config.ts` reads the file, and only part of what the file declares is live.

### How it works

- `config/config.jsonc` is the editable JSONC surface for the script-side runtime configuration loader in `runtime/cli/core/config.ts`.
- The file documents a much broader system shape than the current loader actually consumes, so the live contract is split into two layers: active top-level workflow keys that are merged into `WorkflowConfig` and documentation-only sections that remain in the file as reference material for hardcoded MCP/runtime behavior elsewhere.
- In practice `config.jsonc` is authoritative for a small legacy subset of script settings, while the rest of the file is descriptive rather than binding.
- The present-day contract is intentionally conservative: top-level workflow knobs are safe to override through `config.jsonc`, while deeper subsystem sections are reference documentation rather than a guaranteed control plane.

The shipped runtime contract is:

| Contract Area | Current Reality |
|---|---|
| Loader path | `runtime/cli/core/config.ts` reads `config/config.jsonc`, strips JSONC comments with `stripJsoncComments()`, parses the file, shallow-merges user values onto defaults, then validates the resulting `WorkflowConfig`. |
| Active file-backed keys | The keys currently present in Section 1 and consumed directly from `config.jsonc` are `maxResultPreview`, `maxConversationMessages`, `maxToolOutputLines`, `messageTimeWindow`, `contextPreviewHeadLines`, `contextPreviewTailLines` and `timezoneOffsetHours`. |
| Runtime-only defaults | Additional `WorkflowConfig` fields are live in the loader but are not currently declared in `config.jsonc`: `maxFilesInMemory`, `maxObservations`, `minPromptLength`, `maxContentPreview`, `toolPreviewLines`, `toolOutputMaxLength`, `timestampMatchToleranceMs`, `qualityAbortThreshold` and `learningWeights`. These come from hardcoded defaults unless a matching top-level key is added to the file. |
| Validation behavior | Positive-number fields are range-checked, `timezoneOffsetHours` must stay within `-12` to `14`, `learningWeights.*` must stay within `0..1` and legacy `qualityAbortThreshold` values above `1` are auto-normalized from a `1..100` scale to `0.0..1.0`. Invalid values log warnings and fall back to defaults instead of throwing. |
| Exported runtime surface | After loading, the module freezes `STATIC_CONFIG` and exposes a mixed static/mutable `CONFIG` object where the file-backed values become uppercase runtime constants such as `MAX_RESULT_PREVIEW`, `MESSAGE_TIME_WINDOW` and `TIMEZONE_OFFSET_HOURS`. |
| Documentation-only sections | The `triggerSurfacing`, `importanceTiers`, `contextTypeDetection`, `accessTracking`, `constitutionalTier`, `confidenceTracking` and `templates` sections remain in `config.jsonc`. The retired `semanticSearch`, `memoryIndex`, `memoryDecay`, `hybridSearch` and `checkpoints` sections were removed with the memory database, but the file itself says only Section 1 is active. These sections are currently explanatory metadata for hardcoded runtime behavior in other modules, not values bound by `runtime/cli/core/config.ts`. |
| Failure mode | Empty, missing or invalid JSONC falls back to the loader defaults with warning logs. The loader never throws on config parse or validation failures. |

#### Boolean toggle surfaces

Outside Section 1, `config/config.jsonc` currently declares the following boolean-valued toggle surfaces. These booleans are present in the editable JSONC file, but under the current loader contract they remain documentation-only reference metadata unless a consuming module reads them directly.

| JSON path | Default | Current role |
|---|---|---|
| `triggerSurfacing.enabled` | `true` | Documents trigger-based memory surfacing as enabled. |
| `importanceTiers.constitutional.decay` | `false` | Documents that constitutional memories should not decay. |
| `importanceTiers.constitutional.alwaysSurface` | `true` | Documents unconditional surfacing intent for constitutional memories. |
| `importanceTiers.critical.decay` | `false` | Documents that critical memories should not decay. |
| `importanceTiers.important.decay` | `false` | Documents that important memories should not decay. |
| `importanceTiers.normal.decay` | `true` | Documents that normal memories are decay-eligible. |
| `importanceTiers.temporary.decay` | `true` | Documents that temporary memories are decay-eligible. |
| `importanceTiers.deprecated.decay` | `false` | Documents that deprecated spec-doc records should not decay further. |
| `importanceTiers.deprecated.excludeFromSearch` | `true` | Documents search exclusion for deprecated spec-doc records. |
| `contextTypeDetection.enabled` | `true` | Documents automatic context-type detection as enabled. |
| `contextTypeDetection.rules.decision.requiresAskUser` | `true` | Documents that decision contexts are expected to require user confirmation. |
| `accessTracking.enabled` | `true` | Documents access-based score boosting as enabled. |
| `constitutionalTier.enabled` | `true` | Documents constitutional-tier injection as enabled. |
| `constitutionalTier.alwaysSurface` | `true` | Documents always-surface behavior for the constitutional tier. |
| `confidenceTracking.enabled` | `true` | Documents confidence tracking and promotion logic as enabled. |

### Limits

- Most of the file is not live. The documentation-only sections are explanatory metadata for hardcoded runtime behavior in other modules, not values bound by `runtime/cli/core/config.ts`. Runtime-only `WorkflowConfig` fields come from hardcoded defaults unless a matching top-level key is added to the file.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/config/config.jsonc` | Config | Editable JSONC source containing the active legacy keys plus documentation-only sections 2-11 |
| `.skilled/skills/system-spec-kit/runtime/cli/core/config.ts` | Code | Parses JSONC, merges defaults, validates `WorkflowConfig` and exports frozen runtime constants |
| `.skilled/skills/system-spec-kit/config/README.md` | Document | States that only Section 1 keys are used at runtime and distinguishes `filters.jsonc` from the core config loader |
| `runtime/cli/tests/runtime-memory-inputs.vitest.ts` | Test | Legacy `qualityAbortThreshold` normalization and explicit config-input failure handling in the script runtime |
| `manual-testing-playbook/feature-flag-reference/runtime-config-contract.md` | Playbook | End-to-end sandbox verification of Section 1 overrides, invalid values and documentation-only sections |

### Related

- [Filter config contract](#filter-config-contract)

---

## Filter config contract

Use this to tune the content-filter pipeline in `config/filters.jsonc`, for example the noise floor or the dedupe threshold.

### How it works

- `config/filters.jsonc` is the file-backed contract for the content-filter pipeline used by `runtime/cli/lib/content-filter.ts`. It controls whether the pipeline runs, the ordered stage list and the threshold values for noise rejection, deduplication and quality scoring.
- Unlike `config.jsonc`, this file is loaded directly by the filter implementation in `runtime/cli/lib/content-filter.ts` rather than by the core runtime loader. Its values are actively consumed at runtime.

The shipped filter contract is:

| Contract Area | Current Reality |
|---|---|
| Loader path | `runtime/cli/lib/content-filter.ts` reads `config/filters.jsonc`, strips JSONC comments, parses the file and deep-merges user values onto a built-in `FilterConfig` default object. |
| Pipeline gate | `pipeline.enabled: true` keeps the filter active by default. If this flag is turned off, `filter()` returns the original prompt list without applying noise, dedupe or quality stages. |
| Stage order | `pipeline.stages` is consumed in declared order and currently ships as `["noise", "dedupe", "quality"]`. The pipeline checks `includes(...)` for each named stage, so the array controls both which stages run and the intended sequencing. |
| Noise contract | `noise.enabled: true`, `minContentLength: 15` and `minUniqueWords: 3` tighten the quality floor beyond code defaults (`5` and `2`). The config supports optional custom regex `patterns`, but the current file does not define any, so runtime filtering relies on the built-in `NOISE_PATTERNS` set plus wrapper stripping via `STRIP_PATTERNS`. |
| Deduplication contract | `dedupe.enabled: true`, `hashLength: 300` and `similarityThreshold: 0.70` override the loader defaults (`200` and `0.85`). Exact duplicates are removed through hash-plus-normalized-content checks. Near-duplicates are removed when `calculateSimilarity()` meets or exceeds the configured threshold. |
| Quality contract | `quality.enabled: true` and `warnThreshold: 20` keep the scorer active. Weighted factors remain `uniqueness: 0.30`, `density: 0.30`, `fileRefs: 0.20` and `decisions: 0.20`, which together produce the score used by `isLowQuality()`. |
| Merge behavior | The loader preserves omitted nested defaults. `createFilterPipeline()` performs another deep merge for any caller-supplied overrides, so ad hoc runtime options can override file-backed values without losing unspecified nested fields like `pipeline.stages` or `quality.factors`. |
| Failure mode | Invalid or unreadable JSONC logs a warning and falls back to the built-in defaults. The filter pipeline remains available even when the file cannot be parsed. |

- The live contract is therefore both file-driven and code-guarded: `filters.jsonc` sets the thresholds operators are expected to tune, while hardcoded patterns and defaults keep the filter operational if the file is absent or malformed.

### Limits

- Invalid or unreadable JSONC logs a warning and falls back to the built-in defaults. The filter pipeline remains available even when the file cannot be parsed.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/config/filters.jsonc` | Config | Editable JSONC source for pipeline ordering, stage enablement and threshold values |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/content-filter.ts` | Code | Loads and merges filter config, applies noise filtering, deduplication, quality scoring and fallback defaults |
| `.skilled/skills/system-spec-kit/config/README.md` | Document | Describes the three-stage filter pipeline and notes that `filters.jsonc` is loaded directly by the content-filter module |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/feature-flag-reference/filter-config-contract.md` | Playbook | Tries the pipeline gate, the stage order, the configured thresholds, partial overrides and the malformed-file fallback |

### Related

- [Runtime config contract](#runtime-config-contract)

---

## Feature flag governance

Use this to add, retire or audit a feature flag and to read the `SPECKIT_COMPILED_ROUTING` gate.

Feature flags turn new features on or off without changing the code itself, like light switches for functionality. This governance tracks which switches exist, who controls them and when old ones should be retired so the collection does not grow out of control.

This entry is cross-cutting rather than spec-kit-local: six other catalogs link here for the compiled-routing contract, and the advisor's `advisor_recommend` entry reads the same flag.

**Example:** `node .skilled/bin/compiled-route-status.cjs --hub <hub> | --all`

### How it works

#### The governance targets

- Scoring signals, rollout switches and roadmap flags accumulate until nobody knows what is enabled. The governance framework answers that with process targets rather than runtime caps: keep the active flag surface small, give each flag an explicit sunset window and run periodic audits that diff code-declared flags against the documented table.
- A flag is governed when its row records four things: its default state, the env var that controls it, the automation it gates and the version it was added in. A flag present in code but absent from the table is drift, and drift is a tracked remediation item rather than a note in a transcript.
- Retirement is part of the contract, not a cleanup someone gets to later. A flag that has reached its sunset window is either removed with the code path it gated or re-argued with a new window. Leaving it declared and inert is the failure this policy exists to prevent.
- The audit is the enforcement mechanism, and it runs against the documented table rather than against memory.
- The memory engine's own flag family (retention sweeps, embedding cache and retry, launcher idle timeout, index scans and the roadmap phase flags) was retired wholesale with that engine. Those rows are gone from the table rather than deprecated in place, which is what this policy asks for.

#### Default semantics after the memory decommission

- The default-on/explicit-opt-out helper and its `SPECKIT_ROLLOUT_PERCENT` partial-rollout gate lived inside the memory engine and went with it.
- There is no longer one shared runtime helper that decides a flag's default. Each surviving flag declares its own default at its own read site and the table records that default. `SPECKIT_COMPILED_ROUTING` documents its own shape below. It is deliberately not default-on.

#### The compiled-routing flag

- `SPECKIT_COMPILED_ROUTING` is the tri-state gate for serving the compiled per-hub router contract instead of a hub's prose smart-router. The flag itself ships **unset**, never forced on.
- Parsing is single-sourced: `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` and `.skilled/skills/system-skilled-advisor/runtime/lib/compiled-routing-flag.ts` share the same tri-state semantics.

| Value | Resolution |
|---|---|
| unset | Resolves through each file's own per-hub default-on cohort |
| `1` | Force-enables compiled resolution wherever a hub also carries a compiled activation manifest |
| `0`, `false`, `off` | Explicit fleet-wide kill-switch: forces legacy regardless of manifest or cohort state |
| anything else | Fails closed to legacy |

- Eligibility is the hub set listed in the compiled-routing hub registry `.skilled/bin/lib/compiled-routing/hub-registry.json`, which `COMPILED_ROUTING_HUBS` in `.skilled/skills/system-skilled-advisor/runtime/lib/compiled-routing-flag.ts` and the runtime engine both read: `sk-code`, `system-deep-loop`, `mcp-tooling`, `system-cli-orchestration`, `sk-doc`, `sk-design`, `mcp-browser-use` and `system-skilled-bots`. A hub is added with its rollout folder and one registry entry.
- Serving additionally requires the hub's promoted activation manifest (`.skilled/bin/lib/compiled-routing/013-live-activation/activation/<hub>/manifest.json`) to report `servingAuthority: "compiled"`, so the flag alone lights no hub.
- Serving status for any hub is readable via the example command. It emits one stable JSON record per hub with a `causeCode`.
- The `causeCode` separates expected drift (`flag-off`, `legacy-authority` and `missing-manifest`, where the flag or manifest intentionally withholds compiled serving) from a genuine break (`engine-throw`, where flag and manifest both authorize compiled serving but the engine itself fails).
- `compiled-serving` means the hub is actually being served compiled right now. The full set in `compiled-route-status.cjs` also carries `stale-manifest`, `identity-mismatch` and `compile-error` for a manifest that no longer matches its inputs.
- Default-on for a hub is a staged, per-hub cutover, never the flag's own shipped default, gated on that hub passing parity, serving-status, fallback and rollback checks first. The cutover is complete for every eligible hub in both the runtime resolver's cohort and the advisor enrichment's `DEFAULT_ON_HUBS`, so an unset flag currently resolves to compiled for all of them.
- The explicit `=0` override is the fleet-wide kill-switch: it forces every eligible hub back to legacy routing regardless of any hub's individual manifest or cohort state. It works independent of `SPECKIT_COMPILED_ROUTING_DEBUG` (unset/OFF by default), which only emits debug-gated stderr breadcrumbs on a fallback and never changes what is served.

#### Key files

- `.env.example` documents `SPECKIT_COMPILED_ROUTING` and `SPECKIT_COMPILED_ROUTING_DEBUG`. `runtime/ENV-REFERENCE.md` carries the other governed flags but not these two.
- `.env.example` is the operator-facing copy of the same surface. A flag documented in one and missing from the other is drift.
- `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` is the runtime tri-state flag parser and the manifest serving-authority gate.
- `.skilled/skills/system-skilled-advisor/runtime/lib/compiled-routing-flag.ts` is the advisor-side single-sourced tri-state parser, the `COMPILED_ROUTING_HUBS` eligibility set and the `DEFAULT_ON_HUBS` cohort.
- `.skilled/bin/compiled-route-status.cjs` is the per-hub serving-status probe emitting the drift-vs-break `causeCode` contract.
- `.skilled/bin/compiled-route.cjs` is the public front door callers use to resolve a hub's route. It delegates to the runtime resolver.
- `.skilled/bin/system-skilled-advisor-launcher.cjs` is the child-process env allowlist that forwards `SPECKIT_COMPILED_ROUTING` to the spawned advisor daemon.

### Limits

- A governance target is not a runtime guardrail. Nothing in the runtime enforces a ceiling on how many flags exist. The audit is what catches an over-grown surface, and it only catches what someone runs it against.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/manual-testing-playbook/governance/feature-flag-governance.md` | Playbook | Tries the governance-column audit over the surviving flag read sites and the `SPECKIT_COMPILED_ROUTING` kill-switch across the eligible hubs |

### Related

- [advisor_recommend Command](../../../system-skilled-advisor/references/feature-catalog/features--advisor-recommend.md#advisor_recommend-command) - the `advisor_recommend` consumption path that reads this same `SPECKIT_COMPILED_ROUTING` flag to attach or omit `compiledRoute`
- [Template compliance contract enforcement](features--templates-and-frontmatter.md#template-compliance-contract-enforcement) - the 3-layer template compliance architecture (agent contracts + post-write validation + runtime schema enforcement)
