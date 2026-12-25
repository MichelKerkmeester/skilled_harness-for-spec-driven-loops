// ───────────────────────────────────────────────────────────────────
// MODULE: Wide Layout Tests
// ───────────────────────────────────────────────────────────────────

//! No width draws a column of bots beside the page: the bots list opens as a layer over the whole
//! terminal at every width, and its rows carry each bot's mark, group word and age. The phone
//! frames draw every screen without cutting a word.

use ratatui::backend::TestBackend;
use ratatui::Terminal;

use super::support::*;
use bots_tui::ids::BotId;
use bots_tui::keys::Key;
use bots_tui::model::{
    ActivityGroup, ActivityRow, RunState, StatusLastRun, StatusPayload, StatusRow,
};
use bots_tui::screens;
use bots_tui::state::{Group, Payload, State};
use bots_tui::style::metrics::NARROW_BELOW;
use bots_tui::Options;

/// The first text row of a 40-row frame, under the strip, the frame's rule and the panes' titles.
const FIRST: usize = 3;

/// The last body row of a 40-row frame.
const LAST_WIDE: usize = 36;

/// The divider a column of bots would close on.
const BAR: char = '\u{2502}';

/// The drawn body rows up to the last one, each with the frame row it draws on.
fn body_rows<'a>(drawn: &'a [String], last: usize) -> impl Iterator<Item = (usize, &'a str)> + 'a {
    drawn
        .iter()
        .enumerate()
        .take(last.saturating_add(1))
        .skip(FIRST)
        .map(|(y, row)| (y, row.as_str()))
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Bots List Layer
// ───────────────────────────────────────────────────────────────────

// The list layer over the whole terminal: no column at any width, and the rows a bot's standing
// draws in.

/// The bot every case below lists, and the only bot its status read names.
const BOT: &str = "hello";

/// The glyph of a bot at work, which no read too old to describe the screen may draw.
const WORKING: char = '\u{25d0}';

/// The glyph of a run that failed on the dark page.
const FAILED: char = '\u{d7}';

/// A last run dispatched seven days before the fixture instant, with the exit a case names.
fn run(class: Option<&str>, reason: Option<&str>) -> StatusLastRun {
    StatusLastRun {
        dispatched_at: Some("2026-11-18T21:14:04.000Z".to_string()),
        exit_reason: reason.map(str::to_string),
        exit_class: class.map(str::to_string),
        ..StatusLastRun::default()
    }
}

/// A state at 140x40 on one tab whose status read names one bot in the `ok` state, carrying the
/// last run a case gives it, with no Inbox item and no Activity read to outrank that run.
fn one_bot(last_run: Option<StatusLastRun>) -> State {
    let mut state = base(140, 40);
    land(
        &mut state,
        Payload::Status(StatusPayload {
            rows: vec![StatusRow {
                kind: "bot".to_string(),
                bot_id: BOT.to_string(),
                state: "ok".to_string(),
                last_run,
                ..StatusRow::default()
            }],
            ..StatusPayload::default()
        }),
    );
    // The quiet groups fold until the operator opens them, so every case opens them to read the
    // bot's row whichever group holds it.
    state.panel_open = vec![Group::Scheduled, Group::Done, Group::Idle];
    state
}

/// Lands an Activity read that arrived this long ago and names the bot at work, so a case holds a
/// working row beside a read that may or may not still describe the screen.
fn land_working(state: &mut State, age_ms: i64) {
    let now = state.now;
    state.now = now - age_ms;
    land(
        state,
        Payload::Activity(vec![ActivityGroup {
            id: "working".to_string(),
            title: "Working".to_string(),
            rows: vec![ActivityRow {
                bot_id: BOT.to_string(),
                state: RunState::Working,
                ..ActivityRow::default()
            }],
        }]),
    );
    state.now = now;
}

/// The frame with the bots list open over the page, opened by its own key.
fn list_at(state: &State, cols: u16, rows: u16) -> Vec<String> {
    let mut state = state.clone();
    press(&mut state, Key::Alt('s'));
    draw_frame(&state, cols, rows, Options::default())
}

/// The one row of the layer that names the bot.
fn bot_row<'a>(drawn: &'a [String], bot: &str) -> &'a str {
    drawn
        .iter()
        .find(|row| row.contains(&format!(" {bot}")))
        .map(String::as_str)
        .unwrap_or_else(|| panic!("the layer lists no {bot}: {drawn:#?}"))
}

/// No width draws a column of bots beside the page: the page draws whole at every width, and the
/// bots are one key away in a layer over the whole terminal. A status read that names no bot
/// draws no count anywhere.
#[test]
fn no_width_draws_a_bots_column_beside_the_page() {
    let bots = status_fixture()
        .rows
        .iter()
        .filter(|row| row.kind == "bot")
        .count();
    assert_eq!(bots, 4, "the status fixture lists four bots");

    for cols in [NARROW_BELOW - 1, NARROW_BELOW, 140] {
        let state = frame_state("Page, every read landed", cols, 40);
        let drawn = draw_frame(&state, cols, 40, boxed());
        assert!(
            !drawn
                .iter()
                .any(|row| row.contains("Bots \u{b7}") || row.contains("BOTS  ")),
            "{cols} columns draws a list title on the page: {drawn:#?}"
        );
        for (y, row) in body_rows(&drawn, LAST_WIDE) {
            assert!(
                !row.contains(BAR),
                "row {y} at {cols} columns holds a divider: {row:?}"
            );
        }
        // The bots are one key away: the list opens as a layer over the whole area.
        let drawn = list_at(&state, cols, 40);
        assert!(
            drawn[0].contains("Bots \u{b7} 4"),
            "{cols} columns: the layer's title: {:?}",
            drawn[0]
        );
        assert!(
            drawn.iter().any(|row| row.contains("Needs you  2")),
            "{cols} columns: {drawn:#?}"
        );
    }

    // A status read that names no bot draws no count, so the page stays whole at any width.
    let mut bare = base(140, 40);
    land(
        &mut bare,
        Payload::Status(StatusPayload {
            rows: vec![StatusRow {
                kind: "needs-you".to_string(),
                ..StatusRow::default()
            }],
            ..StatusPayload::default()
        }),
    );
    let drawn = draw_frame(&bare, 140, 40, boxed());
    // No count of bots anywhere: neither the layer's title nor the old column's. The welcome
    // page's help legend names the list in words; it is not a count.
    assert!(
        !drawn
            .iter()
            .any(|row| row.contains("Bots \u{b7}") || row.contains("BOTS  ")),
        "a status read with no bot draws a count: {drawn:#?}"
    );
    for (y, row) in body_rows(&drawn, LAST_WIDE) {
        assert!(
            !row.contains(BAR),
            "row {y} holds a divider with no bot in the status read: {row:?}"
        );
    }
}

/// A bot's row in the layer names its group by a glyph and a word, so a failed run, a parked
/// run, an ended run and a bot that never ran each read as their own words, and an exit that
/// failed is never dressed as an ending.
#[test]
fn vr_14_list_line_follows_the_first_rule_that_applies() {
    // Every exit that fails says so in the glyph and the word of the Failed group.
    for (class, reason) in [
        (Some("author"), Some("denied")),
        (Some("environment"), Some("error")),
        (Some("hub"), None),
        (Some("budget"), None),
        (Some("budget"), Some("timeout")),
        (Some("operator"), Some("crashed")),
    ] {
        let state = one_bot(Some(run(class, reason)));
        let drawn = list_at(&state, 140, 40);
        let row = bot_row(&drawn, BOT);
        assert!(
            row.contains(&format!("{FAILED} {BOT}")) && row.contains("Run failed"),
            "the row for the exit {class:?} and {reason:?}: {row:?}"
        );
    }

    // The reason an exit names reads on the health page, which lists every failed bot with when
    // and why its last run ended.
    for (class, reason, words) in [
        (Some("author"), Some("denied"), "denied"),
        (Some("environment"), Some("error"), "error"),
        (Some("budget"), Some("timeout"), "ran out of time"),
        (Some("operator"), Some("crashed"), "crashed"),
    ] {
        let mut state = one_bot(Some(run(class, reason)));
        press(&mut state, Key::Alt('e'));
        let drawn = draw_frame(&state, 140, 40, Options::default());
        assert!(
            drawn
                .iter()
                .any(|row| row.contains("Failed 7d ago") && row.contains(words)),
            "the health page names no reason for the exit {class:?} and {reason:?}: {drawn:#?}"
        );
    }

    // A run the payload gives no class has not failed, so it ended. A parked run with no question
    // left to answer and a switched off bot are idle.
    for (glyph, class, reason, words) in [
        (
            '\u{25cb}',
            Some("operator"),
            Some("awaiting-decision"),
            "Idle",
        ),
        ('\u{25cb}', None, Some("disabled"), "Idle"),
        ('\u{2713}', None, None, "Done"),
    ] {
        let state = one_bot(Some(run(class, reason)));
        let drawn = list_at(&state, 140, 40);
        let row = bot_row(&drawn, BOT);
        assert!(
            row.contains(&format!("{glyph} {BOT}")) && row.contains(words),
            "the row for the exit {class:?} and {reason:?}: {row:?}"
        );
    }

    // A bot that has recorded no run says so, rather than leaving the row blank.
    let state = one_bot(None);
    let drawn = list_at(&state, 140, 40);
    let row = bot_row(&drawn, BOT);
    assert!(
        row.contains("No run yet"),
        "the row of a bot with no run: {row:?}"
    );
}

/// The layer says a bot works only from an Activity read fresh enough to describe the screen, so
/// a read past that window and a screen that never read leave the bot's last run in the past.
#[test]
fn vr_14_list_never_claims_work_from_an_old_read() {
    for (age, read) in [(Some(31_000i64), "31s old"), (None, "missing")] {
        let mut state = one_bot(Some(run(None, None)));
        if let Some(age) = age {
            land_working(&mut state, age);
        }
        let drawn = list_at(&state, 140, 40);
        let row = bot_row(&drawn, BOT);
        assert!(
            !row.contains(WORKING) && !row.contains("Working"),
            "the {read} Activity read claims work: {row:?}"
        );
        assert!(
            row.contains("Done") || row.contains("7d"),
            "the {read} Activity read loses the last run: {row:?}"
        );
    }

    // A read inside the window is the one the layer trusts, so the bot draws at work.
    let mut fresh = one_bot(Some(run(None, None)));
    land_working(&mut fresh, 29_000);
    let drawn = list_at(&fresh, 140, 40);
    let row = bot_row(&drawn, BOT);
    assert!(
        row.contains(&format!("{WORKING} {BOT}")) && row.contains("Working"),
        "a fresh Activity read marks no work: {row:?}"
    );
}

// ───────────────────────────────────────────────────────────────────
// MODULE: Phone Grids
// ───────────────────────────────────────────────────────────────────

// The portrait and landscape phone frames: the screens a short frame must draw without cutting a
// word, and the frame a redraw leaves behind after the terminal changes size.

/// The columns of the portrait phone frame.
const PORTRAIT_COLS: u16 = 46;

/// The rows of the portrait phone frame.
const PORTRAIT_ROWS: u16 = 36;

/// The columns of the landscape phone frame.
const LANDSCAPE_COLS: u16 = 92;

/// The rows of the landscape phone frame, which is too short to spare the rows a dock takes.
const LANDSCAPE_ROWS: u16 = 12;

/// The glyph of the rule the stacked detail stands under.
const DOCK_RULE: char = '\u{2500}';

/// The glyph a line cut at its width ends on.
const ELLIPSIS: char = '\u{2026}';

/// The foot of a conversation draws whole: no line ends on an ellipsis, so a phone reader never
/// loses a word to a line that was cut to fit.
fn assert_whole_foot(drawn: &[String], rows: u16) {
    for row in &drawn[usize::from(rows).saturating_sub(5)..] {
        assert!(!row.contains(ELLIPSIS), "the foot cuts a word: {row:?}");
    }
}

/// At 92x12 every screen draws without cutting a word: no list tab docks its detail, the
/// conversation's foot keeps its rule, its input row and its two quiet lines whole, and the
/// approval keeps its question and its first reply.
#[test]
fn vr_15_landscape_draws_every_screen_without_a_cut_key() {
    let opts = Options::default();
    let (cols, rows) = (LANDSCAPE_COLS, LANDSCAPE_ROWS);

    // A body too short to spare the rows a dock takes draws no dock rule and no docked line.
    let heading = "Page, every read landed";
    let state = frame_state(heading, cols, rows);
    let drawn = draw_frame(&state, cols, rows, opts);
    for (y, row) in drawn.iter().enumerate().take(rows as usize - 2).skip(2) {
        assert!(
            !row.contains(DOCK_RULE) || row.trim() == "\u{2500}".repeat(cols as usize),
            "{heading} draws a dock rule on body row {y}: {row:?}"
        );
    }
    assert_whole_foot(&drawn, rows);

    // The conversation's foot keeps its shape at this height: a rule, the input row opening on
    // its mark, a rule, then two quiet lines, none of them cut.
    let mut chat = base(cols, rows);
    chat.chat_view.bot = Some(BotId("hello".to_string()));
    land(&mut chat, Payload::Inbox(inbox_fixture()));
    land(&mut chat, Payload::Chat(chat_fixture()));
    let drawn = draw_frame(&chat, cols, rows, opts);
    let input = drawn
        .iter()
        .position(|row| row.contains("\u{276f} Answer hello"))
        .expect("the chat draws no input row");
    assert!(
        drawn[input - 1].trim() == "\u{2500}".repeat(cols as usize)
            && drawn[input + 1].trim() == "\u{2500}".repeat(cols as usize),
        "the input row stands between two rules: {drawn:#?}"
    );
    assert!(
        input + 3 < rows as usize,
        "the foot leaves no room for its two quiet lines: {drawn:#?}"
    );
    assert_whole_foot(&drawn, rows);

    // A card this short still reaches the reader with its question and its first reply.
    let mut approval = base(cols, rows);
    land(&mut approval, Payload::Inbox(inbox_fixture()));
    // The walk goes longest-waiting first, so the key reaches hello's card on the second press.
    press(&mut approval, Key::Alt('n'));
    press(&mut approval, Key::Alt('n'));
    assert!(
        approval.overlay.is_some() && approval.overlay_view.on_card,
        "the next-waiting key puts no card in front of the reader"
    );
    let drawn = draw_frame(&approval, cols, rows, opts);
    assert!(
        drawn.iter().any(|row| row.contains("Ship the release?")),
        "the card draws no question: {drawn:?}"
    );
    assert!(
        drawn.iter().any(|row| row.contains("3  No")),
        "the card draws no reply: {drawn:?}"
    );
    assert_whole_foot(&drawn, rows);
}

/// Draws one state into a terminal the case owns and returns every row's cells, so a case can
/// redraw the same backend at another size.
fn draw_into(terminal: &mut Terminal<TestBackend>, state: &State, opts: &Options) -> Vec<String> {
    terminal
        .backend_mut()
        .resize(state.size.cols, state.size.rows);
    terminal
        .draw(|frame| screens::draw(frame, state, opts))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer();
    let area = buffer.area;
    (area.y..area.bottom())
        .map(|y| {
            (area.x..area.right())
                .map(|x| buffer[(x, y)].symbol())
                .collect()
        })
        .collect()
}

/// A redraw after the frame changes size paints every cell again, so the screen that returns to
/// the portrait size draws exactly what a fresh draw of that size draws and no cell of the wider
/// frame survives the turn.
#[test]
fn vr_15_a_turn_redraws_the_whole_frame() {
    let opts = Options::default();
    let at = |cols: u16, rows: u16| {
        let mut state = base(cols, rows);
        land(&mut state, Payload::Inbox(inbox_fixture()));
        land(&mut state, Payload::Activity(activity_fixture()));
        state
    };
    let mut turn = Terminal::new(TestBackend::new(PORTRAIT_COLS, PORTRAIT_ROWS))
        .expect("the test terminal opens");
    let first = draw_into(&mut turn, &at(PORTRAIT_COLS, PORTRAIT_ROWS), &opts);
    let landscape = draw_into(&mut turn, &at(LANDSCAPE_COLS, LANDSCAPE_ROWS), &opts);
    assert_ne!(
        first, landscape,
        "the landscape frame draws the portrait frame"
    );
    let again = draw_into(&mut turn, &at(PORTRAIT_COLS, PORTRAIT_ROWS), &opts);
    let fresh = draw_frame(
        &at(PORTRAIT_COLS, PORTRAIT_ROWS),
        PORTRAIT_COLS,
        PORTRAIT_ROWS,
        opts,
    );
    assert_eq!(
        again, fresh,
        "the frame a turn redraws differs from a fresh one"
    );
}
