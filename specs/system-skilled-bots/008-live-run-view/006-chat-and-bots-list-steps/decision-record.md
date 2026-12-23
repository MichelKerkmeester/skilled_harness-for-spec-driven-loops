---
title: "Decision Record: Phase 6: chat-and-bots-list-steps"
description: "Why the working line in the chat no longer names a key that stops the run."
trigger_phrases:
  - "chat and bots list steps decision record"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/006-chat-and-bots-list-steps"
    last_updated_at: "2026-12-23T01:31:23Z"
    last_updated_by: "claude-code"
    recent_action: "Recorded what the finished design replaced"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "decision-record-006-chat-and-bots-list-steps"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 6: chat-and-bots-list-steps

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: The working line has no `Esc to stop`

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-23 |
| **Deciders** | The lead, under the operator's standing order for the night (D7 in `../goal.md`). It is L005 in `../decision-record.md`. The operator has not reviewed it and can change it |

---

<!-- ANCHOR:adr-001-context -->
### Context

This phase kept the working line of a chat send as it was, with `Esc to stop` in it. Phase 008 then settled the keys of the whole app in `../008-design-perfection/design/drawings.md`. There `Esc` is one step back on every screen and never stops anything (section 1.3). `Ctrl+C` asks to stop a run that works. So the words in the working line would name a key that does something else (section 6.5).

### Constraints

- `Esc` never sends, stops or refuses
- A key in the footer is drawn nowhere else in the same window, with the exceptions the drawings name
- The step rows of this phase stay under the working line
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: the working line of a chat send reads as the row of any run at work and has no `Esc to stop`.

**How it works**: AC-011 replaces AC-006. The line shows the time it began, a moving mark, how long the run works and its step count. `Ctrl+T Steps` stands at its right once the page knows the run. The step rows stand under it. `Ctrl+C` asks in this line if the run must stop and `Enter` stops it.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

The scores are the judgment of the lead and not a measurement.

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **No stop key in the line** | The line is true and reads the same for each run | The way to stop stands in the footer only | 9/10 |
| Keep `Esc to stop` | No criterion changes | `Esc` would stop a run here and go one step back everywhere else | 2/10 |
| Write `Ctrl+C Stop` in the line | The key stands at the run | The same key stands twice in one window | 5/10 |

**Why this one**: the line must not name a key that does another thing and the footer already names the right one.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- `Esc` cannot end a run by habit
- A run from the message box and a scheduled run read the same

**What it costs**:
- A person who learned `Esc` to stop has to learn `Ctrl+C`. Mitigation: `Ctrl+C Stop` stands in the footer while the bot works

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A narrow footer has no room for the word `Stop` | L | The key itself stays and the help names it |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The code already follows the drawings, so AC-006 was no longer true |
| 2 | **Beyond Local Maxima?** | PASS | Keeping the words and naming the new key in the line were weighed |
| 3 | **Sufficient?** | PASS | One new row and this record. No code changes for it |
| 4 | **Fits Goal?** | PASS | The phase cannot close while a row describes words that are gone |
| 5 | **Open Horizons?** | PASS | The operator can change it with the key table of phase 008 |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `acceptance-criteria.md`: AC-006 is `Superseded` and AC-011 holds the new words
- `spec.md`: a pointer to this record at REQ-006
- The code came with phase 008: `src/components/working_line.rs` and `src/update/mod.rs` of the terminal app

**How to roll back**: set AC-006 to `Unmet` again, set AC-011 to `Superseded` by a new ADR, put the words back in `src/components/working_line.rs` and let `Esc` stop the run in `src/update/mod.rs`. The drawings of phase 008 must change with them.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

No operator answer belongs to this phase alone. The answers for the whole packet stand in `../decision-record.md`.

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
<!-- /ANCHOR:operator-decisions -->
