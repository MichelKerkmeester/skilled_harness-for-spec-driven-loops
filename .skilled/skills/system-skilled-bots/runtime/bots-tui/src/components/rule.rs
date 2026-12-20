// ───────────────────────────────────────────────────────────────────
// MODULE: Pane Rule
// ───────────────────────────────────────────────────────────────────

//! A pane's rules, with the pane's title on the top one. The page draws no box, as Claude Code
//! draws none: the pane's top and bottom rows are plain grey rules, its bold title stands on the
//! top one and its sides stay blank.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::style::Style;
use ratatui::text::{Line, Span};
use ratatui::Frame;

use crate::components::clip_spans;
use crate::style::look::Look;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The styles a pane's rule and title take, by whether the pane holds the keys.
fn styles(focused: bool, look: &Look) -> (Style, Style) {
    match focused {
        true => (
            look.role(|roles| roles.pane_rule_focus),
            look.role(|roles| roles.pane_title_focus),
        ),
        false => (
            look.role(|roles| roles.pane_rule),
            look.role(|roles| roles.pane_title),
        ),
    }
}

/// A pane's caption with no rule around it, clipped to `width`: the title in the title's role, a
/// span that styles itself keeping its own ink, for a pane that stands open on the page.
pub fn caption_line(
    width: usize,
    title: &Line<'static>,
    focused: bool,
    look: &Look,
) -> Line<'static> {
    let (_, title_style) = styles(focused, look);
    let styled: Vec<Span<'static>> = title
        .spans
        .iter()
        .map(|span| Span::styled(span.content.clone(), title_style.patch(span.style)))
        .collect();
    clip_spans(styled, width, look.glyph(|glyphs| glyphs.ellipsis))
}

/// Draws a pane's title over a ruled row, in the text's own columns: a blank, the caption and a
/// blank, starting one column before `x`, so the rule under it meets neither end of the words. An
/// empty title draws nothing and leaves the rule whole.
pub fn title_on_rule(
    frame: &mut Frame,
    (x, y): (u16, u16),
    width: u16,
    title: &Line<'static>,
    focused: bool,
    look: &Look,
) {
    let titled = title
        .spans
        .iter()
        .any(|span| !span.content.trim().is_empty());
    if !titled || width < 2 {
        return;
    }
    let (rule_style, _) = styles(focused, look);
    let caption = caption_line(usize::from(width - 1), title, focused, look);
    let caption_width = u16::try_from(caption.width()).unwrap_or(u16::MAX);
    let buffer = frame.buffer_mut();
    let lead = x.saturating_sub(1);
    buffer.set_line(lead, y, &Line::styled(" ", rule_style), 1);
    buffer.set_line(x, y, &caption, width - 1);
    buffer.set_line(
        x.saturating_add(caption_width),
        y,
        &Line::styled(" ", rule_style),
        1,
    );
}

/// Draws a pane with no box: a plain rule across its top row with the title on it and one across
/// its bottom row, the sides left as they are, so a run of panes reads as one ruled page.
///
/// `ruled` sets whether a titled frame draws the rule under its title row. A page with no title
/// and no bots column beside it, the first-run page, leaves that row blank so it opens on its own
/// name rather than under an empty title bar.
pub fn draw(
    frame: &mut Frame,
    area: Rect,
    title: &Line<'static>,
    focused: bool,
    ruled: bool,
    look: &Look,
) {
    if area.width < 2 || area.height < 2 {
        return;
    }
    let (rule_style, _) = styles(focused, look);
    let line = Line::styled(
        look.glyph(|glyphs| glyphs.rule)
            .repeat(usize::from(area.width)),
        rule_style,
    );
    let bottom = area.y.saturating_add(area.height - 1);
    frame
        .buffer_mut()
        .set_line(area.x, bottom, &line, area.width);
    // A titled frame keeps its one rule under the header line, so the pane's top row is its title
    // alone: bold text for the pane that holds the keys and secondary for every other pane. The
    // row under the title carries a rule in the frame's own ink, the one the bots column carries on
    // the same row, so the two panes read as one page under one rule.
    if look.titles_rows() {
        let caption = caption_line(usize::from(area.width), title, focused, look);
        frame
            .buffer_mut()
            .set_line(area.x, area.y, &caption, area.width);
        if ruled && area.height > crate::layout::pane::RULED_FROM_ROWS {
            let under = Line::styled(
                look.glyph(|glyphs| glyphs.rule)
                    .repeat(usize::from(area.width)),
                look.role(|roles| roles.pane_rule),
            );
            frame
                .buffer_mut()
                .set_line(area.x, area.y.saturating_add(1), &under, area.width);
        }
        return;
    }
    frame
        .buffer_mut()
        .set_line(area.x, area.y, &line, area.width);
    // The title starts in the pane's text column, at its own first column.
    title_on_rule(frame, (area.x, area.y), area.width, title, focused, look);
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use ratatui::backend::TestBackend;
    use ratatui::Terminal;

    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    /// The drawn rows of a pane rule of one size.
    fn drawn(width: u16, height: u16, title: &str, ascii: bool) -> Vec<String> {
        let look = Look::new(&SHEET, Tier::C16, false, ascii);
        let mut terminal =
            Terminal::new(TestBackend::new(width, height)).expect("the test terminal opens");
        terminal
            .draw(|frame| {
                draw(
                    frame,
                    Rect::new(0, 0, width, height),
                    &Line::from(title.to_string()),
                    true,
                    true,
                    &look,
                )
            })
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        (0..height)
            .map(|y| (0..width).map(|x| buffer[(x, y)].symbol()).collect())
            .collect()
    }

    /// The rule draws no corner and no side: a plain rule above and below, the title in the pane's
    /// text column at its first column, and stand-ins in an ASCII frame.
    #[test]
    fn the_rule_draws_plain_rules_with_no_corner_or_side() {
        let rows = drawn(16, 3, "Bots 2", false);
        assert_eq!(rows[0], "Bots 2 ─────────");
        assert_eq!(rows[1], "                ");
        assert_eq!(rows[2], "────────────────");
        let ascii = drawn(16, 3, "Bots 2", true);
        assert_eq!(ascii[0], "Bots 2 ---------");
        assert_eq!(ascii[2], "----------------");
    }

    /// A pane with no title keeps its top rule whole, and a long title is cut with an ellipsis
    /// inside the text column, leaving no room for the rule after it.
    #[test]
    fn a_rule_stays_whole_without_a_title_and_cuts_a_long_one() {
        let rows = drawn(12, 2, "", false);
        assert_eq!(rows[0], "────────────");
        let rows = drawn(12, 2, "Activity and more", false);
        assert_eq!(rows[0], "Activity a… ");
    }
}
