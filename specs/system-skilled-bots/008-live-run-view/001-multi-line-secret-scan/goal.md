---
title: "Goal: Multi-line secret scan"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/001-multi-line-secret-scan"
    last_updated_at: "2026-12-22T22:07:39Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-authoring-2026-12-22"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Multi-line secret scan

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Remove a stored secret of several lines from the output of a run whether it is printed whole, line by line or with other line ends.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | One redaction function in `secret-matcher.ts` serves the stream, file and answer scans and that file imports nothing. |
| D2 | A line under 16 characters, an armor line and a line of one repeated character are not matched on their own. |
| D3 | `findSecretLiteral`, key shapes and tokens are not part of this phase. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] After a run whose child prints a stored value of several lines, `stdout.log` holds no line of it and holds `[redacted: <name>]`.
- [ ] Tests show redaction for plain, wrapped base64 and hex forms, for single lines of 16 or more characters and across LF and CRLF line ends.
- [ ] At most two matcher passes are made over one text.
- [ ] The two README rows and the vault feature page describe the matching of several-line values.
- [ ] `npm run typecheck` in `system-skilled-bots/runtime` exits 0 and `npm test` has no failure that the baseline lacked.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase closure | Recorded elsewhere | `spec.md` status read Complete when this goal was written |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
