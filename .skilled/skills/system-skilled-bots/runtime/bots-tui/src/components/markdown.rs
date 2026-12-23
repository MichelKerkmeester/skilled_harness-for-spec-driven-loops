// ───────────────────────────────────────────────────────────────────
// MODULE: Markdown
// ───────────────────────────────────────────────────────────────────

//! One rendered line of a reply's markdown, each run in the role its meaning names.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::Span;

use crate::components::highlight::token_style;
use crate::style::look::Look;
use crate::style::sheet::THOUGHT_BULLET;
use crate::text::markdown::{Mark, MdLine};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The spans of one rendered line, left to right.
///
/// A list item's mark draws the sheet's glyph in place of the marker the reply typed, so no
/// asterisk or hyphen of the source reaches the cell. Every glyph is one cell, so the line keeps
/// the width the wrap measured.
///
/// A fenced block's runs draw in the colour of their kind of code while `highlight` holds, and
/// all in the block's one plain look otherwise.
pub fn md_spans(look: &Look, line: &MdLine, highlight: bool) -> Vec<Span<'static>> {
    line.segs
        .iter()
        .map(|seg| match seg.mark {
            Mark::Plain => Span::styled(seg.text.clone(), look.role(|roles| roles.turn_text)),
            Mark::Bold => Span::styled(seg.text.clone(), look.role(|roles| roles.md_bold)),
            Mark::Italic => Span::styled(seg.text.clone(), look.role(|roles| roles.md_italic)),
            Mark::Code => Span::styled(seg.text.clone(), look.role(|roles| roles.md_code)),
            Mark::Heading => Span::styled(seg.text.clone(), look.role(|roles| roles.md_heading)),
            Mark::Bullet => Span::styled(
                look.glyph(|glyphs| glyphs.list_bullet),
                look.role(|roles| roles.md_bullet),
            ),
            Mark::Block(token) if highlight => {
                Span::styled(seg.text.clone(), token_style(look, token))
            }
            Mark::Block(_) => Span::styled(seg.text.clone(), look.role(|roles| roles.md_block)),
            Mark::QuoteBar => Span::styled(
                look.glyph(|glyphs| glyphs.quote_bar),
                look.role(|roles| roles.md_bullet),
            ),
            Mark::Rule => Span::styled(
                look.glyph(|glyphs| glyphs.rule)
                    .repeat(seg.text.chars().count()),
                look.role(|roles| roles.divider),
            ),
            Mark::TaskDone => Span::styled(
                look.glyph(|glyphs| glyphs.done),
                look.role(|roles| roles.mark_done),
            ),
            Mark::TaskOpen => Span::styled(
                look.glyph(|glyphs| glyphs.idle),
                look.role(|roles| roles.row_meta),
            ),
        })
        .collect()
}

/// The spans of one rendered line of a bot's thinking: the same marks, all of them quiet and
/// italic, so a thought never reads as speech.
pub fn thought_spans(look: &Look, line: &MdLine) -> Vec<Span<'static>> {
    let quiet = look
        .role(|roles| roles.hint)
        .patch(look.role(|roles| roles.code_comment));
    let mut spans = md_spans(look, line, false);
    let reply = look.glyph(|glyphs| glyphs.list_bullet);
    let own = look.glyph(|_| THOUGHT_BULLET);
    for span in &mut spans {
        if span.content.as_ref() == reply {
            span.content = own.into();
        }
        span.style = span.style.patch(quiet);
    }
    spans
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;
    use crate::text::markdown::render;

    /// The drawn text of a line, every span joined.
    fn drawn(look: &Look, line: &MdLine) -> String {
        md_spans(look, line, true)
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    /// A list item draws the sheet's mark, and its ASCII stand-in under `--ascii`, never the
    /// asterisk the reply typed.
    #[test]
    fn tx_04_a_list_item_draws_the_sheet_mark() {
        let lines = render("* first", 40);
        let unicode = Look::new(&SHEET, Tier::C16, false, false);
        let ascii = Look::new(&SHEET, Tier::C16, false, true);
        assert_eq!(drawn(&unicode, &lines[0]), "\u{25e6} first");
        assert_eq!(drawn(&ascii, &lines[0]), "- first");
    }

    /// The style of every drawn character of a render, row after row, so a case reads the colour a
    /// character keeps across a wrap.
    fn styles_per_char(look: &Look, lines: &[MdLine]) -> Vec<(char, ratatui::style::Style)> {
        let mut out = Vec::new();
        for line in lines {
            for span in md_spans(look, line, true) {
                for c in span.content.chars() {
                    out.push((c, span.style));
                }
            }
        }
        out
    }

    /// A code line the pane wraps keeps each character's colour on the next row: a split string
    /// stays a string, the text after it stays plain and a split comment stays a comment. A
    /// wrapped diff line keeps its removed colour on every row.
    #[test]
    fn tx_19_a_wrapped_code_line_keeps_its_colours_on_the_next_row() {
        use crate::text::highlight::{tokens, Lang, Token};
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let source = "let message = \"a long string literal that wraps past the pane\"; // and a trailing comment that wraps too";
        let lines = render(&format!("```rust\n{source}\n```"), 40);
        assert!(lines.len() > 2, "the line wraps");
        let mut want = Vec::new();
        for (run, token) in tokens(Lang::Rust, source) {
            let style = match token {
                Token::Str => look.role(|roles| roles.code_string),
                Token::Comment => look.role(|roles| roles.code_comment),
                Token::Keyword => look.role(|roles| roles.code_keyword),
                _ => look.role(|roles| roles.md_block),
            };
            for c in run.chars() {
                want.push((c, style));
            }
        }
        assert_eq!(styles_per_char(&look, &lines), want);

        let diff = render(
            "```diff\n-removed line that runs well past the width of the pane\n```",
            20,
        );
        assert!(diff.len() > 1, "the diff line wraps");
        let removed = look.role(|roles| roles.code_removed);
        for (c, style) in styles_per_char(&look, &diff) {
            assert_eq!(style, removed, "{c:?} lost the removed colour");
        }
    }

    /// A thought keeps the weight of its bold words and draws every word quiet and italic.
    #[test]
    fn a_thought_is_quiet_and_italic() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let line = &render("**b** plain `c`", 40)[0];
        let quiet = look.role(|roles| roles.hint).fg;
        let spans = thought_spans(&look, line);
        for span in &spans {
            assert_eq!(span.style.fg, quiet, "{span:?}");
            let weights = span.style.add_modifier;
            assert!(weights.contains(ratatui::style::Modifier::ITALIC));
        }
        let bold = ratatui::style::Modifier::BOLD;
        assert!(spans[0].style.add_modifier.contains(bold));
        assert!(!spans[1].style.add_modifier.contains(bold));
    }

    /// Bold, a heading and inline code each take their own role, and mono keeps the weights.
    #[test]
    fn tx_04_each_mark_takes_its_role() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let line = &render("**b** `c`", 40)[0];
        let spans = md_spans(&look, line, true);
        assert_eq!(spans[0].style, look.role(|roles| roles.md_bold));
        assert_eq!(spans[2].style, look.role(|roles| roles.md_code));
        let heading = &render("# Title", 40)[0];
        assert_eq!(
            md_spans(&look, heading, true)[0].style,
            look.role(|roles| roles.md_heading)
        );
        let mono = Look::new(&SHEET, Tier::C256, true, false);
        let style = md_spans(&mono, line, true)[0].style;
        assert_eq!(style.fg, None);
        assert!(style.add_modifier.contains(ratatui::style::Modifier::BOLD));
    }
}
