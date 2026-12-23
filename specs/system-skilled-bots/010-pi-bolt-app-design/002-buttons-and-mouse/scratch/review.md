## Gate Validation Result

Gate type: post_execution. Task ID: specs/system-skilled-bots/010-pi-bolt-app-design/002-buttons-and-mouse. Result: PASS. No P0 finding and no open P1 finding, so the verdict table gives APPROVED. Three P2 suggestions follow.

**Overall assessment**: APPROVED
**Files reviewed**: 35 files under `.skilled/skills/system-skilled-bots/runtime/bots-tui` (src and tests). All read through `change.diff`; the source around each hunk was read for app.rs, update/mod.rs, update/overlay.rs, screens/buttons.rs, screens/bot_page.rs, screens/mod.rs, layout/frame.rs, layout/overlay/card.rs, components/footer_keys.rs, components/question_card.rs, components/button_look.rs, state/mod.rs, state/card.rs, state/pointer.rs and event.rs
**Baseline used**: sk-code (`sk-code-review`), the floor of `references/review-core.md` sections 2 to 8, plus the packet's own spec.md and acceptance-criteria.md as the declared contract
**Surface evidence used**: UNKNOWN (the resolver could not run, see Not checked)
**Quality gate evidence**: absent (the caller reports cargo test 1,626 passed, 0 failed, clippy and fmt clean, but no sk-code-quality verdict was handed over)
Rule sources: none. Overrides: none. Refused: none. Ignored: none. Conflicts: none

Advisory score: 91/100 (advisory only, the verdict follows severity alone)
- Correctness 27/30: every guard traced end to end, one residual race remains (finding 3)
- Security 24/25: terminal input handling reviewed, no vulnerability found, the accidental-send surface this packet owns is guarded at press, release and send
- Patterns 19/20: matches the repository's module, doc and test conventions, the architecture test was updated for the new screens dependency
- Maintainability 13/15: one button list feeds press, hover and settle so they cannot disagree, but two hit paths (buttons() and card_answer_at) still coexist
- Performance 8/10: point-only batches skip the draw, but buttons() refits the footer bar and the card view on every pointer message

## Findings

### P0 - Critical

None.

### P1 - High

None. The specific hazards the dispatch named were each traced and hold: a double click on Send sends once and the second press is held (app.rs:436-438, update/mod.rs:758); a slip off the button does nothing (update/mod.rs:776-779); the click that brings the window forward is held whether the focus event arrives before or after it (app.rs:462-463, Focus::Unknown default keeps the guard silent on terminals without focus reports); a button that just came to stand is held (app.rs:470-473 with the stood rebuild at app.rs:858); a locked Yes is neither a button nor choosable because `numbers()` and `choose()` share `can_choose` (state/card.rs:1948, state/card.rs:1386, state/card.rs:2000); no key changed meaning (the footer Enter words are byte-identical via `send_words`, and the suite delta is green per the caller).

### P2 - Suggestion

1. [components/footer_keys.rs:808] Footer hit-testing rebuilds the hint bar without the header overflow the draw includes
   - Case: a window too narrow for the header's warning, so `header::draw_top_bar` hands it back (screens/mod.rs:177) and the footer status line lengthens. `fit` sizes the hint bar against the status text, so the bar `footer_keys::draw` renders (screens/mod.rs:180-186, overflow passed) can place hints at different cells than `drawn_bar` hit-tests (footer_keys.rs:800-808, None passed). A click on a drawn hint cell runs the key the hit-test bar places there.
   - Evidence: `fit` narrows the bar by the status size and can truncate it to the first hint (footer_keys.rs:736-760). The old `key_at` passed None too, so the mismatch is pre-existing. The new `footer_buttons` (footer_keys.rs:813) and the `Button::Footer(key, words)` identity inherit it, and the hover highlight in `draw` matches against the draw-time bar.
   - User impact: a click can run a key whose words are not drawn at that cell. Guarded today by `press_held` and, for Enter, by the card's seen guard, but the words the operator reads are not necessarily the words that act.
   - Recommended fix: thread the same overflow into `drawn_bar`, for example by storing the handed-back flag in state when the header draws, so draw and hit-test read one bar.
   - Finding class: instance-only.

2. [screens/buttons.rs:85-88] An answer's hit rect is wider than its drawn button
   - Case: with the mouse on, an open card draws an answer's button at cells `edge+1 .. edge+width+1` (layout/overlay/card.rs:1948) but hit-tests it at `0 .. open.width` (screens/buttons.rs:85-88). A press and release on the card's border cell or the chosen mark cell of an answer row chooses that answer.
   - Evidence: the comment at buttons.rs:83-84 states the intent. The choose is guarded (`press_held` in `Card::click`, state/card.rs:1399, and the lock in `can_choose`) and reversible, and no send is reachable from an answer rect because `on_click` sends only for `Button::Send` (update/mod.rs:888) and the Send rect stands on a different row.
   - User impact: low. A click on the card's edge can choose an answer the operator did not mean, visible on the next frame and undoable with Change.
   - Recommended fix: none required. If the width is not load-bearing, narrow the rect to `button.cells`.
   - Finding class: instance-only.

3. [app.rs:470-473] A click queued behind messages that move the card is read against the undrawn layout
   - Case: the drive loop feeds every queued message before it draws (app.rs:1062-1082). If a read or a scroll that moves the open card's screen rows is batched ahead of a Press and Release, `button_at` reads the new layout while the operator still sees the old frame. The settle guard compares button values without their cells (`shown == button`, app.rs:473), so a button that stood anywhere counts as stood, and `Card::choose` (state/card.rs:1386) has no seen guard while `press_enter` has one (state/card.rs:1580). Sequence: card open with an answer chosen, Send drawn and standing over 300 ms, a burst of replies shifts the card in the same batch as the operator's click on the cell Send now occupies, the press arms Send, the release sends.
   - Evidence: the guard structure is verified in source. The geometry precondition, that a batched read moves the open card's rows without touching the card's turn, is not verified (the `chat_window` scroll logic was not read). The same reinterpretation window existed before this diff for the choose path and the footer Enter hint. The diff narrows it because the release re-derives the button, but the new card Send button adds a send target inside the window.
   - User impact: if the geometry holds, one click can send an answer the operator did not see under the pointer. Confidence in the full sequence is low.
   - Recommended fix: compare cells as well as the button in the `stands` check, or hold any press whose cell's button changed since the last whole frame.
   - Finding class: class-of-bug.

## Removal/Iteration Plan

None. No removal opportunity found in the diff.

## Next Steps

1. The orchestrator fills the acceptance rows in `acceptance-criteria.md` from this verdict and the caller's suite run. That is the operator's action, and nothing is blocked on the review.
2. Optional, non-blocking: fix finding 1 by threading the header overflow into `drawn_bar`, and finding 3 by comparing cells in the `stands` check.
3. Adversarial self-check (Hunter, Skeptic, Referee) ran on three candidate P1 findings, the footer mismatch, the answer hit width and the batch race. All three were downgraded to P2: the first is pre-existing with an unverified trigger, the second is deliberate and guarded, the third has a named but unproven geometry. Positive observation: the press-arms, release-acts design with one shared button list is the right shape for this hazard class, and each spec danger has a test that fails without its guard.

Not checked: the resolver `sk-code-quality/scripts/quality-gate.cjs --explain` and the report checkers `check-review-final-line.js` and `check-review-findings.js` could not run because this session has no shell, so surfaces, overrides and the script checks are unverified. Also unverified: the header overflow trigger (header.rs, status_line.rs, key_fit.rs unread), the `chat_window` scroll geometry behind finding 3, whether any production code still emits `Msg::Click` (no grep available), and the files read only through the diff (selection.rs, style/look.rs, style/sheet.rs, update/live.rs, layout/chat.rs in full, most test files).

\n
Review status: APPROVED
