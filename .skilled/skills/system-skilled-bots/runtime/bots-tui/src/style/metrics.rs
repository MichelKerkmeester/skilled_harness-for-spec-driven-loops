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

/// The width from which the frame draws the bots column beside the pane, read by the key logic so a
/// key measures the pane the column leaves rather than the whole terminal.
pub const RULED_SIDEBAR_FROM: u16 = 100;

/// The fewest columns the bots column takes, its rule included.
pub const RULED_SIDEBAR_MIN: u16 = 25;

/// The most columns the bots column takes, its rule included, so a wide terminal
/// gives its columns to the list and its detail rather than to the names.
pub const RULED_SIDEBAR_MAX: u16 = 40;

/// The fewest rows the bots panel keeps above the page under `RULED_SIDEBAR_FROM`, its title row
/// included, so a narrow terminal still shows which bots need the operator.
pub const STACKED_PANEL_MIN: u16 = 8;

/// The fewest rows the page keeps under a stacked panel, its title row and its bottom rule
/// included: the schedule line, five timeline rows and the composer line between them.
pub const STACKED_PAGE_MIN: u16 = 9;

/// The fewest rows a stacked panel shrinks to on a short terminal before the frame drops it and
/// gives the page every row, as a terminal too short for both always did.
pub const STACKED_PANEL_FLOOR: u16 = 3;

/// The rows a stacked panel keeps above its rule while the page is expanded: the shown bot's two
/// lines, so the page takes all but those and the rule under them.
pub const STACKED_PANEL_EXPANDED: u16 = 2;

/// The rows a stacked panel and the page under it share in a body band of `height` rows: every
/// row but, on a titled frame, the rule under the panel, since there the page's first row is its
/// own title row. A shorter frame sets the page's title on that rule, so the page counts it.
pub fn stacked_rows(height: u16, titled: bool) -> u16 {
    height.saturating_sub(u16::from(titled))
}

/// The rows the bots panel takes above the page on a narrow terminal, its title row included and
/// the rule under it left out, for `avail` rows shared by the panel and the page: half of what is
/// left once the page's title row, its bottom rule and one more row are set aside, so an 80x24
/// page keeps its framed composer and five transcript rows, and at least `STACKED_PANEL_MIN`,
/// or the shown bot's two lines while the page is expanded. The
/// page keeps `STACKED_PAGE_MIN` first, so a short terminal shrinks the panel, and below
/// `STACKED_PANEL_FLOOR` rows it draws none. The geometry, the draw and the click all read it here.
pub fn stacked_panel_rows(avail: u16, expanded: bool) -> Option<u16> {
    let want = match expanded {
        true => STACKED_PANEL_EXPANDED,
        false => STACKED_PANEL_MIN.max(avail.saturating_sub(3) / 2),
    };
    let room = avail.saturating_sub(STACKED_PAGE_MIN);
    let floor = want.min(STACKED_PANEL_FLOOR);
    (room >= floor).then(|| want.min(room))
}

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

/// The body rows from which the chat pane folds its bot's open ask above the composer: the page of
/// an 80x24 terminal and up, and not a landscape phone or the page under an 80x24 stacked panel,
/// whose few rows the transcript keeps and whose panel names the question. The key logic reads it
/// through the transcript's rows and the pane through the row it takes.
pub const CHAT_ASK_ROWS: usize = 16;

/// The rows the composer grows to at most, read by the key logic to size the transcript window.
pub const COMPOSER_MAX_ROWS: usize = 6;

/// The columns one help label holds, read by the key logic to fit the labels into a row.
pub const HELP_CELL: usize = 24;

/// The fewest columns a key's description keeps beside its cell, below which it moves under the
/// key instead.
pub const HELP_DESCRIPTION_MIN: usize = 16;
