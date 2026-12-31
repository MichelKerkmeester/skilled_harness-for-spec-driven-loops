---
title: "Feature Specification: Phase 6: screen-routing-followup"
description: "Screen design prompts reached sk-design, which only measures styles and draws charts and diagrams. This phase routes them to sk-code and gives sk-code-frontend the guidance they need."
trigger_phrases:
  - "screen routing followup"
  - "phase 6 screen routing followup"
  - "screen design routing"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: screen-routing-followup

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-22 |
| **Branch** | `worktrees/791-sk-design-screen-routing` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 6 |
| **Predecessor** | 005-advisor-negation-and-routing |
| **Successor** | None |
| **Handoff Criteria** | Every acceptance criterion is Met and `validate.sh --strict` prints RESULT: PASSED |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the deprecate-fundamentals specification.

**Scope Boundary**: advisor vocabulary of the sk-design and sk-code hubs, the advisor gold rows for screen design, and guidance text in `sk-code-frontend` with a pointer from `sk-design-md-generator`. No scorer code changes and no file moves.

**Dependencies**:
- Phase 2 retired the fundamentals mode, so screen design has no mode in sk-design.
- Phase 5 left the advisor negation and borderline routes in place.

**Deliverables**:
- Screen and mockup prompts route to sk-code.
- Chart, flowchart and style reference prompts keep routing to sk-design.
- A concept-screen procedure and condensed register and distinctiveness rules in `sk-code-frontend`.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Prompts such as "Design the title page screen for a media app" reached sk-design, which only does style extraction, charts and diagrams. Screen design belongs to sk-code and its `sk-code-frontend` surface. The cause was the bare word `design` in the scored `<!-- Keywords: -->` comment of `sk-design/SKILL.md`, which gave every prompt containing "design" a 0.7 explicit score for sk-design. sk-code declared only a few exact screen phrases, so one extra word in a prompt sent it to the wrong hub. `sk-code-frontend` also had no procedure for work where the mockup is the deliverable.

### Purpose
A request to design a screen reaches sk-code, and `sk-code-frontend` holds the procedure and the judgment rules that request needs.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
python3 scratch replay (26 prompts) before this phase: 13 / 26
10 screen prompts with no sk-code top result, for example "Design a profile page with viewing stats" -> sk-design 0.82
4 non-screen "design" prompts, for example "design an API for playback history" -> sk-design 0.82
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Drop the bare `design` keyword from the sk-design keyword comment and correct the rule that said the comment is not scored.
- Remove sk-design intent signals and the `anti-slop` domain that only served the retired fundamentals mode, and keep "design token vocabulary" because the extraction mode still serves it.
- Add multi-word screen and mockup phrases to the sk-code `code-frontend-visual` class, the hub `ROUTER.md` intent signals, the frontend `ROUTER.md` copy and the graph metadata, then mirror the six concept-screen terms.
- Add chart and diagram phrases to sk-design so real chart requests keep their route without the bare keyword.
- Change the advisor gold row `fresh-skill-07` to sk-code and add regression rows in both directions.
- In `sk-code-frontend`, add a concept-screen procedure (H37), a register decision (H38) and a distinctiveness rule (H39), with a pointer from the md-generator design-knowledge files.
- Version bumps, changelogs and regenerated derived files for both hubs.

### Out of Scope
- Advisor scorer code - the fix is vocabulary only.
- Renaming sk-design - the explicit lane never matches the bare hub word, so a rename gains nothing.
- Retiring any sk-design mode - not requested.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/sk-design/SKILL.md` | Modify | Keyword comment and the scored-vocabulary rule |
| `.skilled/skills/sk-design/graph-metadata.json` | Modify | Remove stale signals, add chart and diagram phrases and `/design:extract` |
| `.skilled/skills/sk-code/graph-metadata.json` | Modify | Screen and mockup intent signals, carried by the generator |
| `.skilled/skills/sk-code/hub-router.json` | Modify | `code-frontend-visual` phrases |
| `.skilled/skills/sk-code/ROUTER.md` | Modify | Hub copy of the frontend intent signals |
| `.skilled/skills/sk-code/sk-code-frontend/ROUTER.md` | Modify | Screen phrases in the surface copy, plus concept-screen terms |
| `.skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md` | Modify | Rules H37, H38 and H39 |
| `.skilled/skills/sk-design/sk-design-md-generator/references/design-knowledge/` | Modify | Pointers to H38 and H39 |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/behaviour-fresh-prompts.jsonl` | Modify | Gold row `fresh-skill-07` |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/fixtures/gate2-golden-prompts.jsonl` | Modify | Four regression rows |
| `.skilled/skills/sk-design/changelog/v3.0.4.0.md`, `sk-code/changelog/v3.12.14.0.md` | Create | Hub changelogs |
| compiled routing manifests for sk-code and sk-design | Regenerate | Both copies |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-design/SKILL.md
.skilled/skills/sk-code/hub-router.json
.skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The bare word `design` is absent from the sk-design keyword comment, and `SKILL.md` states that the comment is scored and `description.json` is not |
| REQ-002 | The 26-prompt replay keeps all 10 sk-design rows correct, sends at most one of the 4 non-screen rows to sk-design, recorded as a known limitation, and sends most screen rows to sk-code |
| REQ-003 | Every compiled-routing and drift check of `routing-registry-drift.yml` that runs locally passes, and `verify-router-sync.cjs` reports 5 of 5 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | sk-code carries multi-word screen and mockup phrases and no bare generic word as a signal |
| REQ-005 | The gold row `fresh-skill-07` expects sk-code and the golden fixture holds regression rows in both directions |
| REQ-006 | `web-visual-hierarchy.md` holds a concept-screen procedure (H37), a register rule (H38) and a distinctiveness rule (H39), and the md-generator design-knowledge files point to them |
| REQ-007 | Both hubs and both surfaces carry a version bump and a changelog entry |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The replay prints 24 of 26 or better, with every sk-design row correct.
- **SC-002**: `validate.sh specs/sk-design/hub-and-global/021-deprecate-fundamentals/006-screen-routing-followup --strict` prints RESULT: PASSED.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Advisor daemon scores the checkout it is started from | Low | The replay prints `workspaceRoot` in the raw output and a vocabulary edit changed the replay result |
| Risk | Phrases such as "settings page" also catch implementation prompts | Low | Both land on sk-code, which owns that work |
| Risk | Removing `design` leaves the shared lexical lane as the only sk-design signal for some prompts | Med | Six chart and diagram phrases keep real requests on the hub, and replay rows prove it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: N/A - vocabulary only, no scorer code changes.

### Security
- **NFR-S01**: N/A - no input handling changes.

### Reliability
- **NFR-R01**: Compiled routing stays fresh for every hub, as `compiled-route-guard.cjs` reports.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: N/A, a prompt with no matching phrase falls back to the lexical lane as before.
- Maximum input: a long prompt that names both a screen and a chart scores both hubs, and the higher explicit score wins.
- Failure path: a prompt that names a screen only by a custom name, such as "the title page", can still miss. The replay lists it.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | About 20 files, mostly vocabulary and docs |
| Risk | 10/25 | Routing of two hubs, reversible by one revert and a re-mint |
| Research | 8/20 | Scorer lanes read to design phrases that generalise |
| **Total** | **30/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocking. Two replay prompts still miss and the cause is recorded in `implementation-summary.md`.
<!-- /ANCHOR:questions -->

---
