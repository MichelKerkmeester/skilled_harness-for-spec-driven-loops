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

use crate::components::clip_spans;
use crate::components::composer::{chat_composer_block, draft_start};
use crate::components::empty_state::note_line;
use crate::components::pane_frame::{list_rect, row_at, Body, Composer};
use crate::components::question_card::{card_line, receipt_line};
use crate::components::schedule_line::{
    next_when, right_aligned, schedule_line, schedule_summary, unread_line,
};
use crate::components::scroll_marker;
use crate::components::timeline_event::{day_line, day_line_marked, event_line, expired_line};
use crate::components::turn;
use crate::components::welcome::{form_for_no_bot, welcome_rows, Form, Target};
use crate::components::working_line;
use crate::ids::BotId;
use crate::layout::chat::{
    chat_composer_framed, chat_draft_drawn_rows, chat_draft_rows, chat_draft_width,
    chat_failed_turn, chat_file_list_rows, chat_held_step, chat_notice, chat_notice_row,
    chat_search_line, chat_top_rows, chat_transcript_rows, chat_window, chat_window_rows,
    file_list_window, page_holds_card, page_receipt, panel_holds_keys, rename_line, viewer_lines,
    viewer_max, viewer_rows, viewer_width, ChatLine, SPEAKER_COLUMN,
};
use crate::layout::pane::geometry;
use crate::state::{
    bot_name, chat_held, chat_held_step_words, chat_queued_line, file_list_matches,
    notice_key_label, page_has_events, page_items, page_schedule, page_stale, page_unread, preview,
    refusal_of, refusal_words, shown_timeline, NoticeKey, PageItem, PaneState, Preview,
    PreviewOutcome, State, Step,
};
use crate::style::look::{role, Ink, Look, Role};
use crate::text::age::age;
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

/// One page line, styled by the entry it belongs to: a turn's line here, and a day line, a run or
/// a question card's line through the bot page, out of the page's items.
fn chat_line(
    state: &State,
    look: &Look,
    items: &[PageItem],
    line: &ChatLine,
    bot: &BotId,
    width: usize,
) -> Line<'static> {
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
        ChatLine::Below(n) => scroll_marker::below_line(*n, width, look),
        ChatLine::Text(text) => turn::text_line(state, look, text, width),
        ChatLine::Head(index) => turn::head_line(state, look, *index, width),
        ChatLine::Working => working_line::line(state, look, bot, width),
        ChatLine::FailedText(text) => turn::failed_text_line(text, look, width),
        ChatLine::FailedNote => match chat_failed_turn(state) {
            Some(failed) => turn::failed_note_line(&failed.reason, look, width),
            None => Line::from(""),
        },
        ChatLine::StaleNote => note_line(look, STALE_NOTE, width),
        ChatLine::Day(_)
        | ChatLine::DayMarked(..)
        | ChatLine::Event(..)
        | ChatLine::Card(..)
        | ChatLine::Receipt
        | ChatLine::Expired(_) => {
            timeline_line(state, look, items, line, &bot.0, width).unwrap_or_default()
        }
        ChatLine::Blank => Line::from(""),
    }
}

/// The rows the page draws above its timeline: the schedule line, then the line naming a source
/// that did not read. As many as `chat_top_rows` counts, so the rows below never move.
pub fn top_lines(state: &State, look: &Look, width: usize) -> Vec<Line<'static>> {
    let mut lines = Vec::new();
    if chat_top_rows(state) == 0 {
        return lines;
    }
    if let Some(schedule) = page_schedule(state) {
        // The keys that edit the schedule and pause the bot stand only on a scheduled bot's line;
        // a bot that runs only when asked has no next fire to edit or pause.
        let scheduled = schedule.summary.is_some() || schedule.next_fire_at.is_some();
        let pause = state
            .chat_view
            .bot
            .as_ref()
            .map(|bot| crate::state::pause_verb(state, &bot.0).word())
            .filter(|_| scheduled);
        lines.push(schedule_line(
            state,
            look,
            &schedule,
            page_stale(state),
            pause,
            width,
        ));
    }
    if let Some(unread) = page_unread(state) {
        let error = shown_timeline(state).and_then(|shown| shown.error.as_deref());
        lines.push(unread_line(look, unread, error, width));
    }
    lines
}

/// The preview's title line: `PREVIEW` in the secondary bold ink, three spaces, the bot's name in
/// the primary bold ink, and `Enter Open tab` at the right, the key in bold primary ink and its
/// label in secondary ink. The right part gives way first at a narrow width and the left clips
/// with the ellipsis, so the line never wraps.
fn preview_title(state: &State, look: &Look, bot: &BotId, width: usize) -> Line<'static> {
    let left = vec![
        Span::styled("PREVIEW", look.role(|roles| roles.day_heading)),
        Span::raw("   "),
        Span::styled(
            printable(&bot_name(state, &bot.0)),
            look.role(|roles| roles.pane_title_focus),
        ),
    ];
    let right = vec![
        Span::styled("Enter", look.role(|roles| roles.footer_key_primary)),
        Span::styled(" Open tab", look.role(|roles| roles.footer_key_secondary)),
    ];
    right_aligned(left.clone(), right, width)
        .unwrap_or_else(|| clip_spans(left, width, look.glyph(|glyphs| glyphs.ellipsis)))
}

/// The preview's lines for a bot the page leads with its outcome: the title line, then the outcome
/// block, the schedule, the last run's steps, the delivery and the keys that act on them, with one
/// blank row between the groups that draw and no row for a group that is absent.
fn preview_lines(
    state: &State,
    look: &Look,
    bot: &BotId,
    preview: &Preview,
    width: usize,
) -> Vec<Line<'static>> {
    let mut groups: Vec<Vec<Line<'static>>> = vec![vec![preview_title(state, look, bot, width)]];
    if let Some(outcome) = &preview.outcome {
        groups.push(outcome_lines(state, look, outcome, width));
        groups.push(schedule_rows(state, look, width));
        if !preview.steps.is_empty() {
            let mut last_run = vec![heading_line(look, "Last run", width)];
            last_run.extend(step_lines(look, &preview.steps, width));
            groups.push(last_run);
        }
        if let Some(delivery) = &preview.delivery {
            groups.push(vec![
                heading_line(look, "Delivery", width),
                delivery_line(look, delivery, width),
            ]);
        }
        groups.push(ask_lines(state, look, bot, outcome, width));
        groups.push(vec![enter_line(look, width)]);
    }
    let mut lines = Vec::new();
    for group in groups.into_iter().filter(|group| !group.is_empty()) {
        if !lines.is_empty() {
            lines.push(Line::from(""));
        }
        lines.extend(group);
    }
    lines
}

/// The outcome block: a failed run's `×` and its reason in the failure ink on the error surface,
/// then the consequence indented two spaces in secondary ink on the same surface; or a waiting
/// question's `?` and its words in the question ink on the question surface, then when it was
/// asked indented two spaces in secondary ink, absent when the payload names no instant.
fn outcome_lines(
    state: &State,
    look: &Look,
    outcome: &PreviewOutcome,
    width: usize,
) -> Vec<Line<'static>> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    match outcome {
        PreviewOutcome::Failed {
            reason,
            consequence,
        } => {
            let band = role(Ink::Error).on(Ink::ErrorSurface);
            let quiet = role(Ink::Dim).on(Ink::ErrorSurface);
            vec![
                banded_line(
                    look,
                    vec![
                        Span::styled(
                            format!("{} ", look.glyph(|glyphs| glyphs.failed)),
                            look.role(|_| band),
                        ),
                        Span::styled(printable(reason), look.role(|_| band)),
                    ],
                    band,
                    width,
                    ellipsis,
                ),
                banded_line(
                    look,
                    vec![Span::styled(
                        format!("  {}", printable(consequence)),
                        look.role(|_| quiet),
                    )],
                    quiet,
                    width,
                    ellipsis,
                ),
            ]
        }
        PreviewOutcome::Waiting { question, asked_at } => {
            let band = role(Ink::NeedsYou).on(Ink::QuestionBand);
            let quiet = role(Ink::Dim).on(Ink::QuestionBand);
            let mut lines = vec![banded_line(
                look,
                vec![
                    Span::styled(
                        format!("{} ", look.glyph(|glyphs| glyphs.needs_you)),
                        look.role(|_| band),
                    ),
                    Span::styled(printable(question), look.role(|_| band)),
                ],
                band,
                width,
                ellipsis,
            )];
            if let Some(at) = asked_at {
                lines.push(banded_line(
                    look,
                    vec![Span::styled(
                        format!("  Asked {}", age(state.now, at)),
                        look.role(|_| quiet),
                    )],
                    quiet,
                    width,
                    ellipsis,
                ));
            }
            lines
        }
    }
}

/// One line clipped to `width` and, where the look draws the band's surface, padded across the
/// rest of the row with the surface's own style, so the row reads as one band from its first cell
/// to its last. A `Paragraph` styles only the cells that hold a glyph, so the blanks carry it.
fn banded_line(
    look: &Look,
    spans: Vec<Span<'static>>,
    band: Role,
    width: usize,
    ellipsis: &str,
) -> Line<'static> {
    let mut line = clip_spans(spans, width, ellipsis);
    if look.banded(|_| band) {
        let drawn = line.width();
        if drawn < width {
            line.spans
                .push(Span::styled(" ".repeat(width - drawn), look.role(|_| band)));
        }
    }
    line
}

/// The preview's schedule rows: `Schedule` and, when a next fire is known, `Next run`, each label
/// muted and padded to the same column with three spaces after it and its value in the primary
/// ink, in the words the schedule line uses. No row draws while no timeline read is held.
fn schedule_rows(state: &State, look: &Look, width: usize) -> Vec<Line<'static>> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let Some(schedule) = page_schedule(state) else {
        return Vec::new();
    };
    let label = look.role(|roles| roles.row_meta);
    let value = look.role(|roles| roles.row);
    let column = "Schedule".len().max("Next run".len());
    // The clock is drawn in the zone of the fire instant, so the label reads that instant's
    // offset too: across a daylight-saving change the offset now can differ from the one then.
    let utc = schedule
        .next_fire_at
        .as_deref()
        .and_then(crate::model::parse_utc)
        .is_some_and(|at| (state.local_offset)(at) == 0);
    let next_run = next_when(state, &schedule).map(|when| match utc {
        true => format!("{when} UTC"),
        false => when,
    });
    let mut rows = Vec::new();
    for (word, text) in [
        ("Schedule", Some(schedule_summary(&schedule))),
        ("Next run", next_run),
    ] {
        let Some(text) = text else {
            continue;
        };
        rows.push(clip_spans(
            vec![
                Span::styled(format!("{word:<column$}   "), label),
                Span::styled(text, value),
            ],
            width,
            ellipsis,
        ));
    }
    rows
}

/// The last run's steps, each `  HH:MM   <glyph> <words>`: the time muted, the glyph in its
/// state's ink and a failed step's words with it in the failure ink, a finished step's words in
/// the primary ink.
fn step_lines(look: &Look, steps: &[Step], width: usize) -> Vec<Line<'static>> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    steps
        .iter()
        .map(|step| {
            let (glyph, mark, words) = match step.ok {
                true => (
                    look.glyph(|glyphs| glyphs.done),
                    look.role(|roles| roles.mark_done),
                    look.role(|roles| roles.row),
                ),
                false => (
                    look.glyph(|glyphs| glyphs.failed),
                    look.role(|_| role(Ink::Error)),
                    look.role(|_| role(Ink::Error)),
                ),
            };
            clip_spans(
                vec![
                    Span::styled(
                        format!("  {}   ", step.at),
                        look.role(|roles| roles.row_meta),
                    ),
                    Span::styled(format!("{glyph} "), mark),
                    Span::styled(printable(&step.words), words),
                ],
                width,
                ellipsis,
            )
        })
        .collect()
}

/// The delivery row: what the run produced when the held detail names an answer, in the primary
/// ink, then whether the delivery is confirmed — the success ink when it is, the warning ink when
/// it is not, and the muted ink for a run that asked for no update — indented two spaces.
fn delivery_line(look: &Look, delivery: &str, width: usize) -> Line<'static> {
    const SENT: &str = "Delivery sent";
    const UNCONFIRMED: &str = "Delivery not confirmed.";
    const NO_UPDATE: &str = "No update requested.";
    let (produced, state) = [SENT, UNCONFIRMED, NO_UPDATE]
        .into_iter()
        .find_map(|words| {
            delivery
                .strip_suffix(words)
                .map(|prefix| (prefix.trim_end(), words))
        })
        .unwrap_or(("", delivery));
    let ink = match state {
        SENT => look.role(|roles| roles.mark_done),
        UNCONFIRMED => look.role(|roles| roles.flag_stale),
        _ => look.role(|roles| roles.row_meta),
    };
    let mut spans = vec![Span::raw("  ")];
    if !produced.is_empty() {
        spans.push(Span::styled(
            format!("{} ", printable(produced)),
            look.role(|roles| roles.row),
        ));
    }
    spans.push(Span::styled(printable(state), ink));
    clip_spans(spans, width, look.glyph(|glyphs| glyphs.ellipsis))
}

/// The preview's `a` line: ask the shown bot about its failed run, with the muted line that says
/// what the key opens, or answer its waiting question, which carries no second line.
fn ask_lines(
    state: &State,
    look: &Look,
    bot: &BotId,
    outcome: &PreviewOutcome,
    width: usize,
) -> Vec<Line<'static>> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let name = printable(&bot_name(state, &bot.0));
    let (words, note) = match outcome {
        PreviewOutcome::Failed { .. } => (
            format!("Ask {name} what went wrong"),
            Some("Opens a draft with the run ID and failure reason."),
        ),
        PreviewOutcome::Waiting { .. } => (format!("Answer {name}"), None),
    };
    let mut lines = vec![clip_spans(
        vec![
            Span::styled("a", look.role(|roles| roles.footer_key_primary)),
            Span::raw("   "),
            Span::styled(words, look.role(|roles| roles.footer_key_secondary)),
        ],
        width,
        ellipsis,
    )];
    if let Some(note) = note {
        lines.push(clip_spans(
            vec![Span::styled(
                format!("    {note}"),
                look.role(|roles| roles.row_meta),
            )],
            width,
            ellipsis,
        ));
    }
    lines
}

/// The preview's last line: `Enter` opens the shown bot's timeline and run details.
fn enter_line(look: &Look, width: usize) -> Line<'static> {
    clip_spans(
        vec![
            Span::styled("Enter", look.role(|roles| roles.footer_key_primary)),
            Span::raw("   "),
            Span::styled(
                "Open timeline and run details",
                look.role(|roles| roles.footer_key_secondary),
            ),
        ],
        width,
        look.glyph(|glyphs| glyphs.ellipsis),
    )
}

/// A preview section's heading, in the secondary bold ink.
fn heading_line(look: &Look, words: &'static str, width: usize) -> Line<'static> {
    clip_spans(
        vec![Span::styled(words, look.role(|roles| roles.day_heading))],
        width,
        look.glyph(|glyphs| glyphs.ellipsis),
    )
}

/// The shown bot's preview while the page draws its outcome block, which replaces the transcript,
/// the welcome block and the rows above the composer, so none of their click targets is drawn.
fn outcome_preview(state: &State) -> Option<Preview> {
    let bot = state.chat_view.bot.as_ref()?;
    if !panel_holds_keys(state) {
        return None;
    }
    let read = preview(state, &bot.0);
    read.outcome.is_some().then_some(read)
}

/// One timeline line the transcript does not draw itself: a day line, a run, a line of a
/// question card or the receipt a card answer left, absent for every other line.
pub fn timeline_line(
    state: &State,
    look: &Look,
    items: &[PageItem],
    line: &ChatLine,
    bot: &str,
    width: usize,
) -> Option<Line<'static>> {
    match line {
        ChatLine::Day(day) => Some(day_line(state, look, *day, width)),
        ChatLine::DayMarked(day, hidden) => {
            Some(day_line_marked(state, look, *day, *hidden, width))
        }
        ChatLine::Event(at, row) => match items.get(*at)? {
            PageItem::Run(run) => Some(event_line(state, look, run, *row, width)),
            _ => None,
        },
        ChatLine::Card(at, row) => match items.get(*at)? {
            PageItem::Card(card) => Some(card_line(state, look, bot, card, *row, width)),
            _ => None,
        },
        ChatLine::Receipt => {
            page_receipt(state).map(|receipt| receipt_line(state, look, receipt, width))
        }
        ChatLine::Expired(at) => match items.get(*at)? {
            PageItem::Expired(group) => {
                let (expired, withdrawn) = crate::state::folded_counts(group);
                Some(expired_line(
                    look,
                    expired,
                    withdrawn,
                    state.timelines.expired_open.contains(bot),
                    width,
                ))
            }
            _ => None,
        },
        _ => None,
    }
}

/// The empty rows above the transcript's lines, out of the rows its window draws in and the lines
/// the window holds.
///
/// The air always stands above the lines, so the newest turn sits on the input at every size, the
/// way a reader of an agent app expects the conversation to meet the place they type. A scrolled
/// window fills every row it has, so it asks for no air at all.
fn transcript_pad(rows: usize, drawn: usize) -> usize {
    rows.saturating_sub(drawn)
}

/// The transcript's lines, filled out to the rows its window draws in.
///
/// The air stands above the lines, so the last turn meets the input while the composer stays where
/// the body puts it.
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
    let lines: Vec<Line<'static>> = window
        .iter()
        .map(|line| chat_line(state, look, &items, line, bot, width))
        .collect();
    let mut padded = vec![Line::from(""); transcript_pad(rows, lines.len())];
    padded.extend(lines);
    padded.resize(rows, Line::from(""));
    padded
}

/// Which end of the transcript a click on one cell jumps to: `Some(true)` on the earlier marker,
/// `Some(false)` on the newer one, absent on every other cell.
pub fn marker_at(state: &State, look: &Look, area: Rect, column: u16, row: u16) -> Option<bool> {
    state.chat_view.bot.as_ref()?;
    // The preview's outcome block replaces the transcript, so none of its markers is drawn.
    if outcome_preview(state).is_some() {
        return None;
    }
    let (body, _) = chat_pane(state, look, area);
    let width = geometry(area, look.titles_rows()).width;
    let rows = chat_window_rows(state);
    let window = chat_window(state, width, rows);
    let pad = chat_top_rows(state) + transcript_pad(rows, window.len());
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
    row_at(area, look.titles_rows(), &body, &keys, column, row)
}

/// The reply of the open card under one cell, by its index in the card's list: a click there takes
/// that reply as its digit would. Absent off the card, on the question or the card's head, and on
/// a reply the transcript window does not draw.
pub fn card_reply_at(
    state: &State,
    look: &Look,
    area: Rect,
    column: u16,
    row: u16,
) -> Option<usize> {
    let overlay = state.overlay.as_ref()?;
    if !state.overlay_view.on_card || state.chat_view.bot.is_none() {
        return None;
    }
    let items = crate::state::page_items(state);
    let card = items.iter().position(
        |item| matches!(item, crate::state::PageItem::Card(card) if card.id == overlay.item_id),
    )?;
    let (body, _) = chat_pane(state, look, area);
    let width = geometry(area, look.titles_rows()).width;
    let rows = chat_window_rows(state);
    let window = chat_window(state, width, rows);
    let content = crate::layout::overlay::card_content(
        state,
        overlay,
        crate::layout::overlay::card_width(crate::layout::chat::chat_width(state)),
    );
    let pad = chat_top_rows(state) + transcript_pad(rows, window.len());
    let mut keys: Vec<Option<usize>> = vec![None; body.lines.len()];
    for (at, line) in window.iter().enumerate() {
        // The card's head is its line 0, so its answer line `n` is the card's line `n + 1`.
        let ChatLine::Card(item, card_row) = line else {
            continue;
        };
        if *item != card {
            continue;
        }
        let Some(answer_line) = card_row.checked_sub(1) else {
            continue;
        };
        let reply = content
            .rows
            .iter()
            .position(|(start, end)| (*start..*end).contains(&answer_line));
        if let (Some(slot), Some(reply)) = (keys.get_mut(pad + at), reply) {
            *slot = Some(reply);
        }
    }
    row_at(area, look.titles_rows(), &body, &keys, column, row)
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
    // The preview's outcome block replaces the welcome block, so none of its targets is drawn.
    if outcome_preview(state).is_some() {
        return None;
    }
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
    let (body, _) = chat_pane(state, look, area);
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
    let targets = row_at(area, look.titles_rows(), &body, &keys, column, row)?;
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
    // The preview's outcome block draws no notice row, so none of its keys is drawn.
    if outcome_preview(state).is_some() {
        return None;
    }
    let (body, _) = chat_pane(state, look, area);
    let width = geometry(area, look.titles_rows()).width;
    let (_, range) = notice_line(state, look, width)?;
    let (start, end, key) = range?;
    let mut keys: Vec<Option<()>> = vec![None; body.lines.len()];
    let at = body.lines.len().checked_sub(1 + rows_below_notice(state))?;
    *keys.get_mut(at)? = Some(());
    row_at(area, look.titles_rows(), &body, &keys, column, row)?;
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
    // The preview's outcome block draws no queued line.
    if outcome_preview(state).is_some() {
        return false;
    }
    chat_queued_line(state).is_some() && {
        let (body, _) = chat_pane(state, look, area);
        let mut keys: Vec<Option<()>> = vec![None; body.lines.len()];
        // The file list, when open, draws under the queued line.
        let at = body.lines.len().checked_sub(1 + chat_file_list_rows(state));
        if let Some(slot) = at.and_then(|at| keys.get_mut(at)) {
            *slot = Some(());
        }
        row_at(area, look.titles_rows(), &body, &keys, column, row).is_some()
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
    // The prompt and its space take the row's first two cells, after the frame's side and the
    // blank inside it where the input draws its frame.
    let lead = if framed {
        2 + crate::layout::chat::composer_lead(state)
    } else {
        2
    };
    let cell = usize::from(column - g.list.x).saturating_sub(lead);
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
    if state.chat_view.bot.is_none() {
        return Vec::new();
    }
    // The preview's outcome block draws no transcript rows, so a copy reads none of their text.
    if outcome_preview(state).is_some() {
        return Vec::new();
    }
    if welcome_form(state).is_some() {
        return Vec::new();
    }
    let list = list_rect(area, state.title_row());
    let width = geometry(area, state.title_row()).width;
    let rows = chat_window_rows(state);
    let window = chat_window(state, width, rows);
    let pad = chat_top_rows(state) + transcript_pad(rows, window.len());
    let from = list.x.saturating_add(SPEAKER_COLUMN as u16);
    window
        .iter()
        .enumerate()
        .filter_map(|(at, line)| {
            let kind = match line {
                ChatLine::Text(text) => Some((from, text.join)),
                ChatLine::Head(_)
                | ChatLine::Earlier(..)
                | ChatLine::EarlierLines(_)
                | ChatLine::Newer(_)
                | ChatLine::Below(_) => None,
                _ => return None,
            };
            let y = list.y.checked_add(u16::try_from(pad + at).ok()?)?;
            (y < list.bottom()).then_some((y, kind))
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
    lines
        .iter()
        .skip(top)
        .take(viewer_rows(state))
        .map(|line| chat_line(state, look, &items, line, bot, width))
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

/// The tab strip's line for a page drawn into `area`, empty while no bot is open.
pub fn strip_line(state: &State, look: &Look, area: Rect) -> Line<'static> {
    crate::components::tab_strip::line(state, look, strip_width(look, area))
}

/// What a click on one cell reaches on the tab strip of a page drawn into `area`, absent off the
/// strip's row and between its tabs.
pub fn strip_at(
    state: &State,
    look: &Look,
    area: Rect,
    column: u16,
    row: u16,
) -> Option<crate::components::tab_strip::TabHit> {
    let g = geometry(area, look.titles_rows());
    if row != g.frame.y || g.frame.height < crate::layout::pane::RULED_FROM_ROWS {
        return None;
    }
    let offset = column.checked_sub(g.list.x)?;
    crate::components::tab_strip::hit(state, look, strip_width(look, area), usize::from(offset))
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
    // While the bots panel holds the keys the page is the panel's preview of the shown bot: a bot
    // whose outcome needs the operator draws the preview's sections in place of the page, and any
    // other bot keeps the page it draws today under the preview's title line.
    let previewing = bot.filter(|_| panel_holds_keys(state));
    if let Some(bot) = previewing {
        let read = preview(state, &bot.0);
        if read.outcome.is_some() {
            return (
                Body {
                    title,
                    lines: preview_lines(state, look, bot, &read, g.width),
                },
                None,
            );
        }
    }
    // The schedule line and the line naming a source that did not read stand above the timeline,
    // replaced by the preview's title line while the panel holds the keys.
    let top = match previewing {
        Some(bot) => vec![preview_title(state, look, bot, g.width)],
        None => top_lines(state, look, g.width),
    };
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
                composer = Some(chat_composer_block(state, look, g.width, framed));
            }
            _ => {
                lines.extend(transcript_lines(
                    state,
                    look,
                    bot,
                    g.width,
                    chat_window_rows(state),
                ));
                composer = Some(chat_composer_block(state, look, g.width, framed));
            }
        }
        // Every state that keeps a composer ends on the same rows, so the rule above it and the ask
        // in front of that rule never move when the conversation under them changes.
        if composer.is_some() {
            lines.resize(head + rows, Line::from(""));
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
        InboxItem, ItemState, Message, MessageEntry, Role, RunDelivery, RunDetail, RunEntry,
        ScheduleEntry, StatusLastRun, StatusPayload, StatusRow, TimelineEntry, TimelinePayload,
        Transcript,
    };
    use crate::state::{ChatMode, Remote, RunRead, Shown, Size, Zone};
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
        // A narrow terminal stacks the bots panel above the page, so these tests read the page
        // as it stands once a bot is opened there: expanded, under the shown bot's strip.
        state.page_expanded = true;
        let area = body_rect(&state);
        (state, area)
    }

    /// The title is the tab strip for the open bot and names no state or waiting key, and the
    /// first line under it opens the day the page's turns belong to.
    #[test]
    fn the_title_names_the_bot_and_its_state() {
        let (state, area) = state_at(140, 40);
        let body = pane(&state, &look(), area);
        let title = words(&body.title);
        assert_eq!(title, " ? hello \u{d7} ", "{title:?}");
        assert!(!title.contains("Needs you"), "{title:?}");
        assert!(!title.contains("Alt+N"), "{title:?}");
        assert!(!title.contains("messages"), "{title:?}");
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

    /// The chat pane draws no box: its title stands on its own row under the rule beneath the
    /// header and no corner or side rule frames the transcript.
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
        assert_eq!(row(1), "─".repeat(80), "the rule under the header");
        // The page's caption stands on its own row under the shown bot's strip and its rule.
        let caption = body_rect(&state).y;
        assert_eq!(row(caption - 1), "─".repeat(80), "the rule under the strip");
        assert!(
            row(caption).contains("? hello \u{d7}"),
            "the tab strip on the page title row: {}",
            row(caption)
        );
        let pane_text: String = row(caption)
            .chars()
            .skip(usize::from(body_rect(&state).x))
            .collect();
        assert!(
            !pane_text.contains("Needs you"),
            "the page title repeats no state: {pane_text:?}"
        );
        // The pane's box stood on columns 1 and 78, the input's own frame stands inside them.
        for y in 1..23 {
            let drawn: Vec<char> = row(y).chars().collect();
            for x in [1, 78] {
                assert!(
                    !"│╭╮╰╯".contains(drawn[x]),
                    "a box cell at row {y} column {x}: {}",
                    row(y)
                );
            }
        }
    }

    /// The page beside the panel at a wide size: the schedule line opens the page and carries its
    /// keys at the right end, the day heading stands over the day's turns, and a turn head carries
    /// its time in its own column before the speaker, once the panel column is stripped from each
    /// row. At a hundred columns the column takes three tenths of the width and the page beside it
    /// is too narrow for the whole schedule line, whose keys give way by design, so the test draws
    /// where the line fits.
    #[test]
    fn the_page_at_one_hundred_and_twenty_columns_draws_the_schedule_day_and_turn_heads() {
        let (mut state, _) = state_at(120, 40);
        // A scheduled bot: a summary and a next fire, so the line carries Next and the edit and
        // pause keys.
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
        let mut terminal = ratatui::Terminal::new(ratatui::backend::TestBackend::new(120, 40))
            .expect("the test terminal opens");
        terminal
            .draw(|frame| crate::screens::draw(frame, &state, &crate::Options::default()))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        let row = |y: u16| -> String { (0..120).map(|x| buffer[(x, y)].symbol()).collect() };
        // The page is the part right of the panel's divider, read without its leading blanks. The
        // divider is the pane rule on a text row and its crossing on a rule row.
        let page: Vec<String> = (0..40)
            .map(|y| {
                let drawn = row(y);
                let part = drawn
                    .char_indices()
                    .find(|(_, c)| *c == '\u{2502}' || *c == '\u{253c}')
                    .map_or(drawn.as_str(), |(at, c)| &drawn[at + c.len_utf8()..]);
                part.trim_start().to_string()
            })
            .collect();
        let schedule = page
            .iter()
            .find(|row| row.starts_with("Schedule   "))
            .unwrap_or_else(|| panic!("no row opens on the schedule line: {page:?}"));
        assert!(
            schedule.trim_end().ends_with("e Edit  p Pause"),
            "the schedule line carries its keys at the right: {schedule:?}"
        );
        assert!(
            page.iter().any(|row| row.trim_end() == "Today"),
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

    /// While the bots panel holds the keys the page leads with the PREVIEW title and draws the
    /// selected bot's outcome, its last run and its delivery in that order.
    #[test]
    fn the_panel_preview_draws_the_title_outcome_last_run_and_delivery_in_order() {
        let (mut state, _) = state_at(100, 40);
        let run_id = "20261125T211004Z-5e1a8b39".to_string();
        // The failed bot: its last run ended in the environment, its held timeline carries the
        // run's steps, and the preview's kept run detail carries a delivery that was not confirmed.
        state.status = Remote {
            rows: StatusPayload {
                rows: vec![StatusRow {
                    kind: "bot".to_string(),
                    bot_id: "nightly-report".to_string(),
                    last_run: Some(StatusLastRun {
                        run_id: Some(run_id.clone()),
                        dispatched_at: Some("2026-11-25T21:10:04.000Z".to_string()),
                        exit_reason: Some("Upload timed out".to_string()),
                        exit_class: Some("environment".to_string()),
                    }),
                    ..StatusRow::default()
                }],
                ..StatusPayload::default()
            },
            last_ok_at: Some(0),
            ..Remote::default()
        };
        state.chat_view.bot = Some(BotId("nightly-report".to_string()));
        state.timelines.by_bot.insert(
            "nightly-report".to_string(),
            Shown {
                payload: Some(TimelinePayload {
                    bot_id: "nightly-report".to_string(),
                    entries: vec![
                        TimelineEntry::Message(MessageEntry {
                            at: "2026-11-25T02:00:00.000Z".to_string(),
                            run_id: Some(run_id.clone()),
                            text: "Started on schedule".to_string(),
                            ..MessageEntry::default()
                        }),
                        TimelineEntry::Message(MessageEntry {
                            at: "2026-11-25T02:01:00.000Z".to_string(),
                            run_id: Some(run_id.clone()),
                            text: "Generated report".to_string(),
                            ..MessageEntry::default()
                        }),
                        TimelineEntry::Run(RunEntry {
                            at: "2026-11-25T02:02:00.000Z".to_string(),
                            run_id: Some(run_id.clone()),
                            state: "failed".to_string(),
                            reason: Some("Upload timed out after 60s".to_string()),
                            ..RunEntry::default()
                        }),
                    ],
                    ..TimelinePayload::default()
                }),
                error: None,
            },
        );
        state.preview_run = Some(RunRead {
            run_id,
            detail: Some(RunDetail {
                delivery: vec![RunDelivery {
                    state: "not-attempted".to_string(),
                    ..RunDelivery::default()
                }],
                ..RunDetail::default()
            }),
            error: None,
        });
        state.zone = Zone::Panel;
        let area = body_rect(&state);
        let drawn = rows(&pane(&state, &look(), area));
        let title = drawn
            .iter()
            .position(|row| row.contains("PREVIEW   nightly-report"))
            .unwrap_or_else(|| panic!("no PREVIEW title row: {drawn:?}"));
        let outcome = drawn
            .iter()
            .position(|row| row.starts_with("\u{d7} "))
            .unwrap_or_else(|| panic!("no failed outcome row: {drawn:?}"));
        let last_run = drawn
            .iter()
            .position(|row| row == "Last run")
            .unwrap_or_else(|| panic!("no Last run heading: {drawn:?}"));
        let delivery = drawn
            .iter()
            .position(|row| row == "Delivery")
            .unwrap_or_else(|| panic!("no Delivery heading: {drawn:?}"));
        assert!(
            title < outcome && outcome < last_run && last_run < delivery,
            "the preview draws the title, outcome, last run and delivery in order: {drawn:?}"
        );
    }

    /// The input's line is the page's last text row: the composer's one plain rule stands above it,
    /// names no bot, and the screen's rule over the hint bar closes it, so no status line and no
    /// second rule stand between them, and a click on the input's text row still lands the caret
    /// in the draft.
    #[test]
    fn the_input_line_stands_on_the_screen_rule() {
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
        let line = (1..24u16)
            .find(|y| row(*y).contains("\u{276f} hello there"))
            .expect("the input's line draws");
        let pane_column = usize::from(area.x);
        let rule_row = &row(line - 1).chars().skip(pane_column).collect::<String>();
        assert!(
            rule_row.trim_start().starts_with('\u{2500}') && !rule_row.contains("hello"),
            "the composer's rule names no bot: {rule_row:?}"
        );
        assert_eq!(line, 21, "the input is the pane's last text row");
        assert_eq!(
            row(22),
            "\u{2500}".repeat(80),
            "the rule above the hint bar"
        );
        for y in 1..24u16 {
            assert!(
                !row(y).contains("2 messages"),
                "a message count: {}",
                row(y)
            );
        }
        // A click on the draft's sixth character puts the caret before it.
        let list = crate::layout::pane::geometry(area, look().titles_rows()).list;
        let lead = u16::try_from(crate::layout::chat::composer_lead(&state) + 2).unwrap_or(0);
        let at = composer_index_at(&state, &look(), area, list.x + lead + 5, line);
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

    /// A send in flight adds one word to the caption, so the count keeps its place and the reader
    /// learns the conversation is at work without waiting for a tick.
    #[test]
    fn a_send_in_flight_keeps_the_title() {
        let (mut state, area) = state_at(140, 40);
        let resting = words(&pane(&state, &look(), area).title);
        state.chat_view.sending = Some(crate::state::ChatSending {
            bot: hello(),
            text: "hi".to_string(),
            removed: 0,
            started_at: state.now,
        });
        let body = pane(&state, &look(), area);
        assert_eq!(words(&body.title), resting);
    }

    /// A wide and tall body keeps its newest rows on the input too, with the air above the first
    /// turn, so the conversation sits where the reader types at every size, and the open question
    /// stands once as a pinned card at the bottom of the conversation.
    #[test]
    fn a_wide_and_tall_body_keeps_the_newest_rows_above_the_input() {
        let (state, area) = state_at(140, 40);
        let body = pane(&state, &look(), area);
        let drawn = rows(&body);
        // The titled frame's rule under the header and the rule under the title row each take one
        // row of the body.
        assert_eq!(body.lines.len(), 32, "the rows the composer leaves");
        for (at, row) in drawn.iter().enumerate().take(20) {
            assert_eq!(row, "", "the empty row at {at}");
        }
        assert_eq!(drawn[20], "Today");
        assert_eq!(drawn[21], "");
        assert_eq!(drawn[22], "21:14  You");
        assert_eq!(drawn[23], "       what changed on main since yesterday?");
        assert_eq!(drawn[24], "");
        assert_eq!(drawn[25], "21:14  hello");
        assert_eq!(
            drawn[26],
            "       Three merges: the lint fix, the changelog and the CI cache bump."
        );
        assert_eq!(drawn[27], "");
        assert_eq!(drawn[28], "? hello asks · Decision");
        assert_eq!(drawn[29], "  Ship the release?");
        assert_eq!(drawn[30], "  approve once · deny");
    }

    /// A narrow body keeps its newest rows at the bottom, right above the composer, so the reply a
    /// phone reader is waiting for lands in view rather than under the fold.
    #[test]
    fn a_narrow_body_keeps_the_newest_rows_above_the_composer() {
        let (mut state, area) = state_at(80, 24);
        // No ask waits, so the row above the composer is the transcript's own blank.
        state.inbox.rows.clear();
        let body = pane(&state, &look(), area);
        let drawn = rows(&body);
        // The page beside the 25-column panel leaves sixteen rows under its title strip and the
        // rule under it.
        assert_eq!(body.lines.len(), 16, "the rows the composer leaves");
        let first = drawn
            .iter()
            .position(|row| !row.is_empty())
            .expect("the newest turn draws");
        assert_eq!(first, 7, "{drawn:#?}");
        for (at, row) in drawn.iter().enumerate().take(first) {
            assert_eq!(row, "", "the empty row at {at}");
        }
        assert_eq!(drawn[first], "Today");
        assert_eq!(drawn[first + 1], "");
        assert_eq!(drawn[first + 2], "21:14  You");
        assert_eq!(
            drawn[first + 3],
            "       what changed on main since yesterday?"
        );
        assert_eq!(drawn[first + 4], "");
        assert_eq!(drawn[first + 5], "21:14  hello");
        assert!(drawn[first + 6].contains("Three merges"), "{drawn:#?}");
        assert!(
            drawn[first + 7].contains("CI cache bump."),
            "the reply wraps at the narrower page: {drawn:#?}"
        );
        assert_eq!(drawn[first + 8], "", "the blank row above the composer");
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
                .filter(|row| row.contains("? hello asks · Decision"))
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

    /// A conversation with no turn yet and no open question centres the welcome block in the
    /// transcript's rows and keeps the composer at the bottom, so the rows the first reply lands
    /// on are already the rows it will stand in.
    #[test]
    fn an_empty_conversation_keeps_the_composer_at_the_bottom() {
        let (mut state, area) = state_at(140, 40);
        state.chat.rows.messages.clear();
        state.inbox.rows.clear();
        let body = pane(&state, &look(), area);
        let drawn = rows(&body);
        assert_eq!(words(&body.title), " hello \u{d7} ");
        assert_eq!(drawn[0], "");
        assert_eq!(drawn[2], "", "the block is centred, not at the top");
        let heading = drawn
            .iter()
            .position(|row| row.trim() == "hello · 4 bots ready")
            .unwrap_or_else(|| panic!("the block names the bot: {drawn:#?}"));
        assert!(heading > 2 && heading < 20, "{drawn:#?}");
        assert!(
            drawn.iter().any(|row| row.contains("No run yet")),
            "{drawn:#?}"
        );
        // The block shows the bot's last run instead of the key lines the footer already lists.
        assert!(
            drawn.iter().all(|row| !row.contains("type + Enter")),
            "{drawn:#?}"
        );
        assert!(drawn.iter().all(|row| !row.contains("Alt+N")));
        assert!(drawn.iter().all(|row| !row.contains("asks:")));
        assert_eq!(body.lines.len(), 32, "the rows the composer leaves");
        let composer = body_composer(&state, &look(), area);
        assert!(composer.top.is_some(), "the composer keeps its rules");
    }

    /// A body under the height the rules need gives the composer one bare row, and the caption
    /// stays on the pane's first row, so the newest turn stays on screen in a phone's landscape.
    #[test]
    fn a_short_body_drops_the_composer_rules() {
        let (state, area) = state_at(92, 11);
        let body = pane(&state, &look(), area);
        let drawn = rows(&body);
        assert_eq!(body.lines.len(), 6);
        assert!(
            drawn[0].starts_with("  ↑ 10 lines above · PgUp"),
            "{drawn:#?}"
        );
        assert_eq!(drawn[1], "");
        assert_eq!(drawn[2], "? hello asks · Decision");
        assert_eq!(drawn[3], "  Ship the release?");
        assert_eq!(drawn[4], "  approve once · deny");
        assert_eq!(drawn[5], "", "the blank row above the composer");
        let composer = body_composer(&state, &look(), area);
        assert!(
            composer.top.is_none(),
            "the bare composer draws no top rule"
        );
        assert!(
            composer.bottom.is_none(),
            "the bare composer draws no bottom rule"
        );
        assert_eq!(composer.lines.len(), 1);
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

    /// The composer block of one frame, read for the rows it draws.
    fn body_composer(state: &State, look: &Look, area: Rect) -> Composer {
        chat_pane(state, look, area)
            .1
            .expect("the pane keeps a composer")
    }

    /// The fire instant this test schedules, an hour after a stand-in daylight-saving change.
    const FIRE: &str = "2026-11-30T09:00:00.000Z";

    /// A zone at offset zero until an hour before `FIRE` and one hour ahead from then on.
    fn summer_from_the_fire(at: crate::ids::EpochMs) -> i64 {
        let fire = crate::model::parse_utc(FIRE).expect("the fire instant parses");
        if at >= fire - 3_600_000 {
            3600
        } else {
            0
        }
    }

    /// The `Next run` row names UTC only when the zone is at offset zero at the fire instant the
    /// clock is drawn for, not merely now: a fire after a daylight-saving change reads its local
    /// clock with no UTC label.
    #[test]
    fn next_run_names_utc_from_the_offset_at_the_fire() {
        let (mut state, _) = state_at(100, 26);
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
                        next_fire_at: Some(FIRE.to_string()),
                    })],
                    ..TimelinePayload::default()
                }),
                error: None,
            },
        );
        let next_run = |state: &State| -> String {
            schedule_rows(state, &look(), 60)
                .iter()
                .map(words)
                .find(|row| row.starts_with("Next run"))
                .unwrap_or_else(|| panic!("no Next run row"))
        };
        assert!(next_run(&state).trim_end().ends_with(" UTC"));
        state.local_offset = summer_from_the_fire;
        let row = next_run(&state);
        assert!(!row.contains("UTC"), "{row:?}");
        assert!(row.contains("10:00"), "{row:?}");
    }
}
