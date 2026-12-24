// ───────────────────────────────────────────────────────────────────
// MODULE: Text
// ───────────────────────────────────────────────────────────────────

//! Pure functions over strings: the sanitizers, the cut, the padding and the count.
//! Nothing here draws a cell, so a module can reach a helper without reaching the frame.

/// The age formatters.
pub mod age;
/// The words that differ between two versions of a line.
pub mod changed_words;
/// The draft's rows, its caret and the paste chips it stands in for.
pub mod draft;
/// The runs a fenced block's code splits into, by language.
pub mod highlight;
/// The markdown subset a reply draws as structure.
pub mod markdown;
/// Text from a bot drawn by name, so nothing in it can hide or pass for something else.
pub mod shown;
/// The one wording for what the page says about what it does not show.
pub mod words;

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use unicode_width::{UnicodeWidthChar, UnicodeWidthStr};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Replaces every control character and every bidirectional override with a question mark.
///
/// Runtime text passes through here before it is drawn, so a payload cannot move the cursor
/// or reorder a cell.
pub fn printable(text: &str) -> String {
    text.chars()
        .map(|c| {
            if c.is_control() || matches!(c, '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}') {
                '?'
            } else {
                c
            }
        })
        .collect()
}

/// Removes the characters a draft must not carry into a send, and counts what it removed.
///
/// A line feed is kept, so a multi-line draft still sends its lines. The zero-width joiner stays
/// because emoji are joined with it.
pub fn strip_hidden(text: &str) -> (String, usize) {
    let mut kept = String::with_capacity(text.len());
    let mut removed = 0;
    for c in text.chars() {
        let hidden = (c.is_control() && c != '\n')
            || matches!(c, '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
            || matches!(c, '\u{200b}' | '\u{200c}' | '\u{2060}' | '\u{feff}')
            || matches!(c, '\u{e0000}'..='\u{e007f}');
        if hidden {
            removed += 1;
        } else {
            kept.push(c);
        }
    }
    (kept, removed)
}

/// The text a terminal would show of what a tool printed, made safe to draw.
///
/// Whole escape sequences leave, so a color code leaves no letters behind. A line that rewrote
/// itself with a carriage return keeps its last writing, a tab becomes four spaces and every other
/// control or format character leaves. The line feeds stay, so a line keeps its number.
pub fn plain_output(text: &str) -> String {
    let bare = without_sequences(text);
    let mut shown = String::with_capacity(bare.len());
    for (at, line) in bare.split('\n').enumerate() {
        if at > 0 {
            shown.push('\n');
        }
        let line = line.trim_end_matches('\r');
        let last = line.rsplit('\r').next().unwrap_or(line);
        for c in last.chars() {
            if c == '\t' {
                shown.push_str("    ");
            } else if !(c.is_control() || format_char(c) || matches!(c, '\u{2028}' | '\u{2029}')) {
                shown.push(c);
            }
        }
    }
    shown
}

/// Text without its terminal escape sequences.
///
/// A sequence that never ends stops at the line feed, so it hides one line and not the rest.
fn without_sequences(text: &str) -> String {
    let mut kept = String::with_capacity(text.len());
    let mut chars = text.chars().peekable();
    while let Some(c) = chars.next() {
        // The two-character form of an opener is read as its one-character form.
        let opener = match (c, chars.peek()) {
            ('\u{1b}', Some('[')) => {
                chars.next();
                '\u{9b}'
            }
            ('\u{1b}', Some(']' | 'P' | '^' | '_' | 'X')) => {
                chars.next();
                '\u{9d}'
            }
            _ => c,
        };
        match opener {
            // A control sequence, such as a color: parameters, then one closing letter.
            '\u{9b}' => {
                while chars.next_if(|c| matches!(c, '0'..='?')).is_some() {}
                while chars.next_if(|c| matches!(c, ' '..='/')).is_some() {}
                chars.next_if(|c| matches!(c, '@'..='~'));
            }
            // A string, such as a link or a title. An escape that closes it is read as the next
            // sequence.
            '\u{90}' | '\u{98}' | '\u{9d}' | '\u{9e}' | '\u{9f}' => {
                while chars
                    .next_if(|c| !matches!(c, '\n' | '\u{7}' | '\u{1b}' | '\u{9c}'))
                    .is_some()
                {}
                chars.next_if(|c| matches!(c, '\u{7}' | '\u{9c}'));
            }
            '\u{1b}' => {
                while chars.next_if(|c| matches!(c, ' '..='/')).is_some() {}
                chars.next_if(|c| matches!(c, '0'..='~'));
            }
            _ => kept.push(c),
        }
    }
    kept
}

/// Cuts text to a display width, marking the cut with the ellipsis the caller draws.
///
/// The walk stops at the first character that does not fit, so a double-width character is
/// never split across two cells and a combining mark is dropped with the base it modifies.
pub fn clip(text: &str, width: usize, ellipsis: &str) -> String {
    if UnicodeWidthStr::width(text) <= width {
        return text.to_string();
    }
    let ellipsis_width = UnicodeWidthStr::width(ellipsis);
    if width < ellipsis_width {
        return ellipsis.chars().take(width).collect();
    }
    let budget = width - ellipsis_width;
    let mut drawn = String::new();
    let mut used: usize = 0;
    for c in text.chars() {
        let step = UnicodeWidthChar::width(c).unwrap_or(0);
        if used.saturating_add(step) > budget {
            break;
        }
        drawn.push(c);
        used += step;
    }
    drawn.push_str(ellipsis);
    drawn
}

/// Cuts text to a display width after the last whole word that fits, marking the cut with the
/// ellipsis, so a cut line never ends inside a word or on a blank before the ellipsis.
///
/// A word wider than half the room reads as a token, such as a long id, whose head tells more
/// than a line that drops it whole; that word, and text with no blank before the cut, falls back
/// to the character cut `clip` makes.
pub fn clip_words(text: &str, width: usize, ellipsis: &str) -> String {
    let cut = clip(text, width, ellipsis);
    if cut == text {
        return cut;
    }
    let Some(kept) = cut.strip_suffix(ellipsis) else {
        return cut;
    };
    // `kept` is a prefix of `text`, so its length is a character boundary of `text`.
    let rest = &text[kept.len()..];
    if rest.starts_with(char::is_whitespace) {
        return format!("{}{ellipsis}", kept.trim_end());
    }
    let word_start = kept.rfind(char::is_whitespace).map_or(0, |blank| {
        blank + kept[blank..].chars().next().map_or(0, char::len_utf8)
    });
    let word_end = kept.len() + rest.find(char::is_whitespace).unwrap_or(rest.len());
    let room = width.saturating_sub(UnicodeWidthStr::width(ellipsis));
    let token = UnicodeWidthStr::width(&text[word_start..word_end]) > room / 2;
    let whole_words = kept[..word_start].trim_end();
    let kept = match whole_words.is_empty() || token {
        true => kept.trim_end(),
        false => whole_words,
    };
    format!("{kept}{ellipsis}")
}

/// Pads text with spaces to a display width, always adding at least one.
pub fn pad(text: &str, width: usize) -> String {
    let mut out = String::from(text);
    let fill = width.saturating_sub(UnicodeWidthStr::width(text)).max(1);
    out.push_str(&" ".repeat(fill));
    out
}

/// A count with its singular or plural noun.
pub fn count(n: usize, one: &str, many: &str) -> String {
    if n == 1 {
        format!("1 {one}")
    } else {
        format!("{n} {many}")
    }
}

/// The tail of a text that fits a display width, so the newest typed character stays on screen.
pub fn tail(text: &str, width: usize) -> String {
    let mut used = 0usize;
    let mut kept: Vec<char> = Vec::new();
    for c in text.chars().rev() {
        let step = UnicodeWidthChar::width(c).unwrap_or(0);
        if used.saturating_add(step) > width {
            break;
        }
        used += step;
        kept.push(c);
    }
    kept.iter().rev().collect()
}

/// The tail of a line that fits a display width, so the end of a long line stays in view.
pub fn tail_within(text: &str, width: usize) -> String {
    if UnicodeWidthStr::width(text) <= width {
        return text.to_string();
    }
    let mut kept: Vec<char> = Vec::new();
    let mut used: usize = 0;
    for c in text.chars().rev() {
        let step = UnicodeWidthChar::width(c).unwrap_or(0);
        if used.saturating_add(step) > width {
            break;
        }
        used += step;
        kept.push(c);
    }
    kept.iter().rev().collect()
}

/// Wraps one line at a display width, breaking at the last space that fits and never splitting a wide cell.
///
/// A word wider than the line breaks after its last `/` that fits, else by character; a name
/// between slashes that is wider than the line may also break after a `-`.
pub fn wrap(text: &str, width: usize) -> Vec<String> {
    wrap_joined(text, width)
        .into_iter()
        .map(|(line, _)| line)
        .collect()
}

/// The app's own words in rows of `width` cells, where a word may end right at the edge. `wrap`
/// moves such a word to the next row, because it counts the blank behind it. A word wider than
/// a row breaks as it does there.
pub(crate) fn wrap_words(text: &str, width: usize) -> Vec<String> {
    let mut rows = Vec::new();
    let mut row = String::new();
    for word in text.split(' ') {
        if !row.is_empty() {
            if UnicodeWidthStr::width(row.as_str()) + 1 + UnicodeWidthStr::width(word) <= width {
                row.push(' ');
                row.push_str(word);
                continue;
            }
            rows.push(std::mem::take(&mut row));
        }
        let mut parts = wrap(word, width);
        row = parts.pop().unwrap_or_default();
        rows.extend(parts);
    }
    rows.push(row);
    rows
}

/// The lines `wrap` gives, each with how it joins the line above it.
pub(crate) fn wrap_joined(text: &str, width: usize) -> Vec<(String, crate::text::markdown::Join)> {
    use crate::text::markdown::Join;
    let (breaks, ends) = wide_words(text, width);
    let mut lines = Vec::new();
    let mut line = String::new();
    let mut used = 0;
    let mut join = Join::Line;
    // The length of `line` up to the last place inside a wide word where it may break.
    let mut mark = None;
    for (at, c) in text.char_indices() {
        let step = UnicodeWidthChar::width(c).unwrap_or(0);
        // A word that ends at the edge fills its line, and a single space after it is the break.
        let single = !line.ends_with(' ') && !text[at + c.len_utf8()..].starts_with(' ');
        let whole = single || ends.binary_search(&at).is_ok();
        if c == ' ' && used + step > width && !line.is_empty() && whole {
            lines.push((std::mem::take(&mut line), join));
            join = Join::Space;
            used = 0;
            mark = None;
            continue;
        }
        while used + step > width && !line.is_empty() {
            let space = line.rfind(' ');
            match (mark.take().filter(|&m| space.is_none_or(|s| m > s)), space) {
                (Some(m), _) => {
                    let rest = line.split_off(m);
                    lines.push((std::mem::replace(&mut line, rest), join));
                    join = Join::Cut;
                }
                (None, Some(space)) => {
                    // The space is dropped and the rest of the line carries over to the next one.
                    let rest = line[space + 1..].to_string();
                    line.truncate(space);
                    lines.push((std::mem::replace(&mut line, rest), join));
                    join = Join::Space;
                }
                (None, None) => {
                    lines.push((std::mem::take(&mut line), join));
                    join = Join::Cut;
                }
            }
            used = UnicodeWidthStr::width(line.as_str());
        }
        line.push(c);
        used += step;
        if breaks.binary_search(&(at + c.len_utf8())).is_ok() {
            mark = Some(line.len());
        }
    }
    lines.push((line, join));
    count_blanks(text, &mut lines);
    lines
}

/// Sets each continued line's join to the blanks `text` holds before it, because a copy drops the
/// blanks at both ends of a row.
fn count_blanks(text: &str, lines: &mut [(String, crate::text::markdown::Join)]) {
    use crate::text::markdown::Join;
    let mut end = 0;
    for (line, join) in lines {
        let words = line.trim_matches(' ');
        let gap = text[end..].find(words).unwrap_or(0);
        if *join != Join::Line {
            *join = match gap {
                _ if words.is_empty() => Join::Cut,
                0 => Join::Cut,
                1 => Join::Space,
                _ => Join::Blank(u16::try_from(gap).unwrap_or(u16::MAX)),
            };
        }
        end += gap + words.len();
    }
}

/// For each word wider than the line: the byte offsets it may break after, and where it ends.
///
/// A path breaks after a slash, so its names stay whole. Only a name that is itself wider than
/// the line also breaks after a hyphen. Both lists rise, so they can be searched.
fn wide_words(text: &str, width: usize) -> (Vec<usize>, Vec<usize>) {
    let mut breaks = Vec::new();
    let mut ends = Vec::new();
    let mut start = 0;
    for word in text.split(' ') {
        let end = start + word.len();
        if UnicodeWidthStr::width(word) > width {
            let mut at = start;
            for name in word.split_inclusive('/') {
                if UnicodeWidthStr::width(name) > width {
                    breaks.extend(name.match_indices('-').map(|(dash, _)| at + dash + 1));
                }
                at += name.len();
                // A slash that opens the word would stand alone on its line.
                if name.ends_with('/') && at > start + 1 {
                    breaks.push(at);
                }
            }
            ends.push(end);
        }
        start = end + 1;
    }
    (breaks, ends)
}

/// The most characters a title keeps before it is drawn, so a payload of any length costs one cut.
pub const TITLE_MAX_CHARS: usize = 320;

/// Whether a character is a format character a title must not carry: the bidirectional marks,
/// overrides and isolates, the zero-width space and word joiner, the byte-order mark, the soft
/// hyphen, the invisible operators and the tag characters. The zero-width joiner and non-joiner
/// stay, because emoji sequences and some scripts are built with them.
fn format_char(c: char) -> bool {
    matches!(
        c,
        '\u{ad}'
            | '\u{600}'..='\u{605}'
            | '\u{61c}'
            | '\u{6dd}'
            | '\u{70f}'
            | '\u{180e}'
            | '\u{200b}'
            | '\u{200e}'..='\u{200f}'
            | '\u{202a}'..='\u{202e}'
            | '\u{2060}'..='\u{2064}'
            | '\u{2066}'..='\u{206f}'
            | '\u{feff}'
            | '\u{fff9}'..='\u{fffb}'
            | '\u{e0000}'..='\u{e007f}'
    )
}

/// A conversation title made safe to draw, absent when nothing printable is left.
///
/// A title is runtime text the screen did not write, so it is cleaned again here: every control
/// character becomes a space, every format character leaves, runs of white space become one space
/// and the ends are trimmed. At most `TITLE_MAX_CHARS` characters are kept, and the drawing site
/// cuts the rest to its width by display cells.
pub fn title_line(text: &str) -> Option<String> {
    let mut line = String::new();
    // The characters kept so far, counted as they are pushed so the cut costs one pass.
    let mut kept = 0;
    let mut blank = false;
    for c in text.chars() {
        if format_char(c) {
            continue;
        }
        if c.is_control() || c.is_whitespace() {
            blank = !line.is_empty();
            continue;
        }
        if kept >= TITLE_MAX_CHARS {
            break;
        }
        if blank {
            line.push(' ');
            kept += 1;
            blank = false;
        }
        line.push(c);
        kept += 1;
    }
    (!line.is_empty()).then_some(line)
}

/// The `http` and `https` links in one drawn row, as half-open ranges of char indexes.
///
/// Only those two schemes are links, so a payload cannot hand the terminal a target for another
/// scheme. A range ends at the first character a link cannot hold and leaves off the punctuation
/// a sentence adds to its end, so the drawn text keeps its full stop while the link does not.
pub fn web_links(text: &str) -> Vec<(usize, usize)> {
    let chars: Vec<char> = text.chars().collect();
    let mut links = Vec::new();
    let mut at = 0;
    while at < chars.len() {
        let opening = match scheme_len(&chars, at) {
            Some(len) if at == 0 || !chars[at - 1].is_ascii_alphanumeric() => len,
            _ => {
                at += 1;
                continue;
            }
        };
        let body = at + opening;
        let mut end = body;
        while end < chars.len() && link_char(chars[end]) {
            end += 1;
        }
        let mut stop = end;
        while stop > body && matches!(chars[stop - 1], '.' | ',' | ';' | ':' | '!' | '?') {
            stop -= 1;
        }
        if stop > body && chars[stop - 1] == ')' && !chars[at..stop].contains(&'(') {
            stop -= 1;
        }
        if stop > body {
            links.push((at, stop));
        }
        at = end.max(at + 1);
    }
    links
}

/// The width in chars of the scheme that opens a link at `at`, absent when none does.
fn scheme_len(chars: &[char], at: usize) -> Option<usize> {
    ["https://", "http://"].into_iter().find_map(|scheme| {
        let len = scheme.chars().count();
        let run = chars.get(at..at + len)?;
        let same = scheme
            .chars()
            .zip(run)
            .all(|(want, got)| want.eq_ignore_ascii_case(got));
        same.then_some(len)
    })
}

/// Whether a character may sit inside a link: ASCII graphic, minus the ones that close a word in
/// markdown or in shell text.
fn link_char(c: char) -> bool {
    c.is_ascii_graphic()
        && !matches!(
            c,
            '<' | '>' | '"' | '\'' | '`' | '{' | '}' | '|' | '\\' | '^'
        )
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    /// A path wider than its line breaks after a slash, a name wider than a line after a hyphen,
    /// and the parts joined again are the path.
    #[test]
    fn a_long_path_breaks_at_a_slash() {
        use crate::text::markdown::Join;
        let join = |rows: &[(String, Join)]| {
            rows.iter()
                .map(|(line, join)| match join {
                    Join::Space => format!(" {line}"),
                    _ => line.clone(),
                })
                .collect::<String>()
        };
        for (text, width, want) in [
            // The path starts on the line it is met on, and a name that fits a line stays whole.
            (
                "see src/payments/providers/handler.ts now",
                16,
                &["see src/", "payments/", "providers/", "handler.ts now"][..],
            ),
            // A name wider than a line breaks at its hyphens.
            (
                "at specs/014-guest-checkout-address/spec.md",
                14,
                &[
                    "at specs/014-",
                    "guest-",
                    "checkout-",
                    "address/",
                    "spec.md",
                ][..],
            ),
            // With neither mark in reach the name is cut by character.
            ("a/abcdefghij", 4, &["a/", "abcd", "efgh", "ij"][..]),
            // A line filled to its edge by the end of a path keeps it, and the space is dropped.
            ("ab/cdef/ghij go", 7, &["ab/", "cdef/", "ghij go"][..]),
            ("ab/cdefgh go", 6, &["ab/", "cdefgh", "go"][..]),
            // A word that fits a line moves down whole.
            ("open a/b-c", 6, &["open", "a/b-c"][..]),
        ] {
            let rows = wrap_joined(text, width);
            assert_eq!(wrap(text, width), want, "{text:?} at {width}");
            assert_eq!(join(&rows), text, "{text:?} at {width}");
        }
    }

    /// Control characters and bidirectional overrides become question marks, the rest stays.
    #[test]
    fn printable_replaces_control_characters() {
        assert_eq!(printable("bots: bad\u{1b}[2Jvalue"), "bots: bad?[2Jvalue");
        assert_eq!(printable("a\nb\rc\td"), "a?b?c?d");
        assert_eq!(printable("x\u{202e}y\u{2066}z"), "x?y?z");
        assert_eq!(printable("caf\u{e9} \u{2713}"), "caf\u{e9} \u{2713}");
    }

    /// Tool output draws as the words a terminal would show, and nothing in it can steer the
    /// terminal or turn a cell around.
    #[test]
    fn plain_output_keeps_only_what_a_terminal_would_show() {
        for (printed, shown) in [
            ("\u{1b}[1;31merror\u{1b}[0m \u{9b}2Kline", "error line"),
            ("10%\r55%\r100%\r\nnext\r\n", "100%\nnext\n"),
            ("a\tb", "a    b"),
            (
                "\u{1b}]8;;https://x.invalid\u{1b}\\link\u{1b}]8;;\u{7} end",
                "link end",
            ),
            ("abc\u{202e}def\u{0}\u{7}\u{2028}", "abcdef"),
            // A sequence with no end hides its own line alone.
            ("a\u{1b}]0;title\nnext\u{1b}[3", "a\nnext"),
        ] {
            assert_eq!(plain_output(printed), shown, "{printed:?}");
        }
    }

    /// A draft loses the hidden characters and keeps the line feed and the zero-width joiner.
    #[test]
    fn strip_hidden_removes_the_hidden_characters() {
        assert_eq!(strip_hidden("hi\u{200b}there"), ("hithere".to_string(), 1));
        assert_eq!(
            strip_hidden("a\u{200c}b\u{2060}c\u{feff}d"),
            ("abcd".to_string(), 3)
        );
        assert_eq!(strip_hidden("x\u{202e}y\u{2066}z"), ("xyz".to_string(), 2));
        assert_eq!(
            strip_hidden("t\u{e0001}u\u{e007f}v"),
            ("tuv".to_string(), 2)
        );
        assert_eq!(strip_hidden("a\u{1}b\tc\rd"), ("abcd".to_string(), 3));
        assert_eq!(strip_hidden("one\ntwo"), ("one\ntwo".to_string(), 0));
        assert_eq!(strip_hidden("a\u{200d}b"), ("a\u{200d}b".to_string(), 0));
        assert_eq!(strip_hidden(""), (String::new(), 0));
    }

    /// A word cut keeps whole words before the ellipsis, and cuts a long token at a character.
    #[test]
    fn clips_after_the_last_whole_word() {
        let ellipsis = "\u{2026}";
        assert_eq!(clip_words("hello world", 11, ellipsis), "hello world");
        assert_eq!(
            clip_words("say hi to the world", 15, ellipsis),
            "say hi to the\u{2026}"
        );
        assert_eq!(
            clip_words("say hi to the world", 14, ellipsis),
            "say hi to the\u{2026}"
        );
        assert_eq!(clip_words("abcdefghijkl", 6, ellipsis), "abcde\u{2026}");
        // A word wider than half the room is a token whose head is kept rather than dropped.
        assert_eq!(
            clip_words("go -- abcdefghijkl", 9, ellipsis),
            "go -- ab\u{2026}"
        );
        assert_eq!(clip_words("hello", 0, ellipsis), "");
    }

    /// A clipped string keeps its text when it fits and never draws wider than its width.
    #[test]
    fn clips_by_display_width() {
        let ellipsis = "\u{2026}";
        let dots = "...";
        assert_eq!(clip("hello", 5, ellipsis), "hello");
        assert_eq!(clip("hello", 9, dots), "hello");

        assert_eq!(clip("hello world", 8, ellipsis), "hello w\u{2026}");
        assert_eq!(clip("hello world", 8, dots), "hello...");

        // A double-width character is dropped whole rather than split across two cells.
        assert_eq!(
            clip(
                "\u{65e5}\u{672c}\u{8a9e}\u{30c6}\u{30ad}\u{30b9}\u{30c8}",
                7,
                ellipsis
            ),
            "\u{65e5}\u{672c}\u{8a9e}\u{2026}"
        );
        assert_eq!(
            clip(
                "\u{65e5}\u{672c}\u{8a9e}\u{30c6}\u{30ad}\u{30b9}\u{30c8}",
                6,
                ellipsis
            ),
            "\u{65e5}\u{672c}\u{2026}"
        );
        assert_eq!(clip("ab\u{1f680}cd", 4, ellipsis), "ab\u{2026}");

        // A combining mark stays with the base character it modifies.
        assert_eq!(
            clip("e\u{301}e\u{301}e\u{301}xyz", 3, ellipsis),
            "e\u{301}e\u{301}\u{2026}"
        );

        assert_eq!(clip("hello", 0, ellipsis), "");
        assert_eq!(clip("hello world", 2, dots), "..");

        for width in 0..=12 {
            for text in [
                "hello world",
                "\u{65e5}\u{672c}\u{8a9e}\u{30c6}\u{30ad}\u{30b9}\u{30c8}",
                "ab\u{1f680}cd",
                "e\u{301}e\u{301}e\u{301}xyz",
            ] {
                for end in [ellipsis, dots] {
                    let drawn = clip(text, width, end);
                    assert!(
                        UnicodeWidthStr::width(drawn.as_str()) <= width,
                        "{text:?} at {width} with {end:?} drew {drawn:?}"
                    );
                }
            }
        }
    }

    /// Only `http` and `https` links are found, as char ranges that leave the sentence's own
    /// punctuation outside the link.
    #[test]
    fn web_links_find_http_and_https_only() {
        let rows: [(&str, &[(usize, usize)]); 13] = [
            ("see https://example.com/a?b=1.", &[(4, 29)]),
            ("http://x.y", &[(0, 10)]),
            ("HTTPS://EXAMPLE.COM", &[(0, 19)]),
            ("javascript:alert(1)", &[]),
            ("file:///etc/passwd", &[]),
            ("data:text/html,hi", &[]),
            ("xhttps://a.b", &[]),
            ("https://", &[]),
            ("(https://a.b/c)", &[(1, 14)]),
            ("https://a.b/c_(d)", &[(0, 17)]),
            ("two https://a.b and http://c.d", &[(4, 15), (20, 30)]),
            ("https://a.b\u{1b}]8;;evil", &[(0, 11)]),
            ("caf\u{e9} https://a.b", &[(5, 16)]),
        ];
        for (text, want) in rows {
            assert_eq!(web_links(text), want, "{text:?}");
        }
    }
}
