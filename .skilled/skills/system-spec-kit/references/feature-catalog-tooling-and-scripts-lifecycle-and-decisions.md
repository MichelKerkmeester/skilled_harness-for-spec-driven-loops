---
title: "Spec Kit: TOOLING AND SCRIPTS"
description: "Feature catalog for the TOOLING AND SCRIPTS category of the system-spec-kit skill."
version: 1.6.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "core workflow infrastructure"
  - "memory-indexer"
  - "post-save review"
  - "quality scorer"
  - "indexing pipeline"
  - "decision carried by rule"
  - "DECISION_CARRIED_BY"
  - "operator decision carried by"
  - "unlinked operator decision"
  - "decision worklist"
  - "decision-worklist.mjs"
  - "unlinked operator decisions across packets"
  - "list open operator decisions"
  - "phase system knowledge node"
  - "phase decomposition workflow"
  - "parent-child phase folders"
  - "phase complexity scoring"
  - "recursive phase validation"
  - "spec lifecycle automation"
  - "recommend-level.sh"
  - "create.sh upgrade-level.sh"
  - "spec folder archival"
  - "completeness measurement"
  - "Sub-track proposal"
  - "suggest-subtracks.mjs"
  - "propose sub-tracks for a track"
  - "which sub-track fits this packet"
---

# Spec Kit: TOOLING AND SCRIPTS

## Core workflow infrastructure

Shared workflow modules that load configuration, build titles, score quality, stop thin saves and persist packet continuity, plus the helpers no save uses any more.

Core Workflow Infrastructure is the shared execution layer that turns saved session data into packet continuity.

Retired in part: `memory-indexer.ts` and the vector index it wrote left with the memory MCP server, and the catalog's "What This Catalog No Longer Covers" table in `feature-catalog.md` says where each retired surface went. `frontmatter-editor.ts` and `topic-extractor.ts` are still in the folder, but no production code imports them. The post-save review is called on every save and skips each one, because a save hands it the packet folder instead of a file.

Instead of being one runtime entry point, this group is a set of internal building blocks. Together they load and validate workflow configuration, derive titles, score quality and stop a save that carries too little evidence or scores too low.

### How It Works

#### Configuration

`config.ts` is the central configuration loader. It discovers the scripts root by walking upward until it finds `package.json`, loads `config.jsonc`, strips JSONC comments before parsing, validates every merged field against safe defaults, auto-converts legacy `qualityAbortThreshold` values on a `1-100` scale into canonical `0.0-1.0`, freezes the static config surface, and exports helpers for locating the active `specs/` directory and the legacy `specs` root under `.opencode` without duplicating real-path aliases.

#### Core Behavior

`memory-indexer.ts` (removed with the memory server) was the write-side bridge from rendered markdown into the vector index. A save now writes no embedding and no index row.

`post-save-review.ts` compares one saved file with the original payload. `workflow.ts` calls it at the end of every save and passes the packet folder. The review skips a folder and it skips every save that is not in `json` mode, so a save prints `POST-SAVE QUALITY REVIEW -- SKIPPED` and gets no findings. When a caller passes a file or its text, the review parses the frontmatter plus the fenced `## MEMORY METADATA` YAML block and checks for generic titles, path-fragment trigger phrases, missing manual trigger phrases, tier mismatches, zero `decision_count` despite supplied decisions, context-type mismatches, and boilerplate descriptions. Findings are graded as `HIGH`, `MEDIUM`, or `LOW`, can be converted into a capped score penalty, and are printed in a machine-readable review block. Only the tests use it that way.

#### Scoring & Ranking

`runtime/cli/extractors/quality-scorer.ts` computes the quality score of a save. Text that is not empty starts at 1.0, and only penalties and caps lower it. The scorer does not judge trigger phrases, topics, file descriptions or length itself:

- Each failed validation rule costs 0.10 at high severity, 0.03 at medium and 0.01 at low.
- Medium contamination caps the score at 0.85 and high contamination at 0.60. Low contamination only adds a warning.
- The semantic sufficiency score is a cap. When the sufficiency check fails, the cap is 0.6 times that score.
- A session with at least one message, more than 10 tool calls and fewer than 0.05 messages for each call loses 0.15.

Empty text scores 0. The result holds the score as a fraction and as a percentage, with warnings, quality flags, one pass or fail entry for each rule and the sufficiency data.

`title-builder.ts` is the content-shaping helper that a save uses. It normalizes and truncates titles, converts slugs into readable titles without breaking date-like hyphens and extracts a normalized spec title from `spec.md`. Its `buildMemoryDashboardTitle` returns the title without a suffix and has no production caller.

Two more helpers have no production caller. `topic-extractor.ts` prefers summary text plus decision titles and rationales, excludes spec-folder path fragments and uses stopword filtering with bigram extraction. Only tests import it. `frontmatter-editor.ts` injects `render_quality_score`, `render_quality_flags`, and `spec_folder_health`, renders YAML trigger-phrase blocks safely, and guarantees minimum trigger phrases and semantic topics using filtered folder and file tokens with conservative fallback values.

#### Quality Gates & Validation

`workflow.ts` holds the two evidence gates of a save. It throws `INSUFFICIENT_CONTEXT_ABORT` when semantic sufficiency fails and `QUALITY_GATE_ABORT` when the quality score falls below the configured threshold. `quality-gates.ts` formats the first message from the shared evidence counts. It also still exports the index decision `shouldIndexMemory`, which nothing calls because a save has no index step.

Taken together, these files are the reusable infrastructure beneath the higher-level workflow and CLI commands. They do not define the whole user-facing workflow by themselves, but they hold the policy, scoring and persistence mechanics that the rest of the continuity writer depends on.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/core/config.ts` | Configuration core | Loads JSONC workflow settings, validates merged values, exports immutable config, and discovers active specs directories |
| `.skilled/skills/system-spec-kit/runtime/cli/core/memory-indexer.ts` (removed with the memory server) | Indexing core, retired | Generates embeddings, extracts triggers, computes indexing metadata, writes memory rows, and updates embedding status metadata |
| `.skilled/skills/system-spec-kit/runtime/cli/core/post-save-review.ts` | Review core | Compares one saved file against the original payload and grades the findings. A save passes the packet folder, which the review skips |
| `.skilled/skills/system-spec-kit/runtime/cli/core/topic-extractor.ts` | Extraction helper, no production caller | Derives semantic topics from summaries and decision text while filtering simulated and path-fragment noise |
| `.skilled/skills/system-spec-kit/runtime/cli/core/quality-gates.ts` | Message helper | Formats the semantic-sufficiency abort message. Its index decision `shouldIndexMemory` has no caller |
| `.skilled/skills/system-spec-kit/runtime/cli/core/title-builder.ts` | Naming helper | Normalizes and truncates titles, turns slugs into titles and extracts normalized spec titles from `spec.md` |
| `.skilled/skills/system-spec-kit/runtime/cli/core/frontmatter-editor.ts` | Metadata helper, no production caller | Injects quality and health fields into frontmatter and guarantees minimum trigger/topic metadata |

### Related

- [Session extraction and enrichment](feature-catalog-tooling-and-scripts-session-capture.md#session-extraction-and-enrichment)

## Decision carried by rule

Warns when an operator decision's Carried by cell is unlinked, names nothing it can check, or names a task, requirement or doc that does not exist, and never fails a strict run.

Every row of the `operator-decisions` table in `decision-record.md` has a Carried by cell that should name the task or doc that carries the decision. The `DECISION_CARRIED_BY` rule reads each cell and warns when it names nothing that exists.

The rule exists so a recorded decision that no task or doc picked up shows in the validator output instead of passing silently. It is a warning, so an old record full of unlinked rows still leaves strict validation reporting `passed: true`.

### How It Works

#### Applicability

The rule reads `decision-record.md` in the validated folder. A folder with no decision record, no `operator-decisions` anchor, no Q rows or no `Carried by` column passes as not applicable. Lines inside a fenced block are skipped, the Carried by column is found by its header, and an escaped pipe (`\|`) stays inside its cell.

A later header inside the anchor that has an `ID` cell and no `Carried by` cell starts another table, such as an answer log, and neither its Q rows nor any Q row below it are read as decisions. The decision-record writer adds each new decision right after the last row of the `Carried by` table, so decisions stay above any answer log.

#### What Resolves

| Referent in the cell | Resolves when |
|----------------------|---------------|
| A task id such as `T004` | `tasks.md` has a task line for it, checked, unchecked or blocked |
| `REQ-###` or `SC-###` | `spec.md` has a table row or bold list item for it |
| `AC-###` | `acceptance-criteria.md` has a table row or bold list item for it |
| `ADR-###` | `decision-record.md` or `plan.md` has a heading, an `adr-` anchor, a table row or a bold list item for it |
| `PR #N` or `#N` | A local merge commit reads `Merge pull request #N` |
| A word of 7 to 40 lowercase hex characters with a digit in it | The repository has that commit. Otherwise the word is prose |
| Ids joined by a hyphen or slash, such as `T001-T003` or `T001/T002` | Each id resolves on its own. A range checks its two ends |
| A word ending in a doc or code extension, other than a URL | The file exists under the packet folder, a direct phase child or the repository root, after a trailing `:line`, `::anchor` or `#anchor` is cut, or exactly one tracked file has it as its name or as the end of its path |
| A word holding a `/` with no extension | Its first segment exists under one of those folders, and then the whole path does. Prose such as `read/write` or `origin/main` is not a path |
| A bare `NNN-slug` word | A child or sibling folder has that name |

In a phase parent, an id the parent's own docs lack also resolves in a direct phase child, because cross-phase decisions land in the parent's record. Every scaffolded child starts at `T001`, so a parent row citing a low task id passes whenever any child has that task. A row passes only when it names at least one referent and every referent resolves. The check proves the referent exists, not that it carries the decision.

#### Verdicts And Severity

Each row gets one verdict: `resolved`, `unlinked` for the `Not linked to a requirement yet.` marker the session-stop hook writes, `no-referent` for a cell that names no id, path, pull request or commit, or `unresolved`, which names the first referent that failed. Any row other than `resolved` makes the rule a `warn` entry with one detail line per row, up to 10. A record with more open rows gets one more line naming how many are not shown and the decision worklist command that lists them. The rule never reports a failure, and a helper that cannot run warns as well.

The helper prints the same verdicts as tab-separated `ROW` lines with a final `CHECKED` count, and exports `checkPacket` for a tool that imports it, as the decision worklist does. Its git reads, of merge commits, commit objects and tracked files, run once per repository with the file-system monitor turned off, and a git that fails or is missing leaves those referents unresolved.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-decision-carried-by.sh` | Script | Runs the helper and maps its verdicts to the rule entry |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-decision-carried-by-helper.mjs` | Script | Reads the table and resolves each Carried by referent |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json` | Registry | Declares the rule at warn severity |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/decision-carried-by-rule.vitest.ts` | Vitest | Drives each verdict, the column and pipe handling, the phase-child lookup, the git-backed referents, the detail cap and the helper's line output |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/decision-carried-by-warns-unlinked.md` | Manual playbook | Scenario 496, the warning on a record with unlinked and missing referents |

### Related

- [Spec validation rule engine](feature-catalog-tooling-and-scripts-validation.md#spec-validation-rule-engine) - the engine that runs the rule
- [Measured behavior block](feature-catalog-tooling-and-scripts-validation.md#measured-behavior-block) - the sibling warn-only authoring rule

## Decision worklist

Lists every operator decision across a specs tree whose Carried by cell is unlinked, names something missing or names nothing checkable, unlinked first, and writes nothing.

The `DECISION_CARRIED_BY` rule warns one packet at a time. The decision worklist runs the same check across a whole folder and prints one list of every operator decision that is not tied to a task or doc yet, with the packet each one lives in.

It exists so the open decisions can be fixed in one pass instead of found by validating packets one by one. It only reads, so running it never changes a record.

### How It Works

#### Scope

`node .skilled/skills/system-spec-kit/runtime/cli/spec/decision-worklist.mjs [<folder>]` reads one folder, `specs` by default. Inside a git work tree it lists records through `git ls-files`, tracked ones and untracked ones git does not ignore, so an ignored copy of a packet does not repeat its rows. Outside a work tree it walks the folder on disk. It skips any `scratch/` folder and runs the rule's helper check, imported into the same process, on each `decision-record.md` that holds the `operator-decisions` anchor. A record without the anchor has no decision table, so it is not read.

#### Output

Every line is tab-separated:

| Line | Fields | Meaning |
|------|--------|---------|
| `ROW` | verdict, packet, id, referent | One open decision. The verdict is `unlinked`, `unresolved` or `no-referent` |
| `COUNT` | verdict, count | One line per verdict, zero included |
| `CHECKED` | rows, records | Every decision row the helper read, resolved ones included, and how many records held at least one decision row |
| `NOTE` | text | Names `match-decision-table.js --scan-orphans --list`, which lists each session with answers not recorded yet |

Rows come unlinked first, because the unlinked marker is the clearest sign that nothing carries a decision. Unresolved rows come next and no-referent rows last, then each group is ordered by packet path and row number. The script exits 0 with or without rows and 2 on a rejected argument. When the helper check throws, the script stops with exit 1 and the error, so a broken install is never read as an empty list.

#### Limits

- An unresolved row is often a naming slip, not missing work. A bare file name such as `research.md` that matches several tracked files resolves only under the packet, a phase child or the repository root. A path written before a track was renamed no longer resolves either.
- A path resolves against the files on disk, so a git-ignored file that exists in one checkout, such as `.claude/settings.local.json`, resolves there and not in a fresh worktree.
- In a phase parent, any child's task id satisfies a parent row, so some loosely linked parent rows read as resolved and never reach the list.
- A `ROW` line carries the referent, not the decision itself: the whole Carried by cell for `unlinked` and `no-referent`, and only the first referent that failed for `unresolved`. Open the record to read what was decided.
- A decision row below another table inside the anchor, such as an answer log, is not read. The decision-record writer no longer puts one there, and a record written before that fix needs its rows moved back into the decision table.
- An explicit folder that git ignores lists nothing, because only tracked and not-ignored records are read inside a work tree.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/decision-worklist.mjs` | Script | Lists the records, runs the helper check and prints the sorted list |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-decision-carried-by-helper.mjs` | Script | Produces every verdict the worklist prints |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/decision-worklist.vitest.ts` | Vitest | Drives the rows and their order, the scope, the ignored-copy skip, the usage errors and the read-only claim |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/decision-worklist.md` | Manual playbook | Scenario 497, the list over a throwaway packet |

### Related

- [Decision carried by rule](#decision-carried-by-rule) - the per-packet rule whose verdicts the worklist lists

## Phase-system knowledge node

Knowledge node and supporting command/script surface for decomposing complex work into parent-child phase folders with scoring, lifecycle guidance and recursive validation.

Phase-System Knowledge Node is the condensed reference layer for Spec Kit's phase decomposition workflow.

It explains when work should stay in a single spec folder and when it should split into independently tracked child phases. The node frames phases as a behavioral overlay on documentation levels rather than a replacement for them: levels describe documentation depth, while phases describe decomposition of large or risky work into ordered work streams. The node also points readers from the compact summary into the real command, scoring, creation, and validation surfaces that make the phase system executable.

### How It Works

The node currently summarizes a phase system that is implemented across documentation references, slash-command workflow contracts, shell scripts, and validation rules.

At the knowledge-node level, `references/structure/phase-system.md` captures the operator-facing model: phasing is suggested only when both thresholds are met, meaning a phase complexity score of at least 25 out of 50 and a recommended documentation level of at least 3. It documents the five scoring dimensions, suggested phase-count ranges, lifecycle stages, phase-status values, command/script entry points, and the expected parent/child folder topology.

A series parent is the one exception. It groups separate small packets that change the same artifact in the same track, and it qualifies without these thresholds. See `structure/phase-definitions.md` §2.

That summary is backed by a deeper reference and executable tooling. `references/structure/phase-definitions.md` expands the taxonomy, folder conventions, phase map/back-reference requirements, and recursive validation expectations. `/speckit:plan :with-phases` (or `/speckit:complete :with-phases`) is the user-facing entry point that drives phase decomposition workflows via optional pre-workflow steps in the plan and complete YAML assets. `create.sh` implements the actual parent-plus-child folder creation path via `--phase`, `--phases`, `--phase-names`, and `--parent`. `recommend-level.sh` calculates both documentation level and the separate default-on phase recommendation fields, while `validate.sh --recursive` checks whether a phased packet is structurally coherent.

The current system is therefore not just descriptive documentation. The node is a compact retrieval surface for a live workflow that can recommend phasing, create phased structures, append phases to existing parents, and validate parent/child linkage across a decomposed spec packet.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/references/structure/phase-system.md` | Knowledge node | Compact summary of phase applicability, scoring, lifecycle, folder structure, and command/script entry points |
| `.skilled/skills/system-spec-kit/references/structure/phase-definitions.md` | Reference | Full phase taxonomy, thresholds, parent/child conventions, and lifecycle rules |
| `.skilled/commands/speckit/plan.md` | Command | Operator workflow contract for `:with-phases` decomposition and `--phase-folder` planning |
| `.skilled/commands/speckit/complete.md` | Command | End-to-end phase decomposition and child-phase completion workflow |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/create.sh` | Script | Creates phased parent/child spec structures and supports append mode for existing parents |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/recommend-level.sh` | Script | Computes documentation-level scoring plus the separate phase recommendation and suggested phase count |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh` | Script | Runs recursive validation across a phase parent and its child folders |

### Related

- [Spec lifecycle automation](#spec-lifecycle-automation)

## Spec lifecycle automation

Coordinated shell lifecycle for recommending spec depth, creating spec folders and phases, upgrading level, measuring completion and archiving finished work.

Spec Lifecycle Automation is the shell-script toolchain that moves Spec Kit work through its operational lifecycle instead of treating spec folders as static templates.

The lifecycle is intentionally split into focused commands. `recommend-level.sh` scores a task and recommends the documentation level and optional phasing strategy. `create.sh` materializes the parent spec, optional child phases, or versioned subfolders. `upgrade-level.sh` raises an existing spec folder to a richer documentation level without discarding authored content. `calculate-completeness.sh` measures placeholder burn-down and optional content quality, `check-completion.sh` enforces checklist completion and evidence rules, and `archive.sh` archives or restores completed work with a completeness gate.

Two newer tools sit beside these scripts and have their own entries. `relocate.mjs` moves, renumbers and re-parents packets and is described in [Spec packet relocation](feature-catalog-tooling-and-scripts-folders-and-tracks.md#spec-packet-relocation). `suggest-subtracks.mjs` proposes a sub-track grouping and is described in [Sub-track proposal](#sub-track-proposal). This entry covers only where the lifecycle scripts call them.

### How It Works

#### Core Behavior

The shipped lifecycle is modular rather than fully auto-chained.

Level recommendation is handled by `recommend-level.sh` as a standalone scoring tool. It accepts estimated LOC, file count, and risk flags for auth, API, database, and architectural work, converts those inputs into a 100-point score, maps the result to Level 0 through Level 3, and separately computes whether phased execution is recommended. Phase scoring uses its own 50-point signal model and only recommends phases when the phase score crosses the threshold and the recommended documentation level is Level 3 or higher.

Spec creation is handled by `create.sh`, which defaults to Level 1 unless `--level` is provided. The script creates `scratch/`, copies the level template set, optionally creates a git branch and writes `description.json` when the Node helper is available. For root and phase scaffolds it then derives `graph-metadata.json` through the graph backfill, which warns and continues when the derivation fails. It also replaces the template placeholder trigger phrases of 18 document kinds with phrases built from the packet slug, and it runs full post-create validation only when `SPECKIT_POST_VALIDATE=1` is set. Beyond normal folder creation, it supports versioned subfolders with `--subfolder`, phased parent-plus-child creation with `--phase`, append-mode phase growth with `--parent`, named child phases with `--phase-names`, and Level 3 sharded spec sections with `--sharded`. The current implementation exposes complexity fields in its output, but the script itself still depends on explicit `--level` input rather than invoking `recommend-level.sh` automatically.

When `create.sh` picks the number itself, it numbers after the highest numbered folder in the root it writes to, and the folders in that root's `z_archive/` count too, so a new packet never takes the number of an archived one. With `--track` it also asks `suggest-subtracks.mjs` for advice and prints at most one `[speckit]` line on stderr: a flat track that clusters gets a pointer to the proposal command, and a packet filed in a sub-track is told when no sub-track fits its description or when another one fits better. The line is advice only. A missing node, a missing tool or a failed run prints nothing and the scaffold continues.

#### Upgrade & Validation

Upgrade automation is handled by `upgrade-level.sh`. It detects the current level from explicit markers in `spec.md` or from the presence of `acceptance-criteria.md` and `decision-record.md`, validates that upgrades only move upward, creates timestamped `.backup-*` directories, and rolls back markdown changes if an upgrade step fails. The upgrade path is chained, so a request like Level 1 to Level 3 passes through the intermediate Level 2 transformations automatically. New files are introduced only when needed, such as `acceptance-criteria.md` for Level 2 and `decision-record.md` for Level 3, while higher-level addendum sections are injected or appended into existing documents. `--dry-run`, `--json`, `--verbose`, and `--keep-backups` support inspection and automation use cases.

Completion measurement and completion gating are separated on purpose. `calculate-completeness.sh` scans the root spec files for placeholder markers such as `[PLACEHOLDER]`, `[TODO: ...]`, and `[NEEDS CLARIFICATION: ...]`, computes per-file and overall completion percentages with `bc`, and can add quality checks for minimum word counts and required sections. `check-completion.sh` then evaluates the verification checklist in `tasks.md`, and the acceptance-criteria table when the document exists, as a release gate: it inherits priority from headings when needed, treats untagged items as blocking, requires evidence markers on completed P0 and P1 tasks, supports `--strict` to make P2 mandatory, and returns one of a fixed set of statuses such as `P0_INCOMPLETE`, `EVIDENCE_MISSING`, `AC_UNMET`, or `COMPLETE`.

#### Post-Action Behavior

Archival is handled by `archive.sh`. A folder goes into the `z_archive/` beside it: `specs/z_archive/` for a packet at the specs root, the track's own `specs/<track>/z_archive/` for a packet in a track, a declared sub-track's own `z_archive/` for a packet in that sub-track and the parent's own `z_archive/` for a phase. A restore returns a folder to the home its archive sits in, under its own name when its number is free there. When a live packet under another name already holds that number, the restore does not reuse it: the packet takes the number after the highest one used in that home, live or archived, and `archive.sh` hands the move to `relocate.mjs --from <archived> --to <new> --apply` so every record that names the packet follows the new number. If `relocate.mjs` is missing or its run ends with status 1 or 2, the restore exits with status 1 and prints the command to rerun. A run that ends with status 3 landed the move, and only the restored packet's own validation printed `RESULT: FAILED`, so the restore is reported as restored with a warning and exits 0. A restore into a track that holds a declared sub-track is refused with exit 1, because the track would then hold flat packets beside its sub-tracks. The message names the `relocate.mjs` command that moves the packet into a sub-track instead. The check reads the sub-track declarations directly and runs no `relocate.mjs` process. A folder or link already at the exact restore path is refused. The list shows every archive's entries by the path that restores them. Archives are only looked for along packet homes: the specs root, tracks, declared sub-tracks and the numbered packets and phases reached from them. A folder without the sub-track declaration is not a home, so copies of a specs tree kept in a packet's research are never listed or restored from. After an archive and after a plain restore, the script re-derives the moved packet's recorded paths with `repair-derived.cjs`, asks the description cache's own producer to rebuild `specs/descriptions.json` when that file exists and runs `refresh-track-roots.mjs` for the track. A move inside a declared sub-track refreshes the sub-track's list and its track's list together, so each root's `children_ids` stays equal to its packets and the pre-push track-root gate has nothing to block. A tree without the cache file gets none, and a failed refresh is a warning that names the rerun and leaves the move in place. A phase parent's `children_ids` is left as it is: its writer adds children and drops one only through a reviewed prune, so an archived phase stays listed and a restore finds it there. Before archiving, it calls `calculate-completeness.sh --json` and enforces a default 90 percent minimum unless `--force` is used or the operator confirms archiving a less-complete spec. The script also validates `NNN-name` folder naming, refuses to archive outside the specs root, detects folders already under any `z_archive/`, and uses a copy-to-temp-then-rename flow before deleting the source folder. A `z_archive/` that is a symlink is refused on archive and on restore, and `--list` leaves a linked archive out without naming it. A linked packet folder is archived by its real path when that path stays inside the specs root. An archive or restore path with a `.` or `..` segment is refused before anything resolves it, since such a segment can reach a linked `z_archive/` that the literal path does not show.

Taken together, the lifecycle tooling currently covers recommendation, creation, decomposition, upgrade, measurement, completion gating, and archival, but it does so through explicit script composition rather than one umbrella command.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/create.sh` | Script | Creates new spec folders, versioned subfolders, phased parent-child structures, optional git branches, and post-create validation runs. Counts archived numbers when numbering and prints the sub-track advisory line |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/archive.sh` | Script | Archives, lists, and restores spec folders while enforcing path safety and a completeness threshold. Restores onto the next free number through the relocation tool and refreshes the description cache after a move |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/relocate.mjs` | Script | Moves a restored packet to its new number and rewrites the records that name it |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/suggest-subtracks.mjs` | Script | Answers the read-only question behind the `create.sh` sub-track advisory line |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh` | Script | Enforces checklist completion rules, priority coverage, and evidence requirements before a spec can be claimed complete |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/recommend-level.sh` | Script | Scores requested work to recommend documentation level and optional phase decomposition |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/upgrade-level.sh` | Script | Upgrades existing spec folders to higher levels with backup creation, chained transformations, and rollback on failure |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/calculate-completeness.sh` | Script | Measures placeholder replacement progress and optional content quality across root spec documents |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/archive-numbering.vitest.ts` | Vitest | Covers `create.sh` numbering after archived packets at the specs root, in a track and in a declared sub-track |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/create-root-numbering.vitest.ts` | Vitest | Covers numbering at the specs root, including after an archived packet |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/archive-track.vitest.ts` | Vitest | Covers archive and restore inside a track |

### Related

- [Phase-system knowledge node](#phase-system-knowledge-node)
- [Spec validation rule engine](feature-catalog-tooling-and-scripts-validation.md#spec-validation-rule-engine)
- [Spec packet relocation](feature-catalog-tooling-and-scripts-folders-and-tracks.md#spec-packet-relocation)
- [Sub-track proposal](#sub-track-proposal)

## Sub-track proposal

**Sub-track proposal (suggest-subtracks.mjs)**

Proposes a sub-track grouping for a whole flat track, or names the declared sub-track a new packet fits, and writes nothing.

A track that grows flat puts unrelated subjects in one list. This tool reads the words the packets already carry and prints advice a person reviews. It never moves or writes a folder. The map it prints is the input `relocate.mjs --map` takes, and `create.sh --track` runs it to decide whether to print its one advisory line.

### How It Works

#### Whole-track map

`suggest-subtracks.mjs --track <name>` answers for a flat track. It reads each live packet's `description.json` keywords and the trigger phrases and key topics in its `graph-metadata.json`. Words that appear in more than three fifths of the packets describe the track as a whole and are dropped. Packets that share enough of the remaining words are clustered, each cluster of two or more is named after the words most of its packets share, and the packets left over join one group named `general`.

The proposal is a JSON array on stdout with one `{ "from", "to" }` entry per packet, and the packets in each proposed sub-track are renumbered from 001. One summary line per group goes to stderr. Archived packets are not counted or mapped.

The tool prints no map in four cases. When a live packet's folder name is not NNN-slug, it prints one line per such packet saying it must be renamed first, then `no map`. It prints one explanatory line and no map when the track is already grouped into sub-tracks, when it holds fewer live packets than the threshold or when no grouping of at least two groups is found. The threshold is 8 live packets unless `--threshold <n>` sets another positive whole number.

#### Fit for one packet

`--describe "<text>"` answers for a track that already has declared sub-tracks. Each sub-track is scored by the share of the description's words found in its own keywords and its packets' words. The tool prints `best fit: <track>/<sub>` when at least two words match and they are at least a fifth of the description's words. Otherwise it prints `none fits: propose a new sub-track in <track>`. A flat track prints that it has no sub-track to fit. `--track` names a track directly under `specs/`, so the fit is scored among its level-1 sub-tracks only. `create.sh` compares the fit with the level-1 sub-track that holds the packet, also when the packet is filed in a level-2 sub-track inside it.

#### Arguments and exit codes

`--specs <dir>` points the tool at another specs root. Exit status 0 covers a proposal and every explained non-answer. Status 2 means an unknown argument, a missing value, a missing `--track` or a track that does not exist. The tool has no help flag: `--help` is rejected as an unknown argument, and the usage line is in the header of the script.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/suggest-subtracks.mjs` | Script | Reads packet words, clusters a flat track, scores a description against declared sub-tracks and prints the result |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/track-roots.mjs` | Shared | Resolves the specs root and reads the track's packets and declared sub-tracks |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/create.sh` | Script | Runs the tool for a `--track` scaffold and prints at most one advisory line |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/suggest-subtracks.vitest.ts` | Vitest | Covers the whole-track map, the threshold, an empty track, the best-fit and none-fits answers, a missing track and an unchanged tree after a proposal |

### Related

- [Spec packet relocation](feature-catalog-tooling-and-scripts-folders-and-tracks.md#spec-packet-relocation) - Applies the map this tool prints.
- [Spec lifecycle automation](#spec-lifecycle-automation) - Covers the `create.sh` advisory line that runs this tool.
- [Track-root children lists](feature-catalog-tooling-and-scripts-folders-and-tracks.md#track-root-children-lists) - Covers how a declared sub-track is read and listed.
