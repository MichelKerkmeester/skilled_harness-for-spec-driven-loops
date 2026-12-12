// ───────────────────────────────────────────────────────────────────
// MODULE: Selection Band Tests
// ───────────────────────────────────────────────────────────────────

//! The page bands its picked row in its own soft grey and draws no mark in front of it, and the
//! bold name stays, so the row still reads as chosen where the fill cannot be drawn.

use ratatui::backend::TestBackend;
use ratatui::buffer::Buffer;
use ratatui::layout::Rect;
use ratatui::style::{Color, Modifier};
use ratatui::Terminal;

use super::support::*;
use bots_tui::components::pane_frame::list_rect;
use bots_tui::ids::Tab;
use bots_tui::layout::frame::body_rect;
use bots_tui::layout::overlay::split;
use bots_tui::layout::palette;
use bots_tui::layout::pane::PaneKind;
use bots_tui::state::{ActivityKey, Payload, State};
use bots_tui::style::look::Tier;
use bots_tui::Options;

/// The glyph a selected row and an armed menu entry open with.
const FOCUS: char = '\u{276f}';

/// The two state chips' fills: a needs-you or failed glyph keeps its own one-cell chip wherever it
/// stands, so a cell carrying one is the glyph's and not the surface's.
const CHIPS: [Color; 2] = [Color::Rgb(0xd7, 0x77, 0x57), Color::Rgb(0xff, 0x6b, 0x80)];

// ───────────────────────────────────────────────────────────────────
// 1. THE DRAW
// ───────────────────────────────────────────────────────────────────

/// Draws the whole shell at the state's own size with the given options and returns its cells.
fn shell(state: &State, options: &Options) -> Buffer {
    let (cols, rows) = (state.size.cols, state.size.rows);
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, options))
        .expect("the frame draws");
    terminal.backend().buffer().clone()
}

// ───────────────────────────────────────────────────────────────────
// 2. THE RECTANGLES
// ───────────────────────────────────────────────────────────────────

/// The rows the main pane keeps while a panel is open, read the way the shell reads them.
fn pane_of(state: &State) -> Rect {
    let (kept, _) = split(body_rect(state), state);
    palette::pane(state, kept)
}

// ───────────────────────────────────────────────────────────────────
// 3. THE ASSERTIONS
// ───────────────────────────────────────────────────────────────────

/// One row of a rectangle as its cells read.
fn row_of(cells: &Buffer, rect: Rect, row: u16) -> String {
    (rect.left()..rect.right())
        .map(|x| cells[(x, row)].symbol())
        .collect()
}

/// The cell a mark is drawn in inside a rectangle, absent where the rectangle draws none.
fn mark_cell(cells: &Buffer, rect: Rect, mark: char) -> Option<(u16, u16)> {
    for row in rect.top()..rect.bottom() {
        for x in rect.left()..rect.right() {
            if cells[(x, row)].symbol() == mark.to_string() {
                return Some((x, row));
            }
        }
    }
    None
}

/// Asserts every cell of one row of a rectangle stands on the band and every glyph on it keeps an
/// ink of its own, so no word vanishes into the fill it was lifted onto.
fn assert_banded(size: &str, case: &str, cells: &Buffer, rect: Rect, row: u16, fill: Color) {
    for x in rect.left()..rect.right() {
        let cell = &cells[(x, row)];
        if CHIPS.contains(&cell.bg) {
            continue;
        }
        assert_eq!(
            cell.bg,
            fill,
            "{case} at {size} ({x},{row}) draws {:?} off the band",
            cell.symbol()
        );
        // A cell the row leaves blank carries no ink, so only a drawn glyph is asked for one.
        if cell.symbol() != " " {
            assert_ne!(
                cell.fg,
                Color::Reset,
                "{case} at {size} ({x},{row}) draws {:?} in the page's ink",
                cell.symbol()
            );
        }
    }
}

/// The bot the selected activity row names, so a case reads the name the band weights.
fn selected_bot(state: &State) -> String {
    match state
        .activity_view
        .selected
        .as_ref()
        .expect("the activity list holds a selected row")
    {
        ActivityKey::Run { bot_id, .. } | ActivityKey::Slot { bot_id, .. } => bot_id.clone(),
        ActivityKey::Heading { group } => panic!("the selection stands on the {group} heading"),
    }
}

/// Asserts the selected row's name draws in the band's weight, so the row still reads as chosen
/// where the fill cannot be drawn.
fn assert_name_bold(size: &str, case: &str, cells: &Buffer, rect: Rect, row: u16, bot: &str) {
    let drawn = row_of(cells, rect, row);
    let at = drawn.find(bot).unwrap_or_else(|| {
        panic!("{case} at {size} row {row} draws no {bot:?} on the band: {drawn:?}")
    });
    let x = rect.left()
        + u16::try_from(drawn[..at].chars().count())
            .expect("a frame row holds fewer than 65536 columns");
    assert!(
        cells[(x, row)].modifier.contains(Modifier::BOLD),
        "{case} at {size} ({x},{row}) draws the name {:?} in no weight",
        cells[(x, row)].symbol()
    );
}

// ───────────────────────────────────────────────────────────────────
// 4. THE TEST
// ───────────────────────────────────────────────────────────────────

/// On the ruled dark page the picked activity row stands on the soft band across the list's whole
/// width with its name in bold, no mark opens it, and every other row stands on the page.
#[test]
fn dl_08_the_dark_picked_row_is_banded_with_no_mark() {
    let band = Color::Rgb(0x2a, 0x27, 0x26);
    let mut state = base(120, 40, Tab::Activity);
    land(&mut state, Payload::Activity(activity_fixture()));
    let options = Options {
        tier: Tier::Rgb,
        ..Options::default()
    };
    let cells = shell(&state, &options);
    let list = list_rect(pane_of(&state), PaneKind::Stacked, false);
    assert_eq!(mark_cell(&cells, list, FOCUS), None, "a mark opens the row");
    let banded: Vec<u16> = (list.top()..list.bottom())
        .filter(|row| cells[(list.left(), *row)].bg == band)
        .collect();
    assert!(!banded.is_empty(), "no row stands on the band");
    for row in &banded {
        assert_banded("120x40", "the dark picked row", &cells, list, *row, band);
    }
    let bot = selected_bot(&state);
    assert_name_bold(
        "120x40",
        "the dark picked row",
        &cells,
        list,
        banded[0],
        &bot,
    );
    for row in (list.top()..list.bottom()).filter(|row| !banded.contains(row)) {
        assert_eq!(cells[(list.left(), row)].bg, Color::Reset, "row {row}");
    }
}
