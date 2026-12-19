// ───────────────────────────────────────────────────────────────────
// MODULE: Turn
// ───────────────────────────────────────────────────────────────────

//! One transcript turn: the mark and the text of its message.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::style::Style;
use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::clip_spans;
use crate::components::markdown::md_spans;
use crate::components::status_mark::{marker, state_color};
use crate::layout::chat::{TextLine, SPEAKER_COLUMN};
use crate::model::{Message, Role, RunState};
use crate::state::{bot_name, State};
use crate::style::look::Look;
use crate::text::age::local_clock;
use crate::text::{clip, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The head of a turn: the time in the muted ink in its own column, two spaces, then the speaker
/// — `You` for the operator, the bot's name otherwise — in bold primary ink. The operator's head
/// stands on the turn's band across the whole width, as its body does.
pub fn head_line(state: &State, look: &Look, index: usize, width: usize) -> Line<'static> {
    let Some(message) = state.chat.rows.messages.get(index) else {
        return Line::from("");
    };
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let time = look.role(|roles| roles.row_meta);
    let speaker = look.role(|roles| roles.turn_head);
    let who = match &message.role {
        Role::Human => "You".to_string(),
        Role::Bot => printable(&bot_name(state, &message.bot_id)),
        Role::Unknown(raw) => printable(raw),
    };
    let at = local_clock(&message.at, state.local_offset);
    let mut spans = vec![
        Span::styled(at, time),
        Span::styled("  ", time),
        Span::styled(who, speaker),
    ];
    if matches!(message.role, Role::Human) && look.banded(|roles| roles.turn_band) {
        // The operator's head stands on the band, so its inks take the band's fill and the row is
        // padded to the whole width, as the body rows are.
        let band = look.role(|roles| roles.turn_band);
        for span in &mut spans {
            span.style = band.patch(span.style);
        }
        let mut line = clip_spans(spans, width, ellipsis);
        let drawn = line.width();
        if drawn < width {
            line.spans
                .push(Span::styled(" ".repeat(width - drawn), band));
        }
        return line;
    }
    clip_spans(spans, width, ellipsis)
}

/// One line of a message's text, drawn as its turn draws it.
///
/// Operator turns leave the inset blank. Replies put their state mark in the same space
/// so the words of both turns start in the same column.
pub fn text_line(state: &State, look: &Look, text: &TextLine, width: usize) -> Line<'static> {
    let Some(message) = state.chat.rows.messages.get(text.index) else {
        return Line::from("");
    };
    match &message.role {
        Role::Human => human_line(text, look, width),
        Role::Bot | Role::Unknown(_) => {
            reply_line(message, look, text, width, !state.chat_view.highlight_off)
        }
    }
}

/// Keep the same inset on every line of the operator's turn.
fn human_line(text: &TextLine, look: &Look, width: usize) -> Line<'static> {
    bar_line(&text.line, look, width)
}

/// The operator's words stand on a full-width band where the look provides one, indented to the
/// speaker's column under the head.
fn bar_line(text: &str, look: &Look, width: usize) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let bar = look.glyph(|glyphs| glyphs.turn_mark);
    let banded = look.banded(|roles| roles.turn_band);
    let band = look.role(|roles| roles.turn_band);
    let mark = look.role(|roles| roles.turn_bar);
    let words = look.role(|roles| roles.turn_text);
    let (mark, words) = match banded {
        true => (band.patch(mark), words.patch(band)),
        false => (mark, words),
    };
    let mut line = clip_spans(
        vec![
            Span::styled(format!("{bar}{}", " ".repeat(SPEAKER_COLUMN - 1)), mark),
            Span::styled(printable(text), words),
        ],
        width,
        ellipsis,
    );
    if banded {
        let drawn = line.width();
        if drawn < width {
            line.spans
                .push(Span::styled(" ".repeat(width - drawn), band));
        }
    }
    line
}

/// One line of a refused send's text. It reads as the operator's own turn, because those are the
/// words they wrote; the line under it says the words never went out.
pub fn failed_text_line(text: &str, look: &Look, width: usize) -> Line<'static> {
    bar_line(text, look, width)
}

/// The line under a refused send: the failed mark and the reason on the left, where the text is
/// and the key that sends it again on the right, all in the error role. A narrow row drops where
/// the text is first, then the key, then cuts the reason.
pub fn failed_note_line(reason: &str, look: &Look, width: usize) -> Line<'static> {
    const KEY: &str = "Enter sends it again";
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let mark = look.glyph(|glyphs| glyphs.failed);
    let style = look.role(|roles| roles.turn_failed);
    let first = reason.lines().next().unwrap_or_default();
    let left = format!("  {mark} {}", printable(first));
    let left_width = UnicodeWidthStr::width(left.as_str());
    // The gap that keeps the reason and the key apart, so they never read as one sentence.
    const GAP: usize = 4;
    let full = format!("back in the input {separator} {KEY}");
    let hint = [full.as_str(), KEY]
        .into_iter()
        .find(|hint| left_width + GAP + UnicodeWidthStr::width(*hint) <= width);
    let Some(hint) = hint else {
        return Line::styled(clip(&left, width, ellipsis), style);
    };
    let pad = width - left_width - UnicodeWidthStr::width(hint);
    Line::from(vec![
        Span::styled(left, style),
        Span::styled(" ".repeat(pad), style),
        Span::styled(hint.to_string(), style),
    ])
}

/// One line of a bot reply, or of a role this build does not know, opening on its own mark hung
/// in the gap before the speaker's column, so the text starts in the same column as the
/// operator's words.
fn reply_line(
    message: &Message,
    look: &Look,
    text: &TextLine,
    width: usize,
    highlight: bool,
) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let body = look.role(|roles| roles.turn_text);
    // A run the operator stopped says who stopped it, in the muted ink, rather than the reason
    // word its record keeps.
    if text.first && is_stopped(message) {
        let mut spans = reply_lead(message, look, body);
        spans.push(Span::styled(
            "stopped by you",
            look.role(|roles| roles.row_meta),
        ));
        return clip_spans(spans, width, ellipsis);
    }
    // A reply with no text says so in the muted ink, so its mark never stands alone on the row.
    if text.first && message.text.trim().is_empty() {
        let mut spans = reply_lead(message, look, body);
        spans.push(Span::styled(
            "(empty reply)",
            look.role(|roles| roles.row_meta),
        ));
        return clip_spans(spans, width, ellipsis);
    }
    let Some(md) = &text.md else {
        let line = printable(&text.line);
        if !text.first {
            return Line::styled(
                clip(
                    &format!("{}{line}", " ".repeat(SPEAKER_COLUMN)),
                    width,
                    ellipsis,
                ),
                body,
            );
        }
        let mut spans = reply_lead(message, look, body);
        spans.push(Span::styled(line, body));
        return clip_spans(spans, width, ellipsis);
    };
    // A rendered line draws each run in its own role, at the same inset or the hang that keeps the
    // reply's column.
    let mut spans = if text.first {
        reply_lead(message, look, body)
    } else {
        vec![Span::styled(" ".repeat(SPEAKER_COLUMN), body)]
    };
    spans.extend(md_spans(look, md, highlight));
    clip_spans(spans, width, ellipsis)
}

/// The lead a reply's first line draws before its words: the state's mark hung in the gap before
/// the speaker's column where the reply carries one, and the plain inset where it does not, so
/// the words start on the speaker's column either way.
fn reply_lead(message: &Message, look: &Look, body: Style) -> Vec<Span<'static>> {
    let Some((mark, style)) = reply_mark(message, look) else {
        return vec![Span::styled(" ".repeat(SPEAKER_COLUMN), body)];
    };
    let mut spans = vec![Span::styled(" ".repeat(SPEAKER_COLUMN - 2), body)];
    spans.extend(mark_spans(mark, style, body));
    spans
}

/// The mark a reply opens on and the space after it. A mark on a chip keeps the chip to its own
/// cell, so the space after it stands on the surface under the reply like the text does.
fn mark_spans(mark: &'static str, style: Style, body: Style) -> Vec<Span<'static>> {
    if style.bg.is_some() && style.bg != body.bg {
        vec![Span::styled(mark, style), Span::styled(" ", body)]
    } else {
        vec![Span::styled(format!("{mark} "), style)]
    }
}

/// The reply the runtime appends for a run the operator stopped.
fn is_stopped(message: &Message) -> bool {
    message.role == Role::Bot && message.text.trim() == "failed: stopped-by-operator"
}

/// The mark a reply opens on and the ink it draws in, absent for a plain reply, which opens on no
/// mark at all: the stopped mark for a run the operator stopped, the failed mark for any other
/// text that begins `failed: `, standing on its chip where the look draws one, the needs-you mark
/// for one that begins `needs you: ` and a question mark for a role this build does not know.
fn reply_mark(message: &Message, look: &Look) -> Option<(&'static str, Style)> {
    let body = look.role(|roles| roles.turn_text);
    if matches!(message.role, Role::Unknown(_)) {
        return Some((look.glyph(|glyphs| glyphs.unknown), body));
    }
    if message.text.starts_with("needs you: ") {
        let state = RunState::NeedsYou;
        return Some((marker(&state, look), state_color(look, &state)));
    }
    if is_stopped(message) {
        let state = RunState::Stopped;
        return Some((marker(&state, look), state_color(look, &state)));
    }
    if message.text.starts_with("failed: ") {
        let state = RunState::Failed;
        return Some((marker(&state, look), state_color(look, &state)));
    }
    None
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::layout::chat::chat_text_lines;

    use crate::ids::BotId;
    use crate::model::{parse_utc, Transcript};
    use crate::state::{Remote, Size};
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    /// The fixture instant, and the instant a week before it.
    const NOW: &str = "2026-11-25T21:14:04.000Z";
    const WEEK_AGO: &str = "2026-11-18T21:14:04.000Z";

    /// One message the fixtures draw, sent at the given instant.
    fn message(role: Role, text: &str, at: &str) -> Message {
        let human = matches!(role, Role::Human);
        Message {
            bot_id: "hello".to_string(),
            role,
            text: text.to_string(),
            at: at.to_string(),
            by: if human { "ada" } else { "bot" }.to_string(),
            ..Message::default()
        }
    }

    /// A chat state whose transcript holds these messages, oldest first.
    fn state(messages: Vec<Message>) -> State {
        let mut state = State {
            now: parse_utc(NOW).expect("the fixture instant parses"),
            size: Size { cols: 80, rows: 24 },
            ..State::default()
        };
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat = Remote {
            rows: Transcript {
                messages,
                ..Transcript::default()
            },
            last_ok_at: Some(state.now),
            ..Remote::default()
        };
        state
    }

    /// One drawn text line of the message at this index, wrapped the way the transcript wraps it.
    fn text(state: &State, index: usize, width: usize) -> TextLine {
        let line = chat_text_lines(&state.chat.rows.messages[index].text, width)
            .into_iter()
            .next()
            .unwrap_or_default();
        TextLine {
            index,
            line,
            first: true,
            md: None,
            join: Default::default(),
        }
    }

    /// A wrapped line of the operator's turn stands at the same inset as its first line does, so
    /// the message reads as one block and its text keeps one column.
    #[test]
    fn every_line_of_your_turn_keeps_the_same_inset() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let state = state(vec![message(
            Role::Human,
            "what changed?\nand since when?",
            WEEK_AGO,
        )]);
        let wrapped = TextLine {
            index: 0,
            line: "and since when?".to_string(),
            first: false,
            md: None,
            join: Default::default(),
        };
        let line = text_line(&state, &look, &wrapped, 80);
        let words: String = line
            .spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect();
        assert_eq!(words.trim_end(), "       and since when?");
    }

    /// At the 16-colour tier, under mono and in ASCII no band draws on the dark page, so the inset
    /// stays blank and the text takes the plain ink.
    #[test]
    fn no_band_draws_where_the_look_shows_none() {
        let state = state(vec![message(Role::Human, "what changed?", WEEK_AGO)]);
        for (tier, mono, ascii, mark) in [
            (Tier::C16, false, false, " "),
            (Tier::C256, true, false, " "),
            (Tier::C256, false, true, " "),
        ] {
            let look = Look::new(&SHEET, tier, mono, ascii);
            let line = text_line(&state, &look, &text(&state, 0, 80), 80);
            assert_eq!(line.spans.len(), 2, "{tier:?} mono {mono} ascii {ascii}");
            let words: String = line
                .spans
                .iter()
                .map(|span| span.content.as_ref())
                .collect();
            assert_eq!(
                words,
                format!("{mark}      what changed?"),
                "{tier:?} mono {mono} ascii {ascii}"
            );
            assert_eq!(
                line.spans[1].style,
                look.role(|roles| roles.turn_text),
                "{tier:?} mono {mono} ascii {ascii}"
            );
        }
    }

    /// A plain reply opens on no mark, its words starting on the speaker's column like the
    /// operator's; a failed reply's mark stands on the failed chip where the look draws one, and a
    /// needs-you reply's mark carries that state's own ink, so the glyph and the word tell the
    /// states apart even where no chip draws.
    #[test]
    fn a_reply_opens_on_the_mark_its_state_names() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let plain = state(vec![message(Role::Bot, "Three merges landed.", WEEK_AGO)]);
        let line = text_line(&plain, &look, &text(&plain, 0, 80), 80);
        let words: String = line
            .spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect();
        assert_eq!(
            words,
            format!("{}Three merges landed.", " ".repeat(SPEAKER_COLUMN)),
            "a plain reply opens on the inset, no mark"
        );
        assert_eq!(line.spans[0].style, look.role(|roles| roles.turn_text));
        for (role, words, mark, style) in [
            (
                Role::Bot,
                "failed: environment",
                "\u{d7} ",
                state_color(&look, &RunState::Failed),
            ),
            (
                Role::Bot,
                "needs you: approve the release",
                "? ",
                look.role(|roles| roles.mark_needs_you),
            ),
            (
                Role::Unknown("system".to_string()),
                "the transcript was rewritten",
                "\u{25c7} ",
                look.role(|roles| roles.turn_text),
            ),
        ] {
            let state = state(vec![message(role, words, WEEK_AGO)]);
            let line = text_line(&state, &look, &text(&state, 0, 80), 80);
            // The mark hangs after the blank cells before the speaker's column; a mark on a chip
            // keeps the chip to its own cell, so its space is the next span.
            let lead: String = line.spans[1..line.spans.len().min(3)]
                .iter()
                .map(|span| span.content.as_ref())
                .collect::<String>()
                .chars()
                .take(mark.chars().count())
                .collect();
            assert_eq!(lead, mark, "for {words:?}");
            assert_eq!(line.spans[1].style, style, "for {words:?}");
        }
    }

    /// On the dark page the operator's turn opens on a blank inset and stands on the grey band
    /// across the whole width.
    #[test]
    fn the_operators_turn_stands_on_the_band_on_the_dark_page() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let state = state(vec![message(Role::Human, "what changed?", WEEK_AGO)]);
        let line = text_line(&state, &look, &text(&state, 0, 40), 40);
        let words: String = line
            .spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect();
        assert_eq!(words.trim_end(), "       what changed?");
        assert_eq!(line.width(), 40, "the band runs the whole width");
        let band = look.role(|roles| roles.turn_band).bg;
        assert!(band.is_some(), "the band holds a fill at truecolor");
        for span in &line.spans {
            assert_eq!(
                span.style.bg, band,
                "every cell of the turn stands on the band"
            );
        }
        assert_eq!(
            line.spans[0].style.fg,
            look.role(|roles| roles.turn_bar).fg,
            "the inset keeps the quiet ink"
        );
    }

    /// A run the operator stopped is no failure: its reply opens on the stopped mark in the
    /// stopped ink, never the failed one, and says who stopped it in place of the stop reason.
    #[test]
    fn a_stopped_reply_reads_stopped_by_you_and_is_not_red() {
        let state = state(vec![message(
            Role::Bot,
            "failed: stopped-by-operator",
            WEEK_AGO,
        )]);
        for tier in [Tier::Rgb, Tier::C256, Tier::C16] {
            let look = Look::new(&SHEET, tier, false, false);
            let line = text_line(&state, &look, &text(&state, 0, 80), 80);
            let drawn: String = line
                .spans
                .iter()
                .map(|span| span.content.as_ref())
                .collect();
            assert_eq!(
                drawn,
                format!("     {} stopped by you", marker(&RunState::Stopped, &look)),
                "{tier:?}"
            );
            assert_eq!(
                line.spans[1].style,
                state_color(&look, &RunState::Stopped),
                "{tier:?}"
            );
            assert_ne!(
                line.spans[1].style,
                state_color(&look, &RunState::Failed),
                "{tier:?}"
            );
        }
    }

    /// A failed reply's mark stands on the failed chip where the look draws one, so the failure
    /// reads as a chip on the mark rather than as a fill across the words under it.
    #[test]
    fn a_failed_reply_mark_takes_the_failed_chip() {
        let state = state(vec![message(
            Role::Bot,
            "failed: the cache key is gone",
            WEEK_AGO,
        )]);
        let filled = Look::new(&SHEET, Tier::Rgb, false, false);
        let line = text_line(&state, &filled, &text(&state, 0, 80), 80);
        assert_eq!(
            line.spans[1].style,
            state_color(&filled, &RunState::Failed),
            "the failed mark stands on its chip"
        );
        let bare = Look::new(&SHEET, Tier::C16, false, false);
        let line = text_line(&state, &bare, &text(&state, 0, 80), 80);
        assert_eq!(
            line.spans[1].style,
            state_color(&bare, &RunState::Failed),
            "the 16-colour tier draws no chip"
        );
    }

    /// A reply's second line hangs in the speaker's column with no mark of its own, and a list
    /// item or a code line keeps the indent it came with inside that column.
    #[test]
    fn a_reply_line_hangs_under_its_text() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let state = state(vec![message(Role::Bot, "a reply\n- a list item", WEEK_AGO)]);
        let line = text_line(
            &state,
            &look,
            &TextLine {
                index: 0,
                line: "- a list item".to_string(),
                first: false,
                md: None,
                join: Default::default(),
            },
            80,
        );
        assert_eq!(line.spans.len(), 1);
        assert_eq!(line.spans[0].content.as_ref(), "       - a list item");
        assert_eq!(line.style, look.role(|roles| roles.turn_text));
    }
}
