// ───────────────────────────────────────────────────────────────────
// MODULE: Frame Bands
// ───────────────────────────────────────────────────────────────────

//! The three bands the frame splits into, and the body they leave.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;

use crate::state::State;
pub use crate::style::metrics::titles_rows;
use crate::style::metrics::{BODY_MARGIN as MARGIN, CHROME_ROWS};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The page columns between two panes, so two rules never touch.
pub const PANE_GAP: u16 = 1;

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// The three bands the shell splits the frame into.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Bands {
    /// The header line: the brand, the counts and the warning or the read age at its right edge.
    pub top: Rect,
    /// The rows the panes draw into.
    pub body: Rect,
    /// The status bar: the keys at its left and the status line at its right.
    pub footer: Rect,
}

/// The body split by the bots panel: the panel's pane and the region the main panes take.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct BodySplit {
    /// The bots panel's pane, rule included, present while the panel is drawn: a column beside
    /// the main region, or a band across the top of it on a narrow terminal.
    pub sidebar: Option<Rect>,
    /// The region the main panes and every panel draw into, rules included, which is the body
    /// less its margins and, beside the column, less the column and the gap after it, or under
    /// a stacked panel, less the panel.
    pub main: Rect,
    /// Whether the panel stands above the main region rather than beside it, so its rule runs
    /// across its last row rather than down its right edge.
    pub stacked: bool,
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Splits the frame into the three bands, with the body taking the rows the other two leave.
pub fn bands(area: Rect) -> Bands {
    bands_titled(area, false)
}

/// The three bands of a frame, with one more chrome row under the header line when `titled`: the
/// rule the panes' titles then stand under rather than on.
pub fn bands_titled(area: Rect, titled: bool) -> Bands {
    let h = area.height;
    let lead = 1 + u16::from(titled);
    Bands {
        top: Rect::new(area.x, area.y, area.width, h.min(1)),
        body: Rect::new(
            area.x,
            area.y.saturating_add(lead),
            area.width,
            h.saturating_sub(CHROME_ROWS + u16::from(titled)),
        ),
        footer: Rect::new(
            area.x,
            area.y.saturating_add(h.saturating_sub(1)),
            area.width,
            h.min(1),
        ),
    }
}

/// The body split into the bots column's pane, `column` columns wide with its rule, and the region
/// the main panes take. A `column` of 0 draws no column.
///
/// The body keeps one page column at each side, and beside the column one more between the two
/// panes, so the rules stand apart as separate panes on the page.
pub fn split_body(body: Rect, column: u16) -> BodySplit {
    let inner = Rect::new(
        body.x.saturating_add(MARGIN),
        body.y,
        body.width.saturating_sub(MARGIN * 2),
        body.height,
    );
    if column == 0 {
        return BodySplit {
            sidebar: None,
            main: inner,
            stacked: false,
        };
    }
    let taken = column.saturating_add(PANE_GAP);
    BodySplit {
        sidebar: Some(Rect::new(inner.x, inner.y, column, inner.height)),
        main: Rect::new(
            inner.x.saturating_add(taken),
            inner.y,
            inner.width.saturating_sub(taken),
            inner.height,
        ),
        stacked: false,
    }
}

/// The body split into the bots panel across its top, `panel` rows tall above the rule under it,
/// and the main region under that rule, both the body's width less its margins. A `panel` of 0
/// draws no panel.
///
/// On a titled frame the page's first row is its own title row, so it starts under the panel's
/// rule. A frame too short for title rows sets the page's title on its top rule, so the page
/// starts on the panel's rule and the two share it.
pub fn stack_body(body: Rect, panel: u16, titled: bool) -> BodySplit {
    let inner = split_body(body, 0).main;
    if panel == 0 {
        return BodySplit {
            sidebar: None,
            main: inner,
            stacked: false,
        };
    }
    let pane = Rect::new(
        inner.x,
        inner.y,
        inner.width,
        panel.saturating_add(1).min(inner.height),
    );
    let taken = panel.saturating_add(u16::from(titled)).min(inner.height);
    BodySplit {
        sidebar: Some(pane),
        main: Rect::new(
            inner.x,
            inner.y.saturating_add(taken),
            inner.width,
            inner.height.saturating_sub(taken),
        ),
        stacked: true,
    }
}

/// The split of a body band, `titled` when the frame gives each pane a title row: the column
/// beside the main region from `RULED_SIDEBAR_FROM`, the panel stacked above it under that, or
/// neither. The draw, the click and the key logic all read this one split, so a click lands on
/// the row the eye sees.
pub fn split_in(body: Rect, state: &State, titled: bool) -> BodySplit {
    match state.stacked_panel_rows() {
        Some(panel) => stack_body(body, panel, titled),
        None => split_body(body, state.column_width()),
    }
}

/// The split a frame of the state's size draws, through `split_in`.
pub fn state_split(state: &State) -> BodySplit {
    split_in(state_bands(state).body, state, state.title_row())
}

/// The bands a frame of the state's size draws, titled as the state's look titles them.
pub fn state_bands(state: &State) -> Bands {
    bands_titled(
        Rect::new(0, 0, state.size.cols, state.size.rows),
        state.title_row(),
    )
}

/// The main region a docked panel lays out in: the body less its margins and, beside it, the
/// column of bots, with no panel stacked above it, since a docked panel takes the whole body while
/// it is open. The prompt's layout reads it here rather than through `state_split`, because the
/// reducer holds the prompt out of the state while it applies a key, and the split must not change
/// under it.
pub fn docked_rect(state: &State) -> Rect {
    split_body(state_bands(state).body, state.column_width()).main
}

/// The region a frame of the state's size draws its main panes into, rules included.
///
/// It goes through `bands` and `state_split`, so the state, the frame and the key logic never
/// disagree about where the panes sit or how wide a line in them is. A run's detail sheet covers
/// the whole screen above the status bar, so while it is open the region spans that whole area.
pub fn body_rect(state: &State) -> Rect {
    if state.run_sheet() {
        return Rect::new(0, 0, state.size.cols, state.size.rows.saturating_sub(1));
    }
    state_split(state).main
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    /// The three bands sit on the rows the shell names, and the body takes what is left.
    #[test]
    fn bands_split_the_three_bands() {
        let b = bands(Rect::new(0, 0, 80, 24));
        assert_eq!(b.top, Rect::new(0, 0, 80, 1));
        assert_eq!(b.body, Rect::new(0, 1, 80, 22));
        assert_eq!(b.footer, Rect::new(0, 23, 80, 1));

        let b = bands(Rect::new(0, 0, 120, 40));
        assert_eq!(b.body, Rect::new(0, 1, 120, 38));
        assert_eq!(b.footer, Rect::new(0, 39, 120, 1));
    }

    /// Every small frame splits without an underflow, down to a zero-sized one.
    #[test]
    fn bands_never_underflow() {
        for width in 0..=30 {
            for height in 0..=10 {
                let b = bands(Rect::new(0, 0, width, height));
                assert_eq!(b.top.width, width);
                assert_eq!(b.footer.width, width);
            }
        }
    }

    /// A body with no column keeps one page column at each side for the main panes.
    #[test]
    fn split_body_keeps_a_margin_without_the_sidebar() {
        let split = split_body(Rect::new(0, 1, 140, 35), 0);
        assert_eq!(split.sidebar, None);
        assert_eq!(split.main, Rect::new(1, 1, 138, 35));
    }

    /// Beside the column the body holds the column's pane, one page column and the main region.
    #[test]
    fn split_body_seats_the_sidebar_and_the_main_region() {
        let split = split_body(Rect::new(0, 1, 140, 35), 30);
        assert_eq!(split.sidebar, Some(Rect::new(1, 1, 30, 35)));
        assert_eq!(split.main, Rect::new(32, 1, 107, 35));

        let split = split_body(Rect::new(0, 1, 132, 35), 30);
        assert_eq!(split.main, Rect::new(32, 1, 99, 35));
    }

    /// The ruled frame keeps a rule row of its own under the header line from the titled height, so
    /// its body starts a row lower, and its bots column grows with the width between its bounds
    /// from 60 columns. Under that the panel stacks above the page across the whole width.
    #[test]
    fn the_ruled_frame_titles_its_rows_and_grows_its_column() {
        let ruled = |cols: u16, rows: u16| State {
            size: crate::state::Size { cols, rows },
            ..state(cols, 1)
        };
        assert_eq!(body_rect(&ruled(140, 40)), Rect::new(42, 2, 97, 37));
        assert_eq!(body_rect(&ruled(200, 40)), Rect::new(42, 2, 157, 37));
        assert_eq!(body_rect(&ruled(60, 40)), Rect::new(27, 2, 32, 37));
        // At 59 columns the panel stacks: half the rows less the page's fewest, then its rule.
        assert_eq!(body_rect(&ruled(59, 40)), Rect::new(1, 19, 57, 20));
        // Below the titled height the page's title stands on the panel's rule.
        assert_eq!(body_rect(&ruled(59, 23)), Rect::new(1, 10, 57, 12));
        let bands = bands_titled(Rect::new(0, 0, 80, 24), true);
        assert_eq!(bands.body, Rect::new(0, 2, 80, 21));
        assert_eq!(bands.footer, Rect::new(0, 23, 80, 1));
    }

    /// The split at one size, with the page expanded or not.
    fn split_at(cols: u16, rows: u16, expanded: bool) -> BodySplit {
        state_split(&State {
            size: crate::state::Size { cols, rows },
            page_expanded: expanded,
            ..state(cols, 2)
        })
    }

    /// At 60 columns the panel stands beside the page as a column, and at 59 it stacks above the
    /// page, both the body's width less its margins, the page under the panel's rule.
    #[test]
    fn split_stacks_the_panel_under_60_columns() {
        let wide = split_at(60, 24, false);
        assert!(!wide.stacked);
        assert_eq!(wide.sidebar, Some(Rect::new(1, 2, 25, 21)));
        let narrow = split_at(59, 24, false);
        assert!(narrow.stacked);
        assert_eq!(narrow.sidebar, Some(Rect::new(1, 2, 57, 9)));
        assert_eq!(narrow.main, Rect::new(1, 11, 57, 12));
    }

    /// The stacked panel keeps at least eight rows over its rule and the page at least nine at the
    /// mockups' narrow sizes, and an expanded page leaves the panel two rows and its rule.
    #[test]
    fn split_keeps_the_stacked_rows_at_59x24_and_59x30() {
        let small = split_at(59, 24, false);
        assert_eq!(small.sidebar, Some(Rect::new(1, 2, 57, 9)));
        assert_eq!(small.main, Rect::new(1, 11, 57, 12));
        let tall = split_at(59, 30, false);
        assert_eq!(tall.sidebar, Some(Rect::new(1, 2, 57, 12)));
        assert_eq!(tall.main, Rect::new(1, 14, 57, 15));
        let expanded = split_at(59, 24, true);
        assert_eq!(expanded.sidebar, Some(Rect::new(1, 2, 57, 3)));
        assert_eq!(expanded.main, Rect::new(1, 5, 57, 18));
        // At twenty rows, where the page's title stands on the panel's rule, the panel still
        // keeps eight rows and the page nine.
        let twenty = split_at(59, 20, false);
        assert!(twenty
            .sidebar
            .is_some_and(|pane| pane.height.saturating_sub(1) >= 8));
        assert!(twenty.main.height >= 9, "{twenty:?}");
    }

    /// A body too short for the panel and the page's fewest rows draws the page alone, and so
    /// does a narrow terminal whose status read names no bot.
    #[test]
    fn split_drops_the_stacked_panel_when_it_does_not_fit() {
        for (cols, rows) in [(24, 8), (45, 12), (50, 13)] {
            let split = split_at(cols, rows, false);
            assert_eq!(split.sidebar, None, "{cols}x{rows}");
            assert!(!split.stacked, "{cols}x{rows}");
        }
        let bare = State {
            size: crate::state::Size { cols: 80, rows: 24 },
            ..state(80, 0)
        };
        assert_eq!(state_split(&bare).sidebar, None);
    }

    /// A state at one size whose status read names this many bot rows.
    fn state(cols: u16, bots: usize) -> State {
        let rows = (0..bots)
            .map(|_| crate::model::StatusRow {
                kind: "bot".to_string(),
                ..crate::model::StatusRow::default()
            })
            .collect();
        State {
            size: crate::state::Size { cols, rows: 40 },
            status: crate::state::Remote {
                rows: crate::model::StatusPayload {
                    rows,
                    ..crate::model::StatusPayload::default()
                },
                ..crate::state::Remote::default()
            },
            ..State::default()
        }
    }
}
