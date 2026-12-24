// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Page Screen
// ───────────────────────────────────────────────────────────────────

//! Draws the selected bot's page as one timeline: its title, the schedule line on top, then the
//! turns, the run events and the open questions in time order, newest last, and the composer.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::{Line, Span};

use crate::components::button_look::{button_cells, Shows};
use crate::components::clip_spans;
use crate::components::composer::{chat_composer_block, draft_start};
use crate::components::empty_state::note_line;
use crate::components::pane_frame::{
    body_lines_rect, composer_window, list_rect, row_at, Body, Composer,
};
use crate::components::question_card::open_line;
use crate::components::schedule_line::{permissions_line, schedule_line, unread_line};
use crate::components::scroll_marker;
use crate::components::timeline_event::{
    block_lines, day_line, day_line_marked, event_line, expired_line, stop_line, talk_line,
};
use crate::components::turn;
use crate::components::welcome::{form_for_no_bot, welcome_rows, Form, Target};
use crate::components::working_line;
use crate::ids::{BotId, ItemId};
use crate::layout::chat::block::block_rows;
use crate::layout::chat::talk::{
    back_words, leads_to_steps, page_answer, PageAnswer, TalkKind, TalkRow,
};
use crate::layout::chat::{
    card_overlay, chat_composer_framed, chat_draft_drawn_rows, chat_draft_rows, chat_draft_width,
    chat_failed_turn, chat_file_list_rows, chat_held_step, chat_notice, chat_notice_row,
    chat_permissions, chat_schedule_row, chat_search_line, chat_top_rows, chat_transcript_rows,
    chat_window, chat_window_rows, file_list_window, page_has_composer, page_holds_card,
    page_previewed, question_page, question_rect, rename_line, talk_rows, text_column,
    viewer_lines, viewer_max, viewer_rows, viewer_width, ChatLine,
};
use crate::layout::overlay::card::card_view;
use crate::layout::pane::geometry;
use crate::model::ItemEntry;
use crate::state::{
    bot_name, chat_held, chat_held_step_words, chat_queued_line, file_list_matches,
    notice_key_label, page_has_events, page_items, page_schedule, page_stale, page_unread,
    refusal_of, refusal_words, shown_timeline, working_row, Button, NoticeKey, PageItem, PaneState,
    State,
};
use crate::style::look::Look;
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
}

/// One page line, styled by the entry it belongs to: a turn's line here, and a day line, a run or
/// a question's line through the bot page, out of the page's items.
fn chat_line(state: &State, look: &Look, page: &PageDraw, line: &ChatLine) -> Line<'static> {
    let width = page.width;
    match line {
        ChatLine::Earlier(n, lines) => {
            // The newest operator line among the messages wholly above the window. A turn the
            // window cut in half is on screen, so it names nothing.
            let above = state.chat.rows.messages[..(*n).min(state.chat.rows.messages.len())]
                .iter()
                .rev()
                .find(|message| matches!(message.role, crate::model::Role::Human))
                .map(|message| message.text.as_str());
            scroll_marker::earlier_line_naming(*lines, above, width, look)
        }
        ChatLine::EarlierLines(lines) => scroll_marker::earlier_lines_line(*lines, width, look),
        ChatLine::Newer(n) => scroll_marker::newer_line(*n, width, look),
        ChatLine::Below(n) => scroll_marker::below_line(*n, width, look, !page_holds_card(state)),
        ChatLine::Text(text) => turn::text_line(state, look, text, width),
        ChatLine::Head(index) => turn::head_line(state, look, *index, width),
        ChatLine::Working => working_line::line(state, look, width),
        ChatLine::FailedText(text) => turn::failed_text_line(state, text, look, width),
        ChatLine::FailedNote => match chat_failed_turn(state) {
            Some(failed) => turn::failed_note_line(&failed.reason, look, width),
            None => Line::from(""),
        },
        ChatLine::StaleNote => note_line(look, STALE_NOTE, width),
        ChatLine::Day(_)
        | ChatLine::DayMarked(..)
        | ChatLine::Event(..)
        | ChatLine::Step(_)
        | ChatLine::Card(..)
        | ChatLine::Answer(..)
        | ChatLine::Expired(_) => timeline_line(state, look, page, line).unwrap_or_default(),
        ChatLine::Blank => Line::from(""),
    }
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
        ChatLine::Step(row) => page.block.get(*row).cloned(),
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
                    state.timelines.expired_open.contains(&page.bot.0),
                    width,
                ))
            }
            _ => None,
        },
        _ => None,
    }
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
    let window = chat_window(state, width, rows);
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
        block: block_lines(state, look, width),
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
            ChatLine::Earlier(..) | ChatLine::EarlierLines(_) | ChatLine::DayMarked(..) => true,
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
    /// The way back from the answer to this question.
    TakeBack(ItemId),
    /// An answered question, which the whole talk shows with nothing folded.
    Answer(ItemId),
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
            ChatLine::Working => Some(TalkHit::Steps(None)),
            ChatLine::Step(row) => step(*row),
            ChatLine::Event(at, row) => match items.get(*at)? {
                PageItem::Run(run) if leads_to_steps(state, run) => match row {
                    0 => Some(TalkHit::Steps(None)),
                    row => step(row - 1).or(Some(TalkHit::Steps(None))),
                },
                _ => None,
            },
            ChatLine::Answer(at, row) => {
                let item = items.get(*at)?;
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
/// line and the queued line, in that order.
fn rows_below_notice(state: &State) -> usize {
    usize::from(chat_held_step(state).is_some())
        + usize::from(chat_search_line(state).is_some())
        + usize::from(chat_queued_line(state).is_some())
        + chat_file_list_rows(state)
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

/// The queued line, on the row directly above the composer: the line as typed, in the muted ink,
/// so it reads as waiting rather than sent.
fn queued_row(state: &State, look: &Look, width: usize) -> Option<Line<'static>> {
    let queued = chat_queued_line(state)?;
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let first = queued.text.lines().next().unwrap_or_default();
    let more = if queued.text.lines().nth(1).is_some() {
        format!(" {ellipsis}")
    } else {
        String::new()
    };
    Some(Line::styled(
        clip(
            &format!("  queued {separator} {}{more}", printable(first)),
            width,
            ellipsis,
        ),
        look.role(|roles| roles.row_meta),
    ))
}

/// Whether a click lands on the queued line's row.
pub fn queued_at(state: &State, look: &Look, area: Rect, column: u16, row: u16) -> bool {
    chat_queued_line(state).is_some() && {
        let (body, composer) = chat_pane(state, look, area);
        let mut keys: Vec<Option<()>> = vec![None; body.lines.len()];
        // The file list, when open, draws under the queued line.
        let at = body.lines.len().checked_sub(1 + chat_file_list_rows(state));
        if let Some(slot) = at.and_then(|at| keys.get_mut(at)) {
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

/// Builds the chat pane's body for whichever state its remote derives, with the composer's rows.
/// What each drawn transcript row holds, by screen row, so a copy and a link read the message's
/// own text: a text row names the column its text starts on and how it joins the row above, and a
/// head or a marker, which a copy leaves out, holds `None`. Empty off a conversation.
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
    let from = list.x.saturating_add(text_column(state) as u16);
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
                ChatLine::Head(_)
                | ChatLine::Earlier(..)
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
    let page = PageDraw {
        items: &items,
        bot,
        width,
        whole: true,
        block: block_lines(state, look, width),
    };
    lines
        .iter()
        .skip(top)
        .take(viewer_rows(state))
        .map(|line| chat_line(state, look, &page, line))
        .collect()
}

/// The cells the tab strip lays out in on a page drawn into `area`: the pane's text columns on a
/// titled frame, and one fewer where the strip stands on the pane's top rule, which keeps a blank
/// after it before the rule goes on.
fn strip_width(look: &Look, area: Rect) -> usize {
    let width = geometry(area, look.titles_rows()).width;
    match look.titles_rows() {
        true => width,
        false => width.saturating_sub(1),
    }
}

/// The tab strip's line for a page drawn into `area`, empty while no bot is open. A conversation
/// draws no strip: the bots list and the slash commands reach the other bots and their views.
pub fn strip_line(state: &State, look: &Look, area: Rect) -> Line<'static> {
    if state.conversation() {
        return Line::from("");
    }
    crate::components::tab_strip::line(state, look, strip_width(look, area))
}

/// What a click on one cell reaches on the tab strip of a page drawn into `area`, absent off the
/// strip's row and between its tabs, and absent on a conversation, which draws no strip.
pub fn strip_at(
    state: &State,
    look: &Look,
    area: Rect,
    column: u16,
    row: u16,
) -> Option<crate::components::tab_strip::TabHit> {
    if state.conversation() {
        return None;
    }
    let g = geometry(area, look.titles_rows());
    if row != g.frame.y || g.frame.height < crate::layout::pane::RULED_FROM_ROWS {
        return None;
    }
    let offset = column.checked_sub(g.list.x)?;
    crate::components::tab_strip::hit(state, look, strip_width(look, area), usize::from(offset))
}

/// The question to stop the run where the talk draws no row of that run: while the page still
/// loads or could not be read, or with that row outside the window. `Enter` sends only what stood
/// on the screen, so the question always stands somewhere.
fn stop_line_alone(state: &State, look: &Look, bot: &BotId, width: usize) -> Option<Line<'static>> {
    if state.timelines.stop_asks.as_ref() != Some(&bot.0) {
        return None;
    }
    if welcome_form(state).is_none() {
        let items = page_items(state);
        let window = chat_window(state, width, chat_window_rows(state));
        let asked = window.iter().any(|line| match line {
            ChatLine::Working => true,
            ChatLine::Event(at, 0) => {
                matches!(items.get(*at), Some(PageItem::Run(run)) if run.state == "working")
            }
            _ => false,
        });
        if asked {
            return None;
        }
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
    // The tab strip stands on the pane's first row, where a ruled pane's top edge would stand, so
    // it costs the timeline no row. It names the open bots and nothing more: the shown bot's state
    // and question stand in its conversation and in the bots panel.
    let title = strip_line(state, look, area);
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
            if let Some(queued) = queued_row(state, look, g.width) {
                lines.push(queued);
            }
            lines.extend(file_list_lines(state, look, g.width));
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

    /// A conversation draws no tab strip and no row above its transcript: the title is empty, the
    /// page keeps no name, schedule, permissions or unread row, and the transcript opens on the
    /// first row, its first words the day the page's turns belong to.
    #[test]
    fn the_page_opens_on_the_transcript_with_no_tab_strip() {
        let (state, area) = state_at(140, 40);
        let body = pane(&state, &look(), area);
        assert_eq!(words(&body.title), "", "a conversation draws no tab strip");
        assert_eq!(
            chat_top_rows(&state),
            0,
            "no name, schedule, permissions or unread row stands above the transcript"
        );
        let first = rows(&body).into_iter().find(|row| !row.is_empty());
        assert_eq!(first.as_deref(), Some("Today"));
    }

    /// Your turn opens on its head — the clock time and `You` — and its words stand on the turn's
    /// band in the speaker's column, and a reply opens on its own head with its words starting on
    /// the same column, so the two voices part by their heads and the band.
    #[test]
    fn your_line_stands_behind_the_bar_and_a_reply_on_its_own_head() {
        let (state, area) = state_at(140, 40);
        let look = look();
        let body = pane(&state, &look, area);
        let drawn = rows(&body);
        let top = drawn
            .iter()
            .position(|row| !row.is_empty())
            .expect("the transcript draws a day");
        assert_eq!(drawn[top], "Today");
        assert_eq!(drawn[top + 2], "21:14  You");
        assert_eq!(
            drawn[top + 3],
            "       what changed on main since yesterday?"
        );
        assert_eq!(drawn[top + 4], "");
        assert_eq!(drawn[top + 5], "21:14  hello");
        assert_eq!(
            drawn[top + 6],
            "       Three merges: the lint fix, the changelog and the CI cache bump."
        );
        let band = look.role(|roles| roles.turn_band);
        assert_eq!(
            body.lines[top + 3].spans[0].style.fg,
            look.role(|roles| roles.turn_bar).fg,
            "the mark draws in the quiet role"
        );
        assert_eq!(
            body.lines[top + 3].spans[1].style,
            look.role(|roles| roles.turn_text).patch(band),
            "your words draw in the transcript's own ink on the band"
        );
        assert_eq!(
            body.lines[top + 6].spans[1].style,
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
    /// and a turn head carries its time in its own column before the speaker.
    #[test]
    fn the_page_at_one_hundred_and_twenty_columns_draws_the_day_and_turn_heads() {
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
            page.iter().any(|row| row == "Today"),
            "the day heading stands over the turns: {page:?}"
        );
        // A turn head reads `HH:MM`, two spaces, then the speaker, here the operator.
        let head = page.iter().find(|row| {
            let bytes = row.as_bytes();
            bytes.len() >= 10
                && bytes[0..2].iter().all(|b| b.is_ascii_digit())
                && bytes[2] == b':'
                && bytes[3..5].iter().all(|b| b.is_ascii_digit())
                && &bytes[5..7] == b"  "
                && row[7..].starts_with("You")
        });
        assert!(
            head.is_some(),
            "a turn head carries its time before the speaker: {page:?}"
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
        assert!(page.contains("× failed · Ran out of time"), "{page}");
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
        let run = row_of("✓ done");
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
            let run = row_of("\u{2713} done");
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
        let body = pane(&state, &look, area);
        let drawn = rows(&body);
        let at = drawn
            .iter()
            .position(|row| row == &format!("       {text}"))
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
        let body = pane(&state, &look(), area);
        let drawn = rows(&body);
        assert_eq!(body.lines.len(), 35, "the rows the composer leaves");
        assert_eq!(drawn[0], "");
        assert_eq!(drawn[1], "Today");
        assert_eq!(drawn[2], "");
        assert_eq!(drawn[3], "21:14  You");
        assert_eq!(drawn[4], "       what changed on main since yesterday?");
        assert_eq!(drawn[5], "");
        assert_eq!(drawn[6], "21:14  hello");
        assert_eq!(
            drawn[7],
            "       Three merges: the lint fix, the changelog and the CI cache bump."
        );
        assert_eq!(drawn[8], "");
        assert_eq!(drawn[9], "? hello asks");
        assert_eq!(drawn[10], "  Ship the release?");
        assert!(drawn[11..].iter().all(String::is_empty));
    }

    /// A short conversation starts near the top, and once it outgrows the window the newest lines
    /// stay in view.
    #[test]
    fn a_narrow_body_shows_short_turns_from_the_top_and_keeps_the_newest_lines() {
        let (mut state, area) = state_at(80, 24);
        state.inbox.rows.clear();
        let drawn = rows(&pane(&state, &look(), area));
        assert_eq!(drawn.len(), 19);
        assert_eq!(drawn[0], "");
        assert_eq!(drawn[1], "Today");
        assert_eq!(drawn[2], "");
        assert_eq!(drawn[3], "21:14  You");
        assert_eq!(drawn[4], "       what changed on main since yesterday?");
        assert_eq!(drawn[5], "");
        assert_eq!(drawn[6], "21:14  hello");
        assert_eq!(
            drawn[7].trim_end(),
            "       Three merges: the lint fix, the changelog and the CI cache bump.",
            "the reply draws on one row at the page's full width: {drawn:#?}"
        );
        assert!(drawn[8..].iter().all(String::is_empty));

        state.chat.rows.messages[1].text = format!("{}latest", "older\n".repeat(20));
        let drawn = rows(&pane(&state, &look(), area));
        assert!(drawn[0].contains("lines above · PgUp"), "{drawn:#?}");
        assert_eq!(drawn[18], "       latest");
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
        assert_eq!(words(&body.title), "", "a conversation draws no tab strip");
        assert_eq!(drawn[0].trim(), "hello · 4 bots ready", "{drawn:#?}");
        assert_eq!(drawn[1].trim(), "No run yet", "{drawn:#?}");
        // The block shows the bot's last run instead of the key lines the footer already lists.
        assert!(
            drawn.iter().all(|row| !row.contains("type + Enter")),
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
            " \u{276f} Message hello",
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

    /// The pane with no bot keeps its own words without the tab's name, so the tab bar is the
    /// only place the word `Chat` stands.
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
    /// and no row holds a panel, a tab or a key legend. The input stands between two full-width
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
            let day = page
                .iter()
                .position(|row| row.trim_end() == "Today")
                .unwrap_or_else(|| panic!("{at}: no day line draws: {page:?}"));
            assert!(
                page[day].starts_with("Today"),
                "{at}: the text starts at the left edge: {:?}",
                page[day]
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
            crate::components::footer_keys::alt_key("N")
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
            line.trim_end().ends_with("cli-pi/opus-4.5"),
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
}
