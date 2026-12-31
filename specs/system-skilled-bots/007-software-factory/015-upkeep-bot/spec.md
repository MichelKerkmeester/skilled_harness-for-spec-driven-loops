---
title: "Feature Specification: Phase 15: upkeep-bot"
description: "Merges factory-upkeep and factory-standards into one upkeep bot whose chores include the check of the coding rules."
trigger_phrases:
  - "upkeep bot"
  - "phase 15 upkeep bot"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 15: upkeep-bot

<!-- SPECKIT_LEVEL: 3 -->
---

<!-- ANCHOR:metadata -->
## EXECUTIVE SUMMARY

Two bots do planned upkeep, each with its own approval. After this phase one bot does both, and the kind of the work decides which guard holds. The proof is a coding-rules run that edits a rule file and still ends as `rule-file-edit`.

**Key Decisions**: the guard follows the kind of the work item, an old profile is refused, the new chore is not switched on by default

**Critical Dependencies**: phase 010, for the factory pair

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
| **Phase** | 15 of 18 |
| **Predecessor** | 014-fix-bot |
| **Successor** | 016-deep-loop-and-follow-ups |
| **Handoff Criteria** | Two bots become one, with one approval and one line in the settings. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 15 of 18** of the software factory packet. It is one step toward eight bots with a clear job each, in place of 17 recipes.

**Scope Boundary**: The settings, the text and the places that look at the bot's rule. The logic in `rules/standards.ts` and `rules/upkeep.ts` stays.

**Dependencies**:
- Phase 010: `factory.txt` and the shared rule source come from there

**Deliverables**:
- Two bots become one, with one approval and one line in the settings.
- The guard tests of both old bots pass for the one new bot.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Two bots do planned upkeep, each with its own settings and approval. Both make one small change with proof or none. The program tells them apart by the rule name of the bot, so a simple change of text would drop the guard that keeps the second one from editing the rules it checks.

### Purpose
One bot does all planned upkeep, and the check of the coding rules keeps every guard it has today.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "'standards'" .skilled/skills/system-skilled-bots/backend/factory/profile.ts .skilled/skills/system-skilled-bots/backend/factory/feeder.ts .skilled/skills/system-skilled-bots/backend/factory/person-verbs.ts .skilled/skills/system-skilled-bots/backend/factory/publisher.ts .skilled/skills/system-skilled-bots/backend/factory/setup.ts | sed 's|^.*factory/||' | cut -c1-150
publisher.ts:245:  if (bot.rule === 'standards') return [isRulesOpen ? RULES_FOLDER : SKILLED_FOLDER, ...defaultRuleFiles(run)];
person-verbs.ts:583:  const bot = Object.values(profile.bots).find(({ rule }) => rule === 'standards');
feeder.ts:2152:    item: { kind: 'standards', source: 'standards', title: `Coding rules: ${input.mode}`, url: null },
feeder.ts:2225:    kind: 'standards',
feeder.ts:2227:      const botId = Object.entries(profile.bots).find(([, { rule }]) => rule === 'standards')?.[0];
feeder.ts:2273:  if (!Object.values(profile.bots).some(({ rule }) => rule === 'standards')) return;
profile.ts:46:export const BOT_RULES = ['ticket', 'review', 'upkeep', 'fix', 'parity', 'standards'] as const;
profile.ts:301:    const isStandards = (entries[id] as Partial<BotProfile> | null)?.rule === 'standards';
```

Run on 2026-12-31 at `006cc39c1b1`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add the chore `coding-rules` to the rule `upkeep`, which starts the check of phase 009
- Decide the guard on rule files by the kind of the work item and no longer by the rule of the bot
- Allow `ruleChanges` beside that chore and refuse it without it. Refuse `stops` beside it, as the old bot does today
- Write one text with a shared part and one part per chore
- Refuse a profile that still names the rule `standards`, with the new form in the message

### Out of Scope
- A change in how a rule file is chosen or judged - phase 009 owns it
- Reading old profiles silently - the factory has never run live outside its probe, so one clear refusal is enough
- New chores - none was asked for

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|---|---|---|
| `B/assets/recipes/upkeep/` | Create | One pair, `factory.txt` with `factory.json`, from the two old texts |
| `B/assets/recipes/factory-upkeep/, factory-standards/` | Delete | Merged |
| `B/backend/factory/profile.ts` | Modify | The chore, `ruleChanges`, one `coding-rules` bot at most and the refusal of the old rule |
| `B/backend/factory/publisher.ts` | Modify | `ruleFilesOf` reads the kind of the item |
| `B/backend/factory/feeder.ts, person-verbs.ts` | Modify | Find the bot by its chore, and `ruleOf` by the kind of the item |
| `B/backend/factory/rules/upkeep.ts` | Modify | Leave `coding-rules` out of the plain chores it proposes |
| `B/backend/factory/setup.ts` | Modify | The row `upkeep` of the table, and the chore in the list of known ones |
| `B/backend/tests/factory-standards.vitest.ts, factory-upkeep.vitest.ts, factory-profile.vitest.ts, factory-publisher-guard.vitest.ts, factory-setup.vitest.ts, recipe-gate.vitest.ts` | Modify | The new form |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/backend/factory/publisher.ts
.skilled/skills/system-skilled-bots/backend/factory/profile.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | A run of the chore `coding-rules` that edits a rule file is refused as `rule-file-edit`, as today |
| REQ-002 | The other chores keep the guard they have today |
| REQ-003 | At most one coding-rules check starts a day, and its limits of 3 new and 5 open issues hold |
| REQ-004 | A claimed check is ended by the standards rule, also when the bot has the rule `upkeep` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-005 | A profile with the rule `standards` is refused with the new form in the message |
| REQ-006 | The text of each chore keeps the steps, words and limits of its old bot |
| REQ-007 | A second bot with the chore `coding-rules`, or `stops` beside that chore, is refused |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Two bots become one, with one approval and one line in the settings.
- **SC-002**: The guard tests of both old bots pass for the one new bot.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | Phase 010 | `factory.txt` and the shared rule source come from there | Build after 010 |
| Risk | A check on the bot's rule is missed and a guard falls away | High. The bot could loosen the rule it checks | T001 lists every place, and the guard tests are written first |
| Risk | One long text makes the bot mix two chores | Med | The job file names one chore, and the text says to read only that part |
| Risk | A person wants a yes per plan for plain chores, which `coding-rules` does not allow | Low | The rule `upkeep` allows several bots, so a second bot from the same recipe holds the chores with that stop |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: One run at a time, inside `runsPerDay`, as today.

### Security
- **NFR-S01**: No right of the old bots grows. A plain chore never gets the right to change a rule file.

### Reliability
- **NFR-R01**: An item claimed before the change is ended by its kind, so none is lost.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## 8. EDGE CASES

- Empty input: a bot without chores starts nothing, as today.
- Maximum input: every chore is due on one day. The feeder starts one run at a time and keeps to `runsPerDay`.
- Failure path: an unknown chore ends as `blocked`, as today.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|---|---|---|
| Scope | 16/25 | 6 code files, 1 recipe |
| Risk | 20/25 | The guard that keeps a bot from editing its own rules |
| Research | 6/20 | T001 lists every place |
| Multi-Agent | 4/15 | One builder and one reviewer |
| Coordination | 8/15 | Needs 010 |
| **Total** | **54/100** | **Level 3** |

The score alone asks for a lower level. The operator asked for Level 3 (Q049 of the parent `decision-record.md`), for more detail and not for more to build.
<!-- /ANCHOR:complexity -->

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| R-001 | One place still asks for the rule `standards` and the guard falls away | H | M | T001 lists every place, and `BOT_RULES` loses the word, so the type check finds the rest |
| R-002 | A finished check is ended as a plain chore and its issues are lost | H | M | AC-004, because `ruleOf` goes by the bot today |
| R-003 | `coding-rules` is proposed as a plain chore too | M | H | `rules/upkeep.ts` makes one item a chore a day, so the chore is left out there |
| R-004 | A shared memory carries a fact from one kind of work into the other | L | M | Facts are about the repository, and a finding needs its own proof |

---

## 11. USER STORIES

### US-001: One bot for upkeep (Priority: P0)

**As a** operator, **I want** one line in the settings and one approval, **so that** I have less to look after.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

### US-002: Rules a bot cannot loosen (Priority: P0)

**As a** owner of a repository, **I want** the check to leave every rule file alone, **so that** a rule changes only when a person changes it.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- None. Its memory is on, as Q050 of the parent decided. One file per bot means both kinds of work share their facts.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Decisions**: See `decision-record.md`
