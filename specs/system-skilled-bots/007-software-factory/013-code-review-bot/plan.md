---
title: "Implementation Plan: Phase 13: code-review-bot"
description: "How this phase is built: one recipe, one pair per start."
trigger_phrases:
  - "code review bot plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 13: code-review-bot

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
Merges factory-review, commit-reviewer and clickup-code-review into one code-review bot that reads and reports only.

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
One recipe, one pair per start.

### Key Components
- **The pair `factory`**: the read-only reviewer the feeder starts
- **The pair `bot`**: reviews new commits in a repository without the factory
- **The pair `clickup`**: starts on a task status, which needs another trigger and other set-up commands

Each line names the component and why it is needed.

### Data Flow
The factory hands over a job file and reads findings back. The plain starts read git and write one report per commit or task.

### Interfaces

| Where | Today | Change |
|---|---|---|
| `parseArgs` in `recipe-instantiate.cjs` | Knows `--check`, `--samples`, `--recipes-dir` and `--param` | Knows `--start <name>` too, with `alone` as the default |
| `loadRecipe` after phase 010 | Takes the kind `alone` or `factory` | Takes `clickup` too. The name of the pair is the name of the start |
| `checkRecipes` | Fills one sample per folder | Fills one sample per pair and still prints one line per folder |
| `RECIPE_OF_RULE` in `setup.ts` | `review` points at `factory-review` | `review` points at `code-review` |
| `rules/review.ts` | Reads the findings and works out the verdict | No change |

### The Three Starts

| Start | Files | Trigger | Folder | Secret |
|-------|-------|---------|--------|--------|
| `factory` | `factory.txt`, `factory.json` | queue `factory` | its own, read only | none |
| `alone` | `bot.txt`, `recipe.json` | cron, each hour | shared | `github-token`, to read the pull request behind a commit |
| `clickup` | `clickup.txt`, `clickup.json` | ClickUp event with a chosen status | its own | none in the text. The set-up asks for `clickup-webhook` |

Each row keeps the values its old recipe has today. The set-up commands differ per start, which is one more reason for a data file each.

### What the Two Plain Texts Share
Both name the skill `sk-code/sk-code-review`, follow `AGENTS.md` and give each finding a severity, a file, a line and one fix. A report without a finding says so in one line. The rules are not copied into the text, because the skill holds them.

### Words a Person Sees

| Word | Meaning |
|---|---|
| `start-unknown` | The recipe has no pair for that start. The detail names the ones it has |

### Kept Small
A new test must fail for one real reason that no current test catches. The builder and the reviewer both name what can be left out before the change lands.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup measures what the plan still assumes, Implementation makes the change file by file and Verification runs the suite once and closes the papers.

### Order of the Edits
1. The option first, with a made-up recipe in the test.
2. The three pairs, copied from the old texts and then brought to one yardstick.
3. The row in the table.
4. The old folders go last, so the gallery gate passes after each step.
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
| `recipe-gate` | `--start clickup`, no option and `--start mail` | ClickUp trigger, cron trigger and `start-unknown` |
| `recipe-smoke` | A stub run of both plain starts | One report each and no other change |
| `factory-recipes` | The old and the new factory text | Only the name and origin line differ |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 010 | Internal | Open | The pairs of files, the shared rule source and the memory of the factory text come from there |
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
phase 010 ──► option --start ──► three pairs ──► table row ──► old folders removed ──► verification
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|---|---|---|---|
| Option `--start` | Phase 010 | A choice of start | Three pairs |
| Three pairs | Option `--start` | The recipe `code-review` | Table row |
| Table row | Three pairs | The factory finds the new name | Removal |
| Removal | All above | One folder in place of three | Phase 018 |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **List of the tests (T001)** - CRITICAL
2. **The option (T002)** - CRITICAL
3. **The three pairs (T003)** - CRITICAL
4. **Removal (T005)** - CRITICAL
5. **Verification (T006 to T008)** - CRITICAL

No time is given, because nothing of this kind was measured yet.

**Parallel Opportunities**:
- The table row can be changed while the plain texts are written
- Phases 014 to 016 can be built beside this one after phase 010
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|---|---|---|---|
| M1 | A start can be chosen | `npx vitest run tests/recipe-gate.vitest.ts -t start` exits 0 | First |
| M2 | One recipe | `recipe-instantiate.cjs --check` prints `PASS: code-review` | Middle |
| M3 | The old folders are gone | The four test files of T005 exit 0 | Last |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

The decisions stand in `decision-record.md`:
- ADR-001: A pair of files per start
