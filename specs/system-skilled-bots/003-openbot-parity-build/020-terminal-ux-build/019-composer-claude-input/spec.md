---
title: "Feature Specification: Phase 19: composer-claude-input"
description: "The bots screen's composer puts a WRITE chip and the bot's name in front of the prompt, so the input row spends columns on labels before the text starts. This phase draws it the way Claude Code draws its input: the bot's name in capitals at the right end of the top rule, and an input row holding only the prompt and the text."
trigger_phrases:
  - "composer claude input"
  - "phase 19 composer claude input"
  - "composer bot name in the rule"
  - "drop the write chip from the composer"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 19: composer-claude-input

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
| **Branch** | `worktrees/788-composer-claude-input` |
| **Parent Spec** | ../spec.md |
| **Phase** | 19 of 19 |
| **Predecessor** | 018-mockup-pairs-fidelity |
| **Successor** | None |
| **Handoff Criteria** | No Unmet row in `acceptance-criteria.md`, crate gate green, both capture sets retaken and published |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 19** of the terminal UX build. It changes one drawing: the chat composer.

**Scope Boundary**: The composer's top rule and its input rows, the tests and goldens that read them, the design frames and the published shots. No key, no state field and no footer row changes.

**Dependencies**:
- 018 merged to main (`7745fbe4c2b`), so the composer starts from 018's pinned card and notice row.

**Deliverables**:
- The crate change with its tests, goldens and `design/*.md` frames.
- Both capture sets retaken and published, and the pairs page republished.

**Supersedes**: The composer drawn in the approved Mockups 1 and 2 (`013-review-redesign-build/scratch/mockup-frames.md`), which put `WRITE  <bot>` in front of the prompt. The operator replaced that drawing on 2026-12-20, so the left side of the pairs page still shows the old chip while the right side shows the new composer.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The composer's first input row opens on a `WRITE  <bot>` chip before the `❯` prompt, so the labels take 15 columns at the bot `hello` before the text starts. The operator asked (2026-12-20, with three Claude Code screenshots) for an input "more like Claude name of chat like claude does 1:1 and not too much in input itself that blocks text".

### Purpose
The composer reads like Claude Code's input: a top rule that ends on the bot's name in capitals (`──── ARCHIVE ─`), then a row that holds only `❯ ` and the text, closed by the screen's own rule.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Mockup 1's composer rows in `design/mockups.md` at main `7745fbe4c2b`, read with `git show 7745fbe4c2b:.skilled/skills/system-skilled-bots/runtime/bots-tui/design/mockups.md | sed -n 95,97p`:
```text
                         │
                         │ ────────────────────────────────────────────────────
                         │ WRITE  archive ❯   Message archive
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Put the shown bot's name, in capitals, as the last field of the composer's top rule, after the hidden-row counts and the stash mark.
- Drop the `WRITE  <bot>` chip from the input rows, so the first row opens on `❯ ` in the page's own text column and a wrapped row starts two columns in.
- Move the caret column and the click-to-caret column to the new row start.
- Re-record the goldens and `design/*.md` frames, and update `DESIGN.md` and the crate README.
- Retake and publish both capture sets, and republish the pairs page.

### Out of Scope
- The footer's `WRITE` mode chip - it still names the mode, as the operator's request keeps it.
- A queue count beside the name - the operator chose the name alone ("Uppercase, like Claude").
- Redrawing Mockups 1 and 2 - they are the approved record of the earlier design; this spec names that they are superseded.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | Modify | Name on the rule, no chip on the rows, tests |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | Modify | `composer_label` replaces the chip helpers, draft width without the lead |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | Modify | Click-to-caret column |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs`, `tests/panes.rs` | Modify | Composer assertions |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/*.txt`, `design/mockups.md`, `design/chat-mockups.md` | Modify | Re-recorded frames |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md`, `README.md` | Modify | The composer's description |
| `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md` | Modify | The packet copy of the frames |
| `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/**` | Modify | Retaken shots, index and contact sheet |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/design/mockups.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The framed composer's top rule ends on the bot's name in capitals, `─ HELLO ──` for the bot `hello`, after any count or stash field. |
| REQ-002 | The input row holds only `❯ ` and the text or hint, with no `WRITE` and no bot name, and the caret stands after the prompt's two columns. |
| REQ-003 | The crate gate passes with no failure and at least the 1255 baseline tests. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | A rule too narrow for every field drops the stash first and the name last, and a narrow page keeps the name on the rule. |
| REQ-005 | While the open card holds the keys, the notice row keeps no prompt and the rule does not draw. |
| REQ-006 | Both capture sets are retaken and published, and `retake.sh` prints `0 older than the last crate commit`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `design/mockups.md` Mockup 1 reads `──── ARCHIVE ──` over `❯   Message archive`.
- **SC-002**: The crate gate prints `failed 0` with `passed` at 1255 or more.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The capture key scripts wait on composer text | A wait on the chip would hang a shot | The waits read `❯ h` and `Message <bot>`, which the new row still draws; checked with `rg -n "WRITE" shots-*.tsv`, which finds none |
| Risk | A click on the draft lands one chip's width off | Med | `composer_index_at` now subtracts the prompt's two columns alone, and the chat test clicks the sixth character and reads index 5 |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty draft draws `❯   Message hello` under the named rule, the caret at column 2.
- Maximum input: a ten-line draft shows six rows and the rule reads `↑ 4 more lines ─ HELLO ──`.
- Failure path: a rule 12 columns wide holds no field and draws a plain rule.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Three source files, two test files, re-recorded frames |
| Risk | 6/25 | Drawing only, no key or state change |
| Research | 3/20 | The target is three operator screenshots |
| **Total** | **17/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. Name style, workspace and spec folder were answered by the operator on 2026-12-20.
<!-- /ANCHOR:questions -->

---
