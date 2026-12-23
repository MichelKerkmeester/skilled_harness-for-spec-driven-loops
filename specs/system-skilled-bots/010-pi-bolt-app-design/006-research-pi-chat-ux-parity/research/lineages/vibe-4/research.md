# Research Synthesis: Pi Chat UX Parity, Frontier Node F-1-004

## Question

Our bots terminal app today: which concrete things in code and golden frames make its chat look and feel worse than Pi, with file and line and weight, and why does it still fall short after phases 002 to 005?

## Answer

The app falls short of Pi for one root cause and eighteen concrete gaps. The root cause: every visual decision references a non-Pi application. The design system was matched to the Orca agent app (DESIGN.md:3, DESIGN.md:179), and the composer was drawn the way Claude Code draws its input (composer.rs:5). Phases 2-5 built features on top of this wrong foundation, so they added Pi-like capabilities without Pi-like appearance.

At 80x24, the actual conversation area is roughly 47% of the screen. Chrome (header, rules, tab strip, footer) takes 5 of 24 rows (21%). The sidebar takes 25 of 80 columns (31%). The composer frame adds 4 columns of padding and 1 rule row. Pi gives the chat the full terminal with a single-line input.

## Root Cause

**The design system targets the wrong reference applications.**

- DESIGN.md:3 states the dark page is "matched to the Orca agent app's dark look"
- DESIGN.md:179 section 6 is titled "AGENT APP MATCH" comparing tokens against "Orca agent app dark"
- composer.rs:5 states the input is "drawn the way Claude Code draws its input"

Every color, layout rule, and component decision was made against Orca or Claude Code, not Pi. This is why phases 2-5 did not close the parity gap: they added features (buttons, colored tool boxes, live thoughts, live command output) without changing the underlying design reference.

[SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:3]
[SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:179]
[SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs:5]

## Gap Inventory with Weights

### Layout and Chrome (highest weight: screen real estate)

1. **Sidebar consumes 25-40 columns (30% of width).** RULED_SIDEBAR_FROM=60, RULED_SIDEBAR_MIN=25, RULED_SIDEBAR_MAX=40, width = cols * 3 / 10 clamped to [25,40]. At 80 cols: 25 columns (31%). At 132 cols: 39 columns (29.5%). Pi has no sidebar. [SOURCE: metrics.rs:34,47,51] [SOURCE: state/mod.rs:644]

2. **Chrome consumes 5 of 24 rows (21%) at 80x24.** Header row, full-width rule, tab strip row, rule under header, footer row. CHROME_ROWS=2 plus tab strip plus rules. At 24+ rows, TITLE_ROW_FROM_ROWS=24 adds another row per pane. [SOURCE: metrics.rs:20,23] [SOURCE: chat.txt:1131-1155]

3. **Composer frame adds 4 columns padding and 1 rule row.** COMPOSER_FRAME_COLUMNS=4, COMPOSER_FRAME_ROWS=1, COMPOSER_FRAMED_ROWS=9. Pi input is a single line with no frame. [SOURCE: chat.rs:425,467] [SOURCE: metrics.rs:75]

4. **Tab strip above conversation.** Open-bot tabs stand on the page's first row. Pi has no tab strip. [SOURCE: DESIGN.md:148] [SOURCE: chat.txt:1133]

5. **Schedule line above transcript.** A "Schedule" line sits on page text row 2. Pi has no schedule line. [SOURCE: chat-mockups.md:30]

### Message Rendering (high weight: every message affected)

6. **Every message carries a timestamp and sender prefix.** turn.rs:32 renders `<clock>  <speaker>` (e.g. `21:02  You`). Message text indented 7 columns. Pi has no timestamp or sender prefix. [SOURCE: turn.rs:32] [SOURCE: chat.txt:1140]

7. **Human messages draw on a full-width #373737 band.** DESIGN.md:53 defines "Message Band `band` `#373737`" behind the operator's chat line. Pi does not band human messages. [SOURCE: DESIGN.md:53] [SOURCE: turn.rs:53-63]

8. **Thoughts draw with a `✻` glyph prefix.** DESIGN.md:108 states thinking is "italic, `✻` in front." Pi uses bare grey italics with no glyph. [SOURCE: DESIGN.md:108]

### Working and Tools (high weight: core agent loop visibility)

9. **Working indicator is one line, not a growing thought.** working_line.rs:49 renders `working {took}` as a single row. Golden frame shows `21:13  ⠦ working 14s`. Pi shows the thought itself growing in grey italics, word by word. [SOURCE: working_line.rs:49] [SOURCE: chat.txt:7585]

10. **Tool calls hidden behind Ctrl+T steps view.** DESIGN.md:154 states "The steps view opens with Ctrl+T." In the main chat, a run shows as one working row. Pi shows each tool call as a full-width coloured box inline. [SOURCE: DESIGN.md:154]

11. **Unresolved contradiction: DESIGN.md:153 vs golden frames.** DESIGN.md:153 says "Under it stand its newest steps" but no golden frame at 80x24 shows steps under the working line. The design doc and the built app disagree.

### Question Card (medium weight: periodic but critical)

12. **Answers draw as plain numbered text, not buttons.** The "card armed" golden frame (chat.txt:9837) shows `❯ 1  Yes`, `  2  Asks every time`, `  3  No...` as plain text rows. Packet 001 phase 2 proposed `[ 1  Yes ]` bracket-style buttons. [SOURCE: chat.txt:9837] [SOURCE: research.md:193]

13. **Buttons exist in code but no golden frame shows them.** state.mouse defaults to false (state/mod.rs:468), buttons() returns empty without mouse (buttons.rs:36-38). Button rendering regressions are invisible to the test suite. [SOURCE: state/mod.rs:468] [SOURCE: buttons.rs:36-38]

### Phase 2-5 Delivery Assessment

14. **Phase 2 (buttons): code exists, visually unverified.** button_look.rs and buttons.rs implement button cells and fills, called from question_card.rs:64 and bot_page.rs:262. But no golden frame exercises this path because the test harness never sets mouse=true.

15. **Phase 3 (Pi look): not delivered.** The working line still renders as one `⠦ working 14s` row, not a growing thought in grey italics. Thoughts still draw with `✻` prefix.

16. **Phase 4 (live command output): not verified.** No golden frame at 80x24 shows live command output inline in the chat.

17. **Phase 5: not assessed** in this lineage (owned by another node).

18. **Root cause never addressed.** The Orca/Claude Code design reference was never changed to Pi, so all phases built on the wrong foundation.

## What Pi Does Differently (from packet 001 baseline)

- Full terminal width for chat, no sidebar
- Single-line input with prompt glyph, no surrounding frame
- No header bar, minimal single-line footer
- No tab strip, no schedule line
- No timestamp or sender prefix on messages
- No band behind human messages
- Thoughts in bare grey italics, growing word by word
- Tool calls as full-width coloured boxes inline in the chat stream
- Question card answers as `[ 1  Yes ]` bracket-style buttons

## Recommended Closes (ranked by impact)

1. **Change the design reference from Orca/Claude Code to Pi.** Re-derive every color, spacing, and layout rule against Pi's actual rendered output. This is the root cause fix.

2. **Remove or collapse the sidebar.** Make it overlay or hidden by default. Pi gives the chat full width.

3. **Strip chrome rows.** Remove the header bar, tab strip, and schedule line. Reduce to a single-line footer like Pi.

4. **Remove timestamp and sender prefixes.** Let messages flow as a continuous stream.

5. **Make the working line a growing thought.** Show the actual thought text in grey italics, not a one-line spinner.

6. **Show tool calls inline.** Coloured boxes in the chat stream, not behind Ctrl+T.

7. **Fix the golden test harness to set mouse=true.** So button rendering is actually tested.

8. **Remove the composer frame.** Single-line input with prompt glyph, no rounded frame, no 4-column padding.

## Fixed Decision Conflicts

None identified. The two fixed decisions (stored secrets never on screen, sending an answer takes two deliberate steps) do not conflict with any Pi parity gap found in this lineage. The two-step send rule is actually more conservative than Pi's one-click send, which packet 001 identified as a known weak spot.

## Supported Claims

1. The design system targets Orca, not Pi (DESIGN.md:3, DESIGN.md:179). Every color and layout rule was derived against Orca.
2. The composer targets Claude Code, not Pi (composer.rs:5).
3. The sidebar takes 25-40 columns (30% of width) at 60+ columns (metrics.rs:34,47,51; state/mod.rs:644).
4. Chrome takes 5 of 24 rows (21%) at 80x24: header, rule, tab strip, rule, footer (chat.txt:1131-1155; metrics.rs:20).
5. At 80x24 the conversation area is roughly 47% of the screen (derived from findings 3 and 4).
6. Every message carries a timestamp and sender prefix (turn.rs:32; chat.txt:1140).
7. Human messages draw on a #373737 band (DESIGN.md:53; turn.rs:53-63).
8. Thoughts draw with a `✻` prefix, not bare grey italics (DESIGN.md:108).
9. The working indicator is one line, not a growing thought (working_line.rs:49; chat.txt:7585).
10. Tool calls are hidden behind Ctrl+T, not inline (DESIGN.md:154).
11. Question card answers draw as plain text, not buttons, in every golden frame (chat.txt:9837).
12. Buttons exist in code but no golden frame exercises them because state.mouse defaults to false (state/mod.rs:468; buttons.rs:36-38).
13. The composer frame adds 4 columns padding and 1 rule row (chat.rs:425,467; metrics.rs:75).
14. TITLE_ROW_FROM_ROWS=24 adds another chrome row at 24+ rows (metrics.rs:23,66-68).
15. Phases 2-5 partially delivered but did not close the parity gap because the root cause (wrong design reference) was never addressed.
16. Packet 001 phase 2 proposed `[ 1  Yes ]` bracket buttons (research.md:193), which the built app does not show in any golden frame.

## Non-Claims

1. We did not read the Pi TUI source directly. Pi behavior claims come from packet 001's earlier research, not from this lineage's own source reads.
2. We did not run the app or its tests. All findings are from static source reading and golden frame inspection.
3. We cannot confirm whether DESIGN.md:153's claim ("Under it stand its newest steps") is true at larger terminal sizes. No golden frame at 80x24 shows steps, but larger frames were not exhaustively checked.
4. We did not assess phase 5 (owned by another frontier node).
5. We did not verify whether button fills render correctly in a live mouse-enabled session. The code path exists but was never visually confirmed.
6. We cannot quantify the exact color differences between the app's palette and Pi's palette. The Orca reference is documented but Pi's exact hex values were not compared cell by cell.
7. The 47% conversation area figure is derived, not measured. It combines the sidebar width (measured) with the chrome row count (measured) but does not account for every margin and padding cell.

## Sources

All sources are cited inline above with file:line references. Primary sources:
- .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md
- .skilled/skills/system-skilled-bots/runtime/bots-tui/design/chat-mockups.md
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/ (turn.rs, working_line.rs, composer.rs, question_card.rs)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/buttons.rs
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs
- .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt
- .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/card_opens.rs
- specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md
