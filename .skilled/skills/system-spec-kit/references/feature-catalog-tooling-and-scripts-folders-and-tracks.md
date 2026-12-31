---
title: "Spec Kit: TOOLING AND SCRIPTS"
description: "Feature catalog for the TOOLING AND SCRIPTS category of the system-spec-kit skill."
version: 2.0.10.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "canonical-first spec-root resolution"
  - "canonical spec folder resolver"
  - "spec root collision guard"
  - "legacy spec root fallback"
  - "spec root migration"
  - "spec-folder detection and description metadata"
  - "folder-detector"
  - "detect spec folder"
  - "alignment validator"
  - "generate-description"
  - "spec folder literal naming ai-derived slugs"
  - "remediation packet naming"
  - "ai-derived slug rule"
  - "generate literal phase names"
  - "SKILL.md rule 20"
  - "spec folder literal naming create.sh fallback"
  - "PROVIDE-DESCRIPTIVE-SLUG"
  - "phase name placeholder"
  - "generic phase name warning"
  - "Spec packet relocation"
  - "relocate.mjs"
  - "move or renumber a spec packet"
  - "declare a sub-track"
  - "re-parent packets into a sub-track"
  - "track root children_ids"
  - "refresh-track-roots"
  - "sweep-track-roots"
  - "track-root pre-push gate"
---

# Spec Kit: TOOLING AND SCRIPTS

## Canonical-first spec-root resolution

Gives unqualified packet names a stable canonical winner, preserves explicit paths, retains a legacy-only read fallback, and blocks unsafe duplicate-root writes.

Canonical-first spec-root resolution gives unqualified packet names a stable canonical winner under `specs/`, preserves explicit paths, retains a legacy-only read fallback, and blocks writes when two physical roots contain divergent copies of the same packet.

The implementation is present on this implementation branch. Its real-data migration and compatibility-alias retirement have not been claimed or recorded as completed in production: those rollout steps remain deployment-gated by the data-before-writers migration sequence, the clean compatibility window, and the alias-retirement runbook.

### How It Works

#### Canonical Selection And Compatibility

`resolveSpecFolderCanonical()` preserves absolute paths and paths explicitly qualified with `specs/` or the legacy `specs` root under `.opencode`. For an unqualified packet identity, it checks the canonical packet first, falls back to a unique existing legacy packet for reads, and otherwise returns the canonical destination for a new packet. The shared config helper follows the same canonical-before-legacy order while `getAllExistingSpecsDirs()` can still enumerate both distinct roots.

#### Collision And Write Safety

The collision classifier assigns one of five states: `canonical-only`, `legacy-only`, `same-inode-alias`, `byte-identical-duplicate`, or `divergent-duplicate`. It allows the first four and fails closed for divergence or when no safe readable owner can be established. `assertSpecWriteAllowed()` first honors the process-independent writer freeze, then rejects a divergent packet write with both observed roots in the error when available.

#### Migration And Rollout Boundary

The migration path snapshots packet file sets with SHA-256 hashes, copies legacy-only packets into a verified quarantine outside both spec roots, and only then moves them to the canonical root. Divergent packets are deferred for explicit resolution. In-process fallback telemetry records legacy reads and legacy-write attempts so operators can evaluate the compatibility clean-window gate.

The implementation branch therefore contains the resolver, guards, migration primitives, telemetry, fixtures, and normalized call sites. Production rollout is separate: real packet data must be classified and migrated before writer cutover, and alias retirement requires the documented 28-day zero-hit window plus complete no-alias validation. This entry does not claim that either production step has occurred.

### Implementation

### SOURCE EVIDENCE

### 1) Canonical-first resolution and explicit-path preservation

- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-canonical-resolver.ts:12-18` recognizes explicit root-qualified inputs.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-canonical-resolver.ts:43-72` preserves absolute and qualified paths, checks `specs` first, falls back to an existing legacy-only packet, and otherwise returns the canonical candidate.
- `.skilled/skills/system-spec-kit/runtime/cli/core/config.ts:321-360` orders canonical before legacy for active-root selection while enumerating and realpath-deduplicating both existing roots.

### 2) Fail-closed collision and writer guards

- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-collision-classifier.ts:12-23` defines the five collision classes and the allow/reject result.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-collision-classifier.ts:145-169` selects canonical-only, legacy-only, same-inode, or byte-identical states and rejects divergence or an unreadable ownership state.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-write-guard.ts:14-38` applies the writer freeze and rejects `divergent-duplicate` writes with observed-root evidence.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-writer-freeze.ts:130-194` provides durable freeze, unfreeze, inspection, and fail-closed write assertions.

### 3) Lossless migration, inventory, and compatibility telemetry

- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-migration.ts:213-265` quarantines verified legacy-only packets before moving them and defers divergent duplicates.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-migration-manifest.ts:162-173` hashes framed packet file sets with SHA-256.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-migration-manifest.ts:225-247` builds the deterministic read-only manifest and counts divergent packets.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-fallback-telemetry.ts:13-47` records legacy fallback/write activity and exposes the clean compatibility-window predicate.

### 4) Integrated writers and validation matrix

- `.skilled/skills/system-spec-kit/runtime/cli/continuity/generate-context.ts:27-28` imports the canonical resolver and write guard; `.skilled/skills/system-spec-kit/runtime/cli/continuity/generate-context.ts:913-917` resolves the requested packet and applies the guard before writing.
- `.skilled/skills/system-spec-kit/runtime/cli/spec/create.sh:811-815` selects `specs/` as the creation root before applying an optional track.
- `.skilled/skills/system-spec-kit/runtime/cli/core/workflow.ts:14` imports the canonical resolver; `.skilled/skills/system-spec-kit/runtime/cli/core/workflow.ts:925` uses it for the configured packet argument.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-fixtures.ts:46-123` defines the R1-R10 root-state contract.
- `.skilled/skills/system-spec-kit/runtime/cli/tests/spec-root-canonical-resolver.vitest.ts:35-79` covers canonical-first bare names, new canonical targets, legacy-only fallback, explicit paths, and traversal rejection.
- `.skilled/skills/system-spec-kit/runtime/cli/tests/spec-root-validation-matrix.vitest.ts:89-205` exercises R1-R10 and proves a guarded no-alias write does not materialize `specs/`.

### 5) Deployment-gated status

- `specs/system-speckit/spec-folder-tooling/001-spec-folder-lifecycle/001-spec-root-resolution-hardening/research/research.md:17-25` defines the canonical-first contract and the data-before-writers deployment order.
- `specs/system-speckit/spec-folder-tooling/001-spec-folder-lifecycle/001-spec-root-resolution-hardening/research/research.md:138-147` gates reader rollout on 28 clean days and alias removal on complete no-alias proof.

| File | Layer | Role |
|---|---|---|
| `runtime/cli/core/spec-root-canonical-resolver.ts` | Script | Canonical-first resolution with explicit-path preservation and legacy-only read fallback |
| `runtime/cli/core/spec-root-collision-classifier.ts` | Script | Five-state physical-root classification and fail-closed divergence decision |
| `runtime/cli/core/spec-root-write-guard.ts` | Script | Writer-freeze and divergent-duplicate enforcement at mutation boundaries |
| `runtime/cli/core/spec-root-migration.ts` | Script | Verified quarantine and legacy-to-canonical packet migration |
| `runtime/cli/core/spec-root-migration-manifest.ts` | Script | Deterministic hashed migration preflight manifest |
| `runtime/cli/core/spec-root-fallback-telemetry.ts` | Script | Compatibility fallback counters and clean-window gate |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/cli/tests/spec-root-canonical-resolver.vitest.ts` | Automated test | Resolver precedence, explicit paths, fallback, and containment |
| `runtime/cli/tests/spec-root-collision-classifier.vitest.ts` | Automated test | Collision-state contract over materialized R fixtures |
| `runtime/cli/tests/spec-root-write-guard.vitest.ts` | Automated test | Divergence rejection and writer-freeze enforcement |
| `runtime/cli/tests/spec-root-validation-matrix.vitest.ts` | Automated test | R1-R10 integration and no-alias write behavior |
| `../manual-testing-playbook/tooling-and-scripts/canonical-first-spec-root-resolution.md` | Manual playbook | Temporary-workspace operator validation for the five user-visible behaviors |

### Related

- [Dist-freshness enforcement](feature-catalog-tooling-and-scripts-code-guards.md#dist-freshness-enforcement) — Source/dist freshness enforcement for runtime rollout bundles

## Spec-folder detection and description metadata

Spec-folder detection, alignment validation, directory setup and description-metadata generation for the save workflow.

Spec-Folder Detection and Description Metadata is the script surface that decides which spec folder a session belongs to, validates that choice against conversation content, prepares the target spec-doc record directory, and maintains the per-folder description metadata used elsewhere in the system.

This audited slice combines interactive and deterministic folder selection, content-alignment safety checks, path-safety enforcement, and the CLI used to generate or refresh per-folder `description.json` metadata.

### How It Works

The shipped behavior in this slice currently works as follows:

1. `folder-detector.ts` resolves spec folders through a ranked priority chain rather than a single heuristic. It first honors an explicit CLI argument, then a structured-data `SPEC_FOLDER` value, then git-status evidence, current-working-directory inference, session-activity signals, and finally a full auto-detect ranking across available spec folders. The session-learning DB lookup that once sat in this chain (a SQLite `session_learning` table read) was retired along with the memory database; the ranking and candidate-scoring helpers it shared with auto-detect remain and are covered by the test suite's regression cases.
2. Explicit paths are constrained to approved roots under `specs/` or the legacy `specs` root under `.opencode`, support nested parent/child references, and can recover from multi-segment or basename-only inputs via child-folder search. When an explicit folder is found, alignment is still checked so the workflow can warn about mismatches without overriding the caller's direct selection.
3. Candidate quality scoring downgrades archive, test-fixture, and scratch-like folders before ranking. Auto-detect ranking then layers multiple signals in order: folder quality, git-status count, session-activity boost, effective depth, recently active child count, numeric ID-vector ordering, modification time, and canonical path tiebreakers.
4. Git-status ranking counts changed files that fall under candidate spec paths, while session-activity ranking uses a structured signal builder that combines matching tool-call paths, git-changed files, and transcript mentions. Both signals are treated as confidence-checked hints rather than unconditional selectors.
5. `alignment-validator.ts` extracts conversation topics from recent requests and early observations, expands that with observation keywords from titles, narratives, and filenames, and then computes word-boundary alignment scores against spec-folder path segments instead of using weaker substring matching.
6. The same validator detects whether the session is primarily `.skilled/` infrastructure work. When enough touched files fall under OpenCode infrastructure paths, it applies a domain-aware bonus only for matching infrastructure-oriented folder names and emits explicit mismatch warnings when the selected folder does not fit the detected subpath.
7. Before content or folder alignment proceeds, telemetry schema/docs drift validation compares interface fields in `retrieval-telemetry.ts` and the telemetry `README.md`. Field-level drift becomes a hard error, which makes this module a gatekeeper for alignment safety and telemetry documentation consistency at the same time.
8. `validateContentAlignment()` is the stricter guard. It can recommend higher-scoring alternative folders, warn on moderate matches, and hard-block non-interactive execution when alignment is critically low or when a 0% infrastructure mismatch would otherwise silently route work into the wrong folder.
9. `validateFolderAlignment()` is the lighter check used when a structured `SPEC_FOLDER` is already present. It still scores alignment, offers better alternatives in interactive mode, and warns on mismatches, but it is more permissive than the content-level gate.
10. `directory-setup.ts` sanitizes the chosen path against configured specs directories, enforces an `NNN-name` leaf-folder format, refuses missing or non-directory targets, and then creates the `memory/` subdirectory with structured error reporting for permission and disk-space failures.
11. `generate-description.ts` is the CLI for per-folder `description.json` creation. It resolves real paths to prevent traversal and prefix-bypass attacks, accepts either an explicit `--description` string or a `spec.md`-derived description path, preserves `memorySequence` and `memoryNameHistory` from existing metadata, and writes the refreshed description through the MCP-server API helpers.
12. `spec-folder/index.ts` is the public barrel for this subsystem. It exports detection, archive filtering, alignment configuration, topic extraction, scoring, telemetry-drift validation, folder-alignment validation, and memory-directory setup as one reusable surface for the rest of the scripts layer.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec-folder/folder-detector.ts` | Detection/orchestration | Multi-priority spec-folder resolution, candidate ranking, low-confidence handling, and explicit-path recovery |
| `.skilled/skills/system-spec-kit/runtime/cli/spec-folder/alignment-validator.ts` | Validation | Topic extraction, domain-aware alignment scoring, telemetry schema/docs drift checks, and interactive/non-interactive alignment gating |
| `.skilled/skills/system-spec-kit/runtime/cli/spec-folder/directory-setup.ts` | Filesystem setup | Path sanitization, `NNN-name` enforcement, existence validation, and `memory/` directory creation |
| `.skilled/skills/system-spec-kit/runtime/cli/spec-folder/generate-description.ts` | CLI | Generates or refreshes per-folder `description.json` metadata from explicit text or `spec.md` content |
| `.skilled/skills/system-spec-kit/runtime/cli/spec-folder/index.ts` | Barrel export | Re-exports the spec-folder detection, validation, and setup API surface |

### Related

- [Session extraction and enrichment](feature-catalog-tooling-and-scripts-session-capture.md#session-extraction-and-enrichment)
- [Setup, native module health and prerequisite validation](feature-catalog-tooling-and-scripts-runtime-services.md#setup-native-module-health-and-prerequisite-validation) — Setup, Native Module Health, and MCP Installation

## Spec folder literal naming: AI-derived slugs

Workflow YAMLs and the SKILL.md naming rule require agents to propose phase and remediation slugs carrying a specific subject token.

Workflow YAMLs and SKILL.md rule 20 require AI agents to propose phase and remediation slugs with a specific subject token, so AI-derived spec folders never default to generic placeholders.

This is the AI-rule layer of the literal-naming discipline that complements the create.sh fallback. Two surfaces carry the rule: the shared lifecycle include `speckit-lifecycle-shared.yaml` describes a `Generate LITERAL phase names` activity in its `phase_decomposition` block, which the plan and complete workflows point at, and `system-spec-kit/SKILL.md` ALWAYS rule 20 names the source and target tokens that every remediation packet slug must carry. Both surfaces share the same stoplist so a single set of validators can catch generic names regardless of which slot produced the slug.

### How It Works

The workflow side lives in one YAML asset, `.skilled/commands/speckit/assets/speckit-lifecycle-shared.yaml`. Its `phase_decomposition` block contains a `Generate LITERAL phase names` activity, and the plan and complete workflows point at that block instead of carrying a copy. The activity tells the active CLI agent to produce phase names with specific subject tokens drawn from the user request, naming the concrete component or behavior being changed. The activity explicitly forbids the generic stoplist (`phase-1`, `phase-2`, `remediation`, `cleanup`, `fix`, `refactor`, `setup`) when used standalone. The activity fires only when a `:with-phases` route is active, so the rule binds to the phase-decomposition entry point rather than every spec-kit command.

The SKILL.md side adds ALWAYS rule 20, `REMEDIATION PACKET NAMING`. Rule 20 governs slugs proposed by an AI agent after a deep-review FAIL verdict or other AI-derived remediation event. The slug must follow `NNN-fix-<source>-for-<target>`, where the source names the trigger (such as `deep-review-p0-p1-findings`, `verdict-fail`, or `audit-finding-NN`) and the target names the specific component being fixed (such as `skill-local-benchmarks-format` or `spec-validation-rule-engine`). Bare slugs such as `remediation`, `cleanup`, `fix`, `phase-N`, `round-N`, and `review-remediation` are forbidden as standalone names. The rule is documentation-layer guidance and is not linted by `validate.sh`; enforcement currently happens through workflow surfacing and operator review.

Together these surfaces close the loop with the create.sh fallback. The fallback prevents stale generic names from reaching disk when the operator omits `--phase-names`. The workflow YAML and SKILL.md rule push AI agents to propose literal names in the first place, so the placeholder rarely needs to fire. Stress-test scenarios PHASE-008 and PHASE-009 rotate the same prompt through multiple external CLIs and check whether each CLI honors the rule.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/commands/speckit/assets/speckit-lifecycle-shared.yaml` | Workflow asset | Carries the Generate LITERAL phase names activity once, in `phase_decomposition`, which the plan and complete workflows point at |
| `.skilled/skills/system-spec-kit/SKILL.md` | Skill | ALWAYS rule 20 (REMEDIATION PACKET NAMING) defining source/target slug structure for AI-derived remediation packets |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/spec-folder-literal-naming-cli-driven-slug.md` | Manual playbook | Playbook scenario PHASE-008 rotating the Generate LITERAL phase names prompt through multiple external CLIs |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/spec-folder-literal-naming-remediation-rule.md` | Manual playbook | Playbook scenario PHASE-009 rotating the rule-20 remediation prompt through multiple external CLIs |

### Related

- [Spec folder literal naming: create.sh fallback](#spec-folder-literal-naming-createsh-fallback)
- [Debug-delegation scaffold generator](feature-catalog-tooling-and-scripts-runtime-services.md#debug-delegation-scaffold-generator)

## Spec folder literal naming: create.sh fallback

`create.sh` emits `PROVIDE-DESCRIPTIVE-SLUG` placeholders and one stderr warning per child when `--phase-names` is omitted.

create.sh emits PROVIDE-DESCRIPTIVE-SLUG placeholders and one stderr warning per child when `--phase-names` is omitted, so generic `phase-N` names never reach the spec tree.

This is the script-level half of the literal-naming discipline. When an operator runs `create.sh "task" --phase --phases N` without `--phase-names`, every generated child folder ends with the literal token `PROVIDE-DESCRIPTIVE-SLUG` and the script emits one `[speckit] Warning:` line per child to stderr. Exit code stays 0, so the fallback is warn-only and never blocks scaffolding. The placeholder forces the operator or AI agent to rename each child to a literal slug before the folder is treated as final.

### How It Works

The fallback path lives entirely inside `runtime/cli/spec/create.sh`. When `--phase` is active and `--phase-names` is absent or under-supplied, the script synthesizes a child slug of the form `phase-${N}-PROVIDE-DESCRIPTIVE-SLUG` and writes a matching stderr line: `[speckit] Warning: Falling back to generic phase name 'phase-N-PROVIDE-DESCRIPTIVE-SLUG'. Provide --phase-names with literal slugs.`

The validation phase scaffolded by the script also seeds an initial `001-validation-phase-PROVIDE-DESCRIPTIVE-SLUG` child for the validation track. Both placeholder paths share the same token so a single grep can locate every pending rename: `grep -rn 'PROVIDE-DESCRIPTIVE-SLUG' specs/` returns every child that still needs a literal slug.

Exit code remains 0 to keep scaffolding non-blocking. Downstream consumers (workflow YAMLs, AI agents) are expected to read the stderr warnings, rename each child, and re-run any validation step that depends on slug shape. The behavior was shipped by Packet 012 REQ-003 and REQ-004 to make pre-012 regressions visible: any bare `phase-N` slug now signals a stale create.sh or a wrapper that swallowed the fallback.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/create.sh` | Script | Generates phase children, emits PROVIDE-DESCRIPTIVE-SLUG placeholders, and writes one stderr warning per child when --phase-names is omitted |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/spec-folder-literal-naming-create-sh-fallback.md` | Manual playbook | Playbook scenario PHASE-006 covering placeholder emission, stderr warning count, and exit-code expectation |

### Related

- [Spec folder literal naming: AI-derived slugs](#spec-folder-literal-naming-ai-derived-slugs)

## Spec packet relocation

**Spec packet relocation (relocate.mjs)**

Moves, renumbers and re-parents spec packets and rewrites every store that records the packet path, as a dry run unless --apply is passed.

A packet's path is written in many places, so a folder moved by hand leaves most of them naming the old place. `relocate.mjs` owns the order of operations and drives the writer that already owns each store. It is the tool an operator runs to regroup a track into sub-tracks, and the tool `archive.sh` calls when a restored packet needs a new number.

### How It Works

#### Modes

The tool runs from the repository root and takes exactly one mode. Paths are relative to the specs root, and a leading `specs/` is accepted.

| Mode | What it does |
|---|---|
| `--map <file.json>` | Applies a list of `{ "from", "to" }` moves. A destination in a sub-track that does not exist yet declares that sub-track in the same run |
| `--from <path> --to <path>` | Moves one packet. Both flags are needed together |
| `--renumber <folder>` | Closes the number gaps among a folder's numbered children in their current order. Numbers held in that folder's `z_archive/` count as taken |
| `--declare-subtrack <track>/<name>` | Declares a sub-track in a track that holds no flat packets. `<track>/<sub>/<name>` declares a level-2 sub-track inside a declared level-1 one that holds no flat packets |

`--apply` writes. Without it the run prints every move and every file it would change and writes nothing. `--help` prints the usage line and exits 0.

#### What a move rewrites

An applied plan runs in a fixed order, and each step prints `ok` or `FAILED`:

1. New sub-tracks are declared: a `description.json` with level `sub-track` and a `z_archive/.gitkeep`.
2. Each folder moves, through `git mv` when git tracks it and a plain rename when it does not.
3. References to the old path are rewritten in the text files under `specs/`, and a phase parent's `children_ids` drops or adds the moved child. An old id is matched as a whole path, so a longer id that starts with it is left alone. Three more passes run in the same step:
   - **Bare names.** A renumber inside a phase parent also rewrites the child's bare folder name, such as `003-gamma`, in the parent's map, handoff and goal rows, each child's neighbour rows and the moved child's own location row. A bare name written behind another folder's path, such as `other-track/003-gamma`, is left alone. It is rewritten only behind `./`, `../` or the phase parent's own folder name.
   - **Re-parent phase rows.** A phase moved between two phase parents leaves the old parent's map, handoff and binding rows and gains the same rows in the new parent, and its own Predecessor and Successor rows name its new neighbours. The new parent is written before the old one.
   - **Pre-archive id.** A packet restored from a `z_archive/` folder is also found under the id it had before it was archived, because a document written before the archive still names that id.
4. The moved packets' own recorded paths are re-derived: `description.json` through the generated-JSON migration, then graph ids and document packet pointers through `repair-derived.cjs`. Packets whose references changed are re-derived too.
5. The affected track and sub-track roots are refreshed through `refresh-track-roots.mjs`.
6. The moves are recorded in the relocation ledger, the citation redirect table is rebuilt and the trigger index is regenerated.

The run then closes with `sweep-track-roots.mjs` and `validate.sh --strict` on each moved packet, and prints each packet's result line last.

Code and CI files are never rewritten. A moved path named in the compiled route layout or in a workflow file under `.github/workflows` refuses the run, and the message names the file and line to update by hand.

#### Refusals and exit codes

Every refusal happens before the first write, each is printed as `relocate: refused: ...` and the run ends with `nothing was written`. The tool refuses:

- a path outside `specs/` or one that passes through a symbolic link
- a source or destination name that is not `NNN-slug`
- a destination that already exists, or a number a live or archived sibling already holds
- a source or destination named by two entries, a chain or swap between entries, or a destination inside its own source
- a destination deeper than two sub-track levels, a new level-2 sub-track inside a folder that is not a declared sub-track, or a destination in a folder that exists without the sub-track declaration
- a plan that would leave a track or a level-1 sub-track holding flat packets beside sub-tracks
- a tracked source with uncommitted changes, or an uncommitted file the run would rewrite
- `--declare-subtrack` on a track without `graph-metadata.json`, on a folder that holds `spec.md` or on a track that still holds flat packets

Exit status 0 means nothing is left to do, and after `--apply` it means every step landed and the close passed. Status 1 means a dry run found work. Status 2 means a rejected argument, a refused plan, a failed step, a failed sweep, or a moved packet's validation that failed without printing a `RESULT` line. Status 3 means `--apply` landed every step and the close sweep, and the only failure is a moved packet's own validation printing `RESULT: FAILED`. The move is complete in that case, so a rerun finds nothing to do. When one packet earns 2 and another 3, the run exits 2.

The run is safe to repeat. An entry whose folder already sits at its destination is checked for stale records only, a second `--apply` of an applied map finds nothing to do, and a run that stopped on a failed step is finished by running the same map again. The late steps, the redirect table, the trigger index and the close sweep, are each flagged in the relocation ledger once they land. Until every flag is set a rerun treats the move as unfinished and runs the late steps again, which are safe to repeat. A re-parent stopped after its folder moved is finished the same way: the rerun still writes both parents' phase rows. The close is recorded only when every moved packet's validation printed a `RESULT` line or exited 0, so a validator that never reported is asked again on the rerun.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/relocate.mjs` | Script | Parses the mode, checks the plan, moves folders, rewrites references and drives the store writers |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/track-roots.mjs` | Shared | Reads tracks and sub-tracks and decides whether a track layout is mixed |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/repair-derived.cjs` | Script | Re-derives graph ids and packet pointers for moved packets and packets whose references changed |
| `.skilled/skills/system-spec-kit/runtime/cli/graph/migrate-generated-json.ts` | Script | Rewrites the path identity in each moved packet's `description.json` |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/refresh-track-roots.mjs` | Script | Refreshes the track and sub-track children lists the moves change |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs` | Script | Regenerates the trigger index after the moves |
| `.skilled/skills/sk-doc/shared/scripts/cite-drift-scan.mjs` | Script | Rebuilds the citation redirect table from the relocation ledger |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/archive.sh` | Script | Calls the tool to restore an archived packet onto the next free number |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/relocate.vitest.ts` | Vitest | Covers move, renumber, re-parent, sub-track declaration, the refusals, the dry-run exit status, a repeated apply, a stopped re-parent, the close statuses and the bare-name boundary |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/relocate-real-pipeline.vitest.ts` | Vitest | Runs the tool and `archive.sh` with the true store writers in a temp repository, so a removed pipeline step fails a test |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/nested-subtrack.vitest.ts` | Vitest | Covers a move into a level-2 sub-track, a level-2 declaration and the refusals at a third level |

### Related

- [Sub-track proposal](feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md#sub-track-proposal) - Prints the map this tool applies.
- [Spec lifecycle automation](feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md#spec-lifecycle-automation) - Covers the archive restore that calls this tool.
- [Track-root children lists](#track-root-children-lists) - Covers the children lists this tool refreshes.

## Track-root children lists

Keeps each track root's `children_ids` equal to the packets the track holds, and blocks a push whose list disagrees.

A track root is a folder directly under `specs/`, such as `specs/sk-doc/`, that
holds numbered packets and no spec docs of its own. Its `graph-metadata.json`
lists those packets in `children_ids`.

No packet rule reaches a track root, because validation exempts tracks, and
the graph backfill refuses one as "not a spec folder". So nothing kept the list
current. When the feature landed, 15 of 18 track roots listed packets that
disagreed with the folders on disk.

The feature keeps the list equal to the packets and stops a push that would
publish a list that disagrees.

### How It Works

`refresh-track-roots.mjs` sets a track's `children_ids` to its numbered packet
folders, sorted, and changes no other field. It is dry by default and writes
with `--apply`, and `--track <name>` limits it to one track. A file named like a
packet, a numbered folder without a `spec.md`, an archive folder and an entry
under an earlier identity are not packets. A declared sub-track with missing `graph-metadata.json` is reported as
a pending creation in a dry run; `--apply` seeds its track-root record before
updating `children_ids`. The writer refuses a `graph-metadata.json` symlink and
leaves it unchanged. Empty or unreadable metadata is also left alone and exits
with status 2.

The writer also seeds a declared sub-track's archive. Git does not track an
empty folder, so when a sub-track has no `z_archive/` at all, a dry run prints
`create z_archive/.gitkeep` as pending and `--apply` creates the folder with an
empty `.gitkeep`. A `z_archive/` that already exists is left as it is, a
`z_archive/` that is a symlink is refused and not written, and a flat track's
archive is never seeded.

`sweep-track-roots.mjs` reports. It compares the list with the packets as sets,
because a packet renamed on disk leaves both counts equal. With `--rev <commit>`
it reads that commit instead of the working tree, and leaves out a symlinked
track, whose files live in another repository. A packet named more than once is
drift even though the set is unchanged: the sweep names it and the writer
removes the repeat.

A track or a level-1 sub-track that holds numbered packets beside declared
sub-tracks is mixed. The sweep names the flat packets and exits 1, even when the
children list is correct. The writer cannot clear it: each flat packet moves into a sub-track.
In the working tree, a numbered folder without `spec.md` beside sub-tracks is
not a packet. It is usually ignored files a moved packet left behind, so the
sweep prints it as a diagnostic and does not fail.

A declared sub-track is a container one level below a track: its
`"level": "sub-track"` description makes it a track root in miniature, with the
identity `<track>/<sub>`. The reader returns it after its track, the writer
refreshes its `children_ids` and the track's in one pass, and the sweep reports
its packets at the same depth as a flat track's. A non-numbered folder without
the declaration is reported once and never promoted, and a symlinked sub-track
is skipped with a diagnostic in both views. A level-1 sub-track may hold declared
level-2 sub-tracks, `<track>/<sub>/<inner>`, read the same way and listed in its
`children_ids`. Inside a level-1 sub-track only a declared folder is read, so a
one-level tree reports what it always did, and a declared folder inside a level-2
sub-track gets the diagnostic `declared sub-track nested past two sub-track
levels, not read` and is never listed. In the working tree the sweep also
prints one line for each declared sub-track that has no `z_archive/` folder,
naming `refresh-track-roots.mjs --apply` as the way to seed it. A `--rev` sweep
does not make this check. These diagnostics are advisory to
the sweep and do not change its exit code. `create.sh` uses the same diagnostic
to explain a refusal, then exits with status 1.

`create.sh --track` scaffolds under a track, a declared sub-track or a declared
level-2 sub-track, then refreshes that root and every level above it. A declared sub-track with
missing metadata is seeded by the refresh. A flat track without
`graph-metadata.json` remains unrefreshed. If the parent track has no graph metadata,
creation proceeds without refreshing. It exits with status 1 for absolute paths,
`.`, `..` or empty segments, and for undeclared or symlinked sub-tracks, declared
folders containing `spec.md`, or values with more than three path segments. The
check reads the value as written and never resolves it, so a one-level track
that is a deliberate symlink to another tree still works. The pre-push hook sweeps
each pushed commit with `--rev` and blocks on drift. It reads the commit rather
than the working tree, because a shared checkout holds other sessions'
unfinished packets. `SPECKIT_SKIP_PREPUSH_TRACK_GATE=1` skips it for one push.

`archive.sh` moves a track packet into the track's own `z_archive/` and
restores it to the track, and runs the writer for that track after both moves.
A packet in a declared sub-track, at either level, goes into that sub-track's own
`z_archive/`, and the writer then runs for the sub-track and every level above it.

A packet moved, renamed or deleted by hand leaves the list stale until the
writer runs again. The gate then names the fix.

### Implementation

| File | Role |
|------|------|
| `runtime/cli/lib/track-roots.mjs` | Reads tracks from the working tree or a commit and compares lists as sets |
| `runtime/cli/spec/refresh-track-roots.mjs` | The writer, which also seeds a declared sub-track's `z_archive/.gitkeep` |
| `runtime/cli/spec/sweep-track-roots.mjs` | The read-only report, and the check the gate runs. Prints the advisory line for a declared sub-track without `z_archive/` |
| `runtime/cli/spec/create.sh` | Runs the writer after scaffolding into a track |
| `runtime/cli/spec/archive.sh` | Runs the writer after archiving or restoring a track packet |
| `.skilled/scripts/git-hooks/pre-push` | The track-root gate |
| `runtime/cli/tests/track-roots.vitest.ts` | Sweep and writer cases in a throwaway repository |
| `runtime/cli/tests/create-track-refresh.vitest.ts` | The `create.sh` hook-up |
| `runtime/cli/tests/archive-track.vitest.ts` | Archive and restore inside a track |
| `runtime/cli/tests/fixtures/subtrack-tree.mjs` | The shared sub-track tree every sub-track suite builds on |
| `runtime/cli/tests/validate-subtrack.vitest.ts` | Recursive validation through a declared sub-track |
| `runtime/cli/tests/nested-subtrack.vitest.ts` | Two sub-track levels across the reader, sweep, writer, `create.sh`, validation, parent derivation, archive and relocation, and the refusal at a third level |
| `.skilled/scripts/git-hooks/tests/pre-push.test.sh` | The gate's cases |

### Related

Introduced after a survey found 15 of 18 track roots drifted: `system-deep-loop`
listed 26 packets and held 2, `ai-systems` listed 11 and held 76. The sweep
that existed before compared counts and ran nowhere.
