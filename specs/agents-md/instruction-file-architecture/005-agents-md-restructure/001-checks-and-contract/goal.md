---
title: "Goal: Phase 1: checks-and-contract"
description: "The durable directive this phase executes against and the criteria that decide when it is done."
trigger_phrases:
  - "checks and contract goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/001-checks-and-contract"
    last_updated_at: "2026-12-23T21:51:58Z"
    last_updated_by: "claude-opus"
    recent_action: "Planned the phase"
    next_safe_action: "Start Setup in tasks.md after the operator approves the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-001-checks-and-contract"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 1: checks-and-contract

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the checks that guard AGENTS.md run in full, describe retired and adapted text correctly and stop enforcing a byte position.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | `AGENTS.md` does not change in this phase. |
| D2 | Only an exact hash match with a recorded released body makes a section retired. Anything else is treated as the project's own text. |
| D3 | The 32,768-byte ceiling stays, because Codex cuts the file there. The 16,384-byte rule goes. |
| D4 | An adapted file is never composed by embed. Its update path is a three-way merge. |
| D5 | No merge tool is built. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] The check, embed and manifest suites report 0 skipped and 0 failed
- [ ] `agents-md-check.cjs --source` prints `STATUS=OK` and exits 0
- [ ] A test proves a retired section is dropped and an edited one is kept
- [ ] A test proves an adapted file passes, and fails when a pin is missing
- [ ] The canary exits 1 when a required clause is missing
- [ ] `git diff --stat b3690e5e316 -- AGENTS.md` prints nothing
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
| Old repository name in other files | `.github/ISSUE_TEMPLATE/config.yml`, `.skilled/bin/bots.cjs`, `sk-code-ci/repository/ci.json`, `sk-code-quality/repository/quality.json`, four root documents and three playbook lines. Out of scope, for the operator |
| History window | A project copy older than six release tags is not recognized. Unchanged by this phase |
<!-- /ANCHOR:log -->
