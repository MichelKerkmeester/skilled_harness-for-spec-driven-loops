---
title: "Feature Specification: Phase 17: project-manager-bot"
description: "A morning bot that reads tickets, pull requests, failed builds, watched numbers and the other bots, and sends one short message with next steps and the decisions the operator must make."
trigger_phrases:
  - "project manager bot"
  - "phase 17 project manager bot"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 17: project-manager-bot

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-31 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 17 of 18 |
| **Predecessor** | 016-deep-loop-and-follow-ups |
| **Successor** | 018-docs-and-upgrade-path |
| **Handoff Criteria** | One message replaces three reports, and a missing source is always named. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 17 of 18** of the software factory packet. It is one step toward eight bots with a clear job each, in place of 17 recipes.

**Scope Boundary**: One recipe and one read-only command that collects the facts. The bot starts nothing.

**Dependencies**:
- Phases 010 to 016: The message names the merged bots
- A `gh` login on the host of the bot: Without it pull requests and checks are missing

**Deliverables**:
- One message replaces three reports, and a missing source is always named.
- The bot can start, approve and change nothing.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Three recipes each tell one piece: `nightly-report` the commits and pull requests, `ci-queue-worker` the failed builds and `watch-check` one number. Nobody puts them together, and work that is stuck, waits for an answer or is done twice shows only when the operator looks for it.

### Purpose
Send one short message each morning that says what to do next, in which order, by which bot and which decisions wait for the operator.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n '^(trigger|sandbox|precheck|memory)' .skilled/skills/system-skilled-bots/assets/recipes/nightly-report/bot.txt .skilled/skills/system-skilled-bots/assets/recipes/ci-queue-worker/bot.txt .skilled/skills/system-skilled-bots/assets/recipes/watch-check/bot.txt | sed 's|^.*recipes/||'; rg -n 'CHILD_REFUSED_VERBS = ' .skilled/bin/bots.cjs | cut -c1-120
watch-check/bot.txt:4:trigger: {kind: cron, expression: "{{schedule}}"}
watch-check/bot.txt:9:precheck: "node .skilled/bin/bots.cjs watch check bots/{{bot_id}}/watch.json"
ci-queue-worker/bot.txt:4:trigger: {kind: queue, name: "{{queue_name}}"}
nightly-report/bot.txt:4:trigger: {kind: cron, expression: "{{schedule}}"}
651:const CHILD_REFUSED_VERBS = new Set(['answer', 'enable', 'skill', 'fixture', 'run', 'disable', 'pause', 'resume', 's
```

Run on 2026-12-31 at `21feade5258`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `bots brief collect <bot-id>`, which writes the facts of the morning to one file before the bot starts
- Collect from sources that exist: `bots list`, `factory.cjs status`, open pull requests and failed checks through `gh`, and the state of each watch
- Write one message: at most five next steps in order, each with its bot and the command to start it, then what is stuck, waiting or double, then the decisions for the operator
- Compare with the facts of the day before, so stuck work is found by a program and not by the bot's memory
- Remove the recipes `nightly-report`, `ci-queue-worker` and `watch-check` and keep the command `bots watch check`

### Out of Scope
- Starting another bot - a run may not do that today on purpose, and a ticket can hold planted orders
- Approving, giving rights, changing code, merging or publishing - those stay with the operator
- An alarm at once - a watched number and a failed build now arrive with the next message. `bots watch check` stays for whoever needs it sooner
- Taking over the feeder - it keeps the pickup, the order and the limits of the factory
- Bots that ask each other - phase 012 of packet 016 owns that and is paused

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `B/assets/recipes/project-manager/` | Create | `bot.txt` and `recipe.json` |
| `B/assets/recipes/nightly-report/, ci-queue-worker/, watch-check/` | Delete | Taken over |
| `B/backend/lib/brief.ts` | Create | Collects the facts and compares two days. A bot in its sandbox cannot reach GitHub or the state of other bots |
| `.skilled/bin/bots.cjs` | Modify | The command, its help line and its refusal inside a bot run |
| `B/backend/lib/state-root.ts` | Modify | The folder of the last two collections |
| `B/backend/tests/brief.vitest.ts` | Create | Sources, missing sources, comparison and limits |
| `B/backend/tests/recipe-gate.vitest.ts, recipe-smoke.vitest.ts` | Modify | The new recipe and the removed ones |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/bin/bots.cjs
.skilled/skills/system-skilled-bots/backend/lib/state-root.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The bot runs read-only and no command it can reach starts, approves or answers anything |
| REQ-002 | A source that could not be read is named in the message and never shown as nothing to report |
| REQ-003 | Text from tickets, pull requests and answers stands in the file as data, cut to a fixed length and searched for known secrets |
| REQ-004 | A program finds what is stuck, waiting and double. Stuck means no change for two days, double means two open items with one ticket or branch |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The message holds at most five next steps and every open decision of the operator |
| REQ-006 | The collection ends inside the 60 seconds of a precheck |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: One message replaces three reports, and a missing source is always named.
- **SC-002**: The bot can start, approve and change nothing.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phases 010 to 016 | The message names the merged bots | Build last but one |
| Dependency | A `gh` login on the host of the bot | Without it pull requests and checks are missing | The message says so. The bot itself never gets the login |
| Risk | A planted order in a ticket ends up as a next step | High. The operator might follow it | The program offers only commands from a fixed list, and the message quotes outside text as such |
| Risk | Every morning the same long message | Med. The operator stops reading | At most five steps, and a morning without change gives one line |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: nothing open and nothing changed gives one line that says so.
- Maximum input: 200 items per source. The file says how many were left out.
- Failure path: when every source fails the run ends as `precheck-failed`, and the failure is reported to the operator.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does the operator want a later version that starts approved bots by itself? Not in this phase. It needs a decision on the rule that a run may not start another bot.
- Which channel gets the message? The operator chooses at setup. The recipe starts with `local-only`.
<!-- /ANCHOR:questions -->
