# Iteration 1: F-1-004 — Honest critique of bots-tui chat vs Pi

## Focus
Frontier node F-1-004: Our bots terminal app today: which concrete things in code and golden frames make its chat look and feel worse than Pi, with file and line and weight, and why does it still fall short after phases 002 to 005?

This iteration reads the bots-tui source, design docs, and golden frames to identify concrete, cited gaps between the current chat UX and Pi. It builds on the earlier research (packet 001) which proposed phases 2-5; this iteration checks what still falls short after those phases.

## Findings

1. **The design system targets the wrong reference application.** The DESIGN.md states the dark page is "matched to the Orca agent app's dark look" (line 3) and section 6 is titled "AGENT APP MATCH" comparing tokens against "Orca agent app dark" (line 179), not Pi. Every color, layout rule, and component decision was made against Orca, not Pi. This is the root cause of the remaining gaps. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:3] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:13] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:179]

2. **The sidebar consumes 25 to 40 columns (30% of terminal width) that Pi does not have.** The bots panel appears from 60 columns (RULED_SIDEBAR_FROM=60), takes a minimum of 25 and maximum of 40 columns, and its width is calculated as `cols * 3 / 10` clamped to [25, 40]. At 132 columns the sidebar takes 39 columns (29.5%), leaving 93 for the chat. Pi has no sidebar; the chat gets the full terminal width. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:34] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:47] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:51] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs:644]

3. **Every message carries a timestamp and sender name prefix that Pi does not have.** The turn head renders `<clock>  <speaker>` (e.g. `21:02  You`), with the clock in muted ink and the speaker in bold. Message text is indented 7 columns to align under the speaker name. Pi has no timestamp or sender prefix; messages flow as a continuous stream. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:32] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/chat-mockups.md:57] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt:1140]

4. **The working indicator is one line (`⠦ working 3s`), not a growing thought.** The working line renders a single row with a spinner, the word `working`, and an elapsed time. Even in the "send at the tool step" golden frame, the chat shows only `21:13  ⠦ working 14s` with no tool output or thought text visible inline. Pi shows the thought itself growing in grey italics, word by word. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs:49] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt:7585] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:153]

5. **Tool calls are hidden behind a separate Ctrl+T steps view, not shown inline in the chat.** The DESIGN.md states "The steps view opens with Ctrl+T" (line 154). In the main chat, a run shows as one working row; the DESIGN.md says "Under it stand its newest steps" (line 153) but the golden frames show only the working line with no steps visible below it at 80x24. Pi shows each tool call as a full-width coloured box inline in the chat stream. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:154] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:153] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt:7565-7600]

6. **Header bar and footer bar consume 2 rows plus 2 full-width rules that Pi does not spend.** The DESIGN.md states "Three bands. The header line takes the first row, the status bar the last row and the body the rows between. A full-width rule sits under the header line and another over the footer" (line 141). The header reads `BOTS    2 need you  1 failed    Ctrl+N Next question`; the footer reads `WRITE    Enter Queue    Esc Read    Ctrl+C Stop    Tab Bots`. Pi has a minimal single-line footer and no header bar. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:141] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt:1131-1132]

7. **A tab strip stands above the conversation that Pi does not have.** The DESIGN.md states "The open-bot tabs stand on the page's first row above the conversation" (line 148). The golden frame shows `? hello ×` as a tab row. Pi has no tab strip. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:148] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt:1133]

8. **Human messages draw on a full-width #373737 band that Pi does not use.** The DESIGN.md defines "Message Band `band` `#373737`" as "The band behind the operator's own chat line" (line 53). The turn head code pads human message rows to full width with the band fill. Pi does not band human messages; all messages flow uniformly. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:53] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:53-63]

9. **Thoughts draw with a `✻` glyph prefix where Pi uses bare grey italics.** The DESIGN.md states "A bot's thinking ... italic, `✻` in front" (line 108). Pi uses grey italics with no glyph prefix and no title. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:108]

10. **A schedule line sits above the transcript that Pi does not have.** The chat mockups define a "Schedule line" on page text row 2 reading `Schedule   <summary>`, with `Next <time>` and `e Edit  p Pause` hints. Pi has no schedule line. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/chat-mockups.md:30]

## Ruled Out
- Reading the Pi source directly: out of scope for this lineage (owned by vibe-1, node F-1-001). This iteration uses the earlier research packet 001's verified Pi findings as the comparison baseline.
- Running the app or its tests: the dispatch rules prohibit starting a Rust build.

## Dead Ends
- None. All research actions produced citable evidence.

## Edge Cases
- Ambiguous input: none. The frontier node question is clear.
- Contradictory evidence: none. The design docs and golden frames agree with each other.
- Missing dependencies: none. All source files were readable.
- Partial success: none. All planned research actions completed.

## Sources Consulted
- .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md (lines 3, 13, 21, 53, 108, 141, 148, 149, 153, 154, 179)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/design/chat-mockups.md (lines 30, 57, section 3)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs (lines 34, 47, 51)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs (line 644)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs (lines 32-70)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs (lines 25-70)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/talk.rs (lines 391-460)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt (lines 1130-1215, 2339-2428, 7565-7654, 11489-11592)
- specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md (full file, 330 lines)

## Assessment
- New information ratio: 0.85
- Questions addressed: F-1-004 (the frontier node question)
- Questions answered: none fully. This iteration identifies the gaps but does not yet quantify their weight or propose closes.

## Reflection
- What worked and why: Reading the DESIGN.md first revealed the root cause (wrong reference app) immediately. Cross-referencing design docs against golden frames confirmed which gaps are real in the built app versus only planned.
- What did not work and why: Nothing failed. The read budget was sufficient.
- What I would do differently: In iteration 2, quantify the weight of each gap (rows/columns cost, visual prominence) and check whether phases 2-5 actually delivered what packet 001 proposed, by comparing the DESIGN.md claims against the golden frames more systematically.

## Recommended Next Focus
Quantify the weight of each identified gap: for each finding, measure the exact row/column cost, check whether phases 2-5 addressed it, and rank by impact on Pi parity. Specifically: (a) verify whether the "newest steps under the working line" described in DESIGN.md:153 actually render in any golden frame, (b) measure the total chrome overhead (header + rules + tabs + schedule + footer + sidebar) as a fraction of screen real estate at 80x24 and 120x40, (c) check the composer styling against Pi's input line.
