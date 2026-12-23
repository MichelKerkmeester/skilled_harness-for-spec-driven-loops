---
title: "Decision Record: Phase 2: small-window-fixes"
description: "Why three accepted behaviors of the question card and the footer gave way to the finished design of phase 008."
trigger_phrases:
  - "small window fixes decision record"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/002-small-window-fixes"
    last_updated_at: "2026-12-23T02:10:36Z"
    last_updated_by: "claude-code"
    recent_action: "Recorded what the finished design replaced"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "decision-record-002-small-window-fixes"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 2: small-window-fixes

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: The finished design replaces three accepted behaviors of the question card and the footer

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-23 |
| **Deciders** | The lead, under the operator's standing order for the night (D7 in `../goal.md`). It follows L005 in `../decision-record.md`, which lets the finished design replace accepted behavior of earlier phases. L005 names rows of phases 005 and 006 and not yet these three. The operator has not reviewed it and can change it |

---

<!-- ANCHOR:adr-001-context -->
### Context

This phase built its own question card and its own order of key hints. Phase 008 then drew both anew in `../008-design-perfection/design/drawings.md` and replaced the code and its tests. Three accepted behaviors of this phase no longer agree with the drawings and the code.

| Criterion | What was accepted here | What holds now |
|-----------|------------------------|----------------|
| AC-003 | No answer leaves before the whole question was drawn. A resize makes the reading start again | Only a yes waits for the last row (section 2.1). A part read to its end stays read at every width (`Reading` in `src/state/card.rs`) |
| AC-008 | The card keeps its box at 80x12 and at 80x24 | The card is a box only where the page holds it whole. At 80x12 it takes the window (section 1.7) |
| AC-009 | Hints get shorter and then go from the last. The first one stays | The arrows that only move or scroll go first. `Esc` stays beside the first key and the chip can go (section 1.5) |

### Constraints

- No answer leaves with fewer than two presses
- `Enter` sends only what stood on the screen before it was pressed
- The way out has its key in the footer at every width from 24 columns
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: the question card and the footer follow the finished design of phase 008 and the three old criteria are superseded by new rows.

**How it works**:
- **Send rule (AC-023 replaces AC-003).** Yes and the permission stay locked until every part was drawn. A No, a reply the bot offers and your own words need no reading, because they approve no action. An `Enter` before the frame that shows the choice does nothing. Another text of the question takes the choice and the reading away. A resize takes neither away once the text was read to its end.
- **Shape of the card (AC-024 replaces AC-008).** The title, the deadline, the answers and the last line stay in their rows while the text above them scrolls. From 80 columns the card is a box in the page if it fits there whole. Else it takes the window.
- **Footer (AC-025 replaces AC-009).** `fit_keys` in `src/components/key_fit.rs` decides for every screen. `↑↓ Move` and `↑↓ Scroll` go first. The other keys take their short form and then go from the last. The first key that acts and `Esc` never go.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

The scores are the judgment of the lead and not a measurement.

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Follow the finished design** | One card and one footer rule in the whole app. The rows agree with the drawings and the code | Three accepted criteria need new rows | 9/10 |
| Bring the old card back | No criterion changes | The app would have two sets of rules for one question. The work of phase 008 on the card is lost | 2/10 |
| Rewrite the old rows in place | Fewer rows | Nobody can see later what was accepted first | 4/10 |

**Why this one**: the drawings are the single source for what a person sees and they were made later with the whole app in view.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- You can say no to a long command at once
- A resize does not make you read a long command twice
- `Esc` stands in the footer at every width

**What it costs**:
- A No or your own words can leave before you saw the end of the question. Mitigation: they never approve an action and still take two presses
- At 80x12 the page behind the question is not in view. Mitigation: `Esc` goes back to it

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| An `Enter` that comes between a resize and the next frame sends the chosen answer | L | The answer and its text stood on the screen before the resize. A test in `tests/answer_sizes.rs` presses it |
| A narrow footer hides that the arrows scroll | L | The row `↓ 25 more lines` says that more follows and `Enter Read on` goes there |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The code already follows the drawings, so three accepted rows were no longer true |
| 2 | **Beyond Local Maxima?** | PASS | Bringing the old card back and rewriting the rows were weighed |
| 3 | **Sufficient?** | PASS | Three new rows and this record. No code changes for it |
| 4 | **Fits Goal?** | PASS | The phase cannot close while a row describes a behavior that is gone |
| 5 | **Open Horizons?** | PASS | The operator can turn each of the three around on its own |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `acceptance-criteria.md`: AC-003, AC-008 and AC-009 are `Superseded`. AC-023 to AC-025 hold the new words
- `spec.md`: a pointer to this record at REQ-003, REQ-008, REQ-009 and the edge case of a changed question
- The code came with phase 008: `src/state/card.rs`, `src/layout/overlay/card.rs`, `src/update/overlay.rs` and `src/components/key_fit.rs` of the terminal app

**What it does not change**: REQ-002 still asks that a long question can be answered at eight sizes. The test file `tests/answer_sizes.rs` sends at each of them.

**How to roll back**: give the three rows their status `Unmet` again, set AC-023 to AC-025 to `Superseded` by a new ADR and restore the old rules in the files above. The drawings of phase 008 must change with them.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

No operator answer belongs to this phase alone. The answers for the whole packet stand in `../decision-record.md`.

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
<!-- /ANCHOR:operator-decisions -->
