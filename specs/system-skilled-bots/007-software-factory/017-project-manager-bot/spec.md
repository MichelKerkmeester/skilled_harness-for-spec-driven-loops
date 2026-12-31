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

<!-- SPECKIT_LEVEL: 3 -->
---

<!-- ANCHOR:metadata -->
## EXECUTIVE SUMMARY

Three reports each tell one piece, and nobody puts them together. After this phase one read-only bot sends one message each morning with at most five next steps and every open decision. The proof is a made-up morning with nine tickets and seven questions, which gives five steps and all seven decisions.

**Key Decisions**: the program collects and compares, the bot only sums up, nothing is started without the operator

**Critical Dependencies**: phases 010 to 016, for the names of the bots, and a `gh` login for pull requests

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
ci-queue-worker/bot.txt:4:trigger: {kind: queue, name: "{{queue_name}}"}
nightly-report/bot.txt:4:trigger: {kind: cron, expression: "{{schedule}}"}
watch-check/bot.txt:4:trigger: {kind: cron, expression: "{{schedule}}"}
watch-check/bot.txt:9:precheck: "node .skilled/bin/bots.cjs watch check bots/{{bot_id}}/watch.json"
651:const CHILD_REFUSED_VERBS = new Set(['answer', 'enable', 'skill', 'fixture', 'run', 'disable', 'pause', 'resume', 's
```

Run on 2026-12-31 at `006cc39c1b1`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `bots brief collect <bot-id> <file>`, which writes the facts of the morning to one file before the bot starts
- Collect from sources that exist: `bots list`, the items that wait for the operator, `factory.cjs status` when the factory is there, open pull requests and failed checks through `gh`, and the state of each watch
- List the facts that wait for a yes in the memory of each bot as decisions, for the factory and for the plain bots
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
|---|---|---|
| `B/assets/recipes/project-manager/` | Create | `bot.txt` and `recipe.json` |
| `B/assets/recipes/nightly-report/, ci-queue-worker/, watch-check/` | Delete | Taken over |
| `B/backend/lib/brief.ts` | Create | Collects the facts, compares two days and keeps one state file per bot. A bot in its sandbox cannot reach GitHub or the state of other bots |
| `.skilled/bin/bots.cjs` | Modify | The command, its help line and `brief` among the words a bot run may not call |
| `B/backend/tests/brief.vitest.ts` | Create | Sources, missing sources, comparison and limits |
| `B/backend/tests/recipe-gate.vitest.ts, recipe-smoke.vitest.ts` | Modify | The new recipe and the removed ones |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/bin/bots.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | The bot runs read-only, and no command it can reach starts, approves or answers anything |
| REQ-002 | A source that could not be read is named in the message and never shown as nothing to report |
| REQ-003 | Text from tickets, pull requests and answers stands in the file as data, cut to a fixed length and searched for known secrets |
| REQ-004 | A program finds what is stuck, waiting and double. Stuck means no change for two days, double means two open items with one ticket or branch |
| REQ-005 | The public copy works without the factory |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-006 | The message holds at most five next steps and every open decision of the operator |
| REQ-007 | The collection ends inside the 60 seconds of a precheck |
| REQ-008 | Each fact that waits in a memory stands in the message as a decision, with the command that answers it |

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
|---|---|---|---|
| Dependency | Phases 010 to 016 | The message names the merged bots | Build last but one |
| Dependency | A `gh` login on the host of the bot | Without it pull requests and checks are missing | The message says so. The bot itself never gets the login |
| Risk | A planted order in a ticket ends up as a next step | High. The operator might follow it | The program offers only commands from a fixed list, and the message quotes outside text as such |
| Risk | Every morning the same long message | Med. The operator stops reading | At most five steps, and a morning without change gives one line |
| Risk | The two state folders are mixed up, so a command answers the wrong item | Med | Each decision is printed with the state folder it belongs to |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The collection ends inside the 60 seconds of a precheck, and a source gets 10 seconds.

### Security
- **NFR-S01**: The bot gets no GitHub login, no token and no command that writes.

### Reliability
- **NFR-R01**: A source that fails is named in the message, and the other sources go on.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## 8. EDGE CASES

- Empty input: nothing open and nothing changed gives one line that says so.
- Maximum input: 200 items per source. The file says how many were left out.
- Failure path: when every source fails the run ends as `precheck-failed`, and the failure is reported to the operator.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|---|---|---|
| Scope | 16/25 | 1 new module, 1 command, 1 recipe |
| Risk | 14/25 | Outside text ends up beside commands |
| Research | 8/20 | Two checks before the build |
| Multi-Agent | 4/15 | One builder and one reviewer |
| Coordination | 12/15 | Names the bots of six phases and reads two state folders |
| **Total** | **54/100** | **Level 3** |

The score alone asks for a lower level. The operator asked for Level 3 (Q049 of the parent `decision-record.md`), for more detail and not for more to build.
<!-- /ANCHOR:complexity -->

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| R-001 | A planted order becomes a next step | H | M | Commands come from a fixed list in the program, and outside text is quoted and cut |
| R-002 | The message says all is well because a source failed | H | M | AC-002. A missing source is always named |
| R-003 | Private text from a bot ends up in a channel | M | L | The recipe starts with `local-only`. Known secrets are removed, and the operator chooses the channel |
| R-004 | A watch that fired waits until morning | M | M | The guide names `bots watch check` for whoever needs it sooner |

---

## 11. USER STORIES

### US-001: Know what to do first (Priority: P0)

**As a** operator, **I want** one short message with the next steps in order, **so that** I start the day without opening five places.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

### US-002: See what waits for me (Priority: P0)

**As a** operator, **I want** every open question and waiting fact with its command, **so that** nothing stands still because I missed it.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

### US-003: See what is stuck (Priority: P1)

**As a** operator, **I want** work without a change for two days, **so that** I can help or stop it.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- Does the operator want a later version that starts approved bots by itself? Not in this phase. It needs a decision on the rule that a run may not start another bot.
- Which channel gets the message? The operator chooses at setup. The recipe starts with `local-only`.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Decisions**: See `decision-record.md`
