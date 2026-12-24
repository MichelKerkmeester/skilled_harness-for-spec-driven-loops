# Iteration 2: F-1-004 — Quantify gap weights, verify phases 2-5 delivery, composer and palette vs Pi

## Focus
Frontier node F-1-004 (iteration 2, broadened angle): Quantify the weight of each gap found in iteration 1, verify whether phases 2-5 delivered what packet 001 proposed, and examine the composer, question card, and color palette against Pi.

The reducer marked all tracked questions resolved after iteration 1. Per dispatch instructions, convergence before maxIterations is telemetry only; this iteration broadens the review angle rather than synthesizing early.

## Findings

1. **The composer is explicitly modeled on Claude Code, not Pi.** The module docstring states "the line a chat draft is written on, drawn the way Claude Code draws its input." This is a second non-Pi reference alongside the Orca color matching found in iteration 1. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs:5]

2. **Buttons exist in code but no golden frame ever shows them.** `state.mouse` defaults to `false` (state/mod.rs:468), and `buttons()` returns an empty vector when `!state.mouse` (buttons.rs:36-38). The golden test harness never sets `mouse = true`, so `button_cells` is never called in any golden frame. Button rendering regressions are invisible to the test suite. The card_opens.rs integration tests do set `state.mouse = true` (lines 228, 712, 747) but those are assertion-based, not golden-frame-based. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs:468] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/buttons.rs:36-38] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/card_opens.rs:228]

3. **Chrome overhead at 80x24 consumes 5 of 24 rows (21%) before any message draws.** The golden frame "Chat, loaded 80x24 color" (chat.txt:1131-1155) shows: row 0 header (`BOTS 2 need you 1 failed Ctrl+N Next question`), row 1 full-width rule, row 2 tab strip (`? hello ×`) plus sidebar title, row 3 rule under header, row 23 footer (`READ Enter Type Esc Bots`). That leaves rows 4-22 (19 rows) for the body, and the composer takes 2 more (rule + input), leaving ~17 rows for messages. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt:1131-1155] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:20]

4. **At 80 columns the sidebar takes 25 of 80 columns (31%).** RULED_SIDEBAR_FROM=60 means the sidebar appears at 80 cols. Width = `cols * 3 / 10` = 24, clamped to RULED_SIDEBAR_MIN=25. The chat pane gets 80 - 25 - 2 (margins) = ~53 columns. Combined with finding 3, the actual conversation area at 80x24 is roughly 53x17 = 901 cells out of 1920 total = 47% of the screen. Pi gives the chat the full terminal. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:34] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:47] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs:644]

5. **The question card draws answers as plain numbered text lines in every golden frame, not as the filled buttons phase 2 proposed.** The "card armed" golden frame (chat.txt:9837) shows `❯ 1  Yes`, `  2  Asks every time`, `  3  No, and tell hello what to do instead` as plain text rows with no fill, no brackets, no button styling. Packet 001 phase 2 proposed `[ 1  Yes ]` bracket-style buttons (research.md:193). The button_look.rs code exists (button_cells fn, Ink::Button/ButtonLit fills) and is called from question_card.rs:64, but only when mouse is enabled, which no golden frame does. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt:9837] [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md:193] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs:64]

6. **The composer frame adds 4 columns of padding (COMPOSER_FRAME_COLUMNS=4) plus 1 rule row (COMPOSER_FRAME_ROWS=1) above the input.** The composer draws a rounded frame when body_rows >= 9 (COMPOSER_FRAMED_ROWS=9, metrics.rs:75). At 80x24 the body has 19 rows, so the framed composer draws: 1 rule row + input row + 4 columns of horizontal frame padding on each side. Pi's input is a single line with a prompt glyph and no surrounding frame. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:425] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:467] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:75]

7. **TITLE_ROW_FROM_ROWS=24 adds yet another chrome row at 24+ rows.** At exactly 24 rows (the golden test size), `titles_rows(24)` returns true, adding a title row under the header rule for each pane. This is on top of the 2 CHROME_ROWS. At 25+ rows the overhead grows rather than shrinks. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:23] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:66-68]

8. **Phases 2-5 partially delivered but the visual result still does not match Pi.** Phase 2 (buttons): code exists (button_look.rs, buttons.rs) but is untested by golden frames and invisible without mouse. Phase 3 (Pi look: thoughts in grey italics, steps as coloured boxes): the working line still renders as one `⠦ working 14s` row (working_line.rs:49), not a growing thought. Phase 4 (live command output): not verified in any golden frame at 80x24. Phase 5: not assessed in this iteration. The root cause from iteration 1 (design matched to Orca, not Pi) was never addressed. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs:49] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:3]

## Ruled Out
- Reading Pi TUI source directly: owned by vibe-1 (node F-1-001). This iteration uses packet 001's verified Pi findings as the baseline.
- Running the app or tests: prohibited by dispatch rules (no Rust build).
- Proposing frontier child nodes: the FRONTIER block printed "no child slots left."

## Dead Ends
- Looking for a golden frame that shows button fills: none exists because the golden harness never sets mouse=true. This is itself a finding (finding 2), not a dead end.

## Edge Cases
- Ambiguous input: none. The broadened angle was specified in frontier-focus.txt.
- Contradictory evidence: DESIGN.md:153 says "Under it stand its newest steps" but no golden frame at 80x24 shows steps under the working line. The design doc and the built app disagree. Recorded as an unresolved contradiction.
- Missing dependencies: none. All source files were readable.
- Partial success: the contradiction in finding 8 (DESIGN.md vs golden frames on steps visibility) could not be fully resolved without running the app, which is prohibited.

## Sources Consulted
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs (lines 1-60)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/buttons.rs (lines 1-80)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs (lines 468, 576-610, 644)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs (full file)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs (lines 155-230, 425, 467)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs (line 64)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt (lines 1130-1160, 9837)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/card_opens.rs (lines 220-260)
- specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md (lines 55-80, 180-210)

## Assessment
- New information ratio: 0.90
- Questions addressed: F-1-004 (gap weight quantification, phase 2-5 delivery verification, composer/palette comparison)
- Questions answered: gap weights quantified (findings 3, 4, 6, 7); phase 2-5 delivery status assessed (findings 2, 5, 8); composer reference identified as Claude Code not Pi (finding 1)

## Reflection
- What worked and why: Reading metrics.rs in full gave every layout constant in one pass. Cross-referencing the golden frame at 80x24 against the constants let me compute exact chrome overhead. Checking state.mouse default explained why no golden frame shows buttons.
- What did not work and why: Could not resolve the DESIGN.md:153 vs golden frame contradiction about steps visibility without running the app, which is prohibited.
- What I would do differently: Nothing significant. The read budget was sufficient. The broadened angle produced 8 concrete findings with exact values.

## Recommended Next Focus
This lineage has reached maxIterations=2. The synthesis phase should consolidate both iterations into research.md. The single highest-impact finding across both iterations is finding 1 of iteration 1 (design matched to Orca, not Pi) combined with finding 1 of this iteration (composer modeled on Claude Code): every visual decision references a non-Pi application, which explains why phases 2-5 did not close the parity gap.
