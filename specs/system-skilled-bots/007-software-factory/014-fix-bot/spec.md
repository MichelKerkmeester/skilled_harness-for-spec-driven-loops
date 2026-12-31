---
title: "Feature Specification: Phase 14: fix-bot"
description: "Merges factory-fix and review-then-fix into one fix bot that works by sk-code, AGENTS.md and the quality gate in both starts."
trigger_phrases:
  - "fix bot"
  - "phase 14 fix bot"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 14: fix-bot

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-31 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 14 of 18 |
| **Predecessor** | 013-code-review-bot |
| **Successor** | 015-upkeep-bot |
| **Handoff Criteria** | Two folders become one, and the gate prints `PASS: fix`. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 14 of 18** of the software factory packet. It is one step toward eight bots with a clear job each, in place of 17 recipes.

**Scope Boundary**: One recipe folder with two texts. The factory rule `fix` stays as it is.

**Dependencies**:
- Phase 010: Two texts under one name come from there

**Deliverables**:
- Two folders become one, and the gate prints `PASS: fix`.
- No bot that changes code is left without the quality gate.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`review-then-fix` changes code but loads only the review part of `sk-code`. It names neither `AGENTS.md` nor the quality gate, so it breaks the rule for bots that change code. `factory-fix` follows all three.

### Purpose
One bot repairs a pull request through the factory or a folder by hand, under the same rules.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ for f in factory-fix review-then-fix; do echo "$f AGENTS.md: $(rg -c 'AGENTS.md' .skilled/skills/system-skilled-bots/assets/recipes/$f/bot.txt || echo 0), quality-gate: $(rg -c 'quality-gate' .skilled/skills/system-skilled-bots/assets/recipes/$f/bot.txt || echo 0)"; done
factory-fix AGENTS.md: 2, quality-gate: 1
review-then-fix AGENTS.md: 0, quality-gate: 0
```

Run on 2026-12-31 at `21feade5258`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Make `fix/factory.txt` from `factory-fix` with no change in what it does
- Make `fix/bot.txt` from `review-then-fix`: review a folder, ask, then repair only what was approved
- Give `bot.txt` the skills `sk-code` and `sk-code/sk-code-quality`, the rules of `AGENTS.md` and the rules on tests
- Run the gate as its `postcheck`, so the runner checks it and not the bot

### Out of Scope
- A pull request from the plain bot - its work stays in its own work folder, as today
- More than one round of questions - the answer covers the listed repairs only

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `B/assets/recipes/fix/` | Create | `factory.txt`, `bot.txt` and `recipe.json` from the two old folders |
| `B/assets/recipes/factory-fix/, review-then-fix/` | Delete | Merged |
| `B/backend/factory/setup.ts` | Modify | The new default name |
| `B/backend/tests/recipe-gate.vitest.ts, recipe-smoke.vitest.ts, factory-recipes.vitest.ts, factory-fix-rule.vitest.ts` | Modify | The new name and the postcheck |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/assets/recipes/README.md
.skilled/skills/system-skilled-bots/backend/factory/setup.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The factory text changes only its name, its origin line and the rule source of phase 010 | A diff of the old and the new text shows only those lines |
| REQ-002 | The plain bot changes nothing before a yes and only what it listed after it | The smoke run parks a question and its folder is unchanged |
| REQ-003 | A failed quality gate ends the plain run as `postcheck-failed` | A smoke run with a gate blocker ends with that word |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | Both texts load `sk-code`, `AGENTS.md` and the gate and forbid loosening a test | The recipe test finds all four in both texts |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Two folders become one, and the gate prints `PASS: fix`.
- **SC-002**: No bot that changes code is left without the quality gate.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 010 | Two texts under one name come from there | Build after 010 |
| Risk | A postcheck accepts only exit 0, while gate exits 2 and 4 count as passed | High. Good work would end as failed | T002 measures it. The command turns 2 and 4 into 0 and prints what 4 could not prove |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
