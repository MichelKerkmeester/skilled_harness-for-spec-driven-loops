// ───────────────────────────────────────────────────────────────────
// MODULE: Composer
// ───────────────────────────────────────────────────────────────────

//! The chat composer: the line a chat draft is written on, drawn inside a rounded frame that names
//! the bot it goes to. A ruled look draws no box: the line stands between two plain rules, the top
//! one naming the bot, with its sides left blank.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::clip_spans;
use crate::components::pane_frame::Composer;
use crate::layout::chat::{
    card_holds_keys, chat_composer_ruled, chat_draft_drawn_rows, chat_draft_rows, chat_draft_width,
    composer_chip, composer_lead, CHIP_GAP, CHIP_MODE, COMPOSER_FRAME_COLUMNS,
};
use crate::state::{chat_held, ChatMode, State};
use crate::style::look::Look;
use crate::text::draft::{draft_caret, wrap_draft};
use crate::text::{clip, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The words a composer line shows in place of a draft: `Enter to type` at rest and `Message` with
/// the bot's name while typing, absent while a send is out because Enter is unbound until it
/// lands. A held composer shows the refusal that holds it. While the open card holds the keys the
/// composer gives way to the notice that the draft is kept, or to the way back to writing.
fn chat_hint(state: &State) -> Option<String> {
    let bot = state
        .chat_view
        .bot
        .as_ref()
        .map(|bot| printable(&crate::state::bot_name(state, &bot.0)))
        .unwrap_or_default();
    if card_holds_keys(state) {
        return Some(if state.chat_view.draft.is_empty() {
            format!("Close the question to write to {bot}.")
        } else {
            format!("Draft saved for {bot}. Close the question to resume writing.")
        });
    }
    if state.chat_view.mode != ChatMode::Typing {
        return Some(chat_held(state).unwrap_or_else(|| "Enter to type".to_string()));
    }
    state
        .chat_view
        .sending
        .is_none()
        .then(|| format!("Message {bot}").trim_end().to_string())
}

/// The one row an empty composer draws: the prompt, then the words for whoever holds the keys.
///
/// At rest the prompt and the words share one muted weight, with the prompt's own space between
/// them. While typing the prompt takes the typing weight, the caret holds the cell after that
/// space and one more cell keeps the words off it, so the words never sit on a letter. The card's
/// notice draws the words alone in the hint ink, with no prompt glyph in front of them.
fn chat_hint_row(state: &State, look: &Look, width: usize) -> Line<'static> {
    let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let hint = look.role(|roles| roles.hint);
    let words = chat_hint(state).unwrap_or_default();
    if card_holds_keys(state) {
        return Line::styled(clip(&words, width, ellipsis), hint);
    }
    if state.chat_view.mode != ChatMode::Typing {
        return Line::styled(clip(&format!("{prompt} {words}"), width, ellipsis), hint);
    }
    let mut spans = vec![Span::styled(
        prompt,
        look.role(|roles| roles.composer_rule_typing),
    )];
    if !words.is_empty() {
        spans.push(Span::styled(format!("   {words}"), hint));
    }
    clip_spans(spans, width, ellipsis)
}

/// The composer's rows and the row and column its caret sits at, inside the frame's sides.
///
/// A composer at rest, one holding no draft and one the open card's notice stands in for draw the
/// single row that says what the keys do. A draft draws its own rows: the framed composer draws as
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
    if card_holds_keys(state)
        || state.chat_view.mode != ChatMode::Typing
        || state.chat_view.draft.is_empty()
    {
        return (vec![chat_hint_row(state, look, width)], (0, caret));
    }
    if !framed {
        return chat_bare_composer(state, look, width);
    }
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let composer = look.role(|roles| roles.composer);
    let typing = look.role(|roles| roles.composer_rule_typing);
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
/// bot label, and the draft rows it cannot draw are left out rather than counted. It draws only
/// while a draft is being written, so its prompt always takes the typing weight.
fn chat_bare_composer(
    state: &State,
    look: &Look,
    width: usize,
) -> (Vec<Line<'static>>, (usize, usize)) {
    let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let composer = look.role(|roles| roles.composer);
    let lead = UnicodeWidthStr::width(prompt) + 1;
    let room = width.saturating_sub(lead).max(1);
    let (caret_row, column) = draft_caret(&state.chat_view.draft, room, state.chat_view.caret);
    let drawn = wrap_draft(&state.chat_view.draft, room)
        .get(caret_row)
        .map_or(String::new(), |row| printable(row));
    (
        vec![clip_spans(
            vec![
                Span::styled(prompt, look.role(|roles| roles.composer_rule_typing)),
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
/// aside, so the reader knows Ctrl+S brings it back. A count or the stash that the width cannot
/// hold is dropped rather than cut.
///
/// The frame draws in the sheet's composer ink, the page's grey rule, which runs into the corner
/// cells so the edge reads as a plain rule. The counts take the rule's quiet weight, so the frame
/// holds still while the line inside it changes.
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

/// One row inside the frame: the lead in front of the prompt, the row's own spans padded to the
/// inner width, then a blank and the far side, so the far side stands in the same column on every
/// row. The lead is the chip on the first row and blanks of the same width on every row after it,
/// so a wrapped draft's rows start under the first one's text.
fn framed_row(
    look: &Look,
    lead: Vec<Span<'static>>,
    row: Line<'static>,
    width: usize,
) -> Line<'static> {
    let frame = look.role(|roles| roles.composer_frame);
    // The side cells stay blank, so the rows keep their columns with no box.
    let side = " ";
    let led: usize = lead
        .iter()
        .map(|span| UnicodeWidthStr::width(span.content.as_ref()))
        .sum();
    let inner = width.saturating_sub(led + COMPOSER_FRAME_COLUMNS / 2);
    let drawn: usize = row
        .spans
        .iter()
        .map(|span| UnicodeWidthStr::width(span.content.as_ref()))
        .sum();
    let mut spans = lead;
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

/// The composer and, in a tall body, the rule above it.
pub fn chat_composer_block(state: &State, look: &Look, width: usize, framed: bool) -> Composer {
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
    let lead = composer_lead(state);
    let inner = width.saturating_sub(lead + COMPOSER_FRAME_COLUMNS / 2);
    let (lines, (caret_row, caret)) = chat_composer(state, look, inner, true, &rows, drawn);
    let frame = look.role(|roles| roles.composer_frame);
    let blank = move || vec![Span::styled(" ".repeat(lead), frame)];
    // The chip takes the footer's ink for its mode word and the secondary ink for the bot's name,
    // the weights the footer gives a key and the words after it.
    let chip = composer_chip(state).map_or_else(blank, |name| {
        vec![
            Span::styled(CHIP_MODE, look.role(|roles| roles.footer_key_primary)),
            Span::styled(CHIP_GAP, frame),
            Span::styled(name, look.role(|roles| roles.footer_key_secondary)),
            Span::styled(" ", frame),
        ]
    });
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
            .enumerate()
            .map(|(at, line)| {
                let led = if at == 0 { chip.clone() } else { blank() };
                framed_row(look, led, line, width)
            })
            .collect(),
        caret_row,
        // The lead in front of the prompt stands before the row's own first cell.
        caret: caret + lead,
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
    use crate::layout::chat::chat_composer_framed;
    use crate::model::{InboxItem, ItemState};
    use crate::state::{Overlay, Phase, Size};
    use crate::style::look::Tier;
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
    /// caret past its last character.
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
        state
    }

    /// A draft of more rows than the composer draws, so its rules have rows to count.
    fn long_draft() -> String {
        "the release notes are ready and the three merges are on main ".repeat(8)
    }

    /// Puts the open prompt on the shown bot's card, so the card holds the keys.
    fn card_open(state: &mut State) {
        let item = InboxItem {
            id: ItemId("q1".to_string()),
            bot_id: "hello".to_string(),
            question: "Ship the release?".to_string(),
            state: ItemState::Open,
            at: "2026-11-25T21:12:04.000Z".to_string(),
            expires_at: "2026-11-26T21:12:04.000Z".to_string(),
            ..InboxItem::default()
        };
        state.overlay = Some(Overlay {
            item_id: item.id.clone(),
            options: Vec::new(),
            item,
            phase: Phase::Idle,
            buffer: String::new(),
            caret: 0,
            rerun: None,
        });
        state.overlay_view.on_card = true;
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

    /// A ten-line draft shows six rows between the composer's rules, counts the four above them on the
    /// frame's top edge beside the bot's name, and stands every row between the frame's two sides.
    #[test]
    fn a_ten_line_draft_shows_six_rows_and_counts_the_four_above() {
        assert_eq!(crate::style::metrics::COMPOSER_MAX_ROWS, 6);
        let draft = (1..=10)
            .map(|n| format!("line {n}"))
            .collect::<Vec<_>>()
            .join("\n");
        let state = state_with(30, ChatMode::Typing, &draft);
        let block = chat_composer_block(&state, &look(), COLS.into(), true);
        assert_eq!(block.lines.len(), 6, "the rows the frame shows");
        let top = text(&drawn(block.top.expect("the top edge draws"), COLS));
        assert_eq!(
            top,
            format!("{} ↑ 4 more lines ──", "─".repeat(60)),
            "the top edge counts the rows above and names no bot"
        );
        let row = |at: usize| text(&drawn(block.lines[at].clone(), COLS));
        assert_eq!(row(0), "WRITE  hello ❯ line 5");
        assert_eq!(row(5), format!("{}line 10", " ".repeat(15)));
        assert!(
            block.bottom.is_none(),
            "the screen's rule closes the composer"
        );
        // The caret stands after the last row's text, past the chip and the prompt's columns.
        assert_eq!((block.caret_row, block.caret), (5, 22));
    }

    /// The ruled sheet draws no box: one plain rule across the width naming the bot, and the line
    /// under it with its side cells blank, so every column stays where the frame kept it; the
    /// screen's own rule under the page closes it, so it draws no second rule of its own.
    #[test]
    fn the_ruled_composer_stands_under_one_plain_rule() {
        let state = state_with(TALL_ROWS, ChatMode::Main, "");
        let block = chat_composer_block(&state, &look(), COLS.into(), true);
        assert_eq!(
            text(&drawn(block.top.expect("the top edge draws"), COLS)),
            "─".repeat(COLS.into())
        );
        assert!(block.bottom.is_none(), "the composer drew a second rule");
        assert_eq!(
            text(&drawn(block.lines[0].clone(), COLS)),
            "WRITE  hello ❯ Enter to type"
        );
    }

    /// A ruled edge still counts the draft rows it cannot show, the label standing on the plain
    /// rule with no corner after it.
    #[test]
    fn a_ruled_edge_counts_the_rows_outside_the_window() {
        let state = state_with(30, ChatMode::Typing, &long_draft());
        let block = chat_composer_block(&state, &look(), 40, true);
        let top = text(&drawn(block.top.expect("the top edge draws"), 40));
        assert!(top.starts_with('─'), "{top}");
        assert!(!top.contains("hello"), "{top}");
        assert!(top.ends_with(" more lines ──"), "{top}");
        assert!(!top.contains('╮') && !top.contains('╭'), "{top}");
    }

    /// The frame's top edge names no bot under the Nerd Font either, so no icon a face draws
    /// wider than its cell stands on the rule in front of a label.
    #[test]
    fn the_frame_names_no_bot_under_the_nerd_font() {
        let state = state_with(TALL_ROWS, ChatMode::Main, "");
        let font = look().with_nerd_font(true);
        let block = chat_composer_block(&state, &font, COLS.into(), true);
        let top = text(&drawn(block.top.expect("the top edge draws"), COLS));
        assert_eq!(top, "─".repeat(COLS.into()));
    }

    /// At rest the one line between the rules is the muted hint in a single weight, so it never
    /// reads heavier than the frame around it.
    #[test]
    fn composer_hint_draws_at_rest_in_one_muted_weight() {
        let state = state_with(TALL_ROWS, ChatMode::Main, "");
        let block = chat_composer_block(&state, &look(), COLS.into(), true);
        let hint = look().role(|roles| roles.hint);
        let buffer = drawn(block.lines[0].clone(), COLS);
        // The chip and the prompt with its space take the row's first fifteen cells.
        for column in 15..28u16 {
            assert_eq!(
                buffer[(column, 0)].modifier,
                hint.add_modifier,
                "the hint weight at {column}"
            );
        }
    }

    /// While typing an empty draft the prompt takes the typing weight, the caret holds the first
    /// blank past the prompt and its space, and the muted words follow one blank cell later.
    #[test]
    fn composer_hint_keeps_a_cell_for_the_caret_while_typing() {
        let state = state_with(TALL_ROWS, ChatMode::Typing, "");
        let block = chat_composer_block(&state, &look(), COLS.into(), true);
        assert_eq!(
            text(&drawn(block.lines[0].clone(), COLS)),
            "WRITE  hello ❯   Message hello"
        );
        assert_eq!((block.caret_row, block.caret), (0, 15));
        let buffer = drawn(block.lines[0].clone(), COLS);
        let typing = look().role(|roles| roles.composer_rule_typing);
        let hint = look().role(|roles| roles.hint);
        assert_eq!(buffer[(13, 0)].modifier, typing.add_modifier, "the prompt");
        assert_eq!(
            buffer[(15, 0)].modifier,
            hint.add_modifier,
            "the caret cell"
        );
        assert_eq!(
            buffer[(16, 0)].modifier,
            hint.add_modifier,
            "the cell of air"
        );
    }

    /// While the card holds the keys the composer gives way to the notice that the draft is kept,
    /// or to the way back to writing when no draft stands. The notice draws in the hint ink with
    /// no prompt glyph in front of it, whatever mode the composer stands in.
    #[test]
    fn composer_gives_way_to_the_draft_notice_while_the_card_holds_the_keys() {
        for (mode, draft, words) in [
            (ChatMode::Main, "", "Close the question to write to hello."),
            (
                ChatMode::Main,
                "half a thought",
                "Draft saved for hello. Close the question to resume writing.",
            ),
            (
                ChatMode::Typing,
                "half a thought",
                "Draft saved for hello. Close the question to resume writing.",
            ),
        ] {
            let mut state = state_with(TALL_ROWS, mode, draft);
            card_open(&mut state);
            assert_eq!(
                chat_hint(&state).as_deref(),
                Some(words),
                "{mode:?} {draft:?}"
            );
            let block = chat_composer_block(&state, &look(), COLS.into(), true);
            let row = text(&drawn(block.lines[0].clone(), COLS));
            // The notice starts in the page's own text column, with no chip and no prompt.
            assert_eq!(row, words, "{mode:?} {draft:?}");
            assert!(!row.contains('❯'), "{mode:?} {draft:?}: {row}");
            assert!(!row.contains(CHIP_MODE), "{mode:?} {draft:?}: {row}");
            let hint = look().role(|roles| roles.hint);
            let buffer = drawn(block.lines[0].clone(), COLS);
            assert_eq!(
                buffer[(0, 0)].modifier,
                hint.add_modifier,
                "the notice keeps the hint ink in {mode:?} {draft:?}"
            );
        }
    }

    /// A draft draws after a bold prompt with one space between them, and the caret follows the
    /// text it sits in.
    #[test]
    fn composer_draws_the_draft_after_a_bold_prompt() {
        let state = state_with(TALL_ROWS, ChatMode::Typing, "zq7");
        let block = chat_composer_block(&state, &look(), COLS.into(), true);
        assert_eq!(
            text(&drawn(block.lines[0].clone(), COLS)),
            "WRITE  hello ❯ zq7"
        );
        assert_eq!((block.caret_row, block.caret), (0, 18));
        let typing = look().role(|roles| roles.composer_rule_typing);
        let buffer = drawn(block.lines[0].clone(), COLS);
        assert_eq!(buffer[(13, 0)].modifier, typing.add_modifier, "the prompt");
        assert_eq!(
            buffer[(15, 0)].symbol(),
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
            "❯ Enter to type"
        );
        assert_eq!((block.caret_row, block.caret), (0, 2));

        let typing = state_with(SHORT_ROWS, ChatMode::Typing, "zq7");
        let block = chat_composer_block(&typing, &look(), COLS.into(), false);
        assert_eq!(text(&drawn(block.lines[0].clone(), COLS)), "❯ zq7");
        assert_eq!((block.caret_row, block.caret), (0, 5));
    }

    /// The rule carries the counts of draft rows the window cannot show at its far end, the rows
    /// above the drawn ones and the rows below them, and a rule too narrow for a count keeps the
    /// bot's name and drops the count.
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
            chat_draft_rows(&state).len() > 6,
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
            // The top edge's first cell and the draft row's far side: the row's near end carries
            // the chip, which takes the footer's inks rather than the frame's.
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

    /// The chip names the mode and the bot in the footer's key inks in front of the prompt, and a
    /// page too narrow to keep the draft its fewest columns beside it drops the chip and keeps the
    /// frame's side and blank instead.
    #[test]
    fn the_chip_names_the_bot_and_drops_on_a_narrow_page() {
        let state = state_with(TALL_ROWS, ChatMode::Main, "");
        let block = chat_composer_block(&state, &look(), COLS.into(), true);
        let buffer = drawn(block.lines[0].clone(), COLS);
        let mode = look().role(|roles| roles.footer_key_primary);
        let name = look().role(|roles| roles.footer_key_secondary);
        assert_eq!(buffer[(0, 0)].symbol(), "W");
        assert_eq!(buffer[(0, 0)].modifier, mode.add_modifier, "the mode word");
        assert_eq!(buffer[(7, 0)].symbol(), "h");
        assert_eq!(buffer[(7, 0)].modifier, name.add_modifier, "the bot's name");

        let mut narrow = state_with(TALL_ROWS, ChatMode::Main, "");
        narrow.size.cols = 40;
        assert_eq!(
            composer_chip(&narrow),
            None,
            "the narrow page kept the chip"
        );
        let block = chat_composer_block(&narrow, &look(), 38, true);
        assert_eq!(
            text(&drawn(block.lines[0].clone(), 38)),
            "  ❯ Enter to type"
        );
    }
}
