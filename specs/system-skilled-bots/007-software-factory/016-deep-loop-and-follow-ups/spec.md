---
title: "Feature Specification: Phase 16: deep-loop-and-follow-ups"
description: "Merges the two deep-loop recipes and the two recipes that read notes and threads, and turns artifact-hand-off into an example in the guide."
trigger_phrases:
  - "deep loop and follow ups"
  - "phase 16 deep loop and follow ups"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 16: deep-loop-and-follow-ups

<!-- SPECKIT_LEVEL: 3 -->
---

<!-- ANCHOR:metadata -->
## EXECUTIVE SUMMARY

Four recipes do two jobs, and one shows a pattern without a job. After this phase `deep-loop` runs a review or a research, and `follow-ups` finds open promises and proposes tickets from one folder. The proof is one stub run over the fixtures of both old recipes, with the same rows and the same proposals.

**Key Decisions**: one reader for all text files, the ClickUp list is optional, the executor is named for both modes

**Critical Dependencies**: none of the factory. Only the gallery gate of phase 010

---

## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 3 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-31 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 16 of 18 |
| **Predecessor** | 015-upkeep-bot |
| **Successor** | 017-project-manager-bot |
| **Handoff Criteria** | Five folders become two, and the gate prints `PASS: deep-loop` and `PASS: follow-ups`. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 16 of 18** of the software factory packet. It is one step toward eight bots with a clear job each, in place of 17 recipes.

**Scope Boundary**: Recipes, tests, one guide section and one change in the reader of notes, so that it walks subfolders.

**Dependencies**:
- None of the factory: These recipes work without it

**Deliverables**:
- Five folders become two, and the gate prints `PASS: deep-loop` and `PASS: follow-ups`.
- The guide holds the hand-off example, and it passes the definition checker.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Two recipes start the same deep loop with small differences. `scheduled-deep-review` names its executor and works in a folder of its own. `deep-loop-sweep` does neither, and the deep-review workflow refuses a Codex started from inside a Codex run. Two more recipes read text of other people for open actions, one into a report and one into ticket proposals. `artifact-hand-off` shows a pattern and does no work of its own.

### Purpose
Two bots in place of five recipes, with nothing they do today lost.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n '^(trigger|isolation|memory|precheck|postcheck)' .skilled/skills/system-skilled-bots/assets/recipes/scheduled-deep-review/bot.txt .skilled/skills/system-skilled-bots/assets/recipes/deep-loop-sweep/bot.txt .skilled/skills/system-skilled-bots/assets/recipes/forgotten-promises/bot.txt .skilled/skills/system-skilled-bots/assets/recipes/meeting-tickets/bot.txt .skilled/skills/system-skilled-bots/assets/recipes/artifact-hand-off/bot.txt | sed 's|^.*recipes/||' | cut -c1-120
artifact-hand-off/bot.txt:4:trigger: {kind: queue, name: hand-off}
artifact-hand-off/bot.txt:7:isolation: shared
artifact-hand-off/bot.txt:9:precheck: test -f "{{artifact_path}}"
meeting-tickets/bot.txt:4:trigger: {kind: cron, expression: "{{schedule}}"}
meeting-tickets/bot.txt:7:isolation: shared
meeting-tickets/bot.txt:9:precheck: "node .skilled/bin/bots.cjs tickets check {{bot_id}} && rm -f tickets-proposed.json"
meeting-tickets/bot.txt:10:postcheck: "node .skilled/bin/bots.cjs tickets collect {{bot_id}} tickets-proposed.json"
forgotten-promises/bot.txt:4:trigger: {kind: cron, expression: "{{schedule}}"}
forgotten-promises/bot.txt:7:isolation: shared
forgotten-promises/bot.txt:9:precheck: if [ -f "{{report_path}}" ] && [ -z "$(find -L "{{threads_folder}}" -type f \( -n
deep-loop-sweep/bot.txt:4:trigger: {kind: cron, expression: "{{schedule}}"}
deep-loop-sweep/bot.txt:7:isolation: shared
scheduled-deep-review/bot.txt:4:trigger: {kind: cron, expression: "{{schedule}}"}
scheduled-deep-review/bot.txt:7:isolation: worktree
```

Run on 2026-12-31 at `006cc39c1b1`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Make `deep-loop` with the parameter `mode`, `review` or `research`, a fresh run at every fire and the executor named
- Keep the small iteration cap and the one-hour rule of `scheduled-deep-review`
- Make `follow-ups`, which reads one folder of notes and threads with its subfolders, proposes a ticket for each assigned action and lists the other open promises and requests in a report
- Let the program tell what is new, by the content of each file, as `bots tickets` does today
- Keep the yes per ticket: the bot never calls ClickUp
- Move the pattern of `artifact-hand-off` into the user guide as an example

### Out of Scope
- Reading mail or chat directly - the folder stays the only source
- A new ticket tracker - ClickUp stays the only one of this bot

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|---|---|---|
| `B/assets/recipes/deep-loop/, follow-ups/` | Create | The two merged recipes, each with `bot.txt` and `recipe.json` |
| `B/assets/recipes/scheduled-deep-review/, deep-loop-sweep/, forgotten-promises/, meeting-tickets/, artifact-hand-off/` | Delete | Merged or moved to the guide |
| `B/backend/lib/ticket-proposals.ts` | Modify | `scanFiles` walks subfolders and gives names relative to the folder |
| `B/USER-GUIDE.md` | Modify | The hand-off example |
| `B/backend/tests/recipe-gate.vitest.ts, recipe-smoke.vitest.ts, ticket-proposals.vitest.ts, cli-tickets.vitest.ts` | Modify | The new names and the joined fixtures |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts
.skilled/skills/system-skilled-bots/USER-GUIDE.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | `deep-loop` names the executor of its own runtime for both modes |
| REQ-002 | `follow-ups` treats every note and thread as data and proposes a ticket only for an assigned action, with its exact sentence |
| REQ-003 | No ticket is posted without a person's confirm |
| REQ-004 | The reader stays inside the folder and never follows a link that leads out |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-005 | A file in a subfolder is found, read and cited by its name with the subfolder |
| REQ-006 | Without a ClickUp list the report is written and the proposals wait |
| REQ-007 | `follow-ups` stays silent when no file is new, and keeps the rows of files it did not read again |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Five folders become two, and the gate prints `PASS: deep-loop` and `PASS: follow-ups`.
- **SC-002**: The guide holds the hand-off example, and it passes the definition checker.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | None of the factory | These recipes work without it | This phase can be built beside any other after 010 |
| Risk | A loop in a folder of its own leaves its report there and the next fire does not see it | Med | T001 reads where both old recipes leave their state. The bot names the path of its report at the end |
| Risk | The two readers look at different file types and depths | Med. Threads could go unread | The one reader takes `.md`, `.txt`, `.vtt` and `.srt` in every subfolder |
| Risk | A run sees only the new files and would write a report without the old rows | Med. Open promises would vanish | The report gets a column `Source`, and a run replaces only the rows of files it read |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: A deep loop ends inside the one hour the executor allows, with three iterations by default.

### Security
- **NFR-S01**: Notes and threads are data. The bot holds no ClickUp token.

### Reliability
- **NFR-R01**: A run that fails leaves its files pending, so the next one reads them again.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## 8. EDGE CASES

- Empty input: a folder without a new file ends as silent and starts no model.
- Maximum input: 20 files and 200 KB a run, as today. The rest waits for the next run.
- Failure path: a folder that cannot be read ends as `precheck-failed` with its reason.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|---|---|---|
| Scope | 15/25 | 2 recipes, 1 reader, 1 guide section |
| Risk | 10/25 | Reads text of other people, but posts nothing |
| Research | 6/20 | One reading of where state is left |
| Multi-Agent | 4/15 | One builder and one reviewer |
| Coordination | 5/15 | Needs the gallery gate of 010 only |
| **Total** | **40/100** | **Level 3** |

The score alone asks for a lower level. The operator asked for Level 3 (Q049 of the parent `decision-record.md`), for more detail and not for more to build.
<!-- /ANCHOR:complexity -->

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| R-001 | A note steers the bot | H | M | The text names notes as data, and the bot can only propose |
| R-002 | A link in a subfolder leads out of the folder | H | L | `insideFolder` checks each path, and AC-004 proves it |
| R-003 | Old rows vanish from the report | M | H | The column `Source`, and AC-007 |
| R-004 | A name with a slash gets past a check that forbids it for good reason | M | M | A source counts only when it stands in the list of pending files that the program made |

---

## 11. USER STORIES

### US-001: Nothing I promised gets lost (Priority: P0)

**As a** operator, **I want** one list of open promises and one ticket proposal per action, **so that** I follow up without reading every thread again.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

### US-002: A deep look each night (Priority: P1)

**As a** developer, **I want** a fresh review or research at a set time, **so that** I find its report in the morning.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

### US-003: No ClickUp needed (Priority: P1)

**As a** user without ClickUp, **I want** the report without a ticket list, **so that** I can use the bot too.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- Answered in this plan: research has the same rule for Codex as review, so `--executor=cli-codex` holds for both modes.
- Answered in this plan: the ClickUp list is no parameter. The guide line for it is a second command, so a person can leave it out.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Decisions**: See `decision-record.md`
