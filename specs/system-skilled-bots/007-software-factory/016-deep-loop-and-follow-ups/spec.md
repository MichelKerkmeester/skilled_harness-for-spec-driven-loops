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

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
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

**Scope Boundary**: Recipes, tests and one guide section. The one code change is a second folder reader, and only when T002 shows it is needed.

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
scheduled-deep-review/bot.txt:4:trigger: {kind: cron, expression: "{{schedule}}"}
scheduled-deep-review/bot.txt:7:isolation: worktree
deep-loop-sweep/bot.txt:4:trigger: {kind: cron, expression: "{{schedule}}"}
deep-loop-sweep/bot.txt:7:isolation: shared
```

Run on 2026-12-31 at `21feade5258`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Make `deep-loop` with the parameter `mode`, `review` or `research`, a fresh run at every fire and the executor named
- Keep the small iteration cap and the one-hour rule of `scheduled-deep-review`
- Make `follow-ups`, which reads one folder of notes and threads, proposes a ticket for each assigned action and lists the other open promises and requests in a report
- Keep the yes per ticket: the bot never calls ClickUp
- Move the pattern of `artifact-hand-off` into the user guide as an example

### Out of Scope
- Reading mail or chat directly - the folder stays the only source
- A new ticket tracker - ClickUp stays the only one of this bot

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `B/assets/recipes/deep-loop/, follow-ups/` | Create | The two merged recipes |
| `B/assets/recipes/scheduled-deep-review/, deep-loop-sweep/, forgotten-promises/, meeting-tickets/, artifact-hand-off/` | Delete | Merged or moved to the guide |
| `B/backend/lib/ticket-proposals.ts` | Modify | Only if the reader cannot serve subfolders or a bot without a ClickUp list |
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

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | `deep-loop` names the executor of its own runtime for both modes | The gallery gate passes both modes, and the checker refuses another executor as `executor-runtime-mismatch` |
| REQ-002 | `follow-ups` treats every note and thread as data and proposes a ticket only for an assigned action, with its exact sentence | The fixtures of both old recipes give the same rows and proposals through the stub |
| REQ-003 | No ticket is posted without a person's confirm | The ticket proposal tests pass unchanged but for the bot name |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | Without a ClickUp list the bot still writes its report and proposes nothing | A smoke run without a list leaves one report and no proposal |
| REQ-005 | `follow-ups` stays silent when no file is new | Its precheck prints `[SILENT]` on a second run |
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
|------|------|--------|------------|
| Dependency | None of the factory | These recipes work without it | This phase can be built beside any other after 010 |
| Risk | A loop in a folder of its own leaves its report there and the next fire does not see it | Med | T001 reads where both old recipes leave their state. The bot names the path of its report at the end |
| Risk | The two readers look at different file types and depths | Med. Threads could go unread | T002 compares them, and the merged bot reads every type both read today |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
