// ───────────────────────────────────────────────────────────────────
// MODULE: Pane Geometry
// ───────────────────────────────────────────────────────────────────

//! Where a body's pane and its text sit inside the main region.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The rows a pane's rule takes above and below its text.
const INSET_ROWS: u16 = 1;

/// The pane height from which a pane draws its rule: both edges and one row of text between them.
pub const RULED_FROM_ROWS: u16 = 3;

// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// Where one body's pane and its text sit inside the main region.
pub struct Geometry {
    /// The body's pane, its rule included, which carries the body's title on its top rule.
    pub frame: Rect,
    /// The rectangle the body's lines draw into.
    pub list: Rect,
    /// How many lines fit in the pane.
    pub visible: usize,
    /// The display width the lines are cut to.
    pub width: usize,
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The text rectangle inside a pane: one row under its top rule and over its bottom rule, in the
/// pane's own columns. A pane draws no side rule — the page keeps its sides blank and the bots
/// column stands behind the one divider at its right edge — so the text keeps every column the
/// pane holds. A pane too short for both rules and a row between them draws no rule, so it keeps
/// every row as well.
///
/// On a titled frame the pane's title stands on a row of its own with a rule under it, the rule
/// the bots column carries on the same row, so the text starts one row lower. A titled pane too
/// short for that extra row keeps the one-row inset.
pub fn inset(frame: Rect, titled: bool) -> Rect {
    if frame.height < RULED_FROM_ROWS {
        return Rect::new(frame.x, frame.y, frame.width, frame.height);
    }
    let top = INSET_ROWS + u16::from(titled && frame.height > RULED_FROM_ROWS);
    Rect::new(
        frame.x,
        frame.y.saturating_add(top),
        frame.width,
        frame.height.saturating_sub(top + INSET_ROWS),
    )
}

/// The body's pane and the text rectangle inside it. Every body is one pane with its title on the
/// top rule, or on a titled frame on a row of its own above the rule, whatever it holds.
pub fn geometry(area: Rect, titled: bool) -> Geometry {
    let list = inset(area, titled);
    Geometry {
        frame: area,
        list,
        visible: usize::from(list.height),
        width: usize::from(list.width),
    }
}

/// The blank rows to put after each block, one entry per block and none after the last.
///
/// Every block after the first stands one blank row below the one before it, so each group
/// heading reads as the start of a section whatever the pane's height.
pub fn rhythm(heights: &[usize], _rows: usize) -> Vec<usize> {
    let mut gaps = vec![1; heights.len()];
    if let Some(last) = gaps.last_mut() {
        *last = 0;
    }
    gaps
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    /// A one-pane body keeps its text one row inside its rules, in the pane's own columns.
    #[test]
    fn geometry_keeps_the_text_inside_the_rule() {
        let g = geometry(Rect::new(1, 1, 78, 22), false);
        assert_eq!(g.frame, Rect::new(1, 1, 78, 22));
        assert_eq!(g.list, Rect::new(1, 2, 78, 20));
        assert_eq!(g.width, 78);
        assert_eq!(g.visible, 20);
    }

    /// A titled pane keeps its title row and the rule under it above the text, and a titled pane
    /// with no row to spare for that rule keeps the one-row inset.
    #[test]
    fn a_titled_pane_starts_its_text_under_the_rule_row() {
        let g = geometry(Rect::new(1, 2, 78, 22), true);
        assert_eq!(g.list, Rect::new(1, 4, 78, 19));
        assert_eq!(g.visible, 19);
        assert_eq!(
            geometry(Rect::new(0, 0, 10, 3), true).list,
            Rect::new(0, 1, 10, 1)
        );
    }

    /// A region too small for its own rules draws no negative list.
    #[test]
    fn geometry_never_draws_a_negative_list() {
        let g = geometry(Rect::new(0, 0, 1, 1), false);
        assert_eq!(g.list, Rect::new(0, 0, 1, 1));
        let g = geometry(Rect::new(0, 0, 10, 2), false);
        assert_eq!(
            g.list,
            Rect::new(0, 0, 10, 2),
            "a pane too short for its rule keeps its rows and columns"
        );
    }

    /// Every block after the first stands one blank row below the one before it.
    #[test]
    fn rhythm_puts_a_blank_row_between_every_two_blocks() {
        assert_eq!(rhythm(&[1, 5, 2], 3), vec![1, 1, 0]);
        assert_eq!(rhythm(&[4], 40), vec![0]);
        assert!(rhythm(&[], 10).is_empty());
    }
}
