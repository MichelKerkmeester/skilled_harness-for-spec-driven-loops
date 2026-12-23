// ───────────────────────────────────────────────────────────────────
// MODULE: Frame Bands
// ───────────────────────────────────────────────────────────────────

//! The three bands the frame splits into, and the body they leave.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;

use crate::state::{questions_unread, read_failure_text, State};
pub use crate::style::metrics::titles_rows;
use crate::style::metrics::{BODY_MARGIN as MARGIN, CHROME_ROWS};
use crate::text::{clip, printable, wrap};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The page columns between two panes, so two rules never touch.
pub const PANE_GAP: u16 = 1;

/// One row in this many of the list may say why a read failed, so the shortest list keeps its bots.
const FAILURE_SHARE: u16 = 8;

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
    /// the main region, or the whole of that region while a narrow terminal shows the list alone.
    pub sidebar: Option<Rect>,
    /// The region the main panes and every panel draw into, rules included, which is the body
    /// less its margins and, beside the column, less the column and the gap after it.
    pub main: Rect,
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
    }
}

/// The split of a body band: the column beside the main region from `RULED_SIDEBAR_FROM`, and under
/// that the one view the keys are in. The draw, the click and the key logic all read this one
/// split, so a click lands on the row the eye sees.
///
/// The main region is the whole page's also while the list covers it, so the page keeps its scroll
/// places when the operator goes to the list and back.
pub fn split_in(body: Rect, state: &State) -> BodySplit {
    let split = split_body(body, state.column_width());
    match state.list_shown() {
        true => BodySplit {
            sidebar: Some(split.main),
            ..split
        },
        false => split,
    }
}

/// The split a frame of the state's size draws, through `split_in`.
pub fn state_split(state: &State) -> BodySplit {
    split_in(state_bands(state).body, state)
}

/// The bands a frame of the state's size draws, titled as the state's look titles them.
pub fn state_bands(state: &State) -> Bands {
    bands_titled(
        Rect::new(0, 0, state.size.cols, state.size.rows),
        state.title_row(),
    )
}

/// The rows at the foot of the list that say why the first read of the questions failed, while a
/// narrow terminal shows the list alone and is tall enough to spare them. The status bar has no
/// room there for more than the start of the command that failed, and the header line has already
/// said what was not read, so the rows hold the cause alone.
pub fn questions_failure(state: &State) -> Vec<String> {
    let covered = state.palette.is_some() || state.help.is_some() || state.health.is_some();
    let pane = state_split(state).sidebar;
    let Some(pane) = pane.filter(|_| state.list_shown() && !covered && questions_unread(state))
    else {
        return Vec::new();
    };
    let most = usize::from(pane.height / FAILURE_SHARE);
    if most == 0 {
        return Vec::new();
    }
    let line = state.inbox.error.as_deref().unwrap_or_default();
    let line = read_failure_text(line.lines().next().unwrap_or_default());
    let cause = match line
        .split_once(" exited ")
        .and_then(|(_, end)| end.split_once(": "))
    {
        Some((_, cause)) if !cause.trim().is_empty() => cause,
        _ => line.as_str(),
    };
    // A mark and a blank stand before the words.
    let room = usize::from(pane.width).saturating_sub(2).max(1);
    let mut rows = wrap(&printable(cause), room);
    if rows.len() > most {
        let rest = rows.split_off(most - 1).join(" ");
        rows.push(clip(&rest, room, "\u{2026}"));
    }
    rows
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

    use crate::state::Zone;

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
    /// from 60 columns. Under that the page has the whole width.
    #[test]
    fn the_ruled_frame_titles_its_rows_and_grows_its_column() {
        let ruled = |cols: u16, rows: u16| State {
            size: crate::state::Size { cols, rows },
            ..state(cols, 1)
        };
        assert_eq!(body_rect(&ruled(140, 40)), Rect::new(42, 2, 97, 37));
        assert_eq!(body_rect(&ruled(200, 40)), Rect::new(42, 2, 157, 37));
        assert_eq!(body_rect(&ruled(60, 40)), Rect::new(27, 2, 32, 37));
        assert_eq!(body_rect(&ruled(59, 40)), Rect::new(1, 2, 57, 37));
        // Below the titled height the page's title stands on the frame's rule.
        assert_eq!(body_rect(&ruled(59, 23)), Rect::new(1, 1, 57, 21));
        let bands = bands_titled(Rect::new(0, 0, 80, 24), true);
        assert_eq!(bands.body, Rect::new(0, 2, 80, 21));
        assert_eq!(bands.footer, Rect::new(0, 23, 80, 1));
    }

    /// At 60 columns the panel stands beside the page as a column, and at 59 the zone that holds
    /// the keys draws alone. The page is measured the same while the list covers it.
    #[test]
    fn split_gives_one_view_the_body_under_60_columns() {
        let split = |cols: u16, rows: u16, zone: Zone| {
            state_split(&State {
                size: crate::state::Size { cols, rows },
                zone,
                ..state(cols, 2)
            })
        };
        for zone in [Zone::Pane, Zone::Panel] {
            let wide = split(60, 24, zone);
            assert_eq!(wide.sidebar, Some(Rect::new(1, 2, 25, 21)));
        }
        for (cols, rows, body) in [
            (59, 24, Rect::new(1, 2, 57, 21)),
            (24, 8, Rect::new(1, 1, 22, 6)),
        ] {
            let page = split(cols, rows, Zone::Pane);
            assert_eq!((page.sidebar, page.main), (None, body));
            let list = split(cols, rows, Zone::Panel);
            assert_eq!((list.sidebar, list.main), (Some(body), body));
        }
        let bare = State {
            zone: Zone::Panel,
            ..state(59, 0)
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
