---
title: "Goal: Phase 6: research-pi-chat-ux-parity"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "pi chat parity research goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity"
    last_updated_at: "2026-12-23T21:48:00Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "8a63323f-fb08-4c37-a1b0-5d12b07879f1"
      parent_session_id: null
    completion_pct: 80
    open_questions: []
    answered_questions: []
---
# Goal: Phase 6: research-pi-chat-ux-parity

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Show how the chat of the bots terminal app can look like Pi and work like it, with ten research iterations and mockups drawn by real terminal code.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Mistral workers do the research. GPT 6.3 Astra at medium leads analysis, design, mockups and review. No other model takes its place. |
| D2 | The shipped app does not change in this phase. |
| D3 | Stored secrets stay hidden and an answer takes two steps. A conflict with Pi goes to the operator. |
| D4 | A mock is never described as built. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `ls specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/*/iterations/*.md | wc -l` prints 10.
- [x] `specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/pictures/compare` holds sheets with today, Pi and the mock.
- [ ] A fresh Astra review of the final pictures holds no open P0 or P1.
- [x] `git status --short .skilled` prints nothing.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity --strict` prints `RESULT: PASSED`.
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
| Research and Astra's analysis | Done | `research/research.md`, `research/astra-analysis.md` |
| First round of the mock | Done | `pictures/index.md` |
| Improvement round and fresh review | Blocked | Codex usage limit, next try at 2026-12-24 02:14 |

### Deviations and findings

| Item | Note |
|------|------|
| No follow-up phases created | The operator chooses the design first |
<!-- /ANCHOR:log -->
