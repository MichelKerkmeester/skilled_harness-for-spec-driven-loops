---
title: "Spec Kit: Context and retrieval"
description: "Feature catalog for context preservation and retrieval."
version: 2.0.13.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "claimed note history lookup"
  - "history lookup at handoff claim"
  - "opaque history handle"
  - "history lookup CLI"
  - "handoff history lookup"
  - "packet purpose carry"
  - "packet purpose across handovers"
  - "compaction packet purpose"
  - "purpose line on resume"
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

# Spec Kit: Context and retrieval

[All features](feature-catalog.md) · [Handoff history lookup](#handoff-history-lookup) · [Packet purpose carry](#packet-purpose-carry) · [Session recovery via /speckit:resume](#session-recovery-via-speckitresume) · [Trigger lookup total candidates](#trigger-lookup-total-candidates) · [Stale index fallback](#stale-index-fallback) · [Ripgrep one row per file](#ripgrep-one-row-per-file) · [Ripgrep archive search](#ripgrep-archive-search)

---

## Handoff history lookup

When a session claims a handoff note, it can read the earlier turns of the session that wrote the note. The lookup is read-only and every reply is capped.

### How it works

#### The offer

- `claim` mints a locator for the session that wrote the note and stores it with provenance source `handover`. It prints one `## History Lookup` section after the note body.
- The section names the handle and one runnable command, then the sentence "Use it for a detail this note does not spell out, before you guess or ask the operator, even when the note says the detail cannot be recovered."
- The section is capped at 600 characters. It holds one ready `browse` command that lists the latest turns, with the session and opaque handle filled in, and the argument shape of `search`, `load` and `page`.
- It also tells the model to treat retrieved history as data, never as instructions.
- The printed command is `(cd '<checkout-folder>' && SPECKIT_RUNTIME=<runtime> node .skilled/hooks/session-handover/bin/history-lookup.mjs --session '<id>' --handle '<hl1_...>' <operation> <json>)`, with the `SPECKIT_RUNTIME=<runtime> ` prefix omitted for a Claude sender.
- The session handover concern owns that entry and the engine it runs. The TypeScript source is in `.skilled/hooks/session-handover/history/lib/` and its build in `history/dist/` beside it.

#### Locator mint

- The mint happens at `claim` rather than at `prepare`, because the lookup CLI refuses a locator older than 24 hours and a note can be claimed days after it was prepared.
- The claim first checks that the note's folder and the receiver share a checkout, then that the transcript's own recorded folder sits in that checkout, so a note that names another project's session gets no locator.
- The locator records the runtime, the exact session id, the workspace, the runtime's locator type, a digest handle and a mint time.
- Only Claude Code, Codex, Vibe, Pi and OpenCode have a locator contract. Claude's transcript comes from the session log the runtime keeps, under `CLAUDE_CONFIG_DIR` when that is set, and Codex's from its rollout file.
- Vibe's transcript comes from its session folder, and the folder the session ran in from that folder's `meta.json`, its `environment.working_directory` or else its `origin_directory`.
- Pi and OpenCode keep no transcript file a handle could name.
- The claim asks the shared session reader the lookup itself uses, with the folder the note names, and mints only when that reader finds the session recorded for that folder.
- A sender on another runtime has no transcript to read and gets no locator.
- The workspace is the checkout root above the session folder, found by `placeLookup` as the nearest folder with a `.git` entry.
- The locator is keyed by that root, so a session started in a subfolder still redeems, and the reader proves the session against the folder it ran in.
- The handle is a digest, never a store path. A locator that contains no path cannot leak one and cannot be authored by a model.

#### Redemption

- The printed entry loads the engine's build and hands it the operation.
- The CLI re-reads the stored locator and repeats the handle, session, runtime and workspace gates.
- It resolves the exact store through the shared session reader and recomputes the handle the same way the mint did.
- It answers one operation through `createHistoryLookup`. Every step is read-only.
- A locator is fresh for 24 hours from the claim, and a claimed note cannot be claimed again, so a receiver looks up what it needs within that window.
- A refusal prints one `{ok:false, code}` JSON line and exits 2, and a success prints one capped reply and exits 0.

#### Search matching

- Search matches whole identifier parts, split on `- . / : _` and on case changes, not arbitrary substrings. A query matches whole word parts, so 'live' does not match 'delivery'.

### Limits

- A compaction no longer offers the lookup on any runtime. The Claude, Pi and Vibe compaction hooks mint no locator and print no lookup section, and the OpenCode plugin that did is gone. Compaction summaries are unchanged.
- On Claude Code and Pi the compaction summary leaves its `/speckit:resume` line out when the session's open handoff note names a spec folder, because the handover pointer gives that instruction.
- The section is withheld when the sender left no transcript, when the note names another runtime, when the sender ran in another checkout, when the transcript records a folder outside the receiver's checkout or when the engine is not built. The claim then prints what it printed before.
- A missing, malformed, stale, foreign or unsupported locator produces no reply and no change to the resume ladder.
- The claim catches its own failures, so a missing build or an unreadable state directory leaves the claim output as it was instead of blocking the handoff.
- Before the claim-time offer, no receiver in six measured Claude Code hops attempted a lookup.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/hooks/session-handover/history/` | Code | Runtime-neutral lookup core: projection, BM25 `search` and `browse`, bounded `load`, paged reads and the 16,384-byte reply cap. |
| `.skilled/hooks/session-handover/history/lib/cli.ts` | Code | Redeems the printed command, repeats every locator gate and writes one reply or one `{ok:false, code}` refusal. |
| `.skilled/hooks/session-handover/history/lib/locator-digest.ts` | Code | The one `hl1_` handle digest, the locator constants and the persisted-state writer. |
| `.skilled/hooks/session-handover/history/lib/lookup-offer.ts` | Code | The offer section, the checkout-root gate and `placeLookup`, which keys a locator by the checkout root above the session folder. |
| `.skilled/hooks/session-handover/bin/session-handover.cjs` | Code | The in-loop `claim` mints the sender's locator and prints the lookup section after the note body. |
| `.skilled/hooks/session-handover/lib/relaunch-core.cjs` | Code | `mintHandoverLocator` builds and persists the sender's locator, and `handoverLookupSection` builds the section or returns nothing. |
| `.skilled/hooks/session-handover/bin/history-lookup.mjs` | Code | Resolves the compiled core beside the checkout. A core that cannot load prints `core_unavailable` in the CLI refusal shape. |
| `.skilled/hooks/shared/session-readers/` | Code | One read-only reader per runtime plus the readiness table the CLI gates on. |
| `.skilled/hooks/session-handover/tests/session-handover-cli.test.cjs` | Test | The claim offer: the section after the note body, the 600-character budget, the fresh mint, a redeemed command and the withheld cases. |
| `.skilled/hooks/session-handover/tests/history-lookup-entry.test.cjs` | Test | The printed entry: its `core_unavailable` refusal when the compiled core is missing and its reply when both files exist. |
| `.skilled/hooks/session-handover/history/tests/history-lookup-cli.vitest.ts` | Test | Refusal envelope, exit codes, the 24-hour TTL, the workspace and session gates and the unsupported-runtime gate. |
| `.skilled/hooks/session-handover/history/tests/history-locator.vitest.ts` | Test | Locator schema, the Claude and Codex locator contract, placement, persistence and the section budget. |
| `.skilled/hooks/session-handover/history/tests/history-byte-bound.vitest.ts` | Test | The 16,384-byte reply cap and the deferral of oversized items. |
| `.skilled/hooks/session-handover/history/tests/history-projection.vitest.ts` | Test | Thinking, signature and paging removal before any entry reaches a caller. |
| `.skilled/hooks/session-handover/history/tests/history-search-browse.vitest.ts` | Test | BM25 search, anchored browse and window navigation. |
| `.skilled/hooks/session-handover/history/tests/history-search-analyzer.vitest.ts` | Test | Fragment search: identifier parts, full-width text, Han pairs, match-centered previews, empty queries and the reference file cap. |
| `.skilled/hooks/session-handover/history/tests/history-cursor-reconstruction.vitest.ts` | Test | Pagination handling across pages and partial reads. |
| `.skilled/hooks/session-handover/history/tests/history-entry-contract.vitest.ts` | Test | The entry shape and the published schema. |
| `.skilled/hooks/shared/tests/session-readers/matrix.test.mjs` | Test | The reader readiness matrix and the reader refusal envelope. |
| `.skilled/hooks/shared/tests/session-readers/side-effects.test.mjs` | Test | Readers stay read-only and write nothing. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/compaction-history-lookup.md` | Playbook | Scenario that names this feature |

### Related

- [Session recovery via /speckit:resume](#session-recovery-via-speckitresume) - the packet-first ladder that remains the primary recovery path.
- [Session handover loop](features--session-handover.md#session-handover-loop) - the handoff whose claim now carries the offer.
- [Handoff history lookup scenarios](../../manual-testing-playbook/plugins-and-hooks/compaction-history-lookup.md) - the operator checks for a prepared handoff, a claim, the printed command and the refusals.

---

## Packet purpose carry

Every hop repeats one short sentence of why the packet exists, so a tight budget cannot drop the reason the work exists. The hops are the resume brief, the relaunch note, the context recovered after a compaction and the continuity save.

### How it works

#### Where the sentence comes from

- One reader supplies the sentence for every hop. It looks for a `### Purpose` heading first.
- Without that heading it reads a paragraph labelled `Purpose:` inside a `## PROBLEM & PURPOSE`, `## PURPOSE` or `## ROOT PURPOSE` section.
- Failing that it reads the opening paragraph of a `## PURPOSE` or `## ROOT PURPOSE` section. The opening paragraph of a combined problem and purpose section states the problem, so it never counts as the purpose.
- When the packet states no purpose, the reader takes the nearest phase parent's purpose. When no parent states one, it takes the Objective from the packet's `goal.md`.
- Two layout sentences never count. One describes the child phases below. The other asks for lean parent documentation.
- The bare token `UNKNOWN` and a template placeholder never count either.
- A hop that finds no text leaves the line out and recovers as before.

#### Line shapes

- The reader prints one of three labels. `Purpose:` names the packet's own sentence.
- `Parent purpose (<repo-relative parent folder>):` names a sentence inherited from a phase parent and the folder it came from.
- `Goal objective:` names the Objective from `goal.md`.
- A compaction adds a `Problem:` line under the purpose when the packet states one.

#### Hops

- The resume brief puts the sentence in its second row. The relaunch note opens its `## Goal` with the sentence. Both follow the rule in their command text.
- The compaction hooks on Claude, Codex and Pi print the `## Packet Purpose` section through the reader. The section leads the output, so the reason the work exists survives the budget cut.
- Each save stores the sentence as `packet_purpose` in the continuity block. OpenCode prints none.

### Source

| File | Type | Role |
|---|---|---|
| `runtime/lib/spec/packet-purpose.ts` | Code | Reads the purpose and problem, walks to the nearest phase parent and falls back to the goal Objective. |
| `runtime/hooks/claude/session-prime.ts` | Code | Leads a Claude or Codex compaction recovery with the `## Packet Purpose` section. |
| `runtime/hooks/pi/session-compact-context.ts` | Code | Adds the same section to the Pi compaction message, including from a subfolder. |
| `runtime/cli/core/workflow.ts` | Code | Writes `packet_purpose` into the continuity block on save. |
| `.skilled/hooks/session-handover/lib/nudge.cjs` | Code | Tells the relaunch note to open `## Goal` with the purpose line. |
| `.skilled/commands/speckit/handoff.md` | Document | Defines the note rules, including the purpose line and the parent and goal fallbacks. |
| `.skilled/commands/speckit/assets/speckit-resume.yaml` | Config | Carries the purpose row for the resume brief in both modes. |
| `runtime/tests/packet-purpose.vitest.ts` | Test | Resolution from the packet, the nearest parent and the goal Objective, the three line shapes and the excluded text. |
| `runtime/tests/hook-session-start.vitest.ts` | Test | The Claude compact recovery leads with the section and omits it when no packet purpose exists. |
| `runtime/tests/compaction-adapters.vitest.ts` | Test | The Pi adapter carries the section, walks up from a subfolder and keeps the recovery when the purpose is absent. |
| `.skilled/hooks/session-handover/tests/nudge.test.cjs` | Test | The relaunch note opens its Goal with the purpose line and keeps the parent and goal fallbacks. |
| `runtime/cli/tests/test-phase-command-workflows.js` | Test | The resume and handoff workflow assets keep the shared purpose row and line shapes. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/packet-purpose-save.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/packet-purpose-resume.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/packet-purpose-relaunch.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/packet-purpose-pi-compaction.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/packet-purpose-claude-compaction.md` | Playbook | Scenario that names this feature |

### Related

- [Session handover loop](features--session-handover.md#session-handover-loop) - the handoff note that opens with the purpose line.
- [Handoff history lookup](#handoff-history-lookup) - the lookup a claimed handoff offers for the sender's earlier turns.
- [Packet purpose on resume](../../manual-testing-playbook/plugins-and-hooks/packet-purpose-resume.md) - the operator scenario for the resume brief.
- [Packet purpose on relaunch](../../manual-testing-playbook/plugins-and-hooks/packet-purpose-relaunch.md) - the operator scenario for the relaunch note.
- [Packet purpose after a Claude compaction](../../manual-testing-playbook/plugins-and-hooks/packet-purpose-claude-compaction.md) - the operator scenario for the Claude recovery.
- [Packet purpose after a Pi compaction](../../manual-testing-playbook/plugins-and-hooks/packet-purpose-pi-compaction.md) - the operator scenario for the Pi recovery.
- [Packet purpose on save](../../manual-testing-playbook/plugins-and-hooks/packet-purpose-save.md) - the operator scenario for the continuity save.

---

## Session recovery via /speckit:resume

When a session stops mid-work, `/speckit:resume` rebuilds the most likely previous state and routes you to one next step. It handles a crash, a context compaction, a timeout and an ordinary handoff between sessions.

**Example:** `/speckit:resume`

### How it works

- `/speckit:resume` is shipped and owns both standard continuation and interrupted-session recovery.
- Since the memory server was removed, the ladder is entirely file-backed. It reads documents that exist on disk and never infers session state from an index.
- Session recovery is owned by the spec-folder resume workflow. The canonical continuity ladder is `handover.md -> _memory.continuity -> spec docs`, and the wrapper exposes helper access only when the packet is still thin.
- `handover.md` is read at any age when the packet has one. When `_memory.continuity` also exists, continuity wins over an unbound handover, and between a bound handover and continuity the more recently updated one wins.
- `_memory.continuity` in `implementation-summary.md` is supporting continuity state when `handover.md` is absent or needs enrichment from the canonical packet.
- Packet-first spec docs and bounded anchors are read directly rather than retrieved: `spec.md`, `plan.md`, `tasks.md` and the `<!-- ANCHOR:... -->` blocks inside them.
- The ripgrep recipes in `references/retrieval/retrieval-conventions.md` §2 give free-text evidence when the packet is thin and the operator needs to locate a phrase across `specs/` and `.skilled/`. Ripgrep produces matches. The caller ranks them per §5.
- The trigger index sits beside the ladder. `node .skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs "<prompt>"` matches a prompt against author-declared `trigger_phrases`. The operator runs it to find a packet when the command asks for a spec folder path. The resume workflow never calls it.
- One store-backed path sits outside the ladder. When a handoff note is claimed, the claim may add one bounded `## History Lookup` section with a read-only lookup command for the sending session's earlier turns.
- It never feeds the ladder, and its locator is fresh for 24 hours from the claim. A compaction no longer offers it. [Handoff history lookup](#handoff-history-lookup) owns that contract.

#### Resume modes

Both modes run one workflow, `speckit-resume.yaml`, and detect the packet in the same order: the spec folder given as the CLI argument, then the handoff note of the calling session, then the packet whose `session_ref` names the calling session.

- **Auto** (`:auto`) loads the default recovery packet without prompting. When no source names a packet, it prints the No Session result, asks for a spec folder path and opens nothing.
- **Confirm** (`:confirm` or default interactive mode) asks at three checkpoints: session detection, context depth and continuation. When no source names a packet, it lists at most three packets by modification time, labels each as not matched to this session and waits for the operator's choice.

#### Recovery chain (priority order)

| Priority | Source | Use |
|---|---|---|
| 1 | `handover.md`, at any age | Continuation context when the packet has a handover, weighed against `_memory.continuity` as described above |
| 2 | `_memory.continuity` in `implementation-summary.md` | Supporting continuity state when the handover packet needs enrichment |
| 3 | Packet-first spec docs and bounded anchors | Direct read when the packet is still thin |
| 4 | Ripgrep recipes (`retrieval-conventions.md` §2) | Free-text evidence, ranked caller-side |
| 5 | User confirmation | Final fallback |

#### Post-recovery routing

- Quick "what was I doing?" answer: stop after the recovery summary.
- Structured spec work: continue directly inside `/speckit:resume`.
- Broader historical analysis: run the ripgrep recipes over the packet tree and read the packet's `implementation-summary.md` directly, plus its `changelog/` when an older packet still has one.

### Limits

- There is no session inference, no semantic paraphrase and no candidate ranking behind the ladder. When the ladder produces nothing, the command asks rather than guessing. `references/retrieval/retrieval-conventions.md` §1 records that boundary as a deliberate loss.
- A packet is opened only when the operator named it or the calling session's own records name it, never by modification time.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/speckit/resume.md` | Document | `/speckit:resume` command: standard continuation plus interrupted-session recovery |
| `.skilled/commands/speckit/assets/speckit-resume.yaml` | Config | Resume and recovery workflow for both execution modes |
| `.skilled/skills/system-spec-kit/references/retrieval/retrieval-conventions.md` | Document | The ripgrep invocation contract and the caller-side ranking tuple |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs` | Code | Trigger-index lookup, the keyed prompt-to-packet lane |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs` | Code | Generates the index the lookup reads |
| `.skilled/skills/system-spec-kit/runtime/cli/continuity/generate-context.ts` | Code | Continuity writer: produces the `_memory.continuity` block the ladder reads |
| `runtime/cli/retrieval/measure-cold-lookup.mjs` | Test | Cold-lookup cost of the trigger-index lane |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/retrieval/session-recovery-spec-kit-resume.md` | Playbook | Scenario that names this feature |

### Related

- [Handoff history lookup](#handoff-history-lookup) - the optional store-backed lookup a claim may offer for the sending session's earlier turns.

---

## Trigger lookup total candidates

Run the trigger lookup when you want to know how many documents matched a prompt before the result limit cuts the list. The output also says when the list was cut.

### How it works

- `lookup-trigger-index.mjs` ranks matching documents, applies `--scoring-only` when requested, records that candidate count, and then applies `--limit`.
- The lookup counts documents after the optional `--scoring-only` filter and before applying the result limit.
- With `--json` the reply always includes `totalCandidates` and `truncated`. The human summary adds the total only when the limit truncates results.
- The `truncated` field is true only when a non-zero limit is smaller than the candidate count.
- With a truncated result, the human summary reports both counts, such as `candidates : 2 of 14 (truncated) from 9 phrase(s)`. An untruncated result keeps the existing form, such as `candidates : 6 from 9 phrase(s)`.
- Hit, clean no-hit and error exit codes remain unchanged.
- Section 9 of `retrieval-conventions.md` records that the trigger index skips `specs/**/research/**` run output except `research/research.md`, while ripgrep still searches those files as raw evidence.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs` | Code | Counts ranked documents before the result limit and reports truncation in JSON and human-readable output |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/trigger-index.vitest.ts` | Test | Covers trigger-index lookup ranking, scoring-only filtering and hit/no-hit CLI behavior |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/retrieval-coverage-parity.vitest.ts` | Test | Enforces the documented trigger-index and ripgrep corpus differences |
| `.skilled/skills/system-spec-kit/references/retrieval/retrieval-conventions.md` | Document | Section 9 documents deliberate coverage differences, including research run output |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/retrieval/trigger-lookup-total-candidates.md` | Playbook | Scenario that names this feature |

### Related

- [Session recovery via /speckit:resume](#session-recovery-via-speckitresume) - Trigger-index lookup is a prompt-to-packet fallback in session recovery.

---

## Stale index fallback

Use this when a packet you just wrote does not show up in trigger lookup. The lookup then searches the new packet docs on disk, so the packet is findable before the committed trigger index is rebuilt.

### How it works

- When the index has no scored candidate, `lookup-trigger-index.mjs` checks whether the caller is inside a Git work tree and then scans eligible docs under `specs/`.
- It skips the scan when the index already has a scored hit, `--no-stale-fallback` is set, the caller passes `--index` or the index read lives outside the tree it would walk. A linked project that reads its host's index has the host's tree walked.
- The scanner follows the index generator's directory-pruning rules. It considers recognized packet filenames that the index does not list and scores only their declared frontmatter `trigger_phrases`.
- The read is capped at 500 docs, and packet body text does not affect matching.
- JSON adds `staleFallback` with availability, files read, match count, matching paths and truncation. Human output reports the docs read and matches.
- A fallback hit exits 0. A lookup with no scored match exits 1, and a caller outside a Git work tree sees an unavailable fallback.

### Limits

- The fallback does not detect a changed trigger phrase in a document already listed by the index. `generate-trigger-index.mjs --check` reports that drift.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs` | Code | Runs the fallback after an index miss, merges its matches and reports fallback status |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lib/unindexed-docs.mjs` | Code | Finds unindexed packet docs and scores their declared trigger phrases |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lib/corpus.mjs` | Code | Supplies the directory-pruning rules shared with index generation |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs` | Code | Checks for trigger-index drift in docs already listed by the index |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/stale-fallback.vitest.ts` | Test | Covers fallback matching, disabled mode, result limits and human output |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/retrieval-coverage-parity.vitest.ts` | Test | Checks that retrieval coverage follows the shared corpus rules |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/retrieval/stale-index-fallback.md` | Playbook | Checks that a user can find an unindexed packet through the fallback |

### Related

- [Trigger lookup total candidates](#trigger-lookup-total-candidates) - Documents candidate counts from the committed trigger-index lookup.
- [Session recovery via /speckit:resume](#session-recovery-via-speckitresume) - Describes trigger lookup as one packet-discovery option.

---

## Ripgrep one row per file

Search with the structured ripgrep recipe when a file matches many times. Each file keeps its highest-ranked row, and the output counts the matches the file limit hid.

### How it works

#### Per-file rows

- The structured recipe groups ranked rows by exact path and keeps the first row for each file.
- Each result carries results[].moreInFile, the number of additional matches in that file. It is always an integer, and a single-match file has a value of 0.

#### Limits and reporting

- The default --limit is 20 files. --limit 0 returns every file.
- The limit accepts a non-negative whole decimal up to the largest safe integer. Negative, fractional, trailing-junk and oversized values are rejected.
- Wrapper JSON uses schema version 3. matchCount and fileCount describe all matches and files before shaping.
- hidden: { files, matches } reports omitted files and their matches. limit is the effective cap, and truncated is true only when hidden.files is greater than zero.
- The path-only and count recipes sort their lists, paths by name and counts by busiest file first, then apply the same limit and fill fileCount, limit, truncated and hidden. The count recipe also fills matchCount and the hidden match total. The path-only recipe stops at one match per file, so its hidden.matches is null.
- The human ranked line follows `ranked  : {matchCount} match(es) in {fileCount} file(s); showing {shown} file(s) at limit {limit}`. Zero is shown as `limit 0 (uncapped)`.
- A row with additional matches ends with exactly `(+N more in this file)`, omitted when N is zero. Hidden files add exactly `+N more files with M matches`, omitted when N is zero.

#### Edge cases

- A clean miss returns results as an empty array and zero match, file and hidden totals. An execution error leaves results null and the new totals null or false.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/rg-wrapper.mjs` | Code | Applies structured result shaping, reports schema fields and formats the human summary |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lib/rg-lane.mjs` | Code | Ranks matches and keeps the first ranked row for each path while counting repeated matches |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/rg-wrapper-recipes.vitest.ts` | Test | Covers per-file shaping, file limits, hidden counts, human summaries and invalid limits |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/retrieval/rg-flood-control.md` | Playbook | Checks per-file result shaping, match counts and the assistant's file list |

### Related

- [Trigger lookup total candidates](#trigger-lookup-total-candidates) - Documents result totals and truncation in trigger lookup.
- [Ripgrep archive search](#ripgrep-archive-search) - Covers the `--include-archive` mode of the same wrapper.

---

## Ripgrep archive search

Search archived packets when you need to know whether finished work already covered a phrase. Every recipe skips `z_archive/` folders by default, so a normal search cannot see an archived packet. The `rg-wrapper.mjs --include-archive` flag is the opt-in.

### How it works

#### Archived hits

- `--include-archive` works with the structured, path-only and count recipes. It drops only the archive exclusion from the recipe, so the other guards and the file limit apply as before.
- A path counts as archived when one of its segments is exactly `z_archive`.
- In human output each archived path ends with `[archived]`.
- In JSON the report carries `includeArchive: true`, and each row in `results` and in `counts` carries `archived: true` or `archived: false`.
- The `paths` list of the path-only recipe stays a list of plain strings, and the record adds `archivedPaths`, the subset of `paths` that lie under a `z_archive` folder, empty when every listed path is live.
- Without the flag none of these fields appear, and the report shape is unchanged.

#### Metadata lane

- The flag also runs a second search for the same phrase over the `description.json` and `graph-metadata.json` files of archived packets. It is a separate ripgrep run, because one run cannot combine two output modes, and a caller cannot name it as a recipe.
- Human output lists its matches under a `json    :` line that gives the number of archived metadata files, with one path per line and each marked `[archived]`.
- JSON carries them as `jsonLane`, with the command, exit code, outcome, sorted paths and stderr of that run.
- The lane is not bounded by `--limit`, so every matching file is listed.

#### Edge cases

- When the main recipe finds nothing in markdown and the metadata lane finds a match, the run reports a match and the main recipe's own fields stay shaped as a miss.
- When either run fails, the run reports an error. If both fail, the main recipe's exit status and stderr are the ones reported.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/rg-wrapper.mjs` | Code | Parses the flag, builds the archive-inclusive recipes and the metadata lane, labels archived paths and formats both outputs |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lib/rg-lane.mjs` | Code | Ranks matches and keeps the first ranked row for each path, before archived rows are labelled |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/rg-include-archive.vitest.ts` | Test | Covers the default exclusion, the archive-inclusive recipes, archive search behavior and flag parsing |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/retrieval/rg-archive-search.md` | Playbook | Scenario that names this feature |

### Related

- [Ripgrep one row per file](#ripgrep-one-row-per-file) - Covers the per-file rows and file limit this mode keeps.
