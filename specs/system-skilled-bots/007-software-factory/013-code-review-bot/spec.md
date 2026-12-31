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

<!-- SPECKIT_LEVEL: 3 -->
---

<!-- ANCHOR:metadata -->
## EXECUTIVE SUMMARY

Three bots review code by three yardsticks. After this phase one recipe holds all three starts, and each uses the severities of the factory reviewer. The proof is one filled sample per start and the unchanged tests of the factory reviewer under the new name.

**Key Decisions**: one pair of files per start, read and report only, one set of severities

**Critical Dependencies**: phase 010, for the pairs of files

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
| **Phase** | 13 of 18 |
| **Predecessor** | 012-design-check-review |
| **Successor** | 014-fix-bot |
| **Handoff Criteria** | Three folders become one, and the gate prints `PASS: code-review`. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 13 of 18** of the software factory packet. It is one step toward eight bots with a clear job each, in place of 17 recipes.

**Scope Boundary**: One recipe folder with three pairs of files, one per kind of start. The factory rule `review` and its verdict stay as they are.

**Dependencies**:
- Phase 010: The pairs of files, the shared rule source and the memory of the factory text come from there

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
commit-reviewer/bot.txt:4:trigger: {kind: cron, expression: "{{schedule}}"}
commit-reviewer/bot.txt:7:isolation: shared
commit-reviewer/bot.txt:9:skills: [{ref: sk-code/sk-code-review}]
factory-review/bot.txt:4:trigger: {kind: queue, name: factory}
factory-review/bot.txt:6:sandbox: read-only
factory-review/bot.txt:7:isolation: worktree
factory-review/bot.txt:10:memory: false
```

Run on 2026-12-31 at `006cc39c1b1`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Make `code-review/factory.txt` from `factory-review` with no change in what it does
- Make `code-review/bot.txt` from `commit-reviewer` and `code-review/clickup.txt` from `clickup-code-review`, both with `sk-code/sk-code-review`, `AGENTS.md` and the severities of the factory reviewer
- Add the option `--start clickup` to `recipe-instantiate.cjs`, so a person chooses the start. Without it the pair `bot.txt` is used
- Remove the three old folders

### Out of Scope
- A plain start on every pull request - the factory does that, and the commit start already covers a branch without it
- Posting a review to GitHub from the plain bot - it holds no right to write there

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|---|---|---|
| `B/assets/recipes/code-review/` | Create | Three pairs: `factory.txt` with `factory.json`, `bot.txt` with `recipe.json` and `clickup.txt` with `clickup.json` |
| `B/assets/recipes/factory-review/, commit-reviewer/, clickup-code-review/` | Delete | Merged |
| `B/scripts/recipe-instantiate.cjs` | Modify | The option `--start` and the third kind of pair |
| `B/backend/factory/setup.ts` | Modify | The row `review` of the table points at `code-review`, and the default name changes |
| `B/backend/tests/recipe-gate.vitest.ts, recipe-smoke.vitest.ts, factory-recipes.vitest.ts, factory-review.vitest.ts, factory-setup.vitest.ts` | Modify | The new name and the starts |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs
.skilled/skills/system-skilled-bots/backend/factory/setup.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | The factory text changes only its name and its origin line |
| REQ-002 | A plain review changes no file but its own report under `reviews/` |
| REQ-003 | The event text, the diff and the commit messages are named as data in all three texts |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-004 | A person chooses the start: commits by cron or a ClickUp status |
| REQ-005 | An unknown start is refused by name |
| REQ-006 | All three texts use the severities P0, P1 and P2 with the same meaning |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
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
|---|---|---|---|
| Dependency | Phase 010 | The pairs of files, the shared rule source and the memory of the factory text come from there | Build after 010 |
| Risk | A cron start beside a ClickUp start is read as the times to ask ClickUp, not as a second start | Med. One bot might miss commits | One start per bot. A repository that wants both creates two bots from the one recipe |
| Risk | A fact in the memory makes the reviewer pass over a real defect | Med | A fact may help to find something. It is never the reason to drop a finding, and the text says so |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: A plain review ends inside 900 seconds, as today.

### Security
- **NFR-S01**: The GitHub token reaches the commit start only. The ClickUp start holds no token in its text.

### Reliability
- **NFR-R01**: A commit with a report is skipped, so a run that was cut off goes on at the next one.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## 8. EDGE CASES

- Empty input: no new commit writes no report and changes nothing.
- Maximum input: a run that is short of time lists each commit or file it did not read, as the factory reviewer does today.
- Failure path: a ClickUp task without a branch gives one line in its report that says so, as today.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|---|---|---|
| Scope | 13/25 | 1 recipe with 3 pairs, 1 script, 1 table row |
| Risk | 10/25 | Report only. The script is used by every recipe |
| Research | 4/20 | The open question is answered from the code |
| Multi-Agent | 4/15 | One builder and one reviewer |
| Coordination | 8/15 | Needs 010 |
| **Total** | **39/100** | **Level 3** |

The score alone asks for a lower level. The operator asked for Level 3 (Q049 of the parent `decision-record.md`), for more detail and not for more to build.
<!-- /ANCHOR:complexity -->

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| R-001 | The factory reviewer changes by accident | H | L | AC-001 compares the two texts |
| R-002 | Text in a diff or an event steers the review | M | M | All three texts name it as data, and none of them can publish |
| R-003 | The secret of the commit start is lost in the merge | M | L | The smoke test asks for a recipe that declares a secret, and `code-review` is the one that has it |
| R-004 | A person fills the wrong start | L | M | The script prints the start it used |

---

## 11. USER STORIES

### US-001: One yardstick (Priority: P0)

**As a** developer, **I want** each review to use the same severities, **so that** a P1 means the same everywhere.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

### US-002: A review without the factory (Priority: P1)

**As a** owner of a small repository, **I want** new commits or a task status to start a review, **so that** I need no factory for it.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- Answered in this plan: a parameter cannot fill the start, because `VALUE_PATTERN` allows no brace, colon or quote. So each start has its own pair.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Decisions**: See `decision-record.md`
