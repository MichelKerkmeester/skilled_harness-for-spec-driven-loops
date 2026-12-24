// ───────────────────────────────────────────────────────────────────
// MODULE: Overlay Layout
// ───────────────────────────────────────────────────────────────────

//! The region a docked panel takes at the foot of the main pane, and the words for a
//! question that was withdrawn. The card itself is measured in [`card`]. Nothing here draws.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;

use crate::style::metrics::PANEL_MARGIN;
use crate::text::printable;

/// The card that asks for an answer: its rows, its answers and what a frame showed of it.
pub mod card;
/// The question and the permission as a screen in place of the input: one rule, then the rows.
pub mod question_screen;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The rows a docked panel's rule takes at the top of its rectangle.
const RULE_ROWS: u16 = 1;

/// The rows a docked panel leaves blank under its content, where the pane can spare them.
const GAP_ROWS: u16 = 1;

/// The main pane height from which a docked panel leaves its blank row under the content.
const GAP_FROM_ROWS: u16 = 20;

/// The main pane height below which a docked panel draws no rule row and no blank row, so the
/// words themselves keep every row a short screen has.
const BARE_BELOW_ROWS: u16 = 6;

/// The columns a docked panel gives up at each side, so its rule and its words stand one column in
/// from the pane's own edge.
const PANEL_INSET: u16 = PANEL_MARGIN / 2;

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The rows a docked panel's rule takes at this main pane.
///
/// Under six rows the pane has no row to spare, so the words of the question keep them all.
pub fn rule_rows(main: Rect) -> u16 {
    match main.height < BARE_BELOW_ROWS {
        true => 0,
        false => RULE_ROWS,
    }
}

/// The rows a docked panel leaves blank under its content at this main pane.
fn gap_rows(main: Rect) -> u16 {
    match main.height >= GAP_FROM_ROWS {
        true => GAP_ROWS,
        false => 0,
    }
}

/// The main pane split by a panel that takes the bottom of it under one rule: the rectangle the
/// pane above keeps and the panel's own.
///
/// The panel is one rule row, then the content rows, then one blank row when the pane has twenty
/// rows to spend. Under six rows of main pane it draws no rule row and no blank row, so the words
/// keep the rows a short screen has. It never takes more than the whole pane, and content that
/// does not fit pages through its view.
pub fn dock(main: Rect, content_rows: u16) -> (Rect, Rect) {
    let height = content_rows
        .saturating_add(rule_rows(main))
        .saturating_add(gap_rows(main))
        .min(main.height);
    let kept = main.height.saturating_sub(height);
    let pane = Rect::new(main.x, main.y, main.width, kept);
    let panel = Rect::new(
        main.x.saturating_add(PANEL_INSET),
        main.y.saturating_add(kept),
        main.width.saturating_sub(PANEL_MARGIN),
        height,
    );
    (pane, panel)
}

/// Why a withdrawn item can no longer be answered, in the words a reader meets it as.
pub fn withdrawn_cause_words(cause: Option<&str>) -> String {
    match cause {
        Some("bot-removed") => "bot removed".to_string(),
        Some("bot-disabled") => "bot disabled".to_string(),
        Some("approval-changed") => "approval changed".to_string(),
        Some(other) => printable(other),
        None => "withdrawn".to_string(),
    }
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    /// `dock` gives the pane the rows above the panel and the panel the rule, the content and the
    /// blank row a tall pane can spare.
    #[test]
    fn dock_takes_the_bottom_of_the_pane_under_one_rule() {
        let main = Rect::new(0, 2, 80, 35);
        let (pane, panel) = dock(main, 7);
        assert_eq!(pane, Rect::new(0, 2, 80, 26));
        assert_eq!(panel, Rect::new(1, 28, 78, 9));
    }

    /// The blank row under the content is drawn only from twenty rows of main pane, and the rule
    /// row only from six, so a short pane spends its rows on the words.
    #[test]
    fn dock_keeps_its_rule_and_its_blank_row_only_where_the_pane_can_spare_them() {
        let (_, tall) = dock(Rect::new(0, 2, 80, 20), 5);
        assert_eq!(tall, Rect::new(1, 15, 78, 7));
        let (_, short) = dock(Rect::new(0, 2, 80, 19), 5);
        assert_eq!(short, Rect::new(1, 15, 78, 6));
        let (_, floor) = dock(Rect::new(0, 2, 24, 3), 3);
        assert_eq!(floor, Rect::new(1, 2, 22, 3));
    }

    /// A panel never takes more than the whole pane it docks to.
    #[test]
    fn dock_never_takes_more_than_the_pane() {
        let main = Rect::new(0, 2, 24, 4);
        let (pane, panel) = dock(main, 40);
        assert_eq!(pane, Rect::new(0, 2, 24, 0));
        assert_eq!(panel, Rect::new(1, 2, 22, 4));
    }
}
