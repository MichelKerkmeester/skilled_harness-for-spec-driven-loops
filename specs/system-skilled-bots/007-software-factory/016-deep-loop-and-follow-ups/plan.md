---
title: "Implementation Plan: Phase 16: deep-loop-and-follow-ups"
description: "How this phase is built: one recipe, one parameter."
trigger_phrases:
  - "deep loop and follow ups plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 16: deep-loop-and-follow-ups

<!-- SPECKIT_LEVEL: 3 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | TypeScript in `B/backend/`, CommonJS scripts and plain-text recipes |
| **Framework** | None. The bots runtime and its software factory |
| **Storage** | Files in the state folder of the bots |
| **Testing** | vitest and the gallery gate, with stub executors and no model |

`B` is `.skilled/skills/system-skilled-bots`. Test commands run from `B/backend`.

### Overview
Merges the two deep-loop recipes and the two recipes that read notes and threads, and turns artifact-hand-off into an example in the guide.

The order of the work, the files and the checks stand in `tasks.md`. No paid run and no live loop starts in this phase without a yes from the operator.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The operator said yes to building this phase
- [ ] Every dependency in `spec.md` section 6 is met or its fallback is chosen
- [ ] The Setup tasks of `tasks.md` have their results in `scratch/`

### Definition of Done
- [ ] Every requirement in `spec.md` holds, with evidence
- [ ] From `B/backend`, `npm run typecheck` and `npm test` exit 0 once, with no fewer passed tests than the last green CI run apart from tests of removed recipes
- [ ] `node B/scripts/recipe-instantiate.cjs --check` prints no `FAIL`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One recipe, one parameter.

### Key Components
- **`deep-loop`**: two recipes start one workflow today
- **`follow-ups`**: two recipes read the same kind of text today
- **Subfolders in the reader**: mail exports come in folders, and one of the two old readers sees them

Each line names the component and why it is needed.

### Data Flow
The program hands over only files that are new. The bot writes proposals and a report. A person confirms each ticket.

### Interfaces

| Where | Today | Change |
|---|---|---|
| `scanFiles` in `ticket-proposals.ts` | Reads the top folder only | Walks subfolders and gives names such as `mail/anna.txt` |
| `isFileName` | Refuses a slash | Allows a relative path without an empty part, `.` or `..`, and `insideFolder` still checks the real path |
| `collectTicketProposals` | Asks `isFileName` and the list of pending files | The same two questions. The pending list stays the one that counts |
| `setTicketFolder` | Takes a list id or none | No change. The recipe sets the folder without a list, and a second command adds the list |
| `TICKET_NOTE_EXTENSIONS` | `.md`, `.txt`, `.vtt` and `.srt` | No change. It covers both old readers |
| `executor-runtime-mismatch` in `bot-check.cjs` | Refuses a deep command with another executor | No change |

### The Two Recipes

| Field | `deep-loop` | `follow-ups` |
|-------|-------------|--------------|
| Start | cron, 03:00 by default | cron, each quarter of an hour by default |
| Folder | its own | shared, because the report and the proposals stand in the checkout |
| Precheck | none | `bots tickets check` |
| Postcheck | none | `bots tickets collect` |
| Parameters | `mode`, `topic_or_target`, `spec_folder`, `max_iterations`, `schedule` | `notes_folder`, `report_path`, `schedule` |

### How `follow-ups` Works
1. `bots tickets check` compares each file with what was read before. Nothing new ends the run as silent, before a model starts.
2. The bot reads the new files with `bots tickets read`.
3. It writes one row per open promise or request, with the columns Who, When, Kind, Exact sentence and Source. It replaces only rows whose source it read in this run.
4. It writes an assigned action to `tickets-proposed.json` too. `bots tickets collect` checks the sentence against the file and empties the list of pending files.
5. With a list and the ClickUp secret each proposal raises one question. Without them it waits in the list of `bots tickets`.

### How `deep-loop` Works
The text of `scheduled-deep-review` is the base, because it says how to run an iteration when Codex is already the executor. It takes `--restart` from `deep-loop-sweep`, so each fire opens a new session and archives the last one.

### Words a Person Sees

| Word | Meaning |
|---|---|
| `tickets-source-unknown` | A proposal names a file that was not pending. The word exists today |
| `executor-runtime-mismatch` | A deep command names an executor other than the runtime of the bot. The word exists today |

### Kept Small
A new test must fail for one real reason that no current test catches. The builder and the reviewer both name what can be left out before the change lands.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup measures what the plan still assumes, Implementation makes the change file by file and Verification runs the suite once and closes the papers.

### Order of the Edits
1. `deep-loop`, which touches no code.
2. The reader, with its tests.
3. `follow-ups`, which needs the reader.
4. The example in the guide.
5. The old folders go with their new recipe, so the gallery gate passes after each step.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | The changed modules, one happy path and one edge case per public surface | The test files named in `tasks.md` |
| Recipe | Every recipe filled with its samples | `recipe-instantiate.cjs --check` |
| Whole suite | Once, after the last edit | `npm test` through `.skilled/bin/heavy-run run --` on the server, and the CI run on GitHub |

### Cases

| Test | Given | Expected |
|---|---|---|
| `ticket-proposals` | A file in a subfolder | Pending, read and cited with its subfolder |
| `ticket-proposals` | A subfolder that is a link to outside | Not read |
| `ticket-proposals` | A source with `..` | Refused |
| `recipe-smoke` | Three runs: two files, one new file, none | Old rows kept, new rows added, then silent |
| `recipe-smoke` | No list | A report, waiting proposals and no question |
| `recipe-gate` | Both modes of `deep-loop` | PASS |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| None of the factory | Internal | Open | These recipes work without it |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a guard that held before no longer holds, or a recipe that worked cannot be made any more
- **Procedure**: `git revert` of the commits of this phase. A bot made in the meantime is a copy and keeps working
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:dependency-graph -->
## L3: DEPENDENCY GRAPH

```
deep-loop ───────────────────────────┐
subfolders in the reader ──► follow-ups ─┼──► tests moved ──► verification
hand-off example in the guide ───────┘
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|---|---|---|---|
| `deep-loop` | Gallery gate of phase 010 | One recipe for two modes | Phase 017 |
| Subfolders in the reader | None | One reader for all text | `follow-ups` |
| `follow-ups` | Subfolders in the reader | A report and proposals | Phase 017 |
| Guide example | None | The hand-off pattern | Phase 018 |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **Subfolders in the reader (T003)** - CRITICAL
2. **`follow-ups` (T004)** - CRITICAL
3. **Tests moved (T006)** - CRITICAL
4. **Verification (T007 to T009)** - CRITICAL

No time is given, because nothing of this kind was measured yet.

**Parallel Opportunities**:
- `deep-loop`, the reader and the guide example touch different files
- The whole phase can be built beside phases 013 to 015
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|---|---|---|---|
| M1 | One deep-loop recipe | `recipe-instantiate.cjs --check` prints `PASS: deep-loop` | First |
| M2 | The reader sees subfolders | `npx vitest run tests/ticket-proposals.vitest.ts` exits 0 | Middle |
| M3 | Five folders became two | The check prints `PASS: follow-ups`, and the five old folders are gone | Last |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

The decisions stand in `decision-record.md`:
- ADR-001: One reader for notes and threads
- ADR-002: The hand-off recipe becomes an example
