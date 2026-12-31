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

<!-- SPECKIT_LEVEL: 3 -->
---

<!-- ANCHOR:metadata -->
## EXECUTIVE SUMMARY

The plain fix bot changes code without the coding rules and without a check after it. After this phase one recipe repairs a pull request through the factory or a folder by hand, under the same rules. The proof is an approved repair with a conflict marker, which ends as `postcheck-failed`.

**Key Decisions**: the question before any change stays, the gate runs after the bot, the postcheck starts no command of the change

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
- Phase 010: The pairs of files and the memory of the factory text come from there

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

Run on 2026-12-31 at `006cc39c1b1`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Make `fix/factory.txt` from `factory-fix` with no change in what it does
- Make `fix/bot.txt` from `review-then-fix`: review a folder, ask, then repair only what was approved
- Give `bot.txt` the skills `sk-code` and `sk-code/sk-code-quality`, the rules of `AGENTS.md` and the rules on tests
- Run the quality gate as its `postcheck`, so the runner checks the result and not the bot. This check starts only the built-in checks, because it runs outside the sandbox

### Out of Scope
- A pull request from the plain bot - its work stays in its own work folder, as today
- More than one round of questions - the answer covers the listed repairs only

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|---|---|---|
| `B/assets/recipes/fix/` | Create | Two pairs: `factory.txt` with `factory.json` and `bot.txt` with `recipe.json` |
| `B/assets/recipes/factory-fix/, review-then-fix/` | Delete | Merged |
| `B/backend/factory/setup.ts` | Modify | The row `fix` of the table points at `fix`, and the default name changes |
| `B/backend/tests/recipe-gate.vitest.ts, recipe-smoke.vitest.ts, factory-recipes.vitest.ts, factory-fix-rule.vitest.ts, factory-setup.vitest.ts` | Modify | The new name and the postcheck |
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

| ID | Requirement |
|---|---|
| REQ-001 | The factory text changes only its name and its origin line |
| REQ-002 | The plain bot changes nothing before a yes and only what it listed after it |
| REQ-003 | A failed quality gate ends the plain run as `postcheck-failed` |
| REQ-004 | The postcheck starts no command that the change brought in |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-005 | A repair with no code to check, or with a check that lacks proof, is not failed for that |
| REQ-006 | Both texts load `sk-code` and `AGENTS.md`, name the gate and forbid loosening a test |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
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
|---|---|---|---|
| Dependency | Phase 010 | The pairs of files and the memory of the factory text come from there | Build after 010 |
| Risk | A postcheck accepts only exit 0, while gate exits 2 and 4 count as passed | High. Good work would end as failed | The command turns 2 and 4 into 0 and leaves the text of the gate in the log |
| Risk | The postcheck runs outside the sandbox and would start commands of the change | High | It names the built-in checks with `--only`. The bot runs the checks of the repository itself, inside its sandbox |
| Risk | The bot commits its repair, and the gate sees uncommitted changes only | Med. The gate would find nothing to check | The text forbids a commit, as the factory text does |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The postcheck ends inside the 60 seconds of the runner, with 50 seconds for each of its checks.

### Security
- **NFR-S01**: The postcheck runs outside the sandbox, so it starts built-in checks only.

### Reliability
- **NFR-R01**: A parked question survives a restart, as today.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## 8. EDGE CASES

- Empty input: a folder without a problem ends with one line that says so and asks nothing.
- Maximum input: the postcheck has 60 seconds. A gate that needs longer counts as failed and never as passed.
- Failure path: the answer no ends the run without a change.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|---|---|---|
| Scope | 11/25 | 1 recipe with 2 pairs and 1 table row |
| Risk | 16/25 | A check outside the sandbox on code a bot wrote |
| Research | 6/20 | One measurement of the postcheck |
| Multi-Agent | 4/15 | One builder and one reviewer |
| Coordination | 8/15 | Needs 010 |
| **Total** | **45/100** | **Level 3** |

The score alone asks for a lower level. The operator asked for Level 3 (Q049 of the parent `decision-record.md`), for more detail and not for more to build.
<!-- /ANCHOR:complexity -->

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| R-001 | The postcheck runs a command the bot wrote | H | M | Only built-in checks, and a stop when the change touches `.skilled/skills/sk-code`. AC-004 proves both |
| R-002 | Good work ends as failed because of exit 2 or 4 | M | H | Both become 0. AC-005 proves it |
| R-003 | The bot repairs more than was approved | M | M | The text names the listed repairs only, and its work stays in its own folder for a person to read |
| R-004 | The factory fixer changes by accident | H | L | AC-001 compares the two texts |

---

## 11. USER STORIES

### US-001: A repair by hand under the same rules (Priority: P0)

**As a** developer, **I want** the plain fix bot to follow the coding rules and the gate, **so that** its work needs no second clean-up.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

### US-002: No change without my yes (Priority: P0)

**As a** operator, **I want** to see the list before anything changes, **so that** I decide what is repaired.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- Does the runner start the postcheck when a run waits for an answer or ends without a change? T002 measures it.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Decisions**: See `decision-record.md`
