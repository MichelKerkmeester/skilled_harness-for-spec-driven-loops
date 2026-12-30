// ───────────────────────────────────────────────────────────────────
// MODULE: Scroll Marker
// ───────────────────────────────────────────────────────────────────

//! The markers a transcript draws: the count of lines hidden above a scrolled window, the count
//! hidden below it, and the lines of a turn too tall for the window left below its last row, each
//! naming the key that reaches what it hides.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::Line;
use unicode_width::UnicodeWidthStr;

use crate::style::look::Look;
use crate::text::count;
use crate::text::words;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The marker for the messages below a scrolled window, shortened to the longest form that fits.
///
/// The full form names the count and the key that returns to the bottom. A frame too narrow for it
/// drops the noun and then the key, so the marker never wraps and never ends mid-word.
pub fn newer_marker(n: usize, width: usize, look: &Look) -> String {
    let down = look.glyph(|glyphs| glyphs.arrow_down);
    let separator = look.glyph(|glyphs| glyphs.separator);
    // The marker is the button that jumps to the bottom, so it says so, and a scroll inside the
    // newest message's own lines, with no message below, still offers the jump.
    let forms = if n == 0 {
        vec![
            format!("  {down} Jump to bottom {separator} End"),
            format!("  {down} Jump to bottom"),
        ]
    } else {
        vec![
            format!(
                "  {down} {} {separator} Jump to bottom {separator} End",
                count(n, "newer message", "newer messages")
            ),
            format!("  {down} {n} newer {separator} Jump to bottom"),
            format!("  {down} Jump to bottom"),
        ]
    };
    forms
        .into_iter()
        .find(|form| UnicodeWidthStr::width(form.as_str()) <= width)
        .unwrap_or_else(|| format!("  {down}"))
}

/// The same marker under the talk, which stands one cell in like the marks of its rows.
pub fn talk_below_line(lines: usize, width: usize, look: &Look) -> Line<'static> {
    counted_below(" ", lines, width, look)
}

fn counted_below(lead: &str, lines: usize, width: usize, look: &Look) -> Line<'static> {
    let down = look.glyph(|glyphs| glyphs.arrow_down);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let counted = count(lines, "line below", "lines below");
    let forms = [
        format!("{lead}{down} {counted} {separator} PgDn"),
        format!("{lead}{down} {counted}"),
        format!("{lead}{down} {lines} below"),
        format!("{lead}{down} {lines}"),
    ];
    let text = forms
        .into_iter()
        .find(|form| UnicodeWidthStr::width(form.as_str()) <= width)
        .unwrap_or_else(|| format!("{lead}{down}"));
    Line::styled(text, look.role(|roles| roles.row_meta))
}

/// The chip counting the display lines above a window, with the key that pages up to them,
/// shortened to the longest form that fits. A frame too narrow for the full form drops the key and
/// then the noun, so the chip never wraps and never ends mid-word.
///
/// The chip counts display lines rather than messages, because one notch of the scroll moves the
/// window by one line, so the count says how far up the conversation's start still is.
pub fn earlier_line(lines: usize, width: usize, look: &Look) -> Line<'static> {
    let up = look.glyph(|glyphs| glyphs.arrow_up);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let counted = words::lines_above(lines);
    let forms = [
        format!(" {up} {counted} {separator} PgUp"),
        format!(" {up} {counted}"),
        format!(" {up} {lines}"),
    ];
    let text = forms
        .into_iter()
        .find(|form| UnicodeWidthStr::width(form.as_str()) <= width)
        .unwrap_or_else(|| format!(" {up}"));
    Line::styled(text, look.role(|roles| roles.row_meta))
}

/// The line naming the messages below the scrolled window, drawn from the marker itself.
pub fn newer_line(n: usize, width: usize, look: &Look) -> Line<'static> {
    Line::styled(
        newer_marker(n, width, look),
        look.role(|roles| roles.row_meta),
    )
}

/// The quiet line under a turn too tall for the window: how many of its lines are below and the
/// command that reads the transcript whole, shortened to the longest form that fits.
///
/// `read_all` says whether that command acts here. An open question holds the keys and binds it to
/// nothing, so the line then gives the count alone.
pub fn below_line(n: usize, width: usize, look: &Look, read_all: bool) -> Line<'static> {
    let down = look.glyph(|glyphs| glyphs.arrow_down);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let lines = count(n, "more line", "more lines");
    let mut forms = Vec::new();
    if read_all {
        forms.push(format!("  {down} {lines} {separator} /transcript read all"));
        forms.push(format!("  {down} {lines} {separator} /transcript"));
    } else {
        forms.push(format!("  {down} {lines}"));
    }
    forms.push(format!("  {down} {n} more"));
    let text = forms
        .into_iter()
        .find(|form| UnicodeWidthStr::width(form.as_str()) <= width)
        .unwrap_or_else(|| format!("  {down}"));
    Line::styled(text, look.role(|roles| roles.row_meta))
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    /// The words of one drawn line.
    fn words(line: &Line<'static>) -> String {
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    /// The chip above a window counts the lines above it, one line in the singular, names the key
    /// that pages up to them and gives way in whole steps.
    #[test]
    fn the_earlier_chip_counts_the_lines_above() {
        let look = Look::new(&SHEET, Tier::C16, false, false);
        for (lines, width, shown) in [
            (19, 80, " \u{2191} 19 lines above \u{b7} PgUp"),
            (1, 80, " \u{2191} 1 line above \u{b7} PgUp"),
            (19, 18, " \u{2191} 19 lines above"),
            (19, 6, " \u{2191} 19"),
            (19, 3, " \u{2191}"),
        ] {
            assert_eq!(words(&earlier_line(lines, width, &look)), shown);
        }
    }

    /// The marker under the talk counts the lines below it and gives way in whole steps.
    #[test]
    fn the_lines_below_marker_shortens_in_whole_steps() {
        let look = Look::new(&SHEET, Tier::C16, false, false);
        for (lines, width, shown) in [
            (13, 80, " \u{2193} 13 lines below \u{b7} PgDn"),
            (1, 80, " \u{2193} 1 line below \u{b7} PgDn"),
            (12, 23, " \u{2193} 12 lines below"),
            (12, 16, " \u{2193} 12 below"),
            (12, 8, " \u{2193} 12"),
            (12, 3, " \u{2193}"),
        ] {
            assert_eq!(words(&talk_below_line(lines, width, &look)), shown);
        }
    }

    /// The chip draws the one wording for the rows above, with its own arrow and key around the
    /// words.
    #[test]
    fn the_chip_draws_the_one_wording_for_rows_above() {
        let look = Look::new(&SHEET, Tier::C16, false, false);
        for lines in [1, 19] {
            let drawn = words(&earlier_line(lines, 80, &look));
            let one = crate::text::words::lines_above(lines);
            assert!(drawn.contains(&one), "{drawn}");
        }
    }

    /// The line under a cut turn names the command that reads it whole, and an open question,
    /// under which that command does nothing, gets the count alone.
    #[test]
    fn the_below_line_names_no_key_an_open_question_does_not_bind() {
        let look = Look::new(&SHEET, Tier::C16, false, false);
        assert_eq!(
            words(&below_line(5, 80, &look, true)),
            "  ↓ 5 more lines · /transcript read all"
        );
        // A narrow frame gives way by the same rule: the words drop first, then the command.
        assert_eq!(
            words(&below_line(5, 35, &look, true)),
            "  ↓ 5 more lines · /transcript"
        );
        assert_eq!(words(&below_line(5, 20, &look, true)), "  ↓ 5 more");
        assert_eq!(words(&below_line(5, 80, &look, false)), "  ↓ 5 more lines");
        assert_eq!(words(&below_line(1, 80, &look, false)), "  ↓ 1 more line");
        assert_eq!(words(&below_line(5, 10, &look, false)), "  ↓ 5 more");
    }
}
