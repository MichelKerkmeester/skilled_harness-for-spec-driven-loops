---
title: "Decision Record: Phase 5: live-view-screen"
description: "Why five accepted behaviors of the live view gave way to the finished design of phase 008."
trigger_phrases:
  - "live view screen decision record"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/005-live-view-screen"
    last_updated_at: "2026-12-23T02:10:36Z"
    last_updated_by: "claude-code"
    recent_action: "Added Markdown and the words of a failed read"
    next_safe_action: "Operator tries Ctrl+T in the own terminals"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "decision-record-005-live-view-screen"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 5: live-view-screen

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: The finished design replaces five accepted behaviors of the live view

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-23 |
| **Deciders** | The lead, under the operator's standing order for the night (D7 in `../goal.md`). It is L005 in `../decision-record.md`. L005 names the first three rows below. Markdown and the words of a failed read were added on the same ground. The operator has not reviewed it and can change it |

---

<!-- ANCHOR:adr-001-context -->
### Context

This phase was specified before the design was finished. Phase 008 then drew the whole app and settled the keys and the folded steps in `../008-design-perfection/design/drawings.md`. Five accepted behaviors of this phase no longer agree with the drawings. Keeping both would give one key two meanings and one text two forms.

| Criterion | What was accepted here | What the drawings say |
|-----------|------------------------|-----------------------|
| AC-001 | `Ctrl+C` closes the live view | `Ctrl+C` asks to stop a run that works (section 1.3) |
| AC-006 | `Ctrl+T` does nothing on a question card and `Alt+N` is the named key | `Ctrl+T` opens the steps from the card and `Ctrl+N` is the named key (section 1.3) |
| AC-009 | A failed command folds to its last 3 lines | A failed command folds to its last line and a count (section 4.3) |
| AC-007 | Markdown in a step stays plain characters | Thinking, speech and the final answer are drawn as Markdown. Tool output, titles and changed lines stay plain text (section 4.1) |
| Failure path in `spec.md` | The error line of the CLI stands in the view | The view says `The steps could not be read. The run is not affected.` (section 4.5) |

### Constraints

- A key does the same on every screen where it is named
- A key press must not end a run by accident
- `Alt+N` does not work in a Mac terminal that keeps Option for itself (drawings, section 6)
- No escape code, control character or invisible direction mark of a step reaches a cell
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: the live view follows the finished design of phase 008, the four old criteria are superseded by new rows and the failure path has new words.

**How it works**:
- **Question card (AC-016 replaces AC-006).** `Ctrl+T` on a card opens the steps of the run that asked. The same key goes back to the card. `Ctrl+N` is the named key for the next question. `Alt+N` still works and is named nowhere.
- **Stop (AC-017 replaces AC-001).** While a run works, `Ctrl+C` asks if it must stop. `Enter` stops it, `Esc` keeps it and a second `Ctrl+C` leaves the app while the run goes on. In a view whose run is over `Ctrl+C` still closes the view. `Esc` and `Ctrl+T` close it as before.
- **Failed command (AC-018 replaces AC-009).** Folded, it shows its last line that is not blank and a count of the others. `Enter` opens the whole step. The fold of an edit did not change.
- **Markdown (AC-019 replaces AC-007).** A thought and speech show bold, lists and code as Markdown. A link is plain words beside its address and nothing in it can be clicked. All other text of a step stays plain. The second cleaning of the text did not change.
- **Failed read (the failure path in `spec.md`).** The view shows its own sentence and never the error line or code word of the CLI. Steps that were read already stay and the status row says the same.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

The scores are the judgment of the lead and not a measurement.

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Follow the finished design** | One meaning for each key. The rows agree with the drawings and the code | Four accepted criteria need new rows | 9/10 |
| Keep the behavior of this phase | No criterion changes | `Ctrl+C` stops a run on the page and closes the view here. The card has no way to the steps | 3/10 |
| Rewrite the old rows in place | Fewer rows | Nobody can see later what was accepted first | 4/10 |

**Why this one**: the drawings are the single source for what a person sees and they were made later with the whole app in view.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- `Ctrl+C`, `Ctrl+N` and `Ctrl+T` mean the same in the live view as on the page
- A person can read how a bot got to its question before the answer is given
- A failed step takes two rows less when it is folded
- A thought reads the same in the chat and in the steps view
- A failed read tells you that the run goes on

**What it costs**:
- `Ctrl+C` no longer closes the view of a run that works. Mitigation: `Esc Back` stands in the footer
- Two lines of a failure are hidden at first. Mitigation: `Enter` opens the step and the first row names the exit code
- The view does not show why a read failed. Mitigation: `bots show <bot> --follow` prints the error line in a terminal

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A person presses `Ctrl+C` to close the view and then `Enter` | M | The status row asks in words first. Until then nothing stops |
| A terminal keeps `Ctrl+N` for itself | L | `Alt+N` does the same |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The code already follows the drawings, so four accepted rows and one edge case were no longer true |
| 2 | **Beyond Local Maxima?** | PASS | Keeping the old behavior and rewriting the rows were weighed |
| 3 | **Sufficient?** | PASS | Four new rows and this record. No code changes for it |
| 4 | **Fits Goal?** | PASS | The phase cannot close while a row describes a behavior that is gone |
| 5 | **Open Horizons?** | PASS | The operator can turn each of the five around on its own |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `acceptance-criteria.md`: AC-001, AC-006, AC-007 and AC-009 are `Superseded`. AC-016 to AC-019 hold the new words
- `spec.md`, `plan.md` and `tasks.md`: a pointer to this record where the old behavior is named
- The code came with phase 008: `src/keys/overlay.rs`, `src/keys/live.rs`, `src/update/mod.rs`, `src/update/live.rs`, `src/layout/live.rs` and `src/screens/live_run.rs` of the terminal app

**How to roll back**: give the four rows their status `Unmet` again, set AC-016 to AC-019 to `Superseded` by a new ADR and restore the key rows, the fold, the plain text and the error line in the files above. The drawings of phase 008 must change with them.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

No operator answer belongs to this phase alone. The answers for the whole packet stand in `../decision-record.md`.

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
<!-- /ANCHOR:operator-decisions -->
