// ───────────────────────────────────────────────────────────────────
// MODULE: Composer
// ───────────────────────────────────────────────────────────────────

//! The chat composer: the line a chat draft is written on. A conversation draws it between two
//! rules over the page's two footer rows. Any other screen draws one rule above it and the screen's
//! own rule closes it below, with a placeholder that names the bot and what is waited for.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::style::Style;
use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::clip_spans;
use crate::components::footer_keys::page_footer;
use crate::components::pane_frame::Composer;
use crate::components::slash_list;
use crate::layout::chat::{
    chat_composer_ruled, chat_draft_drawn_rows, chat_draft_rows, chat_draft_width,
    COMPOSER_FRAME_COLUMNS,
};
use crate::state::{chat_held, waiting_items, ChatMode, State};
use crate::style::look::Look;
use crate::text::draft::{draft_caret, wrap_draft};
use crate::text::{clip, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The words a composer line shows in place of a draft: `Message` and the bot's name, or `Answer`
/// while a question of that bot waits that is neither folded away nor put off, since `Enter` then
/// opens it. A folded or put-off question is not answered from the input: the row above the
/// composer says typing does not answer it, and `Enter` at rest only starts typing. A held composer
/// at rest shows the refusal that holds it.
fn chat_hint(state: &State) -> Option<String> {
    let bot = state
        .chat_view
        .bot
        .as_ref()
        .map(|bot| printable(&crate::state::bot_name(state, &bot.0)))
        .unwrap_or_default();
    if state.chat_view.mode != ChatMode::Typing {
        if let Some(held) = chat_held(state) {
            return Some(held);
        }
    }
    let verb = if question_waits(state) {
        "Answer"
    } else {
        "Message"
    };
    Some(format!("{verb} {bot}").trim_end().to_string())
}

/// Whether a question of the shown bot waits that is neither folded away nor put off.
fn question_waits(state: &State) -> bool {
    let id = state.chat_view.bot.as_ref().map(|bot| bot.0.as_str());
    waiting_items(state).iter().any(|item| {
        Some(item.bot_id.as_str()) == id
            && !state.closed_questions.contains(&item.id)
            && !state.later_questions.contains(&item.id)
    })
}

/// The one row an empty composer draws: the prompt, then the words for whoever holds the keys.
///
/// At rest the prompt and the words share one muted weight, with the prompt's own space between
/// them. While typing the prompt takes the typing weight and the caret stands on the first letter
/// of the words, so nothing moves when the line takes the keys.
fn chat_hint_row(state: &State, look: &Look, width: usize) -> Line<'static> {
    let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let hint = look.role(|roles| roles.hint);
    let words = chat_hint(state).unwrap_or_default();
    if state.chat_view.mode != ChatMode::Typing {
        return Line::styled(clip(&format!("{prompt} {words}"), width, ellipsis), hint);
    }
    let mut spans = vec![Span::styled(
        prompt,
        look.role(|roles| roles.composer_rule_typing),
    )];
    if !words.is_empty() {
        spans.push(Span::styled(format!(" {words}"), hint));
    }
    clip_spans(spans, width, ellipsis)
}

/// The inks of the prompt and of a draft. A draft that is kept while nobody types stays in view,
/// since the next letter joins it, and it is quiet, since no key goes to it now.
fn draft_inks(state: &State, look: &Look) -> (Style, Style) {
    if state.chat_view.mode != ChatMode::Typing {
        let hint = look.role(|roles| roles.hint);
        return (hint, hint);
    }
    (
        look.role(|roles| roles.composer_rule_typing),
        look.role(|roles| roles.composer),
    )
}

/// The composer's rows and the row and column its caret sits at, inside the frame's sides.
///
/// A composer without a draft and one at rest that a refusal holds draw the single row that says
/// so. A draft draws its own rows, also at rest: the framed composer draws as
/// many as the body leaves room for, the first drawn row opening on the prompt and every row after
/// it two spaces in so the prompt's own two columns stay clear, and the bare composer draws the one
/// row the caret is on.
fn chat_composer(
    state: &State,
    look: &Look,
    width: usize,
    framed: bool,
    rows: &[String],
    drawn: usize,
) -> (Vec<Line<'static>>, (usize, usize)) {
    let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
    // The caret holds the first cell past the prompt and its own space, which is where the next
    // character lands whether the row draws a draft or the words that say what Enter does.
    let caret = UnicodeWidthStr::width(prompt) + 1;
    let rests = state.chat_view.mode != ChatMode::Typing;
    if state.chat_view.draft.is_empty() || (rests && chat_held(state).is_some()) {
        return (vec![chat_hint_row(state, look, width)], (0, caret));
    }
    if !framed {
        return chat_bare_composer(state, look, width);
    }
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let (typing, composer) = draft_inks(state, look);
    let start = draft_start(state, rows, drawn);
    let lines: Vec<Line<'static>> = rows
        .iter()
        .skip(start)
        .take(drawn)
        .enumerate()
        .map(|(at, row)| {
            let text = printable(row);
            // The prompt stands on the first row the frame shows, so a draft scrolled inside the
            // frame still opens on it.
            if at == 0 {
                clip_spans(
                    vec![
                        Span::styled(prompt, typing),
                        Span::styled(format!(" {text}"), composer),
                    ],
                    width,
                    ellipsis,
                )
            } else {
                Line::styled(clip(&format!("  {text}"), width, ellipsis), composer)
            }
        })
        .collect();
    let (caret_row, column) = draft_caret(
        &state.chat_view.draft,
        chat_draft_width(state),
        state.chat_view.caret,
    );
    (lines, (caret_row.saturating_sub(start), caret + column))
}

/// The first draft row the framed composer draws, so the caret's row is the last one the window
/// shows and the rows around it are left for the frame's counts.
pub fn draft_start(state: &State, rows: &[String], drawn: usize) -> usize {
    let (caret_row, _) = draft_caret(
        &state.chat_view.draft,
        chat_draft_width(state),
        state.chat_view.caret,
    );
    (caret_row + 1)
        .saturating_sub(drawn)
        .min(rows.len().saturating_sub(drawn))
}

/// The bare composer's one row and its caret: the prompt and the draft row the caret sits on.
///
/// A body under the height the frame needs has no row to spare, so the row keeps no frame and no
/// bot label, and the draft rows it cannot draw are left out rather than counted.
fn chat_bare_composer(
    state: &State,
    look: &Look,
    width: usize,
) -> (Vec<Line<'static>>, (usize, usize)) {
    let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let (typing, composer) = draft_inks(state, look);
    let lead = UnicodeWidthStr::width(prompt) + 1;
    let room = width.saturating_sub(lead).max(1);
    let (caret_row, column) = draft_caret(&state.chat_view.draft, room, state.chat_view.caret);
    let drawn = wrap_draft(&state.chat_view.draft, room)
        .get(caret_row)
        .map_or(String::new(), |row| printable(row));
    (
        vec![clip_spans(
            vec![
                Span::styled(prompt, typing),
                Span::styled(format!(" {drawn}"), composer),
            ],
            width,
            ellipsis,
        )],
        (0, lead + column),
    )
}

/// The composer's one rule across the width, above its rows. The screen's own rule under the page
/// closes the composer, so it draws no edge of its own below them.
///
/// The rule carries at its far end the counts of draft rows the window cannot show, the rows above
/// the drawn ones and the rows below them. It also carries the word stash while a draft is set
/// aside, so the reader knows Ctrl+S brings it back. A field the width cannot hold is dropped
/// rather than cut, the stash first.
///
/// The frame draws in the sheet's composer ink, the accent, which runs into the corner cells so the
/// edge reads as a plain rule. The counts take the same ink, so the frame holds still while the line
/// inside it changes.
fn frame_edge(
    look: &Look,
    above: Option<usize>,
    below: Option<usize>,
    stashed: bool,
    width: usize,
) -> Line<'static> {
    let rule = look.glyph(|glyphs| glyphs.rule);
    let (left, right) = (rule, rule);
    let frame = look.role(|roles| roles.composer_frame);
    let quiet = look.role(|roles| roles.composer_rule);
    let mut tail: Vec<String> = Vec::new();
    if stashed {
        tail.push("stash".to_string());
    }
    for (n, arrow) in [
        (above, look.glyph(|glyphs| glyphs.arrow_up)),
        (below, look.glyph(|glyphs| glyphs.arrow_down)),
    ] {
        if let Some(n) = n {
            tail.push(format!(
                "{arrow} {}",
                crate::text::count(n, "more line", "more lines")
            ));
        }
    }
    // Each field of the tail stands on the rule with a blank at each side and one rule cell after
    // it, so it reads as a label on the edge and never meets the corner.
    let tail_width = |tail: &[String]| -> usize {
        tail.iter()
            .map(|field| UnicodeWidthStr::width(field.as_str()) + 3)
            .sum()
    };
    // The left edge and the right edge need one rule cell each, and one rule cell of fill stands
    // between them when the width allows it.
    let fixed = 2;
    while !tail.is_empty() && fixed + tail_width(&tail) > width {
        tail.remove(0);
    }
    let mut spans = vec![Span::styled(left, frame)];
    let used = 1;
    let fill = width.saturating_sub(used + tail_width(&tail) + 1);
    spans.push(Span::styled(rule.repeat(fill), frame));
    for field in tail {
        spans.push(Span::styled(format!(" {field} "), quiet));
        spans.push(Span::styled(rule, frame));
    }
    spans.push(Span::styled(right, frame));
    Line::from(spans)
}

/// One row inside the frame: the row's own spans padded to the inner width, then a blank and the
/// far side, so the far side stands in the same column on every row.
fn framed_row(look: &Look, row: Line<'static>, width: usize) -> Line<'static> {
    let frame = look.role(|roles| roles.composer_frame);
    // The side cells stay blank, so the rows keep their columns with no box.
    let side = " ";
    let inner = width.saturating_sub(COMPOSER_FRAME_COLUMNS / 2);
    let drawn: usize = row
        .spans
        .iter()
        .map(|span| UnicodeWidthStr::width(span.content.as_ref()))
        .sum();
    let mut spans = Vec::new();
    // A row styled whole keeps that style on each of its spans, since the frame's sides are spans
    // of the same line and must not take it.
    let whole = row.style;
    spans.extend(
        row.spans
            .into_iter()
            .map(|span| Span::styled(span.content, whole.patch(span.style))),
    );
    spans.push(Span::raw(" ".repeat(inner.saturating_sub(drawn))));
    spans.push(Span::styled(format!(" {side}"), frame));
    Line::from(spans)
}

/// The composer of a conversation page: the input between two full-width rules in the frame's
/// colour, the menu's list under the lower rule while one is open, and the page's two quiet
/// footer rows under them, so the lines the screen receives end on the footer and the page has no
/// other bottom part. The first input row opens on a blank, the
/// prompt and a blank, and every row after it on three blanks, so the draft wraps three columns
/// before the edge and the caret stands on the drawn text. The caret's row counts from the first
/// line, the rule above the input.
fn chat_page_composer(state: &State, look: &Look, width: usize) -> Composer {
    let rows = chat_draft_rows(state);
    let drawn = chat_draft_drawn_rows(state);
    let start = draft_start(state, &rows, drawn);
    let below = rows.len().saturating_sub(start).saturating_sub(drawn);
    // The rules say what the page cannot show: a draft set aside and the rows outside the window.
    let picking = crate::layout::slash_list::rides_under_input(state);
    let above = Some(start).filter(|n| *n > 0 && !picking);
    let below = Some(below).filter(|n| *n > 0 && !picking);
    let stashed = !state.chat_view.stash.is_empty();
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
    let lead = format!(" {prompt} ");
    let lead_width = UnicodeWidthStr::width(lead.as_str());
    let (_, composer) = draft_inks(state, look);
    // The prompt stays quiet between the two rules, whoever holds the keys.
    let quiet = look.role(|roles| roles.hint);
    let mut lines = vec![frame_edge(look, above, None, stashed, width)];
    let caret_row;
    let caret;
    if let Some(filter) = crate::layout::slash_list::typed(state) {
        // The menu holds the keys, so the input shows what they type. The draft comes back as it
        // was once the menu closes.
        let ink = look.role(|roles| roles.composer);
        let typed = printable(&filter);
        caret_row = 1;
        caret = (lead_width + UnicodeWidthStr::width(typed.as_str())).min(width.saturating_sub(1));
        let cells = vec![Span::styled(lead.clone(), ink), Span::styled(typed, ink)];
        lines.push(clip_spans(cells, width, ellipsis));
    } else if state.chat_view.draft.is_empty()
        || (state.chat_view.mode != ChatMode::Typing && chat_held(state).is_some())
    {
        // No draft to draw: the input stays empty unless a refusal holds it or a question waits,
        // and the caret stands on the first cell past the lead, where the next character lands.
        let words = chat_hint(state)
            .filter(|_| chat_held(state).is_some() || question_waits(state))
            .unwrap_or_default();
        lines.push(clip_spans(
            vec![
                Span::styled(lead.clone(), quiet),
                Span::styled(words, quiet),
            ],
            width,
            ellipsis,
        ));
        caret_row = 1;
        caret = lead_width;
    } else {
        for (at, row) in rows.iter().skip(start).take(drawn).enumerate() {
            let text = printable(row);
            if at == 0 {
                lines.push(clip_spans(
                    vec![
                        Span::styled(lead.clone(), quiet),
                        Span::styled(text, composer),
                    ],
                    width,
                    ellipsis,
                ));
            } else {
                lines.push(Line::styled(
                    clip(&format!("   {text}"), width, ellipsis),
                    composer,
                ));
            }
        }
        let (row, column) = draft_caret(
            &state.chat_view.draft,
            chat_draft_width(state),
            state.chat_view.caret,
        );
        caret_row = 1 + row.saturating_sub(start);
        caret = lead_width + column;
    }
    lines.push(frame_edge(look, None, below, false, width));
    // The menu's list rides between the input's lower rule and the footer, so the footer keeps
    // its two rows at the foot and the input moves up by the list's rows.
    lines.extend(slash_list::rows(state, look, width));
    lines.extend(page_footer(state, look, width));
    Composer {
        top: None,
        lines,
        caret_row,
        caret,
        bottom: None,
    }
}

/// The composer and, in a tall body, the rule above it.
pub fn chat_composer_block(state: &State, look: &Look, width: usize, framed: bool) -> Composer {
    // A conversation's input stands between two rules whatever the height, and its lines carry the
    // page's footer, so the page has no bottom part outside them.
    if framed && state.conversation() {
        return chat_page_composer(state, look, width);
    }
    let rows = chat_draft_rows(state);
    let drawn = chat_draft_drawn_rows(state);
    if !framed {
        let (lines, (caret_row, caret)) = chat_composer(state, look, width, false, &rows, drawn);
        return Composer {
            top: None,
            lines,
            caret_row,
            caret,
            bottom: None,
        };
    }
    let inner = width.saturating_sub(COMPOSER_FRAME_COLUMNS / 2);
    let (lines, (caret_row, caret)) = chat_composer(state, look, inner, true, &rows, drawn);
    let start = draft_start(state, &rows, drawn);
    let below = rows.len().saturating_sub(start).saturating_sub(drawn);
    Composer {
        top: chat_composer_ruled(state).then(|| {
            frame_edge(
                look,
                Some(start).filter(|n| *n > 0),
                Some(below).filter(|n| *n > 0),
                !state.chat_view.stash.is_empty(),
                width,
            )
        }),
        lines: lines
            .into_iter()
            .map(|line| framed_row(look, line, width))
            .collect(),
        caret_row,
        caret,
        bottom: None,
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use ratatui::backend::TestBackend;
    use ratatui::buffer::Buffer;
    use ratatui::widgets::Paragraph;
    use ratatui::Terminal;

    use crate::ids::{BotId, ItemId};
    use crate::layout::chat::{chat_composer_framed, chat_window_rows};
    use crate::model::{InboxItem, ItemState};
    use crate::state::Size;
    use crate::style::look::Tier;
    use crate::style::metrics::{MIN_COLS, MIN_ROWS};
    use crate::style::sheet::SHEET;

    /// The columns every case draws at.
    const COLS: u16 = 78;

    /// The rows of a body tall enough to hold the rounded frame.
    const TALL_ROWS: u16 = 24;

    /// The rows of a body too short for the frame, so the composer draws its bare row.
    const SHORT_ROWS: u16 = 10;

    /// One look for every case, so two cases read as the same frame: the sheet, which draws the
    /// composer between two plain rules.
    fn look() -> Look {
        Look::new(&SHEET, Tier::C16, false, false)
    }

    /// The bot the composer sends to, named as the mockups name it.
    fn hello() -> BotId {
        BotId("hello".to_string())
    }

    /// A chat state of the given body height, in the given mode, holding the given draft with the
    /// caret past its last character. A help sheet stands open over the page: these cases exercise
    /// the framed and bare composer of a screen that is not a conversation, since a conversation
    /// draws its input between the page's own two rules instead.
    fn state_with(rows: u16, mode: ChatMode, draft: &str) -> State {
        let mut state = State {
            size: Size { cols: COLS, rows },
            ..State::default()
        };
        // A landed transcript read is what lets the chat pane keep a bot and frame its composer.
        state.chat.last_ok_at = Some(0);
        state.chat_view.bot = Some(hello());
        state.chat_view.mode = mode;
        state.chat_view.draft = draft.to_string();
        state.chat_view.caret = draft.chars().count();
        state.help = Some(crate::state::Help::default());
        state
    }

    /// A draft of more rows than the composer draws, so its rules have rows to count.
    fn long_draft() -> String {
        "the release notes are ready and the three merges are on main ".repeat(20)
    }

    /// One composer row drawn into a row of its own, so a case can read its cells and their
    /// weights.
    fn drawn(line: Line<'static>, width: u16) -> Buffer {
        let mut terminal =
            Terminal::new(TestBackend::new(width, 1)).expect("the test terminal opens");
        terminal
            .draw(|frame| frame.render_widget(Paragraph::new(line), frame.area()))
            .expect("the frame draws");
        terminal.backend().buffer().clone()
    }

    /// The cells of one drawn row with its trailing blanks trimmed, so a case reads as the row it
    /// expects.
    fn text(buffer: &Buffer) -> String {
        let row: String = (0..buffer.area.width)
            .map(|x| buffer[(x, 0)].symbol())
            .collect();
        row.trim_end().to_string()
    }

    /// A ten-line draft shows nine rows between the composer's rules at 30 terminal rows, counts
    /// the one above them on the frame's top edge, and opens its first row on the prompt.
    #[test]
    fn a_ten_line_draft_shows_nine_rows_and_counts_the_one_above() {
        assert_eq!(crate::style::metrics::composer_max_rows(30), 9);
        let draft = (1..=10)
            .map(|n| format!("line {n}"))
            .collect::<Vec<_>>()
            .join("\n");
        let state = state_with(30, ChatMode::Typing, &draft);
        let block = chat_composer_block(&state, &look(), COLS.into(), true);
        assert_eq!(block.lines.len(), 9, "the rows the frame shows");
        let top = text(&drawn(block.top.expect("the top edge draws"), COLS));
        assert_eq!(
            top,
            format!("{} ↑ 1 more line ──", "─".repeat(61)),
            "the top edge counts the rows above"
        );
        let row = |at: usize| text(&drawn(block.lines[at].clone(), COLS));
        assert_eq!(row(0), "❯ line 2");
        assert_eq!(row(8), "  line 10");
        assert!(
            block.bottom.is_none(),
            "the screen's rule closes the composer"
        );
        // The caret stands after the last row's text, past the prompt's two columns.
        assert_eq!((block.caret_row, block.caret), (8, 9));
    }

    /// The ruled sheet draws no box: one plain rule across the width that names no bot, and the line
    /// under it holding only the prompt and its words. The screen's own rule under the page closes
    /// it, so it draws no second rule of its own.
    #[test]
    fn the_ruled_composer_stands_under_one_plain_rule() {
        for cols in [40, COLS] {
            let mut state = state_with(TALL_ROWS, ChatMode::Main, "");
            state.size.cols = cols;
            let block = chat_composer_block(&state, &look(), cols.into(), true);
            assert_eq!(
                text(&drawn(block.top.expect("the top edge draws"), cols)),
                "─".repeat(cols.into())
            );
            assert!(block.bottom.is_none(), "the composer drew a second rule");
            assert_eq!(
                text(&drawn(block.lines[0].clone(), cols)),
                "❯ Message hello"
            );
        }
    }

    /// A ruled edge still counts the draft rows it cannot show, with no corner after them.
    #[test]
    fn a_ruled_edge_counts_the_rows_outside_the_window() {
        let state = state_with(30, ChatMode::Typing, &long_draft());
        let block = chat_composer_block(&state, &look(), 40, true);
        let top = text(&drawn(block.top.expect("the top edge draws"), 40));
        assert!(top.starts_with('─') && top.ends_with("──"), "{top}");
        assert!(top.contains(" more line"), "{top}");
        assert!(!top.contains('╮') && !top.contains("HELLO"), "{top}");
    }

    /// A question folded away or put off waits on the page, but the empty input no longer opens it,
    /// so the hint says Message rather than inviting an answer typing does not give.
    #[test]
    fn a_folded_question_leaves_the_message_hint() {
        let item = InboxItem {
            id: ItemId("q1".to_string()),
            bot_id: "hello".to_string(),
            state: ItemState::Open,
            expires_at: "2099-01-01T00:00:00.000Z".to_string(),
            ..InboxItem::default()
        };
        for mode in [ChatMode::Main, ChatMode::Typing] {
            let mut state = state_with(TALL_ROWS, mode, "");
            state.inbox.rows = vec![item.clone()];
            assert_eq!(chat_hint(&state).as_deref(), Some("Answer hello"));
            // Folded away: the row above the composer says typing does not answer it.
            state.closed_questions = vec![item.id.clone()];
            assert_eq!(
                chat_hint(&state).as_deref(),
                Some("Message hello"),
                "folded, {mode:?}"
            );
            // Put off: the question waits later and the hint is Message too.
            state.closed_questions.clear();
            state.later_questions = vec![item.id.clone()];
            assert_eq!(
                chat_hint(&state).as_deref(),
                Some("Message hello"),
                "put off, {mode:?}"
            );
            state.closed_questions.clear();
            state.later_questions.clear();
            assert_eq!(chat_hint(&state).as_deref(), Some("Answer hello"));
        }
    }

    /// While a question of the bot waits the placeholder offers to answer it, in either mode, and a
    /// question of another bot changes nothing.
    #[test]
    fn the_placeholder_offers_to_answer_a_question_that_waits() {
        let item = InboxItem {
            id: ItemId("q1".to_string()),
            bot_id: "hello".to_string(),
            state: ItemState::Open,
            expires_at: "2099-01-01T00:00:00.000Z".to_string(),
            ..InboxItem::default()
        };
        for mode in [ChatMode::Main, ChatMode::Typing] {
            let mut state = state_with(TALL_ROWS, mode, "");
            state.inbox.rows = vec![item.clone()];
            assert_eq!(chat_hint(&state).as_deref(), Some("Answer hello"));
            state.inbox.rows[0].bot_id = "digest".to_string();
            assert_eq!(chat_hint(&state).as_deref(), Some("Message hello"));
        }
    }

    /// At rest the one line between the rules is the muted hint in a single weight, so it never
    /// reads heavier than the frame around it.
    #[test]
    fn composer_hint_draws_at_rest_in_one_muted_weight() {
        let state = state_with(TALL_ROWS, ChatMode::Main, "");
        let block = chat_composer_block(&state, &look(), COLS.into(), true);
        let hint = look().role(|roles| roles.hint);
        let buffer = drawn(block.lines[0].clone(), COLS);
        // The prompt and its space take the row's first two cells.
        for column in 2..15u16 {
            assert_eq!(
                buffer[(column, 0)].modifier,
                hint.add_modifier,
                "the hint weight at {column}"
            );
        }
    }

    /// While typing an empty draft the prompt takes the typing weight and the caret stands on the
    /// first of the muted words, where they stand at rest too.
    #[test]
    fn composer_hint_stays_in_place_while_typing() {
        let state = state_with(TALL_ROWS, ChatMode::Typing, "");
        let block = chat_composer_block(&state, &look(), COLS.into(), true);
        assert_eq!(
            text(&drawn(block.lines[0].clone(), COLS)),
            "❯ Message hello"
        );
        assert_eq!((block.caret_row, block.caret), (0, 2));
        let buffer = drawn(block.lines[0].clone(), COLS);
        let typing = look().role(|roles| roles.composer_rule_typing);
        let hint = look().role(|roles| roles.hint);
        assert_eq!(buffer[(0, 0)].modifier, typing.add_modifier, "the prompt");
        assert_eq!(buffer[(2, 0)].modifier, hint.add_modifier, "the caret cell");
    }

    /// A draft that is kept while nobody types stays in view in the quiet ink, in a tall body and in
    /// a short one, so the letter that joins it joins words the operator sees.
    #[test]
    fn a_kept_draft_stays_in_view_at_rest() {
        let hint = look().role(|roles| roles.hint);
        for (rows, framed) in [(TALL_ROWS, true), (SHORT_ROWS, false)] {
            let state = state_with(rows, ChatMode::Main, "abc");
            let block = chat_composer_block(&state, &look(), COLS.into(), framed);
            let buffer = drawn(block.lines[0].clone(), COLS);
            assert_eq!(text(&buffer), "❯ abc");
            for column in [0, 2] {
                assert_eq!(buffer[(column, 0)].fg, hint.fg.unwrap_or_default());
            }
        }
    }

    /// A draft draws after a bold prompt with one space between them, and the caret follows the
    /// text it sits in.
    #[test]
    fn composer_draws_the_draft_after_a_bold_prompt() {
        let state = state_with(TALL_ROWS, ChatMode::Typing, "zq7");
        let block = chat_composer_block(&state, &look(), COLS.into(), true);
        assert_eq!(text(&drawn(block.lines[0].clone(), COLS)), "❯ zq7");
        assert_eq!((block.caret_row, block.caret), (0, 5));
        let typing = look().role(|roles| roles.composer_rule_typing);
        let buffer = drawn(block.lines[0].clone(), COLS);
        assert_eq!(buffer[(0, 0)].modifier, typing.add_modifier, "the prompt");
        assert_eq!(
            buffer[(2, 0)].symbol(),
            "z",
            "the first character of the draft"
        );
    }

    /// A body too short for the frame draws the bare row, with no frame and no bot label, and the
    /// draft row the caret sits on.
    #[test]
    fn composer_draws_one_bare_row_under_the_rule_height() {
        let state = state_with(SHORT_ROWS, ChatMode::Main, "");
        assert!(
            !chat_composer_framed(&state),
            "the short body framed its composer"
        );
        let block = chat_composer_block(&state, &look(), COLS.into(), false);
        assert!(block.top.is_none(), "the bare composer drew a top rule");
        assert!(
            block.bottom.is_none(),
            "the bare composer drew a bottom rule"
        );
        assert_eq!(
            text(&drawn(block.lines[0].clone(), COLS)),
            "❯ Message hello"
        );
        assert_eq!((block.caret_row, block.caret), (0, 2));

        let typing = state_with(SHORT_ROWS, ChatMode::Typing, "zq7");
        let block = chat_composer_block(&typing, &look(), COLS.into(), false);
        assert_eq!(text(&drawn(block.lines[0].clone(), COLS)), "❯ zq7");
        assert_eq!((block.caret_row, block.caret), (0, 5));
    }

    /// The rule carries the counts of draft rows the window cannot show at its far end, the rows
    /// above the drawn ones and the rows below them, and a rule too narrow for a field drops it.
    #[test]
    fn composer_edges_count_the_draft_rows_outside_the_window() {
        assert_eq!(
            text(&drawn(frame_edge(&look(), Some(2), None, false, 40), 40)),
            format!("{} ↑ 2 more lines ──", "─".repeat(22))
        );
        assert_eq!(
            text(&drawn(frame_edge(&look(), None, Some(1), false, 30), 30)),
            format!("{} ↓ 1 more line ──", "─".repeat(13))
        );
        // A rule too narrow for its count drops the count and keeps the plain rule.
        assert_eq!(
            text(&drawn(frame_edge(&look(), Some(2), None, false, 20), 20)),
            "── ↑ 2 more lines ──"
        );
        assert_eq!(
            text(&drawn(frame_edge(&look(), Some(2), None, false, 12), 12)),
            "─".repeat(12)
        );
    }

    /// A draft longer than the rows the composer draws counts the rows it cannot show on its rule,
    /// the ones above the window with an up arrow and the ones below it with a down arrow.
    #[test]
    fn composer_block_counts_a_long_draft_in_its_rules() {
        let mut state = state_with(TALL_ROWS, ChatMode::Typing, &long_draft());
        assert!(
            chat_draft_rows(&state).len() > chat_draft_drawn_rows(&state),
            "the draft fits the rows the composer draws"
        );
        let block = chat_composer_block(&state, &look(), COLS.into(), true);
        let top = text(&drawn(block.top.expect("the top edge draws"), COLS));
        assert!(top.contains('↑'), "the rule counts no row above: {top}");
        assert!(!top.contains('↓'), "the rule counts a row below: {top}");

        state.chat_view.caret = 0;
        let block = chat_composer_block(&state, &look(), COLS.into(), true);
        let top = text(&drawn(block.top.expect("the top edge draws"), COLS));
        assert!(!top.contains('↑'), "the rule counts a row above: {top}");
        assert!(top.contains('↓'), "the rule counts no row below: {top}");
    }

    /// The frame draws in its one role whether or not a draft is being written, so it holds still
    /// while the line inside it changes.
    #[test]
    fn composer_frame_holds_its_role_while_typing() {
        let frame = look().role(|roles| roles.composer_frame);
        for mode in [ChatMode::Main, ChatMode::Typing] {
            let state = state_with(TALL_ROWS, mode, "zq7");
            let block = chat_composer_block(&state, &look(), COLS.into(), true);
            // The top edge's first cell and the draft row's far side.
            let edge = COLS - 1;
            for (line, column) in [
                (block.top.expect("the top edge draws"), 0),
                (block.lines[0].clone(), edge),
            ] {
                let buffer = drawn(line, COLS);
                assert_eq!(
                    Some(buffer[(column, 0)].fg),
                    frame.fg,
                    "the frame's ink in {mode:?}"
                );
                assert_eq!(
                    buffer[(column, 0)].modifier,
                    frame.add_modifier,
                    "the frame's weight in {mode:?}"
                );
            }
        }
    }

    /// A conversation state: no sheet open over the page, so the composer draws as the page's
    /// input between its own two rules.
    fn page_state(rows: u16, mode: ChatMode, draft: &str) -> State {
        let mut state = state_with(rows, mode, draft);
        state.help = None;
        state
    }

    /// A conversation's composer is the page's input: two full-width rules in the frame's colour
    /// with the input between them and the footer's two quiet rows under, the caret counting from
    /// the first line, and no edge of its own above or below. At the shortest frame the input
    /// keeps its caret row between the rules.
    #[test]
    fn the_page_composer_stands_between_two_rules_with_the_footer_under_it() {
        let state = page_state(TALL_ROWS, ChatMode::Typing, "zq7");
        let block = chat_composer_block(&state, &look(), COLS.into(), true);
        assert!(block.top.is_none(), "the rules ride inside the lines");
        assert!(block.bottom.is_none(), "the page has no other bottom part");
        assert_eq!(block.lines.len(), 5, "rule, input, rule, two footer rows");
        let rule = "\u{2500}".repeat(usize::from(COLS));
        assert_eq!(text(&drawn(block.lines[0].clone(), COLS)), rule);
        assert_eq!(text(&drawn(block.lines[2].clone(), COLS)), rule);
        assert_eq!(
            text(&drawn(block.lines[1].clone(), COLS)),
            " \u{276f} zq7",
            "the input opens on a blank, the prompt and a blank"
        );
        // The caret counts from the first line and stands past the three-cell lead.
        assert_eq!((block.caret_row, block.caret), (1, 6));
        // The footer's two rows close the lines: the bot's name, and no run the app does not know.
        assert_eq!(text(&drawn(block.lines[3].clone(), COLS)), "hello");
        assert_eq!(text(&drawn(block.lines[4].clone(), COLS)), "");
        // The rules draw in the frame's colour.
        let frame = look().role(|roles| roles.composer_frame);
        let buffer = drawn(block.lines[0].clone(), COLS);
        assert_eq!(Some(buffer[(0, 0)].fg), frame.fg, "the rule's ink");
        // At the shortest frame the input keeps its caret row between the rules.
        let short = page_state(8, ChatMode::Typing, "zq7");
        let block = chat_composer_block(&short, &look(), COLS.into(), true);
        assert_eq!(block.lines.len(), 5, "the rules and the footer still draw");
        assert_eq!(
            block.caret_row, 1,
            "the caret keeps its row under the top rule"
        );
        assert_eq!(
            text(&drawn(block.lines[1].clone(), COLS)),
            " \u{276f} zq7",
            "the input still draws its row"
        );
    }

    /// A draft of twenty short lines grows the page's input to 30 percent of the terminal rows, at
    /// least five: twelve rows at 40 and seven at 24, while the transcript keeps its rows above.
    #[test]
    fn a_twenty_line_draft_takes_twelve_rows_at_forty_and_seven_at_twenty_four() {
        let draft = (1..=20)
            .map(|n| format!("line {n}"))
            .collect::<Vec<_>>()
            .join("\n");
        for (rows, drawn_rows) in [(40u16, 12usize), (24, 7)] {
            let state = page_state(rows, ChatMode::Typing, &draft);
            assert_eq!(
                chat_draft_drawn_rows(&state),
                drawn_rows,
                "the input's rows at {rows} terminal rows"
            );
            assert!(
                chat_window_rows(&state) >= 3,
                "the conversation keeps its rows at {rows} terminal rows"
            );
        }
    }

    /// At the smallest window the room the transcript keeps holds the input to its first row, so
    /// the conversation still shows three rows above it however long the draft grows.
    #[test]
    fn the_smallest_window_keeps_the_conversation_in_sight() {
        let draft = (1..=20)
            .map(|n| format!("line {n}"))
            .collect::<Vec<_>>()
            .join("\n");
        let mut state = page_state(MIN_ROWS, ChatMode::Typing, &draft);
        state.size.cols = MIN_COLS;
        assert_eq!(
            chat_draft_drawn_rows(&state),
            1,
            "the input stays one row at the smallest window"
        );
        assert!(
            chat_window_rows(&state) >= 3,
            "the conversation keeps three rows at the smallest window"
        );
    }
}
