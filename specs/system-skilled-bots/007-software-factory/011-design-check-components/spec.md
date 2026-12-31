---
title: "Feature Specification: Phase 11: design-check-components"
description: "Renames the parity bot to design-check and adds a check of parent components over the whole codebase with three results: allowed, justified or not allowed."
trigger_phrases:
  - "design check components"
  - "phase 11 design check components"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 11: design-check-components

<!-- SPECKIT_LEVEL: 3 -->
---

<!-- ANCHOR:metadata -->
## EXECUTIVE SUMMARY

Nobody looks for restyled or copied components outside the pages in the design map. After this phase `design-check` reads the whole codebase in small parts and gives each override one of four results, and the program checks the proof behind it. The proof is ten prepared cases with a known right result and a run with false proof that ends as `unclear`.

**Key Decisions**: the check reports and repairs nothing, a result without proof becomes `unclear`, an open question stands in the report and holds no bot

**Critical Dependencies**: phase 010, for the pair of factory files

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
| **Phase** | 11 of 18 |
| **Predecessor** | 010-builder-rules-and-gate |
| **Successor** | 012-design-check-review |
| **Handoff Criteria** | The four results are parsed strictly and no result with false proof is shown as sure. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 11 of 18** of the software factory packet. It is one step toward eight bots with a clear job each, in place of 17 recipes.

**Scope Boundary**: The rename and one new, report-only kind of check. The measured Figma comparison and its three repair rounds stay as phase 008 built them.

**Dependencies**:
- Phase 010: The rename needs `factory.txt`
- The first repository and its Figma file: The live proof and the tolerances of phase 008 wait for them

**Deliverables**:
- The four results are parsed strictly and no result with false proof is shown as sure.
- The comparison of phase 008 passes its tests under the new bot name.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The parity bot finds copies and restyled components only on pages that stand in the design map, and only for what a branch changed. Nobody looks at the rest of the codebase, and a restyled component on an unmapped page stays unseen. The map already holds accepted differences, each with a reason, a person and a date, but it has no place for an override that is allowed outside a mapped page.

### Purpose
Tell for every override of a parent component whether it is allowed, justified by the design or not allowed, with proof a program has checked.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -A 6 'export interface AcceptedDeviation' .skilled/skills/system-skilled-bots/backend/factory/design-map.ts; rg -n 'components' .skilled/skills/system-skilled-bots/scripts/factory.cjs | head -3
56:export interface AcceptedDeviation {
57-  part: string;
58-  property: string;
59-  why: string;
60-  by: string;
61-  on: string;
62-}
21://   node factory.cjs parity <entry|link|components> --branch <name> [--repo <checkout>] [--json]
59:  '  parity components --branch <name>',
60:  '                    the same for the use of the approved components on every entry of the design map',
```

Run on 2026-12-31 at `006cc39c1b1`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Rename `factory-parity` to `design-check`, keep `parity` as the internal rule name and keep the comparison as it is
- Add the check `components`, which reads at most 40 source files a run: first the files that changed, then a rotation over the rest
- Give each override one result: `allowed` with the exact sentence of a written rule or an entry in the list, `justified` with the design node, `not-allowed` with the parent to use or `unclear` with a question
- Add the optional list `overrides` to `bots/design-map.json` with component, path, reason, person and date
- Let the program check each cited sentence, file, line and design node before a result is shown

### Out of Scope
- Repair of a component finding outside the measured comparison - the operator asked for a result per override, and repair stays with measured differences
- A bot that writes the list of allowed overrides - a bot that can permit its own exception checks nothing
- A parked question - an open question holds every other bot of that repository, so an unclear override is a question in the report

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|---|---|---|
| `B/assets/recipes/design-check/` | Rename | From `factory-parity/`, with `factory.txt`, `factory.json` and one part per kind of check |
| `B/backend/factory/design-map.ts` | Modify | Parse the optional list `overrides` |
| `B/backend/factory/rules/components.ts` | Create | Choice of files, parser and check of the cited proof. No current rule file judges unmapped code |
| `B/backend/factory/setup.ts` | Modify | The row `parity` of the table points at `design-check` |
| `B/backend/factory/feeder.ts, records.ts, factory-state.ts` | Modify | The kind of check, its item and the place in the rotation |
| `B/backend/factory/person-verbs.ts, B/scripts/factory.cjs` | Modify | `parity overrides` starts one check by hand, beside the existing `parity components` |
| `B/backend/factory/parity-report.ts` | Modify | The table of overrides and the questions in the local page |
| `B/backend/tests/factory-components.vitest.ts` | Create | Results, false proof and the rotation |
| `B/backend/tests/factory-parity-rule.vitest.ts, factory-profile.vitest.ts, recipe-gate.vitest.ts` | Modify | The new name |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/backend/factory/design-map.ts
.skilled/skills/system-skilled-bots/backend/factory/component-use.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | Every override in the answer has exactly one of the results `allowed`, `justified`, `not-allowed` and `unclear` |
| REQ-002 | `allowed` needs a sentence that stands in the named rule file or an entry of `overrides` for that component and path |
| REQ-003 | `justified` needs a design node of the frozen design in the map. Without a design the result is `unclear` |
| REQ-004 | This check publishes nothing. A run that edits a file ends as `report-only-edit` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-005 | Each `unclear` override shows one question and the line a person adds to `overrides` to allow it |
| REQ-006 | A run reads at most 40 files and the report says how many of all files were seen so far |
| REQ-007 | The bot reads and writes only its own memory, and a fact never counts as proof for a result |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The four results are parsed strictly and no result with false proof is shown as sure.
- **SC-002**: The comparison of phase 008 passes its tests under the new bot name.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | Phase 010 | The rename needs `factory.txt` | Build after 010 |
| Dependency | The first repository and its Figma file | The live proof and the tolerances of phase 008 wait for them | Prove the code with made-up projects first |
| Risk | The bot reads code and guesses which component is the parent | High. A wrong parent gives false findings | A parent is a component the map names, or one the repository's own `sk-code` or component folder rule names. Anything else is `unclear` |
| Risk | A wrapper with its own style looks like an override | Med | The body tells the two apart, and ten prepared cases measure it before the first real report |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: One check reads at most 40 files and is one run.

### Security
- **NFR-S01**: A run that edits a file publishes nothing. Text of code files is data.

### Reliability
- **NFR-R01**: The place in the rotation is saved only after an answer was read, so a failed run is repeated with the same files.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## 8. EDGE CASES

- Empty input: a map without components and a repository without a component rule ends as `no-components`, with one line on how to add them.
- Maximum input: 40 files a run. The rest waits for the next run and the report says so.
- Failure path: a rule file or map that cannot be read ends the check with its name, never with an empty report.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|---|---|---|
| Scope | 17/25 | 6 code files, 1 new module, 1 recipe |
| Risk | 12/25 | Report only, no publish path |
| Research | 12/20 | Which forms an override takes is measured first |
| Multi-Agent | 4/15 | One builder and one reviewer |
| Coordination | 8/15 | Needs 010, and 012 builds on it |
| **Total** | **53/100** | **Level 3** |

The score alone asks for a lower level. The operator asked for Level 3 (Q049 of the parent `decision-record.md`), for more detail and not for more to build.
<!-- /ANCHOR:complexity -->

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| R-001 | The bot picks the wrong parent component | H | M | A parent comes from the map or from a written rule. Anything else is `unclear` |
| R-002 | A wrapper with its own style is called an override | M | M | Ten prepared cases, two of them wrappers |
| R-003 | The bot cites a rule that does not exist | H | M | The program looks for the exact sentence in the named file |
| R-004 | The report is too long to read | M | M | `not-allowed` first, then the questions, then counts for the rest |

---

## 11. USER STORIES

### US-001: Know which overrides are wrong (Priority: P0)

**As a** designer, **I want** a list of overrides that break the parent component without a reason, **so that** I can have them put right.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

### US-002: Allow one on purpose (Priority: P1)

**As a** operator, **I want** a ready line for the list of permissions with each open question, **so that** an accepted override is not reported again.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- On which repository and Figma file is this bot tried first? The operator decides. It is the same question as in phase 008.
- How often is a result right? The ten prepared cases measure it.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Decisions**: See `decision-record.md`
