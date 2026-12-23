# Pi chat UX parity feasibility in ratatui 0.30 and crossterm 0.29

Lineage vibe-5, frontier node F-1-005, session fanout-vibe-5-1798060095932-6ve8hx. Two iterations, stop policy max-iterations, stop reason maxIterationsReached. This document compiles iterations/iteration-001.md and iterations/iteration-002.md. Every claim carries its source tags and the iteration that holds the evidence.

## 1. The answer in short

Our app can match most of the Pi chat's terminal behavior exactly, and the gaps concentrate in four places. The terminal mode baseline already matches: raw mode, the ?1049 alternate screen, bracketed paste, kitty DISAMBIGUATE_ESCAPE_CODES, mouse capture, focus events, and ?2026 synchronized output are all already enabled, and autowrap toggling matches Pi byte for byte through crossterm's own DisableLineWrap and EnableLineWrap commands. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:121-187] [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/terminal.rs:159-182] [iterations 1, 2]

The four gaps are: mouse modes, where crossterm's EnableMouseCapture always writes a different mode set than Pi and exact parity needs raw writes; images, where ratatui 0.30.2 ships no image widget and parity needs raw kitty or iterm2 writes; theme colors, where Pi builds its palette from OSC 4/10/11 terminal reports and crossterm 0.29 has no such query; and keyboard associated text, which crossterm 0.29 leaves commented out as unsupported. [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs:325-333] [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/terminal-image.d.ts:2-7] [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/terminal-theme.ts:3-8] [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs:303-309] [iterations 1, 2]

Two parity wishes conflict with the fixed decisions and are named for the operator, not settled here: the question plugin's single-Enter custom answer submit conflicts with the two-step send rule, and any parity that would put raw stored values on screen conflicts with the hold-back rule. [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/vibe-prompt.txt:420] [iterations 1, 2]

## 2. Scope and method

The dispatch bound this lineage to frontier node F-1-005: feasibility in ratatui 0.30 and crossterm 0.29 for the Pi chat and both plugins, with exact values, costs, and the app rules each gap touches. Both iterations worked that node; the FRONTIER block reported no child slots left on it both times, so no frontier proposals were emitted. [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/frontier-focus.txt] [iterations 1, 2]

Method: read the crossterm 0.29.0 and ratatui 0.30.2 crate sources next to the pi-tui dist sources and both plugins, then ground every verdict in our app's own code (src/terminal.rs, src/event.rs, src/update, src/style, src/components, src/text) and in the earlier research packet 001-research-pi-bolt-terminal-design, which was built on rather than redone. [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md:17-109] [iterations 1, 2]

Evidence limitation, stated once here and honored throughout: the iteration evidence recorder binds only citations whose paths resolve inside the repository checkout, so the Pi install, the npm plugin directories, and the cargo registry citations are marked unresolved in evidence/iter-001.json and evidence/iter-002.json even though every one was read directly and quoted verbatim in the delta files. Repo-internal citations bind normally. [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs:219-226] [iterations 1, 2]

## 3. Terminal modes: already aligned

Our app pins ratatui 0.30 (lockfile 0.30.2) and crossterm 0.29 (lockfile 0.29.0) and already enables raw mode, the alternate screen, bracketed paste, kitty DISAMBIGUATE_ESCAPE_CODES, mouse capture, focus change events, and synchronized updates. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml:19-20] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.lock:192-193] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.lock:974-975] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:133] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:142] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:148] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:155-156] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:181] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:187] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:121] Pi uses the ?1049 alternate screen and ?2026 synchronized output, so the baseline matches and parity work concentrates on behavior. [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js:12] [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-main-screen.js:322] [iteration 1]

Autowrap matches exactly and cheaply: crossterm 0.29.0 DisableLineWrap writes csi!("?7l") and EnableLineWrap writes csi!("?7h"), byte-identical to Pi's DISABLE_AUTOWRAP and ENABLE_AUTOWRAP constants; the app simply does not call them yet. [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/terminal.rs:159-163] [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/terminal.rs:178-182] [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js:14-15] [iteration 2] Cost: low. Rule touched: none.

## 4. Mouse: mode delta plus app-layer click semantics

crossterm's EnableMouseCapture always writes ?1000h, ?1002h, ?1003h, ?1015h and ?1006h together, while Pi writes ?1000h ?1002h ?1004h ?1006h for button motion and adds ?1003h for all motion, never ?1015h. [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs:325-333] [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js:16-18] Exact byte parity therefore needs raw writes in the MouseCapture arm of Modes::set, the same raw pattern the title stack arm already uses for \x1b[22;0t and \x1b[23;0t. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:171-179] [iteration 1] Matching Pi's mouse modes through the crossterm command is eliminated (see Eliminated Alternatives).

The mode delta narrows on closer reading: crossterm's EnableFocusChange writes csi!("?1004h"), the very mode Pi includes in its mouse constants, and our app enables focus change separately, so the remaining delta is crossterm's always-on ?1003h and ?1015h. [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs:387] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:187] [iteration 2]

Click semantics are an app-layer gap. The earlier research records that a Pi click exists only when press and release hit the same cell and the pointer did not move, and that in a Pi list press marks a row while click confirms it; our app acts when the button goes down and discards pointer movement. [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md:31] [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md:32] [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md:48] [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md:49] Our event mapping already delivers Down, Drag, and Up as distinct messages, so Pi's click rule can be implemented in the reducer from messages the app already receives. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs:359-367] [iteration 2] Cost: low-medium, app-layer only. Rule touched: the app's current press-to-act mouse behavior.

## 5. Keyboard: flags available, one app-side gap

crossterm 0.29.0 defines DISAMBIGUATE_ESCAPE_CODES (0b1), REPORT_EVENT_TYPES (0b10), REPORT_ALTERNATE_KEYS (0b100) and REPORT_ALL_KEYS_AS_ESCAPE_CODES (0b1000), and leaves REPORT_ASSOCIATED_TEXT commented out as not yet supported. [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs:295-309] Our app pushes only DISAMBIGUATE_ESCAPE_CODES. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:155-156] Pi parses Kitty CSI-u sequences including the WezTerm quirk where an Escape press and release arrive concatenated as \x1b\x1b[27;...u. [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/stdin-buffer.js:197-200] [iteration 1]

Repeat and release reporting are feasible by pushing more flags, but our map_key drops KeyEventKind::Release and no KeyEventKind::Repeat handling exists anywhere in src/, so enabling REPORT_EVENT_TYPES would deliver Repeat events the app does not filter; repeat parity needs a deliberate Repeat arm in map_key, not only a flag change. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs:287-290] [iteration 2] Associated text is not available through crossterm 0.29 at all. Cost: low for flags plus the Repeat arm; associated text not feasible via crossterm. Rule touched: the app's current key mapping in src/event.rs.

## 6. Images: the largest gap

Pi detects image support as "kitty", "iterm2" or null alongside trueColor and hyperlinks capabilities. [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/terminal-image.d.ts:2-7] ratatui 0.30.2's confirmed widget inventory is BarChart, Block, Borders, calendar, canvas, Chart, Clear, Fill, Gauge, LineGauge, List, ListItem, ListState, Logo, Mascot, Paragraph, Wrap, Scrollbar, Sparkline, Table and Tabs, with no markdown and no image matches anywhere in the crate source. [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/ratatui-0.30.2/src/lib.rs:667-691] [iteration 2] Image parity therefore needs raw kitty or iterm2 escape writes outside the widget tree. Cost: high. Rule touched: none directly, but any image path that could render stored values must respect the hold-back rule, named for the operator.

## 7. Theme colors: OSC queries need raw writes and response parsing

The UI plugin builds its palette from the terminal's OSC 4/10/11 color reports, rebuilds on DEC mode 2031 light/dark announcements, and re-queries via DSR 996 on focus; pi-tui enables the notifications with \x1b[?2031h. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/terminal-theme.ts:3-8] [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui.js:887] [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui.js:913] [iteration 1]

The only OSC command in crossterm 0.29.0 is the OSC 52 clipboard copy; a grep of the crate finds no OSC 4/10/11 query, no DEC 2031, and no DSR 996. [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/clipboard.rs:156] [iteration 2] Our app already writes OSC sequences for desktop notifications (src/notify_osc.rs) and the clipboard (src/clipboard.rs), so the write pattern exists; the new work is reading the terminal's answer while the input loop reads through crossterm::event::poll and crossterm::event::read. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/notify_osc.rs:2] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs:132] [iteration 2] Cost: medium-high. Rule touched: the app's input loop in src/event.rs.

Our style sheet already fixes exact glyphs and tiered colors with hex fallbacks: THOUGHT_BULLET is glyph("•", "-"), WORDS_MARK is glyph(">", ":"), and the sheet defines text #f0f0f0, dim #acacac, accent #4493f8, error #ff6568 and working #facc15 behind terminal-index tiers. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:28] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:31] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:45] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:49] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:51] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:55] [iteration 2] Exact color parity is therefore a trade-off: query the terminal palette at the cost above, or ship fixed hex values that will not follow the user's terminal theme.

## 8. The question plugin: existing components, one fixed-rule conflict

The plugin appends a "Type something." custom-answer row to every question with Esc to abandon, and switches to a side-by-side layout with a vertical option list on the left and a markdown preview on the right when any option carries a preview, single-select only. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts:471] [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts:494] [iteration 1]

Correction to iteration 1's initial inference: the app already renders markdown (src/text/markdown.rs, 1481 lines, with the component at src/components/markdown.rs) and syntax highlighting (src/text/highlight.rs, 609 lines, with the component at src/components/highlight.rs), and already has a question card drawn with ratatui's Clear and Paragraph; the dependency list holds only ratatui, crossterm, serde, serde_json, unicode-width and libc, with no markdown or highlighting crate in the lockfile. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs:5] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs:16] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/highlight.rs:15] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs:14] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml:18-24] [iteration 2] So plugin parity is feature-parity work inside existing modules, not new dependencies. Cost: medium.

The conflict: the plugin's typed answer submits with Enter, while our app waits on a confirm line so one stray Enter never acts on a bot, and the earlier research records that two clicks already send today and that an answer starts its run 10 seconds later with Ctrl+X to take it back. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/shell.rs:191] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/lists.rs:378-379] [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md:51] [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md:52] [iteration 2] Parity with single-Enter submit conflicts with the fixed two-step send rule. Named as a choice for the operator, not settled. Rule touched: the two-step send rule, fixed by the dispatch.

## 9. The UI plugin: existing renderers, highlighting parity

The plugin provides one-line tool groups, syntax-highlighted diffs, an activity spinner, and colors from the terminal theme. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/package.json:4] [iteration 1] Spinner and one-line groups are feasible with ratatui widgets; syntax-highlighted diffs map onto the app's existing src/text/highlight.rs rather than a new engine, per the correction in section 8. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/highlight.rs:15] [iteration 2] Cost: medium. The theme-color part carries the section 7 cost. Rule touched: none beyond the style sheet trade-off.

## 10. Cost summary

| Area | Verdict | Cost | App rule touched |
|---|---|---|---|
| Terminal modes | Match already, autowrap exact via crossterm | Low | None |
| Mouse modes | Not exact via crossterm command; raw writes needed | Low-medium | Press-to-act mouse behavior |
| Mouse click semantics | App-layer change, messages already delivered | Low-medium | Press-to-act mouse behavior |
| Keyboard repeat/release | Feasible via flags plus a Repeat arm in map_key | Low | Key mapping in src/event.rs |
| Keyboard associated text | Not feasible via crossterm 0.29 | Not feasible | Key mapping in src/event.rs |
| Images | Not feasible via ratatui widgets; raw kitty/iterm2 writes | High | Hold-back rule if images could show stored values |
| Theme colors | Raw OSC writes plus response parsing | Medium-high | Input loop in src/event.rs; style sheet trade-off |
| Question plugin | Existing components; preview parity work | Medium | Two-step send rule (operator choice) |
| UI plugin | Existing renderers; spinner and groups feasible | Medium | Style sheet trade-off |

Cost figures are estimates from code reading, not measurements. [iterations 1, 2]

## 11. Recommendations

1. Implement Pi's click rule (press and release on the same cell, no movement) in the reducer from the Down, Drag and Up messages the app already receives; this is the cheapest visible parity win. [iteration 2]
2. Add the Repeat arm to map_key before enabling REPORT_EVENT_TYPES, so autorepeat behavior changes deliberately rather than by accident. [iteration 2]
3. Use crossterm's DisableLineWrap and EnableLineWrap where Pi toggles autowrap; the sequences are already byte-identical. [iteration 2]
4. If byte-exact mouse modes are required, write them raw in the MouseCapture arm following the title stack pattern; do not use EnableMouseCapture for that goal. [iterations 1, 2]
5. Treat images and terminal-palette theme colors as separate later phases; both need raw terminal I/O outside ratatui and crossterm's command set. [iterations 1, 2]
6. Put the two fixed-rule conflicts to the operator as choices: single-Enter submit in the question flow versus the two-step send rule, and any display path that could show stored values versus the hold-back rule. [iterations 1, 2]

## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
|---|---|---|---|
| Matching Pi's mouse tracking modes through crossterm's EnableMouseCapture command | The command always enables ?1003h and ?1015h, which Pi never writes, and omits ?1004h from its mouse constants, which Pi always writes | [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs:325-333] [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js:16-18] | 1 |
| Toggling autowrap with raw escape writes | Unnecessary: crossterm 0.29.0 DisableLineWrap and EnableLineWrap already write the exact ?7l and ?7h sequences Pi uses | [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/terminal.rs:159-182] [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js:14-15] | 2 |
| Building a markdown renderer or a syntax highlighting engine for plugin parity | The app already has both: src/text/markdown.rs with src/components/markdown.rs, and src/text/highlight.rs with src/components/highlight.rs; no new dependency is needed | [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs:16] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/highlight.rs:15] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml:18-24] | 2 |

Both iterations recorded Dead Ends as none; the table above consolidates the ruledOut entries and the corrections.

## Divergence Map

The run used expansive depth on the single bound node F-1-005. The FRONTIER block reported no child slots left on the node in both iterations, so no frontier proposals were emitted and no pivots were taken. The registry records: saturated directions none, completed pivots 0, failed pivots 0, audited overrides 0, remaining frontier none recorded. [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/findings-registry.json (divergence and metrics fields)] [iterations 1, 2] Breadth came from reading five source families (our app, both crate sources, pi-tui, both plugins, the earlier research packet) inside the one node, not from frontier fan-out. This map documents breadth only; it does not claim the topic converged.

## Supported Claims

All 16 registry findings carry trustTier "weak" because the evidence recorder binds only repo-internal citations; the claims below are ordered by iteration and each names the sources that were read directly and quoted verbatim in the delta files. [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/findings-registry.json (evidenceIntegrity.findings)]

1. The app pins ratatui 0.30.2 and crossterm 0.29.0 and already enables the Pi mode baseline (raw, ?1049 alt screen, bracketed paste, DISAMBIGUATE_ESCAPE_CODES, mouse, focus, ?2026 sync). [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml:19-20] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:121-187] [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js:12] [iteration 1]
2. crossterm's EnableMouseCapture mode set differs from Pi's and exact parity needs raw writes. [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs:325-333] [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js:16-18] [iteration 1]
3. crossterm 0.29 keyboard flags cover repeat and release but not associated text; Pi parses CSI-u including the WezTerm quirk. [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs:295-309] [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/stdin-buffer.js:197-200] [iteration 1]
4. Pi detects kitty/iterm2/null image support; ratatui 0.30.2 ships no image widget, so images are the largest gap. [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/terminal-image.d.ts:2-7] [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/ratatui-0.30.2/src/lib.rs:667-691] [iterations 1, 2]
5. The UI plugin palette comes from OSC 4/10/11 reports with DEC 2031 rebuilds and DSR 996 re-queries; pi-tui enables ?2031h. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/terminal-theme.ts:3-8] [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui.js:887] [iteration 1]
6. The question plugin appends a "Type something." row and a side-by-side markdown preview pane for single-select questions. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts:471] [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts:494] [iteration 1]
7. The UI plugin provides one-line tool groups, syntax-highlighted diffs, an activity spinner and terminal-theme colors. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/package.json:4] [iteration 1]
8. The fixed decisions (hold-back, two-step send) conflict with any parity that displays raw stored values or collapses sending to one step; named for the operator, not settled. [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/vibe-prompt.txt:420] [iterations 1, 2]
9. ratatui 0.30.2's widget inventory contains no markdown and no image widget. [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/ratatui-0.30.2/src/lib.rs:667-691] [iteration 2]
10. The app already has markdown rendering, syntax highlighting and a question card, so plugin parity is feature-parity work, not new dependencies. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs:16] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/highlight.rs:15] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs:14] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml:18-24] [iteration 2]
11. Autowrap parity is exact via crossterm DisableLineWrap and EnableLineWrap. [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/terminal.rs:159-182] [SOURCE: /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js:14-15] [iteration 2]
12. Theme-color parity needs raw OSC writes plus response parsing; crossterm 0.29's only OSC command is the OSC 52 clipboard copy. [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/clipboard.rs:156] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs:132] [iteration 2]
13. Repeat parity needs a Repeat arm in map_key, which currently filters only Release. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs:287-290] [iteration 2]
14. Pi's click rule can be implemented in the reducer from the Down, Drag and Up messages the app already delivers; crossterm's EnableFocusChange already writes ?1004h. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs:359-367] [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs:387] [SOURCE: specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md:31] [iteration 2]
15. The two-step send rule is implemented as a confirm line and conflicts with the plugin's single-Enter submit. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/shell.rs:191] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/lists.rs:378-379] [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts:471] [iteration 2]
16. The style sheet fixes exact glyphs and hex-fallback colors, so color parity is a trade-off between querying the terminal palette and shipping fixed values. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:28-55] [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/terminal-theme.ts:3-5] [iteration 2]

## Non-Claims

1. Cost figures are estimates from code reading, not measurements; no build, run, or timing was performed (the dispatch forbade Rust builds and Pi sessions).
2. How crossterm 0.29's stdin parser treats an OSC 4/10/11 response was not verified; the response-parsing cost in section 7 is therefore an estimate with a named unknown.
3. Whether crossterm's always-on ?1015h harms mouse coordinates on wide terminals was not verified.
4. The absence of markdown and image support in ratatui 0.30.2 rests on a grep over the crate source plus the widget re-export list, not an exhaustive read of every crate file.
5. The stop reason maxIterationsReached proves the loop ran 2 of its 2 configured iterations; it does not prove the feasibility matrix covers every Pi chat behavior, only the areas actually read (modes, mouse, keyboard, images, theme colors, both plugins, style values).
6. Out-of-checkout citations (the Pi install, the npm plugin directories, the cargo registry) are marked unresolved in evidence/iter-001.json and evidence/iter-002.json because the recorder binds only repo-internal paths; those sources were read directly and quoted verbatim in deltas/iter-001.jsonl and deltas/iter-002.jsonl, but the machine-captured evidence does not include them. All 16 registry findings consequently carry trustTier "weak".
7. The reducer marked the F-1-005 key question resolved after iteration 1, although the matrix was only baselined then; iteration 2 completed the matrix and recorded the question as answered. The strategy file shows the question checked from iteration 1 onward.
8. The reducer promoted iteration 1's Dead Ends prose into a BLOCKED exhausted-approach entry whose own text says the raw-write path remains open; the entry contradicts its label. This was recorded as a conflict in iteration-002.md and strategy.md was not edited, because it is reducer-owned.
9. Progressive synthesis was enabled in the config, but research.md was not updated during the iterations; this file was compiled from the iteration files at synthesis, which the workflow's compile step explicitly handles for a missing research.md.
10. The post-synthesis spec.md write-back, the strict spec validation, and follow-up phase scaffolding were not run: the first two write outside this lineage's write surface and validate.sh is explicitly forbidden by the dispatch, and scaffolding skips itself when fanout_lineage_artifact_dir is present. Recorded here as conflicts per the dispatch instruction.
11. The registry evidenceIntegrity.contaminatedIterations list is empty, so no contamination warning applies; its citations list is also empty, so no citation entry required an unverified flag.
12. Nothing in this document settles the two fixed-rule conflicts; both remain choices for the operator.

## 12. Open Questions

1. How does crossterm 0.29's stdin parser treat an OSC 4/10/11 color response, and what is the measured cost of a read-with-timeout parser beside the crossterm event loop?
2. Does crossterm's always-on ?1015h change mouse coordinates on terminals wider than 223 columns, and does that matter for our app's click targets?
3. What is the measured cost of the raw-write mouse path and of raw kitty image writes in our app's render loop?
4. Which of the two fixed-rule conflicts does the operator choose, and what does that choice mean for the question flow design?

## References

- .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml:18-24
- .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.lock:192-193 and 974-975
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:118-190
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs:130-132, 285-291, 355-370
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/shell.rs:189-196
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/lists.rs:376-388
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:28-55
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs, highlight.rs, question_card.rs
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/notify_osc.rs, clipboard.rs
- /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs, terminal.rs, clipboard.rs
- /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/ratatui-0.30.2/src/lib.rs:667-691
- /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js, tui-main-screen.js, stdin-buffer.js, tui.js, terminal-image.d.ts
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts:471-494
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/package.json:4 and extensions/terminal-theme.ts:1-10
- specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md:17-109
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/iterations/iteration-001.md and iteration-002.md
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/deltas/iter-001.jsonl and iter-002.jsonl
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/vibe-prompt.txt:420

No resource-map.md existed at init (config.resource_map_present is false), so no map citation is made.

## Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 2
- Questions answered: 1 / 1 (the F-1-005 feasibility question, answered in iteration 2)
- Remaining tracked questions: 0; open verification steps are listed in Non-Claims and Section 12
- Iteration summaries: iteration 1 established the mode baseline and the four gaps (newInfoRatio 0.94, status complete); iteration 2 completed the match/cost/rules matrix and corrected two iteration 1 inferences (newInfoRatio 0.81, status complete)
- Convergence threshold: 0.05, treated as telemetry only under stopPolicy max-iterations; the last newInfoRatio was 0.81, above threshold, and the run still stopped at the cap by policy
- Divergence summary: expansive depth on node F-1-005, no child slots, no frontier proposals, no pivots; breadth came from five source families inside the one node
- Segment transitions, wave scores, and checkpoint metrics are experimental and omitted from the live report
