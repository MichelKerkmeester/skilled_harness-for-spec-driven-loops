// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Page Screen
// ───────────────────────────────────────────────────────────────────

//! Draws the selected bot's page as one timeline: its title, the schedule line on top, then the
//! turns, the run events and the open questions in time order, newest last, and the composer.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::BTreeMap;

use ratatui::layout::Rect;
use ratatui::text::{Line, Span};

use crate::components::button_look::{button_cells, Shows};
use crate::components::clip_spans;
use crate::components::composer::{chat_composer_block, draft_start};
use crate::components::empty_state::note_line;
use crate::components::markdown::{md_spans, thought_spans};
use crate::components::pane_frame::{
    body_lines_rect, composer_window, list_rect, row_at, Body, Composer,
};
use crate::components::question_card::open_line;
use crate::components::schedule_line::{permissions_line, schedule_line, unread_line};
use crate::components::scroll_marker;
use crate::components::step_row::{
    box_ground, call_line, diff_lines, edit_lang, group_line, step_lines,
};
use crate::components::timeline_event::{
    block_lines, day_line, day_line_marked, event_line, expired_line, place_step_line, stop_line,
    talk_line,
};
use crate::components::turn;
use crate::components::welcome::{form_for_no_bot, welcome_rows, Form, Target};
use crate::components::working_line;
use crate::ids::{BotId, ItemId};
use crate::layout::chat::block::{
    block_rows, is_spoken, step_cells, talk_fold, BlockRow, MARK_CELLS,
};
use crate::layout::chat::kept::{
    kept_rows, part_cells, step_form, talk_step_rows, KeptDraw, KeptRow, NO_STEP,
};
use crate::layout::chat::talk::{
    back_words, leads_to_steps, page_answer, PageAnswer, TalkKind, TalkRow,
};
use crate::layout::chat::{
    card_overlay, chat_composer_framed, chat_draft_drawn_rows, chat_draft_rows, chat_draft_width,
    chat_failed_turn, chat_file_list_rows, chat_held_step, chat_notice, chat_notice_row,
    chat_permissions, chat_queued_rows, chat_schedule_row, chat_search_line, chat_search_open,
    chat_top_rows, chat_transcript_rows, chat_window, chat_window_counted, chat_window_rows,
    entry_run, file_list_window, folded_question_hint, folded_question_stands, input_air_rows,
    page_has_composer, page_holds_card, page_previewed, question_page, question_rect, rename_line,
    step_column, talk_rows, viewer_lines, viewer_max, viewer_rows, viewer_width,
    working_blank_above, working_line_rows, working_line_stands, ChatLine, MESSAGE_TEXT_COLUMN,
};
use crate::layout::live::{
    body_column, cut_to, step_rows_within, text_column as live_text_column, verb_column,
};
use crate::layout::overlay::card::card_view;
use crate::layout::pane::geometry;
use crate::model::ItemEntry;
use crate::state::{
    bot_name, chat_held, chat_held_step_words, chat_queued_line, file_list_matches,
    notice_key_label, page_has_events, page_items, page_schedule, page_stale, page_unread,
    refusal_of, refusal_words, shown_timeline, working_row, Button, NoticeKey, PageItem, PagePart,
    PaneState, RunStep, State, StepLine, StepLineKind, StepRows,
};
use crate::style::look::Look;
use crate::style::sheet::THINKING;
use crate::text::age::local_clock;
use crate::text::draft::{draft_caret, draft_index_at};
use crate::text::{clip, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The note a stale transcript draws under its messages.
const STALE_NOTE: &str = "  Messages from the last successful read stay on screen.";

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The drawn kept rows of one page, by run id, each with the identity the page's lines name.
type KeptPage = BTreeMap<String, Vec<((u64, usize), Line<'static>)>>;

/// What every line of one drawing of the page shares.
struct PageDraw<'a> {
    /// The page's entries.
    items: &'a [PageItem],
    /// The bot the page belongs to.
    bot: &'a BotId,
    /// The cells of a line.
    width: usize,
    /// Whether nothing is left folded.
    whole: bool,
    /// The lines of the run at work, laid out once for all of them.
    block: Vec<Line<'static>>,
    /// The drawn rows of the finished runs whose kept steps stand in the window.
    kept: KeptPage,
    /// The display lines of the transcript below a scrolled window.
    below: usize,
}

/// One page line, styled by the entry it belongs to: a turn's line here, and a day line, a run or
/// a question's line through the bot page, out of the page's items.
fn chat_line(state: &State, look: &Look, page: &PageDraw, line: &ChatLine) -> Line<'static> {
    let width = page.width;
    match line {
        ChatLine::EarlierLines(lines) => scroll_marker::earlier_line(*lines, width, look),
        // Where the page keys move the talk the marker names the one that reaches what is under
        // it. Elsewhere it names the messages there and the jump to them.
        ChatLine::Newer(_) if page.below > 0 && keys_page_the_talk(state) => {
            scroll_marker::talk_below_line(page.below, width, look)
        }
        ChatLine::Newer(n) => scroll_marker::newer_line(*n, width, look),
        ChatLine::Below(n) => scroll_marker::below_line(*n, width, look, !page_holds_card(state)),
        ChatLine::Text(text) => turn::text_line(state, look, text, width),
        ChatLine::Head(index) => turn::head_line(state, look, *index, width),
        ChatLine::FailedText(text, first) => turn::failed_text_line(text, *first, look, width),
        ChatLine::SentText(text, first, carries_mark) => {
            turn::sent_text_line(text, *first, *carries_mark, look, width)
        }
        ChatLine::SendingMark => turn::sending_mark_line(look, width),
        ChatLine::FailedNote => match chat_failed_turn(state) {
            Some(failed) => turn::failed_note_line(&failed.reason, look, width),
            None => Line::from(""),
        },
        ChatLine::StaleNote => note_line(look, STALE_NOTE, width),
        ChatLine::Day(_)
        | ChatLine::DayMarked(..)
        | ChatLine::Event(..)
        | ChatLine::Closing(_)
        | ChatLine::Kept(..)
        | ChatLine::Step(_)
        | ChatLine::Card(..)
        | ChatLine::Answer(..)
        | ChatLine::Expired(_) => timeline_line(state, look, page, line).unwrap_or_default(),
        ChatLine::Blank => Line::from(""),
    }
}

/// Whether PgDn moves the page: no list and no help stands over it and no question holds the keys.
fn keys_page_the_talk(state: &State) -> bool {
    state.palette.is_none() && state.help.is_none() && !page_holds_card(state)
}

/// The rows the page draws above its timeline: the bot's name in a preview, the schedule line, the
/// permissions that stand and the line naming a source that did not read. As many as
/// `chat_top_rows` counts, so the rows below never move.
pub fn top_lines(state: &State, look: &Look, width: usize) -> Vec<Line<'static>> {
    let mut lines = Vec::new();
    if chat_top_rows(state) == 0 {
        return lines;
    }
    if let Some(bot) = state
        .chat_view
        .bot
        .as_ref()
        .filter(|_| page_previewed(state))
    {
        lines.push(clip_spans(
            vec![Span::styled(
                printable(&bot_name(state, &bot.0)),
                look.role(|roles| roles.pane_title_focus),
            )],
            width,
            look.glyph(|glyphs| glyphs.ellipsis),
        ));
    }
    if !chat_composer_framed(state) {
        return lines;
    }
    if let Some(schedule) = page_schedule(state).filter(|_| chat_schedule_row(state)) {
        let stale = page_stale(state);
        lines.push(schedule_line(state, look, &schedule, stale, width));
    }
    if let Some(active) = chat_permissions(state) {
        lines.push(permissions_line(look, active, width));
    }
    if let Some(unread) = page_unread(state) {
        let error = shown_timeline(state).and_then(|shown| shown.error.as_deref());
        lines.push(unread_line(look, unread, error, width));
    }
    lines
}

/// One timeline line the transcript does not draw itself: a day line, a run, a line of a
/// question or of an answer, absent for every other line.
fn timeline_line(
    state: &State,
    look: &Look,
    page: &PageDraw,
    line: &ChatLine,
) -> Option<Line<'static>> {
    let (items, width) = (page.items, page.width);
    match line {
        ChatLine::Day(day) => Some(day_line(state, look, *day, width)),
        ChatLine::DayMarked(day, hidden) => {
            Some(day_line_marked(state, look, *day, *hidden, width))
        }
        ChatLine::Event(at, row) => match items.get(*at)? {
            PageItem::Run(run) if *row > 0 && run.run_id == state.steps.run_id => page
                .block
                .get(*row - 1)
                .cloned()
                .or_else(|| Some(event_line(state, look, run, *row, width))),
            PageItem::Run(run) => Some(event_line(state, look, run, *row, width)),
            _ => None,
        },
        ChatLine::Closing(at) => {
            let run = entry_run(state, items.get(*at)?)?;
            Some(event_line(state, look, run, 0, width))
        }
        ChatLine::Step(row) => page.block.get(*row).cloned(),
        ChatLine::Kept(run_id, step, row) => page
            .kept
            .get(run_id.as_str())?
            .iter()
            .find(|((at_step, at_row), _)| *at_step == *step && *at_row == *row)
            .map(|(_, line)| line.clone()),
        ChatLine::Card(at, row) | ChatLine::Answer(at, row) => {
            let rows = talk_rows(state, items.get(*at)?, width, page.whole);
            Some(talk_line(look, rows.get(*row)?, width))
        }
        ChatLine::Expired(at) => match items.get(*at)? {
            PageItem::Expired(group) => {
                let (expired, withdrawn) = crate::state::folded_counts(group);
                Some(expired_line(
                    look,
                    expired,
                    withdrawn,
                    crate::state::all_permissions(group),
                    state.timelines.expired_open.contains(&page.bot.0),
                    width,
                ))
            }
            _ => None,
        },
        _ => None,
    }
}

/// The drawn kept rows of the runs the given lines name, each run drawn once for all its rows.
fn kept_draw(state: &State, look: &Look, width: usize, lines: &[ChatLine]) -> KeptPage {
    let mut runs: Vec<&str> = Vec::new();
    for line in lines {
        if let ChatLine::Kept(run_id, ..) = line {
            if !runs.contains(&run_id.as_str()) {
                runs.push(run_id.as_str());
            }
        }
    }
    runs.into_iter()
        .map(|run_id| (run_id.to_string(), kept_lines(state, look, run_id, width)))
        .collect()
}

/// The drawn rows of one finished run's kept steps, each with the identity the page's lines name.
fn kept_lines(
    state: &State,
    look: &Look,
    run_id: &str,
    width: usize,
) -> Vec<((u64, usize), Line<'static>)> {
    let rows = kept_rows(state, run_id, width);
    let mut drawn: Vec<((u64, usize), Line<'static>)> = Vec::with_capacity(rows.len());
    let mut at = 0;
    while at < rows.len() {
        let row = &rows[at];
        match row.draw {
            KeptDraw::Step => {
                // A tool's rows draw through the steps view, which wants the step's whole rows at
                // once, so they are drawn together here.
                let number = row.step.unwrap_or(NO_STEP);
                let mut end = at + 1;
                while end < rows.len()
                    && rows[end].step == Some(number)
                    && matches!(rows[end].draw, KeptDraw::Step)
                {
                    end += 1;
                }
                let lines = kept_step_lines(state, look, run_id, number, width);
                debug_assert_eq!(lines.len(), end - at, "the row list and the draw agree");
                for (row, line) in lines.into_iter().enumerate() {
                    drawn.push(((number, row), line));
                }
                at = end;
            }
            _ => {
                let identity = (row.step.unwrap_or(NO_STEP), row.row);
                drawn.push((identity, kept_row_line(state, look, run_id, row, width)));
                at += 1;
            }
        }
    }
    drawn
}

/// The rows of one kept step, drawn as the steps view draws them and placed at the page's step
/// column: the head of the run already gives the time, so the clock column the steps view lays
/// out is dropped, and one blank stands in front of every row that draws.
fn kept_step_lines(
    state: &State,
    look: &Look,
    run_id: &str,
    number: u64,
    width: usize,
) -> Vec<Line<'static>> {
    let Some(store) = state.steps_of(run_id) else {
        return Vec::new();
    };
    let Some(step) = store.steps.iter().find(|step| step.number == number) else {
        return Vec::new();
    };
    let (cells, fold) = step_form(state, width);
    let full = u16::try_from(width).unwrap_or(u16::MAX);
    let lines = talk_step_rows(step_rows_within(step, true, cells, fold, false));
    let rows = StepRows {
        width: cells,
        fold,
        lines,
        ..StepRows::default()
    };
    let ground = box_ground(&step.record, fold, look);
    step_lines(
        step,
        &rows,
        false,
        state.now,
        state.local_offset,
        cells,
        look,
    )
    .into_iter()
    .map(|line| place_step_line(line, full, ground))
    .collect()
}

/// One row of a finished run that is not a tool's row: its head, a quiet note, a row of a thought
/// or of speech, or a blank.
fn kept_row_line(
    state: &State,
    look: &Look,
    run_id: &str,
    row: &KeptRow,
    width: usize,
) -> Line<'static> {
    match &row.draw {
        KeptDraw::Note(words) => {
            let column = MESSAGE_TEXT_COLUMN;
            let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
            Line::from(vec![
                Span::raw(" ".repeat(column)),
                Span::styled(
                    cut_to(words, width.saturating_sub(column), ellipsis),
                    look.role(|roles| roles.row_meta),
                ),
            ])
        }
        KeptDraw::Spoken { thinks, line } => kept_spoken_line(look, *thinks, line, row.row, width),
        KeptDraw::Calls(numbers) => {
            let Some(store) = state.steps_of(run_id) else {
                return Line::default();
            };
            let calls: Vec<&RunStep> = numbers
                .iter()
                .filter_map(|number| store.steps.iter().find(|step| step.number == *number))
                .collect();
            quiet_calls_line(state, look, &calls, width)
        }
        KeptDraw::Quiet(line) => match line.kind {
            StepLineKind::Air => Line::default(),
            _ => {
                let column = MESSAGE_TEXT_COLUMN;
                let cells = u16::try_from(width.saturating_sub(column)).unwrap_or(u16::MAX);
                // The language of the file the row belongs to, where its step says which.
                let lang = row.step.and_then(|number| {
                    state
                        .steps_of(run_id)
                        .and_then(|store| store.steps.iter().find(|step| step.number == number))
                        .and_then(|step| edit_lang(step, line))
                });
                indent(
                    diff_lines(std::slice::from_ref(line), cells, look, lang)
                        .into_iter()
                        .next()
                        .unwrap_or_default(),
                    column,
                )
            }
        },
        KeptDraw::Blank | KeptDraw::Step => Line::default(),
    }
}

/// One row of a kept thought or of speech: its mark in front of the first row, and no title, since
/// the ink says already which of the two it is.
fn kept_spoken_line(
    look: &Look,
    thinks: bool,
    row: &StepLine,
    at: usize,
    width: usize,
) -> Line<'static> {
    let column = step_column();
    let ink = match thinks {
        true => look.role(|roles| roles.thought),
        false => look.role(|roles| roles.turn_text),
    };
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let room = width.saturating_sub(column + MARK_CELLS);
    if row.is_blank() && at > 0 {
        return Line::default();
    }
    let mark = match (at, thinks) {
        // The count above the end of a cut text would read as its first words behind its mark.
        (0, _) if row.kind == StepLineKind::More => Span::styled(
            look.glyph(|glyphs| glyphs.fold_closed),
            look.role(|roles| roles.row_meta),
        ),
        (0, true) => Span::styled(look.glyph(|_| THINKING), look.role(|roles| roles.hint)),
        (0, false) => Span::styled(look.glyph(|glyphs| glyphs.reply), ink),
        _ => Span::raw(" "),
    };
    let mut spans = vec![Span::raw(" ".repeat(column)), mark, Span::raw(" ")];
    match &row.md {
        Some(md) if thinks => spans.extend(thought_spans(look, md)),
        Some(md) => spans.extend(md_spans(look, md, true)),
        None => {
            let ink = match row.kind {
                StepLineKind::More => look.role(|roles| roles.row_meta),
                _ => ink,
            };
            spans.push(Span::styled(cut_to(&row.text, room, ellipsis), ink));
        }
    }
    Line::from(spans)
}

/// The rows of the run at work, drawn quiet: a row of calls reads as one line, a tool that never
/// folds keeps its changed lines, and no row stands on a box. A small window draws one line a
/// step, as before, so it keeps the old drawing whole.
fn quiet_block_lines(state: &State, look: &Look, width: usize) -> Vec<Line<'static>> {
    let rows = block_rows(state, width);
    if rows
        .iter()
        .all(|row| row.line.is_none() && row.calls.is_none())
    {
        return block_lines(state, look, width);
    }
    let column = step_column();
    let mut lines = Vec::with_capacity(rows.len());
    let mut at = 0;
    while at < rows.len() {
        let row = &rows[at];
        if row.about {
            let line = row
                .line
                .as_ref()
                .map_or_else(Line::default, |row| about_line(look, row, column, width));
            lines.push(line);
            at += 1;
            continue;
        }
        if let Some(calls) = &row.calls {
            lines.push(quiet_calls_line(state, look, calls, width));
            at += 1;
            continue;
        }
        // The rows of one step draw together: speech with its mark, a tool quiet, any other step
        // as the steps view draws it.
        let number = row.step.number;
        let mut end = at + 1;
        while end < rows.len() {
            let next = &rows[end];
            if next.about || next.calls.is_some() || next.step.number != number {
                break;
            }
            end += 1;
        }
        let chunk = &rows[at..end];
        let whole: Vec<StepLine> = chunk.iter().filter_map(|row| row.line.clone()).collect();
        debug_assert_eq!(whole.len(), chunk.len(), "a whole row carries its line");
        let step = row.step;
        let drawn = match (is_spoken(step), step.record.record.as_str()) {
            (true, _) => {
                let thinks = step.record.record == "thinking";
                spoken_lines(look, &whole, thinks, column, width)
            }
            (false, "tool") => quiet_tool_lines(look, step, &whole, width),
            (false, _) => step_view_lines(state, look, step, whole, width),
        };
        lines.extend(drawn);
        at = end;
    }
    lines
}

/// The one line of a row of calls: the sentence of two or more, the own line of one, indented to
/// the page's text column.
fn quiet_calls_line(state: &State, look: &Look, calls: &[&RunStep], width: usize) -> Line<'static> {
    let column = step_column();
    let cells = u16::try_from(width.saturating_sub(column)).unwrap_or(u16::MAX);
    let line = match calls {
        [] => Line::default(),
        [one] => call_line(one, state.now, cells, look),
        many => group_line(many, cells, look),
    };
    indent(line, column)
}

/// A line indented to the page's text column, where it holds any words at all.
fn indent(mut line: Line<'static>, column: usize) -> Line<'static> {
    if column > 0 && !line.spans.is_empty() {
        line.spans.insert(0, Span::raw(" ".repeat(column)));
    }
    line
}

/// The rows under a tool's call line on the quiet page, drawn through `diff_lines`, so only the lines an edit changed stand on a ground. The air of a box draws as
/// the blank row it always was, with no box to stand in.
fn quiet_tool_lines(
    look: &Look,
    step: &RunStep,
    rows: &[StepLine],
    width: usize,
) -> Vec<Line<'static>> {
    // The rows under the head start at the words' column, where a message's words start.
    let cells = u16::try_from(width.saturating_sub(MESSAGE_TEXT_COLUMN)).unwrap_or(u16::MAX);
    rows.iter()
        .map(|row| match row.kind {
            StepLineKind::Air => Line::default(),
            _ => indent(
                diff_lines(std::slice::from_ref(row), cells, look, edit_lang(step, row))
                    .into_iter()
                    .next()
                    .unwrap_or_default(),
                MESSAGE_TEXT_COLUMN,
            ),
        })
        .collect()
}

/// A row about the block itself: how many steps it leaves out.
fn about_line(look: &Look, row: &StepLine, column: usize, width: usize) -> Line<'static> {
    if row.is_blank() {
        return Line::default();
    }
    let ink = look.role(|roles| roles.row_meta);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let room = width.saturating_sub(column + MARK_CELLS);
    Line::from(vec![
        Span::raw(" ".repeat(column)),
        Span::styled(look.glyph(|glyphs| glyphs.fold_closed), ink),
        Span::raw(" "),
        Span::styled(cut_to(&row.text, room, ellipsis), ink),
    ])
}

/// The rows of a thought or of speech: its mark in front of the first one, and no title, since
/// the ink says already which of the two it is.
fn spoken_lines(
    look: &Look,
    rows: &[StepLine],
    thinks: bool,
    column: usize,
    width: usize,
) -> Vec<Line<'static>> {
    let ink = match thinks {
        true => look.role(|roles| roles.thought),
        false => look.role(|roles| roles.turn_text),
    };
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let room = width.saturating_sub(column + MARK_CELLS);
    let line = |(at, row): (usize, &StepLine)| {
        if row.is_blank() && at > 0 {
            return Line::default();
        }
        let mark = match (at, thinks) {
            // The count above the end of a cut text would read as its first words behind its mark.
            (0, _) if row.kind == StepLineKind::More => Span::styled(
                look.glyph(|glyphs| glyphs.fold_closed),
                look.role(|roles| roles.row_meta),
            ),
            (0, true) => Span::styled(look.glyph(|_| THINKING), look.role(|roles| roles.hint)),
            (0, false) => Span::styled(look.glyph(|glyphs| glyphs.reply), ink),
            _ => Span::raw(" "),
        };
        let mut spans = vec![Span::raw(" ".repeat(column)), mark, Span::raw(" ")];
        match &row.md {
            Some(md) if thinks => spans.extend(thought_spans(look, md)),
            Some(md) => spans.extend(md_spans(look, md, true)),
            None => {
                let ink = match row.kind {
                    StepLineKind::More => look.role(|roles| roles.row_meta),
                    _ => ink,
                };
                spans.push(Span::styled(cut_to(&row.text, room, ellipsis), ink));
            }
        }
        Line::from(spans)
    };
    rows.iter().enumerate().map(line).collect()
}

/// The rows of a step that is not a tool, as the steps view draws them, placed at the page's step
/// column: the head of the run already gives the time, so the clock column the steps view lays
/// out is dropped, and the ground of a box covers the indent as well, where a step has one.
fn step_view_lines(
    state: &State,
    look: &Look,
    step: &RunStep,
    rows: Vec<StepLine>,
    width: usize,
) -> Vec<Line<'static>> {
    let cells = step_cells(width);
    let full = u16::try_from(width).unwrap_or(u16::MAX);
    let fold = talk_fold(state);
    let rows = StepRows {
        width: cells,
        fold,
        lines: rows,
        ..StepRows::default()
    };
    let ground = box_ground(&step.record, fold, look);
    step_lines(
        step,
        &rows,
        false,
        state.now,
        state.local_offset,
        cells,
        look,
    )
    .into_iter()
    .map(|line| place_step_line(line, full, ground))
    .collect()
}

/// Keep the first day beside the schedule. The pane fills unused rows below the transcript
/// so the composer stays fixed as new turns arrive.
fn transcript_lines(
    state: &State,
    look: &Look,
    bot: &BotId,
    width: usize,
    rows: usize,
) -> Vec<Line<'static>> {
    let (window, below) = chat_window_counted(state, width, rows);
    let items = page_items(state);
    // The transcript reads plain on the page: no exchange stands on a sheet of its own.
    // The open card is measured once for all its rows.
    let open = match window.iter().any(|line| matches!(line, ChatLine::Card(..))) {
        true => card_view(state).filter(|open| open.boxed),
        false => None,
    };
    let page = PageDraw {
        items: &items,
        bot,
        width,
        whole: false,
        block: quiet_block_lines(state, look, width),
        kept: kept_draw(state, look, width, &window),
        below,
    };
    window
        .iter()
        .map(|line| match (line, &open) {
            (ChatLine::Card(at, row), Some(open)) if is_open_card(state, items.get(*at)) => {
                open_line(look, open, *row, width)
            }
            _ => {
                let drawn = chat_line(state, look, &page, line);
                lit_take_back(state, look, &items, line, drawn, width)
            }
        })
        .collect()
}

/// A line of an answer with its way back lit while the pointer stands on it.
fn lit_take_back(
    state: &State,
    look: &Look,
    items: &[PageItem],
    line: &ChatLine,
    drawn: Line<'static>,
    width: usize,
) -> Line<'static> {
    let Some(over @ Button::TakeBack(under)) = state.hover.as_ref() else {
        return drawn;
    };
    match take_back_cells(state, items, line, width) {
        Some((id, from, to)) if id == *under => {
            let armed = state.armed.as_ref().and_then(|armed| armed.button.as_ref());
            let shows = Shows {
                over: true,
                pressed: armed == Some(over),
                ..Shows::default()
            };
            button_cells(look, drawn, from..to, shows)
        }
        _ => drawn,
    }
}

/// Whether an item of the page is the question whose card is open.
fn is_open_card(state: &State, item: Option<&PageItem>) -> bool {
    matches!(item, Some(PageItem::Card(card)) if card_overlay(state, card).is_some())
}

/// The cell of the terminal's caret in the words of an open card that stands as a box on the page.
/// A card that takes the window places its caret itself.
pub fn card_caret(state: &State, look: &Look, area: Rect) -> Option<(u16, u16)> {
    let (row, column) = card_view(state).filter(|open| open.boxed)?.caret?;
    let (_, x, y) = open_card_rows(state, area)
        .into_iter()
        .find(|(of, ..)| *of == row)?;
    let x = x.checked_add(u16::try_from(column).ok()?)?;
    (x < list_rect(area, look.titles_rows()).right()).then_some((x, y))
}

/// The rows of the open card's box that the page shows: the row of the card, then its first cell.
pub fn open_card_rows(state: &State, area: Rect) -> Vec<(usize, u16, u16)> {
    let under = u16::try_from(crate::layout::chat::chat_composer_taken(
        state,
        usize::from(area.height),
    ))
    .unwrap_or(u16::MAX);
    let list = body_lines_rect(area, state.title_row(), state.conversation(), under);
    let width = geometry(area, state.title_row()).width;
    let items = page_items(state);
    let top = chat_top_rows(state);
    chat_window(state, width, chat_window_rows(state))
        .iter()
        .enumerate()
        .filter_map(|(at, line)| {
            let ChatLine::Card(item, row) = line else {
                return None;
            };
            let y = list.y.checked_add(u16::try_from(top + at).ok()?)?;
            let open = y < list.bottom() && is_open_card(state, items.get(*item));
            open.then_some((*row, list.x, y))
        })
        .collect()
}

/// Which end of the transcript a click on one cell jumps to: `Some(true)` on the earlier marker,
/// `Some(false)` on the newer one, absent on every other cell.
pub fn marker_at(state: &State, look: &Look, area: Rect, column: u16, row: u16) -> Option<bool> {
    state.chat_view.bot.as_ref()?;
    let (body, composer) = chat_pane(state, look, area);
    let width = geometry(area, look.titles_rows()).width;
    let rows = chat_window_rows(state);
    let window = chat_window(state, width, rows);
    let pad = chat_top_rows(state);
    let mut keys: Vec<Option<bool>> = vec![None; body.lines.len()];
    for (at, line) in window.iter().enumerate() {
        let end = match line {
            // The marker that stands under part of the first message still has lines above it to
            // page up to, and the count a day line carries hides lines above it too, while the
            // blank row at the top of the conversation carries no key at all.
            ChatLine::EarlierLines(_) | ChatLine::DayMarked(..) => true,
            ChatLine::Newer(_) => false,
            _ => continue,
        };
        if let Some(slot) = keys.get_mut(pad + at) {
            *slot = Some(end);
        }
    }
    row_at(
        area,
        look.titles_rows(),
        state.conversation(),
        composer.as_ref(),
        &keys,
        column,
        row,
    )
}

/// The answer of the open card under one cell, by the number that chooses it. Absent off its
/// answers and while something covers it.
pub fn card_answer_at(
    state: &State,
    look: &Look,
    area: Rect,
    column: u16,
    row: u16,
) -> Option<(ItemId, usize)> {
    let id = state.overlay.as_ref()?.item_id.clone();
    let open = card_view(state)?;
    let numbered = |line: usize| {
        let (number, ..) = open
            .answers
            .iter()
            .find(|(_, start, end)| (*start..*end).contains(&line))?;
        Some((id.clone(), *number))
    };
    if !open.boxed {
        if state.run_sheet() || state.live.is_some() {
            return None;
        }
        return numbered(usize::from(row.checked_sub(question_rect(state).y)?));
    }
    // The cells beside the box belong to the page.
    let cell = column.checked_sub(list_rect(area, look.titles_rows()).x)?;
    if usize::from(cell) >= open.width {
        return None;
    }
    page_row_at(state, look, area, column, row, |item, line| {
        card_overlay(state, item)?;
        numbered(line)
    })
}

/// A question at rest under one cell of the page. A click on any of its rows opens it with nothing
/// chosen. The answers of the open card are [`card_answer_at`]'s.
pub fn card_reply_at(
    state: &State,
    look: &Look,
    area: Rect,
    column: u16,
    row: u16,
) -> Option<ItemId> {
    if question_page(state) {
        return None;
    }
    page_row_at(state, look, area, column, row, |card, _| {
        let rests = card_overlay(state, card).is_none() && takes_click(state, card);
        rests.then(|| card.id.clone())
    })
}

/// What a click on a row of the talk reaches.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum TalkHit {
    /// The steps of the newest run, at the step of this number where the row belongs to one.
    Steps(Option<u64>),
    /// A whole thought, which a click folds to one line and opens again.
    Thought(u64),
    /// A row of calls, whose output a click opens where it stands or folds again: the run and
    /// the numbers of the calls the row names.
    Tool(String, Vec<u64>),
    /// The way back from the answer to this question.
    TakeBack(ItemId),
    /// An answered question, which the whole talk shows with nothing folded.
    Answer(ItemId),
}

/// The run and the calls a line of the talk names for the toggle of their output: the one line a
/// row of calls draws, whether the sentence of a group or the own line of one call. Absent on
/// every other row, so a click or the toggle key reaches only what it names, and never a card row
/// or an answer.
pub fn tool_calls_in_line(
    state: &State,
    items: &[PageItem],
    width: usize,
    line: &ChatLine,
) -> Option<(String, Vec<u64>)> {
    let block = |row: usize| {
        let rows = block_rows(state, width);
        let row = rows.get(row)?;
        let calls = row.toggled_calls()?;
        let run_id = state.steps.run_id.clone()?;
        Some((run_id, calls))
    };
    match line {
        ChatLine::Step(row) => block(*row),
        ChatLine::Event(at, row) => match items.get(*at)? {
            // The rows under a run's head are its block only while the run is the one the page
            // follows; another run's detail row names no call, and neither does the head.
            PageItem::Run(run) if *row > 0 && run.run_id == state.steps.run_id => block(row - 1),
            _ => None,
        },
        ChatLine::Kept(run_id, step, at) => {
            let row = kept_rows(state, run_id, width)
                .into_iter()
                .find(|row| row.step.unwrap_or(NO_STEP) == *step && row.row == *at)?;
            match row.draw {
                KeptDraw::Calls(numbers) => Some((run_id.clone(), numbers)),
                _ => None,
            }
        }
        _ => None,
    }
}

/// The call a row under its line offers to open or fold: the summary that names the key and the
/// count of the output lines folded away above. A click takes the offer, while the toggle key keeps
/// to the lines that name their calls.
fn call_offered_in_line(
    state: &State,
    items: &[PageItem],
    width: usize,
    line: &ChatLine,
) -> Option<(String, Vec<u64>)> {
    let offers =
        |part: PagePart| matches!(part, PagePart::Above | PagePart::Summary { hint: true, .. });
    let block = |row: usize| {
        let rows = block_rows(state, width);
        let row = rows.get(row)?;
        row.line.as_ref().filter(|line| offers(line.part))?;
        Some((state.steps.run_id.clone()?, vec![row.step.number]))
    };
    match line {
        ChatLine::Step(row) => block(*row),
        ChatLine::Event(at, row) => match items.get(*at)? {
            PageItem::Run(run) if *row > 0 && run.run_id == state.steps.run_id => block(row - 1),
            _ => None,
        },
        ChatLine::Kept(run_id, step, at) => {
            let row = kept_rows(state, run_id, width)
                .into_iter()
                .find(|row| row.step.unwrap_or(NO_STEP) == *step && row.row == *at)?;
            match row.draw {
                KeptDraw::Quiet(line) if offers(line.part) => Some((run_id.clone(), vec![*step])),
                _ => None,
            }
        }
        _ => None,
    }
}

/// What a click on one cell of the talk reaches, absent off the rows of a run and of an answer and
/// while something covers the page.
pub fn talk_hit_at(
    state: &State,
    look: &Look,
    area: Rect,
    column: u16,
    row: u16,
) -> Option<TalkHit> {
    let width = geometry(area, look.titles_rows()).width;
    let cell = usize::from(column.checked_sub(list_rect(area, look.titles_rows()).x)?);
    page_line_at(state, look, area, column, row, |items, line| {
        // A row of calls opens and folds its output where it stands, so the click never reaches
        // the steps view from it.
        let named = tool_calls_in_line(state, items, width, line)
            .or_else(|| call_offered_in_line(state, items, width, line));
        if let Some((run, calls)) = named {
            return Some(TalkHit::Tool(run, calls));
        }
        let step = |row: usize| {
            let rows = block_rows(state, width);
            rows.get(row).map(|row| {
                let number = row.step.number;
                match row.line.is_some() && !row.about && row.step.record.record == "thinking" {
                    true => TalkHit::Thought(number),
                    false => TalkHit::Steps(Some(number)),
                }
            })
        };
        match line {
            ChatLine::Step(row) => step(*row),
            ChatLine::Event(at, row) => match items.get(*at)? {
                PageItem::Run(run) if leads_to_steps(state, run) => {
                    step(row.saturating_sub(1)).or(Some(TalkHit::Steps(None)))
                }
                _ => None,
            },
            ChatLine::Closing(at) => entry_run(state, items.get(*at)?)
                .filter(|run| leads_to_steps(state, run))
                .map(|_| TalkHit::Steps(None)),
            ChatLine::Answer(at, row) => {
                let item = items.get(*at)?;
                // The steps held are of the newest run, so an ask before it opens none.
                if let PageItem::Ask { newest, .. } = item {
                    return newest.then_some(TalkHit::Steps(None));
                }
                let PageItem::Answer(asked, given) = item else {
                    return None;
                };
                let answer = page_answer(state, asked, *given);
                let rows = talk_rows(state, item, width, false);
                Some(answer_hit(&answer, rows.get(*row)?, cell, width))
            }
            _ => None,
        }
    })
    .or_else(|| working_line_hit_at(state, look, area, column, row))
}

/// The steps hit on the fixed working row. The transcript hit map has no row for this line now,
/// so the fixed block supplies the same `Steps(None)` target its transcript row had before.
fn working_line_hit_at(
    state: &State,
    look: &Look,
    area: Rect,
    column: u16,
    row: u16,
) -> Option<TalkHit> {
    if !working_line_stands(state) || state.too_small() || welcome_form(state).is_some() {
        return None;
    }
    let covered = state.palette.is_some()
        || state.help.is_some()
        || state.health.is_some()
        || state.viewer.is_some()
        || state.rename.is_some()
        || state.live.is_some()
        || state.permissions.is_some()
        || state.elsewhere.is_some()
        || state.chat_detail;
    if covered {
        return None;
    }
    let (body, composer) = chat_pane(state, look, area);
    let mut keys: Vec<Option<TalkHit>> = vec![None; body.lines.len()];
    // The working row stands above the blank row that parts it from the input's upper rule on a
    // conversation page, and above the air rows the line takes on any other page.
    let at = match state.conversation() {
        true => body.lines.len().checked_sub(1 + input_air_rows(state))?,
        false => body.lines.len().checked_sub(working_line_rows(state))?,
    };
    *keys.get_mut(at)? = Some(TalkHit::Steps(None));
    row_at(
        area,
        look.titles_rows(),
        state.conversation(),
        composer.as_ref(),
        &keys,
        column,
        row,
    )
}

/// Whether a click on a row of an answer lands on its way back or on the answer itself.
fn answer_hit(answer: &PageAnswer, row: &TalkRow, cell: usize, width: usize) -> TalkHit {
    let id = answer.item.id.clone();
    match back_cells(row, width).contains(&cell) {
        true => TalkHit::TakeBack(id),
        false => TalkHit::Answer(id),
    }
}

/// The cells of the way back on a row of an answer, none where the row carries none.
fn back_cells(row: &TalkRow, width: usize) -> std::ops::Range<usize> {
    let words = row.back.map_or(0, |back| back_words(back).chars().count());
    match row.kind {
        TalkKind::Back => row.column..row.column + words,
        _ => width - words.min(width)..width,
    }
}

/// The way back a line of the talk carries: whose answer it takes back, its first cell and one past
/// its last.
pub fn take_back_cells(
    state: &State,
    items: &[PageItem],
    line: &ChatLine,
    width: usize,
) -> Option<(ItemId, usize, usize)> {
    let ChatLine::Answer(at, row) = line else {
        return None;
    };
    let item = items.get(*at)?;
    let PageItem::Answer(asked, given) = item else {
        return None;
    };
    let answer = page_answer(state, asked, *given);
    let rows = talk_rows(state, item, width, false);
    let cells = back_cells(rows.get(*row)?, width);
    (!cells.is_empty()).then(|| (answer.item.id.clone(), cells.start, cells.end))
}

/// What `of` reads on the row of a question's card under one cell of the page, handed the card and
/// which of its rows it is.
fn page_row_at<T: Clone>(
    state: &State,
    look: &Look,
    area: Rect,
    column: u16,
    row: u16,
    of: impl Fn(&ItemEntry, usize) -> Option<T>,
) -> Option<T> {
    page_line_at(state, look, area, column, row, |items, line| {
        let ChatLine::Card(item, line) = line else {
            return None;
        };
        match items.get(*item)? {
            PageItem::Card(card) => of(card, *line),
            _ => None,
        }
    })
}

/// What `of` reads on the row of the talk under one cell of the page, handed the page's entries and
/// the row.
fn page_line_at<T: Clone>(
    state: &State,
    look: &Look,
    area: Rect,
    column: u16,
    row: u16,
    of: impl Fn(&[PageItem], &ChatLine) -> Option<T>,
) -> Option<T> {
    state.chat_view.bot.as_ref()?;
    // A sheet, the menu or the viewer covers the page.
    let covered = state.palette.is_some()
        || state.help.is_some()
        || state.health.is_some()
        || state.viewer.is_some()
        || state.rename.is_some()
        || state.live.is_some()
        || state.permissions.is_some()
        || state.elsewhere.is_some()
        || state.chat_detail;
    if covered || state.too_small() {
        return None;
    }
    if welcome_form(state).is_some() {
        return None;
    }
    let items = page_items(state);
    let (body, composer) = chat_pane(state, look, area);
    let width = geometry(area, look.titles_rows()).width;
    let pad = chat_top_rows(state);
    let mut keys: Vec<Option<T>> = vec![None; body.lines.len()];
    for (at, line) in chat_window(state, width, chat_window_rows(state))
        .iter()
        .enumerate()
    {
        if let Some(slot) = keys.get_mut(pad + at) {
            *slot = of(&items, line);
        }
    }
    row_at(
        area,
        look.titles_rows(),
        state.conversation(),
        composer.as_ref(),
        &keys,
        column,
        row,
    )
}

/// Whether a card at rest still waits on an answer, so a click opens it.
fn takes_click(state: &State, card: &crate::model::ItemEntry) -> bool {
    crate::state::waiting_items(state).iter().any(|item| {
        item.id == card.id
            && crate::model::parse_utc(&item.expires_at).is_none_or(|until| until > state.now)
    })
}

/// The welcome block's form while the chosen bot's conversation holds no turn: loading, refused or
/// ready. Absent once a turn is there or a send is out, so the block never covers a turn.
fn welcome_form(state: &State) -> Option<Form> {
    let bot = state.chat_view.bot.as_ref()?;
    // A question the cursor is on is the page's business while its other reads are still out or
    // failed, so the card draws in place of the block that would say so.
    if page_holds_card(state) {
        return None;
    }
    // A held composer takes no line, so an empty conversation gives the refusal's step instead of
    // the send line. A held refusal with no step of its own reads as the failed read below.
    if chat_held(state).is_some() && state.chat.rows.messages.is_empty() {
        if let Some(step) = chat_held_step_words(state) {
            return Some(Form::Refused(vec![step.to_string()]));
        }
        return Some(read_failed_form(state, bot));
    }
    match state.chat.pane_state() {
        PaneState::Loading => Some(Form::Loading(bot.0.clone())),
        PaneState::Error => Some(read_failed_form(state, bot)),
        // A page with runs or questions draws them, so the block stands only on a page with nothing
        // to tell yet.
        _ if state.chat.rows.messages.is_empty()
            && state.chat_view.sending_to_chosen().is_none()
            && !page_has_events(state) =>
        {
            Some(Form::Ready(bot.0.clone()))
        }
        _ => None,
    }
}

/// The failure state a failed read draws: the bot it could not load and the cause the read came
/// back with. A known refusal reads as its sentence, the words the notice row gives it; any other
/// failure reads as the first line the read came back with.
fn read_failed_form(state: &State, bot: &BotId) -> Form {
    let first = state
        .chat
        .error
        .as_deref()
        .and_then(|line| line.lines().next())
        .unwrap_or_default();
    let cause = match refusal_of(first) {
        Some((reason, detail)) => refusal_words(&reason, &detail).0,
        None => first.to_string(),
    };
    Form::ReadFailed {
        bot: bot.0.clone(),
        cause,
    }
}

/// The welcome block's click target at one screen cell, absent on every other cell.
pub fn welcome_at(state: &State, look: &Look, area: Rect, column: u16, row: u16) -> Option<Target> {
    let (form, rows, head) = match state.chat_view.bot.as_ref() {
        Some(_) => (
            welcome_form(state)?,
            chat_transcript_rows(state),
            chat_top_rows(state),
        ),
        None => (
            form_for_no_bot(state),
            geometry(area, look.titles_rows()).visible,
            0,
        ),
    };
    let (body, composer) = chat_pane(state, look, area);
    let width = geometry(area, look.titles_rows()).width;
    let mut keys: Vec<Option<Vec<(usize, usize, Target)>>> = vec![None; body.lines.len()];
    for (at, (_, targets)) in welcome_rows(state, look, &form, width, rows)
        .into_iter()
        .enumerate()
    {
        if let Some(slot) = keys.get_mut(head + at) {
            *slot = Some(targets);
        }
    }
    let targets = row_at(
        area,
        look.titles_rows(),
        state.conversation(),
        composer.as_ref(),
        &keys,
        column,
        row,
    )?;
    let list = list_rect(area, look.titles_rows());
    let cell = usize::from(column.checked_sub(list.x)?);
    targets
        .into_iter()
        .find(|(start, end, _)| cell >= *start && cell < *end)
        .map(|(_, _, target)| target)
}

/// The cells a notice's key label takes on its row, and the key it runs.
type KeyCells = (usize, usize, NoticeKey);

/// The notice row: the failure's mark, its first line clipped to leave room, then the key that
/// acts on it, with the column range that key's label takes.
fn notice_line(
    state: &State,
    look: &Look,
    width: usize,
) -> Option<(Line<'static>, Option<KeyCells>)> {
    if !chat_notice_row(state) {
        return None;
    }
    let (line, key) = chat_notice(state)?;
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let label = key.map(|key| (notice_key_label(state, key), key));
    let tail = label.map_or(0, |(label, _)| label.len() + 3 + separator.chars().count());
    let first = line.text.lines().next().unwrap_or_default();
    let mut spans: Vec<Span<'static>> = Vec::new();
    let mut used = 0;
    if key.is_some() {
        let mark = look.glyph(|glyphs| glyphs.failed);
        spans.push(Span::styled(
            format!("{mark} "),
            look.role(|roles| roles.mark_failed),
        ));
        used += mark.chars().count() + 1;
    }
    let text = clip(
        &printable(first),
        width.saturating_sub(used + tail),
        ellipsis,
    );
    used += unicode_width::UnicodeWidthStr::width(text.as_str());
    // A failure the row marks reads in the error role, so the send that did not go out stands
    // apart from the transcript above it, while a notice that reports no failure stays plain.
    let reason = if key.is_some() {
        look.role(|roles| roles.turn_failed)
    } else {
        look.role(|roles| roles.status_failed)
    };
    spans.push(Span::styled(text, reason));
    let mut range = None;
    if let Some((label, key)) = label {
        spans.push(Span::styled(
            format!(" {separator} "),
            look.role(|roles| roles.row_meta),
        ));
        let start = used + 2 + separator.chars().count();
        spans.push(Span::styled(label, look.role(|roles| roles.row)));
        range = Some((start, start + label.len(), key));
    }
    Some((Line::from(spans), range))
}

/// The key a click on the notice row's key label runs, absent on every other cell.
pub fn notice_at(
    state: &State,
    look: &Look,
    area: Rect,
    column: u16,
    row: u16,
) -> Option<NoticeKey> {
    let (body, composer) = chat_pane(state, look, area);
    let width = geometry(area, look.titles_rows()).width;
    let (_, range) = notice_line(state, look, width)?;
    let (start, end, key) = range?;
    let mut keys: Vec<Option<()>> = vec![None; body.lines.len()];
    let at = body.lines.len().checked_sub(1 + rows_below_notice(state))?;
    *keys.get_mut(at)? = Some(());
    row_at(
        area,
        look.titles_rows(),
        state.conversation(),
        composer.as_ref(),
        &keys,
        column,
        row,
    )?;
    let list = list_rect(area, look.titles_rows());
    let cell = usize::from(column.checked_sub(list.x)?);
    (cell >= start && cell < end).then_some(key)
}

/// The rows the pane draws between the notice row and the composer: the held step, the search
/// line, the queued block, the file list, the folded question and the working row with the air
/// under it, in that order.
fn rows_below_notice(state: &State) -> usize {
    usize::from(chat_held_step(state).is_some())
        + usize::from(chat_search_open(state))
        + chat_queued_rows(state)
        + chat_file_list_rows(state)
        + usize::from(folded_question_stands(state))
        + working_line_rows(state)
        + input_air_rows(state)
}

/// The open file list's rows, directly above the composer: a window of the matching files around
/// the highlighted one, or a row that says the list is being read or found no file, then the
/// list's keys. The highlighted path takes the selected-row role, and a path is drawn as text.
fn file_list_lines(state: &State, look: &Look, width: usize) -> Vec<Line<'static>> {
    let Some(list) = state.file_list.as_ref() else {
        return Vec::new();
    };
    if chat_file_list_rows(state) == 0 {
        return Vec::new();
    }
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let matches = file_list_matches(state);
    let mut lines = Vec::new();
    if list.files.is_none() {
        lines.push(note_line(
            look,
            &format!("  listing files{ellipsis}"),
            width,
        ));
    } else if matches.is_empty() {
        lines.push(note_line(look, "  no files", width));
    } else {
        let window = file_list_window(state);
        let first = list.selected.saturating_sub(window - 1);
        for (index, path) in matches.iter().enumerate().skip(first).take(window) {
            let chosen = index == list.selected;
            let mark = if chosen {
                look.glyph(|glyphs| glyphs.focus_mark)
            } else {
                " "
            };
            let role = if chosen {
                look.role(|roles| roles.row_selected)
                    .patch(look.role(|roles| roles.row_picked))
            } else {
                look.role(|roles| roles.row)
            };
            lines.push(Line::styled(
                clip(&format!("  {mark} {}", printable(path)), width, ellipsis),
                role,
            ));
        }
    }
    let up = look.glyph(|glyphs| glyphs.arrow_up);
    let down = look.glyph(|glyphs| glyphs.arrow_down);
    lines.push(Line::styled(
        clip(
            &format!("  {up}{down} move {separator} Enter insert {separator} Esc close"),
            width,
            ellipsis,
        ),
        look.role(|roles| roles.hint),
    ));
    lines
}

/// The queued block in the fixed block: the first held line, then when it goes out and the key
/// that takes it back. A row too narrow for the long sentence keeps the key.
fn queued_rows(state: &State, look: &Look, width: usize) -> Vec<Line<'static>> {
    let Some(queued) = chat_queued_line(state) else {
        return Vec::new();
    };
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let arrow = look.glyph(|glyphs| glyphs.queued_arrow);
    let quiet = look.role(|roles| roles.row_meta);
    let first = queued.text.lines().next().unwrap_or_default();
    let more = match queued.text.lines().nth(1) {
        Some(_) => format!(" {ellipsis}"),
        None => String::new(),
    };
    let key = state.alt_key.chord("Up");
    let mut sends = format!(" {arrow} Sends when this reply is in {separator} {key} takes it back");
    if unicode_width::UnicodeWidthStr::width(sends.as_str()) > width {
        sends = format!(" {arrow} {key} takes it back");
    }
    [format!(" Queued: {}{more}", printable(first)), sends]
        .into_iter()
        .map(|row| Line::styled(clip(&row, width, ellipsis), quiet))
        .collect()
}

/// Whether a click lands on a row of the queued block.
pub fn queued_at(state: &State, look: &Look, area: Rect, column: u16, row: u16) -> bool {
    chat_queued_line(state).is_some() && {
        let (body, composer) = chat_pane(state, look, area);
        let mut keys: Vec<Option<()>> = vec![None; body.lines.len()];
        // The file list, folded question and working row with its air draw under the queued block.
        let below = chat_file_list_rows(state)
            + usize::from(folded_question_stands(state))
            + working_line_rows(state)
            + input_air_rows(state);
        let end = body.lines.len().saturating_sub(below);
        for slot in keys
            .iter_mut()
            .take(end)
            .skip(end.saturating_sub(chat_queued_rows(state)))
        {
            *slot = Some(());
        }
        row_at(
            area,
            look.titles_rows(),
            state.conversation(),
            composer.as_ref(),
            &keys,
            column,
            row,
        )
        .is_some()
    }
}

/// The draft index a click on one composer cell puts the caret at, absent off the composer's own
/// draft rows. The rows are found as the pane paints them: the last row of the body, less the
/// bottom rule, holds the composer's last row, and each row shows the draft row its scroll reached.
pub fn composer_index_at(
    state: &State,
    look: &Look,
    area: Rect,
    column: u16,
    row: u16,
) -> Option<usize> {
    let (_, composer) = chat_pane(state, look, area);
    let composer = composer?;
    // A conversation draws its composer lines from the first row under the body, with no pane rule
    // inset, and its input rows stand between the two rules, above the footer's two rows.
    if state.conversation() {
        let (first, kept) = composer_window(
            composer.lines.len(),
            composer.caret_row,
            usize::from(area.height),
        );
        let under = u16::try_from(kept).unwrap_or(u16::MAX);
        let body_rect = body_lines_rect(area, look.titles_rows(), true, under);
        if column < area.x
            || column >= area.right()
            || row < body_rect.bottom()
            || row >= area.bottom()
        {
            return None;
        }
        // The composer's drawn window starts on the row under the body lines.
        let line = first + usize::from(row - body_rect.bottom());
        // The first line is the rule above the input and the last three are the rule under it and
        // the footer's two rows, so only the rows between them hold the draft's text.
        if line == 0 || line + 3 >= composer.lines.len() {
            return None;
        }
        let draft = &state.chat_view.draft;
        let width = chat_draft_width(state);
        let rows = chat_draft_rows(state);
        let drawn = composer.lines.len().saturating_sub(4);
        let start = draft_start(state, &rows, drawn);
        // The lead — a blank, the prompt and a blank — takes the row's first three cells.
        let cell = usize::from(column - area.x).saturating_sub(3);
        let at = start + (line - 1);
        return Some(draft_index_at(draft, width, at, cell));
    }
    // The composer stands at the foot of the text inside the pane's rule, not of the whole pane.
    let g = geometry(area, look.titles_rows());
    let text = g.list;
    let under = composer.rows_under();
    let framed =
        composer.top.is_some() && usize::from(text.height) >= composer.lines.len() + 1 + under;
    let under = if framed { under } else { 0 };
    let height = composer
        .lines
        .len()
        .clamp(1, usize::from(text.height).max(1));
    let last = text
        .y
        .checked_add(text.height)?
        .checked_sub(1 + u16::try_from(under).ok()?)?;
    let first = last.checked_sub(u16::try_from(height - 1).ok()?)?;
    if row < first || row > last {
        return None;
    }
    if column < g.list.x || column >= g.list.right() {
        return None;
    }
    let draft = &state.chat_view.draft;
    let width = chat_draft_width(state);
    let rows = chat_draft_rows(state);
    let start = if framed {
        draft_start(state, &rows, chat_draft_drawn_rows(state))
    } else {
        draft_caret(draft, width, state.chat_view.caret).0
    };
    // The prompt and its space take the row's first two cells, framed or bare.
    let cell = usize::from(column - g.list.x).saturating_sub(2);
    let at = start + usize::from(row - first);
    Some(draft_index_at(draft, width, at, cell))
}

/// How a row of a change joins the row above in a copy. A row the wrap carried on joins it, so a
/// wrapped line pastes as one. Every other row starts a line of its own.
fn code_join(line: Option<&StepLine>) -> crate::text::markdown::Join {
    let code = line.filter(|line| line.part == PagePart::Code);
    code.map_or(crate::text::markdown::Join::Line, |line| line.join)
}

/// The column a row of the run at work starts its words on, past the mark the page draws in front
/// of them, so a copy takes the words alone. Every row's words start at the message's column: a
/// tool's head past its dot, its diff and output rows on their own text, which keeps its sign, a
/// row of calls and the count line past their mark, and a small window's one line a step past its
/// mark and verb. A nested step keeps the indent the steps view gives it.
fn block_row_words_column(row: &BlockRow, width: usize, quiet: bool) -> usize {
    let full = u16::try_from(width).unwrap_or(u16::MAX);
    let nest = body_column(&row.step.record, full).saturating_sub(live_text_column(full));
    if !quiet {
        // A small window draws one line a step: a thought or a word said behind its mark and
        // verb, any other step as its head line.
        return match &row.words {
            Some(_) => step_column() + MARK_CELLS + verb_column(full),
            None => MESSAGE_TEXT_COLUMN + nest,
        };
    }
    if row.about || row.calls.is_some() {
        return MESSAGE_TEXT_COLUMN;
    }
    let step = row.step;
    let tool = step.record.record == "tool";
    let head = row
        .line
        .as_ref()
        .is_some_and(|line| line.kind == StepLineKind::Head);
    let base = match (is_spoken(step), tool) {
        (false, false) => MESSAGE_TEXT_COLUMN + nest,
        _ => MESSAGE_TEXT_COLUMN,
    };
    let part = row.line.as_ref().map_or(0, |line| part_cells(line.part));
    match (tool, head) {
        (true, false) => MESSAGE_TEXT_COLUMN + part,
        _ => base,
    }
}

/// Builds the chat pane's body for whichever state its remote derives, with the composer's rows.
/// What each drawn transcript row holds, by screen row, so a copy and a link read the message's
/// own text: a text row names the column its text starts on and how it joins the row above, and a
/// head or a marker, which a copy leaves out, holds `None`. A row of the run at work names the
/// column its words start on, past its indent and mark. Empty off a conversation.
pub fn transcript_rows(
    state: &State,
    area: Rect,
) -> Vec<(u16, Option<(u16, crate::text::markdown::Join)>)> {
    if state.chat_view.bot.is_none() || question_page(state) {
        return Vec::new();
    }
    if welcome_form(state).is_some() {
        return Vec::new();
    }
    let under = u16::try_from(crate::layout::chat::chat_composer_taken(
        state,
        usize::from(area.height),
    ))
    .unwrap_or(u16::MAX);
    // The body lines are drawn in the one rectangle the draw and the clicks read: a conversation
    // draws them from the area's first row, any other screen from the pane's text rect inside its
    // rules, and both leave the composer's rows at the foot out.
    let list = body_lines_rect(area, state.title_row(), state.conversation(), under);
    let (first_row, last_row) = (list.y, list.bottom());
    let width = geometry(area, state.title_row()).width;
    let rows = chat_window_rows(state);
    let window = chat_window(state, width, rows);
    let pad = chat_top_rows(state);
    // A message's words start in the mark's column; the kept rows name their own.
    let from = list.x.saturating_add(MESSAGE_TEXT_COLUMN as u16);
    // The kept rows of one run are laid out once for all the window's rows of it.
    let mut kept_cache: BTreeMap<String, Vec<KeptRow>> = BTreeMap::new();
    // The rows of the run at work are laid out once for all the window's rows of it, and read the
    // way the page draws them: whole rows where any row carries its line, one line a step else.
    let items = page_items(state);
    let block = block_rows(state, width);
    let quiet = block
        .iter()
        .any(|row| row.line.is_some() || row.calls.is_some());
    window
        .iter()
        .enumerate()
        .filter_map(|(at, line)| {
            let kind = match line {
                ChatLine::Text(text) => {
                    // A row the wrap continued repeats the quote bars, which a copy leaves out.
                    let bars = match text.join {
                        crate::text::markdown::Join::Line => 0,
                        _ => text.md.as_ref().map_or(0, |md| md.bar_cells()),
                    };
                    Some((from.saturating_add(bars), text.join))
                }
                ChatLine::Kept(run_id, step, row) => {
                    // A copy takes the row's words without its indent and mark.
                    let rows = kept_cache
                        .entry(run_id.clone())
                        .or_insert_with(|| kept_rows(state, run_id, width));
                    let kept = rows
                        .iter()
                        .find(|kept| kept.step.unwrap_or(NO_STEP) == *step && kept.row == *row)?;
                    let line = match &kept.draw {
                        KeptDraw::Quiet(line) => Some(line),
                        _ => None,
                    };
                    Some((list.x.saturating_add(kept.from as u16), code_join(line)))
                }
                // A copy takes a row of the run at work from its words on, past its indent,
                // mark and branches.
                ChatLine::Step(row) => {
                    let row = block.get(*row)?;
                    let from = block_row_words_column(row, width, quiet);
                    Some((
                        list.x.saturating_add(from as u16),
                        code_join(row.line.as_ref()),
                    ))
                }
                ChatLine::Event(at, row) => match items.get(*at)? {
                    // The rows under a run's head are its block only while the run is the one
                    // the page follows; the head itself and another run's rows copy as drawn.
                    PageItem::Run(run) if *row > 0 && run.run_id == state.steps.run_id => {
                        let row = block.get(*row - 1)?;
                        let from = block_row_words_column(row, width, quiet);
                        Some((
                            list.x.saturating_add(from as u16),
                            code_join(row.line.as_ref()),
                        ))
                    }
                    _ => return None,
                },
                ChatLine::Head(_)
                | ChatLine::EarlierLines(_)
                | ChatLine::Newer(_)
                | ChatLine::Below(_) => None,
                _ => return None,
            };
            let y = first_row.checked_add(u16::try_from(pad + at).ok()?)?;
            (y < last_row).then_some((y, kind))
        })
        .collect()
}

/// The full-screen viewer's lines: the whole transcript from its first drawn line, as many as its
/// rows hold, each styled as the pane styles it.
pub fn viewer_body(state: &State, look: &Look) -> Vec<Line<'static>> {
    let Some(bot) = state.chat_view.bot.as_ref() else {
        return Vec::new();
    };
    let width = viewer_width(state);
    let lines = viewer_lines(state);
    let items = page_items(state);
    let top = state.viewer.unwrap_or(0).min(viewer_max(state));
    let shown: Vec<ChatLine> = lines
        .iter()
        .skip(top)
        .take(viewer_rows(state))
        .cloned()
        .collect();
    let page = PageDraw {
        items: &items,
        bot,
        width,
        whole: true,
        block: quiet_block_lines(state, look, width),
        kept: kept_draw(state, look, width, &shown),
        below: 0,
    };
    shown
        .iter()
        .map(|line| chat_line(state, look, &page, line))
        .collect()
}

/// The question to stop the run while no working line stands to carry it, as while the page still
/// loads or could not be read. `Enter` sends only what stood on the screen, so the question always
/// stands somewhere.
fn stop_line_alone(state: &State, look: &Look, bot: &BotId, width: usize) -> Option<Line<'static>> {
    // The working line's own draw carries the question, so no second one stands in the talk.
    if state.timelines.stop_asks.as_ref() != Some(&bot.0) || working_line_stands(state) {
        return None;
    }
    let began = working_row(state, &bot.0).map(|row| local_clock(&row.at, state.local_offset));
    stop_line(state, look, &began.unwrap_or_default(), width)
}

pub fn chat_pane(state: &State, look: &Look, area: Rect) -> (Body, Option<Composer>) {
    // The chat holds one column at every width, so beside the bots sidebar it starts at the pane's
    // own first column, where the blank column and the divider in front of the pane are the margin
    // the other bodies keep.
    let g = geometry(area, look.titles_rows());
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let bot = state.chat_view.bot.as_ref();
    let pane = state.chat.pane_state();
    let framed = chat_composer_framed(state);
    // The transcript's own rows, which the caption, the composer and the ask have already left.
    let rows = chat_transcript_rows(state);
    // The page keeps no row naming the open bots: the bots list and the slash commands reach them,
    // so the pane's title row stays empty on every view.
    let title = Line::from("");
    // The schedule line and what else is known of the bot stand above the timeline, under its name
    // while the panel holds the keys and the page is only its preview.
    let top = top_lines(state, look, g.width);
    let head = top.len();
    let mut lines: Vec<Line<'static>> = Vec::new();
    let mut composer: Option<Composer> = None;
    if let Some(bot) = bot {
        lines.extend(top);
        match pane {
            _ if welcome_form(state).is_some() => {
                if let Some(form) = welcome_form(state) {
                    lines.extend(
                        welcome_rows(state, look, &form, g.width, rows)
                            .into_iter()
                            .map(|(line, _)| line),
                    );
                }
                if page_has_composer(state) {
                    composer = Some(chat_composer_block(state, look, g.width, framed));
                }
            }
            _ => {
                lines.extend(transcript_lines(
                    state,
                    look,
                    bot,
                    g.width,
                    chat_window_rows(state),
                ));
                // An open question holds the keys, and in a preview nothing can be typed.
                if page_has_composer(state) {
                    composer = Some(chat_composer_block(state, look, g.width, framed));
                }
            }
        }
        // Every state that keeps a composer ends on the same rows, so the rule above it and the ask
        // in front of that rule never move when the conversation under them changes.
        if composer.is_some() || !page_has_composer(state) {
            lines.resize(head + rows, Line::from(""));
            if let Some(line) = stop_line_alone(state, look, bot, g.width) {
                if let Some(last) = lines[head..].last_mut() {
                    *last = line;
                }
            }
            if let Some(notice) = notice_line(state, look, g.width) {
                lines.push(notice.0);
            }
            if let Some(step) = chat_held_step(state) {
                lines.push(note_line(look, &format!("  {step}"), g.width));
            }
            if let Some(prompt) = state.rename.as_ref() {
                lines.push(Line::styled(
                    clip(&rename_line(&prompt.text, g.width), g.width, ellipsis),
                    look.role(|roles| roles.hint),
                ));
            } else if let Some(search) = chat_search_line(state) {
                lines.push(Line::styled(
                    clip(&format!("  {search}"), g.width, ellipsis),
                    look.role(|roles| roles.hint),
                ));
            }
            lines.extend(queued_rows(state, look, g.width));
            lines.extend(file_list_lines(state, look, g.width));
            // The folded question and the send's row dock in that order directly above the
            // input's top rule. The layout counts these same two presence predicates.
            if let Some(words) = folded_question_hint(state) {
                lines.push(Line::styled(
                    clip(&format!("  {words}"), g.width, ellipsis),
                    look.role(|roles| roles.hint),
                ));
            }
            if working_line_stands(state) {
                if state.conversation() {
                    // One blank parts the working line from the talk above it, where the layout
                    // keeps the row; the blank below it is the input's air row beneath.
                    if working_blank_above(state) {
                        lines.push(Line::from(""));
                    }
                    lines.push(working_line::line(state, look, g.width));
                } else {
                    lines.push(working_line::line(state, look, g.width));
                    for _ in 1..working_line_rows(state) {
                        lines.push(Line::from(""));
                    }
                }
            }
            if input_air_rows(state) > 0 {
                lines.push(Line::from(""));
            }
        }
    } else {
        let form = form_for_no_bot(state);
        lines.extend(
            welcome_rows(state, look, &form, g.width, g.visible)
                .into_iter()
                .map(|(line, _)| line),
        );
    }

    (Body { title, lines }, composer)
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::layout::chat::{chat_lines, chat_max_scroll};

    use crate::ids::ItemId;
    use crate::layout::frame::body_rect;
    use crate::model::{
        InboxItem, ItemState, Message, Role, RunEntry, ScheduleEntry, StandingGrant, StatusPayload,
        StatusRow, StepRecord, TimelineEntry, TimelinePayload, Transcript,
    };
    use crate::state::{ChatMode, Remote, Shown, Size, Zone};
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    /// The instant the fixture reads at, which every turn of it was written at.
    const NOW: &str = "2026-11-25T21:14:04.000Z";

    /// A look over the sheet at the colour tier a terminal with colour draws at.
    fn look() -> Look {
        Look::new(&SHEET, Tier::C256, false, false)
    }

    /// The words of one drawn line, as the pane draws them.
    fn words(line: &Line<'static>) -> String {
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    /// The words of every line the body holds, so a case reads the pane it drew. A row is read
    /// without its trailing blanks, which the band behind the operator's turn pads it with.
    fn rows(body: &Body) -> Vec<String> {
        body.lines
            .iter()
            .map(|line| words(line).trim_end().to_string())
            .collect()
    }

    /// The body one frame's pane draws, which is the half a case reads its rows and its title from.
    fn pane(state: &State, look: &Look, area: Rect) -> Body {
        chat_pane(state, look, area).0
    }

    /// The bot the pane draws.
    fn hello() -> BotId {
        BotId("hello".to_string())
    }

    /// A status read naming four bots, so a body at the sidebar's width draws the column of bots.
    fn bots() -> StatusPayload {
        StatusPayload {
            rows: ["archive", "digest", "hello", "nightly-report"]
                .iter()
                .map(|id| StatusRow {
                    kind: "bot".to_string(),
                    bot_id: (*id).to_string(),
                    ..StatusRow::default()
                })
                .collect(),
            ..StatusPayload::default()
        }
    }

    /// One message of the fixture transcript.
    fn message(role: Role, text: &str, by: &str) -> Message {
        Message {
            bot_id: "hello".to_string(),
            role,
            text: text.to_string(),
            at: NOW.to_string(),
            by: by.to_string(),
            ..Message::default()
        }
    }

    /// The two turns the transcript cases read: a question and the reply it got.
    fn messages() -> Vec<Message> {
        vec![
            message(Role::Human, "what changed on main since yesterday?", "ada"),
            message(
                Role::Bot,
                "Three merges: the lint fix, the changelog and the CI cache bump.",
                "bot",
            ),
        ]
    }

    /// The open ask of the drawn bot, so the folded row has an item to name.
    fn ask_item() -> InboxItem {
        InboxItem {
            id: ItemId("i1".to_string()),
            bot_id: "hello".to_string(),
            question: "Ship the release?".to_string(),
            state: ItemState::Open,
            ..InboxItem::default()
        }
    }

    /// The open ask of another bot, so the footer's cue has a bot to name.
    fn other_ask_item() -> InboxItem {
        InboxItem {
            id: ItemId("i2".to_string()),
            bot_id: "digest".to_string(),
            question: "Ship the notes?".to_string(),
            state: ItemState::Open,
            ..InboxItem::default()
        }
    }

    /// A chat state at one terminal size, with a landed transcript, a status read and one open ask,
    /// drawn at the body rectangle that size gives the pane.
    fn state_at(cols: u16, rows: u16) -> (State, Rect) {
        let now = crate::model::parse_utc(NOW).expect("the fixture instant parses");
        let mut state = State {
            size: Size { cols, rows },
            now,
            ..State::default()
        };
        state.status = Remote {
            rows: bots(),
            last_ok_at: Some(0),
            ..Remote::default()
        };
        state.chat = Remote {
            rows: Transcript {
                messages: messages(),
                ..Transcript::default()
            },
            last_ok_at: Some(now),
            ..Remote::default()
        };
        state.chat_view.bot = Some(hello());
        state.inbox = Remote {
            rows: vec![ask_item()],
            last_ok_at: Some(0),
            ..Remote::default()
        };
        let area = body_rect(&state);
        (state, area)
    }

    /// A conversation draws no row above its transcript: the title is empty, the page keeps no
    /// name, schedule, permissions or unread row, and the transcript opens on the first row. A page
    /// that holds only today names no day.
    #[test]
    fn the_page_opens_on_the_transcript_with_no_tab_strip() {
        let (state, area) = state_at(140, 40);
        let body = pane(&state, &look(), area);
        assert_eq!(words(&body.title), "", "the title row stays empty");
        assert_eq!(
            chat_top_rows(&state),
            0,
            "no name, schedule, permissions or unread row stands above the transcript"
        );
        let first = rows(&body).into_iter().find(|row| !row.is_empty());
        assert_eq!(
            first.as_deref(),
            Some(" \u{276f} what changed on main since yesterday?")
        );
    }

    /// A page that holds more than one day names each, since then the day tells the reader when a
    /// turn was.
    #[test]
    fn a_page_of_more_than_one_day_names_its_days() {
        let (mut state, area) = state_at(140, 40);
        let mut older = messages();
        older[0].at = "2026-11-24T21:14:00.000Z".to_string();
        state.chat.rows.messages = older;
        let drawn = rows(&pane(&state, &look(), area));
        for day in ["24 Nov", "Today"] {
            assert!(drawn.iter().any(|row| row == day), "{day}: {drawn:#?}");
        }
    }

    /// Your turn opens on the prompt mark and its words stand on the turn's band, and a reply
    /// opens on the round mark with its words starting in the same column, so the two voices part
    /// by their marks and the band. No head row carries a clock or a name.
    #[test]
    fn your_line_stands_behind_the_bar_and_a_reply_on_its_own_mark() {
        let (state, area) = state_at(140, 40);
        let look = look();
        let body = pane(&state, &look, area);
        let drawn = rows(&body);
        let top = drawn
            .iter()
            .position(|row| !row.is_empty())
            .expect("the transcript draws a turn");
        let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
        let reply = look.glyph(|glyphs| glyphs.reply);
        assert_eq!(
            drawn[top],
            format!(" {prompt} what changed on main since yesterday?")
        );
        assert_eq!(drawn[top + 1], "", "the reply's head row draws empty");
        assert_eq!(
            drawn[top + 2],
            format!(" {reply} Three merges: the lint fix, the changelog and the CI cache bump.")
        );
        // No row carries a clock time or a speaker's name.
        assert!(
            drawn.iter().all(|row| !row.contains("21:14")),
            "no clock on a message row: {drawn:#?}"
        );
        assert!(
            drawn
                .iter()
                .all(|row| !row.contains("  You") && !row.contains("  hello")),
            "no speaker name on a message row: {drawn:#?}"
        );
        let band = look.role(|roles| roles.turn_band);
        assert_eq!(
            body.lines[top].spans[0].style.fg,
            look.role(|roles| roles.turn_bar).fg,
            "the mark draws in the quiet role"
        );
        assert_eq!(
            body.lines[top].spans[1].style,
            look.role(|roles| roles.turn_text).patch(band),
            "your words draw in the transcript's own ink on the band"
        );
        assert_eq!(
            body.lines[top + 2].spans[2].style,
            look.role(|roles| roles.turn_text),
            "the reply's words draw in the transcript's own ink"
        );
    }

    /// The chat pane draws no box and no frame rule on a conversation: no rule stands above the
    /// transcript, no corner or side cell frames it, and the only rules on the page are the two
    /// that hold the input, with the footer's two quiet rows under them.
    #[test]
    fn the_chat_pane_draws_no_box() {
        let (state, _) = state_at(80, 24);
        let mut terminal = ratatui::Terminal::new(ratatui::backend::TestBackend::new(80, 24))
            .expect("the test terminal opens");
        terminal
            .draw(|frame| crate::screens::draw(frame, &state, &crate::Options::default()))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        let row = |y: u16| -> String { (0..80).map(|x| buffer[(x, y)].symbol()).collect() };
        // The input stands on the last five rows: a rule, its row, a rule, then the footer.
        assert_eq!(row(19), "\u{2500}".repeat(80), "the rule above the input");
        assert!(
            row(20).contains("\u{276f} Answer hello"),
            "the input's row: {}",
            row(20)
        );
        assert_eq!(row(21), "\u{2500}".repeat(80), "the rule under the input");
        assert_eq!(row(22).trim_end(), "hello", "the footer's first line");
        assert_eq!(row(23).trim_end(), "", "the footer's second line");
        // No rule stands above the input, and no box cell frames any row.
        for y in 0..19u16 {
            assert!(
                !row(y).contains('\u{2500}'),
                "a rule above the input at row {y}: {}",
                row(y)
            );
        }
        for y in 0..24u16 {
            let drawn: Vec<char> = row(y).chars().collect();
            for x in [0, 1, 78, 79] {
                assert!(
                    !"│╭╮╰╯".contains(drawn[x]),
                    "a box cell at row {y} column {x}: {}",
                    row(y)
                );
            }
        }
    }

    /// The page at a wide size draws no schedule line and no permissions row — the bots list and
    /// the slash commands reach those views — while the day heading stands over the day's turns
    /// and a message opens on its mark, with no clock and no name on its row.
    #[test]
    fn the_page_at_one_hundred_and_twenty_columns_draws_marked_messages_and_no_day() {
        let (mut state, _) = state_at(120, 40);
        // A scheduled bot with a standing grant: both views exist, and neither draws on the page.
        state.timelines.by_bot.insert(
            "hello".to_string(),
            Shown {
                payload: Some(TimelinePayload {
                    bot_id: "hello".to_string(),
                    transcript: "ok".to_string(),
                    runs: "ok".to_string(),
                    items: "ok".to_string(),
                    entries: vec![TimelineEntry::Schedule(ScheduleEntry {
                        summary: Some("Weekdays 09:00 UTC".to_string()),
                        next_fire_at: Some("2026-11-30T09:00:00.000Z".to_string()),
                    })],
                    ..TimelinePayload::default()
                }),
                error: None,
            },
        );
        state.grants.rows = vec![StandingGrant {
            bot_id: "hello".to_string(),
            covers: Some("action".to_string()),
            expires_at: "2026-11-26T21:14:04.000Z".to_string(),
            ..StandingGrant::default()
        }];
        let mut terminal = ratatui::Terminal::new(ratatui::backend::TestBackend::new(120, 40))
            .expect("the test terminal opens");
        terminal
            .draw(|frame| crate::screens::draw(frame, &state, &crate::Options::default()))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        let row = |y: u16| -> String { (0..120).map(|x| buffer[(x, y)].symbol()).collect() };
        let page: Vec<String> = (0..40).map(|y| row(y).trim_end().to_string()).collect();
        for gone in ["Schedule", "Permissions"] {
            assert!(
                page.iter().all(|row| !row.contains(gone)),
                "a {gone} row draws on the page: {page:?}"
            );
        }
        assert!(
            page.iter().all(|row| row != "Today"),
            "a page of today alone names no day: {page:?}"
        );
        // A message opens on its mark, and no message row carries a clock time or a name.
        let look = look();
        let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
        assert!(
            page.iter()
                .any(|row| row.starts_with(&format!(" {prompt} "))),
            "the operator's message opens on the prompt mark: {page:?}"
        );
        assert!(
            page.iter().all(|row| !row.contains("21:14")),
            "no clock time on a message row: {page:?}"
        );
    }

    /// While the bots panel holds the keys the page is a preview: the bot's name, its schedule, its
    /// permissions and the end of the talk. It has no message box and names no key.
    #[test]
    fn the_panel_preview_draws_the_name_the_facts_and_the_talk() {
        let (mut state, _) = state_at(100, 40);
        state.timelines.by_bot.insert(
            "hello".to_string(),
            Shown {
                payload: Some(TimelinePayload {
                    bot_id: "hello".to_string(),
                    entries: vec![
                        TimelineEntry::Schedule(ScheduleEntry {
                            summary: Some("every day at 02:00".to_string()),
                            next_fire_at: None,
                        }),
                        TimelineEntry::Run(RunEntry {
                            at: "2026-11-25T02:02:00.000Z".to_string(),
                            run_id: Some("r1".to_string()),
                            state: "failed".to_string(),
                            reason: Some("timeout".to_string()),
                            ..RunEntry::default()
                        }),
                    ],
                    ..TimelinePayload::default()
                }),
                error: None,
            },
        );
        state.grants.rows = vec![StandingGrant {
            bot_id: "hello".to_string(),
            covers: Some("action".to_string()),
            expires_at: "2026-11-26T21:14:04.000Z".to_string(),
            ..StandingGrant::default()
        }];
        state.zone = Zone::Panel;
        let area = body_rect(&state);
        let (body, composer) = chat_pane(&state, &look(), area);
        let drawn = rows(&body);
        assert_eq!(drawn[0], "hello", "{drawn:#?}");
        assert_eq!(drawn[1], "Schedule      every day at 02:00", "{drawn:#?}");
        assert_eq!(drawn[2], "Permissions   1 active", "{drawn:#?}");
        let page = drawn.join("\n");
        assert!(page.contains("Turn failed"), "{page}");
        assert!(page.contains("? hello asks"), "{page}");
        for gone in ["PREVIEW", "Open tab", "Last run", "Delivery"] {
            assert!(!page.contains(gone), "{gone:?} is drawn:\n{page}");
        }
        assert!(composer.is_none(), "nothing can be typed in a preview");
        state.zone = Zone::Pane;
        assert!(chat_pane(&state, &look(), area).1.is_some());
    }

    /// A click on a question at rest opens it with nothing chosen, and a click on the row of a run
    /// leads to its steps.
    #[test]
    fn a_click_on_the_talk_reaches_the_question_and_the_steps() {
        let (mut state, area) = state_at(80, 30);
        state.timelines.by_bot.insert(
            "hello".to_string(),
            Shown {
                payload: Some(TimelinePayload {
                    bot_id: "hello".to_string(),
                    entries: vec![TimelineEntry::Run(RunEntry {
                        at: "2026-11-25T21:15:00.000Z".to_string(),
                        run_id: Some("r1".to_string()),
                        state: "done".to_string(),
                        ..RunEntry::default()
                    })],
                    ..TimelinePayload::default()
                }),
                error: None,
            },
        );
        let (body, composer) = chat_pane(&state, &look(), area);
        let drawn = rows(&body);
        // The rectangle the body lines are drawn in, the same one the clicks read, so the click
        // lands on the row the words stand on rather than one row off it.
        let under = composer.as_ref().map_or(0, |composer| {
            u16::try_from(
                composer_window(
                    composer.lines.len(),
                    composer.caret_row,
                    usize::from(area.height),
                )
                .1,
            )
            .unwrap_or(u16::MAX)
        });
        let list = body_lines_rect(area, look().titles_rows(), state.conversation(), under);
        let row_of = |words: &str| {
            let at = drawn.iter().position(|row| row.contains(words));
            let at = at.unwrap_or_else(|| panic!("{words:?} is not drawn: {drawn:#?}"));
            list.y + u16::try_from(at).expect("a row of the frame")
        };
        let ask = row_of("Ship the release?");
        assert_eq!(
            card_reply_at(&state, &look(), area, list.x + 4, ask),
            Some(ItemId("i1".to_string()))
        );
        assert_eq!(talk_hit_at(&state, &look(), area, list.x + 4, ask), None);
        let run = row_of("Turn ended");
        assert_eq!(
            talk_hit_at(&state, &look(), area, list.x + 4, run),
            Some(TalkHit::Steps(None))
        );
        assert_eq!(card_reply_at(&state, &look(), area, list.x + 4, run), None);
    }

    /// A click lands on the row that was drawn, not one row off it: the drawn row of the run
    /// reaches its steps and the drawn rows of the resting question open it, and the rows beside
    /// them name neither.
    #[test]
    fn a_click_reaches_the_row_that_was_drawn() {
        for (cols, height) in [(80u16, 24u16), (120, 40)] {
            let (mut state, area) = state_at(cols, height);
            state.timelines.by_bot.insert(
                "hello".to_string(),
                Shown {
                    payload: Some(TimelinePayload {
                        bot_id: "hello".to_string(),
                        entries: vec![TimelineEntry::Run(RunEntry {
                            at: "2026-11-25T21:15:00.000Z".to_string(),
                            run_id: Some("r1".to_string()),
                            state: "done".to_string(),
                            ..RunEntry::default()
                        })],
                        ..TimelinePayload::default()
                    }),
                    error: None,
                },
            );
            let mut terminal =
                ratatui::Terminal::new(ratatui::backend::TestBackend::new(cols, height))
                    .expect("the test terminal opens");
            terminal
                .draw(|frame| crate::screens::draw(frame, &state, &crate::Options::default()))
                .expect("the frame draws");
            let buffer = terminal.backend().buffer();
            let drawn: Vec<String> = (0..height)
                .map(|y| (0..cols).map(|x| buffer[(x, y)].symbol()).collect())
                .collect();
            let row_of = |words: &str| -> u16 {
                let at = drawn.iter().position(|row| row.contains(words));
                at.map(|at| u16::try_from(at).expect("a row of the frame"))
                    .unwrap_or_else(|| panic!("{words:?} is not drawn: {drawn:#?}"))
            };
            let look = look();
            let column = area.x + 4;
            let at = |row: u16| -> String {
                format!("{cols}x{height} row {row}:\n{}", drawn.join("\n"))
            };
            // The drawn row of the run reaches its steps, and the rows beside it name no run.
            let run = row_of("Turn ended");
            assert_eq!(
                talk_hit_at(&state, &look, area, column, run),
                Some(TalkHit::Steps(None)),
                "{}",
                at(run)
            );
            assert_eq!(
                talk_hit_at(&state, &look, area, column, run.saturating_sub(1)),
                None,
                "{}",
                at(run)
            );
            assert_eq!(
                talk_hit_at(&state, &look, area, column, run + 1),
                None,
                "{}",
                at(run)
            );
            assert_eq!(
                card_reply_at(&state, &look, area, column, run),
                None,
                "{}",
                at(run)
            );
            // The drawn rows of the resting question open it, and the rows outside its card name
            // no question. A click on any of the card's own rows opens the same question.
            let head = row_of("? hello asks");
            let asked = row_of("Ship the release?");
            for row in head..=asked {
                assert_eq!(
                    card_reply_at(&state, &look, area, column, row),
                    Some(ItemId("i1".to_string())),
                    "{}",
                    at(row)
                );
                assert_eq!(
                    talk_hit_at(&state, &look, area, column, row),
                    None,
                    "{}",
                    at(row)
                );
            }
            assert_eq!(
                card_reply_at(&state, &look, area, column, head.saturating_sub(1)),
                None,
                "{}",
                at(head)
            );
            assert_eq!(
                card_reply_at(&state, &look, area, column, asked + 1),
                None,
                "{}",
                at(asked)
            );
        }
    }

    /// The input stands between two full-width rules at the foot of the page, with the footer's two
    /// quiet rows under them and nothing else below the transcript, and a click on the input's text
    /// row still lands the caret in the draft.
    #[test]
    fn the_input_stands_between_two_rules_with_the_footer_under_it() {
        let (mut state, area) = state_at(80, 24);
        state.branch = Some("main".to_string());
        state.chat_view.mode = ChatMode::Typing;
        state.chat_view.draft = "hello there".to_string();
        state.chat_view.caret = 11;
        let mut terminal = ratatui::Terminal::new(ratatui::backend::TestBackend::new(80, 24))
            .expect("the test terminal opens");
        terminal
            .draw(|frame| crate::screens::draw(frame, &state, &crate::Options::default()))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        let row = |y: u16| -> String { (0..80).map(|x| buffer[(x, y)].symbol()).collect() };
        // The composer's five rows are the last five of the page: rule, input, rule, two footer rows.
        assert_eq!(row(19), "\u{2500}".repeat(80), "the rule above the input");
        assert_eq!(
            row(20).trim_end(),
            " \u{276f} hello there",
            "the input opens on a blank, the prompt and a blank"
        );
        assert_eq!(row(21), "\u{2500}".repeat(80), "the rule under the input");
        assert_eq!(
            row(22).trim_end(),
            "main \u{b7} hello",
            "the footer names the branch and the bot"
        );
        assert_eq!(
            row(23).trim_end(),
            "",
            "the footer's second line holds no run"
        );
        for y in 0..24u16 {
            assert!(
                !row(y).contains("2 messages"),
                "a message count: {}",
                row(y)
            );
        }
        // The caret counts from the first composer line, the rule above the input.
        let composer = body_composer(&state, &look(), area);
        assert_eq!((composer.caret_row, composer.caret), (1, 14));
        // A click on the draft's sixth character puts the caret before it.
        let at = composer_index_at(&state, &look(), area, 3 + 5, 20);
        assert_eq!(at, Some(5));
    }
    /// A failed send stays above the input marked in the error role with its reason, and while
    /// its words wait in the input the row's key reads `Enter sends it again`.
    #[test]
    fn a_failed_send_reads_in_the_error_role_and_offers_to_send_it_again() {
        let (mut state, area) = state_at(140, 40);
        state.chat_view.mode = ChatMode::Typing;
        state.chat_view.draft = "@digest summarize the open review threads".to_string();
        state.last_error = Some(crate::state::StatusLine {
            source: crate::state::Source::ChatSend,
            text: "Not sent: the bots listener is not running".to_string(),
        });
        state.chat_view.notice_target = Some((hello(), None));
        let look = look();
        let body = pane(&state, &look, area);
        let notice = body
            .lines
            .iter()
            .find(|line| words(line).contains("Not sent"))
            .expect("the failed send draws its row");
        assert_eq!(
            words(notice),
            "× Not sent: the bots listener is not running · Enter sends it again"
        );
        assert_eq!(notice.spans[0].style, look.role(|roles| roles.mark_failed));
        assert_eq!(
            notice.spans[1].style,
            look.role(|roles| roles.turn_failed),
            "the reason reads in the error role"
        );
    }

    /// A refused send stands at the bottom of the transcript as the operator's own turn, with the
    /// reason and the key that sends it again under it in the error role, and the notice row above
    /// the input does not say it a second time.
    #[test]
    fn a_failed_send_stands_as_a_turn_with_its_reason_and_the_hint() {
        let (mut state, area) = state_at(140, 40);
        let text = "@digest summarize the open review threads";
        let reason = "Not sent: the bots listener is not running";
        state.chat_view.mode = ChatMode::Typing;
        state.chat_view.draft = text.to_string();
        state.chat_view.caret = text.chars().count();
        state.last_error = Some(crate::state::StatusLine {
            source: crate::state::Source::ChatSend,
            text: reason.to_string(),
        });
        state.chat_view.failed = Some(crate::state::ChatFailed {
            bot: hello(),
            conversation: None,
            text: text.to_string(),
            reason: reason.to_string(),
        });
        let look = look();
        let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
        let body = pane(&state, &look, area);
        let drawn = rows(&body);
        let at = drawn
            .iter()
            .position(|row| row == &format!(" {prompt} {text}"))
            .unwrap_or_else(|| panic!("no failed turn: {drawn:#?}"));
        let under = &drawn[at + 1];
        assert!(
            under.starts_with(&format!("  \u{d7} {reason}")),
            "{under:?}"
        );
        assert!(under.ends_with("Enter sends it again"), "{under:?}");
        assert_eq!(
            drawn.iter().filter(|row| row.contains(reason)).count(),
            1,
            "the reason is said once: {drawn:#?}"
        );
        let line = &body.lines[at + 1];
        assert!(
            line.spans
                .iter()
                .filter(|span| !span.content.trim().is_empty())
                .all(|span| span.style == look.role(|roles| roles.turn_failed)),
            "the reason and the hint read in the error role"
        );
    }

    /// A reply taller than the window, scrolled up a few lines, draws the chip that counts the
    /// lines above the window rather than the messages.
    #[test]
    fn a_tall_reply_scrolled_counts_the_lines_above() {
        let (mut state, area) = state_at(80, 24);
        let tall: String = (1..=40)
            .map(|n| format!("{n}. a merge"))
            .collect::<Vec<_>>()
            .join("\n");
        state.chat.rows.messages[1].text = tall;
        state.chat_view.scroll_from_bottom = 5;
        let drawn = rows(&pane(&state, &look(), area));
        let chip = drawn
            .iter()
            .find(|row| row.contains("lines above"))
            .unwrap_or_else(|| panic!("no chip counts the lines: {drawn:#?}"));
        assert!(chip.trim_start().starts_with("↑ "), "{chip}");
        assert!(chip.contains("lines above · PgUp"), "{chip}");
    }

    /// A send in flight adds no row above the transcript and moves nothing at the foot: the page
    /// draws no caption, so nothing above the transcript or around the input changes while the
    /// reader waits for the tick that lands the turn.
    #[test]
    fn a_send_in_flight_adds_no_row_above_the_transcript() {
        let (mut state, area) = state_at(140, 40);
        let resting = rows(&pane(&state, &look(), area));
        state.chat_view.sending = Some(crate::state::ChatSending {
            bot: hello(),
            text: "hi".to_string(),
            removed: 0,
            started_at: state.now,
        });
        let body = pane(&state, &look(), area);
        assert_eq!(words(&body.title), "", "a conversation draws no caption");
        assert_eq!(
            chat_top_rows(&state),
            0,
            "no row stands above the transcript"
        );
        assert_eq!(
            rows(&body).len(),
            resting.len(),
            "the page keeps the rows it had"
        );
        let composer = body_composer(&state, &look(), area);
        assert_eq!(
            composer.lines.len(),
            5,
            "the input keeps its two rules and the footer's two rows"
        );
    }

    /// A tall body opens the transcript at the top, and the spare rows follow the card.
    #[test]
    fn a_tall_body_starts_the_conversation_at_the_top() {
        let (state, area) = state_at(140, 40);
        let look = look();
        let body = pane(&state, &look, area);
        let drawn = rows(&body);
        let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
        let reply = look.glyph(|glyphs| glyphs.reply);
        assert_eq!(body.lines.len(), 35, "the rows the composer leaves");
        assert_eq!(drawn[0], "");
        assert_eq!(
            drawn[1],
            format!(" {prompt} what changed on main since yesterday?")
        );
        assert_eq!(drawn[2], "", "the reply's head row draws empty");
        assert_eq!(
            drawn[3],
            format!(" {reply} Three merges: the lint fix, the changelog and the CI cache bump.")
        );
        assert_eq!(drawn[4], "");
        assert_eq!(drawn[5], "? hello asks");
        assert_eq!(drawn[6], "  Ship the release?");
        assert!(drawn[7..].iter().all(String::is_empty));
    }

    /// A short conversation starts near the top, and once it outgrows the window the newest lines
    /// stay in view.
    #[test]
    fn a_narrow_body_shows_short_turns_from_the_top_and_keeps_the_newest_lines() {
        let (mut state, area) = state_at(80, 24);
        state.inbox.rows.clear();
        let look = look();
        let prompt = look.glyph(|glyphs| glyphs.composer_prompt);
        let reply = look.glyph(|glyphs| glyphs.reply);
        let drawn = rows(&pane(&state, &look, area));
        assert_eq!(drawn.len(), 19);
        assert_eq!(drawn[0], "");
        assert_eq!(
            drawn[1],
            format!(" {prompt} what changed on main since yesterday?")
        );
        assert_eq!(drawn[2], "", "the reply's head row draws empty");
        assert_eq!(
            drawn[3].trim_end(),
            format!(" {reply} Three merges: the lint fix, the changelog and the CI cache bump."),
            "the reply draws on one row at the page's full width: {drawn:#?}"
        );
        assert!(drawn[4..].iter().all(String::is_empty));

        state.chat.rows.messages[1].text = format!("{}latest", "older\n".repeat(20));
        let drawn = rows(&pane(&state, &look, area));
        assert!(drawn[0].contains("lines above · PgUp"), "{drawn:#?}");
        assert_eq!(drawn[17], "   latest");
        assert_eq!(
            drawn[18], "",
            "one blank parts the talk from the input's rule"
        );
    }

    /// The open question draws once as a pinned card above the composer, and no separate ask row
    /// repeats it or names `Alt+N`.
    #[test]
    fn the_folded_ask_draws_only_above_the_composer_in_a_body_that_spares_the_row() {
        for (cols, height) in [(80u16, 24u16), (140, 40), (140, 16)] {
            let (state, area) = state_at(cols, height);
            let body = pane(&state, &look(), area);
            let drawn = rows(&body);
            let at = format!("{cols}x{height}");
            let heads = drawn
                .iter()
                .filter(|row| row.contains("? hello asks"))
                .count();
            assert_eq!(heads, 1, "{at}: {drawn:#?}");
            let questions = drawn
                .iter()
                .filter(|row| row.contains("Ship the release?"))
                .count();
            assert_eq!(questions, 1, "{at}: {drawn:#?}");
            assert!(
                drawn.iter().all(|row| !row.contains("asks:"))
                    && drawn.iter().all(|row| !row.contains("Alt+N")),
                "{at}: {drawn:#?}"
            );
            let card = drawn
                .iter()
                .position(|row| row.contains("Ship the release?"))
                .expect("the pinned card question draws");
            let last = drawn
                .iter()
                .rposition(|row| !row.is_empty())
                .expect("the page draws its card");
            assert!(card <= last, "{at}: {drawn:#?}");
        }
    }

    /// An ask answered from this screen leaves the pinned card at once, before the next inbox read
    /// drops it, as it leaves the counts and the bots panel.
    #[test]
    fn an_answered_ask_leaves_the_folded_row() {
        let (mut state, area) = state_at(140, 40);
        let id = state
            .inbox
            .rows
            .iter()
            .find(|item| item.bot_id == "hello")
            .map(|item| item.id.clone())
            .expect("hello waits");
        state.answered.push(crate::state::status::AnsweredRow {
            id,
            outcome: crate::state::status::Outcome::Approved,
            inbox_generation: 0,
        });
        let body = pane(&state, &look(), area);
        let drawn = rows(&body);
        assert!(
            drawn.iter().all(|row| !row.contains("Ship the release?")),
            "{drawn:#?}"
        );
    }

    /// A bot with no turn, no run and no open question opens the page on the welcome block and
    /// keeps the composer at the bottom between its two rules, so the rows the first reply lands on
    /// are already the rows it will stand in.
    #[test]
    fn an_empty_conversation_keeps_the_composer_at_the_bottom() {
        let (mut state, area) = state_at(140, 40);
        state.chat.rows.messages.clear();
        state.inbox.rows.clear();
        let body = pane(&state, &look(), area);
        let drawn = rows(&body);
        assert_eq!(words(&body.title), "", "the title row stays empty");
        assert_eq!(drawn[1].trim(), "bots", "{drawn:#?}");
        assert_eq!(
            drawn[9].trim(),
            "hello has no conversation yet. Write a message to start one.",
            "{drawn:#?}"
        );
        assert!(drawn.iter().all(|row| !row.contains("Alt+N")));
        assert!(drawn.iter().all(|row| !row.contains("asks:")));
        assert_eq!(body.lines.len(), 35, "the rows the composer leaves");
        let composer = body_composer(&state, &look(), area);
        assert!(composer.top.is_none(), "the rules ride inside the lines");
        assert!(
            composer.bottom.is_none(),
            "the page has no other bottom part"
        );
        assert_eq!(
            composer.lines.len(),
            5,
            "rule, input, rule, two footer rows"
        );
        assert_eq!(
            words(&composer.lines[0]),
            "\u{2500}".repeat(140),
            "the rule above the input spans the page"
        );
        assert_eq!(
            words(&composer.lines[1]).trim_end(),
            " \u{276f}",
            "the input's row"
        );
        assert_eq!(
            words(&composer.lines[2]),
            "\u{2500}".repeat(140),
            "the rule under the input spans the page"
        );
        assert_eq!(
            words(&composer.lines[3]).trim_end(),
            "hello",
            "the footer names the bot"
        );
        assert_eq!(
            words(&composer.lines[4]).trim_end(),
            "",
            "the footer holds no run the app does not know"
        );
    }

    /// A very low body keeps the input between its two rules and its caret row, and the transcript
    /// gives way: the newest turn stays on screen in a phone's landscape.
    #[test]
    fn a_short_body_keeps_the_input_between_its_rules() {
        for (cols, rows) in [(92u16, 11u16), (80, 8)] {
            let (state, area) = state_at(cols, rows);
            let at = format!("{cols}x{rows}");
            let body = pane(&state, &look(), area);
            assert_eq!(
                body.lines.len(),
                usize::from(rows - 5),
                "{at}: the transcript gives way to the input and the footer"
            );
            let composer = body_composer(&state, &look(), area);
            assert!(
                composer.top.is_none(),
                "{at}: the rules ride inside the lines"
            );
            assert!(composer.bottom.is_none(), "{at}: no other bottom part");
            assert_eq!(
                composer.lines.len(),
                5,
                "{at}: rule, input, rule, two footer rows"
            );
            assert_eq!(
                words(&composer.lines[0]),
                "\u{2500}".repeat(usize::from(cols)),
                "{at}: the rule above the input spans the page"
            );
            assert_eq!(
                words(&composer.lines[2]),
                "\u{2500}".repeat(usize::from(cols)),
                "{at}: the rule under the input spans the page"
            );
            assert_eq!(
                composer.caret_row, 1,
                "{at}: the caret keeps its row under the top rule"
            );
        }
        // At 92 by 11 the transcript still reaches the newest turn and the open question.
        let (state, area) = state_at(92, 11);
        let drawn = rows(&pane(&state, &look(), area));
        assert!(drawn[0].contains("lines above · PgUp"), "{drawn:#?}");
        assert_eq!(drawn[4], "? hello asks");
        assert_eq!(drawn[5], "  Ship the release?");
    }

    /// The pane with no bot draws an empty title and keeps its own words on the first row.
    #[test]
    fn the_no_bot_pane_drops_the_tab_name() {
        let (mut none, area) = state_at(80, 24);
        none.chat_view.bot = None;
        let body = pane(&none, &look(), area);
        assert!(body.title.spans.is_empty(), "a pane with no bot names none");
        assert!(
            rows(&body).iter().any(|row| row.trim() == "No bot chosen."),
            "{:#?}",
            rows(&body)
        );
    }

    /// No row above the transcript at both approved sizes: the text area starts at the left edge,
    /// and no row holds a panel or a key legend. The input stands between two full-width
    /// rules with the footer's two quiet rows under them, and nothing else on the page.
    #[test]
    fn no_row_above_the_transcript_at_both_sizes() {
        for (cols, rows) in [(120u16, 40u16), (80, 24)] {
            let (state, _) = state_at(cols, rows);
            let at = format!("{cols}x{rows}");
            let mut terminal =
                ratatui::Terminal::new(ratatui::backend::TestBackend::new(cols, rows))
                    .expect("the test terminal opens");
            terminal
                .draw(|frame| crate::screens::draw(frame, &state, &crate::Options::default()))
                .expect("the frame draws");
            let buffer = terminal.backend().buffer();
            let row = |y: u16| -> String { (0..cols).map(|x| buffer[(x, y)].symbol()).collect() };
            let page: Vec<String> = (0..rows).map(row).collect();
            // The transcript opens on the first rows and its text starts at the left edge.
            assert!(
                page.iter()
                    .any(|row| row.starts_with(" \u{276f} what changed")),
                "{at}: the text starts at the left edge: {page:?}"
            );
            // The input's top rule is the first rule on the page.
            let rule = "\u{2500}".repeat(usize::from(cols));
            let top = page
                .iter()
                .position(|row| *row == rule)
                .unwrap_or_else(|| panic!("{at}: the input draws no top rule: {page:?}"));
            for (y, drawn) in page[..top].iter().enumerate() {
                assert!(
                    !drawn.contains('\u{2500}') && !drawn.contains('\u{2502}'),
                    "{at}: a rule or panel cell above the input at row {y}: {drawn}"
                );
                for gone in [
                    "Schedule",
                    "Permissions",
                    "Needs you",
                    "messages",
                    "Alt+",
                    "Option+",
                    "/bots",
                ] {
                    assert!(
                        !drawn.contains(gone),
                        "{at}: a chrome row above the input at row {y}: {drawn}"
                    );
                }
            }
            // The input stands between two rules, and the footer's two rows close the page.
            assert!(
                page[top + 1].contains('\u{276f}'),
                "{at}: the input's row: {:?}",
                page[top + 1]
            );
            assert_eq!(page[top + 2], rule, "{at}: the rule under the input");
            assert_eq!(
                top + 5,
                usize::from(rows),
                "{at}: the footer's two rows are the page's last rows: {page:?}"
            );
        }
    }

    /// The cue for another bot that waits stands right-aligned in the attention colour on the
    /// footer's first line, at both approved sizes, and gives way in two steps when the line is too
    /// narrow: first the repository gives way to the bot's name alone, then the cue counts the wait
    /// instead of naming the bot. While the bots list is open, no cue draws.
    #[test]
    fn the_footer_cue_names_the_waiting_bot_and_gives_way_in_two_steps() {
        let look = look();
        let separator = look.glyph(|glyphs| glyphs.separator);
        let cue = format!(
            "? digest needs you {separator} /bots or {}",
            crate::keys::AltKey::default().chord("N")
        );
        let short_cue = format!("? 1 needs you {separator} /bots");
        let attention = look.role(|roles| roles.mark_needs_you);
        // At both approved sizes the whole place and the whole cue stand on the line.
        for (cols, rows) in [(120u16, 40u16), (80, 24)] {
            let (mut state, area) = state_at(cols, rows);
            state.checkout = Some("/tmp/storefront".to_string());
            state.branch = Some("main".to_string());
            state.inbox.rows.push(other_ask_item());
            let composer = body_composer(&state, &look, area);
            let line = words(&composer.lines[3]);
            assert!(
                line.starts_with("storefront (main) \u{b7} hello"),
                "{cols}x{rows}: the place on the left: {line:?}"
            );
            assert!(
                line.trim_end().ends_with(&cue),
                "{cols}x{rows}: the cue at the right edge: {line:?}"
            );
            // The cue draws in the attention colour.
            let buffer_line = &composer.lines[3];
            let cue_span = buffer_line
                .spans
                .iter()
                .find(|span| span.content.contains("needs you"))
                .unwrap_or_else(|| panic!("{cols}x{rows}: no cue span: {buffer_line:?}"));
            assert_eq!(
                cue_span.style.fg, attention.fg,
                "{cols}x{rows}: the cue draws in the attention colour"
            );
            assert_eq!(
                cue_span.style.add_modifier, attention.add_modifier,
                "{cols}x{rows}: the cue draws in the attention weight"
            );
        }
        // Too narrow for the place and the cue: the place gives way to the bot's name alone.
        let (mut state, area) = state_at(50, 24);
        state.checkout = Some("/tmp/storefront".to_string());
        state.branch = Some("main".to_string());
        state.inbox.rows.push(other_ask_item());
        let composer = body_composer(&state, &look, area);
        let line = words(&composer.lines[3]);
        assert!(
            line.starts_with("hello") && !line.contains("storefront"),
            "the repository gives way first: {line:?}"
        );
        assert!(
            line.trim_end().ends_with(&cue),
            "the cue stays whole: {line:?}"
        );
        // Too narrow even for the name and the cue: the cue counts the wait.
        let (mut state, area) = state_at(30, 24);
        state.inbox.rows.push(other_ask_item());
        let composer = body_composer(&state, &look, area);
        let line = words(&composer.lines[3]);
        assert!(
            line.starts_with("hello") && line.trim_end().ends_with(&short_cue),
            "the cue counts the wait: {line:?}"
        );
        assert!(!line.contains("digest"), "the cue names no bot: {line:?}");
        // While the bots list is open over the page, the list itself shows every bot that waits.
        let (mut state, area) = state_at(80, 24);
        state.inbox.rows.push(other_ask_item());
        crate::state::open_list(&mut state);
        let composer = body_composer(&state, &look, area);
        let line = words(&composer.lines[3]);
        assert!(
            !line.contains("needs you"),
            "no cue while the list is open: {line:?}"
        );
    }

    /// A failed command stands on the page at 80 columns: the status row's failure line takes the
    /// footer's first line while it stands, in the colours it draws in, so no notice is lost now
    /// that no status row draws under the page.
    #[test]
    fn a_failed_command_stands_on_the_page_at_eighty_columns() {
        let (mut state, area) = state_at(80, 24);
        state.last_error = Some(crate::state::StatusLine {
            source: crate::state::Source::Verb,
            text: "Unknown command: frob".to_string(),
        });
        let mut terminal = ratatui::Terminal::new(ratatui::backend::TestBackend::new(80, 24))
            .expect("the test terminal opens");
        terminal
            .draw(|frame| crate::screens::draw(frame, &state, &crate::Options::default()))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        let row = |y: u16| -> String { (0..80).map(|x| buffer[(x, y)].symbol()).collect() };
        // The failure stands on the footer's first line, the page's second-to-last row.
        let line = row(22);
        assert!(
            line.contains("Unknown command: frob"),
            "the failed command on the footer's first line: {line:?}"
        );
        assert!(
            line.contains('\u{d7}'),
            "the failure keeps its mark: {line:?}"
        );
        // The place line it replaces is gone while the failure stands.
        assert!(!line.contains("hello"), "the place gives way: {line:?}");
        // The line keeps the colours the status row draws it in.
        let look = look();
        let composer = body_composer(&state, &look, area);
        let spans = &composer.lines[3].spans;
        assert_eq!(
            spans[0].style.fg,
            look.role(|roles| roles.mark_failed).fg,
            "the mark keeps the failed colour: {spans:?}"
        );
        assert!(
            spans.iter().any(|span| {
                span.content.contains("Unknown command: frob")
                    && span.style.fg == look.role(|roles| roles.status_failed).fg
            }),
            "the reason keeps the status colour: {spans:?}"
        );
    }

    /// The footer's second line holds what the app knows of the shown bot's last run — the tokens
    /// it used and what they cost on the left, the model the run asked for on the right — and says
    /// nothing of a run the app does not hold, or of another bot's.
    #[test]
    fn the_footer_names_the_last_runs_tokens_and_model() {
        let (mut state, area) = state_at(80, 24);
        state.steps.bot = Some(hello());
        state.steps.run = Some(StepRecord {
            model: Some("cli-pi/opus-4.5".to_string()),
            ..StepRecord::default()
        });
        state.steps.usage_records = vec![StepRecord {
            scope: Some("run".to_string()),
            tokens_in: Some(92_000),
            tokens_out: Some(238),
            cost_usd: Some(0.42),
            ..StepRecord::default()
        }];
        state.steps.end = Some(StepRecord::default());
        let composer = body_composer(&state, &look(), area);
        let line = words(&composer.lines[4]);
        assert!(line.contains('\u{2191}'), "the tokens in: {line:?}");
        assert!(
            line.contains("92k"),
            "the tokens in, counted short: {line:?}"
        );
        assert!(line.contains('\u{2193}'), "the tokens out: {line:?}");
        assert!(line.contains("238"), "the tokens out: {line:?}");
        assert!(line.contains("$0.42"), "the cost: {line:?}");
        assert!(
            line.trim_end().ends_with(" opus-4.5"),
            "the model at the right edge: {line:?}"
        );
        // A run of another bot says nothing on this page.
        state.steps.bot = Some(BotId("digest".to_string()));
        let composer = body_composer(&state, &look(), area);
        assert_eq!(
            words(&composer.lines[4]).trim_end(),
            "",
            "another bot's run is not named: {:?}",
            words(&composer.lines[4])
        );
    }

    /// A question of another bot never moves the focus and never changes the draft: it only names
    /// itself in the footer's cue, and the half-written draft still draws with its caret where it
    /// was.
    #[test]
    fn another_bots_question_leaves_the_draft_and_the_focus_untouched() {
        let (mut state, area) = state_at(80, 24);
        state.chat_view.mode = ChatMode::Typing;
        state.chat_view.draft = "half written".to_string();
        state.chat_view.caret = 6;
        let before = state.chat_view.clone();
        let zone = state.zone;
        // The question arrives: another bot's open item lands in the inbox read.
        state.inbox.rows.push(other_ask_item());
        let composer = body_composer(&state, &look(), area);
        assert_eq!(
            state.chat_view, before,
            "another bot's question changed the draft, the caret or the mode"
        );
        assert_eq!(state.zone, zone, "another bot's question moved the focus");
        // The draft still draws in the input, and the caret stands where it was.
        assert!(
            words(&composer.lines[1]).contains("half written"),
            "the draft still draws: {:?}",
            words(&composer.lines[1])
        );
        assert_eq!((composer.caret_row, composer.caret), (1, 9));
        // The cue names the other bot on the footer's first line.
        let line = words(&composer.lines[3]);
        assert!(
            line.contains("? digest needs you"),
            "the cue names the waiting bot: {line:?}"
        );
    }

    /// The composer block of one frame, read for the rows it draws.
    fn body_composer(state: &State, look: &Look, area: Rect) -> Composer {
        chat_pane(state, look, area)
            .1
            .expect("the pane keeps a composer")
    }

    /// A thought of the run at work.
    fn thinking(seq: u64, text: &str) -> StepRecord {
        StepRecord {
            seq,
            record: "thinking".to_string(),
            text: Some(text.to_string()),
            ..StepRecord::default()
        }
    }

    /// A word said by the bot.
    fn say(seq: u64, text: &str) -> StepRecord {
        StepRecord {
            seq,
            record: "say".to_string(),
            text: Some(text.to_string()),
            ..StepRecord::default()
        }
    }

    /// An edit of one file, with the changed lines it draws.
    fn edit(seq: u64) -> StepRecord {
        StepRecord {
            seq,
            record: "tool".to_string(),
            kind: Some("edit".to_string()),
            name: Some("Edit".to_string()),
            title: Some("one.rs".to_string()),
            state: Some("ok".to_string()),
            files: Some(vec![crate::model::StepFile {
                path: "one.rs".to_string(),
                change: "update".to_string(),
                patch: Some("@@ -1 +1 @@\n-old\n+new".to_string()),
                cut: None,
            }]),
            ..StepRecord::default()
        }
    }

    /// A command that ran.
    fn command(seq: u64, title: &str) -> StepRecord {
        StepRecord {
            seq,
            record: "tool".to_string(),
            kind: Some("command".to_string()),
            name: Some("Bash".to_string()),
            title: Some(title.to_string()),
            state: Some("ok".to_string()),
            output: Some("done".to_string()),
            ..StepRecord::default()
        }
    }

    /// The run at work the page draws under the operator's message: a thought, two commands that
    /// fold into one row of calls, an edit and a word said.
    fn working_state() -> State {
        let mut state = State::default();
        state.chat_view.bot = Some(hello());
        state.chat.last_ok_at = Some(0);
        state.size = Size {
            cols: 120,
            rows: 36,
        };
        state.chat.rows = Transcript {
            messages: vec![Message {
                id: "m1".to_string(),
                bot_id: "hello".to_string(),
                role: Role::Human,
                text: "go".to_string(),
                at: "2026-11-25T21:00:00.000Z".to_string(),
                run_id: None,
                by: "ada".to_string(),
            }],
            ..Transcript::default()
        };
        state.timelines.by_bot.insert(
            "hello".to_string(),
            Shown {
                payload: Some(TimelinePayload {
                    bot_id: "hello".to_string(),
                    transcript: "ok".to_string(),
                    runs: "ok".to_string(),
                    items: "ok".to_string(),
                    entries: vec![TimelineEntry::Run(RunEntry {
                        at: "2026-11-25T21:00:30.000Z".to_string(),
                        run_id: Some("r1".to_string()),
                        state: "working".to_string(),
                        ..RunEntry::default()
                    })],
                    ..TimelinePayload::default()
                }),
                error: None,
            },
        );
        state.steps.run_id = Some("r1".to_string());
        state.steps.bot = Some(hello());
        state
    }

    /// The name of a tool stands in the bold ink where the talk draws it, and what it did stays
    /// out of the bold: on the call line of an edit and of a command.
    #[test]
    fn the_name_of_a_tool_is_bold() {
        use ratatui::style::Modifier;

        let look = look();
        let bold = look.role(|roles| roles.md_bold);
        let path = look.role(|roles| roles.md_bullet);
        let now = crate::model::parse_utc(NOW).expect("the fixture instant parses");
        let edit_step = RunStep {
            number: 1,
            record: edit(1),
            ..RunStep::default()
        };
        let command_step = RunStep {
            number: 2,
            record: command(2, "npm test"),
            ..RunStep::default()
        };
        let head = call_line(&edit_step, now, 80, &look);
        let call = call_line(&command_step, now, 60, &look);
        for (line, verb) in [(&head, "Edit "), (&call, "Run ")] {
            let spans = &line.spans;
            let at = spans
                .iter()
                .position(|span| span.content.as_ref() == verb)
                .unwrap_or_else(|| panic!("the verb {verb:?} stands on the line: {spans:?}"));
            let title = &spans[at + 1];
            assert!(
                !title.content.is_empty(),
                "what the tool did stands on the line: {spans:?}"
            );
            assert_eq!(
                spans[at].style, bold,
                "the name of the tool stands in the bold ink: {spans:?}"
            );
            assert!(
                spans[at].style.add_modifier.contains(Modifier::BOLD),
                "the name of the tool is bold: {spans:?}"
            );
            assert_eq!(
                title.style, path,
                "a path and a command wear the accent: {spans:?}"
            );
            assert!(
                !title.style.add_modifier.contains(Modifier::BOLD),
                "what the tool did is not bold: {spans:?}"
            );
        }
    }

    /// A copy of a row of the run at work starts at its words, past the mark the page draws in
    /// front of them: the column the copy reads is the column the drawn line's words stand on,
    /// at every width, for a thought, a row of calls, an edit's head and its changed lines, and
    /// a word said.
    #[test]
    fn a_copy_of_a_step_starts_at_its_words() {
        let look = look();
        for width in [120usize, 80, 40] {
            let mut state = working_state();
            state.steps.add(thinking(1, "hmm"));
            state.steps.add(command(2, "npm test"));
            state.steps.add(command(3, "npm run lint"));
            state.steps.add(edit(4));
            state.steps.add(say(5, "all done"));
            let block = block_rows(&state, width);
            let drawn = quiet_block_lines(&state, &look, width);
            assert_eq!(
                drawn.len(),
                block.len(),
                "{width}: one drawn line a row of the block"
            );
            for (row, line) in block.iter().zip(drawn.iter()) {
                let text: String = line
                    .spans
                    .iter()
                    .map(|span| span.content.as_ref())
                    .collect();
                if text.trim().is_empty() {
                    // A blank row copies nothing.
                    continue;
                }
                let from = block_row_words_column(row, width, true);
                let chars: Vec<char> = text.chars().collect();
                assert!(
                    chars.len() > from,
                    "{width}: no words stand at column {from}: {text:?}"
                );
                // The branch and the bar of a row under a call stand in the text column.
                let under = row.line.as_ref().map_or(0, |line| part_cells(line.part));
                let branch = from.saturating_sub(under)..from;
                for (at, c) in chars.iter().enumerate().take(from) {
                    assert!(
                        c == &' ' || at == step_column() || branch.contains(&at),
                        "{width}: a mark stands outside the step column at {at}: {text:?}"
                    );
                }
                // A changed line's copy opens on its gutter, whose number may stand after a blank.
                let gutter = under == part_cells(crate::state::PagePart::Code);
                assert!(
                    !chars[from].is_whitespace() || gutter,
                    "{width}: the words do not start at column {from}: {text:?}"
                );
            }
        }
    }

    /// A state whose talk is one reply of sixty lines, each of them its own.
    fn long_talk(cols: u16, rows: u16, working: bool) -> State {
        let mut state = match working {
            true => working_state(),
            false => state_at(cols, rows).0,
        };
        state.size = Size { cols, rows };
        state.inbox.rows.clear();
        let text: Vec<String> = (1..=60).map(|line| format!("line {line:02}")).collect();
        state.chat.rows.messages = vec![message(Role::Bot, &text.join("\n\n"), "bot")];
        state
    }

    /// The drawn rows of the whole frame.
    fn screen(state: &State) -> Vec<String> {
        let buffer = crate::selection::frame(state);
        (0..state.size.rows)
            .map(|y| {
                (0..state.size.cols)
                    .filter_map(|x| buffer.cell((x, y)))
                    .map(|cell| cell.symbol())
                    .collect::<String>()
                    .trim_end()
                    .to_string()
            })
            .collect()
    }

    /// A page scrolled up says how many lines stand below its window, the lines the window really
    /// leaves out, also while a working line takes rows from it and at the very top.
    #[test]
    fn a_scrolled_page_counts_the_lines_below() {
        for working in [false, true] {
            for (cols, rows) in [(120u16, 40u16), (80, 24), (30, 20), (24, 8)] {
                let mut state = long_talk(cols, rows, working);
                assert_eq!(working_line_stands(&state), working);
                for scroll in [1, 7, chat_max_scroll(&state)] {
                    state.chat_view.scroll_from_bottom = scroll;
                    let width = geometry(body_rect(&state), state.title_row()).width;
                    let (window, below) =
                        chat_window_counted(&state, width, chat_window_rows(&state));
                    if !window.iter().any(|line| matches!(line, ChatLine::Newer(0))) {
                        continue;
                    }
                    let lines = chat_lines(&state, width);
                    let last = window
                        .iter()
                        .rev()
                        .find_map(|line| match line {
                            ChatLine::Text(text) if !text.line.is_empty() => {
                                lines.iter().position(|of| of == line)
                            }
                            _ => None,
                        })
                        .expect("a line of the reply stands in the window");
                    let after = lines.len() - last - 1;
                    // The blank under the last shown words may stand in the window too.
                    assert!(
                        below == after || below + 1 == after,
                        "{working} {cols}x{rows} {scroll}: {below} of {after}"
                    );
                    let drawn = screen(&state).join("\n");
                    assert!(
                        drawn.contains(&format!("\u{2193} {below} line")),
                        "{working} {cols}x{rows} {scroll}: {below}\n{drawn}"
                    );
                }
                // The count names no key while help holds the page.
                state.chat_view.scroll_from_bottom = 7;
                state.help = Some(Default::default());
                assert!(!screen(&state).join("\n").contains("below \u{b7} PgDn"));
            }
        }
    }

    /// A run at work with a failed command of thirty lines of output.
    fn failed_output() -> State {
        let mut state = working_state();
        state.size = Size {
            cols: 120,
            rows: 40,
        };
        let mut record = command(1, "npm test");
        record.state = Some("failed".to_string());
        record.exit = Some(1);
        let lines: Vec<String> = (1..=60).map(|line| format!("out {line:02}")).collect();
        record.output = Some(lines.join("\n"));
        state.steps.add(record);
        state
    }

    /// A click on the summary that names the key, or on the count of the lines folded away above,
    /// opens that call and folds it again, on the run at work and on a kept run.
    #[test]
    fn a_click_on_a_row_that_offers_to_open_a_call_opens_it() {
        for kept in [false, true] {
            for offer in ["(Ctrl+O to toggle)", "lines above"] {
                let mut state = failed_output();
                if kept {
                    let records: Vec<StepRecord> = state
                        .steps
                        .steps
                        .iter()
                        .map(|step| step.record.clone())
                        .collect();
                    state.steps = Default::default();
                    let shown = state.timelines.by_bot.get_mut("hello").expect("a timeline");
                    let entries = &mut shown.payload.as_mut().expect("a payload").entries;
                    if let TimelineEntry::Run(run) = &mut entries[0] {
                        run.state = "done".to_string();
                    }
                    let id = state.kept.begin("r1");
                    assert!(state.kept.add(id, "r1", records, 0));
                    assert!(state.kept.finish(id, "r1", crate::state::FollowEnd::Ended));
                }
                let drawn = screen(&state);
                let row = drawn
                    .iter()
                    .position(|row| row.contains(offer))
                    .unwrap_or_else(|| panic!("{kept} {offer}:\n{}", drawn.join("\n")));
                let hit = talk_hit_at(
                    &state,
                    &look(),
                    body_rect(&state),
                    6,
                    u16::try_from(row).expect("a row"),
                );
                let Some(TalkHit::Tool(run, calls)) = hit else {
                    panic!("{kept} {offer}: {hit:?}");
                };
                assert_eq!((run.as_str(), calls.len()), ("r1", 1), "{kept} {offer}");
            }
        }
    }

    /// A line of a change that the page wraps copies as one line.
    #[test]
    fn a_wrapped_line_of_a_change_copies_as_one_line() {
        let code = "let total = first_value + second_value + third_value + fourth_value + five;";
        for cols in [80u16, 30] {
            let mut state = working_state();
            state.size = Size { cols, rows: 60 };
            let mut record = edit(1);
            if let Some(files) = record.files.as_mut() {
                files[0].patch = Some(format!("@@ -1 +1 @@\n-old\n+{code}"));
            }
            state.steps.add(record);
            let drawn = screen(&state);
            let first = drawn
                .iter()
                .position(|row| row.contains("let total"))
                .expect("the changed line");
            let last = drawn
                .iter()
                .position(|row| row.contains("five;"))
                .expect("its end");
            assert!(last > first, "{cols}: the line wraps");
            let row = |at: usize| u16::try_from(at).expect("a row");
            let kinds = transcript_rows(&state, body_rect(&state));
            let selection = crate::state::Selection {
                anchor: (0, row(first)),
                head: (cols - 1, row(last)),
                region: Rect::new(0, 0, cols, state.size.rows),
            };
            let copied = selection.text_in(&crate::selection::frame(&state), &|y| match kinds
                .iter()
                .find(|(at, _)| *at == y)
            {
                Some((_, Some((from, join)))) => crate::selection::Row::Text {
                    from: *from,
                    join: *join,
                },
                Some((_, None)) => crate::selection::Row::Skip,
                None => crate::selection::Row::Drawn,
            });
            assert!(
                copied.lines().any(|line| line.ends_with(code)),
                "{cols}: {copied:?}"
            );
        }
    }
}
