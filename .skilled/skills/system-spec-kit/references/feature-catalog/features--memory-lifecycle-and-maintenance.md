---
title: "Spec Kit: Memory lifecycle and maintenance"
description: "Feature catalog for spec-doc quality and metadata, lifecycle and maintenance."
version: 1.6.5.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "spec-doc structure validator"
  - "spec-doc-structure.ts"
  - "frontmatter continuity block validation"
  - "merge legality check"
  - "fail-close malformed spec doc"
  - "spec folder description discovery"
  - "description.json metadata"
  - "short-circuit vector search"
  - "per-folder identity card"
  - "folder-level search routing"
  - "post-save quality review"
  - "frontmatter vs JSON payload comparison"
  - "severity-graded findings after save"
  - "post-save propagation check"
  - "quality review before indexing"
  - "speckit autopilot lifecycle"
  - "speckit unattended"
  - "SPECKIT_AUTOPILOT_RESULT"
  - "branch-preserved speckit failure"
  - "unattended task metadata"
  - "doctor router and manifest-driven dispatch"
  - "_routes.yaml"
  - "dispatch doctor manifest"
  - "argv-positional subsystem route"
  - "how do I add a new doctor route"
---

# Spec Kit: Memory lifecycle and maintenance

[All features](feature-catalog.md) · [Spec-doc structure validator](#spec-doc-structure-validator) · [Spec folder description discovery](#spec-folder-description-discovery) · [Post-save quality review](#post-save-quality-review) · [Speckit autopilot lifecycle](#speckit-autopilot-lifecycle) · [Doctor router and manifest-driven dispatch](#doctor-router-and-manifest-driven-dispatch)

---

## Spec-doc structure validator

Use this to check a spec doc before a routed save accepts it into the canonical spec-doc surface. It is the last structural checkpoint. It fails closed when the document contract is broken.

### How it works

The validator fail-closes malformed frontmatter continuity blocks, merge legality, sufficiency, contamination and post-save fingerprint checks before a spec doc is accepted. It does not try to infer meaning. It makes sure the document contract is intact, the frontmatter continuity block stays thin and the write does not leak across anchors or silently corrupt the rendered doc.

`runtime/lib/validation/spec-doc-structure.ts` exposes five canonical continuity rules through `validate.sh --strict`:

- `FRONTMATTER_MEMORY_BLOCK` verifies that the `_memory.continuity` block exists, is well-formed and stays within the compact size budget.
- `MERGE_LEGALITY` checks that the requested edit is legal for the current anchor and section shape.
- `SPEC_DOC_SUFFICIENCY` rejects routed writes that do not leave enough durable content behind.
- `CROSS_ANCHOR_CONTAMINATION` rejects writes that spill content into the wrong anchor or section.
- `POST_SAVE_FINGERPRINT` confirms the rendered output matches the expected post-save fingerprint and did not drift during write promotion.

The validator is wired into the save pipeline and the dedicated regression suite, so structural failures are caught before canonical continuity writes can land.

### Limits

- Its former memory-save caller is gone.

### Source

| File | Type | Role |
|---|---|---|
| `runtime/lib/validation/spec-doc-structure.ts` | Code | Five-rule validator bridge for phase 018 spec-doc writes |
| `runtime/cli/lib/validator-registry.json` | Config | Registers the rule as `ts:spec-doc-structure` so `validate.sh` runs it |
| `runtime/cli/spec/validate.sh` | Code | Rule exposure and `--strict` orchestration surface |
| `runtime/tests/spec-doc-structure.vitest.ts` | Test | Rule-level validator coverage |
| `runtime/tests/gate-d-regression-quality-gates.vitest.ts` | Test | Gate D regression coverage for the validator bridge |
| `manual-testing-playbook/memory-quality-and-indexing/spec-doc-structure-validator-and-continuity-frontmatter.md` | Playbook | Tries the five fail-closed rules and the thin `_memory.continuity` block |

---

## Spec folder description discovery

Use this to give every spec folder a short identity card. Tools read the card instead of scanning every document, like reading the label on a drawer instead of opening it.

### How it works

Each spec folder has its own `description.json` containing identity metadata (`specId`, `folderSlug`, `parentChain`) and memory tracking fields (`memorySequence`, `memoryNameHistory`). These per-folder files are the primary source of truth.

#### Generation

- `create.sh` auto-generates the file on folder creation, and the spec-doc record save workflow updates it.
- A one-time backfill using `generate-description.js` populated `description.json` across the existing spec inventory, so per-folder descriptions are present repository-wide and not only for newly created folders.
- A centralized `descriptions.json` aggregation layer remains for backward compatibility.
- `generateFolderDescriptions()` prefers fresh per-folder files and falls back to `spec.md` extraction when `description.json` is missing or stale (meaning `spec.md` was modified after `description.json`).

#### Consumers

- The consumer that used the aggregate to short-circuit a vector query was the memory server, and it is gone.
- What survives is the producer. `description.json` is generated per folder and read directly by the tools that need a packet's identity and by the trigger-index generator.
- The trigger-index generator folds each packet's declared `trigger_phrases` into `runtime/data/trigger-index.json`. Prompt-to-packet routing runs through that index rather than through description-based query routing.

#### Validation and safety

- `ensureUniqueMemoryFilename()` prevents generated continuity artifact filename collisions by appending `-1`, `-2`, etc. suffixes when a filename already exists in the target directory.
- After exhausting numeric suffixes, `ensureUniqueMemoryFilename()` falls back to a `crypto.randomBytes(6)` hex suffix instead of SHA1.
- `loadPerFolderDescription()` performs full schema validation instead of trusting parsed JSON shape. `specId` must be a string, `parentChain` must be an array and `memorySequence` must be a number.
- Array element type guards use `.every()` checks so `parentChain`, `memoryNameHistory` and `keywords` only admit strings.
- Description extraction reuses imported `stripYamlFrontmatter()` from `content-normalizer.ts` instead of ad hoc inline frontmatter stripping.
- Path containment is hardened in both `generatePerFolderDescription()` and `generate-description.ts` via `realpathSync()` plus a `path.sep` boundary guard to block traversal and prefix-bypass attacks.
- Description and cache writes use atomic temp files with `crypto.randomBytes(4)` suffixes, `fsyncSync()`, `renameSync()` and `try/finally` cleanup for crash safety.
- In the workflow layer, `memorySequence` updates use `Number(existing.memorySequence)` with safe-integer clamping before incrementing, keeping invalid numeric values from escaping into the saved `memoryNameHistory` ring buffer state.

#### Discovery and edge cases

- During mixed-mode discovery, fresh per-folder files win, stale or corrupt existing files are repaired from `spec.md` and missing files fall back cleanly to `spec.md` without forcing an implicit backfill write.
- Blank `spec.md` files still produce a valid per-folder `description.json`. The stored `description` field remains an empty string, while aggregate discovery continues to derive a folder-name fallback label from the path when needed.

### Source

| File | Type | Role |
|---|---|---|
| `runtime/lib/search/folder-discovery.ts` | Code | Spec folder auto-discovery, description extraction, stale/fallback preference, auto-repair, per-folder CRUD and `stripYamlFrontmatter()` reuse from the parsing layer |
| `runtime/cli/spec-folder/generate-description.ts` | Code | Per-folder description.json generator |
| `runtime/lib/parsing/content-normalizer.ts` | Code | Provides `stripYamlFrontmatter()` used by `folder-discovery.ts` for description extraction |
| `runtime/cli/utils/slug-utils.ts` | Code | ensureUniqueMemoryFilename collision prevention |
| `runtime/cli/core/workflow.ts` | Code | Memory tracking integration (`memorySequence` increment, `memoryNameHistory` ring buffer and invalid-value hardening via `Number()` coercion) |
| `runtime/cli/spec/create.sh` | Code | Auto-generation on folder creation |
| `runtime/tests/folder-discovery.vitest.ts` | Test | PerFolderDescription schema, generation, required-field/array validation, path-containment hardening, `slugifyFolderName`, CRUD/staleness and CRLF frontmatter stripping |
| `runtime/tests/folder-discovery-integration.vitest.ts` | Test | Mixed-mode aggregation, fresh-vs-stale preference, corrupt/missing fallback, cache staleness, regeneration behavior and performance checks |
| `runtime/tests/slug-utils-boundary.vitest.ts` | Test | Slug derivation and collision boundaries |
| `runtime/tests/workflow-memory-tracking.vitest.ts` | Test | Load-mutate-save cycle for `memorySequence` increment and `memoryNameHistory` ring buffer |
| `manual-testing-playbook/memory-quality-and-indexing/spec-folder-description-discovery-pi-b3.md` | Playbook | Confirms per-folder and aggregated routing |
| `manual-testing-playbook/memory-quality-and-indexing/description-json-schema-field-validation.md` | Playbook | Confirms per-folder description metadata matches the schema contract |
| `manual-testing-playbook/memory-quality-and-indexing/description-json-batch-backfill-validation-pi-b3.md` | Playbook | Confirms batch-generated folder descriptions exist and conform to schema |

---

## Post-save quality review

Use this to catch fields that the rendering pipeline silently dropped or degraded after a canonical packet continuity write. It compares the saved frontmatter and continuity metadata against the original JSON payload to detect propagation failures and field-level quality issues.

### How it works

The review catches problems before they become permanent in the index, such as generic titles, path-fragment trigger phrases, missing decisions and a wrong contextType. The original JSON payload is the authoritative source for all comparisons. The review output is machine-readable, so callers and downstream quality monitors can surface actionable per-field failures without parsing prose.

#### Detection checks

1. Generic title: the saved `title` frontmatter field matches a known generic pattern (derived from a file path fragment or a placeholder) rather than reflecting the caller's `sessionSummary`.
2. Path-fragment trigger phrases: one or more entries in `trigger_phrases` frontmatter are file system path fragments rather than natural-language phrases.
3. `importance_tier` mismatch: the saved `importance_tier` differs from the value in the JSON payload, indicating that a heuristic override silently replaced the caller's explicit choice.
4. `decision_count = 0`: the saved frontmatter records zero decisions when the JSON payload contained `keyDecisions` entries, indicating a propagation failure.
5. `contextType` mismatch: the saved `context_type` frontmatter field does not match the `contextType` value from the JSON payload.
6. Generic description: the saved `description` frontmatter field is a short generic fallback rather than a meaningful summary derived from the session content.

#### Severity model

- **HIGH**: title or `trigger_phrases` propagation failure that materially mislabels the saved continuity record.
- **MEDIUM**: `importance_tier` or `decision_count` drift that should be fixed before trusting indexing quality, including `decision_count = 0` when the payload carried `keyDecisions`.
- **LOW**: advisory `context_type` or `description` drift that is worth tightening but does not block the save path.

#### Placement in the save workflow

- Runs as Step 11.75 in the save workflow, after the file write and the trigger-index freshness check, whenever the explicit save follow-ups run. It runs after the retired index step is skipped.
- Runs after `writeMemoryFile()` confirms the file exists on disk, and always after a successful file write.
- Failure findings are reported back to the caller in the save response.

#### Score penalty

- `computeReviewScorePenalty()` computes a numeric `quality_score` adjustment from review findings.
- Penalty per severity: HIGH=-0.10, MEDIUM=-0.05, LOW=-0.02, capped at -0.30 total.
- The penalty is logged to stdout but does NOT modify the saved file, which preserves content-hash-based duplicate detection at the file-write level.

### Limits

- Findings are advisory, not blocking. The save has already landed when the review runs.
- HIGH findings must be patched by hand.

### Source

| File | Type | Role |
|---|---|---|
| `runtime/cli/core/post-save-review.ts` | Code | Post-save review logic: frontmatter comparison, severity classification, machine-readable output, `computeReviewScorePenalty()` export |
| `runtime/cli/core/workflow.ts` | Code | Invokes post-save review at Step 11.75, passes original JSON payload and saved file path |
| `runtime/cli/continuity/generate-context.ts` | Code | CLI entrypoint, delegates save workflow to `workflow.ts` |
| `runtime/cli/utils/input-normalizer.ts` | Code | Normalizes JSON payload fields before comparison (snake_case/camelCase parity) |
| `runtime/cli/tests/post-save-review.vitest.ts` | Test | Severity classification, detection checks, machine-readable output shape, score-penalty computation and coverage of the review's placement and advisory result |
| `manual-testing-playbook/memory-quality-and-indexing/post-save-quality-review.md` | Playbook | Runs the review block that a JSON mode save prints and the reviewer's own suite for issue grading |

### Related

- [JSON mode structured summary hardening](features--session-input.md#json-mode-structured-summary-hardening): the RC1 to RC5 propagation fixes address the root causes that this review detects.

---

## Speckit autopilot lifecycle

Use this to run `/speckit:plan`, `/speckit:implement` and `/speckit:complete` unattended, for scheduled or pipeline-style execution. A failure leaves a machine-readable result and preserves the working branch.

### How it works

`:autopilot`, `:unattended` and `--unattended` form the command envelope. This is distinct from `:auto`. `:auto` removes ordinary confirmation prompts, while autopilot is the unattended lifecycle contract where a failure must leave a machine-readable result and preserve the working branch. The envelope preserves the working branch and keeps the mandatory gates intact.

#### Router contract

- The three command routers parse `:autopilot`, `:unattended` and `--unattended` as execution mode `autopilot`. They explicitly do not alias those flags to `:auto`.
- All three route to their single workflow asset with `execution_mode` bound to `autopilot`.
- Each asset's `unattended_autopilot` block carries the same contract: the workspace choice, the terminal result, the merge rule, branch-preserved failure semantics and the unattended task metadata.

#### Terminal result contract

- Autopilot failures and no-op exits must emit one machine-readable line prefixed with `SPECKIT_AUTOPILOT_RESULT`.
- The terminal reason field is limited to `no_eligible_tasks`, `retry_exhausted`, `verification_failed` and `uncertainty_blocked`.
- Successful completion emits `reason: null`.

#### Branch preservation

- The complete workflow asset defines the unattended sequence as bind workspace, propose unattended work, apply unattended work, archive in place and verify clean.
- The operator chooses the workspace at startup, a worktree or the current branch, and autopilot creates a branch only with `git worktree add -b`.
- Autopilot never merges and never pushes. A run that passed verification reports its branch with `"merged":false` and leaves the merge to the operator.
- On every hard failure, the branch is preserved.

#### Planning metadata

- When planning in autopilot mode, executable `tasks.md` rows must include `agent`, `deps` and `touched-files` metadata.
- If the planner cannot assign those fields with at least medium confidence, the unattended result uses `uncertainty_blocked` instead of stopping with prose-only output.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/speckit/complete.md` | Document | Parses autopilot aliases, defines result contract and routes to the complete workflow asset |
| `.skilled/commands/speckit/plan.md` | Document | Requires unattended task metadata for autopilot planning |
| `.skilled/commands/speckit/implement.md` | Document | Defines branch-preserved failure semantics and terminal reason codes for implementation |
| `.skilled/commands/speckit/assets/speckit-complete.yaml` | Config | Defines the unattended autopilot sequence, result schema, reason codes and task metadata contract |
| `manual-testing-playbook/lifecycle/speckit-autopilot-lifecycle.md` | Playbook | Operator scenario for unattended lifecycle validation: mode routing, task metadata, reason codes, workspace choice, branch preservation and the rule that autopilot never merges |

---

## Doctor router and manifest-driven dispatch

Use this to run a doctor route. Eight doctor routers dispatch 17 route-specific YAML workflows through the canonical `_routes.yaml` manifest. Each route names its owning command.

### How it works

#### The routers and their targets

- `/doctor:speckit` takes no target and runs the spec-kit retrieval diagnostic. Its old `speckit-retrieval` target still works as an optional positional.
- `/doctor:skill-advisor <target>` owns six targets: `tune`, `rebuild`, `skill-graph-freshness`, `router-reach`, `skill-budget` and `parent-skill`.
- `/doctor:deep-loop` takes no target, only `--scope`.
- `/doctor:runtime-mirrors` takes no arguments.
- `/doctor:sk-code` owns one target: `setup`.
- `/doctor:git <target>` owns three targets: `hooks`, `standards` and `setup`.
- `/doctor:ci <target>` owns three targets: `report` (default, read-only), `scaffold` and `toggle` (both mutate after a yes).
- `/doctor:setup` takes no target.

Three standalone companions round out the surface: `/doctor:update` for release updates and release migration, `/doctor:mcp install|debug` for MCP infrastructure repair and `/doctor:env` for environment diagnostics.

Each subsystem keeps its own YAML workflow under `assets/doctor-<target>.yaml`. The split moved routes between routers and left the workflows unchanged, except that the advisor tuning workflow is now `doctor-skill-advisor-tune.yaml`.

#### Trigger path and class

- Manual slash command. The router is operator-driven and no automation triggers it. `/doctor:update` (release updates) and `/doctor:mcp` (MCP infra repair) are also operator-driven companions.
- `/doctor:skill-advisor` with no target shows an interactive target menu.
- `list` or `?` on `/doctor:speckit` or `/doctor:skill-advisor` prints its route manifest table and exits.
- A bare `/doctor:speckit`, `/doctor:deep-loop` or `/doctor:runtime-mirrors` binds that router's single route.

#### Routing contract

- `/doctor:skill-advisor` parses the FIRST positional argument as the target name, then runs a per-target flag parser using only that target's `allowed_flags` from the manifest.
- The positional target is parsed BEFORE any `--flag`. Global flag pre-parse is forbidden. Each target's flag schema is disjoint, and per-target parsing is the only safe order.
- Cross-target flag injection (for example a target-specific flag passed to another target) raises a clear error pointing at the correct command.
- A router that owns one route takes no positional target, and `/doctor:speckit` answers a target another router now owns with a moved-target notice.
- The old `/doctor:speckit <target>` forms for deep-loop, the advisor targets and runtime-mirrors now live on their owning router. `/doctor:speckit` names the new command for a moved target and stops. There are no shim aliases, and Skill Advisor lexical routing absorbs the historical trigger phrases.
- The `--target=<name>` flag is preserved as a compatibility alias. argv-positional is the documented primary form.
- The route manifest is the single source of truth for target metadata: YAML asset, setup variables, allowed flags, mutation class, MCP tools and Skill Advisor trigger phrases. It is also the single source for which subsystems a route may reach, and retired subsystems are removed from it rather than left declared.
- Per-target workflow YAMLs in `assets/` remain stable and self-sufficient.

#### CI assertion

`route-validate.sh` (`route-validate.py` is the python core) asserts the manifest:

- Manifest schema version, a non-empty route list and required keys per route.
- An owning command that names an existing doctor router and no duplicate target names.
- Each `yaml` field references an existing asset.
- Each route's `mcp_tools` is a subset of its router's frontmatter `allowed-tools` union.
- Every route has at least one trigger phrase and target parity between each router and its presentation.

A `--self-test` mode runs three corrupted-fixture probes and confirms each fails. The script's only dependency is Python with PyYAML (no external `yq` required). `route-validate.sh` exits 0 on a clean manifest and non-zero on any structural violation.

#### Mutation boundaries

- The routers themselves never mutate anything. The manifest assigns one of three mutation classes to each route.
- Read-only routes are `skill-budget`, `parent-skill`, `skill-graph-freshness`, `router-reach`, `runtime-mirrors`, `/doctor:sk-code setup`, `/doctor:git setup`, `/doctor:ci report` and `/doctor:setup`.
- Add-only routes are `speckit-retrieval` and `deep-loop`.
- Routes marked `mutates` are `tune`, `rebuild`, `/doctor:git hooks`, `/doctor:git standards`, `/doctor:ci scaffold` and `/doctor:ci toggle`.
- Each route's `gate3_location` names its mutation location.

#### Invariants

- `_routes.yaml` is the single source of truth for routing metadata.
- Each router's frontmatter `allowed-tools` is the UNION of its per-target tool sets (unavoidable, because the OpenCode runner does not support lazy authorization per-route).
- `/doctor:update`, `/doctor:mcp` and `/doctor:env` dispatch through their own commands, outside the routed manifest.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/speckit.md` | Document | Router for the spec-kit retrieval diagnostic, no target |
| `.skilled/commands/doctor/skill-advisor.md` | Document | Router entry point for the six advisor targets: target resolution, per-target flag parser, YAML handoff |
| `.skilled/commands/doctor/deep-loop.md` | Document | Router for the deep-loop diagnostic, `--scope` only |
| `.skilled/commands/doctor/runtime-mirrors.md` | Document | Router for the mirror-parity diagnostic, no arguments |
| `.skilled/commands/doctor/mcp.md` | Document | MCP infrastructure command: `install` / `debug` sub-action dispatch |
| `.skilled/commands/doctor/_routes.yaml` | Config | Canonical route manifest (17 routes + 2 MCP sub-routes) |
| `.skilled/commands/doctor/scripts/route-validate.sh` | Code | CI assertion bash wrapper |
| `.skilled/commands/doctor/scripts/route-validate.py` | Code | Python core asserting manifest consistency |
| `.skilled/commands/doctor/assets/doctor-*.yaml` | Config | Per-target and per-subsystem YAML workflows, one per route |
| `.claude/commands/doctor/{speckit,skill-advisor,deep-loop,runtime-mirrors,mcp}.md` | Document | Per-file symlinks into `.skilled/commands/doctor/` |
| Internal design notes | Code | Phase parent (lean trio) |
| Router phase docs | Code | Additive router design |
| Cutover phase docs | Code | Hard cutover design |

No test.
