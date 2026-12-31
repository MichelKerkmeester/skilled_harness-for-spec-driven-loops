---
title: "Implementation Plan: Phase 18: docs-and-upgrade-path"
description: "How this phase is built: documents follow the code."
trigger_phrases:
  - "docs and upgrade path plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 18: docs-and-upgrade-path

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
Brings the guides, catalog, playbook and public copy to the eight bots and tells the owner of an older bot what to do.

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
Documents follow the code.

### Key Components
- **The table of old names**: the only place that tells the owner of an older bot what changed

Each line names the component and why it is needed.

### Data Flow
The recipes are the source. The gallery follows them, and the guides, catalog and playbook link to the gallery.

### Interfaces

| Where | Today | Change |
|---|---|---|
| `B/assets/recipes/README.md` | A list of 17 recipes | Eight bots, each with its starts |
| `B/USER-GUIDE.md` | Names old recipes in its examples | The table of old names, the part on memory and the new examples |
| `B/assets/public-repo/README.md` | Names plain recipes | The five plain bots |
| `public-export.mjs` | Rule for the factory pairs from phase 010 | No change. Its result is tested once more |
| Tests that name old recipes | Moved by phases 010 to 017 | No change here |

### The Table of Old Names

| Old name | New name | What the owner does |
|----------|----------|---------------------|
| `factory-ticket` | `ticket` | Run the factory setup again |
| `factory-parity` | `design-check` | Run the factory setup again |
| `factory-review` | `code-review` | Run the factory setup again |
| `factory-fix` | `fix` | Run the factory setup again |
| `factory-upkeep` | `upkeep` | Run the factory setup again |
| `factory-standards` | `upkeep`, chore `coding-rules` | Change the profile, then run the factory setup again |
| `commit-reviewer` | `code-review` | Nothing |
| `clickup-code-review` | `code-review`, start `clickup` | Nothing |
| `review-then-fix` | `fix` | Nothing. A new bot adds the quality gate |
| `scheduled-deep-review` | `deep-loop`, mode `review` | Nothing |
| `deep-loop-sweep` | `deep-loop`, mode `research` | Nothing. A new bot names its executor |
| `forgotten-promises` | `follow-ups` | Nothing |
| `meeting-tickets` | `follow-ups` | Nothing. It now reads subfolders too |
| `nightly-report` | `project-manager` | Nothing |
| `ci-queue-worker` | `project-manager` | Nothing |
| `watch-check` | `project-manager` | Nothing. `bots watch check` stays |
| `artifact-hand-off` | the example in the guide | Nothing |

Nothing means that the bot is a copy and keeps working as it is. An older factory bot also keeps its memory off until its setup is run again.

### Kept Small
A new test must fail for one real reason that no current test catches. The builder and the reviewer both name what can be left out before the change lands.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup measures what the plan still assumes, Implementation makes the change file by file and Verification runs the suite once and closes the papers.

### Order of the Edits
1. The list of documents.
2. The gallery, because every other document links to it.
3. The guides, with the table.
4. The catalog and the playbook.
5. The public copy and the changelog.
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
| search | The old names over all current documents | Only the user guide |
| search | The rows of the table | 17 |
| `public-export` | The recipes of the public copy | Five plain bots and no factory file |
| `recipe-gate` | The whole gallery | Eight PASS lines |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phases 010 to 017 | Internal | Open | The names must be final |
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
phases 010 to 017 ──► list ──► gallery ──► guides ──► catalog + playbook ──► public copy ──► changelog ──► verification
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|---|---|---|---|
| List | Phases 010 to 017 | The documents to change | Gallery |
| Gallery | List | The eight names | Guides |
| Guides | Gallery | The table and the part on memory | Catalog and playbook |
| Catalog and playbook | Guides | Entries of the eight bots | Changelog |
| Changelog | All above | The version | None |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **List (T001)** - CRITICAL
2. **Gallery and guides (T002)** - CRITICAL
3. **Catalog and playbook (T003)** - CRITICAL
4. **Changelog (T005)** - CRITICAL
5. **Verification (T006 to T008)** - CRITICAL

No time is given, because nothing of this kind was measured yet.

**Parallel Opportunities**:
- The catalog and the playbook touch different folders
- The public copy can be checked as soon as the gallery stands
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|---|---|---|---|
| M1 | The gallery and the guides name eight bots | The search of the measured block prints 1 | First |
| M2 | The public copy is clean | `npx vitest run tests/public-export.vitest.ts` exits 0 | Middle |
| M3 | The version is written down | The newest changelog and `SKILL.md` hold one number | Last |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

The decisions stand in `decision-record.md`:
- ADR-001: No alias for an old name
