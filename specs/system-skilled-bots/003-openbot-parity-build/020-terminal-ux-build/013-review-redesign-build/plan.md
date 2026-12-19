---
title: "Implementation Plan: Phase 13: review-redesign-build"
description: "Rebuild the bots terminal screen to the four approved review mockups in the current Claude Code dark sheet: a reviewed answer flow on the question card, one focus treatment with a mode chip footer, a failed-read state, two-line rows, the page as the panel's preview, timeline backfill and outcome-first sheets. One change per brief, Mistral 5 Flash max for logic and Astra 6.3 for visual layout, each checked against the crate gate and its mockup frame."
trigger_phrases:
  - "review redesign build plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 13: review-redesign-build

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 2021, the `bots-ui` crate at `.skilled/skills/system-skilled-bots/runtime/bots-tui` |
| **Framework** | ratatui with crossterm, one style sheet in `src/style/sheet.rs` |
| **Storage** | None. Every new line reads state the screen already holds from the bots CLI payloads |
| **Testing** | `cargo test` targets (`answer_flow`, `chat`, `panes`, `golden`, `gallery`, `end_to_end`, `pty_smoke`) through `suite-lock.sh` |

### Overview
The change rebuilds the screen to the four mockups of the operator-approved review artifact, whose plain-text frames and ink legend are in `scratch/mockup-frames.md`. The palette stays the current dark sheet, which already holds every hex value the mockups use, so the work is layout, labels, three new bands and the answer flow's state machine. Each step is one brief, verified by the crate gate and, for a visual step, by comparing the frame it draws with its mockup frame.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented: `spec.md` holds REQ-001 to REQ-015 and the operator's scope answers
- [x] Success criteria measurable: SC-001 to SC-003 each name a test or a frame comparison
- [x] Dependencies identified: the cli-mistral-vibe pool `vibe-a-m5flash` and cli-codex with `gpt-6.3-astra`

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `cargo fmt --check` and `cargo clippy --all-targets -- -D warnings` exit 0, and `bash $L "$PWD" cargo test --locked --manifest-path $C/Cargo.toml` sums to at least 1,199 passed with 0 failed
- [ ] Docs updated (spec/plan/tasks, `design/DESIGN.md`, `terminal-screen.md`)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Elm-style update and view. Keys map to actions in `src/keys/`, actions change `State` in `src/update/`, and `src/screens/` and `src/components/` draw `State` through the `Look` built from `src/style/sheet.rs`.

### Key Components
- **Answer flow** (`src/state/overlay.rs`, `src/update/overlay.rs`): the card's cursor starts empty, a pick moves the card into a review state that names the answer, and only Enter in that state writes it. Today the first Enter arms Approve once, which is the safety gap.
- **Card and composer view** (`src/components/question_card.rs`, `src/layout/overlay.rs`, `src/screens/bot_page.rs`, `src/components/composer.rs`): the review line, the sending and receipt lines, the deadline label and the draft-kept notice that stands in for the composer while the card holds the keys.
- **Sheet** (`src/style/sheet.rs`, `src/style/look.rs`, `design/DESIGN.md`): adds the question-chip band, the decision-card surface and the error surface, and draws a failed run as `×` in the error ink, as the mockups do. The `design_md` test keeps the sheet and `DESIGN.md` together.
- **Chrome** (`src/components/header.rs`, `footer_keys.rs`, `tab_strip.rs`, `sidebar.rs`, `group_heading.rs`, `src/screens/bot_panel.rs`): the next-question cue, the mode chip with ranked keys, the tab glyphs, the `BOTS 4 / SELECT` heading, uppercase group headings with counts and stable two-line rows.
- **Page** (`src/screens/bot_page.rs`, `src/layout/chat.rs`, `src/components/empty_state.rs`, `welcome.rs`, `schedule_line.rs`, `detail_block.rs`, `health_page.rs`): the failed-read state, timeline backfill, the last-run summary, the preview outcome block while the panel holds the keys and the outcome-first run detail sheet.

No new module, dependency or option is added. The three bands are entries in the existing closed `Inks` list, because the mockups draw three surfaces the sheet has no ink for, and the preview reuses the page rather than adding a view (operator answer A).

### Data Flow
The CLI reads land in `State` as today. The preview outcome derives from the shown bot's waiting question or last failed run, both already in `State`. The answer flow adds one review state to the overlay; a write still goes through the existing answer effect, so the CLI write path is unchanged.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `src/state/overlay.rs` `default_row` | Picks the row the first Enter arms | update | `answer_flow` test: Enter, Enter on a fresh card writes nothing |
| `src/update/overlay.rs` card keys | `y` and `n` send at once, Enter arms then sends | update | `answer_flow` tests drive each key and assert the written answers |
| Docked answer panel keys | `y` and `n` send at once | unchanged (spec open question 1) | Its existing tests stay green |
| `src/keys/*.rs` key rows | Feed the footer and help | update | `render_keys` and `keys` golden |
| `tests/golden/*.txt`, `design/*mockups.md` | Pin every drawn cell | update through `write-frames.sh` and `BOTS_GOLDEN_WRITE=1` only | Each diff read before the next brief |
| `../../skilled-bot-status/references/terminal-screen.md` | Operator key and screen reference | update | `rg` for each new key and state |

Required inventories:
- Same-class producers: `rg -n 'default_row|ApproveOnce|Deny|SendArmed' $C/src` before T004 and T005.
- Consumers of changed symbols: `rg -n 'CHAT_ERROR_NOTE|pane_rule_focus|failed:' $C/src $C/tests`.
- Matrix axes: card state (fresh, picked, sending, refused, landed) by key (Enter, digit, `y`, `n`, arrows, Esc), and colour tier (truecolor, 256, 16, mono, ascii) for every new role.
- Algorithm invariant: no answer is written unless the review line named it and the next key was Enter.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup records the baselines and the target frames. Implementation lands the answer flow first, then the failed read, the sheet, the chrome, the page and the sheets, one brief each. Verification reruns the crate gate, the release `pty_smoke`, the mockup comparison, the captures and the review.

Each brief goes to one executor:
- **Mistral 5 Flash max** through `quota-failover-run.cjs vibe` (pool `vibe-a-m5flash`) for state, key and logic tasks.
- **Astra 6.3 medium** through `codex exec --model gpt-6.3-astra -c model_reasoning_effort="medium" --sandbox workspace-write` for the visual-layout tasks, and for any Mistral result whose frame misses its mockup (operator: "let astra develop ui if needed").

After every brief: read the diff, run the crate gate through `$L`, regenerate frames with `design/write-frames.sh` and `BOTS_GOLDEN_WRITE=1`, read the frame diff, and for a visual task compare the frame with `scratch/mockup-frames.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Key-to-action and reducer steps of the answer flow, age labels, outcome derivation | `cargo test --lib`, `tests/answer_flow.rs` |
| Snapshot | Every changed frame in all colour tiers, plus four 100-column frames drawn from the mockup data | `tests/golden.rs`, `tests/panes.rs`, `tests/chat.rs`, `tests/gallery.rs` |
| Integration | The release binary in a pty | `tests/pty_smoke.rs` with `--release` |
| Manual | Retaken capture shots 05, 10, 100, 105, 114, 118, 120, 122, 123 and 128 beside the review's Current shots | The capture harness in `019-one-screen-redesign/008-docs-and-pictures/scratch/capture/` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| cli-mistral-vibe pool `vibe-a-m5flash` (vibe 3.2.4) | External | Green, checked 2026-12-19 | Logic briefs move to Astra 6.3, recorded in the summary |
| cli-codex 0.177.4 with `gpt-6.3-astra` | External | Green, a read-only dispatch returned 2026-12-19 | Visual briefs move to Mistral and get an extra frame check |
| `suite-lock.sh` in the primary checkout's `.skilled/skills/.state/openbot-build/` | Internal | Green | Full suites run unlocked and timing tests may flake |
| No new crate dependency | Internal | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: an answer is written without a review in any test or capture, or the crate gate stays red after three fixes for the same symptom.
- **Procedure**: every brief lands as its own commit on `worktrees/785-bots-tui-review-redesign`, so `git revert <sha>` undoes one step. Before merge, the whole build is dropped by removing the worktree through sk-git, and `main` is untouched.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Answer flow ──► Failed read ──► Sheet ──► Chrome ──► Page and sheets ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup (T001-T003) | 012-crate-move merged | Every brief |
| Answer flow (T004-T008) | Setup | The card's frames and the footer's `REVIEW` mode |
| Sheet (T010-T011) | Answer flow | Every visual task, since they draw with its bands and glyph |
| Chrome and page (T012-T024) | Sheet | Frames and the mockup comparison |
| Verification (T025-T031) | Every implementation task | Merge |
<!-- /ANCHOR:phase-deps -->
