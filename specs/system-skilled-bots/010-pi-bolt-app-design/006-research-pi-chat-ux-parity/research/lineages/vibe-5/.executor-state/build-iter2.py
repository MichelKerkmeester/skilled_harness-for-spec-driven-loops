import json, os, sys

LINEAGE = "specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5"
SESSION = "fanout-vibe-5-1798060095932-6ve8hx"
PI = "/Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist"
REG = "/Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f"
CS = REG + "/crossterm-0.29.0/src"
RT = REG + "/ratatui-0.30.2/src/lib.rs"
QP = "/Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts"
UI = "/Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui"
BOT = ".skilled/skills/system-skilled-bots/runtime/bots-tui"
EARLIER = "specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md"

FOCUS = "Frontier node F-1-005 (depth 1, scope bots-tui app loop, terminal, event and style code against Pi terminal features): Feasibility in ratatui 0.30 and crossterm 0.29: which parts of the Pi chat and both plugins can our Rust app match exactly, which not and why, what does each cost and which existing rules of our app does it touch?"
KEYQ = "Feasibility in ratatui 0.30 and crossterm 0.29: which parts of the Pi chat and both plugins can our Rust app match exactly, which not and why, what does each cost and which existing rules of our app does it touch?"

SOURCES = [
    RT + ":667-691",
    CS + "/terminal.rs:155-185",
    CS + "/clipboard.rs:156",
    CS + "/event.rs:385-388",
    CS + "/event.rs:293-312",
    PI + "/tui-alt-screen.js:14-15",
    QP + ":471",
    UI + "/extensions/terminal-theme.ts:3-5",
    BOT + "/Cargo.toml:18-24",
    BOT + "/src/event.rs:130-132",
    BOT + "/src/event.rs:285-291",
    BOT + "/src/event.rs:355-370",
    BOT + "/src/update/shell.rs:189-196",
    BOT + "/src/update/lists.rs:376-388",
    BOT + "/src/style/sheet.rs:28-55",
    BOT + "/src/components/markdown.rs:1-25",
    BOT + "/src/components/highlight.rs:1-20",
    BOT + "/src/components/question_card.rs:1-30",
    BOT + "/src/notify_osc.rs:1-35",
    EARLIER + ":17-109",
    LINEAGE + "/deep-research-strategy.md sections 3, 9, 11",
]

findings = []

findings.append({
    "id": "f-iter002-001",
    "label": "ratatui 0.30.2 widget inventory confirmed by direct read (BarChart, Block, Borders, calendar, canvas, Chart, Clear, Fill, Gauge, LineGauge, List, ListItem, ListState, Logo, Mascot, Paragraph, Wrap, Scrollbar, Sparkline, Table, Tabs); grep of the crate source finds no markdown and no image support, so both must come from app code or raw terminal writes.",
    "iteration": 2,
    "sources": [RT],
    "citations": [
        {"ref": RT + ":680", "quote": "pub use ratatui_widgets::list::{List, ListDirection, ListItem, ListState};"},
        {"ref": RT + ":683", "quote": "pub use ratatui_widgets::paragraph::{Paragraph, Wrap};"},
        {"ref": RT + ":689", "quote": "pub use ratatui_widgets::tabs::Tabs;"},
    ],
})

findings.append({
    "id": "f-iter002-002",
    "label": "Correction to iteration 1 findings 6 and 7: the app already renders markdown (src/text/markdown.rs, 1481 lines, component src/components/markdown.rs) and syntax highlighting (src/text/highlight.rs, 609 lines, component src/components/highlight.rs) and already has a question card drawn with Clear and Paragraph; dependencies are only ratatui, crossterm, serde, serde_json, unicode-width, libc with no markdown or highlighting crate in the lockfile, so plugin parity is feature-parity work in existing modules, not new dependencies.",
    "iteration": 2,
    "sources": [BOT + "/src/components/markdown.rs", BOT + "/src/components/highlight.rs", BOT + "/src/components/question_card.rs", BOT + "/Cargo.toml", BOT + "/Cargo.lock"],
    "citations": [
        {"ref": BOT + "/src/components/markdown.rs:5", "quote": "//! One rendered line of a reply's markdown, each run in the role its meaning names."},
        {"ref": BOT + "/src/components/markdown.rs:16", "quote": "use crate::text::markdown::{Mark, MdLine};"},
        {"ref": BOT + "/src/components/highlight.rs:15", "quote": "use crate::text::highlight::{lang, tokens, Token};"},
        {"ref": BOT + "/src/components/question_card.rs:14", "quote": "use ratatui::widgets::{Clear, Paragraph};"},
        {"ref": BOT + "/Cargo.toml:18-24", "quote": "[dependencies]\nratatui = \"0.30\"\ncrossterm = \"0.29\"\nserde = { version = \"1\", features = [\"derive\"] }\nserde_json = { version = \"1\", features = [\"raw_value\"] }\nunicode-width = \"0.2\"\nlibc = \"0.2\""},
    ],
})

findings.append({
    "id": "f-iter002-003",
    "label": "Autowrap parity is exact and cheap, correcting the iteration 1 plan assumption: crossterm 0.29.0 DisableLineWrap writes ?7l and EnableLineWrap writes ?7h, byte-identical to Pi's DISABLE_AUTOWRAP and ENABLE_AUTOWRAP constants; the app currently calls neither; cost low.",
    "iteration": 2,
    "sources": [CS + "/terminal.rs", PI + "/tui-alt-screen.js", BOT + "/src"],
    "citations": [
        {"ref": CS + "/terminal.rs:159-163", "quote": "pub struct DisableLineWrap;\n\nimpl Command for DisableLineWrap {\n    fn write_ansi(&self, f: &mut impl fmt::Write) -> fmt::Result {\n        f.write_str(csi!(\"?7l\"))"},
        {"ref": CS + "/terminal.rs:178-182", "quote": "pub struct EnableLineWrap;\n\nimpl Command for EnableLineWrap {\n    fn write_ansi(&self, f: &mut impl fmt::Write) -> fmt::Result {\n        f.write_str(csi!(\"?7h\"))"},
        {"ref": PI + "/tui-alt-screen.js:14-15", "quote": "const DISABLE_AUTOWRAP = \"\\x1b[?7l\";\nconst ENABLE_AUTOWRAP = \"\\x1b[?7h\";"},
    ],
})

findings.append({
    "id": "f-iter002-004",
    "label": "Theme-color parity still needs raw writes plus response parsing and costs more than iteration 1 estimated: the only OSC command in crossterm 0.29.0 is the OSC 52 clipboard copy, grep finds no OSC 4/10/11 query, no DEC 2031 and no DSR 996 in the crate; the app already writes OSC for desktop notifications (src/notify_osc.rs) and clipboard (src/clipboard.rs) but reads input through crossterm::event::poll and read, and how the crossterm stdin parser treats an OSC 4 response is unverified and named as the next verification step; cost medium-high.",
    "iteration": 2,
    "sources": [CS + "/clipboard.rs", BOT + "/src/notify_osc.rs", BOT + "/src/event.rs", UI + "/extensions/terminal-theme.ts"],
    "citations": [
        {"ref": CS + "/clipboard.rs:156", "quote": "osc!(\"52;{destination};{encoded_text}\"),"},
        {"ref": BOT + "/src/notify_osc.rs:2", "quote": "// MODULE: Desktop Notifications"},
        {"ref": BOT + "/src/event.rs:132", "quote": "let event = crossterm::event::read();"},
        {"ref": UI + "/extensions/terminal-theme.ts:3-5", "quote": "// Pi's built-in `system` theme already builds every color from the palette the\n// terminal reports (OSC 4/10/11) and rebuilds it when the terminal announces a\n// light/dark switch (DEC mode 2031)."},
    ],
})

findings.append({
    "id": "f-iter002-005",
    "label": "Keyboard repeat parity has an app-side gap beyond the flag change: map_key drops KeyEventKind::Release with the comment that a release arrives only on a terminal that reports event types, and no KeyEventKind::Repeat handling exists anywhere in src/, so enabling crossterm's REPORT_EVENT_TYPES would deliver Repeat events map_key does not filter; repeat parity needs a deliberate Repeat arm in map_key, not only a flag change at src/terminal.rs:153-158; cost low but changes autorepeat behavior and needs a decision.",
    "iteration": 2,
    "sources": [BOT + "/src/event.rs", CS + "/event.rs", BOT + "/src/terminal.rs"],
    "citations": [
        {"ref": BOT + "/src/event.rs:287-290", "quote": "// A release arrives only on a terminal that reports event types, and the screen binds\n    // presses.\n    if matches!(event.kind, KeyEventKind::Release) {\n        return None;"},
        {"ref": CS + "/event.rs:298", "quote": "const REPORT_EVENT_TYPES = 0b0000_0010;"},
    ],
})

findings.append({
    "id": "f-iter002-006",
    "label": "Mouse click semantics are an app-layer gap, not only a mode-layer one: earlier research records Pi's click exists only when press and release hit the same cell with no pointer movement and that list press marks a row while click confirms, while our app acts on button down and discards pointer movement; our event mapping already delivers Down, Drag and Up as distinct messages so Pi's click rule can be implemented in the reducer; crossterm EnableFocusChange writes ?1004h, the mode Pi includes in its mouse constants, leaving ?1003h and ?1015h as the remaining mode delta; whether ?1015h harms wide-terminal coordinates is unverified; cost low-medium app-layer with the raw-write path still available.",
    "iteration": 2,
    "sources": [EARLIER, BOT + "/src/event.rs", CS + "/event.rs"],
    "citations": [
        {"ref": EARLIER + ":31", "quote": "| Click | Exists only when press and release hit the same cell and the pointer did not move | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/tui/src/tui-alt-screen.ts#L924-L956] | checked |"},
        {"ref": EARLIER + ":48", "quote": "- The mouse is on by default. The app acts when the button goes down, not when it comes up. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/lib.rs:326-329] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs:359-367] (checked)"},
        {"ref": BOT + "/src/event.rs:359-367", "quote": "MouseEventKind::Down(MouseButton::Left) => Some(Msg::Press {\n                column: mouse.column,\n                row: mouse.row,\n            }),\n            MouseEventKind::Drag(MouseButton::Left) => Some(Msg::Drag {\n                column: mouse.column,\n                row: mouse.row,\n            }),\n            MouseEventKind::Up(MouseButton::Left) => Some(Msg::Release {"},
        {"ref": CS + "/event.rs:387", "quote": "f.write_str(csi!(\"?1004h\"))"},
    ],
})

findings.append({
    "id": "f-iter002-007",
    "label": "The two-step send rule is already implemented as a confirm line (src/update/shell.rs and src/update/lists.rs wait on a confirm line so one stray Enter never acts on a bot; earlier research records two clicks already send today and an answer starts its run 10 seconds later with Ctrl+X to take back), and the question plugin's \"Type something.\" row submits a typed answer with Enter, so parity with that single-Enter submit conflicts with the fixed two-step rule; named as a choice for the operator, not settled.",
    "iteration": 2,
    "sources": [BOT + "/src/update/shell.rs", BOT + "/src/update/lists.rs", EARLIER, QP],
    "citations": [
        {"ref": BOT + "/src/update/shell.rs:191", "quote": "// A verb waits on the confirm line, so one stray Enter never acts on a bot."},
        {"ref": BOT + "/src/update/lists.rs:378-379", "quote": "/// Opens the menu on its confirm line for pausing or resuming the shown bot, so one stray key\n/// never acts on a bot."},
        {"ref": EARLIER + ":51", "quote": "- A click on an answer only chooses it. A click on the footer hint `Enter Send Yes` sends it. So two clicks already send today. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:1401-1405] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs:764-774] (checked, and seen in a picture)"},
        {"ref": QP + ":471", "quote": "The user can additionally type a custom answer via the automatically appended \"Type something.\" row on every question, or press Esc to abandon the questionnaire."},
    ],
})

findings.append({
    "id": "f-iter002-008",
    "label": "The app style sheet already fixes exact glyphs and tiered colors with hex fallbacks (THOUGHT_BULLET glyph(\"•\", \"-\"), WORDS_MARK glyph(\">\", \":\"), text #f0f0f0, dim #acacac, accent #4493f8, error #ff6568, working #facc15), giving concrete parity targets and a trade-off: Pi builds every color from the terminal's OSC 4/10/11 reported palette, so exact color parity means either querying the terminal palette at the cost of finding 4 or shipping fixed hex values that will not follow the user's terminal theme.",
    "iteration": 2,
    "sources": [BOT + "/src/style/sheet.rs", UI + "/extensions/terminal-theme.ts"],
    "citations": [
        {"ref": BOT + "/src/style/sheet.rs:28", "quote": "pub const THOUGHT_BULLET: Glyph = glyph(\"•\", \"-\");"},
        {"ref": BOT + "/src/style/sheet.rs:31", "quote": "pub const WORDS_MARK: Glyph = glyph(\">\", \":\");"},
        {"ref": BOT + "/src/style/sheet.rs:45", "quote": "text: tiers(DEFAULT, idx(255), hex(\"#f0f0f0\")),"},
        {"ref": BOT + "/src/style/sheet.rs:49", "quote": "accent: tiers(BLUE, idx(33), hex(\"#4493f8\")),"},
        {"ref": BOT + "/src/style/sheet.rs:51", "quote": "error: tiers(RED, idx(203), hex(\"#ff6568\")),"},
        {"ref": BOT + "/src/style/sheet.rs:55", "quote": "working: tiers(YELLOW, idx(220), hex(\"#facc15\")),"},
        {"ref": UI + "/extensions/terminal-theme.ts:3-5", "quote": "// Pi's built-in `system` theme already builds every color from the palette the\n// terminal reports (OSC 4/10/11) and rebuilds it when the terminal announces a\n// light/dark switch (DEC mode 2031)."},
    ],
})

record = {
    "type": "iteration",
    "iteration": 2,
    "run": 2,
    "runId": SESSION,
    "sessionId": SESSION,
    "lineageId": SESSION,
    "mode": "research",
    "target_agent": "deep-research",
    "agent_definition_loaded": True,
    "resolved_route": "Resolved route: mode=research target_agent=deep-research",
    "status": "complete",
    "focus": FOCUS,
    "findingsCount": len(findings),
    "newInfoRatio": 0.81,
    "noveltyJustification": "5 of 8 findings were new, 3 partially new (findings 4, 6 and 7 extend iteration 1 evidence or the earlier research packet)",
    "keyQuestions": [KEYQ],
    "answeredQuestions": [KEYQ],
    "ruledOut": [],
    "toolsUsed": ["bash", "write_file"],
    "sourcesQueried": SOURCES,
    "focusTrack": "feasibility",
    "edgeCase": "contradictory-evidence",
}

with open(LINEAGE + "/.executor-state/iter-002-event.json", "w") as f:
    json.dump(record, f, indent=2)
    f.write("\n")

delta_path = LINEAGE + "/deltas/iter-002.jsonl"
if os.path.exists(delta_path):
    print("ERROR: delta file already exists, refusing to overwrite")
    sys.exit(1)
with open(delta_path, "w") as f:
    f.write(json.dumps(record) + "\n")
    for fd in findings:
        row = {"type": "finding"}
        row.update(fd)
        f.write(json.dumps(row) + "\n")

print("event file written:", LINEAGE + "/.executor-state/iter-002-event.json")
print("delta written:", delta_path, "with", 1 + len(findings), "lines")
print("findingsCount:", record["findingsCount"], "answeredQuestions:", len(record["answeredQuestions"]))
