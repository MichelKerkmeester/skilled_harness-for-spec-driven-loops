---
title: "Feature Specification: Phase 13: review-redesign-build"
description: "The bots terminal screen gives too little priority to the operator's next decision: the question card and the composer both answer Enter, focus is weaker than the open tab, a failed read looks like an empty conversation and the footer reads like a manual. This child builds the nine findings and four mockups of the review in the current dark palette and glyphs."
trigger_phrases:
  - "review redesign build"
  - "phase 13 review redesign build"
  - "bots terminal review redesign"
  - "question card review state"
  - "bots tui mode chip footer"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 13: review-redesign-build

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-19 |
| **Branch** | `worktrees/785-bots-tui-review-redesign` |
| **Parent Spec** | ../spec.md |
| **Phase** | 13 of 13 |
| **Predecessor** | 012-crate-move |
| **Successor** | None |
| **Handoff Criteria** | Every row of `acceptance-criteria.md` is Met, the crate gate passes through `suite-lock.sh` and the worktree merges into `main` through sk-git finish |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 13** of the terminal UX build. It builds the review of the bots terminal screen that the operator marked Build on all thirteen items: four mockups and nine findings.

**Scope Boundary**: the `bots-tui` crate at `.skilled/skills/system-skilled-bots/runtime/bots-tui/`, its frame documents and tests, and the key and screen reference `terminal-screen.md`. The bots runtime, its CLI payloads and the palette's hex values stay as they are.

**Dependencies**:
- 012-crate-move is Complete, so the crate lives at its skill path.
- The review text and its mockups, kept in this folder's `scratch/review.md`.

**Deliverables**:
- The nine findings built as the requirements below.
- Regenerated frames in `design/mockups.md`, `design/chat-mockups.md` and `tests/golden/`.
- Fresh captures of the review's Current shots, compared in the implementation summary.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
On the pinned question card the first Enter arms Approve once and a second Enter sends it, while the composer under the card also says Enter. A stray pair of presses can approve a request the operator meant to type past. Focus, failed reads and the footer have the same weakness: the strongest signal on screen answers which bot is open, not where the next keystroke goes or what it will do.

### Purpose
The screen shows at a glance what needs attention, what has the keys and what the next key will do, and no single key on the card sends an answer the operator has not reviewed.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Captured on 2026-12-19 at `a4677d532ee` in the worktree, from the repository root, with `C=.skilled/skills/system-skilled-bots/runtime/bots-tui`.
```text
$ rg -n "No messages yet. The last read failed" $C/src
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/empty_state.rs:21:pub const CHAT_ERROR_NOTE: &str = "  No messages yet. The last read failed.";
$ rg -c "armed: Approve once" $C/tests/golden/chat.txt
4
$ rg -n "expires in" $C/design/mockups.md | head -1
241:                         │   ? hello asks · Decision         expires in 23h
$ rg -n "Alt\+N" $C/design/mockups.md | wc -l
0
$ sed -n 297p $C/design/mockups.md
 Enter arm   ↑↓ move   1-9 pick   t type   n deny   y approve once   Esc close   Tab bots   Ctrl+D exit
$ cargo test --locked --manifest-path $C/Cargo.toml   # summed over every target
passed 1199 failed 0 ignored 0
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Rebuild the question card's answer flow: no preselected answer, an explicit pick, a review line that names the answer and its recipient, Enter sending only the reviewed answer, and the composer replaced by a draft-kept notice while the card holds the keys.
- Give whatever takes the keys one focus treatment, bold primary ink with the `❯` marker, and open the footer with a mode chip and at most five ranked keys plus `? help`.
- Use the page as the bots panel's preview: while the panel holds the keys, the page is titled as a preview and a waiting or failed bot's page leads with an outcome block.
- Match the four mockups of the operator-approved review artifact in layout, labels, glyphs and ink roles, with `scratch/mockup-frames.md` as the target frames.
- Replace the empty-conversation copy after a failed read with a failure state that names the cause and the `r` and `d` keys, and refuse a send while the read has failed.
- Draw needs-you and failed bots as stable two-line rows, with the question or failure reason on line two and the age right-aligned.
- Lead the start screen with the waiting work: `Alt+N` and the waiting count in the header, and a last-run summary in place of generic key help.
- Fill the timeline with earlier turns before padding, order diagnostic sheets outcome first, and colour a deadline only near expiry.

### Out of Scope
- The review's proposed graphite and blue palette - the operator kept the Claude Code dark palette and glyphs ("the mockups dont look like claude code dark anymore").
- The review's four responsive tiers for the bots panel - the operator's choice of A excludes them, so the panel keeps its quarter-width rule between 25 and 40 columns in `style/metrics.rs`.
- A separate preview view - the operator chose the page as the preview ("A: page as preview") after Astra 6.3 compared mockup 3 with the screen. Moving through the panel still opens a tab per bot.
- The bots runtime and its CLI payloads - every new line reads fields the payloads already carry.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `src/state/overlay.rs` | Modify | `default_row` arms nothing on a decision |
| `src/update/overlay.rs` | Modify | On the card `y`, `n` and digits pick into review rather than send |
| `src/components/question_card.rs`, `src/layout/overlay.rs` | Modify | Review line, sending line and deadline label |
| `src/screens/bot_page.rs`, `src/components/composer.rs` | Modify | Draft-kept notice in place of the composer, failed-read state, send refusal |
| `src/components/empty_state.rs` | Modify | Failure state copy in place of `CHAT_ERROR_NOTE` |
| `src/style/sheet.rs`, `design/DESIGN.md` | Modify | Focus treatment and the mode-chip bands |
| `src/state/attention.rs`, `src/layout/chat.rs` | Modify | The shown bot's outcome while the panel holds the keys, and the rows it takes |
| `src/components/footer_keys.rs`, `src/keys/*.rs` | Modify | Mode chip and the ranked key cut |
| `src/components/sidebar.rs`, `src/components/activity_row.rs` | Modify | Stable two-line rows |
| `src/components/header.rs`, `src/components/welcome.rs` | Modify | Next-question cue and last-run summary |
| `src/layout/chat.rs` | Modify | Timeline backfill before padding |
| `src/components/health_page.rs`, `src/components/detail_block.rs`, `src/components/pane_frame.rs` | Modify | Outcome-first diagnostic sheets |
| `src/text/age.rs` | Modify | Distant deadlines as dates |
| `design/mockups.md`, `design/chat-mockups.md`, `tests/golden/*.txt` | Modify | Regenerated frames |
| `../../skilled-bot-status/references/terminal-screen.md` | Modify | Keys and states the change adds |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/overlay.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The card opens with no answer selected: Enter with no cursor arms nothing and sends nothing. |
| REQ-002 | On the card, a digit, `y`, `n` or arrows plus Enter only pick an answer into review. The review line names the answer and the bot and says nothing was sent. Only the next Enter sends that answer. |
| REQ-003 | While the card holds the keys, the composer is replaced by a notice that the bot's draft is kept. After the answer lands, the draft is back in the composer. |
| REQ-004 | After a failed read, the page shows a failure state that names the cause and the `r` retry and `d` details keys, not "No messages yet". A send from that page is refused with a note and writes nothing. |
| REQ-005 | The crate gate stays green: fmt, clippy with `-D warnings`, every test target through `suite-lock.sh` and the release `pty_smoke`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | Whatever holds the keys draws in bold primary ink with the `❯` marker, the selected bot row and the picked answer sit on the selected-row band, and the open tab keeps its reverse video. No other element takes that bold-plus-marker treatment. |
| REQ-007 | The footer starts with a mode chip (`WRITE`, `REVIEW`, `BOTS` or `RUN`) in bold on the operator-message band, or on the question band for `REVIEW`, then at most five keys for that mode with the primary key bold, and `? help`. |
| REQ-008 | A needs-you or failed bot draws as two lines in both selected and unselected states: glyph, name and right-aligned age, then the question or failure reason. |
| REQ-009 | While any question waits, the header shows `Alt+N Next question` and `N need you` in the question ink. The welcome page shows the shown bot's last run in place of the generic key list. |
| REQ-010 | A transcript longer than its window fills every row with earlier lines, and the earlier marker counts only lines that are really hidden. |
| REQ-011 | The run detail sheet leads with the outcome and its consequence, then what happened, where to look and the run record. The health and settings sheets take the page's full height. |
| REQ-012 | A deadline more than 24 hours away reads as a date in the faint ink. Only one within an hour takes the stale ink. |
| REQ-013 | Each changed behaviour has a snapshot or unit test, and the frame documents, golden files and `terminal-screen.md` match the new screen. |
| REQ-014 | While the bots panel holds the keys, the page title reads `PREVIEW <bot>` with `Enter Open tab`, the panel heading reads `SELECT`, and a failed or waiting bot's page opens with an outcome block on the error or question surface (reason, then consequence), then schedule and next run, the last run's steps, delivery and the `a` key line. |
| REQ-015 | For each of the four mockups a golden frame at 100 columns, drawn from the same fixture data, matches the frame in `scratch/mockup-frames.md` in layout, labels and glyphs, and each role draws in the ink the mockup legend names. The implementation summary lists every remaining difference and its reason. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: In the card tests, the sequence Enter, Enter on a freshly opened decision card writes no answer, and pick then Enter writes exactly the picked one.
- **SC-002**: The crate's summed test count is at least the baseline 1,199 with 0 failed, and the retaken capture shots 05, 118, 120, 122 and 128 show the new states.
- **SC-003**: Each of the four mockup golden frames matches its target frame in `scratch/mockup-frames.md` except for the differences the implementation summary lists.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Mistral 5 Flash max through the cli-mistral-vibe pool, with Astra 6.3 through cli-codex for UI | Build stalls if the pool account hits its limit, or a frame drifts from its mockup | One change per brief and every result checked against the crate gate and its mockup frame. A visual brief, or one whose frame misses its mockup, goes to Astra 6.3 (operator: "let astra develop ui if needed") |
| Risk | The answer flow is the safety path for approvals, and a wrong edit could send an answer | High | Each card change lands with a test that drives the keys and asserts the written answers, and the answer-flow tests run after every brief |
| Risk | Frame rewrites hide an unintended change in a large diff | Med | Frames are rewritten only by `design/write-frames.sh` after each brief, and each diff is read before the next brief |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A frame still draws within the tick it is asked for. No change adds a CLI read per frame, because every new line reads state the screen already holds.
- **NFR-P02**: N/A, the screen serves one operator and has no throughput target.

### Security
- **NFR-S01**: No answer is written unless the operator saw it in the review line and pressed Enter on it.
- **NFR-S02**: The failure state prints the runtime's first stderr line through the existing printable filter, so no control sequence reaches the terminal.

### Reliability
- **NFR-R01**: The crate gate passes on every commit of the build.
- **NFR-R02**: The ASCII and sixteen-colour tiers keep a stand-in for every glyph and role the change adds.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a card whose bot has no draft shows the notice without a draft line, and restores nothing after the answer.
- Maximum input: at 80 columns a two-line row clips the question with the ellipsis glyph before it drops the age.
- Failure path: a refused answer keeps the reviewed pick and offers retry, and a send from a failed read writes nothing and shows the refusal note.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 18/25 | About 20 source files, three frame documents and one reference, roughly 1,500 changed lines |
| Risk | 15/25 | The approval path changes, guarded by the answer-flow tests |
| Research | 6/20 | The review names each cause with file and line, checked on 2026-12-19 |
| **Total** | **39/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Do `y` and `n` still send at once in the docked answer panel? Decision: yes. The finding is about the pinned card, and the docked panel keeps its keys.
- Does the grant row keep its own confirm line? Decision: yes. Its review is the confirm line it already has.
<!-- /ANCHOR:questions -->

---
