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
use crate::layout::chat::{names_stand, TextLine, MESSAGE_TEXT_COLUMN};
use crate::model::{Message, Role, RunState};
use crate::state::{bot_name, State};
use crate::style::look::Look;
use crate::text::{clip, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The head of a turn. While the band and the mark name the speaker already, it draws empty and
/// stands where a blank separated the turns before. Where more than one speaker talks, the name
/// stands quiet on its own row, so no one's words pass for another's; the clock stands on the
/// run row only, and the day line draws the day's name alone.
pub fn head_line(state: &State, look: &Look, index: usize, width: usize) -> Line<'static> {
    if !names_stand(state) {
        return Line::from("");
    }
    let Some(message) = state.chat.rows.messages.get(index) else {
        return Line::from("");
    };
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let quiet = look.role(|roles| roles.row_meta);
    let who = match &message.role {
        Role::Human => "You".to_string(),
        Role::Bot => printable(&bot_name(state, &message.bot_id)),
        Role::Unknown(raw) => printable(raw),
    };
    clip_spans(vec![Span::styled(who, quiet)], width, ellipsis)
}

/// One line of a message's text, drawn as its turn draws it.
///
/// The operator's turn opens on the prompt mark and stands on its band; a reply opens on its
/// state's mark. Both hang the mark in the gap before the words, so the words of both turns start
/// in the same column and every wrapped row hangs under them.
pub fn text_line(state: &State, look: &Look, text: &TextLine, width: usize) -> Line<'static> {
    let Some(message) = state.chat.rows.messages.get(text.index) else {
        return Line::from("");
    };
    match &message.role {
        Role::Human => bar_line(&text.line, text.first, look, width),
        Role::Bot | Role::Unknown(_) => reply_line(state, message, look, text, width),
    }
}

/// The operator's words stand on a full-width band where the look provides one. The first line
/// opens on the prompt mark, and every wrapped row hangs under the words in the mark's column.
fn bar_line(text: &str, first: bool, look: &Look, width: usize) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
    let banded = look.banded(|roles| roles.turn_band);
    let band = look.role(|roles| roles.turn_band);
    let mark = look.role(|roles| roles.turn_bar);
    let words = look.role(|roles| roles.turn_text);
    let (mark, words) = match banded {
        true => (band.patch(mark), words.patch(band)),
        false => (mark, words),
    };
    let lead = match first {
        true => format!(" {prompt} "),
        false => " ".repeat(MESSAGE_TEXT_COLUMN),
    };
    let mut line = clip_spans(
        vec![
            Span::styled(lead, mark),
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
pub fn failed_text_line(text: &str, first: bool, look: &Look, width: usize) -> Line<'static> {
    bar_line(text, first, look, width)
}

/// One line of a sent text whose send is still out. It reads as the operator's own turn, because
/// those are the words they wrote, and the read brings them as that same turn. The last line
/// carries the quiet mark that the send is still out at the right end of its row, where the
/// layout has already measured that the mark fits.
pub fn sent_text_line(
    text: &str,
    first: bool,
    carries_mark: bool,
    look: &Look,
    width: usize,
) -> Line<'static> {
    let mut line = bar_line(text, first, look, width);
    if !carries_mark {
        return line;
    }
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let mark_words = format!("sending{ellipsis}");
    let mark_width = UnicodeWidthStr::width(mark_words.as_str());
    let quiet = look.role(|roles| roles.row_meta);
    let banded = look.banded(|roles| roles.turn_band);
    let band = look.role(|roles| roles.turn_band);
    // The band fill at the end of the row gives way to the mark; the layout measured that the
    // text leaves room for it, so the fill stands where the text is not clipped.
    if banded && line.width() >= width {
        line.spans.pop();
    }
    let drawn: usize = line.spans.iter().map(Span::width).sum();
    let pad = width.saturating_sub(drawn + mark_width);
    if pad > 0 {
        let fill = match banded {
            true => Span::styled(" ".repeat(pad), band),
            false => Span::raw(" ".repeat(pad)),
        };
        line.spans.push(fill);
    }
    let mark_style = match banded {
        true => quiet.patch(band),
        false => quiet,
    };
    line.spans.push(Span::styled(mark_words, mark_style));
    line
}

/// The quiet mark that a send is still out, on a row of its own under the sent text where the
/// last row of the text leaves no room for it at its right end. It stands at the right edge, the
/// same place the mark takes on the last row where it fits there.
pub fn sending_mark_line(look: &Look, width: usize) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let mark_words = format!("sending{ellipsis}");
    let mark_width = UnicodeWidthStr::width(mark_words.as_str());
    let quiet = look.role(|roles| roles.row_meta);
    let pad = width.saturating_sub(mark_width);
    Line::from(vec![
        Span::raw(" ".repeat(pad)),
        Span::styled(mark_words, quiet),
    ])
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
    state: &State,
    message: &Message,
    look: &Look,
    text: &TextLine,
    width: usize,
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
                    &format!("{}{line}", " ".repeat(MESSAGE_TEXT_COLUMN)),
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
        vec![Span::styled(" ".repeat(MESSAGE_TEXT_COLUMN), body)]
    };
    spans.extend(md_spans(look, md, !state.chat_view.highlight_off));
    clip_spans(spans, width, ellipsis)
}

/// The lead a reply's first line draws before its words: the state's mark hung in the gap before
/// the words, a blank on each side of it, so the words start in the message's column. A plain
/// reply opens on the round reply mark; a reply in a state opens on that state's own mark.
fn reply_lead(message: &Message, look: &Look, body: Style) -> Vec<Span<'static>> {
    let (mark, style) =
        reply_mark(message, look).unwrap_or((look.glyph(|glyphs| glyphs.reply), body));
    let mut spans = vec![Span::styled(" ".repeat(MESSAGE_TEXT_COLUMN - 2), body)];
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

/// The mark a reply opens on beyond the plain round mark, and the ink it draws in: the stopped
/// mark for a run the operator stopped, the failed mark for any other text that begins `failed: `,
/// standing on its chip where the look draws one, the needs-you mark for one that begins
/// `needs you: ` and a question mark for a role this build does not know. A plain reply returns
/// none and opens on the round reply mark.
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
        let line = chat_text_lines(state, &state.chat.rows.messages[index].text, width)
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

    /// A wrapped line of the operator's turn hangs in the mark's column, so the message reads as
    /// one block and its text keeps one column.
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
        assert_eq!(words.trim_end(), "   and since when?");
    }

    /// At the 16-colour tier, under mono and in ASCII no band draws on the dark page, so the words
    /// take the plain ink; the prompt mark still opens the first line.
    #[test]
    fn no_band_draws_where_the_look_shows_none() {
        let state = state(vec![message(Role::Human, "what changed?", WEEK_AGO)]);
        for (tier, mono, ascii) in [
            (Tier::C16, false, false),
            (Tier::C256, true, false),
            (Tier::C256, false, true),
        ] {
            let look = Look::new(&SHEET, tier, mono, ascii);
            let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
            let line = text_line(&state, &look, &text(&state, 0, 80), 80);
            assert_eq!(line.spans.len(), 2, "{tier:?} mono {mono} ascii {ascii}");
            let words: String = line
                .spans
                .iter()
                .map(|span| span.content.as_ref())
                .collect();
            assert_eq!(
                words,
                format!(" {prompt} what changed?"),
                "{tier:?} mono {mono} ascii {ascii}"
            );
            assert_eq!(
                line.spans[1].style,
                look.role(|roles| roles.turn_text),
                "{tier:?} mono {mono} ascii {ascii}"
            );
        }
    }

    /// A plain reply opens on the round reply mark; a failed reply's mark stands on the failed
    /// chip where the look draws one, and a needs-you reply's mark carries that state's own ink,
    /// so the glyph and the word tell the states apart even where no chip draws.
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
        let reply = look.glyph(|glyphs| glyphs.reply);
        assert_eq!(
            words,
            format!(" {reply} Three merges landed."),
            "a plain reply opens on the round mark"
        );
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
            // The mark hangs after one blank cell; a mark on a chip keeps the chip to its own
            // cell, so its space is the next span.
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

    /// On the dark page the operator's turn opens on the prompt mark and stands on the grey band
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
        let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
        assert_eq!(words.trim_end(), format!(" {prompt} what changed?"));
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
            "the mark keeps the quiet ink"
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
                format!(" {} stopped by you", marker(&RunState::Stopped, &look)),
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

    /// A reply's second line hangs in the mark's column with no mark of its own, and a list item
    /// or a code line keeps the indent it came with inside that column.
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
        assert_eq!(line.spans[0].content.as_ref(), "   - a list item");
        assert_eq!(line.style, look.role(|roles| roles.turn_text));
    }

    /// The head row draws empty while the band and the mark name the speaker already, and the
    /// speaker's name quiet on its own row where a second bot talks in the same conversation.
    #[test]
    fn the_head_names_the_speaker_only_where_two_bots_talk() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        // One bot beside the operator: no head row draws.
        let one = state(vec![
            message(Role::Human, "what changed?", WEEK_AGO),
            message(Role::Bot, "Three merges landed.", WEEK_AGO),
        ]);
        assert_eq!(head_line(&one, &look, 0, 80).spans.len(), 0, "the operator");
        assert_eq!(head_line(&one, &look, 1, 80).spans.len(), 0, "the bot");
        // A second bot in the same conversation: every head names its speaker, quiet.
        let mut two = one.clone();
        two.chat.rows.messages.push(Message {
            bot_id: "digest".to_string(),
            role: Role::Bot,
            text: "A second voice.".to_string(),
            at: WEEK_AGO.to_string(),
            by: "bot".to_string(),
            ..Message::default()
        });
        for (index, name) in [(0, "You"), (1, "hello"), (2, "digest")] {
            let line = head_line(&two, &look, index, 80);
            let words: String = line
                .spans
                .iter()
                .map(|span| span.content.as_ref())
                .collect();
            assert_eq!(words, name, "message {index}");
            assert_eq!(
                line.spans[0].style,
                look.role(|roles| roles.row_meta),
                "message {index} draws quiet"
            );
        }
    }
}
