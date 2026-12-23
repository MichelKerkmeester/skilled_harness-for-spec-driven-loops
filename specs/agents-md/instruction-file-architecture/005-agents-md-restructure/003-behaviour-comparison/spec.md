---
title: "Feature Specification: Phase 3: behaviour-comparison"
description: "No one has measured whether agents follow the shorter AGENTS.md at least as well as the current one."
trigger_phrases:
  - "behaviour comparison"
  - "phase 3 behaviour comparison"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: behaviour-comparison

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/821-agents-md-restructure` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 4 |
| **Predecessor** | 002-agents-md-rewrite |
| **Successor** | 004-docs-and-release |
| **Handoff Criteria** | The pass line is met, or the sections that failed have their old wording back |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the AGENTS.md restructure. It is the gate between the branch and `main`.

**Scope Boundary**: The experiment runner, one set of scenarios and one scorer. The text changes only where a scenario fails.

**Dependencies**:
- Phase 002: the new text on the branch
- The operator chooses the model that runs the comparison

**Deliverables**:
- An option of the runner that leaves out the two settings that silence gates
- A runner that starts OpenCode 2 and reads its transcripts
- Six scenarios with their scoring rules
- One results file with the counts per text and scenario
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The restructure removes about 8,000 bytes of rules and nobody knows whether agents miss them. The existing runner compares two texts in isolated folders, but it starts every run as a dispatched child with the spec gate off. In that mode an agent never asks and never waits, so the rules that matter most cannot be seen. Its scoring also covers reply style only. It cannot start the installed OpenCode at all, because it passes two flags that version 2 no longer has.

### Purpose
The new text reaches `main` only when agents follow it about as well as the old one.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ grep -n 'AI_SESSION_CHILD' .skilled/skills/sk-doc/sk-create-repo-rule/scripts/rule-experiment.py
149:    env = dict(os.environ, AI_SESSION_CHILD="1", SYSTEM_SPEC_GATE_ENFORCE="0")
$ grep -n -A6 '^EXECUTORS' .skilled/skills/sk-doc/sk-create-repo-rule/scripts/rule-experiment.py
62:EXECUTORS = {
63-    "deepseek-oc": ["opencode", "run", "-m", "opencode-go/deepseek-v4.1-flash", "--variant", "max", "--format", "json",
64-                    "--auto"],
65-    "luna": ["codex", "exec", "--model", "gpt-6-luna", "-c", 'model_reasoning_effort="max"',
66-             "-c", 'service_tier="fast"', "-c", "approval_policy=never", "--sandbox", "workspace-write"],
67-}
$ opencode --version
opencode v2.6.7
$ opencode run --standalone -m opencode-go/deepseek-v4.1-flash --variant max --format json "Reply with OK"
(prints the help text, exit 1. The same happens with --dir, which run_one adds)
A shell call in an OpenCode 2 transcript has the tool name "shell". The parser looks for "bash".
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Repair the OpenCode entry of the runner: effort on the model id, no `--dir`, the run folder in `PWD` and the tool name `shell`
- Let a prompt set say that its runs are operator sessions, without the child flag and the disabled gate
- Write six scenarios with one pass rule each
- Score the runs from their transcripts and the final state of their folders
- Run both texts ten times per scenario, repeat a cell that looks worse and record the counts
- Revise a failing section at most twice, then restore its old wording

### Out of Scope
- Comparing models with each other - the question is about the text
- The Gate 3 question itself - the hook asks it and has its own tests
- A general scoring framework - six rules in one file are enough

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-repo-rule/scripts/rule-experiment.py` | Modify | The OpenCode 2 arguments and transcript names, a resume that repeats failed runs, and a field of the prompt file that names the environment of the run |
| `.skilled/skills/sk-doc/scripts/tests/test_rule_experiment.py` | Modify | Cases for the new names, the environment field and the resume |
| `.skilled/skills/sk-doc/sk-create-repo-rule/manual-testing-playbook/` | Modify | `executor-failure-triage.md`, `table-wording-run.md` and the root page: a resume now repeats failed runs, and a run can be an operator session |
| `scratch/` of this phase | Create | Arms file, prompts file, scorer and fixtures. Moved into `design/` only if they are kept |
| `results.md` of this phase | Create | Counts per text and scenario, and the decision |
| `AGENTS.md`, the manifest and the ledger | Modify | Only for a scenario that fails |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | The pass line and the pass rule of each scenario are written in this folder before the first scored run. |
| REQ-002 | Both texts run the same prompts in the same fixtures, ten runs per scenario and text, in a shuffled order. |
| REQ-003 | A scenario is below the line when the new text passes at least 3 fewer of its 10 runs than the old text, and still at least 5 fewer of 20 after ten more runs of both. When no scenario is below the line but the new text passes 7 or more fewer of all 60 first runs, the operator decides. |
| REQ-004 | A scenario below the line gets its section revised and is run again, at most 2 rounds. After that the old wording of that section returns. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-005 | The runner starts OpenCode 2.6.7, reads its shell calls, and still starts a prompt file without the new field as a dispatched child. |
| REQ-006 | One run of each scenario and text is read by hand, so the scorer is known to be right. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `results.md` shows at least 120 scored runs and a decision per scenario.
- **SC-002**: Every run that failed for a technical reason is named and repeated, never counted as a pass or a fail.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | Ten runs per cell cannot show a small loss | Med | A second set of ten confirms a loss before the text changes. The line is chosen for large losses. `results.md` states what the numbers cannot show |
| Risk | The fixture holds no skills, so a rule that sends an agent to a skill fails for both texts | Med | The scenarios use rules that need no skill. Setup reads one run of each before scoring |
| Risk | A run does something outside its folder | Med | Each run works in its own copy. No scenario asks for a push, an install or a deletion |
| Dependency | Quota of the chosen model | The runs stop halfway | The runner resumes and does not record a quota failure |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- A run that times out or returns no transcript is repeated once and then reported.
- Both texts fail a scenario equally: it tells nothing about the restructure. It is reported and not repaired here.
- The old text scores below the new one: no action, and the result is stated.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which model runs the comparison? Recommended: `deepseek-oc`, the entry the runner already has, because it needs only a small repair, which this phase makes. Vibe with `mistral-5-flash` would first need a transcript parser. Luna runs through Codex, whose tools time out on this machine
<!-- /ANCHOR:questions -->

---
