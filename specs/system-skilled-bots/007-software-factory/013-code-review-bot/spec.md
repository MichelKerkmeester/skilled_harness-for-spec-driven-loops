---
title: "Feature Specification: Phase 13: code-review-bot"
description: "Merges factory-review, commit-reviewer and clickup-code-review into one code-review bot that reads and reports only."
trigger_phrases:
  - "code review bot"
  - "phase 13 code review bot"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 13: code-review-bot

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
| **Phase** | 13 of 18 |
| **Predecessor** | 012-design-check-review |
| **Successor** | 014-fix-bot |
| **Handoff Criteria** | Three folders become one, and the gate prints `PASS: code-review`. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 13 of 18** of the software factory packet. It is one step toward eight bots with a clear job each, in place of 17 recipes.

**Scope Boundary**: One recipe folder with two texts. The factory rule `review` and its verdict stay as they are.

**Dependencies**:
- Phase 010: Two texts under one name and the shared rule source come from there

**Deliverables**:
- Three folders become one, and the gate prints `PASS: code-review`.
- The tests of the factory reviewer pass unchanged but for the name.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Three bots review code by three yardsticks. `factory-review` gets the review rules as files, `commit-reviewer` loads the review skill and `clickup-code-review` loads neither. The two plain ones can also write files in their working folder.

### Purpose
One bot reviews a commit, a pull request or a ClickUp task by the same rules as the builders.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n '^(trigger|sandbox|isolation|skills|memory)' .skilled/skills/system-skilled-bots/assets/recipes/factory-review/bot.txt .skilled/skills/system-skilled-bots/assets/recipes/commit-reviewer/bot.txt .skilled/skills/system-skilled-bots/assets/recipes/clickup-code-review/bot.txt | sed 's|^.*recipes/||'
clickup-code-review/bot.txt:4:trigger: {kind: event, source: clickup, events: [taskStatusUpdated], field: {path: history_items.0.after.status, equals: "{{review_status}}"}}
clickup-code-review/bot.txt:7:isolation: worktree
factory-review/bot.txt:4:trigger: {kind: queue, name: factory}
factory-review/bot.txt:6:sandbox: read-only
factory-review/bot.txt:7:isolation: worktree
factory-review/bot.txt:10:memory: false
commit-reviewer/bot.txt:4:trigger: {kind: cron, expression: "{{schedule}}"}
commit-reviewer/bot.txt:7:isolation: shared
commit-reviewer/bot.txt:9:skills: [{ref: sk-code/sk-code-review}]
```

Run on 2026-12-31 at `21feade5258`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Make `code-review/factory.txt` from `factory-review` with no change in what it does
- Make `code-review/bot.txt` from the two plain reviewers, with `sk-code/sk-code-review`, `AGENTS.md` and the severities of the factory reviewer
- Let the person choose the start: new commits on a branch by cron or a ClickUp status
- Remove the three old folders

### Out of Scope
- A plain start on every pull request - the factory does that, and the commit start already covers a branch without it
- Posting a review to GitHub from the plain bot - it holds no right to write there

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `B/assets/recipes/code-review/` | Create | `factory.txt`, `bot.txt` and `recipe.json` from the three old folders |
| `B/assets/recipes/factory-review/, commit-reviewer/, clickup-code-review/` | Delete | Merged |
| `B/scripts/recipe-instantiate.cjs` | Modify | Only if T002 shows that a parameter cannot fill the start |
| `B/backend/factory/setup.ts` | Modify | The new default name |
| `B/backend/tests/recipe-gate.vitest.ts, recipe-smoke.vitest.ts, factory-recipes.vitest.ts, factory-review.vitest.ts` | Modify | The new name and the two starts |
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
| REQ-002 | The plain bot changes no file but its own report under `reviews/` | The recipe test finds that rule, and a smoke run leaves one report and no other change |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | The plain bot can start on a cron or on a ClickUp status | The gallery gate fills and passes one sample per start |
| REQ-004 | The event text, the diff and the commit messages are named as data in both texts | The recipe test finds the sentence in both texts |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Three folders become one, and the gate prints `PASS: code-review`.
- **SC-002**: The tests of the factory reviewer pass unchanged but for the name.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 010 | Two texts under one name and the shared rule source come from there | Build after 010 |
| Risk | A cron start beside a ClickUp start is read as the times to ask ClickUp, not as a second start | Med. One bot might miss commits | Offer one start per bot. A repository that wants both creates two bots from the one recipe |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
