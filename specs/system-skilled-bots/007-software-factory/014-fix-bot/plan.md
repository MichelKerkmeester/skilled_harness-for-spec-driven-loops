---
title: "Implementation Plan: Phase 14: fix-bot"
description: "How this phase is built: one recipe, two pairs."
trigger_phrases:
  - "fix bot plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 14: fix-bot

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
Merges factory-fix and review-then-fix into one fix bot that works by sk-code, AGENTS.md and the quality gate in both starts.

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
One recipe, two pairs.

### Key Components
- **The pair `factory`**: the repair of an open pull request
- **The pair `bot`**: the repair of a folder after a question
- **The postcheck**: today nothing but the bot itself checks the plain repair

Each line names the component and why it is needed.

### Data Flow
The factory start reads a job file and ends with a result line. The plain start reviews, parks one question, repairs after a yes and is then checked by its postcheck.

### Interfaces

| Where | Today | Change |
|---|---|---|
| `postcheck` in the head of a bot | `runPrecheck` runs it on the host in the work folder. It has 60 seconds, and only exit 0 passes | Used as it is by `fix/bot.txt` |
| `quality-gate.cjs` | Exit 0 to 4, 120 seconds a check | Used as it is, with `--worktree`, `--timeout 50` and `--only` |
| `refuseUnlocked` in `setup.ts` | Refuses a pre- or postcheck in a factory text | No change. The factory pair has none, because phase 010 runs the gate there |
| `RECIPE_OF_RULE` in `setup.ts` | `fix` points at `factory-fix` | `fix` points at `fix` |

### The Postcheck
```bash
test -z "$(git status --porcelain -- .skilled/skills/sk-code)" || exit 1
node .skilled/skills/sk-code/sk-code-quality/scripts/quality-gate.cjs --worktree --timeout 50 \
  --only conflict-markers,secrets,syntax-json,syntax-cjs,syntax-node,syntax-python,syntax-shell,comment-hygiene
code=$?; [ "$code" = 2 ] || [ "$code" = 4 ] || exit "$code"
```
In the recipe it stands on one line. Measured on 2026-12-31: with `--only` and the built-in ids the gate started no command that the change had added to the config.

### Who Checks What
1. The bot runs the tests and the whole quality gate itself, inside its sandbox, and says what it ran.
2. The runner runs the postcheck above. It proves less, but the bot cannot influence it.
3. The text tells the bot to make no commit, because `--worktree` sees uncommitted changes only.

### Words a Person Sees

| Word | Meaning |
|---|---|
| `postcheck-failed` | The gate ended with 1 or 3, ran out of time, or the change touched `.skilled/skills/sk-code`. The word exists today |

### Kept Small
A new test must fail for one real reason that no current test catches. The builder and the reviewer both name what can be left out before the change lands.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup measures what the plan still assumes, Implementation makes the change file by file and Verification runs the suite once and closes the papers.

### Order of the Edits
1. The measurement of the postcheck, because the recipe depends on it.
2. The two pairs.
3. The row in the table.
4. The old folders go last.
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
| `recipe-smoke` | A problem found | One question and an unchanged folder |
| `recipe-smoke` | A yes, then a repair with a conflict marker | `postcheck-failed` |
| `recipe-smoke` | A yes, then a config with a command of its own | The marker file of that command does not exist |
| `recipe-smoke` | A change in text files only | Done, although the gate had nothing to check |
| `factory-recipes` | The old and the new factory text | Only the name and origin line differ |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 010 | Internal | Open | The pairs of files and the memory of the factory text come from there |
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
phase 010 ──► measure the postcheck ──► two pairs ──► table row ──► old folders removed ──► verification
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|---|---|---|---|
| Measured postcheck | Phase 010 | A command that passes good work | Two pairs |
| Two pairs | Measured postcheck | The recipe `fix` | Table row |
| Table row | Two pairs | The factory finds the new name | Removal |
| Removal | All above | One folder in place of two | Phase 018 |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **Measure the postcheck (T002)** - CRITICAL
2. **The two pairs (T003)** - CRITICAL
3. **Removal (T005)** - CRITICAL
4. **Verification (T006 to T008)** - CRITICAL

No time is given, because nothing of this kind was measured yet.

**Parallel Opportunities**:
- The table row can be changed while the plain text is written
- Phases 013, 015 and 016 can be built beside this one after phase 010
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|---|---|---|---|
| M1 | The postcheck is measured | `scratch/postcheck.md` holds six rows | First |
| M2 | One recipe | `recipe-instantiate.cjs --check` prints `PASS: fix` | Middle |
| M3 | The old folders are gone | The four test files of T005 exit 0 | Last |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

The decisions stand in `decision-record.md`:
- ADR-001: The postcheck starts built-in checks only
