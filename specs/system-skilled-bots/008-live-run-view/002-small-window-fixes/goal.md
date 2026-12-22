---
title: "Goal: Small window fixes"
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
    packet_pointer: "system-skilled-bots/008-live-run-view/002-small-window-fixes"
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
# Goal: Small window fixes

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let the operator read and answer every question, see who waits and read every value in full at any window size from 24 columns by 8 rows.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Below 60 columns the app shows the list or the page, never both, and Tab switches. |
| D2 | The approved question card from 80 columns up keeps its look and the command names stay. |
| D3 | An answer is sent only after every line of the question was drawn and after two presses. |
| D4 | No key or click on a visible answer ever becomes a chat message. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Kept tests answer a 260 character question with three answers at 24x24, 32x24, 40x24, 50x24, 59x24, 60x24, 40x12 and 80x12, picked and typed.
- [ ] Tests show that early Alt+N, a burst of Enter keys and words sent while a question waits produce no `ChatSend`.
- [ ] Tests show that a waiting question opens by itself and that from 24 columns the top line shows how many bots need the operator or `Questions not read`.
- [ ] Golden frames show the list and the page each filling the body at 40x24, and tests show long names cut in the middle and no value cut in run detail or health.
- [ ] Frames at 80x24 and 120x40 differ from before only where this phase asks for a change and the documents describe the new behavior.
- [ ] `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo test --locked` and `cargo build --release --locked` for `bots-tui` each exit 0.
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
| Phase work | Not closed | `acceptance-criteria.md` on 2026-12-22 reports every row but AC-021 met. AC-021 waits for the final gate. |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
