// ───────────────────────────────────────────────────────────────────
// MODULE: Pane Tests
// ───────────────────────────────────────────────────────────────────

//! The pane bodies, their states and the frames they must match.
//! An integration test file is a crate root, so each group names its file under `tests/panes/`.

#[path = "panes/budget.rs"]
mod budget;
#[path = "panes/chat.rs"]
mod chat;
#[path = "panes/column.rs"]
mod column;
mod common;
#[path = "panes/dl_04.rs"]
mod dl_04;
#[path = "panes/dl_11.rs"]
mod dl_11;
#[path = "panes/dl_15.rs"]
mod dl_15;
#[path = "panes/dl_17.rs"]
mod dl_17;
#[path = "panes/drawn.rs"]
mod drawn;
#[path = "panes/first_run.rs"]
mod first_run;
#[path = "panes/panel.rs"]
mod panel;
#[path = "panes/snapshot.rs"]
mod snapshot;
#[path = "panes/support.rs"]
mod support;
#[path = "panes/tabs.rs"]
mod tabs;
#[path = "panes/timeline.rs"]
mod timeline;
#[path = "panes/wide.rs"]
mod wide;

// ───────────────────────────────────────────────────────────────────
// MODULE: ASCII Frame Sweep
// ───────────────────────────────────────────────────────────────────

// The whole frame under `--ascii`, swept for a byte at or above 0x80.

use bots_tui::components::header;
use bots_tui::event::tick_interval;
use bots_tui::ids::{BotId, Surface};
use bots_tui::model::{ActivityGroup, ActivityRow, Message, Role, RunState, Transcript};
use bots_tui::state::card::{Card, Opening};
use bots_tui::state::{
    spinner_moving, ChatMode, ChatSending, Health, Help, Msg, Overlay, Palette, Payload, Phase,
    Size, Source, State, StatusLine,
};
use bots_tui::Options;

use std::time::Duration;

use support::*;

/// The states the sweep draws, each named so a failure says which one broke.
fn ascii_cases() -> Vec<(&'static str, State)> {
    let mut cases: Vec<(&'static str, State)> = Vec::new();

    let mut activity = base(80, 24);
    land(&mut activity, Payload::Inbox(inbox_fixture()));
    land(&mut activity, Payload::Activity(activity_fixture()));
    cases.push(("activity", activity));

    let mut inbox = base(80, 24);
    land(&mut inbox, Payload::Inbox(inbox_fixture()));
    cases.push(("inbox", inbox));

    let mut routines = base(80, 24);
    land(&mut routines, Payload::Inbox(inbox_fixture()));
    land(&mut routines, Payload::Routines(routines_fixture()));
    cases.push(("routines", routines));

    let mut chat = base(80, 24);
    land(&mut chat, Payload::Inbox(inbox_fixture()));
    chat.chat_view.bot = Some(BotId("hello".to_string()));
    land(&mut chat, Payload::Chat(chat_fixture()));
    // A payload carries whatever the bot wrote, so the sweep needs one that is not ASCII.
    chat.chat.rows.messages[0].text = "caf\u{e9} \u{1f680}".to_string();
    cases.push(("chat", chat.clone()));

    let mut typing = chat;
    typing.chat_view.mode = ChatMode::Typing;
    typing.chat_view.draft = "caf\u{e9} \u{1f680}".to_string();
    cases.push(("chat typing", typing));

    let mut palette = base(80, 24);
    land(&mut palette, Payload::Inbox(inbox_fixture()));
    land(&mut palette, Payload::Activity(activity_fixture()));
    palette.palette = Some(Palette::default());
    cases.push(("palette", palette));

    let mut prompt = base(80, 24);
    land(&mut prompt, Payload::Inbox(inbox_fixture()));
    let item = inbox_fixture()
        .into_iter()
        .next()
        .expect("the inbox fixture holds an item");
    prompt.overlay = Some(Overlay {
        item_id: item.id.clone(),
        options: item.options.clone(),
        item,
        phase: Phase::Idle,
        buffer: String::new(),
        caret: 0,
        rerun: None,
    });
    open_its_card(&mut prompt);
    cases.push(("approval prompt", prompt));

    cases
}

/// Opens the card of the question the state holds, because a question answers only on its card.
fn open_its_card(state: &mut State) {
    let Some(open) = state.overlay.as_ref() else {
        return;
    };
    state.card = Some(Card::open(state.card_facts(&open.item), Opening::Asked));
    state.overlay_view.on_card = true;
    state.chat_view.bot = Some(BotId(open.item.bot_id.clone()));
}

/// Asserts every byte of every drawn row is below 0x80, naming the case and the row.
fn assert_ascii(name: &str, cols: u16, rows: u16, drawn: &[String]) {
    for (y, row) in drawn.iter().enumerate() {
        if let Some(bad) = row.chars().find(|c| !c.is_ascii()) {
            panic!("{name} at {cols}x{rows} row {y} draws {bad:?} in {row:?}");
        }
    }
}

/// Every drawn cell of an ASCII frame is a byte below 0x80, on every tab and every panel.
#[test]
fn io_32_f114_every_byte_under_ascii_is_below_0x80() {
    let ascii = Options {
        ascii: true,
        ..Options::default()
    };
    for (name, mut state) in ascii_cases() {
        for (cols, rows) in [(80u16, 24u16), (24u16, 8u16)] {
            state.size = Size { cols, rows };
            let drawn = draw_frame(&state, cols, rows, ascii);
            assert_ascii(name, cols, rows, &drawn);
        }
    }
    // The too-small line holds a separator, so the sweep covers that path too.
    let mut small = base(23, 8);
    small.size = Size { cols: 23, rows: 8 };
    let drawn = draw_frame(&small, 23, 8, ascii);
    assert_ascii("too small", 23, 8, &drawn);
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Small Frame Sweep
// ───────────────────────────────────────────────────────────────────

// Between the size floor and the mockup size no frame part hides.

/// The five sizes between the size floor and the mockup size.
const SIZES: [(u16, u16); 5] = [(24, 8), (30, 10), (40, 12), (60, 16), (80, 24)];

/// The one screen the sweeps draw, named so a failure says which.
const TAB_LABELS: [(&str, &str); 1] = [("page", "page")];

/// The frame row the status bar draws on, the last one.
fn status_row_at(rows: u16) -> usize {
    usize::from(rows).saturating_sub(1)
}

/// The header line, the header flag and the chat composer all stay drawn at every size. The
/// header stands on a view that keeps the old frame, so the sweep opens the help panel; the
/// composer stands on the conversation, which is the whole terminal.
#[test]
fn io_32_f113_no_frame_part_hides_between_24_by_8_and_80_by_24() {
    for (cols, rows) in SIZES {
        let size = format!("{cols}x{rows}");
        for (tab, _) in TAB_LABELS {
            let mut state = base(cols, rows);
            state.help = Some(Help::default());
            let drawn = draw_frame(&state, cols, rows, Options::default());
            assert!(
                // Below 40 columns only the first count stands, so the brand gives way.
                cols < 40 || drawn[0].starts_with(" BOTS"),
                "the header line hides its brand at {size} on the {tab:?} tab: {:?}",
                drawn[0]
            );
        }
    }

    for (cols, rows) in SIZES {
        let size = format!("{cols}x{rows}");
        let mut state = base(cols, rows);
        state.help = Some(Help::default());
        fail(&mut state, Surface::Status);
        // The bar's flag is read on its own, with no failure line in the row it can be handed to.
        state.last_error = None;
        let drawn = draw_frame(&state, cols, rows, Options::default());
        // A bar with room for one view names the key to the other one after the flag.
        let bar = drawn[0].trim_end().trim_end_matches("Tab List").trim_end();
        let status = drawn[status_row_at(rows)].trim_end();
        assert_eq!(
            header::flag(&state).as_deref(),
            Some("status failed"),
            "a failed status read draws no flag at {size}"
        );
        // Below 40 columns only the first count stands, so the header has no room for the flag.
        if cols < 40 {
            continue;
        }
        // A bar too narrow to hold the flag hands it to the status row, so it is named either way.
        assert!(
            bar.ends_with("status failed") || status.ends_with("status failed"),
            "no row names the flag at {size}: {bar:?} / {status:?}"
        );
        if bar.ends_with("status failed") {
            assert!(
                bar.starts_with(" BOTS"),
                "the bar drops the brand beside the flag at {size}: {bar:?}"
            );
        }
    }

    for (cols, rows) in SIZES {
        let size = format!("{cols}x{rows}");
        let mut state = base(cols, rows);
        land(&mut state, Payload::Inbox(inbox_fixture()));
        state.chat_view.bot = Some(BotId("hello".to_string()));
        land(&mut state, Payload::Chat(chat_fixture()));
        state.chat_view.mode = ChatMode::Typing;
        state.chat_view.draft = "zq7".to_string();
        let drawn = draw_frame(&state, cols, rows, Options::default());
        assert!(
            drawn.iter().any(|row| row.contains("zq7")),
            "the composer row hides the draft at {size}: {drawn:#?}"
        );
    }
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Composer Rules
// ───────────────────────────────────────────────────────────────────

// A tall body frames the composer with two rules, and a short one keeps the bare row.

/// The chat state the composer rule test draws: a chosen bot with its transcript landed.
fn composer_state(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(&mut state, Payload::Chat(chat_fixture()));
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = "zq7".to_string();
    state
}

/// The row holding the draft, so the rows around it can be read.
fn draft_row(drawn: &[String]) -> usize {
    drawn
        .iter()
        .position(|row| row.contains("zq7"))
        .expect("the composer draws the draft")
}

/// On the dark page the composer stands under one plain rule with no box, as Claude Code's input
/// does: the row opens on the prompt's three cells and the screen's own rule under the page closes
/// it. The rule names no bot, since the input row already does.
#[test]
fn ui_25_the_dark_composer_stands_between_two_plain_rules() {
    let state = composer_state(80, 24);
    let drawn = draw_frame(&state, 80, 24, Options::default());
    let row = draft_row(&drawn);
    let main = bots_tui::layout::frame::body_rect(&state);
    let pane_row = |y: usize| -> String { drawn[y].chars().skip(usize::from(main.x)).collect() };
    assert!(
        pane_row(row).starts_with(" \u{276f} zq7"),
        "the composer row does not open on the prompt: {:?}",
        pane_row(row)
    );
    let top = pane_row(row - 1);
    assert!(
        !top.trim().is_empty() && top.trim().chars().all(|cell| cell == '\u{2500}'),
        "the top rule is plain: {top:?}"
    );
    let bottom = pane_row(row + 1);
    assert!(
        bottom.trim_start().starts_with('\u{2500}'),
        "the screen's rule under the page: {bottom:?}"
    );
}

/// Under --ascii the composer's two rules draw with the fallback glyph and no byte at or above
/// 0x80, and a body of four rows keeps the bare row and draws no rule.
#[test]
fn ui_25_the_ascii_composer_rules_and_the_bare_short_row() {
    let state = composer_state(80, 24);
    let ascii = Options {
        ascii: true,
        ..boxed()
    };
    let drawn = draw_frame(&state, 80, 24, ascii);
    let row = draft_row(&drawn);
    let main = bots_tui::layout::frame::body_rect(&state);
    let top: String = drawn[row - 1].chars().skip(usize::from(main.x)).collect();
    assert!(
        !top.trim().is_empty() && top.trim().chars().all(|cell| cell == '-'),
        "the ascii top rule: {top:?}"
    );
    for line in &drawn[row - 1..=row + 1] {
        assert!(
            line.is_ascii(),
            "an ascii composer row draws a byte at or above 0x80: {line:?}"
        );
    }

    let state = composer_state(24, 8);
    let drawn = draw_frame(&state, 24, 8, boxed());
    let row = draft_row(&drawn);
    assert!(
        drawn[row].starts_with(" \u{276f} zq7"),
        "the short body does not keep the bare composer row: {:?}",
        drawn[row]
    );
}

/// The composer's rules start at a body of nine rows, so a body of eight keeps the bare row. On
/// the conversation the input is always framed, so the threshold is read on the help page, which
/// keeps the old frame.
#[test]
fn ui_25_the_frame_starts_at_a_body_of_nine_rows() {
    // The body is the terminal's rows less the two strips and the pane's top and bottom rows.
    let mut state = composer_state(59, 12);
    state.help = Some(Help::default());
    assert_eq!(state.body_rows(), 8, "59x12 leaves a body of eight rows");
    let drawn = draw_frame(&state, 59, 12, boxed());
    let row = draft_row(&drawn);
    assert!(
        drawn[row].starts_with(" \u{276f} zq7"),
        "a body of eight rows does not keep the bare composer row: {:?}",
        drawn[row]
    );

    let mut state = composer_state(59, 13);
    state.help = Some(Help::default());
    assert_eq!(state.body_rows(), 9, "59x13 leaves a body of nine rows");
    let drawn = draw_frame(&state, 59, 13, boxed());
    let row = draft_row(&drawn);
    assert!(
        drawn[row].starts_with(" \u{276f} zq7"),
        "a body of nine rows does not stand the composer between its rules: {:?}",
        drawn[row]
    );
    assert!(
        drawn[row - 1].trim().starts_with("\u{2500}\u{2500}"),
        "the row above the composer is not the top rule: {:?}",
        drawn[row - 1]
    );
}

/// The composer keeps the page's foot at the shortest frame, and no cell of a pane title reaches
/// it. The conversation holds every row of the terminal, so the shortest frame still draws the
/// input, and a stale read names its age on the page.
#[test]
fn io_32_f113_a_one_row_body_draws_no_pane_title() {
    let mut state = base(24, 8);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(&mut state, Payload::Chat(chat_fixture()));
    assert_eq!(
        state.body_rows(),
        8,
        "24x8 leaves the whole terminal to the conversation"
    );
    assert_eq!(
        state.chat_view.mode,
        ChatMode::Main,
        "the pane draws its transcript, not the composer's typing state"
    );

    // The composer stands on the page at the shortest frame, with no pane title cell on its row.
    let drawn = draw_frame(&state, 24, 8, Options::default());
    let row = drawn
        .iter()
        .position(|row| row.contains("\u{276f} Answer hello"))
        .unwrap_or_else(|| panic!("the shortest frame does not draw the composer: {drawn:#?}"));
    assert!(
        !drawn[row].contains("Chat \u{b7}"),
        "the composer's row keeps a cell of the pane title: {:?}",
        drawn[row]
    );

    // A stale read names its age on the page, and no cell of a pane title stands beside the input.
    land_stale(&mut state, Payload::Chat(chat_fixture()));
    state.size = Size { cols: 80, rows: 8 };
    let drawn = draw_frame(&state, 80, 8, Options::default());
    assert!(
        drawn
            .iter()
            .any(|row| row.contains("\u{d7} bots: chat --transcript --json exited 1: index locked")),
        "the stale read names no age: {drawn:#?}"
    );
    let row = drawn
        .iter()
        .position(|row| row.contains("\u{276f} Answer hello"))
        .unwrap_or_else(|| panic!("the stale frame does not draw the composer: {drawn:#?}"));
    assert!(
        drawn[row].trim_end().ends_with(" \u{276f} Answer hello"),
        "the composer's row keeps a cell of the pane title beside it: {:?}",
        drawn[row]
    );
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Routines Tab
// ───────────────────────────────────────────────────────────────────

// The Routines tab draws each routine's next fire and its last run.

// ───────────────────────────────────────────────────────────────────
// MODULE: Frame Bands
// ───────────────────────────────────────────────────────────────────

// The five bands a frame splits into, the top bar over them and the status row under them.

use bots_tui::layout::frame::bands;
use bots_tui::screens;
use bots_tui::style::look::{Look, Tier};
use bots_tui::style::sheet::SHEET;
use ratatui::backend::TestBackend;
use ratatui::buffer::Buffer;
use ratatui::layout::Rect;
use ratatui::style::{Color, Modifier, Style};
use ratatui::Terminal;

/// Draws one whole frame and returns its cells, so a case reads their glyphs and their styles.
fn drawn_cells(state: &State, cols: u16, rows: u16, opts: &Options) -> Buffer {
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| screens::draw(frame, state, opts))
        .expect("the frame draws");
    terminal.backend().buffer().clone()
}

/// One row of a drawn frame as its cells read.
fn row_at(cells: &Buffer, y: u16, width: u16) -> String {
    (0..width).map(|x| cells[(x, y)].symbol()).collect()
}

/// The column a text starts at in a drawn row.
fn column_of(row: &str, text: &str) -> u16 {
    let at = row
        .find(text)
        .unwrap_or_else(|| panic!("{text:?} is not drawn in {row:?}"));
    u16::try_from(row[..at].chars().count()).expect("a frame row holds fewer than 65536 columns")
}

/// The body takes every row the chrome leaves, so no pane draws over the status row or the keys.
/// The old frame's math is read on a view that keeps it, the health page; the conversation holds
/// the whole terminal instead.
#[test]
fn vr_02_bands_give_the_body_every_row_the_chrome_leaves() {
    // The tab strip and the status bar take a row each, and the pane's own rules take a row
    // above and below the text the state counts.
    let cases = [
        (80u16, 24u16, 22u16),
        (140, 40, 38),
        (46, 36, 34),
        (24, 8, 6),
    ];
    for (cols, rows, height) in cases {
        let b = bands(Rect::new(0, 0, cols, rows));
        assert_eq!(
            b.body,
            Rect::new(0, 1, cols, height),
            "the body at {cols}x{rows}"
        );
        let mut state = base(cols, rows);
        state.health = Some(Health::default());
        // A ruled frame from 24 rows gives one more row to the rule under the tab strip.
        let titled = u16::from(cols >= 1 && rows >= 24);
        assert_eq!(
            state.title_row(),
            titled == 1,
            "the title row at {cols}x{rows}"
        );
        // A titled page also gives the rule under its own title row one more.
        assert_eq!(
            state.body_rows(),
            usize::from(height - 2 - 2 * titled),
            "the state's body rows at {cols}x{rows}"
        );
        // The frame's main pane holds the page's rules and, on a titled frame, its title rule.
        assert_eq!(
            state.body_rows(),
            usize::from(bots_tui::layout::frame::body_rect(&state).height - 2 - titled),
            "the state and the frame disagree at {cols}x{rows}"
        );
    }
    // A conversation holds every row of the terminal at any width: no header, panel or title row
    // takes one, so a narrow window changes how text wraps and nothing else.
    for cols in [80u16, 59] {
        let state = base(cols, 24);
        assert_eq!(state.body_rows(), 24, "the conversation at {cols}x24");
        assert_eq!(
            bots_tui::layout::frame::body_rect(&state),
            Rect::new(0, 0, cols, 24),
            "the conversation's body at {cols}x24"
        );
        assert!(
            !state.title_row(),
            "the conversation at {cols}x24 draws a title row"
        );
    }
}

/// On a view that keeps the old frame the header line stands on the page itself: its brand in
/// bold, its counts in the inks of their states and no fill under any of its cells. The
/// conversation draws no header, so the help panel carries it.
#[test]
fn vr_03_the_header_line_stands_on_the_page() {
    let mut state = frame_state("Page, every read landed", 140, 40);
    state.help = Some(Help::default());
    let colour = Options {
        tier: Tier::Rgb,
        ..Options::default()
    };
    let cells = drawn_cells(&state, 140, 40, &colour);
    let top = row_at(&cells, 0, 140);
    assert!(top.starts_with(" BOTS"), "{top:?}");
    assert!(
        top.contains("2 need you  1 failed") && !top.contains("working"),
        "the header counts the waiting and the failed bots: {top:?}"
    );
    for x in 1..5 {
        assert!(
            cells[(x, 0)].modifier.contains(Modifier::BOLD),
            "column {x}"
        );
    }
    for x in 0..140 {
        assert_eq!(
            cells[(x, 0)].bg,
            Color::Reset,
            "a fill on the header at column {x}"
        );
    }
}

/// One cell draws in the style a role resolves to, so a case names a role and never a value.
fn assert_role(buffer: &Buffer, (x, y): (u16, u16), style: Style) {
    assert_eq!(
        buffer[(x, y)].fg,
        style.fg.unwrap_or_default(),
        "the ink at ({x},{y})"
    );
    assert_eq!(
        buffer[(x, y)].modifier,
        style.add_modifier,
        "the weights at ({x},{y})"
    );
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Detail Text
// ───────────────────────────────────────────────────────────────────

// The selected row's page beside the list: plain text, with no rule, no field column and no id.

// ───────────────────────────────────────────────────────────────────
// MODULE: Page Bodies
// ───────────────────────────────────────────────────────────────────

// A page opens on its own title in the body's first row and holds no centred line.

use bots_tui::model::StatusPayload;

/// A state on one tab whose status read landed and names no bot, which draws the first-run page.
fn no_bot_state(cols: u16, rows: u16) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: now(),
        ..State::default()
    };
    land(&mut state, Payload::Status(StatusPayload::default()));
    state
}

/// The first-run page names the one gap the reader can close and hangs the command that closes it
/// under the check. It keeps that command when the body is too short to preview the tabs.
///
/// Catches a page that starts under a title bar, an index check that loses its setup command, a
/// setup command dropped at a short height and a tab preview drawn in a body too short to hold it.
#[test]
fn vr_08_first_run_names_the_next_command() {
    let setup = "bots setup sets up this repository and its first bot.";

    let (cols, rows) = (140u16, 40u16);
    let state = no_bot_state(cols, rows);
    let drawn = draw_frame(&state, cols, rows, boxed());
    // The conversation is the whole terminal, so the page is read on the frame's own rows and
    // opens on the first one: no title bar stands over it.
    assert_eq!(
        drawn.first().map(|row| row.trim()),
        Some("Your AI teammate"),
        "the page does not open on its own name in the frame's first row: {drawn:#?}"
    );
    assert!(
        drawn.iter().any(|row| row.trim() == setup),
        "the page does not name the setup command: {drawn:#?}"
    );
    let nested = drawn
        .iter()
        .position(|row| row.contains("\u{23bf}  bots status --rebuild"))
        .unwrap_or_else(|| panic!("the page hangs no setup command under its check: {drawn:#?}"));
    assert!(
        drawn[nested - 1].contains("status index") && drawn[nested - 1].contains("not built yet"),
        "the command does not hang under the check it closes: {drawn:#?}"
    );
    for part in ["Bots", "Page", "Card", "Message"] {
        assert!(
            drawn.iter().any(|row| row.trim_start().starts_with(part)),
            "the page does not preview the {part} part: {drawn:#?}"
        );
    }

    // Below the height the preview needs, the command the reader acts on still draws and the
    // preview is what gives way.
    let (cols, rows) = (80u16, 16u16);
    let state = no_bot_state(cols, rows);
    let drawn = draw_frame(&state, cols, rows, boxed());
    assert!(
        drawn.iter().any(|row| row.trim() == setup),
        "a short frame drops the command the reader acts on: {drawn:#?}"
    );
    for part in [
        "Bots        ",
        "Page        ",
        "Card        ",
        "Message     ",
    ] {
        assert!(
            !drawn.iter().any(|row| row.trim_start().starts_with(part)),
            "a short frame still previews the {part} part: {drawn:#?}"
        );
    }
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Docked Panels
// ───────────────────────────────────────────────────────────────────

// The approval, question, command menu and help panels dock under one bold rule with no box.

/// The glyph that hangs a command under the check it closes.
const NESTED: char = '\u{23bf}';

/// The mark a selected row and an armed menu row open with, which the panel's cursor repeats.
const FOCUS: char = '\u{276f}';

/// The rule a pane stands between.
const PANE_RULE: char = '\u{2500}';
/// The bar a thought's rows hang on in a window too short for its blank rows, where the bots
/// column's divider once stood.
const PANE_SIDE: char = '\u{2502}';

/// The glyphs the redesign draws, each with the stand-in an ASCII terminal draws instead. The
/// reply's dot is left out: it is the needs-you mark's glyph too, with another stand-in, so a cell's
/// symbol alone cannot name which of the two stand-ins it owes. The gallery proves each key's
/// stand-in reaches a cell.
const STAND_INS: [(char, char); 4] = [
    (FOCUS, '>'),
    (PANE_RULE, '-'),
    (PANE_SIDE, '|'),
    (NESTED, '\\'),
];

/// The state the Inbox tab draws with the first listed item open in its panel.
fn open_panel(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    let item = inbox_fixture()
        .into_iter()
        .next()
        .expect("the inbox fixture lists an item");
    state.overlay = Some(Overlay {
        item_id: item.id.clone(),
        options: item.options.clone(),
        item,
        phase: Phase::Idle,
        buffer: String::new(),
        caret: 0,
        rerun: None,
    });
    open_its_card(&mut state);
    state
}

/// A chat state on the hello conversation, whose transcript holds a human turn and a reply.
fn chat_panel(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(&mut state, Payload::Chat(chat_fixture()));
    state
}

/// Every frame under `--ascii` draws an ASCII stand-in for each glyph the redesign adds, and no
/// cell of any of them holds a byte at or above 0x80.
///
/// Catches a glyph whose stand-in was never named, a stand-in written as a multi-byte character and
/// a per-site choice that draws the Unicode glyph under `--ascii` and leaves the last pass to it.
#[test]
fn vr_10_ascii_draws_a_stand_in_for_every_new_glyph() {
    let cases = [
        (
            "activity rows",
            frame_state("Page, every read landed", 80, 24),
        ),
        ("an approval panel", open_panel(80, 24)),
        ("first run", no_bot_state(80, 24)),
        ("the chat with a reply", chat_panel(80, 24)),
        (
            "the 140x40 frame with the sidebar",
            frame_state("Page, every read landed", 140, 40),
        ),
        // The side glyph draws no divider beside a column any more, the list being a layer over
        // the page; a thought's bar in a short window is where it stands now.
        (
            "the short steps with a thought's bar",
            common::live::long_thought(80, 20),
        ),
    ];
    let mut seen = [0usize; STAND_INS.len()];
    for (name, state) in cases {
        let (cols, rows) = (state.size.cols, state.size.rows);
        let ascii = Options {
            ascii: true,
            ..boxed()
        };
        // The cells are read one by one, because a cell's symbol may be more than one character
        // and a row of symbols is not a row of cells.
        let colour = drawn_cells(&state, cols, rows, &boxed());
        let plain = drawn_cells(&state, cols, rows, &ascii);
        let drawn: Vec<String> = (0..rows).map(|y| row_at(&plain, y, cols)).collect();
        assert_ascii(name, cols, rows, &drawn);
        for y in 0..rows {
            for x in 0..cols {
                let symbol = colour[(x, y)].symbol();
                let Some(at) = STAND_INS
                    .iter()
                    .position(|(glyph, _)| symbol == glyph.to_string())
                else {
                    continue;
                };
                seen[at] += 1;
                let got = plain[(x, y)].symbol();
                assert_eq!(
                    got,
                    STAND_INS[at].1.to_string(),
                    "{name} draws {got:?} where {symbol:?} stands at ({x},{y}), not {:?}",
                    STAND_INS[at].1
                );
            }
        }
    }
    for (at, (glyph, stand_in)) in STAND_INS.iter().enumerate() {
        assert!(
            seen[at] > 0,
            "no frame draws {glyph:?}, so its {stand_in:?} is unproven"
        );
    }
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Working Mark
// ───────────────────────────────────────────────────────────────────

// The chat's working line steps its mark with the screen's clock while a send is out.

/// The first drawn character inside the pane's rule of the row holding the chat's working line.
fn working_mark(drawn: &[String]) -> char {
    let row = drawn
        .iter()
        .find(|row| row.contains(" Working… "))
        .unwrap_or_else(|| panic!("no row draws the working line: {drawn:#?}"));
    let inside = in_pane(row);
    let before = inside
        .split(" Working… ")
        .next()
        .expect("the row names the work");
    before
        .chars()
        .rev()
        .find(|cell| !cell.is_whitespace())
        .expect("the working row holds a mark")
}

/// Proves two frames drawn a quarter second apart with a send out show different working
/// marks, and with nothing working the clock keeps its one-second tick.
#[test]
fn tx_07_two_frames_a_quarter_second_apart_show_different_marks() {
    let mut state = base(80, 24);
    state.chat_view.bot = Some(BotId("hello".into()));
    state.chat_view.sending = Some(ChatSending {
        bot: BotId("hello".into()),
        text: "is the release ready?".into(),
        removed: 0,
        started_at: state.now - 3_000,
    });
    land(
        &mut state,
        Payload::Chat(Transcript {
            messages: vec![Message {
                role: Role::Human,
                bot_id: "hello".to_string(),
                text: "is the release ready?".to_string(),
                at: NOW.to_string(),
                by: "ada".to_string(),
                ..Message::default()
            }],
            ..Transcript::default()
        }),
    );

    let first = working_mark(&draw_frame(&state, 80, 24, Options::default()));
    state.now += 250;
    let second = working_mark(&draw_frame(&state, 80, 24, Options::default()));
    assert_ne!(first, second, "a quarter second on draws the same mark");

    assert!(spinner_moving(&state), "the send out counts as working");
    state.chat_view.sending = None;
    assert!(!spinner_moving(&state), "nothing works once the send lands");
    assert_eq!(tick_interval(false), Duration::from_secs(1));
    assert_eq!(tick_interval(true), Duration::from_millis(250));

    land(
        &mut state,
        Payload::Activity(vec![ActivityGroup {
            id: "today".to_string(),
            title: "Today".to_string(),
            rows: vec![ActivityRow {
                bot_id: "nightly-report".to_string(),
                state: RunState::Working,
                run_id: Some("r1".to_string()),
                ..ActivityRow::default()
            }],
        }]),
    );
    assert!(
        !spinner_moving(&state),
        "a working Activity run alone leaves the clock at one second"
    );
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Finished Run
// ───────────────────────────────────────────────────────────────────

// The status row names a run the newest Activity read saw finish, for five seconds.

/// Proves a run that goes from working to done between two Activity reads is named on the
/// status row, and the count comes back five seconds later.
#[test]
fn tx_08_a_finished_run_is_named_for_five_seconds() {
    let row = |bot: &str, state: RunState, run_id: &str| ActivityRow {
        bot_id: bot.to_string(),
        identity: "skilled-scratch/hello".to_string(),
        state,
        at: NOW.to_string(),
        actor: Some("ada".to_string()),
        run_id: Some(run_id.to_string()),
        schedule: None,
        ..ActivityRow::default()
    };
    let today = |rows: Vec<ActivityRow>| {
        vec![ActivityGroup {
            id: "today".to_string(),
            title: "Today".to_string(),
            rows,
        }]
    };

    let mut state = base(80, 24);
    // A chosen bot gives the page its foot, which is where the finished-run line stands now that
    // no status bar draws under the page.
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(
        &mut state,
        Payload::Activity(today(vec![
            row("hello", RunState::Working, "r1"),
            row("digest", RunState::Working, "r2"),
        ])),
    );
    land(
        &mut state,
        Payload::Activity(today(vec![
            row("hello", RunState::Done, "r1"),
            row("digest", RunState::Working, "r2"),
        ])),
    );
    let drawn = draw_frame(&state, 80, 24, Options::default());
    assert!(
        drawn.iter().any(|row| row.contains("\u{2713} hello done")),
        "the row names the run that finished: {drawn:#?}"
    );

    let read_at = state.now;

    // A line that left early would read Met on a frame nobody sees, so the last millisecond is checked too.
    bots_tui::update::update(
        &mut state,
        Msg::Tick {
            now: read_at + 4_999,
        },
    );
    let drawn = draw_frame(&state, 80, 24, Options::default());
    assert!(
        drawn.iter().any(|row| row.contains("\u{2713} hello done")),
        "the name still stands a millisecond before five seconds: {drawn:#?}"
    );

    let later = read_at + 5_000;
    bots_tui::update::update(&mut state, Msg::Tick { now: later });
    let drawn = draw_frame(&state, 80, 24, Options::default());
    assert!(
        !drawn.iter().any(|row| row.contains("hello done")),
        "the name is gone five seconds on: {drawn:#?}"
    );
    // The bots list names the working bot again once the name leaves the foot. The list is a
    // layer over the page, so it is opened on a copy to be read.
    let mut open = state.clone();
    bots_tui::state::open_list(&mut open);
    let layer = draw_frame(&open, 80, 24, Options::default());
    assert!(
        layer
            .iter()
            .any(|row| row.contains("\u{25cf} digest") && row.contains("Working")),
        "the list names the working bot again: {layer:#?}"
    );

    land(
        &mut state,
        Payload::Activity(today(vec![
            row("hello", RunState::Done, "r1"),
            row("digest", RunState::Failed, "r2"),
        ])),
    );
    let drawn = draw_frame(&state, 80, 24, Options::default());
    assert!(
        drawn.iter().any(|row| row.contains("\u{d7} digest failed")),
        "the row names the run that failed: {drawn:#?}"
    );

    state.last_error = Some(StatusLine {
        source: Source::Shell,
        text: "boom".to_string(),
    });
    let drawn = draw_frame(&state, 80, 24, Options::default());
    assert!(
        !drawn.iter().any(|row| row.contains("digest failed")),
        "the failure line outranks the name: {drawn:#?}"
    );
    assert!(
        drawn.iter().any(|row| row.contains("boom")),
        "the failure line draws: {drawn:#?}"
    );
}

/// Runs that finish in one read are named once, the first by name and the rest as a count, so none
/// is dropped silently.
#[test]
fn tx_08_runs_that_finish_together_name_the_first_and_count_the_rest() {
    let row = |bot: &str, state: RunState, run_id: &str| ActivityRow {
        bot_id: bot.to_string(),
        identity: "skilled-scratch/hello".to_string(),
        state,
        at: NOW.to_string(),
        actor: Some("ada".to_string()),
        run_id: Some(run_id.to_string()),
        schedule: None,
        ..ActivityRow::default()
    };
    let today = |rows: Vec<ActivityRow>| {
        vec![ActivityGroup {
            id: "today".to_string(),
            title: "Today".to_string(),
            rows,
        }]
    };

    let mut state = base(80, 24);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(
        &mut state,
        Payload::Activity(today(vec![
            row("hello", RunState::Working, "r1"),
            row("digest", RunState::Working, "r2"),
            row("nightly", RunState::Working, "r3"),
        ])),
    );
    land(
        &mut state,
        Payload::Activity(today(vec![
            row("hello", RunState::Done, "r1"),
            row("digest", RunState::Done, "r2"),
            row("nightly", RunState::Working, "r3"),
        ])),
    );
    let drawn = draw_frame(&state, 80, 24, Options::default());
    assert!(
        drawn
            .iter()
            .any(|row| row.contains("\u{2713} hello done +1")),
        "the row names the first run and counts the rest: {drawn:#?}"
    );
}

/// A failed run reads louder than a done one: its mark draws in the failed mark role and its words
/// in the failed status role, through the sheet.
#[test]
fn tx_08_a_failed_run_draws_its_mark_in_the_failed_role() {
    let row = |bot: &str, state: RunState, run_id: &str| ActivityRow {
        bot_id: bot.to_string(),
        identity: "skilled-scratch/hello".to_string(),
        state,
        at: NOW.to_string(),
        actor: Some("ada".to_string()),
        run_id: Some(run_id.to_string()),
        schedule: None,
        ..ActivityRow::default()
    };
    let today = |rows: Vec<ActivityRow>| {
        vec![ActivityGroup {
            id: "today".to_string(),
            title: "Today".to_string(),
            rows,
        }]
    };

    let mut state = base(80, 24);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(
        &mut state,
        Payload::Activity(today(vec![row("hello", RunState::Working, "r1")])),
    );
    land(
        &mut state,
        Payload::Activity(today(vec![row("hello", RunState::Failed, "r1")])),
    );
    let cells = drawn_cells(&state, 80, 24, &Options::default());
    let y = (0..24)
        .find(|y| row_at(&cells, *y, 80).contains("hello failed"))
        .expect("the failed run is named");
    let drawn_row = row_at(&cells, y, 80);
    let mark_x = column_of(&drawn_row, "\u{d7}");
    let look = Look::new(&SHEET, Tier::C16, false, false);
    assert_role(&cells, (mark_x, y), look.role(|roles| roles.mark_failed));
    assert_role(
        &cells,
        (mark_x + 2, y),
        look.role(|roles| roles.status_failed),
    );
}

/// When a done run and a failed run finish in one read, the failure leads the line whatever the
/// read order: the done row is read first here, and the line names the failed run, in the failed
/// roles, with the done run counted after it.
#[test]
fn tx_08_a_failure_leads_the_line_when_a_done_run_reads_first() {
    let row = |bot: &str, state: RunState, run_id: &str| ActivityRow {
        bot_id: bot.to_string(),
        identity: "skilled-scratch/hello".to_string(),
        state,
        at: NOW.to_string(),
        actor: Some("ada".to_string()),
        run_id: Some(run_id.to_string()),
        schedule: None,
        ..ActivityRow::default()
    };
    let today = |rows: Vec<ActivityRow>| {
        vec![ActivityGroup {
            id: "today".to_string(),
            title: "Today".to_string(),
            rows,
        }]
    };

    let mut state = base(80, 24);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(
        &mut state,
        Payload::Activity(today(vec![
            row("hello", RunState::Working, "r1"),
            row("digest", RunState::Working, "r2"),
            row("nightly", RunState::Working, "r3"),
        ])),
    );
    land(
        &mut state,
        Payload::Activity(today(vec![
            row("hello", RunState::Done, "r1"),
            row("digest", RunState::Failed, "r2"),
            row("nightly", RunState::Done, "r3"),
        ])),
    );
    let cells = drawn_cells(&state, 80, 24, &Options::default());
    let y = (0..24)
        .find(|y| row_at(&cells, *y, 80).contains("\u{d7} digest failed +2"))
        .unwrap_or_else(|| {
            let rows: Vec<String> = (0..24).map(|y| row_at(&cells, y, 80)).collect();
            panic!("the failure does not lead the line: {rows:#?}")
        });
    let drawn_row = row_at(&cells, y, 80);
    assert!(!drawn_row.contains("hello done"), "{drawn_row}");
    let mark_x = column_of(&drawn_row, "\u{d7}");
    let look = Look::new(&SHEET, Tier::C16, false, false);
    assert_role(&cells, (mark_x, y), look.role(|roles| roles.mark_failed));
    assert_role(
        &cells,
        (mark_x + 2, y),
        look.role(|roles| roles.status_failed),
    );

    // Two failures in one read: the first failed run read leads, and the second is counted.
    let mut state = base(80, 24);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(
        &mut state,
        Payload::Activity(today(vec![
            row("hello", RunState::Working, "r1"),
            row("digest", RunState::Working, "r2"),
            row("nightly", RunState::Working, "r3"),
            row("audit", RunState::Working, "r4"),
        ])),
    );
    land(
        &mut state,
        Payload::Activity(today(vec![
            row("hello", RunState::Done, "r1"),
            row("digest", RunState::Failed, "r2"),
            row("nightly", RunState::Done, "r3"),
            row("audit", RunState::Failed, "r4"),
        ])),
    );
    let cells = drawn_cells(&state, 80, 24, &Options::default());
    let rows: Vec<String> = (0..24).map(|y| row_at(&cells, y, 80)).collect();
    assert!(
        rows.iter()
            .any(|line| line.contains("\u{d7} digest failed +3")),
        "the first failed run does not lead the line: {rows:#?}"
    );
}

/// A failure holds the finished-run line for its five seconds: a later read in which a run only
/// finished well adds to its count and does not replace it. Once the five seconds pass, a run
/// that finished well leads a later read again.
#[test]
fn tx_08_a_failure_holds_the_line_for_its_five_seconds() {
    let row = |bot: &str, state: RunState, run_id: &str| ActivityRow {
        bot_id: bot.to_string(),
        identity: "skilled-scratch/hello".to_string(),
        state,
        at: NOW.to_string(),
        actor: Some("ada".to_string()),
        run_id: Some(run_id.to_string()),
        schedule: None,
        ..ActivityRow::default()
    };
    let today = |rows: Vec<ActivityRow>| {
        vec![ActivityGroup {
            id: "today".to_string(),
            title: "Today".to_string(),
            rows,
        }]
    };
    let rows_of = |state: &State| -> (Buffer, Vec<String>) {
        let cells = drawn_cells(state, 80, 24, &Options::default());
        let rows = (0..24).map(|y| row_at(&cells, y, 80)).collect();
        (cells, rows)
    };

    let mut state = base(80, 24);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(
        &mut state,
        Payload::Activity(today(vec![
            row("hello", RunState::Working, "r1"),
            row("digest", RunState::Working, "r2"),
            row("nightly", RunState::Working, "r3"),
        ])),
    );
    land(
        &mut state,
        Payload::Activity(today(vec![
            row("hello", RunState::Working, "r1"),
            row("digest", RunState::Failed, "r2"),
            row("nightly", RunState::Working, "r3"),
        ])),
    );
    let failed_at = state.now;
    bots_tui::update::update(
        &mut state,
        Msg::Tick {
            now: failed_at + 2_000,
        },
    );
    land(
        &mut state,
        Payload::Activity(today(vec![
            row("hello", RunState::Done, "r1"),
            row("digest", RunState::Failed, "r2"),
            row("nightly", RunState::Working, "r3"),
        ])),
    );
    let (cells, rows) = rows_of(&state);
    let y = rows
        .iter()
        .position(|row| row.contains("\u{d7} digest failed +1"))
        .unwrap_or_else(|| panic!("the failure did not hold the line: {rows:#?}"));
    assert!(!rows[y].contains("hello done"), "{}", rows[y]);
    let mark_x = column_of(&rows[y], "\u{d7}");
    let y = u16::try_from(y).expect("a row of the frame");
    let look = Look::new(&SHEET, Tier::C16, false, false);
    assert_role(&cells, (mark_x, y), look.role(|roles| roles.mark_failed));
    assert_role(
        &cells,
        (mark_x + 2, y),
        look.role(|roles| roles.status_failed),
    );

    bots_tui::update::update(
        &mut state,
        Msg::Tick {
            now: failed_at + 6_000,
        },
    );
    land(
        &mut state,
        Payload::Activity(today(vec![
            row("hello", RunState::Done, "r1"),
            row("digest", RunState::Failed, "r2"),
            row("nightly", RunState::Done, "r3"),
        ])),
    );
    let (_, rows) = rows_of(&state);
    assert!(
        rows.iter().any(|row| row.contains("\u{2713} nightly done")),
        "a done run leads once the window passed: {rows:#?}"
    );
    assert!(!rows.iter().any(|row| row.contains("digest failed")));

    // A newer failure inside a held one's window replaces it rather than join its count.
    let settled = vec![
        row("hello", RunState::Done, "r1"),
        row("digest", RunState::Failed, "r2"),
        row("nightly", RunState::Done, "r3"),
    ];
    let with = |audit: RunState, weekly: RunState| {
        let mut rows = settled.clone();
        rows.push(row("audit", audit, "r4"));
        rows.push(row("weekly", weekly, "r5"));
        Payload::Activity(today(rows))
    };
    land(&mut state, with(RunState::Working, RunState::Working));
    land(&mut state, with(RunState::Failed, RunState::Working));
    let held_at = state.now;
    bots_tui::update::update(
        &mut state,
        Msg::Tick {
            now: held_at + 1_000,
        },
    );
    land(&mut state, with(RunState::Failed, RunState::Failed));
    let (_, rows) = rows_of(&state);
    assert!(
        rows.iter().any(|row| row.contains("\u{d7} weekly failed")),
        "the newer failure does not lead: {rows:#?}"
    );
    assert!(
        !rows.iter().any(|row| row.contains("audit failed")),
        "the older failure kept the line: {rows:#?}"
    );
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Themes
// ───────────────────────────────────────────────────────────────────

use bots_tui::style::look::ThemeName;

/// The Activity tab with every list landed and a chat with the operator's banded turn.
fn themed_state() -> State {
    let mut state = base(80, 24);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    land(&mut state, Payload::Activity(activity_fixture()));
    land(&mut state, Payload::Chat(chat_fixture()));
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state
}

/// Draws the whole shell at 80x24 with the given options and returns its buffer.
fn themed_buffer(state: &State, options: &Options) -> Buffer {
    let mut terminal = ratatui::Terminal::new(ratatui::backend::TestBackend::new(80, 24))
        .expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, options))
        .expect("the frame draws");
    terminal.backend().buffer().clone()
}

/// Every foreground and background the buffer's cells carry.
fn colours(buffer: &Buffer) -> Vec<Color> {
    buffer
        .content()
        .iter()
        .flat_map(|cell| [cell.fg, cell.bg])
        .collect()
}

/// The arguments a start with `--theme dark` parses to.
fn dark_args() -> bots_tui::Args {
    let argv: Vec<String> = ["--repo", "r", "--skilled-tree", "s", "--theme", "dark"]
        .iter()
        .map(|word| (*word).to_string())
        .collect();
    bots_tui::parse_args(&argv).expect("the dark start parses")
}

/// `--theme` takes the three themes, opens on `system` without it, draws dark for the theme the
/// screen no longer draws, and refuses any other value or a missing one.
#[test]
fn tx_17_the_theme_flag_takes_three_values_and_defaults_to_system() {
    let args = |extra: &[&str]| {
        let argv: Vec<String> = ["--repo", "r", "--skilled-tree", "s"]
            .iter()
            .chain(extra)
            .map(|word| (*word).to_string())
            .collect();
        bots_tui::parse_args(&argv)
    };
    assert_eq!(args(&[]).map(|a| a.theme), Ok(ThemeName::System));
    for (word, name) in [
        ("system", ThemeName::System),
        ("dark", ThemeName::Dark),
        (bots_tui::REMOVED_THEME, ThemeName::Dark),
        ("mono", ThemeName::Mono),
    ] {
        assert_eq!(
            args(&["--theme", word]).map(|a| a.options().theme),
            Ok(name)
        );
    }
    assert!(args(&["--theme", "pink"])
        .expect_err("pink is refused")
        .contains("unknown theme: pink"));
    assert!(args(&["--theme"]).is_err(), "a missing value is refused");
}

/// `NO_COLOR=1` with `--theme dark` draws no cell with a colour, at the richest tier too.
#[test]
fn tx_17_no_color_beats_theme() {
    let options = dark_args()
        .with_env_mono(Some(std::ffi::OsStr::new("1")), None)
        .with_tty_mono(true)
        .with_env_tier(Some(std::ffi::OsStr::new("truecolor")), None)
        .options();
    assert_eq!(options.theme, ThemeName::Dark);
    let tab = "page";
    let drawn = colours(&themed_buffer(&themed_state(), &options));
    assert!(
        drawn.iter().all(|colour| *colour == Color::Reset),
        "{tab:?} drew a colour under NO_COLOR"
    );
}

/// `TERM=dumb` and a stdout that is not a terminal each beat `--theme dark` the same way.
#[test]
fn tx_17_term_dumb_and_a_pipe_beat_the_theme() {
    let dumb = dark_args()
        .with_env_mono(None, Some(std::ffi::OsStr::new("dumb")))
        .with_tty_mono(true)
        .options();
    let piped = dark_args().with_tty_mono(false).options();
    for options in [dumb, piped] {
        let state = themed_state();
        assert!(colours(&themed_buffer(&state, &options))
            .iter()
            .all(|colour| *colour == Color::Reset));
    }
}

/// The dark theme draws a stopped mark in its fainter grey, at 256 colours the table's grey step and
/// at 16 the terminal's dark grey, the one quiet word of the sixteen that still reads on a dark
/// page.
#[test]
fn tx_17_dark_draws_its_quiet_inks_in_soft_grey() {
    for (tier, stopped) in [
        (Tier::C16, Color::DarkGray),
        (Tier::C256, Color::Indexed(245)),
    ] {
        let options = Options {
            tier,
            theme: ThemeName::Dark,
            ..Options::default()
        };
        let look = bots_tui::style::Theme::new(&options).look();
        assert_eq!(
            look.role(|roles| roles.mark_stopped).fg,
            Some(stopped),
            "{tier:?}"
        );
    }
}

/// `--theme mono` draws every cell without a colour, where the default draws some.
#[test]
fn tx_17_the_mono_theme_draws_no_colour() {
    let mono = Options {
        tier: Tier::Rgb,
        theme: ThemeName::Mono,
        ..Options::default()
    };
    let rich = Options {
        tier: Tier::Rgb,
        ..Options::default()
    };
    let state = themed_state();
    assert!(colours(&themed_buffer(&state, &mono))
        .iter()
        .all(|colour| *colour == Color::Reset));
    assert!(colours(&themed_buffer(&state, &rich))
        .iter()
        .any(|colour| *colour != Color::Reset));
}
