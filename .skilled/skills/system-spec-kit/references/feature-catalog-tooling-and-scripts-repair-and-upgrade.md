---
title: "Spec Kit: TOOLING AND SCRIPTS"
description: "Feature catalog for the TOOLING AND SCRIPTS category of the system-spec-kit skill."
version: 1.6.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "derived packet repair"
  - "repair-derived"
  - "packet autofix boundary"
  - "derived versus authored failures"
  - "Draft auto-repair"
  - "SPECKIT_DRAFT_AUTO_REPAIR"
  - "validate repairs derived metadata"
  - "strict validate rewrote"
  - "graph metadata write guard"
  - "graph-metadata.json linked specs root"
  - "refusing graph metadata outside a configured specs root"
  - "specs folder symlink graph metadata"
  - "Heal spec docs anchor repair"
  - "heal-spec-docs --anchor-repair"
  - "questions anchor un-nesting"
  - "duplicate anchor repair"
  - "Heal spec docs lane modes"
  - "heal-spec-docs --lane-modes"
  - "header-add template source"
  - "level-from-spec"
  - "Repository era report"
  - "repo-era.mjs"
  - "v3 v4 layout detection"
  - "spec layout era"
  - "research metadata backfill"
  - "backfill-research-metadata"
  - "backfill iteration metadata"
  - "research iteration folders"
  - "Upgrade-legacy reversibility manifest and refusals"
  - "upgrade-legacy manifest"
  - "upgrade-legacy.manifest.json"
  - "upgrade-legacy apply refusal"
  - "Upgrade-legacy Downgrades and grouped detail"
  - "upgrade-legacy downgrades"
  - "upgrade-baseline.json"
  - "grouped detail upgrade-legacy"
---

# Spec Kit: TOOLING AND SCRIPTS

## Derived packet repair

Repairs the packet facts recomputable from repository state and refuses the ones that record work a person did, reporting those by rule instead.

Packet validation failures divide into two kinds, and only one is a machine's
work.

Derived failures are facts the repository already knows and a document records
wrongly: where a packet sits after a rename, what level it declares, whether its
generated metadata still matches its sources. The correct value is recomputable,
so a tool can write it and be right every time.

Authored failures are records of something a person did — evidence for a
completed item, a verification result, a decision and its consequences. Nothing
in the repository can supply them, because the information never existed outside
the head of whoever did the work.

The tool repairs the first and refuses the second. The refusal is the
feature: filling in authored records would turn a red gate green by making
packets assert things nobody established.

### How It Works

For each packet it asks the validator what is wrong, intersects the reported
rules with an explicit allow-list of repairable ones, and acts only on that
intersection. A rule absent from the list is refused by construction rather than
by remembering to skip it.

Re-derivation of graph metadata happens inside the repair, not after it. Editing
a document invalidates the fingerprint taken over that document, so a repair
that stopped short would trade one error for another.

Reporting is the default and `--apply` writes, so the tool cannot rewrite the
fleet as a side effect of being run. Archived trees, scratch trees and
pre-rename snapshots are skipped: all three are frozen copies whose recorded
location is deliberately historical, and "repairing" a snapshot destroys what it
was kept to preserve.

In CI it runs without `--apply`. A gate that silently rewrote packets would
erase the drift it exists to surface.

`validate.sh --strict` runs this tool once on a Draft packet whose errors are all derived-metadata ones, then validates again. When a strict run still fails on a recomputable rule, the failure hint prints the `repair-derived.cjs --apply` command first and offers the dry run after it. See [draft-auto-repair](#draft-auto-repair).

#### Symbolic Links

A link at a rewrite target is refused, not followed. When `description.json`, `graph-metadata.json`, `spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md` or `handover.md` is a symbolic link, the report prints `left unchanged <file>: symbolic link, not followed` and no write goes through it. A linked `graph-metadata.json` is also never re-derived: the re-derive writer renames over the file, so it would replace the link with a regular file. The dry run leaves the re-derive step out of the plan for that packet and `--apply` skips it, so both runs report the same work, and the link and its target stay in place. A `--folder` or `--roots` argument whose real path leaves the specs roots is refused before any packet is read. Every `UNREADABLE` line names its reason.

### Implementation

| File | Role |
|------|------|
| `runtime/cli/spec/repair-derived.cjs` | The tool |
| `runtime/cli/spec/README-repair-derived.md` | Usage and the derived-versus-authored boundary |
| `runtime/cli/tests/repair-derived.vitest.ts` | Fixture tests covering repair, refusal, containment and idempotence |
| `runtime/cli/spec/validate.sh` | Supplies the diagnosis and the detected level |
| `runtime/cli/graph/backfill-graph-metadata.ts` | The re-derivation entry point |
| `.github/workflows/strict-pass-freshness-report.yml` | Runs it in reporting mode |

### Related

Introduced after a remediation pass repaired 517 packets by hand and established
that the mechanical half of that work was recomputation rather than judgement.
The first fleet run found 306 further packets whose recorded facts disagreed
with the repository, most of them invisible to the weekly sweep because it only
inspects packets claiming completion.

## Draft auto-repair

Runs the derived-metadata repair once during a strict validate of a Draft packet whose every error is recomputable, names each file it rewrote and validates again.

Draft auto-repair settles recomputable metadata inside a `validate.sh --strict` run. A packet still being written often fails only on facts the repository can recompute, such as a graph file that no longer matches an edited summary. The validator fixes those itself and saves the author a round.

The repair never touches authored text. Every other path leaves the packet byte for byte as it was.

### How It Works

#### When It Runs

The strict CLI run runs the repair once when all of these hold.

- The first report failed and the run used `--strict`.
- The `Status` row of `spec.md` reads Draft.
- Every error entry belongs to the derived set: `DESCRIPTION_SHAPE`, `GENERATED_METADATA_INTEGRITY`, `GENERATED_METADATA_DRIFT`, `GRAPH_METADATA_SHAPE` and `METADATA_DISK_PATH_CONSISTENCY`. `SPEC_DOC_INTEGRITY` is left out, because the repair tool fixes it only in part.
- A repository root holding `repair-derived.cjs` and `validate.sh` sits above the packet.

A packet with one authored error beside the derived ones is not repaired and goes back to its author.

#### When It Refuses

The run skips the repair when the `SPECKIT_DRAFT_AUTO_REPAIR` switch is `0`, `false` or `off`, when the `CI` variable is set, or when `SPECKIT_RULES` names a subset of rules. A CI run checks a committed tree, and a narrowed run never evaluated the content rules it left out. Calling `validateFolder` as a library never writes.

#### What It Prints

The run prints `Draft auto-repair:` with the reason, then one `rewrote <path>` line for each packet file whose content changed, then a note that it validated again. The report that follows is the second run. When the repair fails or rewrites nothing, the note says so and the first report stays. The notice goes to stderr under `--json` and `--quiet`, so stdout stays one report.

#### Read-Only Tools

The repair tool runs the validator itself, so it starts the child validator with the switch at `0`. The other read-only tools that run the validator as a child do the same, so they never write.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/lib/validation/orchestrator.ts` | Handler | Decides the refusal, runs the repair once and prints the notice |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh` | Script | Documents the switch in its help text and starts the orchestrator |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/repair-derived.cjs` | Script | Rewrites the derived metadata |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/draft-auto-repair.vitest.ts` | Vitest | Proves the repair case and hashes the packet on every refusal |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/draft-auto-repair-rewrites-derived.md` | Manual playbook | Scenario 486, the rewrite and the switch |

### Related

- [Derived packet repair](#derived-packet-repair) - the tool the validator runs and the line it draws between derived and authored
- [Spec validation rule engine](feature-catalog-tooling-and-scripts-validation.md#spec-validation-rule-engine) - the engine whose strict run hosts the repair

## Graph metadata write guard

**Graph metadata write guard (writeGraphMetadataFile)**

Admits graph-metadata writes for a packet reached through a specs folder that links into another workspace, and refuses any destination outside the specs roots of both workspaces.

The graph-metadata write guard decides whether `graph-metadata.json` may be written to a given path. A packet reached through a `specs` folder that links into another workspace's track is admitted, and a destination outside every specs root of both workspaces is still refused.

The continuity save workflow and the backfill run both refresh graph metadata through this guard. A project whose `specs` folder links into another workspace therefore gets its packets' metadata written at their real track location, while a destination outside the configured roots is refused.

### How It Works

#### Core Behavior

Every write of `graph-metadata.json` must land inside a specs root. A specs root is the `specs` folder of a workspace, or the specs folder inside its `.opencode` directory. A root counts only when it exists and a real `.opencode` directory anchors its workspace, so a path that merely contains a `specs` segment has no roots and cannot authorize itself.

A destination inside a root is written. A destination outside every root is refused before anything is written, and the error reads `Refusing to write graph metadata outside a configured specs root:` followed by the path. A backfill run reports that error under `failed` in its JSON summary and exits 1. The refusal throws from the writer, so no file is created or replaced.

#### Linked Specs Roots

A specs root can itself be a symbolic link to a track in another workspace, which is how a project checkout shares its packets with another repository. The guard therefore also compares real locations: a destination counts when its real location sits inside the real location of a root. The real location of a path is the target that its links resolve to, and a last segment that does not exist yet resolves through its real parent directory.

The roots used for this comparison come from two workspaces: the destination's own workspace and the workspace the process runs in. The second set matters because a continuity save resolves the packet before it refreshes, so the packet arrives already resolved into the other workspace. A save run from a project whose `specs` folder links into another workspace is admitted, and a packet outside the roots of both workspaces is still refused.

The refresh authorizes against the folder as the caller named it, through the project's own link, and then writes the canonical path, which is the real location the bytes reach. A packet reached through the project's link therefore gets its `graph-metadata.json` at the track's real path.

#### Edge Cases

A symbolic link planted inside a root is trusted by design. The guard authorizes the path as spelled, so a link inside a root can point the write at a real location outside it. Creating such a link already requires write access to the repository.

A destination whose workspace cannot be anchored by a real `.opencode` directory contributes no roots, so it is refused unless the process's own workspace admits its real location.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `runtime/lib/graph/graph-metadata-parser.ts` | Shared | Owns the write guard (`isWithinConfiguredSpecsRoot`), the real-location comparison, the canonical-path writer `writeGraphMetadataFile` and the refresh `refreshGraphMetadataForSpecFolder` |
| `runtime/cli/graph/backfill-graph-metadata.ts` | Script | Scoped and all-tree backfill. It reports each writer refusal under `failed` and exits 1 |
| `runtime/cli/core/workflow.ts` | Script | Continuity save workflow that refreshes graph metadata for the packet it resolved |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `runtime/tests/graph-metadata-schema.vitest.ts` | Automated test | Writes through a linked specs root, refresh from a project whose specs root links into another workspace, and refusal of a packet outside both workspaces |
| `runtime/cli/tests/symlinked-project-root.vitest.ts` | Automated test | Continuity save of a packet reached through a specs folder that links into another workspace |
| `../manual-testing-playbook/tooling-and-scripts/graph-metadata-write-guard.md` | Manual playbook | Scratch-project operator run of a linked track write and a refused stray packet |

### Related

- [Derived packet repair](#derived-packet-repair) - Derived packet repair, including how it leaves a linked `graph-metadata.json` untouched
- [Canonical-first spec-root resolution](feature-catalog-tooling-and-scripts-folders-and-tracks.md#canonical-first-spec-root-resolution) - Canonical-first spec-root resolution and the divergent-duplicate write guard

## Heal spec docs anchor repair

**Heal spec docs anchor repair (heal-spec-docs.cjs --anchor-repair)**

Repairs duplicate anchor pairs and moves a nested questions anchor back above its heading in spec.md, and reports each change it would make and each change it refuses.

Anchor repair is the document repair that fixes anchor structure in a packet's `spec.md`. It handles two defects that each have one safe fix: a duplicate anchor pair, and a questions opener that does not sit directly above its heading. Anything it cannot place with certainty is refused and left unchanged.

The mode edits only `spec.md`. It never writes new prose, so the words of the packet stay the same and only the markers move or get renamed.

### How It Works

#### Duplicate Pairs

A name that is opened more than once keeps its first pair. Each later pair that does not overlap another pair is renamed with a numeric suffix, so a second `problem` pair becomes `problem-2`. If that suffixed name already exists, the rename is refused as a collision. A later pair that overlaps another pair and sits glued to a neighbouring marker is removed with its two markers. An overlapping pair that is not glued is refused as ambiguous. A document with an unmatched marker is left unchanged as a whole.

#### Nested Questions Opener

A questions pair that holds exactly one OPEN QUESTIONS heading is moved so that its opener sits on the line directly above that heading. The move changes no prose. The repair is refused when the heading is missing or appears twice, and when the move would overlap another wrapper, such as an older open-questions anchor. The result is parsed again before it is accepted, and a layout whose questions section would become unreadable is refused.

#### Dry Run and Apply

The dry run prints a `would repair` line for each change and a summary line, and it writes nothing. Apply writes the document through a temporary file and a rename, so a reader never sees a partial file, and it keeps the file mode. A second apply finds nothing to change. Discovery skips archived folders, but an explicit `--folder` names one packet directly. A symlinked `spec.md` is refused before it is read. The dry run and apply both print `left unchanged <file>: symbolic link, not followed` and write nothing through the link.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/heal-spec-docs.cjs` | Script | Detects duplicate pairs and the nested questions opener, renames or moves them and writes the result atomically |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/heal-anchor-repair.vitest.ts` | Vitest | Covers the glued duplicate removal, the nested questions move, the suffix collision and the ambiguous overlap refusal |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/anchor-repair-sample.vitest.ts` | Vitest | Runs the dry run and apply over a frozen sample of nested questions layouts |

### Related

- [Heal spec docs lane modes](#heal-spec-docs-lane-modes) - The document repairs that run after anchor repair in the same healer
- [Anchor integrity and nesting check](feature-catalog-tooling-and-scripts-validation.md#anchor-integrity-and-nesting-check) - The validator rule whose nesting error this repair clears

## Heal spec docs lane modes

**Heal spec docs lane modes (heal-spec-docs.cjs --lane-modes)**

Runs five document repairs over each packet in order: anchor-wrap, link-repoint, continuity-placeholders, level-from-spec and header-add. The flags are --folder, --roots and --apply.

Lane modes restore the scaffold values that a packet's documents lost. Each mode repairs one defect whose correct value can be derived from evidence in the packet, the shipped template or the spec. A defect without that evidence is refused and left alone. Lane modes are the document edits that upgrade-legacy runs after the healer and before the derivation tools.

The modes never author content. Each one either recovers a value the document already implied or reports why it could not.

### How It Works

#### The Five Modes

Every mode runs over the four lane documents, `spec.md`, `plan.md`, `tasks.md` and `implementation-summary.md`, in that order. Each mode reads the text the mode before it returned, so the order is part of the contract.

- **anchor-wrap** wraps a heading that the active template anchors when the heading has lost its anchor pair. A heading the template does not map is authored prose and stays untouched.
- **link-repoint** repoints a broken inline markdown link to the one indexed file whose trailing path segments match it. Zero matches and several matches are both refused. The mode never removes a link.
- **continuity-placeholders** sets `recent_action` and `next_safe_action` when both still hold a template placeholder or an empty value. The values are fixed strings: `No continuity update was recorded` for `recent_action` and `None recorded` for `next_safe_action`. A document under a `z_archive` or `z_future` folder receives `None, the packet is archived` as its next action instead. A pair where only one field is a placeholder is refused as an edit in progress.
- **level-from-spec** adds a `level:` frontmatter key to a document that declares no level, taken from the `SPECKIT_LEVEL` marker in `spec.md`. A malformed marker, or two markers that disagree, is refused. A document that already declares a level is never overwritten.
- **header-add** names the template with a `SPECKIT_TEMPLATE_SOURCE` header when the document's anchors match the level's render exactly. A document with an extra anchor or a missing one is refused, and the refusal names the anchors that differ.

#### Flags and Output

The lane CLI uses `--folder <packet>`, `--roots <dir>` and `--apply`. It also accepts `--lane-modes` and `--anchor-repair` to select a mode. Unknown arguments exit with code 2. The removed `--mode` and `--json` flags get a message explaining what to do instead. Without `--apply` it prints `would apply` and `refused` lines and writes nothing. With `--apply` it prints `applied` lines for each change. When `--anchor-repair` and `--lane-modes` are both given, the anchor repair runs and the lane modes do not.

#### Symbolic Links

The healer refuses a symlinked packet document on all three of its paths and writes nothing through the link. The default heal prints `refused <file>: symbolic link, not followed`, `--anchor-repair` prints `left unchanged <file>: symbolic link, not followed`, and `--lane-modes` prints `refused containment <file>: symbolic link, not followed` for each linked lane document. The refusal is whole-file on purpose, because a write through a link changes a file outside the packet. A `--folder` is checked the same way before any mode runs: a folder that is a link, or that sits beneath a link at or below the point where its path enters a specs root, is refused. That entry point is the first part of the path whose real location lies under a root, judged by filesystem identity, so an alias, a case variant or a relative spelling reaches the same root. Links above the entry point, such as the system links under `/var` and `/tmp`, are not judged. With `--roots`, that root alone counts, and a folder outside it is refused. Without `--roots`, the roots are `specs` and the legacy `specs` root under `.opencode`, both under the working directory when they exist, plus, for each git repository that the working directory, the folder's own location or any real location along the folder's path sits in, that repository's top and its `specs` directory. A folder that no root reaches is refused with `refused <folder>: no specs root or repository reaches it, pass --roots <dir> to name one`. A folder with a link on its path prints `refused <folder>: symbolic link, not followed (<reason>)`. A folder outside the root with no link on its path prints the reason alone, such as `refused <folder>: it resolves outside the specs root`. Each refusal happens before any mode runs, writes nothing and exits 2. A `--folder` or `--roots` with no value exits 2 with a usage error and writes nothing.

#### Derivation After Lane Modes

Lane modes change document text, and the generated metadata was derived from the text before the change. A packet repaired by lane modes can therefore fail the generated metadata checks until repair-derived re-derives its fields. upgrade-legacy runs repair-derived after the lane modes for this reason.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/heal-spec-docs.cjs` | Script | Runs the five lane modes in order, applies or previews their edits and reports each refusal |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/heal-lane-modes.vitest.ts` | Vitest | Covers each lane mode's positive case, its refusals and its idempotence |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/heal-provenance.vitest.ts` | Vitest | Covers the header-add stamp and the cases where a plan must be left alone |

### Related

- [Heal spec docs anchor repair](#heal-spec-docs-anchor-repair) - The anchor repair that runs in the same healer
- [Upgrade-legacy Downgrades and grouped detail](#upgrade-legacy-downgrades-and-grouped-detail) - The report that lists the lane-mode refusals each run records

## Repository era report

**Repository era report (repo-era.mjs)**

Classifies a repository as a v3 or v4 spec layout and counts its packets, documents, frontmatter, template markers, generated metadata and level declarations, without changing any file.

The era report answers one question before a migration: which spec layout does this checkout use, and how far along is its content. It reads the tree and writes nothing. Its output is a JSON report on stdout. Upgrade-legacy prints a short form of the same report at the end of every dry run.

Two things matter when reading it. The layout kind decides which migration applies, and the counts show how many packets already carry the current frontmatter, template markers and generated metadata.

### How It Works

#### Layout Detection

The layout comes from two roots, the `specs` folder under the repository and the legacy spec root under the `.opencode` folder. When both exist and resolve to the same folder, the tree is a v4 layout and the legacy root is not counted. A legacy root that does not resolve to the same folder as `specs` is counted. With no `specs` folder the kind reads v3 when the legacy root exists and unknown when neither root exists, and with both real folders it reads both. When a `specs` root exists and description.json files record a legacy `.opencode` spec path in their `specFolder` field, the report sets the v3 flag as well and names `description-residue` as the source, so the kind reads both.

#### Counting

Packets count only when they sit under a track folder, so the path has the form `specs/<track>/<packet>`. A packet placed directly under `specs` has no track folder and is not counted. Scratch folders, changelog trees and the research, review and context containment copies are excluded and counted in `excludedCount`.

For each counted packet the report tallies frontmatter as present or missing, template markers as new, legacy or none, generated metadata as present, stub or missing, and level declarations as match, mismatch or unknown. The totals object sums those tallies.

#### Caveat for Symlinked Checkouts

A v3 checkout whose `specs` path is a symlink into the legacy `.opencode` spec root is an alias, so the report reads it as v4. The kind field alone therefore cannot prove a checkout is still v3. Check the `specs` path with a listing before trusting the kind.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/repo-era.mjs` | Script | Classifies the layout, walks the packets, tallies the signals and prints the JSON report |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lib/corpus.mjs` | Shared | Supplies the shared corpus walk and the git-ignored path list the classifier starts from |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/repo-era.vitest.ts` | Vitest | Covers packet counting, the v3 and v4 root distinction, the alias case and the level mismatch tally |

### Related

- [Upgrade-legacy reversibility manifest and refusals](#upgrade-legacy-reversibility-manifest-and-refusals) - The refusals that depend on the layout this report reads
- [Upgrade-legacy Downgrades and grouped detail](#upgrade-legacy-downgrades-and-grouped-detail) - The dry run report that prints the short form of this block

## Research metadata backfill

Creates missing `description.json` and `graph-metadata.json` files under research iteration folders without rewriting complete folders.

The implementation added a research-tree backfill script that creates missing `description.json` and `graph-metadata.json` files under research iteration folders without rewriting complete folders.

This is a tooling surface rather than a runtime MCP tool. It exists to repair packet metadata coverage for research iteration trees so canonical save and retrieval flows can rely on the same packet metadata contract throughout the corpus.

### How It Works

Commit `88063287b` introduced `runtime/cli/continuity/backfill-research-metadata.ts`.

The script walks `research/*/iterations/` subtrees and only writes metadata files when they are missing. That makes it safe for corpus repair runs where some iteration folders predate the canonical metadata contract while later folders are already complete. The the canonical save fix uses this script as a follow-up step when a target packet includes research children, which means new canonical saves now keep research iteration metadata coverage from lagging behind the root packet.

The script is deliberately narrow: it is not a full regenerate-everything pass like the broader graph-metadata backfill tools. Its job is to create the missing packet metadata surfaces for research iteration folders while leaving already-complete folders untouched.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `runtime/cli/continuity/backfill-research-metadata.ts` | Script | Creates missing metadata files for research iteration folders |
| `runtime/cli/core/workflow.ts` | Orchestrator | Invokes the research backfill step from the canonical save workflow when research children are present |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/cli/tests/backfill-research-metadata.vitest.ts` | Automated test | Backfill behavior for missing-vs-complete research iteration folders |

### Related

- [Strict validation add-ons: continuity freshness and evidence markers](feature-catalog-tooling-and-scripts-validation.md#strict-validation-add-ons-continuity-freshness-and-evidence-markers)

## Upgrade-legacy reversibility manifest and refusals

**Upgrade-legacy reversibility manifest and refusals (upgrade-legacy.mjs)**

Records a reversibility manifest before a dirty tree is repaired, and refuses an apply that has no git repository, an unfinished manifest or a manifest that no longer matches the repository.

Upgrade-legacy repairs a spec tree in place, so a run that stops halfway must leave a record of what it touched. Before it repairs a dirty tree, the command writes a reversibility manifest into the git directory of the repository. The manifest lists the packets in scope, a hash of each packet tree and a reference to the saved bytes of every uncommitted file inside those packets. The bytes themselves sit in sidecar files beside the manifest under `upgrade-legacy.before-images/`, so the manifest stays small on a large tree. An apply that cannot write that record stops before it changes anything.

The manifest is what lets a later run tell an interrupted repair from a finished one, and it is what a person restores from when a repair goes wrong. It lives outside the working tree, so it never shows up in `git status`. Its sidecars live beside it, so the saved bytes stay out of the working tree too.

### How It Works

#### Manifest Lifecycle

The command writes the manifest only when the apply path finds packets that fail and the working tree has uncommitted changes. The manifest records the HEAD commit, a schema version of 1, the scope and a before-image entry for each uncommitted file inside a failing packet. Its status is `in-progress` while the repairs run. Once the run has recorded its baselines, the status becomes `complete` and each scope hash is recomputed from the repaired packets.

#### Before-image Files

A file before-image is recorded as `{ "path", "beforeImage": { "kind": "file-bytes", "sidecar": "upgrade-legacy.before-images/<sha256>.bin", "sha256", "mode" } }`. The run copies each dirty file into its own sidecar in 1 MiB chunks, hashes the same bytes in the same pass and names the sidecar after the digest. The sidecar directory is created under the git directory with mode `0o700` before the first file is saved. Entries for a missing path (`kind: "absent"`) and for a symbolic link (`kind: "symlink-target"`) are unchanged.

A manifest written before sidecars existed holds the file bytes inline as base64 `content` with an `encoding` key. The tool still reads that old form, and the README recovery script restores it. The recovery script resolves a sidecar path relative to the manifest directory, refuses `..` and any name that escapes that directory, refuses a sidecar folder reached through a symbolic link, and reads and checks every sidecar against its recorded `sha256` before its first write, so a bad sidecar leaves nothing half restored. An apply on the same HEAD replaces a completed manifest with a fresh recovery point. After a manifest is written, sidecars it does not reference are removed, while referenced sidecars stay as the undo record.

#### Refusals

Apply needs the repository to be a git repository. Without one it writes `upgrade-legacy: --apply requires REPO to be a git repository` to stderr, exits 2 and writes nothing. A manifest makes apply exit 2 in three cases: its status is `in-progress`, its recorded HEAD commit is no longer the repository's HEAD, or the hash it recorded for a packet no longer matches that packet on disk. Each message names the manifest and both HEAD commits, and a packet mismatch also names the packet and its two hashes. The in-progress message asks for the manifest's before images to be restored before a retry. Apply stops before it changes any packet in these cases. The dry run reports the same condition and carries on, so an operator can still see what would change.

A tree whose packets still live under the legacy `.opencode` spec root is refused by both the dry run and apply, with exit 2. The refusal prints the three commands that move the tree to `specs/`, and it writes nothing.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/upgrade-legacy.mjs` | Script | Writes and completes the reversibility manifest and its before-image sidecars, reads the manifest back for interruption and refuses the git, interrupted and v3 layout cases |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/upgrade-legacy-core-a.vitest.ts` | Vitest | Covers the dry run and apply paths, including the unwritable manifest case |
| `.skilled/skills/system-spec-kit/runtime/tests/upgrade-baseline.vitest.ts` | Vitest | Covers how the baseline the run records is read back on a later dry run |

### Related

- [Upgrade-legacy Downgrades and grouped detail](#upgrade-legacy-downgrades-and-grouped-detail) - The Downgrades and grouped detail report that the same run prints
- [Repository era report](#repository-era-report) - The layout reading the dry run and apply both judge against

## Upgrade-legacy Downgrades and grouped detail

**Upgrade-legacy Downgrades and grouped detail (upgrade-legacy.mjs)**

Prints the findings a repaired packet keeps as warnings, the failing rules grouped by packet and the lane-mode refusals each run records in the packet baseline.

A legacy packet that fails validation can often be repaired without losing its meaning, but some findings can only be recorded. Upgrade-legacy writes those findings into `upgrade-baseline.json` beside the packet, and the validator reads a recorded finding as a warning rather than an error. The report makes that trade visible before anyone approves an apply.

The report is printed in two places. The dry run predicts it, and the apply run prints what it actually recorded.

### How It Works

#### Dry Run Report

A dry run validates every packet in scope and prints one `failing` line per packet with its failing rules. It then prints the grouped detail, one heading per packet and rule with the number of details behind it, followed by the Downgrades section. The Downgrades section lists one line for each finding a repaired packet would keep as a warning, in the form packet, rule, `error -> warning` and the detail.

The prediction comes from a preview. The repairs run on a copy of the failing packets, the copy is removed afterward and the live tree is not written. A packet that passes shows the entries already stored in its baseline. When a complete reversibility manifest exists, the dry run shows only the stored entries and skips the preview.

#### Apply Report

After the repairs, the apply run prints one `recorded` line per packet with its remaining findings, in the form `recorded <packet> (<n> findings)`. A packet that also has lane-mode refusals gets `, <m> refusals` after the findings count on the same line. It then prints the Downgrades section from what was recorded, the count of recorded findings by rule and the grouped detail for every packet that still fails.

Lane-mode refusals are the defects that a repair mode named and could not derive, for example a packet whose spec.md declares no level, so no template can be proven for its headers. They are kept in the baseline next to the findings, so a later dry run shows them again.

#### Layout Line

The dry run prints the repository era block near its end, and the line that names the steps `--apply` would run follows it. The apply run prints no era block and ends with the grouped detail. Read the dry run's block before approving an apply, because a checkout whose `specs` path is an alias of the legacy `.opencode` spec root reads as v4 there.

#### Linked Packets and Baselines

A packet whose top-level link resolves outside the packet is refused before its repairs. The dry run prints `would refuse <packet>: <name> is a symbolic link, not followed, and does not resolve inside the packet`, apply prints `refused <packet>` with the same reason, and the packet is left out of the repairs. A linked `upgrade-baseline.json` is left out of the Downgrades section, which prints `refused <packet>: upgrade-baseline.json is a symbolic link, not followed, so its findings are not read`. The validator warns `UPGRADE_BASELINE_LINK` and keeps that packet's findings as errors.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/upgrade-legacy.mjs` | Script | Prints the dry run report, predicts the Downgrades in a preview, records findings and refusals and prints the grouped detail |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/heal-spec-docs.cjs` | Script | Produces the lane-mode refusals that the run records for each packet |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/repo-era.mjs` | Script | Supplies the layout block the dry run prints near its end |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/upgrade-legacy-core-a.vitest.ts` | Vitest | Checks that the dry run Downgrades match the baseline the apply run records |
| `.skilled/skills/system-spec-kit/runtime/tests/upgrade-baseline.vitest.ts` | Vitest | Checks which recorded entries are downgraded and which stay errors |

### Related

- [Upgrade-legacy reversibility manifest and refusals](#upgrade-legacy-reversibility-manifest-and-refusals) - The manifest and the refusals that stop an apply
- [Heal spec docs lane modes](#heal-spec-docs-lane-modes) - The lane modes whose refusals the report lists
