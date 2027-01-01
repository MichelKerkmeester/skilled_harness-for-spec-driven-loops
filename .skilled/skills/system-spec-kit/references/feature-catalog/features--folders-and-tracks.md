---
title: "Spec Kit: Tooling and scripts, folders and tracks"
description: "Feature catalog for the tooling and scripts category of the system-spec-kit skill."
version: 2.0.15.0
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

# Spec Kit: Tooling and scripts, folders and tracks

[All features](feature-catalog.md) · [Canonical-first spec-root resolution](#canonical-first-spec-root-resolution) · [Spec-folder detection and description metadata](#spec-folder-detection-and-description-metadata) · [Spec folder literal naming: AI-derived slugs](#spec-folder-literal-naming-ai-derived-slugs) · [Spec folder literal naming: create.sh fallback](#spec-folder-literal-naming-createsh-fallback) · [Spec packet relocation](#spec-packet-relocation) · [Track-root children lists](#track-root-children-lists)

---

## Canonical-first spec-root resolution

Use this when a session names a packet without a path. It gives the bare name one stable winner under `specs/` and leaves explicit paths untouched. It still reads a packet that exists only in the legacy root and refuses to write when two physical roots hold divergent copies of the same packet.

### How it works

#### Canonical selection and compatibility

- `resolveSpecFolderCanonical()` preserves absolute paths and paths explicitly qualified with `specs/` or the legacy `specs` root under `.opencode`.
- For an unqualified packet identity it checks the canonical packet first. It falls back to a unique existing legacy packet for reads and otherwise returns the canonical destination for a new packet.
- The shared config helper follows the same canonical-before-legacy order while `getAllExistingSpecsDirs()` can still enumerate both distinct roots.

#### Collision and write safety

- The collision classifier assigns one of five states: `canonical-only`, `legacy-only`, `same-inode-alias`, `byte-identical-duplicate` or `divergent-duplicate`.
- It allows the first four and fails closed for divergence or when no safe readable owner can be established.
- `assertSpecWriteAllowed()` first honors the process-independent writer freeze, then rejects a divergent packet write with both observed roots in the error when available.

#### Migration and telemetry

- The migration path snapshots packet file sets with SHA-256 hashes, copies legacy-only packets into a verified quarantine outside both spec roots and only then moves them to the canonical root.
- Divergent packets are deferred for explicit resolution.
- In-process fallback telemetry records legacy reads and legacy-write attempts so operators can evaluate the compatibility clean-window gate.

#### Source evidence

- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-canonical-resolver.ts:12-18` recognizes explicit root-qualified inputs.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-canonical-resolver.ts:43-72` preserves absolute and qualified paths, checks `specs` first, falls back to an existing legacy-only packet and otherwise returns the canonical candidate.
- `.skilled/skills/system-spec-kit/runtime/cli/core/config.ts:321-360` orders canonical before legacy for active-root selection while enumerating and realpath-deduplicating both existing roots.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-collision-classifier.ts:12-23` defines the five collision classes and the allow/reject result.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-collision-classifier.ts:145-169` selects canonical-only, legacy-only, same-inode or byte-identical states and rejects divergence or an unreadable ownership state.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-write-guard.ts:14-38` applies the writer freeze and rejects `divergent-duplicate` writes with observed-root evidence.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-writer-freeze.ts:130-194` provides durable freeze, unfreeze, inspection and fail-closed write assertions.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-migration.ts:213-265` quarantines verified legacy-only packets before moving them and defers divergent duplicates.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-migration-manifest.ts:162-173` hashes framed packet file sets with SHA-256.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-migration-manifest.ts:225-247` builds the deterministic read-only manifest and counts divergent packets.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-fallback-telemetry.ts:13-47` records legacy fallback/write activity and exposes the clean compatibility-window predicate.
- `.skilled/skills/system-spec-kit/runtime/cli/continuity/generate-context.ts:27-28` imports the canonical resolver and write guard.
- `.skilled/skills/system-spec-kit/runtime/cli/continuity/generate-context.ts:913-917` resolves the requested packet and applies the guard before writing.
- `.skilled/skills/system-spec-kit/runtime/cli/spec/create.sh:811-815` selects `specs/` as the creation root before applying an optional track.
- `.skilled/skills/system-spec-kit/runtime/cli/core/workflow.ts:14` imports the canonical resolver.
- `.skilled/skills/system-spec-kit/runtime/cli/core/workflow.ts:925` uses it for the configured packet argument.
- `.skilled/skills/system-spec-kit/runtime/cli/core/spec-root-fixtures.ts:46-123` defines the R1-R10 root-state contract.
- `.skilled/skills/system-spec-kit/runtime/cli/tests/spec-root-canonical-resolver.vitest.ts:35-79` covers canonical-first bare names, new canonical targets, legacy-only fallback, explicit paths and traversal rejection.
- `.skilled/skills/system-spec-kit/runtime/cli/tests/spec-root-validation-matrix.vitest.ts:89-205` exercises R1-R10 and proves a guarded no-alias write does not materialize `specs/`.
- `specs/system-speckit/spec-folder-tooling/001-spec-folder-lifecycle/001-spec-root-resolution-hardening/research/research.md:17-25` defines the canonical-first contract and the data-before-writers deployment order.
- `specs/system-speckit/spec-folder-tooling/001-spec-folder-lifecycle/001-spec-root-resolution-hardening/research/research.md:138-147` gates reader rollout on 28 clean days and alias removal on complete no-alias proof.

### Limits

- The implementation is present on this implementation branch. Its real-data migration and compatibility-alias retirement have not been claimed or recorded as completed in production. Those rollout steps remain deployment-gated by the data-before-writers migration sequence, the clean compatibility window and the alias-retirement runbook.
- The implementation branch therefore contains the resolver, guards, migration primitives, telemetry, fixtures and normalized call sites. Production rollout is separate. Real packet data must be classified and migrated before writer cutover. Alias retirement requires the documented 28-day zero-hit window plus complete no-alias validation. This entry does not claim that either production step has occurred.

### Source

| File | Type | Role |
|---|---|---|
| `runtime/cli/core/spec-root-canonical-resolver.ts` | Code | Canonical-first resolution with explicit-path preservation and legacy-only read fallback |
| `runtime/cli/core/spec-root-collision-classifier.ts` | Code | Five-state physical-root classification and fail-closed divergence decision |
| `runtime/cli/core/spec-root-write-guard.ts` | Code | Writer-freeze and divergent-duplicate enforcement at mutation boundaries |
| `runtime/cli/core/spec-root-migration.ts` | Code | Verified quarantine and legacy-to-canonical packet migration |
| `runtime/cli/core/spec-root-migration-manifest.ts` | Code | Deterministic hashed migration preflight manifest |
| `runtime/cli/core/spec-root-fallback-telemetry.ts` | Code | Compatibility fallback counters and clean-window gate |
| `runtime/cli/tests/spec-root-canonical-resolver.vitest.ts` | Test | Resolver precedence, explicit paths, fallback and containment |
| `runtime/cli/tests/spec-root-collision-classifier.vitest.ts` | Test | Collision-state contract over materialized R fixtures |
| `runtime/cli/tests/spec-root-write-guard.vitest.ts` | Test | Divergence rejection and writer-freeze enforcement |
| `runtime/cli/tests/spec-root-validation-matrix.vitest.ts` | Test | R1-R10 integration and no-alias write behavior |
| `../../manual-testing-playbook/tooling-and-scripts/canonical-first-spec-root-resolution.md` | Playbook | Temporary-workspace operator validation for the five user-visible behaviors |

### Related

- [Dist-freshness enforcement](features--code-guards.md#dist-freshness-enforcement): source and dist freshness enforcement for runtime rollout bundles.

---

## Spec-folder detection and description metadata

The save workflow uses this script surface to decide which spec folder a session belongs to. It validates that choice against the conversation content, prepares the target spec-doc record directory and maintains the per-folder `description.json` metadata used elsewhere in the system. The audited slice combines interactive and deterministic folder selection, content-alignment safety checks, path-safety enforcement and the CLI that generates or refreshes per-folder `description.json` metadata.

### How it works

1. `folder-detector.ts` resolves spec folders through a ranked priority chain rather than a single heuristic. It honors an explicit CLI argument first, then a structured-data `SPEC_FOLDER` value, then git-status evidence, current-working-directory inference, session-activity signals and finally a full auto-detect ranking across available spec folders. The session-learning DB lookup once sat in this chain as a SQLite `session_learning` table read. It was retired along with the memory database. The ranking and candidate-scoring helpers it shared with auto-detect remain and are covered by the test suite's regression cases.
2. Explicit paths are constrained to approved roots under `specs/` or the legacy `specs` root under `.opencode`. They support nested parent/child references and can recover from multi-segment or basename-only inputs via child-folder search. When an explicit folder is found, alignment is still checked so the workflow can warn about mismatches without overriding the caller's direct selection.
3. Candidate quality scoring downgrades archive, test-fixture and scratch-like folders before ranking. Auto-detect ranking then layers multiple signals in order: folder quality, git-status count, session-activity boost, effective depth, recently active child count, numeric ID-vector ordering, modification time and canonical path tiebreakers.
4. Git-status ranking counts changed files that fall under candidate spec paths. Session-activity ranking uses a structured signal builder that combines matching tool-call paths, git-changed files and transcript mentions. Both signals are treated as confidence-checked hints rather than unconditional selectors.
5. `alignment-validator.ts` extracts conversation topics from recent requests and early observations. It expands that with observation keywords from titles, narratives and filenames. It then computes word-boundary alignment scores against spec-folder path segments instead of using weaker substring matching.
6. The same validator detects whether the session is primarily `.skilled/` infrastructure work. When enough touched files fall under OpenCode infrastructure paths, it applies a domain-aware bonus only for matching infrastructure-oriented folder names and emits explicit mismatch warnings when the selected folder does not fit the detected subpath.
7. Before content or folder alignment proceeds, telemetry schema/docs drift validation compares interface fields in `retrieval-telemetry.ts` and the telemetry `README.md`. Field-level drift becomes a hard error, which makes this module a gatekeeper for alignment safety and telemetry documentation consistency at the same time.
8. `validateContentAlignment()` is the stricter guard. It can recommend higher-scoring alternative folders, warn on moderate matches and hard-block non-interactive execution when alignment is critically low or when a 0% infrastructure mismatch would otherwise silently route work into the wrong folder.
9. `validateFolderAlignment()` is the lighter check used when a structured `SPEC_FOLDER` is already present. It still scores alignment, offers better alternatives in interactive mode and warns on mismatches, but it is more permissive than the content-level gate.
10. `directory-setup.ts` sanitizes the chosen path against configured specs directories, enforces an `NNN-name` leaf-folder format and refuses missing or non-directory targets. It then creates the `memory/` subdirectory with structured error reporting for permission and disk-space failures.
11. `generate-description.ts` is the CLI for per-folder `description.json` creation. It resolves real paths to prevent traversal and prefix-bypass attacks, accepts either an explicit `--description` string or a `spec.md`-derived description path, preserves `memorySequence` and `memoryNameHistory` from existing metadata and writes the refreshed description through the MCP-server API helpers.
12. `spec-folder/index.ts` is the public barrel for this subsystem. It exports detection, archive filtering, alignment configuration, topic extraction, scoring, telemetry-drift validation, folder-alignment validation and memory-directory setup as one reusable surface for the rest of the scripts layer.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/spec-folder/folder-detector.ts` | Code | Multi-priority spec-folder resolution, candidate ranking, low-confidence handling and explicit-path recovery |
| `.skilled/skills/system-spec-kit/runtime/cli/spec-folder/alignment-validator.ts` | Code | Topic extraction, domain-aware alignment scoring, telemetry schema/docs drift checks and interactive/non-interactive alignment gating |
| `.skilled/skills/system-spec-kit/runtime/cli/spec-folder/directory-setup.ts` | Code | Path sanitization, `NNN-name` enforcement, existence validation and `memory/` directory creation |
| `.skilled/skills/system-spec-kit/runtime/cli/spec-folder/generate-description.ts` | Code | Generates or refreshes per-folder `description.json` metadata from explicit text or `spec.md` content |
| `.skilled/skills/system-spec-kit/runtime/cli/spec-folder/index.ts` | Code | Re-exports the spec-folder detection, validation and setup API surface |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/spec-folder-detection-and-description.md` | Playbook | Tries folder detection, alignment validation, subfolder resolution and description generation |

### Related

- [Session extraction and enrichment](features--session-capture.md#session-extraction-and-enrichment)
- [Setup, native module health and prerequisite validation](features--runtime-services.md#setup-native-module-health-and-prerequisite-validation): setup, native module health and MCP installation.

---

## Spec folder literal naming: AI-derived slugs

This is the AI-rule layer of the literal-naming discipline that complements the create.sh fallback. It pushes AI agents to propose literal phase and remediation slugs, so AI-derived spec folders never default to generic placeholders.

### How it works

#### The workflow YAML

- The workflow side lives in one YAML asset, `.skilled/commands/speckit/assets/speckit-lifecycle-shared.yaml`. Its `phase_decomposition` block contains a `Generate LITERAL phase names` activity. The plan and complete workflows point at that block instead of carrying a copy.
- The activity tells the active CLI agent to produce phase names with specific subject tokens drawn from the user request, naming the concrete component or behavior being changed.
- The activity explicitly forbids the generic stoplist (`phase-1`, `phase-2`, `remediation`, `cleanup`, `fix`, `refactor`, `setup`) when used standalone.
- The activity fires only when a `:with-phases` route is active, so the rule binds to the phase-decomposition entry point rather than every spec-kit command.

#### The SKILL.md rule

- The SKILL.md side adds ALWAYS rule 20, `REMEDIATION PACKET NAMING`. Rule 20 governs slugs proposed by an AI agent after a deep-review FAIL verdict or other AI-derived remediation event.
- The slug must follow `NNN-fix-<source>-for-<target>`, where the source names the trigger (such as `deep-review-p0-p1-findings`, `verdict-fail` or `audit-finding-NN`) and the target names the specific component being fixed (such as `skill-local-benchmarks-format` or `spec-validation-rule-engine`).
- Bare slugs such as `remediation`, `cleanup`, `fix`, `phase-N`, `round-N` and `review-remediation` are forbidden as standalone names.

#### How the surfaces work together

- Both surfaces share the same stoplist so a single set of validators can catch generic names regardless of which slot produced the slug.
- Together these surfaces close the loop with the create.sh fallback. The fallback prevents stale generic names from reaching disk when the operator omits `--phase-names`. The workflow YAML and SKILL.md rule push AI agents to propose literal names in the first place, so the placeholder rarely needs to fire.
- Stress-test scenarios PHASE-008 and PHASE-009 rotate the same prompt through multiple external CLIs and check whether each CLI honors the rule.

### Limits

- Rule 20 is documentation-layer guidance and is not linted by `validate.sh`. Enforcement currently happens through workflow surfacing and operator review.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/speckit/assets/speckit-lifecycle-shared.yaml` | Config | Carries the Generate LITERAL phase names activity once, in `phase_decomposition`, which the plan and complete workflows point at |
| `.skilled/skills/system-spec-kit/SKILL.md` | Document | ALWAYS rule 20 (REMEDIATION PACKET NAMING) defining source/target slug structure for AI-derived remediation packets |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/spec-folder-literal-naming-cli-driven-slug.md` | Playbook | Playbook scenario PHASE-008 rotating the Generate LITERAL phase names prompt through multiple external CLIs |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/spec-folder-literal-naming-remediation-rule.md` | Playbook | Playbook scenario PHASE-009 rotating the rule-20 remediation prompt through multiple external CLIs |

### Related

- [Spec folder literal naming: create.sh fallback](#spec-folder-literal-naming-createsh-fallback)

---

## Spec folder literal naming: create.sh fallback

This is the script-level half of the literal-naming discipline. When an operator scaffolds phase children without literal names, `create.sh` leaves a visible placeholder instead of a generic name, so generic `phase-N` names never reach the spec tree.

**Example:** `create.sh "Validate Test" --phase --level 2 --phases 2`

### How it works

- When an operator runs `create.sh "task" --phase --phases N` without `--phase-names`, every generated child folder ends with the literal token `PROVIDE-DESCRIPTIVE-SLUG`.
- The fallback path lives entirely inside `runtime/cli/spec/create.sh`. When `--phase` is active and `--phase-names` is absent or under-supplied, the script synthesizes a child slug of the form `phase-${N}-PROVIDE-DESCRIPTIVE-SLUG`.
- It writes one `[speckit] Warning:` line per child to stderr: `[speckit] Warning: Falling back to generic phase name 'phase-N-PROVIDE-DESCRIPTIVE-SLUG'. Provide --phase-names with literal slugs.`
- The validation phase scaffolded by the script also seeds an initial `001-validation-phase-PROVIDE-DESCRIPTIVE-SLUG` child for the validation track.
- Both placeholder paths share the same token so a single grep can locate every pending rename: `grep -rn 'PROVIDE-DESCRIPTIVE-SLUG' specs/` returns every child that still needs a literal slug.
- The behavior was shipped by Packet 012 REQ-003 and REQ-004 to make pre-012 regressions visible: any bare `phase-N` slug now signals a stale create.sh or a wrapper that swallowed the fallback.

### Limits

- The fallback is warn-only. Exit code stays 0, so scaffolding is never blocked.
- The script does not rename the children. Downstream consumers (workflow YAMLs, AI agents) are expected to read the stderr warnings, rename each child and re-run any validation step that depends on slug shape. The placeholder forces the operator or AI agent to rename each child to a literal slug before the folder is treated as final.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/create.sh` | Code | Generates phase children, emits PROVIDE-DESCRIPTIVE-SLUG placeholders and writes one stderr warning per child when --phase-names is omitted |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/spec-folder-literal-naming-create-sh-fallback.md` | Playbook | Playbook scenario PHASE-006 covering placeholder emission, stderr warning count and exit-code expectation |

### Related

- [Spec folder literal naming: AI-derived slugs](#spec-folder-literal-naming-ai-derived-slugs)

---

## Spec packet relocation

Use `relocate.mjs` to move, renumber or re-parent a spec packet, for example to regroup a track into sub-tracks. A packet's path is written in many places, so a folder moved by hand leaves most of them naming the old place. The tool owns the order of operations, drives the writer that already owns each store and is the tool `archive.sh` calls when a restored packet needs a new number.

### How it works

#### Modes

The tool runs from the repository root and takes exactly one mode. Paths are relative to the specs root. A leading `specs/` is accepted.

| Mode | What it does |
|---|---|
| `--map <file.json>` | Applies a list of `{ "from", "to" }` moves. A destination in a sub-track that does not exist yet declares that sub-track in the same run |
| `--from <path> --to <path>` | Moves one packet. Both flags are needed together |
| `--renumber <folder>` | Closes the number gaps among a folder's numbered children in their current order. Numbers held in that folder's `z_archive/` count as taken |
| `--declare-subtrack <track>/<name>` | Declares a sub-track in a track that holds no flat packets. `<track>/<sub>/<name>` declares a level-2 sub-track inside a declared level-1 one that holds no flat packets |

`--apply` writes. Without it the run prints every move and every file it would change and writes nothing. `--help` prints the usage line and exits 0.

#### What a move rewrites

An applied plan runs in a fixed order. Each step prints `ok` or `FAILED`:

1. New sub-tracks are declared: a `description.json` with level `sub-track` and a `z_archive/.gitkeep`.
2. Each folder moves, through `git mv` when git tracks it and a plain rename when it does not.
3. References to the old path are rewritten in the text files under `specs/`. A phase parent's `children_ids` drops or adds the moved child. An old id is matched as a whole path, so a longer id that starts with it is left alone. Three more passes run in the same step:
   - **Bare names.** A renumber inside a phase parent also rewrites the child's bare folder name, such as `003-gamma`, in the parent's map, handoff and goal rows, each child's neighbour rows and the moved child's own location row. A bare name written behind another folder's path, such as `other-track/003-gamma`, is left alone. It is rewritten only behind `./`, `../` or the phase parent's own folder name.
   - **Re-parent phase rows.** A phase moved between two phase parents leaves the old parent's map, handoff and binding rows and gains the same rows in the new parent. Its own Predecessor and Successor rows name its new neighbours. The new parent is written before the old one.
   - **Pre-archive id.** A packet restored from a `z_archive/` folder is also found under the id it had before it was archived, because a document written before the archive still names that id.
4. The moved packets' own recorded paths are re-derived: `description.json` through the generated-JSON migration, then graph ids and document packet pointers through `repair-derived.cjs`. Packets whose references changed are re-derived too.
5. The affected track and sub-track roots are refreshed through `refresh-track-roots.mjs`.
6. The moves are recorded in the relocation ledger, the citation redirect table is rebuilt and the trigger index is regenerated.

The run then closes with `sweep-track-roots.mjs` and `validate.sh --strict` on each moved packet. It prints each packet's result line last.

#### Exit codes and reruns

- Exit status 0 means nothing is left to do. After `--apply` it means every step landed and the close passed.
- Status 1 means a dry run found work.
- Status 2 means a rejected argument, a refused plan, a failed step, a failed sweep or a moved packet's validation that failed without printing a `RESULT` line.
- Status 3 means `--apply` landed every step and the close sweep. The only failure is a moved packet's own validation printing `RESULT: FAILED`. The move is complete in that case, so a rerun finds nothing to do. When one packet earns 2 and another 3, the run exits 2.
- The run is safe to repeat. An entry whose folder already sits at its destination is checked for stale records only. A second `--apply` of an applied map finds nothing to do. A run that stopped on a failed step is finished by running the same map again.
- The late steps, the redirect table, the trigger index and the close sweep are each flagged in the relocation ledger once they land. Until every flag is set a rerun treats the move as unfinished and runs the late steps again, which are safe to repeat.
- A re-parent stopped after its folder moved is finished the same way: the rerun still writes both parents' phase rows.
- The close is recorded only when every moved packet's validation printed a `RESULT` line or exited 0, so a validator that never reported is asked again on the rerun.

### Limits

Every refusal happens before the first write. Each is printed as `relocate: refused: ...` and the run ends with `nothing was written`. The tool refuses:

- a path outside `specs/` or one that passes through a symbolic link
- a source or destination name that is not `NNN-slug`
- a destination that already exists or a number a live or archived sibling already holds
- a source or destination named by two entries, a chain or swap between entries or a destination inside its own source
- a destination deeper than two sub-track levels, a new level-2 sub-track inside a folder that is not a declared sub-track or a destination in a folder that exists without the sub-track declaration
- a plan that would leave a track or a level-1 sub-track holding flat packets beside sub-tracks
- a tracked source with uncommitted changes or an uncommitted file the run would rewrite
- `--declare-subtrack` on a track without `graph-metadata.json`, on a folder that holds `spec.md` or on a track that still holds flat packets

Code and CI files are never rewritten. A moved path named in the compiled route layout or in a workflow file under `.github/workflows` refuses the run. The message names the file and line to update by hand.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/relocate.mjs` | Code | Parses the mode, checks the plan, moves folders, rewrites references and drives the store writers |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/track-roots.mjs` | Code | Reads tracks and sub-tracks and decides whether a track layout is mixed |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/repair-derived.cjs` | Code | Re-derives graph ids and packet pointers for moved packets and packets whose references changed |
| `.skilled/skills/system-spec-kit/runtime/cli/graph/migrate-generated-json.ts` | Code | Rewrites the path identity in each moved packet's `description.json` |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/refresh-track-roots.mjs` | Code | Refreshes the track and sub-track children lists the moves change |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs` | Code | Regenerates the trigger index after the moves |
| `.skilled/skills/sk-doc/shared/scripts/cite-drift-scan.mjs` | Code | Rebuilds the citation redirect table from the relocation ledger |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/archive.sh` | Code | Calls the tool to restore an archived packet onto the next free number |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/relocate.vitest.ts` | Test | Covers move, renumber, re-parent, sub-track declaration, the refusals, the dry-run exit status, a repeated apply, a stopped re-parent, the close statuses and the bare-name boundary |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/relocate-real-pipeline.vitest.ts` | Test | Runs the tool and `archive.sh` with the true store writers in a temp repository, so a removed pipeline step fails a test |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/nested-subtrack.vitest.ts` | Test | Covers a move into a level-2 sub-track, a level-2 declaration and the refusals at a third level |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/spec-packet-relocation.md` | Playbook | Scenario that names this feature |

### Related

- [Sub-track proposal](features--lifecycle-and-decisions.md#sub-track-proposal): prints the map this tool applies.
- [Spec lifecycle automation](features--lifecycle-and-decisions.md#spec-lifecycle-automation): covers the archive restore that calls this tool.
- [Track-root children lists](#track-root-children-lists): covers the children lists this tool refreshes.

---

## Track-root children lists

A track root is a folder directly under `specs/`, such as `specs/sk-doc/`, that holds numbered packets and no spec docs of its own. Its `graph-metadata.json` lists those packets in `children_ids`. Use this feature to keep that list equal to the packets on disk and to stop a push that would publish a list that disagrees.

**Example:** `refresh-track-roots.mjs --apply`

### How it works

#### Why the list drifted

- No packet rule reaches a track root. Validation exempts tracks and the graph backfill refuses one as "not a spec folder". So nothing kept the list current.
- The feature landed after a survey found 15 of 18 track roots drifted: `system-deep-loop` listed 26 packets and held 2, `ai-systems` listed 11 and held 76. The sweep that existed before compared counts and ran nowhere.

#### The writer

- `refresh-track-roots.mjs` sets a track's `children_ids` to its numbered packet folders, sorted. It changes no other field.
- It is dry by default and writes with `--apply`. `--track <name>` limits it to one track.
- A file named like a packet, a numbered folder without a `spec.md`, an archive folder and an entry under an earlier identity are not packets.
- A declared sub-track with missing `graph-metadata.json` is reported as a pending creation in a dry run. `--apply` seeds its track-root record before updating `children_ids`.
- The writer also seeds a declared sub-track's archive. Git does not track an empty folder, so when a sub-track has no `z_archive/` at all, a dry run prints `create z_archive/.gitkeep` as pending and `--apply` creates the folder with an empty `.gitkeep`.
- A `z_archive/` that already exists is left as it is.

#### The sweep

- `sweep-track-roots.mjs` reports. It compares the list with the packets as sets, because a packet renamed on disk leaves both counts equal.
- With `--rev <commit>` it reads that commit instead of the working tree. It leaves out a symlinked track, whose files live in another repository.
- A packet named more than once is drift even though the set is unchanged: the sweep names it and the writer removes the repeat.
- A track or a level-1 sub-track that holds numbered packets beside declared sub-tracks is mixed. The sweep names the flat packets and exits 1, even when the children list is correct.

#### Declared sub-tracks

- A declared sub-track is a container one level below a track: its `"level": "sub-track"` description makes it a track root in miniature, with the identity `<track>/<sub>`.
- The reader returns it after its track. The writer refreshes its `children_ids` and the track's in one pass. The sweep reports its packets at the same depth as a flat track's.
- A non-numbered folder without the declaration is reported once and never promoted. A symlinked sub-track is skipped with a diagnostic in both views.
- A level-1 sub-track may hold declared level-2 sub-tracks, `<track>/<sub>/<inner>`, read the same way and listed in its `children_ids`.
- Inside a level-1 sub-track only a declared folder is read, so a one-level tree reports what it always did. A declared folder inside a level-2 sub-track gets the diagnostic `declared sub-track nested past two sub-track levels, not read` and is never listed.
- In the working tree the sweep also prints one line for each declared sub-track that has no `z_archive/` folder, naming `refresh-track-roots.mjs --apply` as the way to seed it. A `--rev` sweep does not make this check.
- These diagnostics are advisory to the sweep and do not change its exit code. `create.sh` uses the same diagnostic to explain a refusal, then exits with status 1.

#### create.sh, the pre-push gate and archive.sh

- `create.sh --track` scaffolds under a track, a declared sub-track or a declared level-2 sub-track, then refreshes that root and every level above it.
- A declared sub-track with missing metadata is seeded by the refresh. A flat track without `graph-metadata.json` remains unrefreshed. If the parent track has no graph metadata, creation proceeds without refreshing.
- The check reads the value as written and never resolves it, so a one-level track that is a deliberate symlink to another tree still works.
- The pre-push hook sweeps each pushed commit with `--rev` and blocks on drift. It reads the commit rather than the working tree, because a shared checkout holds other sessions' unfinished packets. `SPECKIT_SKIP_PREPUSH_TRACK_GATE=1` skips it for one push.
- `archive.sh` moves a track packet into the track's own `z_archive/` and restores it to the track. It runs the writer for that track after both moves.
- A packet in a declared sub-track, at either level, goes into that sub-track's own `z_archive/`. The writer then runs for the sub-track and every level above it.
- A packet moved, renamed or deleted by hand leaves the list stale until the writer runs again. The gate then names the fix.

### Limits

- The writer refuses a `graph-metadata.json` symlink and leaves it unchanged. Empty or unreadable metadata is also left alone and exits with status 2.
- A `z_archive/` that is a symlink is refused and not written. A flat track's archive is never seeded.
- The writer cannot clear a mixed track. Each flat packet moves into a sub-track.
- In the working tree, a numbered folder without `spec.md` beside sub-tracks is not a packet. It is usually ignored files a moved packet left behind, so the sweep prints it as a diagnostic and does not fail.
- `create.sh --track` exits with status 1 for absolute paths, `.`, `..` or empty segments, for undeclared or symlinked sub-tracks, for declared folders containing `spec.md` and for values with more than three path segments.

### Source

| File | Type | Role |
|---|---|---|
| `runtime/cli/lib/track-roots.mjs` | Code | Reads tracks from the working tree or a commit and compares lists as sets |
| `runtime/cli/spec/refresh-track-roots.mjs` | Code | The writer, which also seeds a declared sub-track's `z_archive/.gitkeep` |
| `runtime/cli/spec/sweep-track-roots.mjs` | Code | The read-only report and the check the gate runs. Prints the advisory line for a declared sub-track without `z_archive/` |
| `runtime/cli/spec/create.sh` | Code | Runs the writer after scaffolding into a track |
| `runtime/cli/spec/archive.sh` | Code | Runs the writer after archiving or restoring a track packet |
| `.skilled/scripts/git-hooks/pre-push` | Code | The track-root gate |
| `runtime/cli/tests/track-roots.vitest.ts` | Test | Sweep and writer cases in a throwaway repository |
| `runtime/cli/tests/create-track-refresh.vitest.ts` | Test | The `create.sh` hook-up |
| `runtime/cli/tests/archive-track.vitest.ts` | Test | Archive and restore inside a track |
| `runtime/cli/tests/fixtures/subtrack-tree.mjs` | Fixture | The shared sub-track tree every sub-track suite builds on |
| `runtime/cli/tests/validate-subtrack.vitest.ts` | Test | Recursive validation through a declared sub-track |
| `runtime/cli/tests/nested-subtrack.vitest.ts` | Test | Two sub-track levels across the reader, sweep, writer, `create.sh`, validation, parent derivation, archive and relocation plus the refusal at a third level |
| `.skilled/scripts/git-hooks/tests/pre-push.test.sh` | Test | The gate's cases |
