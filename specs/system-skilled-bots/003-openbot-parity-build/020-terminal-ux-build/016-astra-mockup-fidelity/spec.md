---
title: "Feature Specification: Make the bots screen look like the four approved Astra mockups"
description: "The bots screen draws the mockups' text but not their look: the decision card stretches across a wide page with no surface, the run detail band covers two rows, the timeline sinks to the bottom of an empty page and the published captures show placeholder data. This packet closes those drawing gaps in the Claude palette and retakes the pictures beside the mockups."
trigger_phrases:
  - "astra mockup fidelity"
  - "mockup visual fidelity"
  - "card surface decision card"
  - "mockup side by side captures"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Make the bots screen look like the four approved Astra mockups

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-20 |
| **Branch** | `worktrees/786-bots-tui-fidelity-and-bypass` |
| **Parent Spec** | ../spec.md |
| **Phase** | 16 of 17 |
| **Predecessor** | 015-mockup-gap-followups |
| **Successor** | 017-bot-wide-bypass |
| **Handoff Criteria** | Every AC row Met, the crate gate green, and side-by-side pictures at the mockup size shown to the operator |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 16** of the terminal UX build. It answers the operator's 2026-12-20 note: "Doesnt look like we actually developed and designed the approved mockups fully to look close to mockups." Asked what "close" should mean, the operator chose "Astra layout, Claude palette": keep the Claude Code dark colours and match Astra's layout, surfaces, bands, borders, spacing and density.

**Scope Boundary**: The drawing code of the bots-tui crate, the capture world's fixture data, and the published pictures. No runtime or CLI change.

**Dependencies**:
- The approved mockups: `013-review-redesign-build/scratch/review.md` §Mockups, rendered by `013-review-redesign-build/scratch/review-mockups-gen.mjs` in its Claude map `C`.

**Deliverables**:
- The drawing fixes in REQ-001 to REQ-007.
- Capture-world data that reads like the mockups (REQ-008).
- Side-by-side pairs at the mockup size (REQ-009).
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The 013 build checked the mockups only as 100-column text frames, so colours, surfaces, band extents and widths were never compared with the approved pictures. Drawn with the mockups' own data, the screen is close, but the published 140x40 captures look nothing like the mockups: the decision card spans the whole page with no surface, the timeline sits under a large empty band, and the fixture world shows `24d`, `error`, `disabled` and `Expires 26 Nov 2099`.

### Purpose
A reader who sets the screen beside the approved mockups sees the same surfaces, bands, inks and density, in the Claude palette, both at the mockup size and in the published captures.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ BOTS_MOCKUP_HTML=<scratch>/current.html cargo test --locked --test golden mockup_pictures -- --ignored
test mockup_pictures ... ok
$ TGT=<scratch>/target.html node <scratch>/gen.mjs
rows 28 28 26 27
no overflow
Side by side (headless Chrome screenshots of both pages), differences seen:
- Mockup 1: group counts grey (mockup: group ink), DONE draws `▾`, run event `run done` (mockup: `Scheduled run finished in 12s`), footer keys after the first grey (mockup: text ink), schedule values bold white (mockup: secondary).
- Mockup 2: card body matches; card surface not visibly painted.
- Mockup 4: failure band covers 2 rows (mockup: the whole diagnosis block, 6 rows), delivery value white (mockup: done green), sheet rules accent blue (mockup: rule grey), step lines templated and cut with `…`, Reason repeats the headline (mockup: `executor-failed (git)`).
Published captures (assets/screenshots/terminal-screen/desktop/05-activity-rows.png, 118-card-armed.png, 140x40):
- 05: page empty except a centred `archive · 4 bots ready`; every age `24d`; previews `error`, `disabled`.
- 118: card spans the full 140-column page; timeline bottom-anchored under ~10 empty rows; `Expires 26 Nov 2099`; day heading `25 Nov`.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Close the drawing gaps listed in REQ-001 to REQ-007 in the Claude palette.
- Give the capture world mockup-like data: recent ages, real run summaries, a near expiry and a conversation on the start bot.
- Add a mockup-size picture page and 100-column captures, and show the operator side-by-side pairs.

### Out of Scope
- Astra's graphite and blue palette - the operator chose the Claude palette.
- Panel, header and footer surfaces distinct from the page - in the approved Claude map they are the page colour `#1F1F1F`.
- The bot-wide bypass - phase 017.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs` | Modify | Card width cap and card surface |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/health.rs` | Modify | Run detail band extent, delivery ink, rule ink, step wording, Reason field |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/group_heading.rs` | Modify | Count ink and open marker |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs` | Modify | Key ink |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/schedule_line.rs` | Modify | Value ink |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | Modify | Top-anchored timeline |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/timeline_event.rs` | Modify | Run event wording |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden.rs` | Modify | `mockup_pictures` picture page |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/*.txt` | Modify | Re-recorded frames |
| `specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures/scratch/capture/payloads/` | Modify | Capture-world data |
| `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/` | Modify | Retaken pictures |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/mockups.txt
.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden.rs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The decision card is at most 64 columns wide however wide the page is, and its interior and border cells stand on `CardSurface` (`#211e1d`) at truecolor and 256 colours. |
| REQ-002 | The run detail failure band (`ErrorSurface`) covers the whole diagnosis block, from the `FAILED` headline through the last consequence row; the delivery value draws in the done ink; the sheet's rules draw in the rule ink. |
| REQ-003 | The bot page's timeline fills from the top under the schedule line, as the mockups draw it; no empty band stands between the schedule line and the first entry. |
| REQ-008 | The capture world reads like the mockups: ages in minutes or hours, last-run summaries such as `Upload timed out` and `18 files archived`, a question that expires within the hour, and a conversation on the start bot. |
| REQ-009 | A picture page draws the four mockup frames at truecolor beside the approved mockups, and 100-column captures exist for the same four states. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | A group heading's count draws in the group's ink, and an open group draws no `▾`; a folded group keeps its `▸`. |
| REQ-005 | Every footer key draws in the text ink with the first key bold, labels in the secondary ink; schedule-line values draw in the secondary ink. |
| REQ-006 | A finished run event reads as a sentence naming the trigger and the duration, such as `Scheduled run finished in 12s`. |
| REQ-007 | The run detail step lines read as short sentences in event order with no `…` cut at 100 columns, the headline shows a readable phrase for the raw exit reason from a table of the reasons the runtime writes, and the Reason field shows the raw `reason (class)`, not the headline. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The picture page and the approved mockups, set side by side, show no surface, band, ink or width difference other than wording the mockup marks illustrative.
- **SC-002**: The crate gate prints `failed 0` with at least the baseline pass count, and the retaken captures show recent ages and a card no wider than 64 columns.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Astra 6.3 through cli-codex as the executor | A usage stop leaves a fix half built | One change per brief, each checked against the gate before the next |
| Risk | Painting a surface breaks the fill sweep `dl_sweep_every_recorded_state_keeps_its_cells` | Med | Use the surface's own ink pairs; the sweep runs in the gate |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: N/A - drawing changes only; frame cost is unchanged in kind.

### Reliability
- **NFR-R01**: The 16-colour, mono and ASCII frames keep drawing every glyph; a surface that cannot draw falls back as the sheet already does.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a bot with no conversation and no run shows its empty state at the top of the page, not centred in a void.
- Maximum input: at 200 columns the card stays 64 wide and left-aligned in the page.
- Failure path: below the narrow floor the card keeps its existing narrow layout.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 14/25 | About 8 source files, golden re-records, capture data and pictures |
| Risk | 8/25 | Drawing only; golden and sweep tests guard it |
| Research | 6/20 | The gap list is measured above |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The palette question was answered 2026-12-20: "Astra layout, Claude palette".
- The run detail Reason was answered 2026-12-20: "Readable headline table (Recommended)". The mockup's `executor-failed (git)` and "Git rejected the push" are data no run record holds, so the headline maps the real raw reason to a readable phrase, Reason keeps the raw `reason (class)` and the Mockup 4 data uses the real code `postcheck-failed (environment)`.
<!-- /ANCHOR:questions -->

---
