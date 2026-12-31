---
title: "Implementation Plan: Phase 15: upkeep-bot"
description: "How this phase is built: one bot, chore by chore."
trigger_phrases:
  - "upkeep bot plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 15: upkeep-bot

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
Merges factory-upkeep and factory-standards into one upkeep bot whose chores include the check of the coding rules.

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
One bot, chore by chore.

### Key Components
- **The chore `coding-rules`**: a second bot is the only way to start that check today
- **The guard by item kind**: one bot now does work with different rights
- **The refusal of the old rule**: a profile that names `standards` would otherwise be read as a typing error

Each line names the component and why it is needed.

### Data Flow
The upkeep rule proposes the plain chores and the standards rule proposes the check, both for the same bot. The item kind decides the parser, the guard and the ending.

### Interfaces

| Where | Today | Change |
|---|---|---|
| `BOT_RULES` in `profile.ts` | Six rules, `standards` among them | Five. The kind `standards` of a work item stays |
| `parseBots` in `profile.ts` | `ruleChanges` only with the rule `standards`, which refuses `stops` and `chores` | `ruleChanges` only with the chore `coding-rules`, which refuses `stops` |
| `ruleFilesOf` in `publisher.ts` | Tests `bot.rule === 'standards'` | Tests the kind of the item. The second half for plain chores stays |
| `ruleOf` in `feeder.ts` | A claimed item takes the rule of its bot | An item of the kind `standards` takes that rule, claimed or not |
| `standardsRule` and `fileHeldBack` in `feeder.ts` | Find the bot by its rule | Find it by its chore |
| `readRuleFiles` in `person-verbs.ts` | Finds the bot by its rule | Finds it by its chore |
| `SHIPPED_CHORES` in `setup.ts` | Four chores, all on by default | Five known ones. The default stays at the four, because the check is a choice today too |

### The Setting Before and After
```json
{"factory-upkeep": {"rule": "upkeep", "chores": ["dead-code"]}, "factory-standards": {"rule": "standards", "ruleChanges": true}}
```
```json
{"upkeep": {"rule": "upkeep", "chores": ["dead-code", "coding-rules"], "ruleChanges": true}}
```

### Which Guard Holds

| Kind of item | `ruleChanges` | Closed files |
|--------------|---------------|--------------|
| `standards` | off | the whole `.skilled/` folder and the rule files the registry names |
| `standards` | on | the `sk-code` folder and the rule files the registry names |
| plain chore | off | what the profile protects, as today |
| plain chore | on | the `sk-code` folder and the rule files the registry names, as today. With the stop `plan` a person approves each plan instead |

`ruleChanges` lets a check propose a change to a rule as an issue. It never lets a run edit one.

### The Text
The shared part holds the job file, the data sentence, `AGENTS.md`, the limits and the result line. Then one part per chore follows. The four plain chores take theirs from `factory-upkeep`, and `coding-rules` takes the seven steps, the verdicts and the JSON block from `factory-standards`. The item tells the chore: an id `chore-<name>-<date>` or a `rule.json` among the inputs.

### Words a Person Sees

| Word | Meaning |
|---|---|
| `rule-file-edit` | A run changed a closed rule file. The word exists today |
| `field-invalid: bots.<id>.rule` | The profile names the rule `standards`. The detail shows the chore `coding-rules` |
| `field-invalid: bots.<id>.stops` | `stops` stands beside `coding-rules` |
| `field-invalid: bots.<id>.chores` | A second bot holds `coding-rules` |

### Kept Small
A new test must fail for one real reason that no current test catches. The builder and the reviewer both name what can be left out before the change lands.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup measures what the plan still assumes, Implementation makes the change file by file and Verification runs the suite once and closes the papers.

### Order of the Edits
1. The guard cases for the merged bot, which fail at first.
2. `ruleFilesOf` and `ruleOf`, by the kind of the item.
3. The profile. From here the type check names every place that is left.
4. The two finders and the plain proposals.
5. The setup, the text and the old folders.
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
| `factory-publisher-guard` | A coding-rules item that edits a rule file | `rule-file-edit` |
| `factory-publisher-guard` | A dead-code item that edits a rule file, with `ruleChanges` | Refused as today |
| `factory-standards` | A claimed check that ends | Issues are filed |
| `factory-upkeep` | All five chores | No plain item for `coding-rules` |
| `factory-profile` | The old rule, two bots with the chore, `stops` beside it | Three refusals, each with its field |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 010 | Internal | Open | `factory.txt` and the shared rule source come from there |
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
phase 010 ──► guard cases ──► guard by kind ──► profile ──► finders ──► setup + text ──► verification
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|---|---|---|---|
| Guard cases | Phase 010 | Tests that fail at first | Guard by kind |
| Guard by kind | Guard cases | A guard without the bot's rule | Profile |
| Profile | Guard by kind | The chore and the refusal | Finders, setup |
| Finders | Profile | A check that starts and ends | Text |
| Setup and text | Profile, finders | The recipe `upkeep` | Phase 018 |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **List of places (T001)** - CRITICAL
2. **Guard cases (T002)** - CRITICAL
3. **Guard by kind (T003)** - CRITICAL
4. **Profile (T004)** - CRITICAL
5. **Finders (T005)** - CRITICAL
6. **Text (T007)** - CRITICAL
7. **Verification (T008 to T010)** - CRITICAL

No time is given, because nothing of this kind was measured yet.

**Parallel Opportunities**:
- The text can be written while the finders are changed
- Phases 013, 014 and 016 can be built beside this one after phase 010
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|---|---|---|---|
| M1 | The guard holds for the merged bot | `npx vitest run tests/factory-publisher-guard.vitest.ts` exits 0 | First |
| M2 | No code asks for the old rule | `npm run typecheck` exits 0 with the word gone from `BOT_RULES` | Middle |
| M3 | One recipe | `recipe-instantiate.cjs --check` prints `PASS: upkeep` | Last |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

The decisions stand in `decision-record.md`:
- ADR-001: The kind of the work decides the guard
- ADR-002: An old profile is refused
