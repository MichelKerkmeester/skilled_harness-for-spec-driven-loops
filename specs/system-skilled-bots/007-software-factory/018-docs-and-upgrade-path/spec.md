---
title: "Feature Specification: Phase 18: docs-and-upgrade-path"
description: "Brings the guides, catalog, playbook and public copy to the eight bots and tells the owner of an older bot what to do."
trigger_phrases:
  - "docs and upgrade path"
  - "phase 18 docs and upgrade path"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 18: docs-and-upgrade-path

<!-- SPECKIT_LEVEL: 3 -->
---

<!-- ANCHOR:metadata -->
## EXECUTIVE SUMMARY

The documents still offer 17 recipes, and nobody tells the owner of an older bot what changed. After this phase every document names the eight bots, and one table leads from each old name to its new one. The proof is one search for the old names, which finds only the page with that table.

**Key Decisions**: no alias for an old name, one table, no rewrite of history

**Critical Dependencies**: phases 010 to 017, because the names must be final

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
| **Phase** | 18 of 18 |
| **Predecessor** | 017-project-manager-bot |
| **Successor** | None |
| **Handoff Criteria** | A reader finds eight bots and no old name outside the table. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 18 of 18** of the software factory packet. It is one step toward eight bots with a clear job each, in place of 17 recipes.

**Scope Boundary**: Documents, the public copy and the changelog. No behavior changes here.

**Dependencies**:
- Phases 010 to 017: The names must be final

**Deliverables**:
- A reader finds eight bots and no old name outside the table.
- The gallery gate prints eight `PASS` lines and no `FAIL`.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The guides, the catalog, the playbook and several READMEs name the old recipes, 28 documents in all, and so do many tests. A bot in a repository is a copy that never follows its recipe, so an older bot keeps working but nobody tells its owner that its recipe is gone.

### Purpose
Every document names the eight bots, and one table says for each old name what replaces it.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ ls .skilled/skills/system-skilled-bots/assets/recipes | rg -v README | wc -l; rg -l 'factory-(ticket|review|fix|upkeep|standards|parity)|nightly-report|ci-queue-worker|watch-check|commit-reviewer|clickup-code-review|review-then-fix|scheduled-deep-review|deep-loop-sweep|forgotten-promises|meeting-tickets|artifact-hand-off' .skilled/skills/system-skilled-bots --glob '*.md' --glob '!changelog/**' --glob '!app/**' --glob '!node_modules/**' --glob '!assets/recipes/**' --glob '!**/fixtures/**' | wc -l
      17
      28
```

Run on 2026-12-31 at `006cc39c1b1`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Bring the recipe gallery, the README, the guides, the feature catalog and the playbook to the eight names
- Add one table to the user guide: old name, new name and what to do
- Say what an owner of an older bot does: nothing for a plain bot, and a new setup for a factory bot
- Say in the guide that each bot has its own memory, how a fact is confirmed and where the waiting ones are shown
- Prove that the public copy holds the plain bots and none of the factory
- Write the changelog of the version

### Out of Scope
- Aliases for the old names - a bot is a copy, so nothing looks up an old name at run time
- Old changelogs and closed packets - they are history
- Sample names in tests of the app - they are made-up bots and read no recipe

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|---|---|---|
| `B/assets/recipes/README.md` | Modify | The eight bots |
| `B/README.md, USER-GUIDE.md, INSTALL-GUIDE.md, ARCHITECTURE.md` | Modify | Names, starts and the table of old names |
| `B/feature-catalog/, B/manual-testing-playbook/, B/skilled-bot-*/feature-catalog/, B/skilled-bot-*/manual-testing-playbook/` | Modify | Entries and scenarios of the merged bots |
| `B/assets/public-repo/README.md` | Modify | The plain bots only |
| `.skilled/skills/system-deep-loop/README.md, .skilled/skills/system-deep-loop/deep-review/README.md` | Modify | The name `deep-loop` |
| `B/changelog/, B/SKILL.md` | Modify | The next version, with the way over |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/USER-GUIDE.md
.skilled/skills/system-skilled-bots/assets/recipes/README.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | No current document offers an old recipe, apart from the table of old names |
| REQ-002 | The table names all 17 old recipes, each with its new bot or with the guide example |
| REQ-003 | The public copy holds the plain bots and no factory text |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-004 | Every scenario of the playbook names a bot that exists |
| REQ-005 | The guide explains the memory in one short part |
| REQ-006 | The new version has a changelog, and `SKILL.md` names the same number |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A reader finds eight bots and no old name outside the table.
- **SC-002**: The gallery gate prints eight `PASS` lines and no `FAIL`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | Phases 010 to 017 | The names must be final | Build last |
| Risk | The factory settings of an older setup name a removed rule | Low. The factory has not run live | The refusal of phase 015 shows the new form, and the table repeats it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: No code path changes, so no run gets slower.

### Security
- **NFR-S01**: The public copy shows no name and no text of the factory.

### Reliability
- **NFR-R01**: An older bot keeps working without a change, because it is a copy.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## 8. EDGE CASES

- Empty input: does not apply, because this phase reads no input.
- Maximum input: 28 documents name an old recipe today. The list of T001 is the whole work.
- Failure path: a search that still finds an old name keeps the phase open.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|---|---|---|
| Scope | 19/25 | 28 documents, 1 changelog |
| Risk | 5/25 | No change in behavior |
| Research | 3/20 | One search lists the work |
| Multi-Agent | 5/15 | Writer, reviewer and one reader |
| Coordination | 10/15 | Waits for eight phases |
| **Total** | **42/100** | **Level 3** |

The score alone asks for a lower level. The operator asked for Level 3 (Q049 of the parent `decision-record.md`), for more detail and not for more to build.
<!-- /ANCHOR:complexity -->

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| R-001 | An old name stays in a document | L | M | One search over all current documents |
| R-002 | The public copy names a factory bot | M | L | The export test reads its file list |
| R-003 | The guide promises something the build changed | M | M | The writer reads the recipe files and not the plans |

---

## 11. USER STORIES

### US-001: Find the right bot (Priority: P0)

**As a** new user, **I want** eight bots with one line each, **so that** I choose without reading 17 recipes.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

### US-002: Know what to do with my old bot (Priority: P0)

**As a** owner of an older bot, **I want** one row for its old name, **so that** I know whether I have to act.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Decisions**: See `decision-record.md`
