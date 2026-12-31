---
title: "Spec Kit: RETRIEVAL"
description: "Feature catalog for the RETRIEVAL category of the system-spec-kit skill."
version: 2.0.7.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "session recovery"
  - "speckit:resume"
  - "interrupted session reconstruction"
  - "resume workflow"
  - "session continuity recovery"
  - "Trigger lookup total candidates"
  - "total trigger-index candidate count"
  - "trigger lookup truncation"
  - "lookup-trigger-index.mjs"
  - "Stale index fallback"
  - "unindexed spec packet search"
  - "lookup-trigger-index.mjs stale fallback"
  - "find a packet before the trigger index is rebuilt"
  - "Ripgrep one row per file"
  - "ripgrep per-file match flood control"
  - "rg-wrapper structured file limit"
  - "structured ripgrep result shaping"
  - "Ripgrep archive search"
  - "rg-wrapper --include-archive"
  - "search archived spec packets"
  - "archived label in ripgrep results"
---

# Spec Kit: RETRIEVAL

## Session recovery via /speckit:resume

Reconstructs interrupted session state through the spec-folder resume workflow and routes the operator to one next step.

When a session is interrupted by a crash, context compaction, timeout, or an ordinary handoff between sessions, `/speckit:resume` reconstructs the most likely previous state and routes the user to the best next step. Session recovery is owned by the spec-folder resume workflow, where the canonical continuity ladder is `handover.md -> _memory.continuity -> spec docs` and the wrapper exposes helper access only when the packet is still thin.

### How It Works

**SHIPPED.** `/speckit:resume` owns both standard continuation and interrupted-session recovery. Since the memory server was removed, the ladder itself is entirely file-backed: it reads documents that exist on disk and never infers session state from an index.

- **`handover.md`** -- Read at any age when the packet has one. When `_memory.continuity` also exists, continuity wins over an unbound handover, and between a bound handover and continuity the more recently updated one wins.
- **`_memory.continuity`** (in `implementation-summary.md`) -- Supporting continuity state when `handover.md` is absent or needs enrichment from the canonical packet.
- **Packet-first spec docs and bounded anchors** -- `spec.md`, `plan.md`, `tasks.md` and the `<!-- ANCHOR:... -->` blocks inside them, read directly rather than retrieved.
- **The ripgrep recipes** in `references/retrieval/retrieval-conventions.md` §2 -- Free-text evidence when the packet is thin and the operator needs to locate a phrase across `specs/` and `.skilled/`. Ripgrep produces matches; the caller ranks them per §5.
- **The trigger index** -- `node .skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs "<prompt>"` matches a prompt against author-declared `trigger_phrases`. The operator runs it to find a packet when the command asks for a spec folder path. The resume workflow never calls it.

There is no session inference, no semantic paraphrase and no candidate ranking behind the ladder. When the ladder produces nothing, the command asks rather than guessing. `references/retrieval/retrieval-conventions.md` §1 records that boundary as a deliberate loss.

One store-backed path sits outside the ladder. When a handoff note is claimed, the claim may add one bounded `## History Lookup` section with a read-only lookup command for the sending session's earlier turns. It never feeds the ladder, and its locator is fresh for 24 hours from the claim. A compaction no longer offers it. [Handoff history lookup](feature-catalog-context-preservation-compaction-and-purpose.md#handoff-history-lookup) owns that contract.

#### Resume Modes

Both modes run one workflow, `speckit-resume.yaml`, and detect the packet in the same order: the spec folder given as the CLI argument, then the handoff note of the calling session, then the packet whose `session_ref` names the calling session. A packet is opened only when the operator named it or the calling session's own records name it, never by modification time.

- **Auto** (`:auto`) -- Loads the default recovery packet without prompting. When no source names a packet, it prints the No Session result, asks for a spec folder path and opens nothing.
- **Confirm** (`:confirm` or default interactive mode) -- Asks at three checkpoints: session detection, context depth and continuation. When no source names a packet, it lists at most three packets by modification time, labels each as not matched to this session and waits for the operator's choice.

#### Recovery Chain (Priority Order)

| Priority | Source | Use |
|----------|--------|-----|
| 1 | `handover.md`, at any age | Continuation context when the packet has a handover, weighed against `_memory.continuity` as described above |
| 2 | `_memory.continuity` in `implementation-summary.md` | Supporting continuity state when the handover packet needs enrichment |
| 3 | Packet-first spec docs and bounded anchors | Direct read when the packet is still thin |
| 4 | Ripgrep recipes (`retrieval-conventions.md` §2) | Free-text evidence, ranked caller-side |
| 5 | User confirmation | Final fallback |

#### Post-Recovery Routing

- Quick "what was I doing?" answer: stop after the recovery summary
- Structured spec work: continue directly inside `/speckit:resume`
- Broader historical analysis: run the ripgrep recipes over the packet tree and read the packet's `implementation-summary.md` directly, plus its `changelog/` when an older packet still has one

### Implementation

### Command Definition

| File | Role |
|------|------|
| `.skilled/commands/speckit/resume.md` | `/speckit:resume` command: standard continuation plus interrupted-session recovery |
| `.skilled/commands/speckit/assets/speckit-resume.yaml` | Resume and recovery workflow for both execution modes |

### Related Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/references/retrieval/retrieval-conventions.md` | Reference | The ripgrep invocation contract and the caller-side ranking tuple |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs` | Script | Trigger-index lookup, the keyed prompt-to-packet lane |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs` | Script | Generates the index the lookup reads |
| `.skilled/skills/system-spec-kit/runtime/cli/continuity/generate-context.ts` | Script | Continuity writer: produces the `_memory.continuity` block the ladder reads |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/cli/retrieval/measure-cold-lookup.mjs` | Automated test | Cold-lookup cost of the trigger-index lane |

### Related

- [Handoff history lookup](feature-catalog-context-preservation-compaction-and-purpose.md#handoff-history-lookup) - the optional store-backed lookup a claim may offer for the sending session's earlier turns.

## Trigger lookup total candidates

**Trigger lookup total candidates (lookup-trigger-index.mjs)**

Reports the ranked trigger-index candidate total before applying --limit and indicates when results are truncated.

Reports the ranked trigger-index candidate total before applying `--limit` and indicates when results are truncated.

The lookup counts documents after the optional `--scoring-only` filter and before applying the result limit. JSON always includes `totalCandidates` and `truncated`; the human summary adds the total only when the limit truncates results. Hit, clean no-hit and error exit codes remain unchanged.

### How It Works

`lookup-trigger-index.mjs` ranks matching documents, applies `--scoring-only` when requested, records that candidate count, and then applies `--limit`. The `truncated` field is true only when a non-zero limit is smaller than the candidate count.

With a truncated result, the human summary reports both counts, such as `candidates : 2 of 14 (truncated) from 9 phrase(s)`. An untruncated result keeps the existing form, such as `candidates : 6 from 9 phrase(s)`.

Section 9 of `retrieval-conventions.md` records that the trigger index skips `specs/**/research/**` run output except `research/research.md`, while ripgrep still searches those files as raw evidence.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs` | Script | Counts ranked documents before the result limit and reports truncation in JSON and human-readable output |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/trigger-index.vitest.ts` | Automated test | Covers trigger-index lookup ranking, scoring-only filtering and hit/no-hit CLI behavior |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/retrieval-coverage-parity.vitest.ts` | Automated test | Enforces the documented trigger-index and ripgrep corpus differences |
| `.skilled/skills/system-spec-kit/references/retrieval/retrieval-conventions.md` | Reference | Section 9 documents deliberate coverage differences, including research run output |

### Related

- [Session recovery via /speckit:resume](#session-recovery-via-speckitresume) - Trigger-index lookup is a prompt-to-packet fallback in session recovery.

## Stale index fallback

**Stale index fallback (lookup-trigger-index.mjs)**

Searches newly written spec packet docs when the trigger index returns no scored candidate.

That keeps a packet findable after it is written and before the committed trigger index is rebuilt.

### How It Works

When the index has no scored candidate, `lookup-trigger-index.mjs` checks whether the caller is inside a Git work tree and then scans eligible docs under `specs/`. It skips the scan when the index already has a scored hit, `--no-stale-fallback` is set, the caller passes `--index` or the index read lives outside the tree it would walk. A linked project that reads its host's index has the host's tree walked.

The scanner follows the index generator's directory-pruning rules. It considers recognized packet filenames that the index does not list and scores only their declared frontmatter `trigger_phrases`. The read is capped at 500 docs, and packet body text does not affect matching.

JSON adds `staleFallback` with availability, files read, match count, matching paths and truncation. Human output reports the docs read and matches. A fallback hit exits 0. A lookup with no scored match exits 1, and a caller outside a Git work tree sees an unavailable fallback. The fallback does not detect a changed trigger phrase in a document already listed by the index; `generate-trigger-index.mjs --check` reports that drift.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs` | Script | Runs the fallback after an index miss, merges its matches and reports fallback status |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lib/unindexed-docs.mjs` | Shared | Finds unindexed packet docs and scores their declared trigger phrases |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lib/corpus.mjs` | Shared | Supplies the directory-pruning rules shared with index generation |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs` | Script | Checks for trigger-index drift in docs already listed by the index |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/stale-fallback.vitest.ts` | Automated test | Covers fallback matching, disabled mode, result limits and human output |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/retrieval-coverage-parity.vitest.ts` | Automated test | Checks that retrieval coverage follows the shared corpus rules |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/retrieval/stale-index-fallback.md` | Manual playbook | Checks that a user can find an unindexed packet through the fallback |

### Related

- [Trigger lookup total candidates](#trigger-lookup-total-candidates) - Documents candidate counts from the committed trigger-index lookup.
- [Session recovery via /speckit:resume](#session-recovery-via-speckitresume) - Describes trigger lookup as one packet-discovery option.

## Ripgrep one row per file

**Ripgrep one row per file (rg-wrapper.mjs)**

Keeps the highest-ranked ripgrep match per file and reports matches hidden by the file limit.

The structured recipe shapes results after ranking, so each file keeps its best-ranked row while repeated matches remain visible as a count.

### How It Works

#### Per-file rows

The structured recipe groups ranked rows by exact path and keeps the first row for each file. Each result carries results[].moreInFile, the number of additional matches in that file; it is always an integer, and a single-match file has a value of 0.

#### Limits and reporting

The default --limit is 20 files, and --limit 0 returns every file. The limit accepts a non-negative whole decimal up to the largest safe integer; negative, fractional, trailing-junk and oversized values are rejected.

Wrapper JSON uses schema version 3. matchCount and fileCount describe all matches and files before shaping. hidden: { files, matches } reports omitted files and their matches. limit is the effective cap, and truncated is true only when hidden.files is greater than zero. The path-only and count recipes sort their lists, paths by name and counts by busiest file first, then apply the same limit and fill fileCount, limit, truncated and hidden. The count recipe also fills matchCount and the hidden match total. The path-only recipe stops at one match per file, so its hidden.matches is null.

The human ranked line follows `ranked  : {matchCount} match(es) in {fileCount} file(s); showing {shown} file(s) at limit {limit}`; zero is shown as `limit 0 (uncapped)`. A row with additional matches ends with exactly `(+N more in this file)`, omitted when N is zero. Hidden files add exactly `+N more files with M matches`, omitted when N is zero.

#### Edge cases

A clean miss returns results as an empty array and zero match, file and hidden totals. An execution error leaves results null and the new totals null or false.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/rg-wrapper.mjs` | Script | Applies structured result shaping, reports schema fields and formats the human summary |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lib/rg-lane.mjs` | Shared | Ranks matches and keeps the first ranked row for each path while counting repeated matches |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/rg-wrapper-recipes.vitest.ts` | Vitest | Covers per-file shaping, file limits, hidden counts, human summaries and invalid limits |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/retrieval/rg-flood-control.md` | Manual playbook | Checks per-file result shaping, match counts and the assistant's file list |

### Related

- [Stale index fallback](#stale-index-fallback) - Covers the adjacent ripgrep retrieval experience.
- [Trigger lookup total candidates](#trigger-lookup-total-candidates) - Documents result totals and truncation in trigger lookup.
- [Ripgrep archive search](#ripgrep-archive-search) - Covers the `--include-archive` mode of the same wrapper.

## Ripgrep archive search

**Ripgrep archive search (rg-wrapper.mjs --include-archive)**

Searches archived packets on request, labels each archived hit and lists the archived packet metadata files that carry the phrase.

Every recipe leaves `z_archive/` folders out by default, so an archived packet is invisible to a normal search. The `--include-archive` flag is the opt-in for a caller who needs to know whether finished work already covered a phrase.

### How It Works

#### Archived hits

`--include-archive` works with the structured, path-only and count recipes. It drops only the archive exclusion from the recipe, so the other guards and the file limit apply as before. A path counts as archived when one of its segments is exactly `z_archive`.

In human output each archived path ends with `[archived]`. In JSON the report carries `includeArchive: true`, and each row in `results` and in `counts` carries `archived: true` or `archived: false`. The `paths` list of the path-only recipe stays a list of plain strings, and the record adds `archivedPaths`, the subset of `paths` that lie under a `z_archive` folder, empty when every listed path is live. Without the flag none of these fields appear, and the report shape is unchanged.

#### Metadata lane

The flag also runs a second search for the same phrase over the `description.json` and `graph-metadata.json` files of archived packets. It is a separate ripgrep run, because one run cannot combine two output modes, and a caller cannot name it as a recipe.

Human output lists its matches under a `json    :` line that gives the number of archived metadata files, with one path per line and each marked `[archived]`. JSON carries them as `jsonLane`, with the command, exit code, outcome, sorted paths and stderr of that run. The lane is not bounded by `--limit`, so every matching file is listed.

#### Edge cases

When the main recipe finds nothing in markdown and the metadata lane finds a match, the run reports a match and the main recipe's own fields stay shaped as a miss. When either run fails, the run reports an error. If both fail, the main recipe's exit status and stderr are the ones reported.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/rg-wrapper.mjs` | Script | Parses the flag, builds the archive-inclusive recipes and the metadata lane, labels archived paths and formats both outputs |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lib/rg-lane.mjs` | Shared | Ranks matches and keeps the first ranked row for each path, before archived rows are labelled |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/rg-include-archive.vitest.ts` | Vitest | Covers the default exclusion, the archive-inclusive recipes, archive search behavior and flag parsing |

### Related

- [Ripgrep one row per file](#ripgrep-one-row-per-file) - Covers the per-file rows and file limit this mode keeps.
- [Stale index fallback](#stale-index-fallback) - Covers the adjacent ripgrep retrieval experience.
