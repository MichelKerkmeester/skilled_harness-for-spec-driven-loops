---
title: "Goal: Phase 2: agents-md-rewrite"
description: "The durable directive this phase executes against and the criteria that decide when it is done."
trigger_phrases:
  - "agents md rewrite goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/002-agents-md-rewrite"
    last_updated_at: "2026-12-23T21:51:58Z"
    last_updated_by: "claude-opus"
    recent_action: "Planned the phase"
    next_safe_action: "Wait for phase 001, then start Setup in tasks.md"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-002-agents-md-rewrite"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 2: agents-md-rewrite

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Replace AGENTS.md with a text that states each rule once, in the section where it applies, without losing a rule unnoticed.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | Section numbers 1 to 9 keep their meaning. Section 10 is removed and its rules move to sections 1, 8 and 9. |
| D2 | Text, manifest, canary list and citations change in one commit. |
| D3 | The Four Laws, the plan lock, comment hygiene, the five verification standards and the restraint table keep their wording. |
| D4 | The Gate 3 hook decides when to ask. The text adds no question of its own. |
| D5 | Nothing of this phase reaches `main` before phase 003 passes. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `AGENTS.md` equals `design/agents-md-draft.md` and is at most 22,000 bytes
- [ ] `agents-md-check.cjs --source` prints `STATUS=OK` and exits 0
- [ ] The canary exits 0 and names 18 required clauses
- [ ] Every rule of the old file has a row in `design/rule-ledger.md`
- [ ] A project that updates from the previous text gets no retired section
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
| Phase work | Pending | Planned on 2026-12-23. No task has started. |

### Deviations and findings

| Item | Note |
|---|---|
| Draft exists before the build | The replacement text and the ledger were written during planning so that reviewers could judge the real text |
| Size | 20,593 bytes against 28,509, measured on the draft of 2026-12-23 |
<!-- /ANCHOR:log -->
