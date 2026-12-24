---
title: "Goal: Restructure the shipped AGENTS.md so agents read each rule once, in the place it applies"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "agents md restructure goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure"
    last_updated_at: "2026-12-24T05:40:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Landed on main with green workflows"
    next_safe_action: "After tag v4.2.2.2, refresh the manifest and close"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-005-agents-md-restructure"
      parent_session_id: null
    completion_pct: 90
    open_questions: []
    answered_questions: []
---
# Goal: Restructure the shipped AGENTS.md so agents read each rule once, in the place it applies

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Give every project a shorter AGENTS.md that states each rule once, in the place it applies, without losing a rule or making agents follow them less well.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | Checks come before text, and the comparison comes before `main`. |
| D2 | Every rule that leaves the file has a row in the ledger with its reason. |
| D3 | The limit is 32,768 bytes. No rule depends on standing in the first half of the file. |
| D4 | A repository may rewrite the shipped sections and say so with one marker line. It then updates by three-way merge. |
| D5 | Planning builds nothing. Each phase starts only after the operator approved the build. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-checks-and-contract | `001-checks-and-contract/goal.md` |
| 002-agents-md-rewrite | `002-agents-md-rewrite/goal.md` |
| 003-behaviour-comparison | `003-behaviour-comparison/goal.md` |
| 004-docs-and-release | `004-docs-and-release/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] All four child packets validate with `RESULT: PASSED` and every acceptance row is `Met`
- [x] `AGENTS.md` is at most 22,000 bytes and `agents-md-check.cjs --source` prints `STATUS=OK`
- [x] Every rule of the old file has a row in the rule ledger
- [x] The comparison of phase 003 met its pass line
- [ ] `agents-md-manifest.cjs --check` exits 0 after the release tag
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|---|---|---|
| Plan | Done | Four phases, the replacement text and the rule ledger are written |
| Validation | Done | `validate.sh --recursive --strict` prints `RESULT: PASSED` |
| Review by two models | Done | Findings checked and applied on 2026-12-23. See the table below |
| Phase 001 | Done | Commit `ae8ddc73274`, strict validation passed |
| Phase 002 | Done | Commit `0974c485142`, 20,641 bytes, strict validation passed |
| Phase 003 | Done | Commit `0e9f7643ded`: old text 53 of 60, new text 52 of 60, within the pass line |
| Build | Approved | Operator, 2026-12-23: phases 001 to 003, nothing reaches `main`. On 2026-12-24 phase 004 and the landing on `main` |
| Phase 004 | In progress | Commit `799925cf88f`. On `main` as `90ca8a180d0` with green workflows. Open: the manifest refresh after the tag |
| Model for phase 003 | Chosen | Operator, 2026-12-23: `deepseek-v4.1-flash` at max through OpenCode |

### Deviations and findings

| Item | Note |
|---|---|
| Reviewers, 2026-12-23 | `mistral-5-flash` through Vibe and `deepseek-v4.1-flash` through OpenCode, one shared brief on a frozen copy. Corrected in this packet: checks that passed before any edit, a run count that could not be met, a stale citation and canary line, an acceptance row that needed a later phase, the marker position and missing ledger rows |
| Reviewer findings not followed | Installing the hook in the fixture, because the hook has its own tests. Replacing the planted-instruction scenario, because B9 changed that rule |
| Found while checking the reviews | The experiment runner cannot start OpenCode 2. The first pass line would often report a loss between equal texts. Both are repaired in phase 003 |
| Embed keeps retired sections | Found while trying the new manifest on a project copy. The repair is in phase 001 |
| Old repository name | It stands in several files besides the manifest. Phase 001 lists them. Not part of this packet |
| Unclear, cheap changes | Agents ask with both texts. The operator chose a separate fix on 2026-12-24, planned in `006-cheap-unclear-changes` |
<!-- /ANCHOR:log -->
