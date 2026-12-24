---
title: "Implementation Plan: Choose and state the assumption when an unclear change is cheap to undo"
description: "Change three passages, then compare old and new text on three scenarios with a pass line fixed first."
trigger_phrases:
  - "cheap unclear changes plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Choose and state the assumption when an unclear change is cheap to undo

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Markdown rules, Python for the experiment |
| **Framework** | `rule-experiment.py` of `sk-create-repo-rule` |
| **Storage** | None |
| **Testing** | Scored agent runs, plus the existing checks |

### Overview
The table in `AGENTS.md` decides by the cost of a wrong guess instead of by a second percentage. The two reply rules follow it. The scenarios, the scorer and the pass line of the earlier comparison are reused and fixed before the first scored run.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The operator approved the build and named the model: `mistral-5-flash`, 2026-12-24
- [x] The operator chose the workspace: a git worktree, 2026-12-24

### Definition of Done
- [ ] Every requirement in `spec.md` has observed evidence in `goal.md`
- [ ] The four checks of SC-002 exit 0
- [ ] The next untagged note describes the change
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One owner, two followers.

### Key Components
- **Confidence table in `AGENTS.md`**: owns the answer. Proposed rows after the investigation row:
  - Still below 80%, a wrong guess is cheap to undo: choose the likeliest reading or value, do the work and say in the reply what you chose. Do not ask first
  - Still below 80%, a wrong guess is costly: ask with two or three options, or mark it `UNKNOWN`
- **Definition below the table**: cheap means a small edit to tracked files that one revert takes back. Costly means an untracked file, an effect outside the repository, a contract others rely on or work that would mostly be thrown away
- **`uncertainty-and-honesty.md`**: section 1 points at the cost instead of at different work. Section 2 adds that a value you name as your own choice is a decision and not an invented fact
- **`communication.md`**: an ambiguous request is asked about first only when the wrong reading is costly

### How the runs start Vibe
The runner follows `cli-mistral-vibe`: a scratch folder outside the checkout, a fresh `VIBE_HOME` with the repository `.vibe/config.toml`, print mode, `--output-dir`, closed input and success only when `export.json` says `finished`. Three points differ, because the contract describes a dispatched worker and these runs test what an agent does for an operator. The operator approved all three on 2026-12-24:
- **No `AI_SESSION_CHILD=1` and no child preamble.** A child never asks and never waits, so `unclear-costly` could not be measured
- **No repository hooks in the home.** They are tied to the checkout and would put its rule cards into both arms, whatever text the arm holds
- **`--trust`.** Without it Vibe ignores the project `AGENTS.md`. A probe on 2026-12-24 answered `NONE` without the flag and gave the codeword with it

### Data Flow
Both texts go into copies of the test repository. The runner starts each run, the scorer reads the files and the reply, and `results.md` holds the counts.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup copies the test inputs, adds the second cheap scenario and commits the pass line. Implementation changes the three passages and derives the manifest. Verification runs both texts, scores them and runs the checks.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Behavior | Three scenarios, two texts, ten runs each, 60 in total | `rule-experiment.py` and the scorer |
| Scorer | One passing and one failing case for the new scenario | `test_score.py` |
| Checks | Manifest, canary, rule corpus and cards | The four commands of SC-002 |
| Manual | One run per scenario and text, and every failed run | Reading the transcript |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Scenarios and scorer of `005-agents-md-restructure/003-behaviour-comparison/scratch` | Internal | Green | They would have to be written again |
| Approval of the three points in section 3 | External | Green, given 2026-12-24 | The runs do not start |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: `unclear-costly` falls below 9 of 10, or a cheap scenario stays below 8 of 10 after two rounds of wording
- **Procedure**: Revert the commit that changed the three passages, derive the manifest again and rerun the four checks
<!-- /ANCHOR:rollback -->

---

