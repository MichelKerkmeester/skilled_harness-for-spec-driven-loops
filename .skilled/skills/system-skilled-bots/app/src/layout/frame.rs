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

/// The body split into the region the main panes take. No column stands beside the page: the
/// conversation is the whole terminal and the bots list opens over its lower part.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct BodySplit {
    /// The region the main panes and every panel draw into, rules included: the body less its one
    /// page column at each side.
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

/// The body less its one page column at each side, which is the region the main panes take at
/// every width.
pub fn split_body(body: Rect) -> BodySplit {
    BodySplit {
        main: Rect::new(
            body.x.saturating_add(MARGIN),
            body.y,
            body.width.saturating_sub(MARGIN * 2),
            body.height,
        ),
    }
}

/// The split of a body band. The conversation is the whole terminal and the bots list opens as a
/// layer over the page, so the main region is the body less its margins at every width. The draw, the
/// click and the key logic all read this one split, so a click lands on the row the eye sees.
pub fn split_in(body: Rect, _state: &State) -> BodySplit {
    split_body(body)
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

/// The rows at the foot of the bots list layer that say why the first read of the questions
/// failed, while the layer is open and tall enough to spare them. The status bar has no room there
/// for more than the start of the command that failed, so the rows hold the cause alone.
pub fn questions_failure(state: &State) -> Vec<String> {
    let covered = state.palette.is_some() || state.help.is_some() || state.health.is_some();
    if !state.list_open || covered || !questions_unread(state) {
        return Vec::new();
    }
    let pane = Rect::new(0, 0, state.size.cols, state.size.rows);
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
/// A conversation is the whole terminal: column 0 to the last, row 0 to the last, with no header
/// line, no bots column, no pane title row, no outer rules, no key legend row and no side margin,
/// at every width. Any other screen keeps its bands and draws over the full width without the bots
/// column. A run's detail sheet covers the whole screen above the status bar, so while it is open
/// the region spans that whole area.
pub fn body_rect(state: &State) -> Rect {
    if state.conversation() {
        return Rect::new(0, 0, state.size.cols, state.size.rows);
    }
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

    /// The body keeps one page column at each side for the main panes.
    #[test]
    fn split_body_keeps_a_margin_at_each_side() {
        let split = split_body(Rect::new(0, 1, 140, 35));
        assert_eq!(split.main, Rect::new(1, 1, 138, 35));
    }

    /// A conversation's page rect is the whole terminal at every size: column 0 to the last, row
    /// 0 to the last, with no header line, no bots column, no title row and no side margin.
    #[test]
    fn a_conversation_page_rect_is_the_whole_area() {
        for (cols, rows) in [(120u16, 40u16), (80, 24), (59, 24), (24, 8)] {
            let state = State {
                size: crate::state::Size { cols, rows },
                ..state(cols, 1)
            };
            assert!(
                state.conversation(),
                "a bare state at {cols}x{rows} is a conversation"
            );
            assert_eq!(
                body_rect(&state),
                Rect::new(0, 0, cols, rows),
                "the page rect at {cols}x{rows}"
            );
        }
    }

    /// Any other screen keeps its bands: the header line, the body and the status bar, titled from
    /// the titled height, and draws over the full width without a bots column.
    #[test]
    fn another_screen_keeps_its_bands_over_the_full_width() {
        let sheet = |cols: u16, rows: u16| State {
            size: crate::state::Size { cols, rows },
            health: Some(crate::state::Health::default()),
            ..state(cols, 1)
        };
        assert!(!sheet(120, 40).conversation());
        // The body band starts under the header line and the titled rule, and spans the full width.
        assert_eq!(body_rect(&sheet(120, 40)), Rect::new(1, 2, 118, 37));
        assert_eq!(body_rect(&sheet(80, 24)), Rect::new(1, 2, 78, 21));
        // Below the titled height the body starts one row higher.
        assert_eq!(body_rect(&sheet(80, 23)), Rect::new(1, 1, 78, 21));
        let bands = bands_titled(Rect::new(0, 0, 80, 24), true);
        assert_eq!(bands.body, Rect::new(0, 2, 80, 21));
        assert_eq!(bands.footer, Rect::new(0, 23, 80, 1));
    }

    /// The main region is the body less its one page column at each side, at every width: no
    /// width sets a bots list beside the page, because the list opens as a layer over it.
    #[test]
    fn the_main_region_is_the_body_less_its_margins_at_every_width() {
        for cols in [24u16, 59, 60, 80, 120, 200] {
            let state = State {
                size: crate::state::Size { cols, rows: 40 },
                ..state(cols, 2)
            };
            let body = state_bands(&state).body;
            assert_eq!(
                state_split(&state).main,
                Rect::new(
                    body.x.saturating_add(MARGIN),
                    body.y,
                    body.width.saturating_sub(MARGIN * 2),
                    body.height
                ),
                "the main region at {cols} columns"
            );
        }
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
