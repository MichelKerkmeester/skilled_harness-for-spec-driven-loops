// ───────────────────────────────────────────────────────────────────
// MODULE: Button Look
// ───────────────────────────────────────────────────────────────────

//! How the cells of a button draw over the words they hold: at rest, under the pointer, chosen and
//! pressed. A button that does nothing now draws as plain words, so nothing invites a dead click.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::ops::Range;

use ratatui::style::Style;
use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthChar;

use crate::style::look::{button, on_top, Ink, Look};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// What a live button shows now.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Shows {
    /// It stands out at rest too, as a key of a dialog does. Words that only light up under the
    /// pointer leave this off.
    pub stands_out: bool,
    /// It is the chosen one of its row.
    pub chosen: bool,
    /// The pointer stands on it.
    pub over: bool,
    /// The mouse button is down on it.
    pub pressed: bool,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Draws `cells` of a line as a button.
///
/// A look with fills puts one behind the words. Without fills the first and the last cell, which
/// are blanks of the button, become brackets, and the pointer underlines what stands between them.
/// Every ink of the words stays as it is, so a warning in them still reads as one.
pub fn button_cells(
    look: &Look,
    line: Line<'static>,
    cells: Range<usize>,
    shows: Shows,
) -> Line<'static> {
    let filled = look.banded(|_| on_top().on(Ink::Button));
    let lit = shows.over || shows.chosen;
    let fill = match (filled, lit, shows.stands_out) {
        (true, true, _) => Some(Ink::ButtonLit),
        (true, false, true) => Some(Ink::Button),
        _ => None,
    };
    let underlined = !filled && shows.over;
    let style = look.role(|_| button(fill, underlined, shows.pressed));
    let brackets = shows.stands_out && !filled;
    restyle(line, cells, style, brackets)
}

/// Patches `style` over some cells of a line and, with `brackets`, puts one on each end of them.
fn restyle(
    line: Line<'static>,
    cells: Range<usize>,
    style: Style,
    brackets: bool,
) -> Line<'static> {
    let mut spans: Vec<Span<'static>> = Vec::with_capacity(line.spans.len() + 2);
    let mut at = 0;
    for span in line.spans {
        let mut inside = String::new();
        let mut outside = String::new();
        let flush = |text: &mut String, style, spans: &mut Vec<Span<'static>>| {
            if !text.is_empty() {
                spans.push(Span::styled(std::mem::take(text), style));
            }
        };
        let patched = span.style.patch(style);
        for c in span.content.chars() {
            let width = c.width().unwrap_or(0);
            // A mark without a width belongs to the character before it.
            let cell = if width == 0 { at.max(1) - 1 } else { at };
            if cells.contains(&cell) {
                flush(&mut outside, span.style, &mut spans);
                inside.push(match (brackets && c == ' ', cell) {
                    (true, cell) if cell == cells.start => '[',
                    (true, cell) if cell + 1 == cells.end => ']',
                    _ => c,
                });
            } else {
                flush(&mut inside, patched, &mut spans);
                outside.push(c);
            }
            at += width;
        }
        flush(&mut inside, patched, &mut spans);
        flush(&mut outside, span.style, &mut spans);
    }
    Line {
        style: line.style,
        alignment: line.alignment,
        spans,
    }
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use ratatui::style::Modifier;

    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    const OUT: Shows = Shows {
        stands_out: true,
        chosen: false,
        over: false,
        pressed: false,
    };

    fn line() -> Line<'static> {
        Line::from(vec![
            Span::raw("❯ 1  "),
            Span::styled("名 y", Style::new().add_modifier(Modifier::BOLD)),
            Span::raw(" ok "),
        ])
    }

    /// Each state has a look of its own on every kind of terminal, and the words and their widths
    /// stay as they were.
    #[test]
    fn the_states_of_a_button_draw_apart_and_move_nothing() {
        for look in [
            Look::new(&SHEET, Tier::Rgb, false, false),
            Look::new(&SHEET, Tier::C256, false, false),
            Look::new(&SHEET, Tier::C16, false, false),
            Look::new(&SHEET, Tier::Rgb, true, false),
            Look::new(&SHEET, Tier::Rgb, false, true),
        ] {
            let over = Shows { over: true, ..OUT };
            let pressed = Shows {
                pressed: true,
                ..over
            };
            let drawn: Vec<Line> = [OUT, over, pressed]
                .into_iter()
                .map(|shows| button_cells(&look, line(), 1..13, shows))
                .collect();
            for (at, button) in drawn.iter().enumerate() {
                assert_eq!(button.width(), line().width());
                assert_ne!(*button, line());
                assert!(drawn[..at].iter().all(|other| other != button));
                assert_eq!(button.spans[0].content, "❯", "the mark stands outside");
            }
        }
    }

    #[test]
    fn a_terminal_without_fills_puts_the_button_between_brackets() {
        let look = Look::new(&SHEET, Tier::C16, false, false);
        let text = |shows| button_cells(&look, line(), 1..13, shows).to_string();
        assert_eq!(text(OUT), "❯[1  名 y ok]");
        assert_eq!(text(Shows::default()), "❯ 1  名 y ok ");
    }
}
