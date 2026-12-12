// ───────────────────────────────────────────────────────────────────
// MODULE: Pane Tests
// ───────────────────────────────────────────────────────────────────

//! The pane bodies, their states and the frames they must match.
//! An integration test file is a crate root, so each group names its file under `tests/panes/`.

#[path = "panes/activity.rs"]
mod activity;
#[path = "panes/budget.rs"]
mod budget;
#[path = "panes/chat.rs"]
mod chat;
#[path = "panes/clip.rs"]
mod clip;
#[path = "panes/column.rs"]
mod column;
mod common;
#[path = "panes/dl_04.rs"]
mod dl_04;
#[path = "panes/dl_07.rs"]
mod dl_07;
#[path = "panes/dl_08.rs"]
mod dl_08;
#[path = "panes/dl_09.rs"]
mod dl_09;
#[path = "panes/dl_11.rs"]
mod dl_11;
#[path = "panes/dl_15.rs"]
mod dl_15;
#[path = "panes/dl_17.rs"]
mod dl_17;
#[path = "panes/filter.rs"]
mod filter;
#[path = "panes/first_run.rs"]
mod first_run;
#[path = "panes/fold.rs"]
mod fold;
#[path = "panes/inbox.rs"]
mod inbox;
#[path = "panes/markers.rs"]
mod markers;
#[path = "panes/panel.rs"]
mod panel;
#[path = "panes/reorder.rs"]
mod reorder;
#[path = "panes/routines.rs"]
mod routines;
#[path = "panes/sanitize.rs"]
mod sanitize;
#[path = "panes/snapshot.rs"]
mod snapshot;
#[path = "panes/states.rs"]
mod states;
#[path = "panes/support.rs"]
mod support;
#[path = "panes/wide.rs"]
mod wide;

// ───────────────────────────────────────────────────────────────────
// MODULE: ASCII Frame Sweep
// ───────────────────────────────────────────────────────────────────

// The whole frame under `--ascii`, swept for a byte at or above 0x80.

use bots_tui::components::header;
use bots_tui::event::tick_interval;
use bots_tui::ids::{BotId, ItemId, Surface, Tab};
use bots_tui::model::{
    ActivityGroup, ActivityRow, Grant, InboxItem, ItemState, LastRun, Message, Role, Routine,
    RunState, Start, Transcript,
};
use bots_tui::state::{
    spinner_moving, ChatMode, ChatSending, Msg, Overlay, Palette, Payload, Phase, Size, Source,
    State, StatusLine,
};
use bots_tui::Options;

use std::time::Duration;

use support::*;

/// The states the sweep draws, each named so a failure says which one broke.
fn ascii_cases() -> Vec<(&'static str, State)> {
    let mut cases: Vec<(&'static str, State)> = Vec::new();

    let mut activity = base(80, 24, Tab::Activity);
    land(&mut activity, Payload::Inbox(inbox_fixture()));
    land(&mut activity, Payload::Activity(activity_fixture()));
    cases.push(("activity", activity));

    let mut inbox = base(80, 24, Tab::Inbox);
    land(&mut inbox, Payload::Inbox(inbox_fixture()));
    cases.push(("inbox", inbox));

    let mut routines = base(80, 24, Tab::Routines);
    land(&mut routines, Payload::Inbox(inbox_fixture()));
    land(&mut routines, Payload::Routines(routines_fixture()));
    cases.push(("routines", routines));

    let mut chat = base(80, 24, Tab::Chat);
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

    let mut palette = base(80, 24, Tab::Activity);
    land(&mut palette, Payload::Inbox(inbox_fixture()));
    land(&mut palette, Payload::Activity(activity_fixture()));
    palette.palette = Some(Palette::default());
    cases.push(("palette", palette));

    let mut prompt = base(80, 24, Tab::Inbox);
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
    cases.push(("approval prompt", prompt));

    cases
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
    let mut small = base(23, 8, Tab::Activity);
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

/// The labels the top bar draws for the four tabs, each marked by the rule drawn under it.
const TAB_LABELS: [(Tab, &str); 4] = [
    (Tab::Activity, "1 Activity"),
    (Tab::Inbox, "2 Inbox"),
    (Tab::Routines, "3 Routines"),
    (Tab::Chat, "4 Chat"),
];

/// The frame row the status bar draws on, the last one.
fn status_row_at(rows: u16) -> usize {
    usize::from(rows).saturating_sub(1)
}

/// The header line, the header flag and the chat composer all stay drawn at every size.
#[test]
fn io_32_f113_no_frame_part_hides_between_24_by_8_and_80_by_24() {
    for (cols, rows) in SIZES {
        let size = format!("{cols}x{rows}");
        for (tab, _) in TAB_LABELS {
            let state = base(cols, rows, tab);
            let drawn = draw_frame(&state, cols, rows, Options::default());
            assert!(
                drawn[0].starts_with(" bots"),
                "the header line hides its brand at {size} on the {tab:?} tab: {:?}",
                drawn[0]
            );
        }
    }

    for (cols, rows) in SIZES {
        let size = format!("{cols}x{rows}");
        let mut state = base(cols, rows, Tab::Activity);
        fail(&mut state, Surface::Status);
        // The bar's flag is read on its own, with no failure line in the row it can be handed to.
        state.last_error = None;
        let drawn = draw_frame(&state, cols, rows, Options::default());
        let bar = drawn[0].trim_end();
        let status = drawn[status_row_at(rows)].trim_end();
        assert_eq!(
            header::flag(&state).as_deref(),
            Some("status failed"),
            "a failed status read draws no flag at {size}"
        );
        // A bar too narrow to hold the flag hands it to the status row, so it is named either way.
        assert!(
            bar.ends_with("status failed") || status.ends_with("status failed"),
            "no row names the flag at {size}: {bar:?} / {status:?}"
        );
        if bar.ends_with("status failed") {
            assert!(
                bar.starts_with(" bots"),
                "the bar drops the brand beside the flag at {size}: {bar:?}"
            );
        }
    }

    for (cols, rows) in SIZES {
        let size = format!("{cols}x{rows}");
        let mut state = base(cols, rows, Tab::Chat);
        land(&mut state, Payload::Inbox(inbox_fixture()));
        state.chat_view.bot = Some(BotId("hello".to_string()));
        land(&mut state, Payload::Chat(chat_fixture()));
        state.chat_view.mode = ChatMode::Typing;
        state.chat_view.draft = "zq7".to_string();
        let drawn = draw_frame(&state, cols, rows, Options::default());
        let status = status_row_at(rows);
        assert!(
            (2..status).any(|y| drawn[y].contains("zq7")),
            "the composer row hides the draft at {size}: {:?}",
            &drawn[2..status]
        );
    }
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Composer Rules
// ───────────────────────────────────────────────────────────────────

// A tall body frames the composer with two rules, and a short one keeps the bare row.

/// The chat state the composer rule test draws: a chosen bot with its transcript landed.
fn composer_state(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows, Tab::Chat);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(&mut state, Payload::Chat(chat_fixture()));
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = "zq7".to_string();
    // Under 100 columns the bots panel stacks above the page, and a draft is typed on a page the
    // operator opened there, expanded under the shown bot's strip.
    state.page_expanded = true;
    state
}

/// The row holding the draft, so the rows around it can be read.
fn draft_row(drawn: &[String]) -> usize {
    drawn
        .iter()
        .position(|row| row.contains("zq7"))
        .expect("the composer draws the draft")
}

/// On the dark page the composer stands between two plain rules with no box: the top rule names
/// the bot, the sides stay blank and the prompt keeps the column the frame gave it.
#[test]
fn ui_25_the_dark_composer_stands_between_two_plain_rules() {
    let state = composer_state(80, 24);
    let drawn = draw_frame(&state, 80, 24, Options::default());
    let row = draft_row(&drawn);
    assert!(
        drawn[row].starts_with("     \u{276f} zq7"),
        "the composer row does not keep the prompt's column: {:?}",
        drawn[row]
    );
    let top = format!("   \u{2500}\u{2500} hello {}", "\u{2500}".repeat(65));
    assert_eq!(drawn[row - 1].trim_end(), top, "the top rule");
    let bottom = format!("   {}", "\u{2500}".repeat(74));
    assert_eq!(drawn[row + 1].trim_end(), bottom, "the bottom rule");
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
    assert!(
        drawn[row - 1].trim().starts_with("-- hello -"),
        "the ascii top rule: {:?}",
        drawn[row - 1]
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
        drawn[row].starts_with("   \u{276f} zq7"),
        "the short body does not keep the bare composer row: {:?}",
        drawn[row]
    );
}

/// The composer's rules start at a body of nine rows, so a body of eight keeps the bare row.
#[test]
fn ui_25_the_frame_starts_at_a_body_of_nine_rows() {
    // The body is the terminal's rows less the two strips and the pane's top and bottom rows.
    let state = composer_state(80, 12);
    assert_eq!(state.body_rows(), 8, "80x12 leaves a body of eight rows");
    let drawn = draw_frame(&state, 80, 12, boxed());
    let row = draft_row(&drawn);
    assert!(
        drawn[row].starts_with("   \u{276f} zq7"),
        "a body of eight rows does not keep the bare composer row: {:?}",
        drawn[row]
    );

    // The opened page keeps the strip and the rule it shares above it from 15 rows, so 80x15
    // leaves the nine body rows 80x13 left before the panel stacked.
    let state = composer_state(80, 15);
    assert_eq!(state.body_rows(), 9, "80x15 leaves a body of nine rows");
    let drawn = draw_frame(&state, 80, 15, boxed());
    let row = draft_row(&drawn);
    assert!(
        drawn[row].starts_with("     \u{276f} zq7"),
        "a body of nine rows does not stand the composer between its rules: {:?}",
        drawn[row]
    );
    assert!(
        drawn[row - 1].trim().starts_with("\u{2500}\u{2500} hello "),
        "the row above the composer is not the titled top rule: {:?}",
        drawn[row - 1]
    );
}

/// The composer keeps the body's last row at the shortest frame, and no cell of the pane title
/// reaches it.
#[test]
fn io_32_f113_a_one_row_body_draws_no_pane_title() {
    let mut state = base(24, 8, Tab::Chat);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(&mut state, Payload::Chat(chat_fixture()));
    assert_eq!(state.body_rows(), 4, "24x8 leaves a body of four rows");
    assert_eq!(
        state.chat_view.mode,
        ChatMode::Main,
        "the pane draws its transcript, not the composer's typing state"
    );

    // The composer stands on the last text row of the pane.
    let drawn = draw_frame(&state, 24, 8, Options::default());
    let body = &drawn[5];
    assert!(
        !body.contains("Chat \u{b7}"),
        "the composer's row keeps a cell of the pane title: {body:?}"
    );
    assert!(
        body.contains("\u{276f} Enter to type"),
        "the shortest body does not draw the composer: {body:?}"
    );

    // A 24-wide composer row fills its row, so the title's tail is read where the title is longer
    // than the composer row: a stale pane names its age, and no cell of that name may show.
    land_stale(&mut state, Payload::Chat(chat_fixture()));
    state.size = Size { cols: 80, rows: 8 };
    let drawn = draw_frame(&state, 80, 8, Options::default());
    assert_eq!(
        drawn[5].trim_end(),
        "   \u{276f} Enter to type",
        "the composer's row keeps a cell of the pane title beside it"
    );
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Routines Tab
// ───────────────────────────────────────────────────────────────────

// The Routines tab draws each routine's next fire and its last run.

/// A routine draws its next fire and its last run, and the page beside it names what the row
/// cannot: the last run with its age and time, and the last fire with its lateness word.
#[test]
fn io_11_routines_tab_draws_next_fire_and_last_run() {
    let mut state = base(120, 40, Tab::Routines);
    land(&mut state, Payload::Routines(routines_fixture()));

    // The wide body cuts the routine's lines at the detail text, so their tails are read from the
    // narrow body, which draws the same lines whole.
    let (narrow, _) = draw_body(&state, 80, 24, Options::default());
    let narrow = narrow.join("\n");
    assert!(narrow.contains("next in 5d"), "{narrow}");
    assert!(narrow.contains("last run completed"), "{narrow}");
    assert!(narrow.contains("last run failed"), "{narrow}");

    let (drawn, _) = draw_body(&state, 120, 40, Options::default());
    let wide = drawn.join("\n");
    assert!(wide.contains("next in 5d"), "{wide}");
    assert!(
        wide.contains("last run completed in 4d \u{b7} 30 Nov 18:15"),
        "{wide}"
    );
    assert!(
        wide.contains("last fire 30 Nov 18:15 \u{b7} on time"),
        "{wide}"
    );
}

/// A routine whose only start is an event has no next fire, so its block draws no next line and
/// its page names what happened rather than naming the dash a missing field used to draw.
#[test]
fn io_11_event_start_draws_no_next_fire() {
    let routine = Routine {
        bot_id: BotId("ticket-triage".to_string()),
        what: "the ticket triage".to_string(),
        starts: vec![Start {
            kind: "event".to_string(),
            summary: Some("on clickup taskCreated".to_string()),
            ..Start::default()
        }],
        does: "tell".to_string(),
        switch: "enabled".to_string(),
        next_fire_at: None,
        last_run: Some(LastRun {
            run_id: "20261130T120000Z-triage".into(),
            at: "2026-11-30T12:00:00.000Z".into(),
            outcome: "completed".into(),
            reason: None,
        }),
        ..Routine::default()
    };

    let mut state = base(80, 24, Tab::Routines);
    land(&mut state, Payload::Routines(vec![routine.clone()]));
    let (drawn, count) = draw_body(&state, 80, 24, Options::default());
    let narrow = drawn.join("\n");
    assert!(!narrow.contains("next"), "{narrow}");
    assert!(
        narrow.contains("enabled \u{b7} last run completed"),
        "{narrow}"
    );
    // The counts stand on the pane's rule, so the list holds the routine's three lines alone.
    assert_eq!(count, 3, "the routine's three lines");

    let mut state = base(120, 40, Tab::Routines);
    land(&mut state, Payload::Routines(vec![routine]));
    let (drawn, _) = draw_body(&state, 120, 40, Options::default());
    let wide = drawn.join("\n");
    // The page beside the list names the bot and its start on its own rule.
    assert!(
        wide.contains(" ticket-triage \u{b7} on clickup taskCreated "),
        "{wide}"
    );
    assert!(wide.contains("last run completed"), "{wide}");
    assert!(!wide.contains("next"), "{wide}");
}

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

/// The status row of a frame at one size, which is the third row up from the floor.
fn status_row(state: &State, cols: u16, rows: u16) -> String {
    let cells = drawn_cells(state, cols, rows, &Options::default());
    row_at(&cells, rows.saturating_sub(1), cols)
}

/// The header line, whose right end names how old the screen's read is.
fn strip_row(state: &State, cols: u16, rows: u16) -> String {
    let cells = drawn_cells(state, cols, rows, &Options::default());
    row_at(&cells, 0, cols)
}

/// A state on one tab with the status, inbox and activity reads all landed.
fn landed_state(cols: u16, rows: u16, tab: Tab) -> State {
    let mut state = base(cols, rows, tab);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    land(&mut state, Payload::Activity(activity_fixture()));
    state
}

/// The body takes every row the chrome leaves, so no pane draws over the status row or the keys.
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
        let state = base(cols, rows, Tab::Activity);
        // A ruled frame from 24 rows gives one more row to the rule under the tab strip.
        let titled = u16::from(cols >= 1 && rows >= 24);
        assert_eq!(
            state.title_row(),
            titled == 1,
            "the title row at {cols}x{rows}"
        );
        // Under 100 columns the bots panel stacks above the page and takes its rows and, on a
        // titled frame, the rule under it, so the state counts the rows the frame leaves the page.
        let panel = state.stacked_panel_rows().map_or(0, |rows| rows + titled);
        assert_eq!(
            state.body_rows(),
            usize::from(height - 2 - titled - panel),
            "the state's body rows at {cols}x{rows}"
        );
        assert_eq!(
            state.body_rows(),
            usize::from(bots_tui::layout::frame::body_rect(&state).height - 2),
            "the state and the frame disagree at {cols}x{rows}"
        );
    }
    // At 80x24 the stacked panel keeps eight rows over its rule and the page ten text rows.
    assert_eq!(base(80, 24, Tab::Activity).body_rows(), 10);
}

/// On the dark page the header line stands on the page itself: its brand in bold, its counts in
/// the inks of their states and no fill under any of its cells.
#[test]
fn vr_03_the_header_line_stands_on_the_page() {
    let state = frame_state("Shell, Activity tab, rows", 140, 40);
    let colour = Options {
        tier: Tier::Rgb,
        ..Options::default()
    };
    let cells = drawn_cells(&state, 140, 40, &colour);
    let top = row_at(&cells, 0, 140);
    assert!(top.starts_with(" bots  ? 2 need you"), "{top:?}");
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

/// The Activity pane's title carries the counts of what runs and what waits on an answer, so the
/// status bar under it holds keys alone and repeats neither count on any tab.
#[test]
fn vr_04_the_activity_title_holds_the_counts_the_bar_drops() {
    let state = landed_state(100, 30, Tab::Activity);
    let cells = drawn_cells(&state, 100, 30, &Options::default());
    // The ruled frame draws the title on its own row under the rule beneath the tab strip.
    let title = row_at(&cells, 2, 100);
    assert!(
        title.contains(" Activity \u{b7} 2 need you \u{b7} 1 working "),
        "{title:?}"
    );
    let row = status_row(&state, 100, 30);
    assert!(!row.contains("need you"), "{row:?}");
    assert!(!row.contains("working"), "{row:?}");

    let row = status_row(&landed_state(100, 30, Tab::Inbox), 100, 30);
    assert!(!row.contains("need you"), "{row:?}");
    assert!(!row.contains("working"), "{row:?}");
}

/// The header line counts what waits on the left and names the age of the screen's read at its
/// right end, so a read past the freshness window says how old it is rather than leaving the
/// counts to stand for now, and the status bar keeps its keys.
#[test]
fn vr_04_the_header_gives_the_age_of_an_old_activity_read() {
    let mut state = landed_state(100, 30, Tab::Activity);
    let at = state.activity.last_ok_at.expect("the activity read landed");

    let row = strip_row(&state, 100, 30);
    assert!(row.starts_with(" bots  ? 2 need you"), "{row:?}");
    assert!(row.trim_end().ends_with("read 0s ago"), "{row:?}");
    let row = status_row(&state, 100, 30);
    assert!(!row.contains("read"), "{row:?}");
    assert!(row.contains("Ctrl+D exit"), "{row:?}");

    state.now = at + 31_000;
    let row = strip_row(&state, 100, 30);
    assert!(row.trim_end().ends_with("read 31s ago"), "{row:?}");

    state.now = at + 29_000;
    let row = strip_row(&state, 100, 30);
    assert!(row.trim_end().ends_with("read 29s ago"), "{row:?}");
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

/// At sixteen colours the selected row is named by reverse video and by the weight of its name,
/// with no mark in front of it, so a reader finds the cursor with no colour to spend on a band,
/// while the heading over the rows stays muted and every age ends on the list's last column.
#[test]
fn vr_06_selected_row_reads_by_reverse_video_not_a_mark() {
    let (cols, rows) = (80u16, 24u16);
    let state = frame_state("Shell, Activity tab, rows", cols, rows);
    let cells = drawn_cells(&state, cols, rows, &Options::default());
    let body = bands(Rect::new(0, 0, cols, rows)).body;
    let look = Look::new(&SHEET, Tier::C16, false, false);
    let meta = look.role(|roles| roles.row_meta);

    // No row of the body draws the old focus mark, so the cursor is never a glyph to read past.
    for y in body.top()..body.bottom() {
        assert!(
            !row_at(&cells, y, cols).contains('\u{276f}'),
            "the body draws a focus mark: {:?}",
            row_at(&cells, y, cols)
        );
    }

    // The list's own rows end at the rule over the detail stacked under it.
    let list_rect = bots_tui::layout::pane::geometry(
        bots_tui::layout::frame::body_rect(&state),
        bots_tui::layout::pane::list_kind(&state),
    )
    .list;
    let marked: Vec<u16> = (list_rect.top()..list_rect.bottom())
        .filter(|y| {
            (0..cols).any(|x| {
                cells[(x, *y)].modifier.contains(Modifier::REVERSED)
                    && cells[(x, *y)].symbol().chars().any(char::is_alphanumeric)
            })
        })
        .collect();
    assert_eq!(
        marked.len(),
        1,
        "one list row stands in reverse video: {marked:?}"
    );
    let selected = marked[0];
    let row = row_at(&cells, selected, cols);
    let name = column_of(&row, "hello");
    assert!(
        cells[(name, selected)]
            .modifier
            .contains(Modifier::REVERSED),
        "the selected name is not in reverse video: {row:?}"
    );

    // The weight names the selected row alone, so every cell of a bot's name is bold on the
    // cursor's row and none of them is on any other one.
    let mut names: Vec<String> = activity_fixture()
        .into_iter()
        .flat_map(|group| group.rows.into_iter().map(|row| row.bot_id))
        .collect();
    names.sort();
    names.dedup();
    let mut named = 0usize;
    // The list's own rows end at the rule over the detail stacked under it, whose heading names
    // the selected row's bot in its own weight.
    let list = bots_tui::layout::pane::geometry(
        bots_tui::layout::frame::body_rect(&state),
        bots_tui::layout::pane::list_kind(&state),
    )
    .list;
    for y in list.top()..list.bottom() {
        let drawn = row_at(&cells, y, cols);
        for name in &names {
            let Some(at) = drawn.find(name.as_str()) else {
                continue;
            };
            let start = u16::try_from(drawn[..at].chars().count())
                .expect("a frame row holds fewer than 65536 columns");
            let width = u16::try_from(name.chars().count()).expect("a bot id fits a column count");
            for x in start..start + width {
                assert_eq!(
                    cells[(x, y)].modifier.contains(Modifier::BOLD),
                    y == selected,
                    "the name {name} at ({x},{y}) does not carry the weight of its row: {drawn:?}"
                );
            }
            named += 1;
        }
    }
    assert!(named > 1, "the body names its bots: {named}");

    // The heading over the rows names its group in its own muted role, so it never competes with
    // the rows under it. The pane's rule stands at the second column and the text two after it.
    let heading = (body.top()..body.bottom())
        .find(|y| {
            in_pane(&row_at(&cells, *y, cols))
                .trim_start()
                .starts_with("Needs you")
        })
        .expect("a group heading is drawn");
    assert_role(&cells, (3, heading), look.role(|roles| roles.group_heading));

    // The age ends on the list's last column with the pane's padding column after it, so every
    // age stops on the same column and no row reaches the pane's rule.
    let age = "2m ago";
    let width = u16::try_from(age.chars().count()).expect("the age fits a column");
    let first = column_of(&row, age);
    let last = first + width - 1;
    assert_eq!(last, 76, "the age ends on the list's last column: {row:?}");
    assert_eq!(
        cells[(last + 1, selected)].symbol(),
        " ",
        "the list keeps a column at its right edge"
    );
    for x in first..=last {
        assert_role(&cells, (x, selected), meta);
    }
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Detail Text
// ───────────────────────────────────────────────────────────────────

// The selected row's page beside the list: plain text, with no rule, no field column and no id.

/// The box-edge glyphs a framed part draws, none of which the detail text may hold.
const EDGES: [char; 9] = [
    '\u{2502}', '\u{250c}', '\u{2510}', '\u{2514}', '\u{2518}', '\u{256d}', '\u{256e}', '\u{2570}',
    '\u{256f}',
];

/// The zone a case reads unless it names another.
fn utc(_: i64) -> i64 {
    0
}

/// One hour ahead of UTC, the zone that moves a late evening into the next day.
fn plus_hour(_: i64) -> i64 {
    3_600
}

/// The page one frame stacks under its list: every text row between the detail's top rule and
/// the pane's bottom rule, read right of the bots column's divider, its title first.
fn page(drawn: &[String], cols: u16, rows: u16) -> String {
    let body = bands(Rect::new(0, 0, cols, rows)).body;
    let main = |row: &str| -> String {
        let text = row.rsplit('\u{2502}').next().unwrap_or(row);
        text.trim().to_string()
    };
    let rule = |row: &str| {
        let text = main(row);
        !text.is_empty() && text.chars().all(|c| c == '\u{2500}')
    };
    let rows: Vec<&String> = drawn[usize::from(body.top())..usize::from(body.bottom())]
        .iter()
        .collect();
    let Some(top) = rows.iter().skip(1).position(|row| rule(row)) else {
        return String::new();
    };
    let mut text = String::new();
    for row in rows.iter().skip(top + 2) {
        if rule(row) {
            break;
        }
        text.push_str(&main(row));
        text.push('\n');
    }
    text
}

/// One activity row whose ask was a day before the fixture instant.
fn asked_yesterday() -> ActivityRow {
    ActivityRow {
        bot_id: "hello".to_string(),
        state: RunState::NeedsYou,
        at: "2026-11-24T21:14:04.000Z".to_string(),
        ..ActivityRow::default()
    }
}

/// One group holding the rows a case names.
fn needs_you(rows: Vec<ActivityRow>) -> ActivityGroup {
    ActivityGroup {
        id: "needs_you".to_string(),
        title: "Needs you".to_string(),
        rows,
    }
}

/// One routine of one bot, with the switch and the start a case reads.
fn routine_of(bot: &str) -> Routine {
    Routine {
        bot_id: BotId(bot.to_string()),
        what: "the morning digest".to_string(),
        starts: vec![Start {
            kind: "cron".to_string(),
            summary: Some("every 6h".to_string()),
            ..Start::default()
        }],
        switch: "enabled".to_string(),
        ..Routine::default()
    }
}

/// The page is plain text under its own rule: no text row frames an edge or names a field, an id
/// or a path, so what stands under the rows reads as the bot's own page rather than as a table.
#[test]
fn vr_07_detail_is_text_with_no_border() {
    let (cols, rows) = (120u16, 40u16);
    let state = frame_state("Shell, Activity tab, rows", cols, rows);
    let drawn = draw_frame(&state, cols, rows, boxed());
    let text = page(&drawn, cols, rows);
    for (at, line) in text.lines().enumerate().skip(1) {
        for edge in EDGES {
            assert!(
                !line.contains(edge),
                "the page frames an edge at line {at}: {line:?}"
            );
        }
        for word in ["Detail", "runId", "identity", "/"] {
            assert!(
                !line.contains(word),
                "the page names {word:?} at line {at}: {line:?}"
            );
        }
    }

    // The page names the bot and what it does now on its first line, and opens on the ask.
    let mut lines = text.lines().filter(|line| !line.is_empty());
    let title = lines.next().unwrap_or_default();
    assert_eq!(title, "hello \u{b7} 1 needs you", "{text:?}");
    assert_eq!(lines.next().unwrap_or_default(), "Ship the release?");
}

/// Every time a page draws is an age and the local date, so a reader sees how long ago a thing
/// happened and when that was on the clock they keep.
#[test]
fn vr_07_times_read_as_an_age_and_a_local_date() {
    let (cols, rows) = (120u16, 40u16);

    let mut state = base(cols, rows, Tab::Activity);
    state.local_offset = utc;
    land(
        &mut state,
        Payload::Activity(vec![needs_you(vec![asked_yesterday()])]),
    );
    let drawn = draw_frame(&state, cols, rows, boxed());
    let at_home = page(&drawn, cols, rows);
    assert!(
        at_home.contains("asked 1d ago \u{b7} 24 Nov 21:14"),
        "{at_home:?}"
    );

    // The same instant one hour ahead is the same age on another clock, so the date moves alone.
    state.local_offset = plus_hour;
    let drawn = draw_frame(&state, cols, rows, boxed());
    let ahead = page(&drawn, cols, rows);
    assert!(
        ahead.contains("asked 1d ago \u{b7} 24 Nov 22:14"),
        "{ahead:?}"
    );

    // An ask past its expiry says how long ago it stopped taking an answer.
    let mut state = base(cols, rows, Tab::Inbox);
    land(
        &mut state,
        Payload::Inbox(vec![InboxItem {
            id: ItemId("i1".to_string()),
            bot_id: "archive".to_string(),
            question: "Delete the old runs?".to_string(),
            state: ItemState::Expired,
            at: NOW.to_string(),
            expires_at: "2026-11-19T21:14:04.000Z".to_string(),
            ..InboxItem::default()
        }]),
    );
    let drawn = draw_frame(&state, cols, rows, boxed());
    let expired = page(&drawn, cols, rows);
    assert!(expired.contains("expired 6d ago"), "{expired:?}");

    // An ask that names no expiry has no wait to draw, so no line says when it ends.
    let mut state = base(cols, rows, Tab::Inbox);
    land(
        &mut state,
        Payload::Inbox(vec![InboxItem {
            id: ItemId("i2".to_string()),
            bot_id: "hello".to_string(),
            question: "Ship the release?".to_string(),
            state: ItemState::Open,
            at: NOW.to_string(),
            expires_at: String::new(),
            ..InboxItem::default()
        }]),
    );
    let drawn = draw_frame(&state, cols, rows, boxed());
    let open = page(&drawn, cols, rows);
    assert!(!open.contains("expire"), "{open:?}");

    // A fire that went by reads as due, a streak is counted rather than named run by run, and a
    // last run in another year keeps its year so the date still places it.
    let mut state = base(cols, rows, Tab::Routines);
    land(
        &mut state,
        Payload::Routines(vec![Routine {
            next_fire_at: Some("2026-11-24T21:14:04.000Z".to_string()),
            failure_streak: 3,
            last_run: Some(LastRun {
                run_id: "20251125T211200Z-digest".to_string(),
                at: "2025-11-25T21:12:00.000Z".to_string(),
                outcome: "failed".to_string(),
                reason: None,
            }),
            ..routine_of("digest")
        }]),
    );
    let drawn = draw_frame(&state, cols, rows, boxed());
    let frame = drawn.join("\n");
    assert!(frame.contains("due 1d ago"), "{frame}");
    assert!(frame.contains("last 3 runs failed"), "{frame}");
    let digest = page(&drawn, cols, rows);
    assert!(digest.contains("last run failed"), "{digest:?}");
    assert!(digest.contains("25 Nov 2025 21:12"), "{digest:?}");
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Page Bodies
// ───────────────────────────────────────────────────────────────────

// A page opens on its own title in the body's first row and holds no centred line.

use std::ops::Range;

use bots_tui::model::StatusPayload;

/// The frame column a pane's text starts in: the body's margin, the pane's rule and its padding.
const TEXT_LEFT: u16 = 3;

/// The page's text rows in a state's frame, so a page is read inside its own rows rather than off
/// the top bar or the bots panel stacked above it: the rows under the pane's title row, or under
/// the rule a short frame sets that title on, down to the rule above the status bar.
fn body_band(state: &State) -> Range<u16> {
    let page = bots_tui::layout::frame::body_rect(state);
    page.top() + 1..page.bottom() - 1
}

/// A state on one tab whose status read landed and names no bot, which draws the first-run page.
fn no_bot_state(cols: u16, rows: u16, tab: Tab) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: now(),
        active_tab: tab,
        ..State::default()
    };
    land(&mut state, Payload::Status(StatusPayload::default()));
    state
}

/// Asserts a page draws its title in the body's first row at the body's own first column, bold.
fn assert_page_title(cells: &Buffer, state: &State, name: &str, title: &str) {
    let (cols, top) = (state.size.cols, body_band(state).start);
    let first = row_at(cells, top, cols);
    assert!(
        first.contains(title),
        "{name} does not open on {title:?} in the body's first row: {first:?}"
    );
    assert_eq!(
        column_of(&first, title),
        TEXT_LEFT,
        "{name} starts {title:?} away from the pane's first text column: {first:?}"
    );
    assert!(
        cells[(TEXT_LEFT, top)].modifier.contains(Modifier::BOLD),
        "{name} draws {title:?} with no bold weight: {first:?}"
    );
}

/// Asserts no row of a page's prose opens with more than the one column the pane keeps as its
/// padding inside its rule, which is what a line centred in the body breaks.
///
/// `stop` names the line a column under the prose starts on, so a list drawn under a page's words
/// is left out of the check.
fn assert_no_centring(
    cells: &Buffer,
    cols: u16,
    band: &Range<u16>,
    name: &str,
    stop: Option<&str>,
) {
    for y in band.clone() {
        let row = in_pane(&row_at(cells, y, cols));
        if stop.is_some_and(|marker| row.contains(marker)) {
            return;
        }
        // A blank row carries no word to place, so only a row with a first character is read.
        if row.trim().is_empty() {
            continue;
        }
        let indent = row.chars().take_while(|cell| *cell == ' ').count();
        assert!(
            indent <= 1,
            "{name} centres a body line at row {y}: {row:?}"
        );
    }
}

/// The pages draw their title where the first row of the list they replace would stand rather than
/// under a title bar or in the middle of the body.
///
/// Catches a page that keeps a caption row above its words, a title drawn from a column the pane's
/// rows do not start at, a title left in the quiet weight and a body line indented to centre it.
/// It catches too a body too narrow for the bots sidebar that no longer names its bots.
#[test]
fn vr_08_empty_panes_start_where_the_first_row_would() {
    let (cols, rows) = (80u16, 24u16);
    let pages = [
        ("Activity, empty", "No items yet"),
        ("Inbox, empty, banner hidden", "Nothing needs you"),
        ("Routines, empty", "No routine yet"),
        (
            "Activity, loading",
            "Loading activity\u{2026}  bots activity --json",
        ),
        ("Inbox, loading", "Loading inbox\u{2026}  bots inbox --json"),
        (
            "Routines, loading",
            "Loading routines\u{2026}  bots routines --json",
        ),
        (
            "Activity, error with no rows",
            "No rows yet. The last read failed.",
        ),
    ];
    for (heading, title) in pages {
        let state = frame_state(heading, cols, rows);
        let band = body_band(&state);
        let cells = drawn_cells(&state, cols, rows, &boxed());
        assert_page_title(&cells, &state, heading, title);
        // The empty activity page carries the bots under its sentence, so only the words above
        // that column are the page's own.
        let stop = (heading == "Activity, empty").then_some("Bots ");
        assert_no_centring(&cells, cols, &band, heading, stop);
    }

    // A filter that keeps no row says so on the same row, so a miss reads where every page reads.
    let mut state = base(cols, rows, Tab::Activity);
    land(&mut state, Payload::Activity(activity_fixture()));
    state.filters.activity = "zzz".to_string();
    let cells = drawn_cells(&state, cols, rows, &boxed());
    let band = body_band(&state);
    assert_page_title(
        &cells,
        &state,
        "Activity, filter miss",
        "Nothing matches zzz.",
    );
    assert_no_centring(&cells, cols, &band, "Activity, filter miss", None);

    // Under 100 columns the bots panel stacked above the page names the bots, so the empty page
    // under it names none a second time.
    let bots = status_fixture()
        .rows
        .iter()
        .filter(|row| row.kind == "bot")
        .count();
    let caption = format!("Bots {bots}");
    let state = frame_state("Activity, empty", cols, rows);
    let cells = drawn_cells(&state, cols, rows, &boxed());
    let page = body_band(&state);
    let drawn: Vec<String> = (0..rows).map(|y| row_at(&cells, y, cols)).collect();
    let (above, under) = drawn.split_at(usize::from(page.start));
    assert!(
        above.iter().any(|row| row.trim() == caption),
        "the stacked panel draws no {caption:?}: {above:?}"
    );
    assert!(
        !under.iter().any(|row| row.contains(&caption)),
        "the empty page names the bots under the panel that names them: {under:?}"
    );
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
    let state = no_bot_state(cols, rows, Tab::Activity);
    let drawn = draw_frame(&state, cols, rows, boxed());
    let page: Vec<String> = body_band(&state)
        .map(|y| in_pane(&drawn[usize::from(y)]))
        .collect();
    assert_eq!(
        page.first().map(String::as_str),
        Some(" Your AI teammate"),
        "the page does not open on its own name in the body's first row: {page:?}"
    );
    assert!(
        page.iter().any(|line| line.trim() == setup),
        "the page does not name the setup command: {page:?}"
    );
    let nested = page
        .iter()
        .position(|line| line.contains("\u{23bf}  bots status --rebuild"))
        .unwrap_or_else(|| panic!("the page hangs no setup command under its check: {page:?}"));
    assert!(
        page[nested - 1].contains("status index") && page[nested - 1].contains("not built yet"),
        "the command does not hang under the check it closes: {page:?}"
    );
    for tab in ["1 Activity", "2 Inbox", "3 Routines", "4 Chat"] {
        assert!(
            page.iter().any(|line| line.trim_start().starts_with(tab)),
            "the page does not preview the {tab} tab: {page:?}"
        );
    }

    // Below the height the tab preview needs, the command the reader acts on still draws and the
    // preview is what gives way.
    let (cols, rows) = (80u16, 16u16);
    let state = no_bot_state(cols, rows, Tab::Activity);
    let drawn = draw_frame(&state, cols, rows, boxed());
    let short: Vec<String> = body_band(&state)
        .map(|y| in_pane(&drawn[usize::from(y)]))
        .collect();
    assert!(
        short.iter().any(|line| line.trim() == setup),
        "a short body drops the command the reader acts on: {short:?}"
    );
    for tab in ["1 Activity", "2 Inbox", "3 Routines", "4 Chat"] {
        assert!(
            !short.iter().any(|line| line.trim_start().starts_with(tab)),
            "a short body still previews the {tab} tab: {short:?}"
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

/// The rule a pane stands between and the divider beside the bots column.
const PANE_RULE: char = '\u{2500}';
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

/// The five glyphs a box draws and a docked panel never does.
const BOX_EDGES: [char; 5] = ['\u{250c}', '\u{2510}', '\u{2514}', '\u{2518}', '\u{2502}'];

/// The row that draws this line whole, its trailing cells aside.
fn line_row(drawn: &[String], line: &str) -> usize {
    drawn
        .iter()
        .position(|row| row.trim_end() == line)
        .unwrap_or_else(|| panic!("no row draws {line:?}: {drawn:#?}"))
}

/// The row a docked panel's rule draws on, and the columns it spans, read from the cells so its
/// weight can be checked.
///
/// A panel's rule runs to its pane's right edge with one blank column after it, which is what tells
/// it from the rule under the tab bar, whose run ends against the heavy underline of the active tab.
fn dock_rule(cells: &Buffer, cols: u16, rows: u16) -> (u16, u16, u16) {
    // Read from the floor up: the panel docks at the bottom of the pane, and a ruled list keeps the
    // rule over its stacked detail higher up.
    (0..rows)
        .rev()
        .find_map(|y| {
            let row = row_at(cells, y, cols);
            let trimmed = row.trim_end();
            let span = trimmed
                .chars()
                .rev()
                .take_while(|cell| *cell == '\u{2500}')
                .count();
            let before = trimmed.chars().nth_back(span);
            // A panel's rule stops short of the frame's last column, which tells it apart from the
            // rules a ruled frame lays across the whole width above and below the body.
            let short = trimmed.chars().count() < usize::from(cols);
            let rule = span >= 8 && short && before.is_none_or(|cell| cell == ' ');
            rule.then(|| {
                let start = trimmed.chars().count().saturating_sub(span);
                (
                    y,
                    u16::try_from(start).unwrap_or(u16::MAX),
                    u16::try_from(span).unwrap_or(u16::MAX),
                )
            })
        })
        .unwrap_or_else(|| panic!("no row draws a docked panel's rule at {cols}x{rows}"))
}

/// The last row of the body band at one size, which is the last row a panel can draw on.
fn body_floor(cols: u16, rows: u16) -> u16 {
    bands(Rect::new(0, 0, cols, rows))
        .body
        .bottom()
        .saturating_sub(1)
}

/// The state the Inbox tab draws with the first listed item open in its panel.
fn open_panel(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows, Tab::Inbox);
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
    state
}

/// The same panel with a grant on its item, so a case reads the facts a rung writes.
fn grant_panel(cols: u16, rows: u16, kind: &str, rung: &str) -> State {
    let mut state = open_panel(cols, rows);
    if let Some(overlay) = state.overlay.as_mut() {
        overlay.item.grants = Some(Grant {
            kind: kind.to_string(),
            rung: rung.to_string(),
        });
    }
    state
}

/// A state on the Routines tab whose landed rows name one bot, with the command menu open.
fn menu_panel(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows, Tab::Routines);
    land(&mut state, Payload::Routines(routines_fixture()));
    state.routines_view.selected = routines_fixture()
        .first()
        .map(|routine| routine.bot_id.clone());
    state.palette = Some(Palette::default());
    state
}

/// A state on the Activity tab whose read landed, with the help panel open.
fn help_panel(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows, Tab::Activity);
    land(&mut state, Payload::Activity(activity_fixture()));
    state.help = Some(bots_tui::state::Help::default());
    state
}

/// A chat state on the hello conversation, whose transcript holds a human turn and a reply.
fn chat_panel(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows, Tab::Chat);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(&mut state, Payload::Chat(chat_fixture()));
    state
}

/// Asserts a panel's rule is one bold run across the pane, that no row it draws frames an edge and
/// that the pane above it keeps the rows the panel did not take.
///
/// Catches a panel that grows a box back, a rule drawn in the quiet weight and a panel that takes
/// the body above it or leaves the pane above blank where the list should read.
fn assert_docked(name: &str, cells: &Buffer, cols: u16, rows: u16) -> u16 {
    let (rule, start, span) = dock_rule(cells, cols, rows);
    let line = row_at(cells, rule, cols);
    assert!(
        cells[(start, rule)].modifier.contains(Modifier::BOLD),
        "{name} draws its rule with no weight at row {rule}: {line:?}"
    );
    // The rule stops one column short of the pane at each side, so the panel reads as a band of
    // the pane and never as a box drawn over it.
    assert!(
        cells[(start.saturating_sub(1), rule)].symbol() == " "
            && (start + span < cols).then(|| cells[(start + span, rule)].symbol()) == Some(" "),
        "{name} reaches its pane's own edge with its rule: {line:?}"
    );
    // A panel that grew a box back edge would draw it inside its own columns, so the pane beside
    // it may keep its divider without the sweep reading that as a frame.
    let from = start.saturating_sub(1);
    let to = (start + span).min(cols);
    for y in rule..=body_floor(cols, rows) {
        let row = row_at(cells, y, cols);
        for x in from..to {
            let cell = cells[(x, y)].symbol();
            assert!(
                !BOX_EDGES.iter().any(|edge| cell.starts_with(*edge)),
                "{name} frames the box cell {cell:?} at ({x},{y}): {row:?}"
            );
        }
    }
    // Only the panel yields its own mark, so the row the keys would act on reads bare above it.
    let above: Vec<String> = (0..rule).map(|y| row_at(cells, y, cols)).collect();
    assert!(
        !above.iter().any(|row| row.contains(FOCUS)),
        "{name} would hide the mark only inside itself, and the pane above keeps it: {above:#?}"
    );
    rule
}

/// The panels dock to the bottom of the main pane under one bold rule with no box, as tall as
/// their content, and the pane above them keeps the list it was drawing.
///
/// Catches a panel that grows a box or a border back, a rule that stops short of the pane, a panel
/// that takes more rows than its content needs, a panel that paints over the list behind it, a
/// `Re-run:` line the panel clips, a facts line that breaks inside a word instead of at its ` · `,
/// a grant phrase that no longer names its rung and a menu or help panel that still draws a box.
#[test]
fn vr_10_panels_dock_to_the_bottom_and_fit_their_content() {
    // The panel is as tall as its content: the last reply stands directly above the status row,
    // or above the blank row a body of twenty rows or more keeps under it.
    for (cols, rows) in [(80u16, 24u16), (120u16, 40u16)] {
        let size = format!("{cols}x{rows}");
        let state = open_panel(cols, rows);
        let cells = drawn_cells(&state, cols, rows, &Options::default());
        let rule = assert_docked("the approval panel", &cells, cols, rows);
        let status = rows.saturating_sub(1);
        // The gap follows the body's own height, rules included, which the title row of a ruled
        // frame shortens without moving the panel's floor.
        let gap = u16::from(bots_tui::layout::frame::body_rect(&state).height >= 20);
        // A column of bots stands at the left of every body row where the width spares one, so
        // the panel's lines are read past it and its rule, from the page column before the main
        // region.
        let skip = match state.column_width() {
            0 => 0,
            width => usize::from(width) + 1,
        };
        let drawn: Vec<String> = (0..rows)
            .map(|y| row_at(&cells, y, cols).chars().skip(skip).collect())
            .collect();
        let last = u16::try_from(line_row(&drawn, "    3. Type an answer\u{2026}"))
            .expect("a frame row fits a line number");
        assert_eq!(
            last,
            status - 1 - gap,
            "the panel does not end where its content does at {size}: {drawn:#?}"
        );
        if gap > 0 {
            // The row under the content holds no words: the ruled frame lays its closing rule
            // there and the boxed one leaves it blank.
            let under = drawn[usize::from(status - 1)].trim_end();
            assert!(
                under.chars().all(|cell| cell == '\u{2500}'),
                "the tall panel keeps no bare row under its content at {size}: {under:?}"
            );
        }
        // The pane above the rule is the inbox list, drawn as it was before the panel opened.
        let list = drawn[..usize::from(rule)].join("\n");
        assert!(
            list.contains("Ship the release?"),
            "the panel paints over the list behind it at {size}: {list:?}"
        );
    }

    // A refused answer keeps the command that re-runs it in the panel and on the status row,
    // which names the failure first, so a retry needs neither the command nor the reason retyped.
    let mut refused = open_panel(80, 24);
    if let Some(overlay) = refused.overlay.as_mut() {
        overlay.phase = Phase::Refused("bots: answer-not-approver".to_string());
        overlay.rerun = Some("bots answer 7c1e9a40 -- text approve".to_string());
    }
    refused.last_error = Some(StatusLine {
        source: Source::Answer,
        text: "bots: answer-not-approver".to_string(),
    });
    let drawn = draw_frame(&refused, 80, 24, Options::default());
    line_row(&drawn, "  Re-run: bots answer 7c1e9a40 -- text approve");
    let status = drawn[23].trim_end();
    assert!(
        status.contains("\u{2717} bots: answer-not-approver"),
        "the status row drops the failure: {status:?}"
    );
    assert!(
        status.contains("Re-run: bots answer 7c1e9a40 -- text approve"),
        "the status row drops the command: {status:?}"
    );

    // A facts line wider than the panel breaks at its last ` · `, so the reason reads whole under
    // the kind instead of losing a word to the panel's edge.
    let wide = grant_panel(40, 24, "workspace-write-and-run-anything", "kind");
    let drawn = draw_frame(&wide, 40, 24, Options::default());
    let kind = line_row(&drawn, "  workspace-write-and-run-anything \u{b7}");
    assert_eq!(
        drawn[kind + 1].trim_end(),
        "  asks because of its kind",
        "the facts do not break at their separator: {drawn:#?}"
    );

    // Every rung names why its bot asked, one phrase a rung.
    for (rung, phrase) in [
        ("kind", "asks because of its kind"),
        ("rule", "asks because of a rule"),
        ("auto-review", "asks after an auto-review"),
        ("extra-vigilant", "asks because it is extra vigilant"),
        ("bot", "asks because its bot always asks"),
    ] {
        let state = grant_panel(80, 24, "send", rung);
        let drawn = draw_frame(&state, 80, 24, Options::default());
        let facts = format!("  send \u{b7} {phrase}");
        assert!(
            drawn.iter().any(|row| row.trim_end() == facts),
            "the {rung} grant draws no {phrase:?}: {drawn:#?}"
        );
    }

    // The command menu and the help panel dock under the same rule, and the list they cover keeps
    // its weight while its mark goes, so the only mark on the screen is the panel's own.
    for (name, state) in [
        ("the command menu", menu_panel(80, 24)),
        ("the help panel", help_panel(140, 40)),
    ] {
        let cols = state.size.cols;
        let rows = state.size.rows;
        let cells = drawn_cells(&state, cols, rows, &Options::default());
        assert_docked(name, &cells, cols, rows);
    }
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
            frame_state("Shell, Activity tab, rows", 80, 24),
        ),
        ("an approval panel", open_panel(80, 24)),
        ("first run", no_bot_state(80, 24, Tab::Activity)),
        ("the chat with a reply", chat_panel(80, 24)),
        (
            "the 140x40 frame with the sidebar",
            frame_state("Shell, Activity tab, rows", 140, 40),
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
        .find(|row| row.contains("hello \u{b7} working"))
        .unwrap_or_else(|| panic!("no row draws the working line: {drawn:#?}"));
    in_pane(row)
        .chars()
        .find(|cell| !cell.is_whitespace())
        .expect("the working row holds a mark")
}

/// Proves two frames drawn a quarter second apart with a send out show different working
/// marks, and with nothing working the clock keeps its one-second tick.
#[test]
fn tx_07_two_frames_a_quarter_second_apart_show_different_marks() {
    let mut state = base(80, 24, Tab::Chat);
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

    let mut state = base(80, 24, Tab::Activity);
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
    assert!(
        drawn.iter().any(|row| row.contains("1 working")),
        "the count is back: {drawn:#?}"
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
        drawn
            .iter()
            .any(|row| row.contains("\u{2717} digest failed")),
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

    let mut state = base(80, 24, Tab::Activity);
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

    let mut state = base(80, 24, Tab::Activity);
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
    let mark_x = column_of(&drawn_row, "\u{2717}");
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

    let mut state = base(80, 24, Tab::Activity);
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
        .find(|y| row_at(&cells, *y, 80).contains("\u{2717} digest failed +2"))
        .unwrap_or_else(|| {
            let rows: Vec<String> = (0..24).map(|y| row_at(&cells, y, 80)).collect();
            panic!("the failure does not lead the line: {rows:#?}")
        });
    let drawn_row = row_at(&cells, y, 80);
    assert!(!drawn_row.contains("hello done"), "{drawn_row}");
    let mark_x = column_of(&drawn_row, "\u{2717}");
    let look = Look::new(&SHEET, Tier::C16, false, false);
    assert_role(&cells, (mark_x, y), look.role(|roles| roles.mark_failed));
    assert_role(
        &cells,
        (mark_x + 2, y),
        look.role(|roles| roles.status_failed),
    );

    // Two failures in one read: the first failed run read leads, and the second is counted.
    let mut state = base(80, 24, Tab::Activity);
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
            .any(|line| line.contains("\u{2717} digest failed +3")),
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

    let mut state = base(80, 24, Tab::Activity);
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
        .position(|row| row.contains("\u{2717} digest failed +1"))
        .unwrap_or_else(|| panic!("the failure did not hold the line: {rows:#?}"));
    assert!(!rows[y].contains("hello done"), "{}", rows[y]);
    let mark_x = column_of(&rows[y], "\u{2717}");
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
        rows.iter()
            .any(|row| row.contains("\u{2717} weekly failed")),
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
fn themed_state(tab: Tab) -> State {
    let mut state = base(80, 24, tab);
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
    for tab in [Tab::Activity, Tab::Chat] {
        let drawn = colours(&themed_buffer(&themed_state(tab), &options));
        assert!(
            drawn.iter().all(|colour| *colour == Color::Reset),
            "{tab:?} drew a colour under NO_COLOR"
        );
    }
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
        let state = themed_state(Tab::Activity);
        assert!(colours(&themed_buffer(&state, &options))
            .iter()
            .all(|colour| *colour == Color::Reset));
    }
}

/// The dark theme draws its two quiet steps in soft greys: a closed row in the secondary grey and a
/// stopped mark in the fainter one, at 256 colours the table's two grey steps and at 16 the
/// terminal's own foreground and its dark grey, the one quiet word of the sixteen that still reads
/// on a dark page.
#[test]
fn tx_17_dark_draws_its_quiet_inks_in_soft_grey() {
    for (tier, closed, stopped) in [
        (Tier::C16, Color::Reset, Color::DarkGray),
        (Tier::C256, Color::Indexed(145), Color::Indexed(245)),
    ] {
        let options = Options {
            tier,
            theme: ThemeName::Dark,
            ..Options::default()
        };
        let look = bots_tui::style::Theme::new(&options).look();
        assert_eq!(
            look.role(|roles| roles.row_closed).fg,
            Some(closed),
            "{tier:?}"
        );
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
    for tab in [Tab::Activity, Tab::Chat] {
        let state = themed_state(tab);
        assert!(colours(&themed_buffer(&state, &mono))
            .iter()
            .all(|colour| *colour == Color::Reset));
        assert!(colours(&themed_buffer(&state, &rich))
            .iter()
            .any(|colour| *colour != Color::Reset));
    }
}
