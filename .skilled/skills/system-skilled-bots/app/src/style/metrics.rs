// ───────────────────────────────────────────────────────────────────
// MODULE: Frame Metrics
// ───────────────────────────────────────────────────────────────────

//! The sizes a frame is drawn at, held once so the frame and the key logic cannot drift apart.

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The narrowest frame the shell draws, read by the key logic so no key acts on the resize line.
pub const MIN_COLS: u16 = 24;

/// The shortest frame the shell draws, read beside `MIN_COLS` by the frame and the key logic.
pub const MIN_ROWS: u16 = 8;

/// The rows the two bands around the body take, the header line and the status bar, read by the key
/// logic to work out the body rows.
pub const CHROME_ROWS: u16 = 2;

/// The frame rows from which the frame gives each pane a title row under the rule beneath the
/// header line, rather than setting the title on that rule. Read by the frame and by the key logic,
/// so both count the row it takes.
pub const TITLE_ROW_FROM_ROWS: u16 = 24;

/// The page columns at each side of the body, so a pane's rule never sits on the terminal's own
/// first or last cell, read by the frame and by the key logic that measures the main region.
pub const BODY_MARGIN: u16 = 1;

/// The width below which the screen draws its narrow forms, read by the frame and the key logic so
/// both measure the same step. Below it the header line drops the words a wide row holds, the page
/// keeps the speaker's column and the schedule line for a wide window only, a health sheet stacks
/// a value under its label, and the live view shortens its words and drops the clock column.
pub const NARROW_BELOW: u16 = 60;

/// The width from which the live view draws the header line and its rules above its steps, read by
/// the frame and the key logic. A narrower terminal draws no header line, and the steps start at
/// the top of the screen.
pub const LIVE_PANEL_FROM: u16 = 100;

/// The width below which an open question takes the whole page and hides the list, because a card
/// beside or under the list leaves its words too few cells there. Read by the frame and by the key
/// logic, so both measure the same question.
pub const QUESTION_PAGE_BELOW: u16 = 80;

/// Whether a frame of `rows` rows gives each pane a title row of its own, under a rule of the
/// frame's own beneath the header line. A shorter frame keeps the title on that rule, so a short
/// terminal loses no row of its list.
pub fn titles_rows(rows: u16) -> bool {
    rows >= TITLE_ROW_FROM_ROWS
}

/// A panel's widest width, read by the key logic to measure the help panel's inner width.
pub const PANEL_MAX_COLS: u16 = 100;

/// The columns a panel gives up to the body, read by the key logic for that same inner width.
pub const PANEL_MARGIN: u16 = 2;

/// The columns of padding inside a panel border, read by the key logic to fit each help label.
pub const PANEL_PADDING: u16 = 1;

/// The text rows from which the composer draws its rules, read by the key logic to size the view.
///
/// A landscape phone's pane holds eight text rows, and the three a framed composer takes would cut
/// a two-turn conversation, so the rules start one row higher.
pub const COMPOSER_FRAMED_ROWS: usize = 9;

/// The rows the input grows to at most on a terminal of `rows` rows: 30 percent of them, at
/// least five, so twelve at 40 rows and seven at 24. Read by the layout that sizes the
/// transcript window beside the input, so a long draft never pushes the conversation off.
pub fn composer_max_rows(rows: u16) -> usize {
    (usize::from(rows) * 3 / 10).max(5)
}

/// The columns one help label holds, read by the key logic to fit the labels into a row.
pub const HELP_CELL: usize = 24;

/// The fewest columns a key's description keeps beside its cell, below which it moves under the
/// key instead.
pub const HELP_DESCRIPTION_MIN: usize = 16;
