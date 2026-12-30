// ───────────────────────────────────────────────────────────────────
// MODULE: Raised Welcome Tests
// ───────────────────────────────────────────────────────────────────

//! The welcome block the chat pane draws while the chosen bot's conversation holds no turn keeps
//! the page inside the pane's rule, as the transcript it waits for does, every row it draws
//! included. A mono screen keeps no fill, so the words alone carry the block.

use ratatui::backend::TestBackend;
use ratatui::buffer::Buffer;
use ratatui::layout::Rect;
use ratatui::style::Color;
use ratatui::Terminal;

use super::support::*;
use bots_tui::components::pane_frame::{body_lines_rect, composer_window};
use bots_tui::ids::BotId;
use bots_tui::layout::frame::{bands, body_rect};
use bots_tui::screens::bot_page::chat_pane;
use bots_tui::state::{Payload, State};
use bots_tui::style::look::Tier;
use bots_tui::style::Theme;
use bots_tui::Options;

/// The fill the raised sheet draws at the truecolor tier on the fixed dark pairs.
const RAISED: Color = Color::Rgb(0x26, 0x26, 0x26);

/// The two frames the block is read at: the tall body that captions the pane and the short one
/// that gives the block a bare composer row under it.
const SIZES: [(u16, u16); 2] = [(80, 24), (92, 12)];

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/// The composer's rows as far as a case reads them: its input and the rule that closes the block
/// above it.
#[derive(Clone, Copy)]
struct Rows {
    /// The first row the composer's input draws on.
    first: u16,
    /// The rule above the input, absent where the body draws none.
    top: Option<u16>,
}

impl Rows {
    /// The first row the composer draws on, which is its rule where the body frames it.
    fn start(self) -> u16 {
        self.top.unwrap_or(self.first)
    }

    /// The row above the composer, which is the input's own row where the body draws no rule.
    fn above(self) -> u16 {
        self.start().saturating_sub(1)
    }
}

// ───────────────────────────────────────────────────────────────────
// 2. THE DRAW
// ───────────────────────────────────────────────────────────────────

/// The options a fill is read at: the richest tier, where every surface draws its fill.
fn colour() -> Options {
    Options {
        tier: Tier::Rgb,
        ..Options::default()
    }
}

/// The same frame drawn with no colour at all, where no surface draws a fill.
fn mono() -> Options {
    Options {
        mono: true,
        tier: Tier::Rgb,
        ..Options::default()
    }
}

/// Draws the whole shell at the state's own size with the given options and returns every cell it
/// painted, so a case reads the glyphs and the styles of one frame.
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
// 3. THE STATE
// ───────────────────────────────────────────────────────────────────

/// The chat tab at one size with the fixture's bot chosen and its conversation emptied before it
/// lands, so the pane draws the ready welcome block in place of the transcript.
fn welcome_state(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows);
    let mut transcript = chat_fixture();
    // The block stands only while the chosen bot's conversation holds no turn, so the fixture's
    // turns are cleared before the read lands rather than after it draws.
    transcript.messages.clear();
    state.chat_view.bot = Some(BotId(transcript.conversation_id.clone()));
    land(&mut state, Payload::Chat(transcript));
    state
}

// ───────────────────────────────────────────────────────────────────
// 4. THE ROWS AND THE FILLS
// ───────────────────────────────────────────────────────────────────

/// The rows the composer takes in one frame, read off the block the pane hands the frame and the
/// window the draw gives it, so a case reads the rows the paint fills.
fn composer_rows(size: &str, state: &State, body: Rect) -> Rows {
    let look = Theme::new(&colour()).look();
    let (_, block) = chat_pane(state, &look, body);
    let block = block.unwrap_or_else(|| panic!("{size} keeps no composer to read"));
    // A conversation draws the composer's own lines at the foot of the area, windowed per
    // `composer_window`: the rule above the input, the draft rows, the rule under them and the
    // page's two footer lines.
    let (first, kept) =
        composer_window(block.lines.len(), block.caret_row, usize::from(body.height));
    let foot = body
        .bottom()
        .saturating_sub(u16::try_from(kept).unwrap_or(u16::MAX));
    let row_of = |line: usize| {
        foot.saturating_add(u16::try_from(line.saturating_sub(first)).unwrap_or(u16::MAX))
    };
    // The input opens on the composer's second line, under the rule above it.
    Rows {
        first: row_of(1),
        top: (first == 0).then(|| row_of(0)),
    }
}

/// The words one frame row draws, read from the body's first column to its last.
fn row_text(cells: &Buffer, y: u16, body: Rect) -> String {
    (body.left()..body.right())
        .map(|x| cells[(x, y)].symbol())
        .collect()
}

/// The first and the last row the welcome block draws on, read from the text of a frame that keeps
/// no fill, so a case reads the rows the block fills rather than the rows a paint claims.
fn block_rows(size: &str, body: Rect, taken: Rows, cells: &Buffer) -> (u16, u16) {
    // The pane's top rule carries the title, so the block's rows start under it.
    let first = body.top().saturating_add(1);
    let last = taken.above();
    assert!(
        first <= last,
        "{size} row {first} leaves no row above the composer at row {last}"
    );
    let drawn = |y: u16| {
        !row_text(cells, y, body)
            .trim()
            .trim_matches('\u{2502}')
            .trim()
            .is_empty()
    };
    let top = (first..=last).find(|y| drawn(*y)).unwrap_or_else(|| {
        panic!("{size} draws no welcome row between row {first} and row {last}")
    });
    let bottom = (top..=last).rev().find(|y| drawn(*y)).unwrap_or(top);
    (top, bottom)
}

/// Asserts one block row keeps the page across the body's width, as the transcript it waits for
/// does, so the block reads by its words alone.
fn assert_raised(size: &str, body: Rect, cells: &Buffer, y: u16) {
    for x in body.left()..body.right() {
        let cell = &cells[(x, y)];
        assert_ne!(
            cell.bg,
            RAISED,
            "{size} row {y} cell ({x},{y}) draws {:?} on the raised fill",
            cell.symbol()
        );
    }
}

/// Asserts one page row keeps the page, so the fill never reaches the caption, the rows that
/// centre the block or the rows between the block and the composer.
fn assert_page(size: &str, body: Rect, cells: &Buffer, y: u16) {
    for x in body.left()..body.right() {
        assert_ne!(
            cells[(x, y)].bg,
            RAISED,
            "{size} row {y} cell ({x},{y}) raises {:?} on a page row",
            cells[(x, y)].symbol()
        );
    }
}

/// Asserts the status row under the body keeps the page, so the fill never reaches a row the pane
/// does not own.
fn assert_status(size: &str, status: Rect, cells: &Buffer) {
    for y in status.top()..status.bottom() {
        for x in status.left()..status.right() {
            assert_ne!(
                cells[(x, y)].bg,
                RAISED,
                "{size} row {y} cell ({x},{y}) raises the status row: {:?}",
                cells[(x, y)].symbol()
            );
        }
    }
}

/// Asserts a mono screen keeps no fill over the whole frame, draws the symbols the colour frame
/// draws and keeps its size, so the fill alone carries the block.
fn assert_mono(size: &str, state: &State, colour: &Buffer) {
    let plain = shell(state, &mono());
    assert_eq!(
        plain.area, colour.area,
        "{size} draws a frame of another size under mono"
    );
    for y in 0..state.size.rows {
        for x in 0..state.size.cols {
            assert_eq!(
                plain[(x, y)].bg,
                Color::Reset,
                "{size} row {y} cell ({x},{y}) keeps a fill under mono"
            );
            assert_eq!(
                plain[(x, y)].symbol(),
                colour[(x, y)].symbol(),
                "{size} row {y} cell ({x},{y}) draws {:?} under mono where the colour frame draws {:?}",
                plain[(x, y)].symbol(),
                colour[(x, y)].symbol()
            );
        }
    }
}

// ───────────────────────────────────────────────────────────────────
// 5. THE TEST
// ───────────────────────────────────────────────────────────────────

/// The welcome block keeps the page inside the pane's rule from its first word to its last, as
/// the rows that centre it, the rows under it and the status bar do. A mono screen keeps no fill
/// and adds no row, so the block alone carries its words.
#[test]
fn dl_17_welcome_block_stands_on_the_raised_pair() {
    for (cols, rows) in SIZES {
        let size = format!("{cols}x{rows}");
        let state = welcome_state(cols, rows);
        let body = body_rect(&state);
        let status = bands(Rect::new(0, 0, cols, rows)).footer;
        let drawn = shell(&state, &colour());
        let plain = shell(&state, &mono());
        let taken = composer_rows(&size, &state, body);
        // The rows are read from a frame that keeps no fill, so the glyphs alone say which rows the
        // block draws on and a blank row inside it is still one of them.
        let (first, last) = block_rows(&size, body, taken, &plain);
        for y in first..=last {
            assert_raised(&size, body, &drawn, y);
        }
        for y in body.top()..taken.start() {
            if (first..=last).contains(&y) {
                continue;
            }
            assert_page(&size, body, &drawn, y);
        }
        assert_status(&size, status, &drawn);
        assert_mono(&size, &state, &drawn);
    }
}

/// The rows of the start header of a conversation of `hello` with none yet, for a fleet of four.
const START: [&str; 9] = [
    " bots",
    "",
    " /           for commands",
    " /bots       to see all 4 bots",
    " Ctrl+N      to open the next bot that needs you",
    " Ctrl+T      to read each step",
    " Ctrl+D      twice to leave",
    "",
    " hello has no conversation yet. Write a message to start one.",
];

/// A chosen bot with no conversation draws the start header: the keys that lead everywhere and the
/// notice that says it has no conversation yet. No line about its last run stands there.
#[test]
fn dl_17_ready_welcome_draws_the_start_header() {
    let state = welcome_state(120, 40);
    let drawn = draw_frame(&state, 120, 40, boxed());
    let text = drawn.join("\n");
    let rows: Vec<&str> = drawn.iter().map(|row| row.trim_end()).collect();
    assert!(rows.windows(START.len()).any(|at| at == START), "{text}");
    assert!(!text.contains("Last run"), "{text}");
    assert!(!text.contains("type + Enter"), "{text}");
}

/// A chosen bot with no conversation and no run opens the page on the start header instead of
/// leaving lines halfway down an empty page.
#[test]
fn dl_17_a_bot_with_no_run_opens_the_page() {
    for (cols, rows) in SIZES {
        let size = format!("{cols}x{rows}");
        let mut state = welcome_state(cols, rows);
        let bot = state.chat_view.bot.clone().expect("the case chose a bot").0;
        state
            .status
            .rows
            .rows
            .iter_mut()
            .find(|row| row.kind == "bot" && row.bot_id == bot)
            .expect("the status read names the chosen bot")
            .last_run = None;
        let body = body_rect(&state);
        let plain = shell(&state, &mono());
        // A conversation draws its page from the body's first row, with no title row or rule above
        // it; any other screen keeps the pane's inset.
        let page = body_lines_rect(body, state.title_row(), state.conversation(), 0);
        // One blank row, then the header from the top of the page.
        let top = page.y + 1;
        // A short page gives up key rows from the bottom and keeps the notice.
        let header: Vec<&str> = match rows {
            24 => START.to_vec(),
            _ => [&START[..4], &START[7..]].concat(),
        };
        for (at, row) in (0u16..).zip(header.iter().copied()) {
            assert_eq!(
                row_text(&plain, top + at, page).trim_end(),
                row,
                "{size} row {at} of the header"
            );
        }
        assert_eq!(row_text(&plain, page.y, body).trim(), "", "{size}");
        let below = top + header.len() as u16..composer_rows(&size, &state, body).start();
        for y in below {
            assert_eq!(
                row_text(&plain, y, page).trim(),
                "",
                "{size} row {y} draws under the block"
            );
        }
    }
}
