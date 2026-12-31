---
title: "Implementation Plan: Phase 11: design-check-components"
description: "How this phase is built: bot reads, program proves."
trigger_phrases:
  - "design check components plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 11: design-check-components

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
Renames the parity bot to design-check and adds a check of parent components over the whole codebase with three results: allowed, justified or not allowed.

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
Bot reads, program proves.

### Key Components
- **`rules/components.ts`**: the current check judges only mapped pages on a running site
- **The list `overrides`**: today a permission outside a mapped page can be written down nowhere

Each line names the component and why it is needed.

### Data Flow
The program picks files and hands over the components, the list and the rules. The bot answers with one JSON block. The program checks each proof and builds the report.

### Interfaces

| Where | Today | Change |
|---|---|---|
| `parseDesignMap` in `design-map.ts` | Reads `version` and `entries` | Reads the optional list `overrides` with `component`, `path`, `why`, `by` and `on`. It uses the day pattern of `AcceptedDeviation` |
| `rules/components.ts`, new | No rule judges code outside mapped pages | `chooseFiles`, `parseComponentAnswer`, `checkProof` and `recordComponentCheck` |
| `design-map.ts` and `component-use.ts` | `approvedComponents`, `isUnder` and the endings `.tsx`, `.jsx`, `.vue` and `.svelte` | Used as they are |
| `rules/standards.ts` | `chooseStandardsCheck` and `recordStandardsCheck` keep a rotation in one state file | The same form for the 40 files. No shared helper, because two uses are no pattern yet |
| `askParity` in `person-verbs.ts` | Writes a request file for one check | A request of the kind `components`, started with `factory.cjs parity overrides` |
| `buildParityPage` in `parity-report.ts` | Shows measured differences | One more part with the results and the questions |

### The Answer of the Bot
One JSON block with the list `overrides`. Each entry holds `component`, `parent`, `path`, `line`, `form`, `result` and `proof`.

| Result | Proof the program checks | Without that proof |
|--------|--------------------------|--------------------|
| `allowed` | `ruleFile` and `ruleText`, found word for word, or an entry of `overrides` for that component and path | `unclear` |
| `justified` | `entry` and `node` of the frozen design in the map | `unclear` |
| `not-allowed` | `parent` is a component the map or a written rule names, and `path` and `line` exist | `unclear` |
| `unclear` | `question` in one sentence | `finding-invalid` for the whole answer |

### Which Files
Files that changed on the base since the last check come first. The rest follows in path order from the saved place. The state file holds the last commit, the place and the count of files seen.

### Words a Person Sees

| Word | Meaning |
|---|---|
| `no-components` | The map names no component and no written rule does. The detail holds one example entry |
| `finding-invalid` | The block does not parse, holds a fifth result or misses a field |
| `report-only-edit` | The run changed a file. Nothing is published |
| `design-map-unreadable` | The map does not parse, as in phase 008 |

### Kept Small
A new test must fail for one real reason that no current test catches. The builder and the reviewer both name what can be left out before the change lands.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup measures what the plan still assumes, Implementation makes the change file by file and Verification runs the suite once and closes the papers.

### Order of the Edits
1. The rename alone, with the tests of phase 008 under the new name.
2. The list `overrides`, because the proof check reads it.
3. `rules/components.ts` with its test file.
4. The feeder and the state of the rotation.
5. The report and the command.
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
| `factory-components` | A fifth result word | `finding-invalid` and no report |
| `factory-components` | A sentence the rule file does not hold | `unclear` |
| `factory-components` | 100 files and three checks | 100 of 100 seen, none twice |
| `factory-components` | A run that changed a file | `report-only-edit` and no job |
| `factory-parity-rule` | The comparison of phase 008 | As before, under the new name |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 010 | Internal | Open | The rename needs `factory.txt` |
| The first repository and its Figma file | Internal | Open | The live proof and the tolerances of phase 008 wait for them |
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
phase 010 ──► rename ──► overrides list ──► rules/components.ts ──┬──► feeder + rotation ──┐
                                                                 └──► report + command ───┴──► verification
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|---|---|---|---|
| Rename | Phase 010 | The bot `design-check` | Everything else |
| List `overrides` | Rename | Written permissions | Proof check |
| `rules/components.ts` | List `overrides` | Results with checked proof | Feeder, report |
| Feeder and rotation | `rules/components.ts` | A check that starts | Live proof |
| Report and command | `rules/components.ts` | A page a person reads | Phase 012 |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **Forms and prepared cases (T001, T002)** - CRITICAL
2. **Rename (T003)** - CRITICAL
3. **The list (T004)** - CRITICAL
4. **The rule module (T005)** - CRITICAL
5. **Report and command (T006, T007)** - CRITICAL
6. **Verification (T008 to T011)** - CRITICAL

No time is given, because nothing of this kind was measured yet.

**Parallel Opportunities**:
- The report can be built with a made-up result while the rotation is written
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|---|---|---|---|
| M1 | The old check under its new name | `recipe-instantiate.cjs --check` prints `PASS: design-check` | First |
| M2 | Results with checked proof | `npx vitest run tests/factory-components.vitest.ts` exits 0 | Middle |
| M3 | A person can start it | `npx vitest run tests/factory-verbs.vitest.ts` exits 0 | Last |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

The decisions stand in `decision-record.md`:
- ADR-001: The program checks the proof
- ADR-002: Report only, with questions in the report
