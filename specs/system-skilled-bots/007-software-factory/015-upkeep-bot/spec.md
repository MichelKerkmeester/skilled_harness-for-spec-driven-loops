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
profile.ts:46:export const BOT_RULES = ['ticket', 'review', 'upkeep', 'fix', 'parity', 'standards'] as const;
profile.ts:301:    const isStandards = (entries[id] as Partial<BotProfile> | null)?.rule === 'standards';
person-verbs.ts:583:  const bot = Object.values(profile.bots).find(({ rule }) => rule === 'standards');
feeder.ts:2152:    item: { kind: 'standards', source: 'standards', title: `Coding rules: ${input.mode}`, url: null },
feeder.ts:2225:    kind: 'standards',
feeder.ts:2227:      const botId = Object.entries(profile.bots).find(([, { rule }]) => rule === 'standards')?.[0];
feeder.ts:2273:  if (!Object.values(profile.bots).some(({ rule }) => rule === 'standards')) return;
```

Run on 2026-12-31 at `21feade5258`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add the chore `coding-rules` to the rule `upkeep`, which starts the check of phase 009
- Decide the guard on rule files by the kind of the work item and no longer by the rule of the bot
- Allow `ruleChanges` beside that chore and refuse it without it
- Write one text with a shared part and one part per chore
- Refuse a profile that still names the rule `standards`, with the new form in the message

### Out of Scope
- A change in how a rule file is chosen or judged - phase 009 owns it
- Reading old profiles silently - the factory has never run live outside its probe, so one clear refusal is enough
- New chores - none was asked for

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `B/assets/recipes/upkeep/` | Create | One `factory.txt` from the two old texts |
| `B/assets/recipes/factory-upkeep/, factory-standards/` | Delete | Merged |
| `B/backend/factory/profile.ts` | Modify | The chore, `ruleChanges` and the refusal |
| `B/backend/factory/publisher.ts` | Modify | The guard on rule files by the kind of the item |
| `B/backend/factory/feeder.ts, person-verbs.ts, setup.ts` | Modify | Find the bot by its chore |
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
|----|-------------|
| REQ-001 | A run of the chore `coding-rules` that edits a rule file is refused as `rule-file-edit`, as today |
| REQ-002 | The other chores keep the guard they have today |
| REQ-003 | At most one coding-rules check starts a day, and its limits of 3 new and 5 open issues hold |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | A profile with the rule `standards` is refused with the new form in the message |
| REQ-005 | The text of each chore keeps the steps, words and limits of its old bot |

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
|------|------|--------|------------|
| Dependency | Phase 010 | `factory.txt` and the shared rule source come from there | Build after 010 |
| Risk | A check on the bot's rule is missed and a guard falls away | High. The bot could loosen the rule it checks | T001 lists every place, and the guard tests are written first |
| Risk | One long text makes the bot mix two chores | Med | The job file names one chore, and the text says to read only that part |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a bot without chores starts nothing, as today.
- Maximum input: every chore is due on one day. The feeder starts one run at a time and keeps to `runsPerDay`.
- Failure path: an unknown chore ends as `blocked`, as today.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The memory stays off, as in both old bots.
<!-- /ANCHOR:questions -->
