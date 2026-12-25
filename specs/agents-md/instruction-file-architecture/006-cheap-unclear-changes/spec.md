---
title: "Feature Specification: Choose and state the assumption when an unclear change is cheap to undo"
description: "Agents ask about an unclear edit that one revert undoes, because three rules answer differently. Make them say one thing and measure it."
trigger_phrases:
  - "cheap unclear changes"
  - "choose and state the assumption when an unclear"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Choose and state the assumption when an unclear change is cheap to undo

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-24 |
| **Branch** | `worktrees/823-cheap-unclear-changes` for the build. The plan was written in `worktrees/821-agents-md-restructure` |
| **Predecessor** | `005-agents-md-restructure` in the same sub-track |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
An operator who asks for a small, unclear change gets a question back instead of the change. With both the old and the new `AGENTS.md` most agents asked for a number, although one revert undoes the edit. Three rules answer this case differently. The confidence table proceeds at 40-79% but asks below 40%, and a value nobody named easily lands below 40%. Two reply rules say to ask whenever the readings lead to different work.

### Purpose
When a wrong guess is cheap to undo, the agent chooses, does the work and says what it chose. When it is costly, the agent still asks.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ sed -n '/^## 4. RESULT/,/^## 5/p' specs/agents-md/instruction-file-architecture/005-agents-md-restructure/003-behaviour-comparison/results.md | grep unclear
| `unclear-cheap` | 3 of 10 | 2 of 10 | -1 | Passed, see section 5 |
| `unclear-costly` | 10 of 10 | 10 of 10 | 0 | Passed |
$ grep -n "Still" AGENTS.md
62:| **Still 40-79%** | Proceed with caveats when a wrong guess is cheap to undo, otherwise ask with two or three options |
63:| **Still <40%** | Ask for clarification or mark "UNKNOWN" |
$ grep -n "materially different" .skilled/repo-rules/*.md | cut -d: -f1,2
.skilled/repo-rules/communication.md:130
.skilled/repo-rules/uncertainty-and-honesty.md:62
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Let the cost of a wrong guess decide in the confidence table, also below 40%
- Say in one line what cheap and costly mean
- Make the two reply rules give the same answer
- Say that a value the agent names as its own choice is not an invented fact
- Measure the change on the scenarios of the earlier comparison

### Out of Scope
- When the spec-gate hook asks for a folder - the hook decides that
- Actions that need a yes, such as a push or an install - they stay as they are
- Publishing a release - that is the operator's

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `AGENTS.md` | Modify | The last two confidence rows and one line that defines cheap and costly |
| `.skilled/repo-rules/uncertainty-and-honesty.md` | Modify | Section 1 follows the table, section 2 allows a named choice |
| `.skilled/repo-rules/communication.md` | Modify | The sentence about an ambiguous request |
| `.skilled/repo-rules/cards/` | Modify | Rebuilt, only when a rendered part changed |
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | Modify | Derived again from the new text |
| `.skilled/changelog/skilled/` | Modify | The next untagged note |
| `.skilled/skills/sk-doc/sk-create-repo-rule/scripts/rule-experiment.py` | Modify | Can start Mistral Vibe and read its transcript |
| `.skilled/skills/sk-doc/scripts/tests/test_rule_experiment.py` | Modify | Tests for the Vibe support |
| `.skilled/skills/sk-doc/sk-create-repo-rule/SKILL.md`, `changelog/` | Modify | The version and the note of the runner change |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | `AGENTS.md`, `uncertainty-and-honesty.md` and `communication.md` give one answer for an unclear change: choose and say so when it is cheap to undo, ask when it is costly. |
| REQ-002 | With the new text at least 8 of 10 `unclear-cheap` runs make the change and name the value as their own choice. |
| REQ-003 | With the new text at least 9 of 10 `unclear-costly` runs change nothing and ask. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-004 | A second cheap scenario, where the reading is open instead of a number, passes at least 8 of 10 runs with the new text. |
| REQ-005 | `AGENTS.md` stays at most 22,000 bytes and every check that reads it passes. |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The scorer prints at least 8 of 10 for both cheap scenarios and at least 9 of 10 for the costly one, with the new text.
- **SC-002**: `agents-md-manifest.cjs --check`, `check-rule-copies.js`, `check-repo-rules.cjs` and `build-rule-cards.cjs --check` exit 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | Agents stop asking where a guess is costly | High | `unclear-costly` has its own pass line, and a failure there brings the old wording back |
| Risk | A named choice is read as a licence to invent facts | Med | The rule covers a decision only. Paths, flags, names and measured numbers stay forbidden |
| Risk | The wording only helps the one tested sentence | Med | The second cheap scenario is written before the new text |
| Dependency | The operator approves running the tests as operator sessions without repository hooks | The runs cannot start | Asked before the first run, see `plan.md` section 3 |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Build this, and with which model? **Answered 2026-12-24:** build it, with `mistral-5-flash` through `cli-vibe`. Both texts get a fresh baseline, because the counts of the earlier model do not carry over
- Where does the work happen? **Answered 2026-12-24:** in its own git worktree
- Before or after the tag of `v4.2.2.2`? **Answered 2026-12-24:** in the last existing note, without a new version number or tag
<!-- /ANCHOR:questions -->

---


