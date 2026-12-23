// ───────────────────────────────────────────────────────────────────
// MODULE: Palette Confirm
// ───────────────────────────────────────────────────────────────────

//! The confirm line the command menu draws under its entries.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::style::Style;
use ratatui::text::Line;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// A confirm line's rows at one width, wrapped so the command it names is read whole before the
/// next key acts on it. The text comes whole, its label included, from the menu's layout.
pub fn text_lines(text: &str, width: usize, style: Style) -> Vec<Line<'static>> {
    text.split('\n')
        .flat_map(|part| crate::text::wrap(part, width.max(1)))
        .map(|row| Line::styled(row, style))
        .collect()
}
