---
title: "Feature Specification: Published shots that match the approved mockups"
description: "Shots 130 to 133 drift from the four approved mockups: the decision card floats mid-page, the header loses its read age on a preview, a panel walk opens tabs, Done draws folded, the capture world carries the wrong data and the PNGs look faded. This packet fixes the screen, the capture world and the renderer so each published shot matches its mockup side by side."
trigger_phrases:
  - "mockup pairs fidelity"
  - "phase 18 mockup pairs fidelity"
  - "decision card pinned to bottom"
  - "faded screenshots"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Published shots that match the approved mockups

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-20 |
| **Branch** | `worktrees/787-mockup-pairs-fidelity` |
| **Parent Spec** | ../spec.md |
| **Phase** | 18 of 18 |
| **Predecessor** | 017-bot-wide-bypass |
| **Successor** | None |
| **Handoff Criteria** | Every AC row Met, the crate gate green at the baseline plus the new tests, both capture sets retaken and published, and the pairs page republished |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 18** of the terminal UX build. On 2026-12-20 the operator compared shot 131 with Mockup 2 on the pairs page and said: "colors seem more faded on screenshots", "the designs dont fully match" and "Decision box should be pinned to bottom". A row-by-row read of the four mockups against shots 130 to 133 split the gaps into screen gaps, fixed in the crate, and capture-world gaps, fixed in the capture kit's payloads and key scripts.

**Scope Boundary**: The `bots-ui` crate's chat layout, header, tab strip, tab update and bots panel; the capture kit under `005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures/scratch/capture/`; the published shot set and the pairs page. The crate's own `tests/fixtures/payloads` stay as they are, because the tests share them.

**Dependencies**:
- The four approved mockups in `013-review-redesign-build/scratch/mockup-frames.md`.
- The capture kit (`capture.sh`, `shots-desktop.tsv`, `render.py`, `publish-sheet.py`, `retake.sh`).

**Deliverables**:
- The screen fixes for gaps P1 to P5 with a test each.
- Capture-world payloads and key scripts for gaps D1 to D6.
- A renderer whose PNGs no longer look faded beside the mockups.
- Retaken, published shots and a republished pairs page.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The published shots 130 to 133 are the screen's proof that it matches the approved mockups, and they do not. Five gaps come from the screen itself, six from the data and keys the capture world feeds it, and the PNGs draw thin anti-aliased strokes that look faded at page size.

### Purpose
Each published shot reads as its mockup side by side: the same layout, data, wording and ink weight.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
Shot 131 vs Mockup 2: the card floats mid-page with blank rows under it, and a composer rule
stands between the card and the notice.
Shot 132 vs Mockup 3: the header right edge is empty (no "Updated Ns ago"), the tab strip shows a
reversed "× nightly-report ×" tab, and Done draws folded as "▸ DONE 1".
Capture world: nightly-report fails with "timeout" 3m ago and "Retry in progress"; the mockups say
"Upload timed out" 12m ago and "No retry in progress".
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Pin the open decision card to the input and drop the composer rule while the card holds the keys.
- Fall back to the status read for the header's `Updated` age when the page has no chat read.
- Open no tab on a panel walk, and open the shown bot's tab when its page takes the keys.
- Open quiet panel groups while the whole panel fits, folded on a crowded panel, with the operator's fold or open kept.
- Give shots 130 to 133 their own capture payloads and key scripts, so data, ages, tabs and the draft match the mockups.
- Raise the renderer's stroke weight or scale so the PNGs stop looking faded.
- Retake, publish and republish the pairs page.

### Out of Scope
- Changing the crate's `tests/fixtures/payloads` - the tests share them.
- New screen features - only what the four mockups already draw.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `bots-tui/src/layout/chat.rs` | Modify | Pinned card, `chat_composer_ruled` |
| `bots-tui/src/components/composer.rs` | Modify | No composer rule while the card holds the keys |
| `bots-tui/src/components/header.rs` | Modify | `Updated` age from the status read |
| `bots-tui/src/update/tabs.rs`, `src/update/mod.rs`, `src/components/tab_strip.rs` | Modify | No tab on a panel walk, a tab on focus |
| `bots-tui/src/screens/bot_panel.rs`, `src/state/mod.rs` | Modify | Quiet groups open while the panel fits, `panel_folded` |
| `bots-tui/tests/**`, `design/*.md`, `tests/golden/*.txt` | Modify | New tests and re-recorded frames |
| `.../008-docs-and-pictures/scratch/capture/**` | Modify | Shot payloads, key scripts, renderer |
| `.../assets/screenshots/terminal-screen/**` | Modify | Retaken shots |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/header.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/tabs.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_panel.rs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | While a decision card is open on the shown page at rest, its bottom border stands directly above the notice row, the spare rows stand between the conversation and the card, and the schedule line still leads the page. |
| REQ-002 | While the card holds the keys the composer draws no rule above its notice row, and the conversation keeps that row. The chat notice, the status key and the page's top rows keep their behaviour. |
| REQ-003 | The header's right edge says `Updated <age>` from the status read when the page has no chat read of its own. |
| REQ-004 | Walking the bots panel opens no tab and leaves none behind for a bot it passes over; the shown bot gains its tab when its page takes the keys (`Enter` or `Tab`). |
| REQ-005 | A quiet panel group draws open while every group fits the panel open and folded when it does not; the operator's click folds or opens it and that choice holds whatever room the panel later has. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | The capture world gives shots 130 to 133 the mockups' data: inbox ages (hello 8m, digest 3m), three tabs `archive, hello, digest`, nightly-report's `Upload timed out` failure 12m ago with its schedule and three last-run steps, archive's 1h age, schedule and 18-file run, the Mockup 2 conversation and hello draft, and Mockup 4's failed run record. |
| REQ-007 | The renderer's PNGs carry the palette at a stroke weight that no longer looks faded beside the mockups on the pairs page. |
| REQ-008 | Both capture sets are retaken from the release binary and published, and `retake.sh` reports no shot older than the last crate commit. |
| REQ-009 | The pairs page is republished to its artifact URL with the new shots. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Each of shots 130 to 133 matches its mockup row for row on layout, data and wording.
- **SC-002**: The crate gate passes with at least 1,251 tests plus the new ones and no failure.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | `chat_composer_framed` feeds the notice row, the status key and the page's top rows | Unframing it dropped the schedule line | The rule's absence lives in its own `chat_composer_ruled`; the framed size test stays as it was |
| Risk | A fold default that flips with panel height | A resize or an "open" flips meaning | The operator's choices live in `panel_open` and `panel_folded`, the default only fills the gap |
| Dependency | The capture kit's shim shifts fixture times to now | Ages drift if written against the wrong evening | Write times against the fixture evening `2026-11-25T21:14:00Z` |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The panel's fold default counts entries once per draw, no extra read.

### Security
- **NFR-S01**: No change reaches a write path: the tab and panel changes are view state only.

### Reliability
- **NFR-R01**: Every changed behaviour has a test that fails without the change.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a page with neither a chat nor a status read keeps the label it always drew.
- Maximum input: a transcript taller than the window keeps the card's own cut; the pin adds no row.
- Failure path: a window that ends on a receipt, not the card, keeps its rows where they are.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 14/25 | Five screen surfaces, the capture kit and the published shots |
| Risk | 8/25 | View state only, guarded by the frame and golden suites |
| Research | 6/20 | The gap list is mapped above |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. Design decision taken in this packet: quiet panel groups stand open while the whole panel fits, because all three mockups that show Done draw it open, and a crowded panel still folds them.
<!-- /ANCHOR:questions -->
