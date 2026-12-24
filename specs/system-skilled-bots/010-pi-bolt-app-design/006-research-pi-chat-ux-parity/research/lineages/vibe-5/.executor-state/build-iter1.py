import json, os, re, sys

LINEAGE = "specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5"
SESSION = "fanout-vibe-5-1798060095932-6ve8hx"
PI = "/Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist"
CS = "/Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs"
QP = "/Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts"
UI = "/Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui"
BOT = ".skilled/skills/system-skilled-bots/runtime/bots-tui"

FOCUS = "Frontier node F-1-005 (depth 1, scope bots-tui app loop, terminal, event and style code against Pi terminal features): Feasibility in ratatui 0.30 and crossterm 0.29: which parts of the Pi chat and both plugins can our Rust app match exactly, which not and why, what does each cost and which existing rules of our app does it touch?"
KEYQ = "Feasibility in ratatui 0.30 and crossterm 0.29: which parts of the Pi chat and both plugins can our Rust app match exactly, which not and why, what does each cost and which existing rules of our app does it touch?"

SOURCES = [
    BOT + "/Cargo.toml:19-20",
    BOT + "/Cargo.lock:192-193",
    BOT + "/Cargo.lock:974-975",
    BOT + "/src/terminal.rs:118-190",
    CS + ":293-336",
    PI + "/tui-alt-screen.js:12-18",
    PI + "/tui-main-screen.js:322",
    PI + "/stdin-buffer.js:195-205",
    PI + "/tui.js:885-888",
    PI + "/tui.js:911-915",
    PI + "/terminal-image.d.ts:2-7",
    QP + ":471-494",
    UI + "/package.json",
    UI + "/extensions/terminal-theme.ts:1-10",
    ".skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs:219-226",
    LINEAGE + "/deep-research-strategy.md sections 9, 10B and 11",
]

# Package.json description line number, found by reading the file.
pkg_path = UI + "/package.json"
desc_line = None
desc_text = None
with open(pkg_path) as f:
    for i, line in enumerate(f, 1):
        if '"description"' in line:
            desc_line = i
            m = re.search(r'"description"\s*:\s*"(.*)"', line)
            if m:
                desc_text = m.group(1)
            break
print("package.json description line:", desc_line)
print("description text:", desc_text)

# Dispatch prompt FIXED DECISIONS sentence, found in vibe-prompt.txt.
fd_ref = None
fd_quote = None
vp = LINEAGE + "/vibe-prompt.txt"
if os.path.exists(vp):
    with open(vp) as f:
        for i, line in enumerate(f, 1):
            if "stored secrets never appear on screen" in line:
                start = line.find("FIXED DECISIONS")
                if start == -1:
                    start = line.find("stored secrets")
                end = line.find("do not settle it.")
                if end != -1:
                    end += len("do not settle it.")
                else:
                    end = line.find("two deliberate steps.")
                    if end != -1:
                        end += len("two deliberate steps.")
                    else:
                        end = len(line)
                fd_quote = line[start:end].strip()
                fd_ref = LINEAGE + "/vibe-prompt.txt:" + str(i)
                break
print("fixed decisions ref:", fd_ref)
print("fixed decisions quote:", fd_quote)

findings = []

findings.append({
    "id": "f-iter001-001",
    "label": "App pins ratatui 0.30.2 and crossterm 0.29.0 and already enables raw mode, alternate screen, bracketed paste, kitty DISAMBIGUATE_ESCAPE_CODES, mouse capture, focus events and synchronized updates, so the terminal mode baseline already matches Pi's ?1049 alt screen and ?2026 synchronized output.",
    "iteration": 1,
    "sources": [BOT + "/Cargo.toml", BOT + "/Cargo.lock", BOT + "/src/terminal.rs", PI + "/tui-alt-screen.js", PI + "/tui-main-screen.js"],
    "citations": [
        {"ref": BOT + "/Cargo.toml:19-20", "quote": "ratatui = \"0.30\"\ncrossterm = \"0.29\""},
        {"ref": BOT + "/Cargo.lock:192-193", "quote": "name = \"crossterm\"\nversion = \"0.29.0\""},
        {"ref": BOT + "/Cargo.lock:974-975", "quote": "name = \"ratatui\"\nversion = \"0.30.2\""},
        {"ref": BOT + "/src/terminal.rs:121", "quote": "crossterm::queue!(out, crossterm::terminal::BeginSynchronizedUpdate)"},
        {"ref": BOT + "/src/terminal.rs:155-156", "quote": "crossterm::event::PushKeyboardEnhancementFlags(\n                    crossterm::event::KeyboardEnhancementFlags::DISAMBIGUATE_ESCAPE_CODES"},
        {"ref": PI + "/tui-alt-screen.js:12", "quote": "const ENTER_ALT_SCREEN = \"\\x1b[?1049h\";"},
        {"ref": PI + "/tui-main-screen.js:322", "quote": "output.append(\"\\x1b[?2026h\"); // Begin synchronized output"},
    ],
})

findings.append({
    "id": "f-iter001-002",
    "label": "Mouse capture cannot match Pi exactly through crossterm EnableMouseCapture, which always writes ?1000h ?1002h ?1003h ?1015h ?1006h, while Pi writes ?1000h ?1002h ?1004h ?1006h for button motion and adds ?1003h for all motion and never ?1015h; exact parity needs raw writes in the Modes::set MouseCapture arm, the same raw pattern the title stack arm uses.",
    "iteration": 1,
    "sources": [CS, PI + "/tui-alt-screen.js", BOT + "/src/terminal.rs"],
    "citations": [
        {"ref": CS + ":325-333", "quote": "csi!(\"?1000h\"),\n            // Button-event tracking: Report button motion events (dragging)\n            csi!(\"?1002h\"),\n            // Any-event tracking: Report all motion events\n            csi!(\"?1003h\"),\n            // RXVT mouse mode: Allows mouse coordinates of >223\n            csi!(\"?1015h\"),\n            // SGR mouse mode: Allows mouse coordinates of >223, preferred over RXVT mode\n            csi!(\"?1006h\"),"},
        {"ref": PI + "/tui-alt-screen.js:16-18", "quote": "const ENABLE_BUTTON_MOTION_MOUSE = \"\\x1b[?1000h\\x1b[?1002h\\x1b[?1004h\\x1b[?1006h\";\nconst ENABLE_ALL_MOTION_MOUSE = \"\\x1b[?1000h\\x1b[?1002h\\x1b[?1003h\\x1b[?1004h\\x1b[?1006h\";\nconst DISABLE_MOUSE = \"\\x1b[?1006l\\x1b[?1004l\\x1b[?1003l\\x1b[?1002l\\x1b[?1000l\";"},
        {"ref": BOT + "/src/terminal.rs:172-177", "quote": "out.write_all(b\"\\x1b[22;0t\")?;\n                out.flush()\n            }\n            (Mode::Title, false) => {\n                let mut out = std::io::stdout();\n                out.write_all(b\"\\x1b[23;0t\")?;"},
    ],
})

findings.append({
    "id": "f-iter001-003",
    "label": "crossterm 0.29 keyboard flags cover repeat and release reporting (REPORT_EVENT_TYPES, REPORT_ALL_KEYS_AS_ESCAPE_CODES) but REPORT_ASSOCIATED_TEXT is commented out as not yet supported; the app pushes only DISAMBIGUATE_ESCAPE_CODES while Pi parses Kitty CSI-u including the WezTerm concatenated Escape quirk, so repeat and release parity is feasible via more flags and associated text is not.",
    "iteration": 1,
    "sources": [CS, BOT + "/src/terminal.rs", PI + "/stdin-buffer.js"],
    "citations": [
        {"ref": CS + ":295-298", "quote": "const DISAMBIGUATE_ESCAPE_CODES = 0b0000_0001;\n        /// Add extra events with [`KeyEvent.kind`] set to [`KeyEventKind::Repeat`] or\n        /// [`KeyEventKind::Release`] when keys are autorepeated or released.\n        const REPORT_EVENT_TYPES = 0b0000_0010;"},
        {"ref": CS + ":303-309", "quote": "/// Represent all keyboard events as CSI-u sequences. This is required to get repeat/release\n        /// events for plain-text keys.\n        const REPORT_ALL_KEYS_AS_ESCAPE_CODES = 0b0000_1000;\n        // Send the Unicode codepoint as well as the keycode.\n        //\n        // *Note*: this is not yet supported by crossterm.\n        // const REPORT_ASSOCIATED_TEXT = 0b0001_0000;"},
        {"ref": PI + "/stdin-buffer.js:197-200", "quote": "// WezTerm with enable_kitty_keyboard sends the Escape key press as a\n                    // raw '\\x1b' byte (simple text path in encode_kitty, ignoring\n                    // DISAMBIGUATE_ESCAPE_CODES) and the release as a full Kitty CSI-u\n                    // sequence. These arrive concatenated as '\\x1b\\x1b[27;...u'."},
    ],
})

findings.append({
    "id": "f-iter001-004",
    "label": "Images are the largest gap: Pi detects image support as kitty, iterm2 or null alongside trueColor and hyperlinks capabilities, while ratatui 0.30.2 is cell-buffer based with no image widget (inference from the crate layout), so image parity needs raw kitty or iterm2 escape writes outside the widget tree; cost high.",
    "iteration": 1,
    "sources": [PI + "/terminal-image.d.ts"],
    "citations": [
        {"ref": PI + "/terminal-image.d.ts:2-7", "quote": "export type ImageProtocol = \"kitty\" | \"iterm2\" | null;\nexport interface TerminalCapabilities {\n    images: ImageProtocol;\n    trueColor: boolean;\n    hyperlinks: boolean;\n}"},
    ],
})

findings.append({
    "id": "f-iter001-005",
    "label": "The UI plugin builds its palette from terminal OSC 4/10/11 color reports, rebuilds on DEC mode 2031 light/dark announcements, and re-queries via DSR 996 on focus; pi-tui enables the notifications with ?2031h; crossterm 0.29 has no OSC color query or DEC 2031 command (inference from the command inventory), so parity needs raw writes plus a read-with-timeout parser; cost medium.",
    "iteration": 1,
    "sources": [UI + "/extensions/terminal-theme.ts", PI + "/tui.js"],
    "citations": [
        {"ref": UI + "/extensions/terminal-theme.ts:3-8", "quote": "// Pi's built-in `system` theme already builds every color from the palette the\n// terminal reports (OSC 4/10/11) and rebuilds it when the terminal announces a\n// light/dark switch (DEC mode 2031). Terminals announce nothing when you switch\n// between two themes of the same kind, for example from one dark Rex theme to\n// another. So whenever the terminal regains focus (you went to its settings and\n// came back) we ask it for its color scheme (DSR 996)."},
        {"ref": PI + "/tui.js:887", "quote": "this.terminal.write(\"\\x1b[?2031h\");"},
        {"ref": PI + "/tui.js:913", "quote": "this.terminal.write(enabled ? \"\\x1b[?2031h\" : \"\\x1b[?2031l\");"},
    ],
})

findings.append({
    "id": "f-iter001-006",
    "label": "The question plugin appends a \"Type something.\" custom-answer row to every question with Esc to abandon, and switches to a side-by-side layout with a vertical option list on the left and a markdown preview on the right when any option carries a preview (single-select only); the list and input row map onto a ratatui List plus the existing input module while the markdown preview pane is the gap (inference); this touches the fixed two-step send rule and is named as an operator choice, not settled.",
    "iteration": 1,
    "sources": [QP],
    "citations": [
        {"ref": QP + ":471", "quote": "The user can additionally type a custom answer via the automatically appended \"Type something.\" row on every question, or press Esc to abandon the questionnaire."},
        {"ref": QP + ":494", "quote": "Preview content is rendered as markdown in a monospace box. Multi-line text with newlines is supported. When any option has a preview, the UI switches to a side-by-side layout with a vertical option list on the left and preview on the right."},
    ],
})

f7_citations = []
if desc_line and desc_text:
    f7_citations.append({"ref": UI + "/package.json:" + str(desc_line), "quote": desc_text})
findings.append({
    "id": "f-iter001-007",
    "label": "The UI plugin provides one-line tool groups, syntax-highlighted diffs, an activity spinner, and colors from the terminal theme; spinner and one-line groups are feasible with ratatui widgets while syntax-highlighted diffs need an external highlighting engine because ratatui 0.30.2 ships none (inference); cost medium to high.",
    "iteration": 1,
    "sources": [UI + "/package.json"],
    "citations": f7_citations,
})

f8_citations = []
if fd_ref and fd_quote:
    f8_citations.append({"ref": fd_ref, "quote": fd_quote})
findings.append({
    "id": "f-iter001-008",
    "label": "Fixed-decision conflicts: stored secrets never appear on screen and sending an answer takes two deliberate steps are fixed rules; any parity feature that would display raw stored values or collapse sending to one step conflicts with them and is named as a choice for the operator, not settled here (inference from the dispatch FIXED DECISIONS section).",
    "iteration": 1,
    "sources": [LINEAGE + "/vibe-prompt.txt"],
    "citations": f8_citations,
})

record = {
    "type": "iteration",
    "iteration": 1,
    "run": 1,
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
    "newInfoRatio": 0.94,
    "noveltyJustification": "7 of 8 findings were new, 1 partially new (finding 6 reuses existing knowledge of our input module)",
    "keyQuestions": [KEYQ],
    "answeredQuestions": [],
    "ruledOut": ["Matching Pi's mouse tracking modes through crossterm's EnableMouseCapture command: the command always enables ?1003h and ?1015h, which Pi never writes, and omits ?1004h, which Pi always writes; exact parity requires raw writes in the Modes::set MouseCapture arm."],
    "toolsUsed": ["bash", "read_file", "write_file"],
    "sourcesQueried": SOURCES,
    "focusTrack": "feasibility",
    "edgeCase": "none",
}

os.makedirs(LINEAGE + "/.executor-state", exist_ok=True)
os.makedirs(LINEAGE + "/deltas", exist_ok=True)

with open(LINEAGE + "/.executor-state/iter-001-event.json", "w") as f:
    json.dump(record, f, indent=2)
    f.write("\n")

delta_path = LINEAGE + "/deltas/iter-001.jsonl"
if os.path.exists(delta_path):
    print("ERROR: delta file already exists, refusing to overwrite")
    sys.exit(1)
with open(delta_path, "w") as f:
    f.write(json.dumps(record) + "\n")
    for fd in findings:
        row = {"type": "finding"}
        row.update(fd)
        f.write(json.dumps(row) + "\n")

print("event file written:", LINEAGE + "/.executor-state/iter-001-event.json")
print("delta written:", delta_path, "with", 1 + len(findings), "lines")
print("findingsCount:", record["findingsCount"])
