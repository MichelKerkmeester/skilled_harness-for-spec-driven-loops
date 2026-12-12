// ───────────────────────────────────────────────────────────────────
// MODULE: Pane Rule
// ───────────────────────────────────────────────────────────────────

//! The thin rounded rule around a pane, with the pane's title on its top edge, on the boxed light
//! page: in the accent for the pane that holds the keys and quiet for every other pane. The ruled
//! dark page draws no box, as Claude Code draws none: the pane's top and bottom rows are plain grey
//! rules, its bold title stands on the top one and its sides stay blank.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::style::Style;
use ratatui::text::{Line, Span};
use ratatui::Frame;
use unicode_width::UnicodeWidthStr;

use crate::components::clip_spans;
use crate::style::look::Look;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The cells the top rule keeps around its title: the corner, one rule cell and a blank before it,
/// and a blank, one rule cell and the corner after it, so a title never meets a corner.
const TITLE_MARGIN: usize = 6;

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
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

/// The top edge of a pane at one width: the corner, a rule cell, the title padded with a blank
/// each side, the rule to the far corner. A span the title styles itself keeps its own ink, such as
/// a count in its state's colour, and every other span takes the title's role.
pub fn top_line(width: usize, title: &Line<'static>, focused: bool, look: &Look) -> Line<'static> {
    let (rule_style, title_style) = styles(focused, look);
    let rule = look.glyph(|glyphs| glyphs.rule);
    let left = look.glyph(|glyphs| glyphs.corner_top_left);
    let right = look.glyph(|glyphs| glyphs.corner_top_right);
    if width < 2 {
        return Line::styled(left.repeat(width), rule_style);
    }
    let mut spans = vec![Span::styled(format!("{left}{rule}"), rule_style)];
    let mut used = 2;
    let room = width.saturating_sub(TITLE_MARGIN);
    let titled = title
        .spans
        .iter()
        .any(|span| !span.content.trim().is_empty());
    if titled && room > 0 {
        let styled: Vec<Span<'static>> = title
            .spans
            .iter()
            .map(|span| Span::styled(span.content.clone(), title_style.patch(span.style)))
            .collect();
        let cut = clip_spans(styled, room, look.glyph(|glyphs| glyphs.ellipsis));
        let cut_width: usize = cut
            .spans
            .iter()
            .map(|span| UnicodeWidthStr::width(span.content.as_ref()))
            .sum();
        spans.push(Span::styled(" ", rule_style));
        spans.extend(cut.spans);
        spans.push(Span::styled(" ", rule_style));
        used += cut_width + 2;
    }
    let fill = width.saturating_sub(used + 1);
    spans.push(Span::styled(
        format!("{}{right}", rule.repeat(fill)),
        rule_style,
    ));
    Line::from(spans)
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
fn draw_ruled(frame: &mut Frame, area: Rect, title: &Line<'static>, focused: bool, look: &Look) {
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
    // A titled frame keeps its one rule under the tab strip, so the pane's top row is its title
    // alone: bold text for the pane that holds the keys and secondary for every other pane.
    if look.titles_rows() {
        let caption = caption_line(
            usize::from(area.width.saturating_sub(4)),
            title,
            focused,
            look,
        );
        frame.buffer_mut().set_line(
            area.x.saturating_add(2),
            area.y,
            &caption,
            area.width.saturating_sub(4),
        );
        return;
    }
    frame
        .buffer_mut()
        .set_line(area.x, area.y, &line, area.width);
    // The title starts in the pane's text column, two in from its edge, as a boxed title would
    // after its corner and one rule cell.
    title_on_rule(
        frame,
        (area.x.saturating_add(2), area.y),
        area.width.saturating_sub(4),
        title,
        focused,
        look,
    );
}

/// Draws the rounded rule around `area` with `title` on its top edge, leaving the cells inside the
/// rule as they are. A ruled look draws the pane's top and bottom rules alone.
pub fn draw(frame: &mut Frame, area: Rect, title: &Line<'static>, focused: bool, look: &Look) {
    if area.width < 2 || area.height < 2 {
        return;
    }
    if look.ruled() {
        draw_ruled(frame, area, title, focused, look);
        return;
    }
    let (rule_style, _) = styles(focused, look);
    let rule = look.glyph(|glyphs| glyphs.rule);
    let side = look.glyph(|glyphs| glyphs.divider);
    let bottom_left = look.glyph(|glyphs| glyphs.corner_bottom_left);
    let bottom_right = look.glyph(|glyphs| glyphs.corner_bottom_right);
    let width = usize::from(area.width);
    let buffer = frame.buffer_mut();
    buffer.set_line(
        area.x,
        area.y,
        &top_line(width, title, focused, look),
        area.width,
    );
    let bottom = area.y.saturating_add(area.height - 1);
    let bottom_line = Line::styled(
        format!(
            "{bottom_left}{}{bottom_right}",
            rule.repeat(width.saturating_sub(2))
        ),
        rule_style,
    );
    buffer.set_line(area.x, bottom, &bottom_line, area.width);
    let right = area.x.saturating_add(area.width - 1);
    for y in area.y.saturating_add(1)..bottom {
        for x in [area.x, right] {
            if let Some(cell) = buffer.cell_mut((x, y)) {
                cell.set_symbol(side);
                cell.set_style(rule_style);
            }
        }
    }
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use ratatui::backend::TestBackend;
    use ratatui::Terminal;

    use crate::style::look::{Sheet, Tier};
    use crate::style::sheet::{LIGHT, SHEET};

    /// The drawn rows of a pane rule of one size, on the boxed sheet.
    fn drawn(width: u16, height: u16, title: &str, ascii: bool) -> Vec<String> {
        drawn_on(&LIGHT, width, height, title, ascii)
    }

    /// The drawn rows of a pane rule of one size, on one sheet.
    fn drawn_on(
        sheet: &'static Sheet,
        width: u16,
        height: u16,
        title: &str,
        ascii: bool,
    ) -> Vec<String> {
        let look = Look::new(sheet, Tier::C16, false, ascii);
        let mut terminal =
            Terminal::new(TestBackend::new(width, height)).expect("the test terminal opens");
        terminal
            .draw(|frame| {
                draw(
                    frame,
                    Rect::new(0, 0, width, height),
                    &Line::from(title.to_string()),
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

    /// The rule rounds its corners and carries the title on its top edge.
    #[test]
    fn the_rule_rounds_its_corners_and_titles_its_top_edge() {
        let rows = drawn(16, 3, "Bots 2", false);
        assert_eq!(rows[0], "╭─ Bots 2 ─────╮");
        assert_eq!(rows[1], "│              │");
        assert_eq!(rows[2], "╰──────────────╯");
    }

    /// A title too long for the edge is cut with the ellipsis, and the ASCII frame draws stand-ins.
    #[test]
    fn a_long_title_is_cut_and_ascii_draws_stand_ins() {
        let rows = drawn(12, 2, "Activity and more", true);
        assert_eq!(rows[0], "+- Act... -+");
        assert_eq!(rows[1], "+----------+");
    }

    /// The ruled sheet draws no corner and no side: a plain rule above and below, the title in the
    /// pane's text column with a blank at each side.
    #[test]
    fn the_ruled_sheet_draws_plain_rules_with_no_corner_or_side() {
        let rows = drawn_on(&SHEET, 16, 3, "Bots 2", false);
        assert_eq!(rows[0], "─ Bots 2 ───────");
        assert_eq!(rows[1], "                ");
        assert_eq!(rows[2], "────────────────");
    }

    /// A ruled pane with no title keeps its top rule whole, and a long title is cut inside the
    /// text columns so the rule still shows at both ends.
    #[test]
    fn a_ruled_rule_stays_whole_without_a_title_and_cuts_a_long_one() {
        let rows = drawn_on(&SHEET, 12, 2, "", false);
        assert_eq!(rows[0], "────────────");
        let rows = drawn_on(&SHEET, 12, 2, "Activity and more", false);
        assert_eq!(rows[0], "─ Activi… ──");
    }
}
