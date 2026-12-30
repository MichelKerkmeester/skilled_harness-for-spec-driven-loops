// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Pane Layout
// ───────────────────────────────────────────────────────────────────

//! The chat pane's measured lines, rows and windows, and the viewer's sizes. Nothing here draws.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use std::collections::{BTreeMap, BTreeSet};
use std::ops::Range;
use unicode_width::UnicodeWidthStr;

/// The rows of the run at work.
pub mod block;
/// The fold rules of the tool calls and the sentence a row of them reads as.
pub mod groups;
/// The rows of a finished run whose steps are kept.
pub mod kept;
/// The rows of a question in the talk and what the page keeps of a thought.
pub mod talk;

use self::block::block_rows;
use self::talk::{
    active_permissions, answer_rows, ask_rows, page_answer, resting_rows, taken_back_rows, TalkRow,
};
use crate::ids::{EpochMs, Surface};
use crate::layout::overlay::card::{card_content, card_view, saw, CardView};
use crate::layout::overlay::question_screen::{question_screen_fits, ScreenRoom};
use crate::model::{parse_utc, ItemEntry, Role, RunEntry, RunState, TimelineEntry};
use crate::state::card::{Card, Clock, Sort};
use crate::state::{
    ask_steps_held, chat_held_step_words, chat_queued_line, closing_line, file_list_matches,
    history_matches, is_notice, local_day, page_item_at, page_items, page_schedule, page_unread,
    run_standing, shown_timeline, waiting_items, working_run, ChatFailed, ChatMode, ChatSending,
    NoticeKey, Overlay, PageItem, PaneState, Source, State, StatusLine, Zone,
};
use crate::style::metrics::{composer_max_rows, BODY_MARGIN, COMPOSER_FRAMED_ROWS, NARROW_BELOW};
use crate::text::draft::wrap_draft;
use crate::text::wrap_joined;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// One line of a message's text, with the message it belongs to and its place in the turn.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TextLine {
    /// The index of the message in the transcript.
    pub index: usize,
    /// One line of the message's text, wrapped to the text column and keeping its own indent.
    pub line: String,
    /// Whether this line opens the turn, which draws the turn's mark in front of the text.
    pub first: bool,
    /// The line as a reply's markdown renders it, absent for the operator's own turn, whose text
    /// draws as it was typed.
    pub md: Option<crate::text::markdown::MdLine>,
    /// How the line joins the one above it in the message's text, so a copy can undo the wrap.
    pub join: crate::text::markdown::Join,
}

/// One display line of the chat transcript, before the view styles it.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ChatLine {
    /// The chip for what stands above the window, holding how many display lines are above it.
    EarlierLines(usize),
    /// The marker for the messages below the window, holding how many there are.
    Newer(usize),
    /// The marker under a turn too tall for the window, holding how many of its lines are below.
    Below(usize),
    /// One line of a message's text.
    Text(TextLine),
    /// The head of the turn at this message index: empty while the band and the mark name the
    /// speaker already, the speaker's name quiet on its own row where more than one speaks.
    Head(usize),
    /// One line of the text of a send the CLI refused, drawn as the operator's own line, with
    /// whether it opens the refused turn.
    FailedText(String, bool),
    /// One line of the text of a send still out, drawn as the operator's own line until the read
    /// brings the message, with whether it opens the turn and whether its row carries the quiet
    /// mark that the send is still out.
    SentText(String, bool, bool),
    /// The quiet mark that a send is still out, on a row of its own under the sent text where the
    /// last row of the text leaves no room for it at its right end.
    SendingMark,
    /// The line under a refused send: why it did not go out and the key that sends it again.
    FailedNote,
    /// The note a stale transcript draws under its messages.
    StaleNote,
    /// The line where the page's day changes, holding the UTC day it changes to.
    Day(i64),
    /// The day line carrying the marker for the lines a cut window hides above it: the day, and
    /// how many display lines stand hidden above the window.
    DayMarked(i64, usize),
    /// One row of the run at this index of the page's items, counted from 1: one of its last steps
    /// while the page holds those and its detail otherwise.
    Event(usize, usize),
    /// The line that closes the turn whose last entry is at this index of the page's items.
    Closing(usize),
    /// One row of a finished run's kept steps: the run's id, the step's number (the run's own rows
    /// carry `kept::NO_STEP`) and the row within them, so a landing read finds the same row again.
    Kept(String, u64, usize),
    /// One of the last steps of the run a send started, in the transcript under its run.
    Step(usize),
    /// One line of the question card at this index of the page's items, then which of its lines
    /// it is: a row of the question at rest or of the open card's box.
    Card(usize, usize),
    /// One row of the answered question at this index of the page's items, of an ask or of what the
    /// take back of an answer did.
    Answer(usize, usize),
    /// The one line of the expired questions' group at this index of the page's items.
    Expired(usize),
    /// An empty line.
    Blank,
}

/// The drawn shape a page takes, picked by the width of its pane.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PageForm {
    /// Under 46 cells: words start two columns in and a fact with no room gets a row of its own.
    Small,
    /// From 46 cells: the same column, with room for a fact at the right edge.
    Middle,
    /// From 54 cells on a window of 60 columns or more: words start under the speaker.
    Wide,
}

/// The pane widths a page changes its form at.
const MIDDLE_FROM: usize = 46;
const WIDE_FROM: usize = 54;

/// The form the shown page takes. A page that fills the window keeps the form of the next smaller
/// one drawn for it, so it never moves its words under the speaker.
pub fn page_form(state: &State) -> PageForm {
    let pane = chat_width(state) + 2 * usize::from(BODY_MARGIN);
    match (state.size.cols < NARROW_BELOW, pane) {
        (false, WIDE_FROM..) => PageForm::Wide,
        (_, MIDDLE_FROM..) => PageForm::Middle,
        _ => PageForm::Small,
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. THE PANE AND ITS ROWS
// ───────────────────────────────────────────────────────────────────

/// The display lines the transcript viewer reads, the whole transcript at the body's width.
pub fn viewer_lines(state: &State) -> Vec<ChatLine> {
    lines_of(state, &page_items(state), viewer_width(state), true)
}

/// The columns the viewer's lines wrap to: the whole body less the one-column margin each side.
pub fn viewer_width(state: &State) -> usize {
    usize::from(state.size.cols).saturating_sub(2).max(1)
}

/// The rows the viewer draws lines in: the whole body, less the row its keys take where the page has
/// no footer row of its own.
pub fn viewer_rows(state: &State) -> usize {
    let keys = usize::from(state.conversation());
    state.body_rows().saturating_sub(keys).max(1)
}

/// The viewer's largest first line, the one that puts the newest line on its last row.
pub fn viewer_max(state: &State) -> usize {
    viewer_lines(state).len().saturating_sub(viewer_rows(state))
}

/// The columns the transcript and the composer draw in: the chat pane's text columns.
pub fn chat_width(state: &State) -> usize {
    // The transcript is cut to the chat pane's text columns, the ones a ruled pane keeps inside
    // its rule, which is what the open pane draws in at every width.
    crate::layout::pane::geometry(crate::layout::frame::body_rect(state), state.title_row()).width
}

/// Whether the chat composer draws its frame: on a conversation always, since the input stands
/// between two rules whatever the height, and on any other screen in a body of nine rows or more
/// with a bot chosen.
///
/// The composer draws in every state a chosen bot's read can leave the pane in, loading and failed
/// included, so a key that types always types into a row the screen shows.
pub fn chat_composer_framed(state: &State) -> bool {
    state.chat_view.bot.is_some()
        && (state.conversation() || state.body_rows() >= COMPOSER_FRAMED_ROWS)
}

/// Whether the page has a message box: with a bot chosen, while no open question holds the keys and
/// the page is no preview, since nothing can be typed there.
pub fn page_has_composer(state: &State) -> bool {
    state.chat_view.bot.is_some() && !card_holds_keys(state) && !page_previewed(state)
}

/// Whether the framed composer draws its rule above the input.
pub fn chat_composer_ruled(state: &State) -> bool {
    chat_composer_framed(state) && page_has_composer(state)
}

/// The rows the composer's rules take inside its own lines. A conversation draws the input between
/// two full-width rules, both rows of the composer's lines; any other screen draws one rule above
/// the input, on the frame's own edge.
fn chat_rule_rows(state: &State) -> usize {
    if state.conversation() && chat_composer_framed(state) {
        2
    } else if chat_composer_ruled(state) {
        COMPOSER_FRAME_ROWS
    } else {
        0
    }
}

/// The rows the page's two quiet footer lines take at the foot of the composer. They ride with the
/// composer, so they stand exactly where a composer draws and nowhere else.
pub(crate) fn chat_footer_rows(state: &State) -> usize {
    if state.conversation() && (page_has_composer(state) || question_screen_open(state)) {
        2
    } else {
        0
    }
}

/// Whether the bots panel holds the keys, so the page draws as the panel's preview of the shown
/// bot: the panel's zone holds them, no sheet, menu or prompt is open and the chat rests.
///
/// The health sheet is not counted: while it is open it covers the whole page and takes every
/// click, so the page column reads the preview whenever the panel's zone holds the keys.
pub fn panel_holds_keys(state: &State) -> bool {
    !state.too_small()
        && state.overlay.is_none()
        && state.palette.is_none()
        && state.help.is_none()
        && !state.chat_detail
        && state.chat_view.mode == ChatMode::Main
        && state.zone == Zone::Panel
}

/// Whether the page draws as the panel's preview. A list drawn alone has no page beside it, so its
/// page keeps the rows it has when it is opened.
pub fn page_previewed(state: &State) -> bool {
    panel_holds_keys(state) && !state.list_shown()
}

/// The rows the page draws above its timeline: in a preview the bot's name, then the schedule line
/// once the bot's timeline has read, the permissions that stand and the line that names a source it
/// could not read. A conversation draws none of them, so its transcript opens on the first row; the
/// bots list and the slash commands reach those views. A short body gives every row to the
/// conversation, and its preview keeps the name. A page the panel previews keeps its rows: the
/// preview is the one way a conversation still draws them.
pub fn chat_top_rows(state: &State) -> usize {
    if state.conversation() && !page_previewed(state) {
        return 0;
    }
    let named = state.chat_view.bot.is_some() && page_previewed(state);
    if !chat_composer_framed(state) {
        return usize::from(named);
    }
    usize::from(named)
        + usize::from(chat_schedule_row(state))
        + usize::from(chat_permissions(state).is_some())
        + usize::from(page_unread(state).is_some())
}

/// How many permissions of the shown bot stand, absent where the page draws no row for them.
pub fn chat_permissions(state: &State) -> Option<usize> {
    let bot = state.chat_view.bot.as_ref()?;
    let active = active_permissions(state, &bot.0);
    (active > 0 && !card_holds_keys(state)).then_some(active)
}

/// Whether the page draws its schedule line: on a window of 60 columns or more, while the bot's
/// schedule was read and no question card holds the keys, since an open question takes that row.
pub fn chat_schedule_row(state: &State) -> bool {
    state.size.cols >= NARROW_BELOW && page_schedule(state).is_some() && !card_holds_keys(state)
}

/// The row under the notice that gives a held composer's next step once the transcript holds
/// turns, where no welcome block is left to give it.
pub fn chat_held_step(state: &State) -> Option<&'static str> {
    chat_notice(state)?;
    if state.chat.rows.messages.is_empty() {
        return None;
    }
    chat_held_step_words(state)
}

/// The refused send the shown conversation keeps as a failed turn, absent when none is kept or
/// the one kept belongs to another conversation.
pub fn chat_failed_turn(state: &State) -> Option<&ChatFailed> {
    state.chat_view.failed.as_ref().filter(|failed| {
        state.chat_view.bot.as_ref() == Some(&failed.bot)
            && state.chat_view.conversation == failed.conversation
    })
}

/// The milliseconds a read message's clock may differ from the send's, so a message the CLI
/// appended just as the send started still counts as that send's own line.
const SEND_SLACK_MS: EpochMs = 2_000;

/// The send in flight whose text the page draws before the read brings it: the send out to the
/// shown bot that no read message carries yet. A read message carries the send when it is the
/// operator's, holds the same text and was appended no earlier than the send started, with the
/// slack above for the two clocks to differ. A message whose time does not parse counts as
/// carrying it: it sorts at the newest end, where the sent line would stand, so the words never
/// stand twice in one place. Once a message carries the send, its turn stands in the talk and
/// the sent text draws no more.
pub fn chat_sent_line(state: &State) -> Option<&ChatSending> {
    let sending = state.chat_view.sending_to_chosen()?;
    let carried = state.chat.rows.messages.iter().any(|message| {
        message.role == Role::Human
            && message.text == sending.text
            && parse_utc(&message.at).is_none_or(|at| at + SEND_SLACK_MS >= sending.started_at)
    });
    (!carried).then_some(sending)
}

/// Whether the notice row draws above the composer. A refusal the transcript already shows as a
/// failed turn says its reason there, so the row above the input does not say it a second time.
pub fn chat_notice_row(state: &State) -> bool {
    let Some((line, _)) = chat_notice(state) else {
        return false;
    };
    let told = chat_failed_turn(state)
        .is_some_and(|failed| line.source == Source::ChatSend && failed.reason == line.text);
    // An empty page whose read failed states the cause in its own failure block, so the row does
    // not say the same words again. A held page gives its step there instead, so the row keeps the
    // cause, and a different line, such as a refused send, still draws.
    let held_step =
        crate::state::chat_held(state).is_some() && chat_held_step_words(state).is_some();
    let told_by_page = line.source == Source::Read(Surface::Chat)
        && state.chat.rows.messages.is_empty()
        && !held_step
        && state.chat.error.as_deref().is_some_and(|error| {
            crate::state::read_failure_text(error.lines().next().unwrap_or_default()) == line.text
        });
    !told && !told_by_page
}

/// The chat failure the Chat pane draws on its notice row, directly above the composer's top rule,
/// with the key that acts on it. The status row keeps every screen-wide notice. Absent where the
/// composer draws no rules, as on a short body, where the status row carries the failure instead.
pub fn chat_notice(state: &State) -> Option<(&StatusLine, Option<NoticeKey>)> {
    if !chat_composer_framed(state) {
        return None;
    }
    let line = state.last_error.as_ref()?;
    match line.source {
        // A line that waits behind a busy bot and a removal notice report no failure, so the row
        // draws no mark and no key beside them.
        Source::ChatSend | Source::ChatWaiting if is_notice(line) => Some((line, None)),
        Source::ChatSend => Some((line, chat_resend_key(state))),
        Source::Read(Surface::Chat) => Some((line, Some(NoticeKey::Retry))),
        // A refused rename names the CLI's reason, and the key that fixes it is the rename key.
        Source::Rename => Some((line, None)),
        _ => None,
    }
}

/// The key that sends a failed chat line again, absent where no row offers it.
///
/// A focused composer with an empty draft offers none, because the key would only focus the
/// composer there. The key sends whatever the draft holds, so it draws only on the conversation the
/// line it would send again was written for.
pub fn chat_resend_key(state: &State) -> Option<NoticeKey> {
    if state.chat_view.mode == ChatMode::Typing && state.chat_view.draft.trim().is_empty() {
        return None;
    }
    let shown = state
        .chat_view
        .bot
        .clone()
        .map(|bot| (bot, state.chat_view.conversation.clone()));
    (state.chat_view.notice_target == shown).then_some(NoticeKey::Resend)
}

/// The key a failed chat send keeps where the body is too short to draw the notice row, absent
/// where that row draws the line or the line reports no failure.
///
/// The status row carries the failure there, so it names the same key the notice row would have
/// carried, and the reader keeps the step that sends the line again.
pub fn chat_status_key(state: &State) -> Option<NoticeKey> {
    if chat_composer_framed(state) {
        return None;
    }
    let line = state.last_error.as_ref()?;
    if line.source != Source::ChatSend || is_notice(line) {
        return None;
    }
    chat_resend_key(state)
}

/// The rename prompt's row at one width, its two-space indent included: `title: ` and the end of
/// what was typed with its caret, then the two keys that end it while they fit. The typed text
/// gives way from its start, so the newest characters and the caret stay in view, and the keys
/// leave before the typed text would shrink under a few cells.
pub fn rename_line(text: &str, width: usize) -> String {
    const HEAD: &str = "  title: ";
    const KEYS: &str = " \u{b7} Enter rename \u{b7} Esc cancel";
    const FLOOR: usize = 8;
    let typed = crate::text::printable(text);
    let fixed = HEAD.len() + 1;
    let keys_width = UnicodeWidthStr::width(KEYS);
    let (room, keys) = match width.checked_sub(fixed + keys_width) {
        Some(room) if room >= FLOOR => (room, KEYS),
        _ => (width.saturating_sub(fixed), ""),
    };
    let tail = crate::text::tail_within(&typed, room);
    format!("{HEAD}{tail}_{keys}")
}

/// Whether the row above the composer holds a rename or search prompt. This reads only whether a
/// prompt is open, never the prompt's words: counting rows must not lay out the transcript to find
/// search matches.
pub fn chat_search_open(state: &State) -> bool {
    state.rename.is_some() || state.transcript_search.is_some() || state.history_search.is_some()
}

/// The search line drawn above the composer while a search is open: the transcript search's text,
/// its place among the matches and its keys, or the history search's text and keys. Call this where
/// the row is drawn, not where its presence is counted.
pub fn chat_search_line(state: &State) -> Option<String> {
    // The rename prompt stands where a search line would, so it takes the row here. The pane draws that row through `rename_line` at its own width, and this unclipped
    // form only counts the row.
    if let Some(prompt) = &state.rename {
        return Some(rename_line(&prompt.text, usize::MAX));
    }
    if let Some(search) = &state.transcript_search {
        let found = transcript_match_count(state);
        let query = crate::text::printable(&search.query);
        let place = match (search.query.is_empty(), found) {
            (true, _) => String::new(),
            (false, 0) => " (no match)".to_string(),
            (false, n) if search.typing => {
                format!(" · {}", crate::text::count(n, "match", "matches"))
            }
            // The place is counted from the newest match, the one the search starts on.
            (false, n) => format!(" · {} of {n}", n.saturating_sub(search.at)),
        };
        let keys = if search.typing {
            "Enter jump · Esc close"
        } else {
            "n N match · Esc end search"
        };
        return Some(format!("search: {query}{place} · {keys}"));
    }
    let search = state.history_search.as_ref()?;
    let found = if search.query.is_empty() || !history_matches(state).is_empty() {
        ""
    } else {
        " (no match)"
    };
    Some(format!(
        "history: {}{found} · Ctrl+R older · Enter use · Esc cancel",
        crate::text::printable(&search.query)
    ))
}

/// The rows above the transcript's window: the rows of the lines that dock above the composer.
/// The tab strip stands on the pane's first row and takes none.
pub(crate) fn chat_head_rows(state: &State) -> usize {
    chat_top_rows(state)
        + usize::from(chat_notice_row(state))
        + usize::from(chat_held_step(state).is_some())
        + usize::from(chat_search_open(state))
        + chat_queued_rows(state)
        + chat_file_list_rows(state)
        + usize::from(folded_question_stands(state))
        + working_line_rows(state)
        + input_air_rows(state)
}

/// The rows the queued block takes above the working line: the held line and what becomes of it.
pub fn chat_queued_rows(state: &State) -> usize {
    match chat_queued_line(state) {
        Some(_) => 2,
        None => 0,
    }
}

/// The most file rows the open file list draws: five on a body of 14 rows or more, two below.
pub fn file_list_window(state: &State) -> usize {
    if state.body_rows() >= 14 {
        5
    } else {
        2
    }
}

/// The rows the open file list takes above the composer: its file rows, or the one row that says
/// it is listing or found no file, and its key row. None while it is closed or off the page.
pub fn chat_file_list_rows(state: &State) -> usize {
    if state.file_list.is_none() {
        return 0;
    }
    let files = file_list_matches(state).len().min(file_list_window(state));
    files.max(1) + 1
}

/// The rows the framed composer takes beside its draft rows: its one rule above them, since the
/// screen's rule under the page closes it.
pub const COMPOSER_FRAME_ROWS: usize = 1;

/// The rows the composer takes with a one-row draft: its frame and the line inside it, the page's
/// footer where one rides with it, or its one bare row under the height the frame needs.
pub(super) fn chat_composer_rows(state: &State) -> usize {
    if chat_composer_framed(state) {
        1 + chat_rule_rows(state) + chat_footer_rows(state)
    } else {
        1 + chat_footer_rows(state)
    }
}

/// The rows the layout counts for the composer at the foot of the page: none where the page draws
/// none, the drawn draft rows between the rules with the footer rows that ride with them where it
/// draws a framed one, the one bare row otherwise, and the menu's list where it rides in the
/// block, so the transcript window gives up the list's rows and the whole block shifts up.
fn chat_composer_counted_rows(state: &State) -> usize {
    // A question screen stands in the place of the input: its own rows and the footer rows under
    // them, so the transcript above gives exactly the rows the draw lays.
    if question_screen_open(state) {
        return question_screen_rows(state)
            + chat_footer_rows(state)
            + crate::layout::slash_list::list_rows(state);
    }
    let rows = if state.chat_view.bot.is_some() && !page_has_composer(state) {
        0
    } else if chat_composer_framed(state) {
        chat_draft_drawn_rows(state) + chat_rule_rows(state) + chat_footer_rows(state)
    } else {
        1 + chat_footer_rows(state)
    };
    rows + crate::layout::slash_list::list_rows(state)
}

/// The rows the composer takes at the foot of a window `height` rows tall, as the layout counts
/// them, never more than the window holds. Read where no look is at hand to build the composer
/// itself, so the rows the page's body lines keep are measured the same way the draw measures them.
pub(crate) fn chat_composer_taken(state: &State, height: usize) -> usize {
    chat_composer_counted_rows(state).min(height)
}

/// The rows the transcript draws in: the body less the caption, the composer as it draws and the
/// folded ask.
pub fn chat_transcript_rows(state: &State) -> usize {
    state
        .body_rows()
        .saturating_sub(chat_head_rows(state) + chat_composer_counted_rows(state))
}

/// The composer rule already separates the input from the last visible turn.
pub fn chat_window_rows(state: &State) -> usize {
    chat_transcript_rows(state).max(1)
}

/// Measure the draft's available room before it grows beyond a single row.
pub(super) fn chat_window_rows_one_row(state: &State) -> usize {
    state
        .body_rows()
        .saturating_sub(chat_head_rows(state) + chat_composer_rows(state))
        .max(1)
}

/// The columns the framed input's sides and their padding take from a row: a side and a blank at
/// each end.
pub const COMPOSER_FRAME_COLUMNS: usize = 4;

/// Whether the open card of the shown bot holds the keys, so the page draws no composer.
pub fn card_holds_keys(state: &State) -> bool {
    let Some(overlay) = state.overlay.as_ref() else {
        return false;
    };
    let Some(bot) = state.chat_view.bot.as_ref() else {
        return false;
    };
    state.overlay_view.on_card && overlay.item.bot_id == bot.0
}

/// The transcript rows that stay above a question screen whatever the screen needs.
const TRANSCRIPT_ROWS_KEPT: usize = 3;

/// Whether the open card is a question or a permission on a conversation page, where it stands in
/// the place of the input rather than as a box in the talk or over the whole window. Every other
/// sort of card, and every page that is no conversation, keeps the card's own drawing. A question
/// the screen cannot hold what an answer needs stands nowhere: the card takes the window instead.
pub fn question_screen_open(state: &State) -> bool {
    if !(state.conversation() && !state.too_small() && card_holds_keys(state)) {
        return false;
    }
    let Some(card) = state.card.as_ref() else {
        return false;
    };
    if !matches!(&card.facts().sort, Sort::Ask(_)) {
        return false;
    }
    let Some(content) = card_content(state) else {
        return false;
    };
    // The room the screen would take. The page's two footer rows ride with it, so they are
    // counted here as they stand while it is open: reading them through chat_footer_rows would
    // ask this very function.
    let room = ScreenRoom {
        cols: chat_width(state),
        rows: state
            .body_rows()
            .saturating_sub(chat_head_rows(state))
            .saturating_sub(2)
            .saturating_sub(TRANSCRIPT_ROWS_KEPT),
        buttons: state.mouse,
    };
    let clock = Clock {
        now: state.now,
        offset: state.local_offset,
    };
    question_screen_fits(card, &content, room, clock)
}

/// The room the question screen takes at the foot of a conversation page: the full width, the rows
/// the page leaves it once the transcript rows that always stay are kept, and the mouse.
pub fn question_screen_room(state: &State) -> ScreenRoom {
    ScreenRoom {
        cols: chat_width(state),
        rows: state
            .body_rows()
            .saturating_sub(chat_head_rows(state))
            .saturating_sub(chat_footer_rows(state))
            .saturating_sub(TRANSCRIPT_ROWS_KEPT),
        buttons: state.mouse,
    }
}

/// The rows the question screen draws at the foot of a conversation page: exactly the rows its draw
/// lays, read from the one view the draw renders, so the layout and the draw never disagree.
pub fn question_screen_rows(state: &State) -> usize {
    if !question_screen_open(state) {
        return 0;
    }
    card_view(state).map_or(0, |open| {
        // The air row a tall screen keeps stands only where the screen's own last row is not
        // already blank, so one blank row parts the keys row from the footer at every height.
        let ends_blank = open
            .lines
            .last()
            .is_some_and(|line| line.text().trim().is_empty());
        open.lines.len() + usize::from(state.size.rows >= PANEL_AIR_FROM_ROWS && !ends_blank)
    })
}

/// Whether a list stands in the place of the input, where the list itself names what waits: the
/// bots list, or the health list proper rather than the settings or one run's sheet.
pub(crate) fn list_stands(state: &State) -> bool {
    state.list_open || state.health_list_stands()
}

/// The folded question of the shown bot that still waits, absent while none does. This finds the
/// item only; it does not lay out the transcript or build the hint's words.
fn folded_question_item(state: &State) -> Option<&crate::model::InboxItem> {
    if !state.conversation() || state.overlay.is_some() || list_stands(state) {
        return None;
    }
    let bot = state.chat_view.bot.as_ref()?;
    let waiting: Vec<_> = waiting_items(state)
        .into_iter()
        .filter(|item| item.bot_id == bot.0)
        .map(|item| item.id.clone())
        .collect();
    let id = state
        .closed_questions
        .iter()
        .rev()
        .find(|id| waiting.iter().any(|waiting| waiting == *id))?;
    state.inbox.rows.iter().find(|item| &item.id == id)
}

/// Whether the fixed block draws the folded question's row. The presence check is separate from
/// the words so a row counter never needs to lay out the page.
pub fn folded_question_stands(state: &State) -> bool {
    folded_question_item(state).is_some()
}

/// The words of the row above the composer while the shown bot's newest question was folded away
/// and still waits: typing does not answer it, and the fold key brings it back.
pub fn folded_question_hint(state: &State) -> Option<&'static str> {
    let item = folded_question_item(state)?;
    match item.facts.asks.as_deref() {
        Some("approval") => Some("Ctrl+] brings it back · typing does not answer the permission"),
        _ => Some("Ctrl+] brings it back · typing does not answer the question"),
    }
}

/// The columns one draft row holds: the composer width less the lead its rows open on. A
/// conversation's input opens on three cells — a blank, the prompt and a blank — so its rows wrap
/// three columns before the edge; any other screen's input opens on the prompt and its space, less
/// the blank and side after the row where the input draws its frame.
pub fn chat_draft_width(state: &State) -> usize {
    if state.conversation() {
        return chat_width(state).saturating_sub(3).max(1);
    }
    let frame = if chat_composer_framed(state) {
        COMPOSER_FRAME_COLUMNS / 2
    } else {
        0
    };
    chat_width(state).saturating_sub(2 + frame).max(1)
}

/// The draft's rows at the composer width, top first.
pub fn chat_draft_rows(state: &State) -> Vec<String> {
    wrap_draft(&state.chat_view.draft, chat_draft_width(state))
}

/// The draft rows the composer draws. An unframed composer draws one. A framed one always draws its
/// first row, however short the body, and one more for each further draft row while the transcript
/// window keeps three rows, up to `composer_max_rows`, 30 percent of the terminal rows and at
/// least five, so a long draft never pushes the conversation off the page.
pub fn chat_draft_drawn_rows(state: &State) -> usize {
    if !chat_composer_framed(state) {
        return 1;
    }
    // The open command list types into one row in place of the draft.
    if crate::layout::slash_list::rides_under_input(state) {
        return 1;
    }
    let room = 1 + chat_window_rows_one_row(state).saturating_sub(3);
    chat_draft_rows(state)
        .len()
        .min(composer_max_rows(state.size.rows))
        .min(room)
        .max(1)
}

// ───────────────────────────────────────────────────────────────────
// 4. THE TEXT COLUMN
// ───────────────────────────────────────────────────────────────────

/// The widest the transcript's text column grows, so a line stays readable on a wide terminal.
pub(super) const CHAT_TEXT_MAX: usize = 100;

/// The column a message's words start on: a blank, the turn's mark and a blank. The mark hangs in
/// the gap before the words, and every wrapped row of the message keeps the same column.
pub const MESSAGE_TEXT_COLUMN: usize = 3;

/// The most cells the quiet mark that a send is still out takes: `sending` and the widest
/// stand-in of the ellipsis, three dots, so the layout leaves room for it in every glyph style.
pub const SENDING_MARK_CELLS: usize = 10;

/// The column a turn's speaker and body text start on: the five cells of the head's time and the
/// two spaces after it.
const SPEAKER_COLUMN: usize = 7;

/// The column that text starts on in a narrow pane: the mark and a space, so a narrow line spends
/// its cells on words.
const NARROW_TEXT_COLUMN: usize = 2;

/// The column a turn's words start on at the state's width. The wrap, the draw and the copy all
/// read it here, so a copy never cuts words the draw put further left.
pub fn text_column(state: &State) -> usize {
    match page_form(state) {
        PageForm::Wide => SPEAKER_COLUMN,
        PageForm::Small | PageForm::Middle => NARROW_TEXT_COLUMN,
    }
}

/// The column a step's mark stands on in the talk: the message's text column less the cells the
/// mark and the blank after it take. A step stands in the same column as the messages at every
/// width, its mark where a turn's mark stands and its words where a turn's words start.
pub fn step_column() -> usize {
    MESSAGE_TEXT_COLUMN - block::MARK_CELLS
}

/// Whether the conversation holds a speaker beside the operator and the shown bot, so each message
/// names its speaker on a quiet row of its own. Two bots in one conversation, or a source this
/// build does not know, would otherwise pass for another's words: the band names the operator and
/// the round mark names the shown bot, and no mark tells two other speakers apart.
pub fn names_stand(state: &State) -> bool {
    let shown = state.chat_view.bot.as_ref().map(|bot| bot.0.as_str());
    state
        .chat
        .rows
        .messages
        .iter()
        .any(|message| match &message.role {
            Role::Human => false,
            Role::Bot => Some(message.bot_id.as_str()) != shown,
            Role::Unknown(_) => true,
        })
}

/// A message's text as the lines its turn draws: split on each line feed, made printable and
/// wrapped to the message's text column, with the indent each line came with kept inside that
/// column.
///
/// The column leaves the cells before it for the turn's mark, and never grows past its own widest
/// measure, so a reply reads as one column on a terminal of any width.
pub fn chat_text_lines(state: &State, text: &str, width: usize) -> Vec<String> {
    chat_text_rows(state, text, width)
        .into_iter()
        .map(|(line, _)| line)
        .collect()
}

/// The lines `chat_text_lines` gives, each with how it joins the line above it.
pub(super) fn chat_text_rows(
    state: &State,
    text: &str,
    width: usize,
) -> Vec<(String, crate::text::markdown::Join)> {
    let budget = chat_text_budget(state, width);
    let mut lines = Vec::new();
    for piece in text.split('\n') {
        let piece = piece.strip_suffix('\r').unwrap_or(piece);
        lines.extend(wrap_joined(&crate::text::printable(piece), budget));
    }
    lines
}

/// The cells a message's text takes at a pane width: the pane less the mark's column, never past
/// the column's widest measure. The head row carries no clock and no name any more, so the words
/// start right after the mark whatever the page's form.
pub(super) fn chat_text_budget(_state: &State, width: usize) -> usize {
    width
        .saturating_sub(MESSAGE_TEXT_COLUMN)
        .clamp(1, CHAT_TEXT_MAX)
}

/// The text lines one turn draws at a pane width.
///
/// A reply's markdown renders as structure, so its markers take no cell and its wrap counts only
/// what draws. The operator's own turn keeps its text as typed.
pub fn chat_turn_lines(state: &State, index: usize, width: usize) -> Vec<TextLine> {
    let Some(message) = state.chat.rows.messages.get(index) else {
        return Vec::new();
    };
    if matches!(message.role, Role::Human) {
        return chat_text_rows(state, &message.text, width)
            .into_iter()
            .enumerate()
            .map(|(at, (line, join))| TextLine {
                index,
                line,
                first: at == 0,
                md: None,
                join,
            })
            .collect();
    }
    crate::text::markdown::render(
        crate::state::turn_words(message),
        chat_text_budget(state, width),
    )
    .into_iter()
    .enumerate()
    .map(|(at, md)| TextLine {
        index,
        line: md.text(),
        first: at == 0,
        join: md.join,
        md: Some(md),
    })
    .collect()
}

// ───────────────────────────────────────────────────────────────────
// 5. THE STEPS OF THE HELD RUN
// ───────────────────────────────────────────────────────────────────

/// Whether the run at work began after the send that is out. The page can still name the run before
/// that send as working, and a busy bot works on a run of somebody else.
pub fn sent_run_works(state: &State) -> bool {
    let began = working_run(state).and_then(|run| parse_utc(&run.at));
    let sent = state.chat_view.sending_to_chosen();
    began
        .zip(sent)
        .is_some_and(|(began, sent)| began >= sent.started_at)
}

/// Whether the fixed block draws the row of the run at work: the send in flight, or the shown
/// bot's working run on a conversation page, so a run this app did not send gets the row too.
/// This reads only the state's own reads, never the rows of the transcript, so counting the row
/// cannot lay out the page.
pub fn working_line_stands(state: &State) -> bool {
    if state.chat_view.bot.is_none() {
        return false;
    }
    // While the shown bot's open question holds the keys, the question stands in place of the
    // input and the run waits for its answer, so nothing works. This reads the open card only,
    // never the rows the screen fits, so a row counter can call it without recursing.
    if state.conversation()
        && !state.too_small()
        && card_holds_keys(state)
        && state
            .card
            .as_ref()
            .is_some_and(|card| matches!(&card.facts().sort, Sort::Ask(_)))
    {
        return false;
    }
    state.chat_view.sending_to_chosen().is_some()
        || (state.conversation() && working_run(state).is_some())
}

/// The instant the row of the run at work counts its time from: the working run's own start, so a
/// run this app did not send counts from there. A send that is out counts from its own start until
/// the page names the run it began, because the page can still name the run before it. The row's draw and its stop question's measure both read it, so the clock they lead
/// with never disagrees.
pub(crate) fn working_began(state: &State) -> EpochMs {
    let sent = state.chat_view.sending_to_chosen();
    working_run(state)
        .filter(|_| sent.is_none() || sent_run_works(state))
        .and_then(|run| parse_utc(&run.at))
        .or_else(|| sent.map(|sent| sent.started_at))
        .unwrap_or(state.now)
}

/// The terminal rows from which a conversation page draws its two blank rows of air: one above
/// the working line and one above the input's upper rule. The talk scrolls by them.
const TALK_AIR_FROM_ROWS: u16 = 24;

/// The terminal rows from which a screen that is not a conversation keeps one blank row under its
/// working line, and a question one between its row of keys and the footer.
const PANEL_AIR_FROM_ROWS: u16 = 36;

/// Whether a blank row stands above the working line, parting it from the talk.
pub(crate) fn working_blank_above(state: &State) -> bool {
    state.conversation() && state.size.rows >= TALK_AIR_FROM_ROWS && working_line_stands(state)
}

/// The rows of the blank directly above the composer's upper rule: one on a conversation page
/// that draws a framed composer and is tall enough, none anywhere else. The marker that counts the
/// lines under a scrolled window stands on the rule itself, so no blank parts them.
pub(crate) fn input_air_rows(state: &State) -> usize {
    let dropped = state.chat_view.scroll_from_bottom > 0
        && !working_line_stands(state)
        && air_goes_to_a_scrolled_window(state);
    usize::from(input_takes_air(state) && !dropped)
}

/// Whether the page is one that keeps a blank above the composer's upper rule at rest.
fn input_takes_air(state: &State) -> bool {
    state.conversation()
        && state.size.rows >= TALK_AIR_FROM_ROWS
        && page_has_composer(state)
        && chat_composer_framed(state)
}

/// Whether a scrolled window takes the blank above the rule for itself, which it does while no
/// fixed row but the working line docks between the two.
fn air_goes_to_a_scrolled_window(state: &State) -> bool {
    input_takes_air(state)
        && chat_held_step(state).is_none()
        && !chat_search_open(state)
        && chat_queued_rows(state) == 0
        && chat_file_list_rows(state) == 0
        && !folded_question_stands(state)
}

/// The rows of a window at rest and of a scrolled one, read from the rows of the window drawn now.
fn rest_and_scrolled_rows(state: &State, rows: usize) -> (usize, usize) {
    let gives = air_goes_to_a_scrolled_window(state) && !working_line_stands(state);
    let rest = rows.saturating_sub(usize::from(gives && state.chat_view.scroll_from_bottom > 0));
    (rest, rest + usize::from(gives))
}

/// The rows the working line takes above the input: none while it stands nowhere, its own row on
/// a short terminal, and from `TALK_AIR_FROM_ROWS` rows on its own
/// row and the blank row above it where the page keeps that blank. The blank below it, between
/// it and the input's upper rule, is counted by `input_air_rows`. Every place that counts the
/// line or clicks it reads these helpers, so the row counters and the click tests never disagree
/// about the rows it takes.
pub fn working_line_rows(state: &State) -> usize {
    if !working_line_stands(state) {
        return 0;
    }
    if !state.conversation() {
        return 1 + usize::from(state.size.rows >= PANEL_AIR_FROM_ROWS);
    }
    1 + usize::from(working_blank_above(state))
}

/// Whether the fixed working row draws its stop question whole. The row counters deliberately do
/// not call this: it reads the rows back to decide whether a key may answer what the eye can see.
fn stop_question_drawn(state: &State) -> bool {
    // Other screens own their stop question and their own visibility rules.
    if !state.conversation() {
        return true;
    }
    let Some(bot) = state.chat_view.bot.as_ref() else {
        return true;
    };
    if state.timelines.stop_asks.as_deref() != Some(bot.0.as_str()) {
        return true;
    }
    if state.too_small() {
        return false;
    }
    let height = usize::from(crate::layout::frame::body_rect(state).height);
    let under = chat_composer_taken(state, height);
    // The working line stands directly above the blank row before the composer's upper rule;
    // the rows before it are the fixed block's, so its last possible row is the body less its
    // composer and that one blank.
    let row = chat_head_rows(state).saturating_sub(1 + input_air_rows(state));
    if row >= height.saturating_sub(under) {
        return false;
    }
    // `working_line::line` gives the stop question the same clock and lead as this check. The
    // question stays whole before the key hints do, so only its own cells decide whether Enter is
    // armed.
    let began = working_began(state);
    let clock = crate::text::age::short_date(began, began, state.local_offset);
    let question = format!(
        "Stop {}?",
        crate::text::printable(&crate::state::bot_name(state, &bot.0))
    );
    clock.len() + 2 + UnicodeWidthStr::width(question.as_str()) <= chat_width(state)
}

// ───────────────────────────────────────────────────────────────────
// 6. THE TRANSCRIPT WINDOW
// ───────────────────────────────────────────────────────────────────

/// Every display line of the page in time order, with the stale note after it. The working row is
/// part of the fixed block above the input, not of these lines.
///
/// A turn is its head row and its text lines. The head draws empty while the band and the mark
/// name the speaker already, and stands where a blank separated the turns before, so a reply never
/// sits against the message above it; where more than one speaker talks, a blank sets the head's
/// quiet name row off from the words above it. A run is its steps or the detail its read carries,
/// and one closing line stands under the last entry of each finished run; a question and an
/// answer each stand under a blank of their own. A day line opens every day the page draws, the
/// first one included, under a blank that sets it off from the page's top line, so the page always
/// says which day its turns belong to.
pub fn chat_lines(state: &State, width: usize) -> Vec<ChatLine> {
    page_lines(state, &page_items(state), width)
}

/// The display lines of the page's items, the items as `page_items` gives them.
pub fn page_lines(state: &State, items: &[PageItem], width: usize) -> Vec<ChatLine> {
    lines_of(state, items, width, false)
}

/// The rows an ask, an answered question or a take back takes on the page, none for any other
/// entry. `whole` leaves nothing of what was shown folded.
pub fn talk_rows(state: &State, item: &PageItem, width: usize, whole: bool) -> Vec<TalkRow> {
    match item {
        PageItem::Answer(item, at) => {
            answer_rows(state, &page_answer(state, item, *at), width, whole)
        }
        PageItem::TakenBack(fate, at) => taken_back_rows(state, *fate, *at, width),
        PageItem::Card(card) => resting_rows(state, card, width),
        PageItem::Ask { item, waits, .. } => ask_rows(state, item, *waits, width),
        _ => Vec::new(),
    }
}

/// Whether the talk holds what this run answered, which says more than the line its log gave.
fn replied(state: &State, run: &RunEntry) -> bool {
    let mut messages = state.chat.rows.messages.iter();
    run.run_id.is_some()
        && messages.any(|message| message.role == Role::Bot && message.run_id == run.run_id)
}

/// The run an entry of the page belongs to: its own for a run, and the run that wrote it for a
/// reply. Absent for every other entry, and for a reply of a run the page's read does not list.
pub fn entry_run<'a>(state: &'a State, item: &'a PageItem) -> Option<&'a RunEntry> {
    match item {
        PageItem::Run(run) | PageItem::KeptSteps(run) => Some(run),
        PageItem::Message(index) => {
            let message = state.chat.rows.messages.get(*index)?;
            let id = message.run_id.as_deref()?;
            if message.role != Role::Bot {
                return None;
            }
            let entries = &shown_timeline(state)?.payload.as_ref()?.entries;
            entries.iter().find_map(|entry| match entry {
                TimelineEntry::Run(run) if run.run_id.as_deref() == Some(id) => Some(run),
                _ => None,
            })
        }
        _ => None,
    }
}

/// The entries a closing line stands under, by their index: the last entry of each run that has
/// ended. A run the working line still stands for has not ended for the page. A run whose ask has
/// its rows on the page ends on those, so it gets no line of its own.
fn turn_ends(state: &State, items: &[PageItem]) -> BTreeSet<usize> {
    let working = working_run(state).filter(|_| working_line_stands(state));
    let asked: BTreeSet<&str> = items
        .iter()
        .filter_map(|item| match item {
            PageItem::Ask { run_at, .. } => run_at.as_deref(),
            _ => None,
        })
        .collect();
    let mut by_run: BTreeMap<&str, usize> = BTreeMap::new();
    let mut ends = BTreeSet::new();
    for (at, item) in items.iter().enumerate() {
        let Some(run) = entry_run(state, item) else {
            continue;
        };
        if working.is_some_and(|working| working.run_id == run.run_id)
            || closing_line(state, run).is_none()
            || (asked.contains(run.at.as_str())
                && run_standing(state, run).state == RunState::NeedsYou)
        {
            continue;
        }
        match run.run_id.as_deref() {
            Some(id) => {
                by_run.insert(id, at);
            }
            // A run without an id has one entry, so that one is its last.
            None => {
                ends.insert(at);
            }
        }
    }
    ends.extend(by_run.into_values());
    ends
}

/// Whether a question takes no answer any more, by its state or by the clock.
pub(super) fn expired(state: &State, item: &ItemEntry) -> bool {
    parse_utc(&item.expires_at).is_some_and(|until| until <= state.now)
}

fn lines_of(state: &State, items: &[PageItem], width: usize, whole: bool) -> Vec<ChatLine> {
    let mut lines = Vec::new();
    let mut day: Option<i64> = None;
    let mut last_was_run = false;
    // An open group's cards stand under its line in the order they were asked, so their own days
    // draw no day line between them and the group.
    let mut grouped: Vec<&str> = Vec::new();
    let block = block_rows(state, width).len();
    let ends = turn_ends(state, items);
    // One reading for the whole page: either every message names its speaker or none does.
    let named = names_stand(state);
    // A day line over a page that holds only today says nothing the reader does not know.
    let today = local_day(state, state.now);
    let days_told = items
        .iter()
        .filter_map(|item| page_item_at(state, item))
        .any(|at| local_day(state, at) != today);
    for (at, item) in items.iter().enumerate() {
        // The open question stands in the screen at the foot of the page, not in the talk above it.
        if question_screen_open(state)
            && matches!(item, PageItem::Card(card) if card_overlay(state, card).is_some())
        {
            continue;
        }
        // While a list stands in the place of the input, the page above it draws no question
        // card: the list itself names the question. The card the cursor holds stays.
        if list_stands(state)
            && matches!(item, PageItem::Card(card) if card_overlay(state, card).is_none())
        {
            continue;
        }
        let in_group =
            matches!(item, PageItem::Card(card) if grouped.contains(&card.id.0.as_str()));
        let item_day = match in_group {
            true => day,
            false => page_item_at(state, item).map(|at| local_day(state, at)),
        };
        if let Some(now) = item_day {
            if day != Some(now) {
                if days_told {
                    lines.push(ChatLine::Blank);
                    lines.push(ChatLine::Day(now));
                }
                last_was_run = false;
            }
        }
        day = item_day.or(day);
        match item {
            PageItem::Message(index) => {
                // The head row stands where a blank separated the turns before. While the band
                // and the mark name the speaker already it draws empty and no blank stands
                // beside it; where more than one speaker talks, a blank sets the quiet name row
                // off from the words above it.
                if named && !lines.is_empty() {
                    lines.push(ChatLine::Blank);
                }
                lines.push(ChatLine::Head(*index));
                lines.extend(
                    chat_turn_lines(state, *index, width)
                        .into_iter()
                        .map(ChatLine::Text),
                );
                last_was_run = false;
            }
            PageItem::Run(run) => {
                // The steps of the run at work, or the detail of a run the talk holds no reply
                // of. The working line above the input and the closing line say how it stands.
                let rows = if block > 0 && run.run_id == state.steps.run_id {
                    1..block + 1
                } else if run.detail.is_some() && !replied(state, run) {
                    1..2
                } else {
                    1..1
                };
                if !rows.is_empty() {
                    if !lines.is_empty() && !last_was_run {
                        lines.push(ChatLine::Blank);
                    }
                    lines.extend(rows.map(|row| ChatLine::Event(at, row)));
                    last_was_run = true;
                }
            }
            PageItem::KeptSteps(run) => {
                let run_id = run.run_id.as_deref().unwrap_or_default();
                let rows = kept::kept_rows(state, run_id, width);
                if !rows.is_empty() {
                    if !lines.is_empty() && !last_was_run {
                        lines.push(ChatLine::Blank);
                    }
                    lines.extend(rows.into_iter().map(|row| {
                        ChatLine::Kept(
                            run_id.to_string(),
                            row.step.unwrap_or(kept::NO_STEP),
                            row.row,
                        )
                    }));
                    last_was_run = true;
                }
            }
            PageItem::Card(card) => {
                if !lines.is_empty() {
                    lines.push(ChatLine::Blank);
                }
                let rows = match card_box(state, card) {
                    Some(open) => open.lines.len(),
                    None => resting_rows(state, card, width).len(),
                };
                lines.extend((0..rows).map(|row| ChatLine::Card(at, row)));
                last_was_run = false;
            }
            PageItem::Ask { item: asked, .. } => {
                // The run that asked is parked, so the page lists no row for it: its held steps
                // draw here above the ask row, and once a read lists the run again its own row
                // draws them and these stop.
                if let Some(run_id) = ask_steps_held(state, asked) {
                    let rows = kept::kept_rows(state, &run_id, width);
                    if !rows.is_empty() {
                        if !lines.is_empty() && !last_was_run {
                            lines.push(ChatLine::Blank);
                        }
                        lines.extend(rows.into_iter().map(|row| {
                            ChatLine::Kept(
                                run_id.clone(),
                                row.step.unwrap_or(kept::NO_STEP),
                                row.row,
                            )
                        }));
                    }
                }
                // The tool row and the waiting line are two blocks, a blank row apart.
                for row in 0..talk_rows(state, item, width, whole).len() {
                    if !lines.is_empty() {
                        lines.push(ChatLine::Blank);
                    }
                    lines.push(ChatLine::Answer(at, row));
                }
                last_was_run = false;
            }
            PageItem::Answer(..) | PageItem::TakenBack(..) => {
                if !lines.is_empty() {
                    lines.push(ChatLine::Blank);
                }
                let rows = talk_rows(state, item, width, whole).len();
                lines.extend((0..rows).map(|row| ChatLine::Answer(at, row)));
                last_was_run = false;
            }
            PageItem::Expired(group) => {
                if !lines.is_empty() {
                    lines.push(ChatLine::Blank);
                }
                lines.push(ChatLine::Expired(at));
                grouped = group.iter().map(|item| item.id.0.as_str()).collect();
                last_was_run = false;
            }
        }
        if ends.contains(&at) {
            if !lines.is_empty() {
                lines.push(ChatLine::Blank);
            }
            lines.push(ChatLine::Closing(at));
            last_was_run = false;
        }
    }
    let carded = items.iter().any(|item| matches!(item, PageItem::Card(_)));
    // The same line sent again stands once, as the line on its way: its refused turn comes back
    // only when that send is refused too.
    let not_sent_again = |failed: &&ChatFailed| {
        state
            .chat_view
            .sending_to_chosen()
            .is_none_or(|sending| sending.text != failed.text)
    };
    if let Some(failed) = chat_failed_turn(state).filter(not_sent_again) {
        if !lines.is_empty() {
            lines.push(ChatLine::Blank);
        }
        lines.extend(
            chat_text_rows(state, &failed.text, width)
                .into_iter()
                .enumerate()
                .map(|(at, (line, _))| ChatLine::FailedText(line, at == 0)),
        );
        lines.push(ChatLine::FailedNote);
    }
    // The line a send carries stands at the foot under a blank row while the send is out and no
    // read message carries it yet, so the words the operator sent stand where their turn will
    // stand, above the steps of the run the send started. Its last row carries the quiet mark
    // that the send is still out, at the right end where the text leaves room for it and on a row
    // of its own where it does not.
    if let Some(sent) = chat_sent_line(state) {
        if !lines.is_empty() {
            lines.push(ChatLine::Blank);
        }
        let rows: Vec<String> = chat_text_rows(state, &sent.text, width)
            .into_iter()
            .map(|(line, _)| line)
            .collect();
        let last_at = rows.len().saturating_sub(1);
        let any = !rows.is_empty();
        // The mark fits at the right end of the last row when the text leaves room for a blank
        // and the mark's cells inside the pane's width.
        let mark_fits = rows.last().is_some_and(|line| {
            MESSAGE_TEXT_COLUMN + UnicodeWidthStr::width(line.as_str()) + 1 + SENDING_MARK_CELLS
                <= width
        });
        for (at, line) in rows.into_iter().enumerate() {
            lines.push(ChatLine::SentText(
                line,
                at == 0,
                at == last_at && mark_fits,
            ));
        }
        if any && !mark_fits {
            lines.push(ChatLine::SendingMark);
        }
    }
    // A question on the page goes first, so the steps leave it their rows. The working row itself
    // stands in the fixed block above the input, not in these transcript lines.
    if state.chat_view.sending_to_chosen().is_some()
        && !carded
        && sent_run_works(state)
        && block > 0
    {
        if !lines.is_empty() {
            lines.push(ChatLine::Blank);
        }
        lines.extend((0..block).map(ChatLine::Step));
    }
    if state.chat.pane_state() == PaneState::Stale {
        if !lines.is_empty() {
            lines.push(ChatLine::Blank);
        }
        lines.push(ChatLine::StaleNote);
    }
    // The composer's blank goes with the composer, so the screen that stands in its place keeps
    // the talk a blank row off its rule.
    if !lines.is_empty() && state.size.rows >= TALK_AIR_FROM_ROWS && question_screen_open(state) {
        lines.push(ChatLine::Blank);
    }
    lines
}

/// The open prompt, while it answers on this card.
pub fn card_overlay<'a>(state: &'a State, card: &ItemEntry) -> Option<&'a Overlay> {
    let overlay = state.overlay.as_ref()?;
    (state.overlay_view.on_card && overlay.item_id == card.id).then_some(overlay)
}

/// The open card as a box on the page, while this question is the open one. Absent while the card
/// takes the window.
pub fn card_box(state: &State, card: &ItemEntry) -> Option<CardView> {
    card_overlay(state, card)?;
    card_view(state).filter(|open| open.boxed)
}

/// Whether the open question takes the whole window, as it does on a terminal too narrow or too
/// short for its box and while its evidence is open. A question screen on a conversation page
/// stands at the foot instead, so it never takes the window there.
pub fn question_page(state: &State) -> bool {
    let Some(card) = state.card.as_ref().filter(|_| !state.too_small()) else {
        return false;
    };
    if question_screen_open(state) {
        return false;
    }
    card.is_opened() || card_view(state).is_some_and(|open| !open.boxed)
}

/// The rows an open question draws in: a question screen stands where the input stood, its rows at
/// the foot with the page's footer rows under them; a question that takes the window draws all of
/// them but the footer, and the header where the card leaves it one.
pub fn question_rect(state: &State) -> Rect {
    if question_screen_open(state) {
        let footer = u16::try_from(chat_footer_rows(state)).unwrap_or(u16::MAX);
        let rows = u16::try_from(question_screen_rows(state)).unwrap_or(u16::MAX);
        let height = rows.min(state.size.rows.saturating_sub(footer));
        let y = state
            .size
            .rows
            .saturating_sub(footer)
            .saturating_sub(height);
        return Rect::new(0, y, state.size.cols, height);
    }
    let header = card_view(state).is_none_or(|open| open.header);
    let top = u16::from(header);
    Rect::new(
        0,
        top,
        state.size.cols,
        state.size.rows.saturating_sub(top + 1),
    )
}

/// Whether a sheet, the menu or the viewer draws over the rows the open question stands in. A
/// question that takes the window draws last, so only the run sheet and the steps replace it.
fn question_covered(state: &State) -> bool {
    if state.run_sheet() || state.live.is_some() {
        return true;
    }
    !question_page(state)
        && (state.palette.is_some()
            || state.help.is_some()
            || state.health.is_some()
            || state.viewer.is_some()
            || state.permissions.is_some()
            || state.elsewhere.is_some()
            || crate::state::chat_fields_open(state))
}

/// The open card where a frame of this state shows it whole.
fn card_shown(state: &State) -> Option<CardView> {
    if question_covered(state) {
        return None;
    }
    card_view(state).filter(|open| !open.boxed || card_lines_shown(state).len() == open.lines.len())
}

/// The open card as it stands once the frame of this state was seen. The footer is a part of that
/// frame, so it names the keys that work after it.
pub fn card_once_seen(state: &State) -> Option<Card> {
    let mut card = state.card.clone()?;
    if let Some(open) = card_shown(state) {
        saw(&mut card, open);
    }
    Some(card)
}

/// Takes what a frame of this state showed of the open question. Call it once the frame stands on
/// the screen and never while a key is handled: a yes counts only for rows that were drawn, and
/// keys that arrive together are all handled before the next frame.
///
/// A card that did not stand whole on the screen showed nothing, and no `Enter` acts on it until it
/// does.
pub fn card_drawn(state: &mut State) {
    // A fixed row that the frame could not draw whole must not leave Enter armed for a question
    // the operator never saw. This runs before the card early return because a stop ask needs no
    // card of its own.
    if state.timelines.stop_asks.is_some()
        && working_line_stands(state)
        && !stop_question_drawn(state)
    {
        state.timelines.stop_asks = None;
    }
    let line = crate::layout::palette::confirm_frame(state);
    if let Some(menu) = state.palette.as_mut() {
        menu.drawn = line;
    }
    let shown = card_shown(state);
    let Some(card) = state.card.as_mut() else {
        return;
    };
    match shown {
        Some(open) => saw(card, open),
        None => card.scrolled(),
    }
    state.note_read();
}

/// Whether the open prompt answers on a card of the shown bot's page.
pub fn page_holds_card(state: &State) -> bool {
    card_holds_keys(state)
}

/// The rows of the open card the screen draws, by their place in the card. Empty while none is
/// open, or its box is out of the window.
pub fn card_lines_shown(state: &State) -> Vec<usize> {
    let Some(open) = card_view(state) else {
        return Vec::new();
    };
    if !open.boxed {
        return (0..open.lines.len()).collect();
    }
    let Some(at) = open_card_index(state) else {
        return Vec::new();
    };
    chat_window(state, chat_width(state), chat_window_rows(state))
        .iter()
        .filter_map(|line| match line {
            ChatLine::Card(item, row) if *item == at => Some(*row),
            _ => None,
        })
        .collect()
}

/// The index of the open question among the page's items.
fn open_card_index(state: &State) -> Option<usize> {
    let open = state.overlay.as_ref().filter(|_| page_holds_card(state))?;
    page_items(state)
        .iter()
        .position(|item| matches!(item, PageItem::Card(card) if card.id == open.item_id))
}

/// The scroll that ends the transcript window on the open card. Absent while no card of the shown
/// page is open, or the window draws its last row already.
pub fn card_scroll(state: &State) -> Option<usize> {
    let at = open_card_index(state)?;
    let lines = chat_lines(state, chat_width(state));
    let last = lines
        .iter()
        .rposition(|line| matches!(line, ChatLine::Card(item, _) if *item == at))?;
    let after = lines.len() - (last + 1);
    (state.chat_view.scroll_from_bottom > after).then_some(after)
}

/// Whether a display line opens an entry of the page: a turn's head, the first row of a run's
/// steps or a card's head. The card's own cut at rest opens only at such a line, so no entry draws without its start.
fn opens_entry(line: &ChatLine) -> bool {
    matches!(
        line,
        ChatLine::Head(_)
            | ChatLine::Kept(_, _, 0)
            | ChatLine::Event(_, 1)
            | ChatLine::Card(_, 0)
            | ChatLine::Answer(_, 0)
            | ChatLine::Expired(_)
    )
}

/// Whether a display line is part of an entry of the page rather than a marker, a blank or a day.
fn entry_line(line: &ChatLine) -> bool {
    matches!(
        line,
        ChatLine::Text(_)
            | ChatLine::Head(_)
            | ChatLine::Event(..)
            | ChatLine::Closing(_)
            | ChatLine::Kept(..)
            | ChatLine::Card(..)
            | ChatLine::Answer(..)
            | ChatLine::Expired(_)
    )
}

/// The transcript's display lines holding the search text, as indexes into `chat_lines`, oldest
/// first, so a reply that lands at the end keeps every earlier match at its index. Each message is
/// searched as its logical text: a soft wrap joins consecutive rows the way the copy path joins
/// them, hard line breaks and message boundaries stop a match, and each hit maps to the first
/// display row holding its first character. A run of whitespace counts as one space in the text
/// and in the search, so a soft wrap that lands inside a run of spaces finds the same phrase the
/// unwrapped row does. An empty search text holds no match.
pub fn transcript_matches(state: &State) -> Vec<usize> {
    let lines = chat_lines(state, chat_width(state));
    transcript_match_rows(state, &lines)
}

/// The number of transcript matches, counted from the messages' own text rows. Unlike
/// `transcript_matches`, this never asks for the page's row window, so a row counter can read the
/// search line's words without calling back into the counter through the match search.
fn transcript_match_count(state: &State) -> usize {
    let width = chat_width(state);
    let mut lines = Vec::new();
    for item in page_items(state) {
        match item {
            PageItem::Message(index) => {
                // A turn's head is a non-text row in the full page too, so it ends any logical
                // match before this message's text begins.
                lines.push(ChatLine::Blank);
                lines.extend(
                    chat_turn_lines(state, index, width)
                        .into_iter()
                        .map(ChatLine::Text),
                );
            }
            // One non-text row is enough to end a logical match. The full page may put several
            // markers here, but none of them is message text.
            _ => lines.push(ChatLine::Blank),
        }
    }
    transcript_match_rows(state, &lines).len()
}

/// The matches in already laid-out lines, with the same logical-text rules for the full page and
/// the count-only message rows.
fn transcript_match_rows(state: &State, lines: &[ChatLine]) -> Vec<usize> {
    let Some(search) = &state.transcript_search else {
        return Vec::new();
    };
    if search.query.is_empty() {
        return Vec::new();
    }
    let needle: Vec<char> = collapse_spaces(search.query.to_lowercase().chars().map(|c| (c, 0)))
        .into_iter()
        .map(|(c, _)| c)
        .collect();
    let needle_len = needle.len();
    let mut hits = Vec::new();
    let mut logical: Vec<(char, usize)> = Vec::new();
    let flush = |logical: &mut Vec<(char, usize)>, hits: &mut Vec<usize>| {
        *logical = collapse_spaces(logical.drain(..));
        if needle_len > 0 && logical.len() >= needle_len {
            for at in 0..=logical.len() - needle_len {
                if logical[at..at + needle_len]
                    .iter()
                    .map(|(c, _)| *c)
                    .eq(needle.iter().copied())
                {
                    let row = logical[at].1;
                    if hits.last() != Some(&row) {
                        hits.push(row);
                    }
                }
            }
        }
        logical.clear();
    };
    let mut message: Option<usize> = None;
    for (row, line) in lines.iter().enumerate() {
        let ChatLine::Text(text) = line else {
            flush(&mut logical, &mut hits);
            message = None;
            continue;
        };
        if message != Some(text.index) {
            flush(&mut logical, &mut hits);
            message = Some(text.index);
            logical.extend(text.line.to_lowercase().chars().map(|c| (c, row)));
            continue;
        }
        match text.join {
            crate::text::markdown::Join::Line => {
                flush(&mut logical, &mut hits);
                logical.extend(text.line.to_lowercase().chars().map(|c| (c, row)));
            }
            crate::text::markdown::Join::Space | crate::text::markdown::Join::Blank(_) => {
                logical.push((' ', row));
                logical.extend(
                    text.line
                        .trim_start()
                        .to_lowercase()
                        .chars()
                        .map(|c| (c, row)),
                );
            }
            crate::text::markdown::Join::Cut => {
                logical.extend(
                    text.line
                        .trim_start()
                        .to_lowercase()
                        .chars()
                        .map(|c| (c, row)),
                );
            }
        }
    }
    flush(&mut logical, &mut hits);
    hits
}

/// Folds each run of whitespace into one space. The space keeps the row of the run's last
/// character, so a match starting at a soft-wrap space still maps to the continuation row.
fn collapse_spaces(chars: impl Iterator<Item = (char, usize)>) -> Vec<(char, usize)> {
    let mut out: Vec<(char, usize)> = Vec::new();
    for (c, row) in chars {
        if c.is_whitespace() {
            match out.last_mut() {
                Some((' ', last_row)) => *last_row = row,
                _ => out.push((' ', row)),
            }
        } else {
            out.push((c, row));
        }
    }
    out
}

/// The rows a scrolled window gives the lines of the transcript: every row but the marker over them
/// and the one under them. A window of two rows or fewer draws no marker, and one of three keeps
/// the jump marker alone, so its rows stay with the messages.
fn chat_scrolled_room(rows: usize) -> usize {
    match rows {
        0..=2 => rows,
        3 => 2,
        _ => rows - 2,
    }
}

/// The largest scroll a window of these rows takes over a transcript of this many lines.
///
/// A scrolled window hides its rows behind the markers, so its last step is the one that brings
/// the first line to the top of the lines it draws. A window of three rows or fewer keeps the room
/// its marker rows leave it. A transcript that fits needs no marker or scroll.
fn scroll_limit((rest, scrolled): (usize, usize), len: usize) -> usize {
    if len <= rest {
        0
    } else {
        len.saturating_sub(chat_scrolled_room(scrolled))
    }
}

/// The row above a window: the chip counting the display lines above it, or a blank where nothing
/// is above.
///
/// A blank row is the honest first row at the top of the conversation, where a count of zero would
/// claim there are earlier lines to page up to.
fn earlier_row(lines_above: usize) -> ChatLine {
    match lines_above {
        0 => ChatLine::Blank,
        lines => ChatLine::EarlierLines(lines),
    }
}

/// The lines a scrolled window draws: the marker for the lines above it, the last lines above the
/// scroll position and the jump marker, with no blank row between them.
///
/// The lines are cut by line rather than at the start of a turn, so every row the window has draws
/// a line of the conversation and one notch moves the text by one line. A cut that lands inside a
/// turn leaves that turn's mark and its first lines above the window, on the rows the reader
/// scrolled past.
fn scrolled_window(lines: &[ChatLine], rows: usize, scroll: usize) -> Vec<ChatLine> {
    let end = lines.len() - scroll;
    let start = end - chat_scrolled_room(rows);
    // A message counts as below the window only while its first line is still to come.
    let newer = lines[end..]
        .iter()
        .filter(|line| matches!(line, ChatLine::Head(_)))
        .count();
    let mut window = vec![earlier_row(start)];
    window.extend(lines[start..end].iter().cloned());
    window.push(ChatLine::Newer(newer));
    window
}

/// The display lines a window at rest draws over a transcript, and whether the marker rows stand
/// above them.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct RestWindow {
    /// The first display line the window draws.
    start: usize,
    /// The line past the last one it draws: the transcript's length under the line cut, and short
    /// of it only under the card's own cut, which stops under an entry too tall for the window.
    end: usize,
    /// Whether the marker for the messages above stands over its lines.
    marker: bool,
}

/// How a window of more than three rows cuts the transcript's tail at rest.
///
/// A window at rest opens on the page's day divider, which carries the count of the lines above it
/// at its right edge, and draws the lines under it down to the transcript's end, cut by line. A
/// transcript that fits already includes its day dividers and needs no count.
///
/// While an open question card stands on the shown page the window keeps the card's own cut
/// instead, so the card still draws from its head rather than line-cut like a turn.
fn rest_window(lines: &[ChatLine], rows: usize, card_open: bool) -> RestWindow {
    if card_open {
        return card_rest_window(lines, rows);
    }
    let len = lines.len();
    if rows <= 3 || len <= rows {
        return RestWindow {
            start: 0,
            end: len,
            marker: false,
        };
    }
    RestWindow {
        start: len - (rows - 1),
        end: len,
        marker: true,
    }
}

/// Whether the window at rest keeps whole entries rather than cut by line: while the open card
/// holds the keys, and over a card at rest with more rows than the window, which the line cut
/// would draw without the question on top of them.
fn cuts_by_entry(state: &State, lines: &[ChatLine], rows: usize) -> bool {
    let of_card = |line: &&ChatLine| matches!(line, ChatLine::Card(..));
    let foot = lines.iter().rev().take_while(of_card).count();
    // A question screen stands at the foot, not in the talk, so the talk above it cuts like any
    // conversation rather than around a card.
    (page_holds_card(state) && !question_screen_open(state)) || foot + 2 > rows
}

/// How the window at rest cuts the transcript while an open question card stands on the shown
/// page: the whole-entry cut the card always had.
///
/// A window at rest draws the transcript's end. Under a last entry taller than the window it draws
/// that entry from its own start instead and stops short, so the lines under it keep the marker
/// that names them and no card draws without its head. A window whose cut would drop only status
/// lines draws its last lines with no marker at all, since nothing of the conversation is left
/// above it.
fn card_rest_window(lines: &[ChatLine], rows: usize) -> RestWindow {
    let len = lines.len();
    let tail = RestWindow {
        start: len.saturating_sub(rows),
        end: len,
        marker: false,
    };
    if rows <= 3 || len <= rows {
        return RestWindow {
            start: 0,
            end: len,
            marker: false,
        };
    }
    let entries: Vec<usize> = lines
        .iter()
        .enumerate()
        .filter(|(_, line)| opens_entry(line))
        .map(|(index, _)| index)
        .collect();
    // The oldest entry whose lines all fit under the marker rows opens the window.
    if let Some(at) = entries.iter().copied().find(|at| (len - at) < rows) {
        return RestWindow {
            start: at,
            end: len,
            marker: true,
        };
    }
    // Drop status lines alone without claiming any conversation is hidden.
    if entries.last().is_some_and(|at| {
        len.saturating_sub(rows) <= *at && !lines[at + rows - 1..len].iter().any(entry_line)
    }) {
        return tail;
    }
    if let Some(at) = entries.last().copied() {
        return RestWindow {
            start: at,
            end: at + rows - 2,
            marker: true,
        };
    }
    tail
}

/// The lines the transcript window draws at rest, top first, with the index of the first line of
/// the transcript among them. A window that opens on a day line can start above the cut.
///
/// A cut window opens on the day line of the first day it draws: the divider carries the count of
/// the lines above it at its right edge, so the count stands on the day it hides rather than on a
/// marker row of its own, and the lines under it run to the cut's end. The rows the window has
/// left over set the divider off with a blank above it and close the window with blanks under the
/// last line, ahead of the marker that names the lines below. A transcript that fits with the
/// day line included draws whole, with no count.
///
/// While an open question card stands on the shown page the window keeps the card's own cut
/// instead: whole entries are dropped from the top, and an entry too tall for the window draws
/// from its start and stops short under the marker that names the lines below it. A cut window
/// whose rows reach no day line keeps the earlier marker row it always had, so the lines above
/// still have a count somewhere.
fn rest_lines(
    lines: &[ChatLine],
    rows: usize,
    card_open: bool,
    empty: impl Fn(&ChatLine) -> bool,
) -> (Vec<ChatLine>, usize) {
    let rest = rest_window(lines, rows, card_open);
    // Only the card's own cut stops short of the transcript's end, under an entry too tall for
    // the window, and the marker that names the lines below it takes a row of its own.
    let below = rest.end < lines.len();
    if !rest.marker {
        return (lines[rest.start..rest.end].to_vec(), rest.start);
    }
    // The window opens on the last day line that still leaves room for the lines under it: the
    // divider of the first day the cut would draw, so no turn is cut out from under its head.
    let low = rest.end.saturating_sub(rows - usize::from(below));
    if low <= rest.start {
        if let Some(at) = lines[low..=rest.start]
            .iter()
            .rposition(|line| matches!(line, ChatLine::Day(_)))
        {
            let anchor = low + at;
            if let ChatLine::Day(day) = lines[anchor] {
                // A day line with nothing but empty rows above it is the first thing the page
                // shows, not a count of hidden talk: draw it plain with no notice that pages up
                // to blank rows alone.
                if !below && lines[..anchor].iter().all(&empty) {
                    let mut window = lines[anchor..rest.end].to_vec();
                    let fill = rows.saturating_sub(window.len());
                    window.extend(std::iter::repeat_n(ChatLine::Blank, fill));
                    return (window, anchor);
                }
                let mut content = lines[anchor + 1..rest.end].to_vec();
                let leftover = rows.saturating_sub(1 + content.len() + usize::from(below));
                let mut window = Vec::with_capacity(rows);
                if leftover > 0 {
                    window.push(ChatLine::Blank);
                }
                window.push(ChatLine::DayMarked(day, anchor));
                window.append(&mut content);
                for _ in 1..leftover {
                    window.push(ChatLine::Blank);
                }
                if below {
                    window.push(ChatLine::Below(below_count(lines, rest.end)));
                }
                return (window, anchor);
            }
        }
    }
    // No day line reaches: the window keeps the earlier marker row it always had. It always takes
    // the first row, so it never moves while the talk grows.
    let mut window = vec![earlier_row(rest.start)];
    window.extend_from_slice(&lines[rest.start..rest.end]);
    if below {
        window.push(ChatLine::Below(below_count(lines, rest.end)));
    }
    (window, rest.start)
}

/// Whether a line draws as an empty row at this width: a blank, a head that names no speaker, and
/// the blank rows inside a message and between the kept steps of a run.
fn empty_row(state: &State, line: &ChatLine, width: usize) -> bool {
    match line {
        ChatLine::Blank => true,
        ChatLine::Head(_) => !names_stand(state),
        ChatLine::Text(line) => line.line.is_empty(),
        ChatLine::Kept(run_id, step, row) => {
            let step = Some(*step).filter(|step| *step != kept::NO_STEP);
            kept::kept_rows(state, run_id, width)
                .iter()
                .any(|kept| kept.step == step && kept.row == *row && kept.draws_blank())
        }
        _ => false,
    }
}

/// The entries a window that stops short of the transcript's end hides below it: the count the
/// marker under the window names.
fn below_count(lines: &[ChatLine], end: usize) -> usize {
    lines[end..]
        .iter()
        .filter(|line| {
            matches!(
                line,
                ChatLine::Text(_)
                    | ChatLine::Head(_)
                    | ChatLine::Event(..)
                    | ChatLine::Closing(_)
                    | ChatLine::Kept(..)
                    | ChatLine::Card(..)
                    | ChatLine::Answer(..)
            )
        })
        .count()
}

/// The lines the transcript window draws, top first, never more than its rows.
///
/// Scroll counts display lines up from the bottom. While the window is scrolled and taller than
/// three rows it fills every row it has: it draws the lines above the scroll position, cut by line
/// so one step of the scroll moves the text by one line, under the marker for the messages left
/// above and over the blank and the marker that jump back down.
///
/// A window at rest taller than three rows opens on the day divider of the first day it draws,
/// which carries the count of the lines above it at its right edge, and draws the lines under it
/// down to the transcript's end, cut by line, the rows left over taking blanks. A transcript that
/// fits draws whole, its divider plain, with no count. While an
/// open question card stands on the shown page the window at rest keeps the card's own cut
/// instead, so the card still draws from its head.
///
/// A window of three rows or fewer keeps the path it always had, so its few rows stay with the
/// conversation rather than with markers: it ends on a line of the conversation or a status line
/// rather than on a blank, and a scrolled one draws the jump marker under its lines. The scroll
/// stops where the first line reaches the top of the window, and a transcript that fits its window
/// whole does not scroll at all.
pub fn chat_window(state: &State, width: usize, rows: usize) -> Vec<ChatLine> {
    chat_window_counted(state, width, rows).0
}

/// A window of the transcript with the lines of the talk it draws.
struct Window {
    /// The rows it draws, markers and blanks included.
    lines: Vec<ChatLine>,
    /// The display lines it leaves below a scrolled position.
    below: usize,
    /// The display lines of the talk that stand in it, by their index in the transcript.
    talk: Range<usize>,
}

/// The display lines of the transcript the window draws now, by index.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct DrawnTalk {
    /// From the first line that carries words to the last, or the whole cut where none does.
    pub lines: Range<usize>,
    /// Whether any line in it carries words rather than a blank, a name or a day.
    pub words: bool,
}

/// What of the talk the window draws now. The page keys size their steps from this, so a step
/// never passes a line the window has not drawn, two pages share words and no page is wordless.
pub fn chat_talk_drawn(state: &State) -> DrawnTalk {
    let width = chat_width(state);
    chat_talk_drawn_over(state, &chat_lines(state, width), width)
}

/// The same over display lines already built. The lines do not depend on the scroll, so a page
/// key builds them once and measures every probe of the press against the same ones.
pub fn chat_talk_drawn_over(state: &State, lines: &[ChatLine], width: usize) -> DrawnTalk {
    let talk = window_drawn(state, lines, width, chat_window_rows(state)).talk;
    let carries = |at: &usize| {
        !matches!(lines[*at], ChatLine::Day(_) | ChatLine::Head(_))
            && !empty_row(state, &lines[*at], width)
    };
    match (talk.clone().find(carries), talk.clone().rev().find(carries)) {
        (Some(first), Some(last)) => DrawnTalk {
            lines: first..last + 1,
            words: true,
        },
        _ => DrawnTalk {
            lines: talk,
            words: false,
        },
    }
}

/// The window of [`chat_window`] with the count of the display lines it leaves below a scrolled
/// position. A window at rest and the open card's own window count none.
pub(crate) fn chat_window_counted(
    state: &State,
    width: usize,
    rows: usize,
) -> (Vec<ChatLine>, usize) {
    let lines = chat_lines(state, width);
    let window = window_drawn(state, &lines, width, rows);
    (window.lines, window.below)
}

fn window_drawn(state: &State, lines: &[ChatLine], width: usize, rows: usize) -> Window {
    if let Some(window) = open_card_window(state, lines, rows) {
        return window;
    }
    // A scrolled reader keeps the turn rows when the fixed working rows appear. Measure the
    // window at its former height, then spend marker rows rather than moving the text.
    let fixed = match state.chat_view.scroll_from_bottom {
        0 => 0,
        // The former height also held no blank above the rule, which the working row brings back.
        _ => match working_line_rows(state) {
            0 => 0,
            working => working + usize::from(air_goes_to_a_scrolled_window(state)),
        },
    };
    // A reference of three rows or fewer cuts on entries, so trimming it to the rows left would
    // pass over lines that no scroll step then draws. Such a window is measured as it is.
    let reference_rows = match rows.saturating_add(fixed) {
        small if small <= 3 && state.chat_view.scroll_from_bottom > 0 => rows,
        reference => reference,
    };
    let window = transcript_window(state, lines, width, reference_rows);
    if state.chat_view.scroll_from_bottom == 0
        && (!page_holds_card(state) || question_screen_open(state))
    {
        return keep_question(lines, rows, window);
    }
    if fixed > 0 {
        fit_scrolled_working_row(window, rows)
    } else {
        window
    }
}

/// Fits a scrolled window measured before the fixed working rows stood into the rows left for it.
/// The top of the window stays, so no text moves, and each line the foot gives up is counted. A
/// window of two rows has none to give the jump marker, so it goes before the talk does, and a
/// window of one row gives up the marker above too, so it still draws a line of the talk.
fn fit_scrolled_working_row(window: Window, rows: usize) -> Window {
    let Window {
        mut lines,
        mut below,
        talk,
    } = window;
    let tail = usize::from(matches!(lines.last(), Some(ChatLine::Newer(_))));
    let mut lead = lines.len().saturating_sub(talk.len() + tail);
    while lines.len() > rows {
        let marked = matches!(lines.last(), Some(ChatLine::Newer(_)));
        if marked && rows > 2 && lines.len() > 2 {
            lines.remove(lines.len() - 2);
            below += 1;
        } else if marked {
            lines.pop();
        } else if rows == 1 && lead > 0 {
            lines.remove(0);
            lead -= 1;
        } else {
            lines.truncate(rows);
        }
    }
    let tail = usize::from(matches!(lines.last(), Some(ChatLine::Newer(_))));
    let end = talk.start + lines.len().saturating_sub(lead + tail);
    Window {
        lines,
        below,
        talk: talk.start..end.min(talk.end),
    }
}

/// The window that ends on the open card, which stands whole in it. Absent while no box is open or
/// the operator scrolled the page up from it.
///
/// The rows a short page leaves over go between the conversation and the card, so the card stands
/// at the foot like the place one types. A page that is cut starts on the count of the lines above
/// where four rows or more are left to it, and a single row holds the line that led to the question
/// rather than a blank.
fn open_card_window(state: &State, lines: &[ChatLine], rows: usize) -> Option<Window> {
    let at = open_card_index(state)?;
    let of_card = |line: &ChatLine| matches!(line, ChatLine::Card(item, _) if *item == at);
    let head = lines.iter().position(of_card)?;
    let last = lines.iter().rposition(of_card)? + 1;
    let after = lines.len() - last;
    if last - head > rows || state.chat_view.scroll_from_bottom > after {
        return None;
    }
    let end = match lines.len() - head <= rows {
        true => lines.len(),
        false => last,
    };
    let room = rows - (end - head);
    let mut above = &lines[..head];
    let mut window = Vec::with_capacity(rows);
    if room < above.len() {
        if room == 1 && above.last() == Some(&ChatLine::Blank) {
            above = &above[..above.len() - 1];
        }
        let start = above.len() - room;
        window.extend_from_slice(&above[start..]);
        if room > 3 {
            window[0] = earlier_row(start + 1);
        }
    } else {
        window.extend_from_slice(above);
        window.resize(room, ChatLine::Blank);
    }
    // The rows of the talk above the card, less the marker that counts what stands over them.
    let first = head - room.min(above.len()) + usize::from(room > 3 && room < head);
    window.extend_from_slice(&lines[head..end]);
    Some(Window {
        lines: window,
        below: 0,
        talk: first..end,
    })
}

/// The window at rest with a question at rest whole enough to read. A command with no question above
/// it says nothing, so a window that would cut the question off its last card starts on the
/// question instead: as many of the rows under it as fit follow it, then the count of the lines left out and the
/// status lines that stand under the card.
fn keep_question(lines: &[ChatLine], rows: usize, drawn: Window) -> Window {
    let window = &drawn.lines;
    let last = lines.iter().rposition(entry_line);
    let Some((last, card)) = last.and_then(|at| match lines[at] {
        ChatLine::Card(card, _) => Some((at, card)),
        _ => None,
    }) else {
        return drawn;
    };
    let is = |line: &ChatLine, row: usize| matches!(line, ChatLine::Card(at, of) if *at == card && *of == row);
    let under = |line: &ChatLine| matches!(line, ChatLine::Card(at, of) if *at == card && *of > 1);
    let cut = window.iter().any(under) && !window.iter().any(|line| is(line, 1));
    let status: Vec<&ChatLine> = lines[last + 1..]
        .iter()
        .filter(|line| !matches!(line, ChatLine::Blank))
        .collect();
    let Some(question) = lines.iter().position(|line| is(line, 1)).filter(|_| cut) else {
        return drawn;
    };
    let room = rows.saturating_sub(status.len());
    // Beside a status the question needs its own row and the one that counts the rows under it.
    if room == 0 || (room == 1 && !status.is_empty()) {
        return drawn;
    }
    let end = last + 1;
    let mut kept = Vec::with_capacity(rows);
    let mut shown = end;
    if end - question <= room {
        kept.extend_from_slice(&lines[question..end]);
    } else if room == 1 {
        shown = question + 1;
        kept.push(lines[question].clone());
    } else {
        // A window with a row to spare still says how much stands above.
        if room > 3 {
            kept.push(earlier_row(question));
        }
        let stop = question + room - 1 - kept.len();
        kept.extend_from_slice(&lines[question..stop]);
        kept.push(ChatLine::Below(end - stop));
        shown = stop;
    }
    kept.extend(status.into_iter().cloned());
    Window {
        lines: kept,
        below: 0,
        talk: question..shown,
    }
}

/// The lines the transcript window draws before the open card claims its rows.
fn transcript_window(state: &State, lines: &[ChatLine], width: usize, rows: usize) -> Window {
    let len = lines.len();
    let scroll = state
        .chat_view
        .scroll_from_bottom
        .min(scroll_limit(rest_and_scrolled_rows(state, rows), len));
    if rows > 3 {
        return match scroll {
            0 => {
                let cut = cuts_by_entry(state, lines, rows);
                let (window, first) =
                    rest_lines(lines, rows, cut, |line| empty_row(state, line, width));
                Window {
                    lines: window,
                    below: 0,
                    talk: first..rest_window(lines, rows, cut).end,
                }
            }
            _ => Window {
                lines: scrolled_window(lines, rows, scroll),
                below: scroll,
                talk: len - scroll - chat_scrolled_room(rows)..len - scroll,
            },
        };
    }
    // A window of three rows or fewer keeps the whole-turn cut and the scroll step it always had,
    // so its few rows stay with the conversation rather than with markers.
    // Only a three-row window has a row to give the jump marker.
    let tail = usize::from(rows == 3 && scroll > 0);
    let room = rows - tail;
    let mut end = len - scroll;
    if len > rows {
        // The cut rounds to a line of the conversation, as it always has: a turn's head rides with
        // its text rather than moving where the cut lands, so a small window still draws text.
        let keeps = |line: &ChatLine| {
            !matches!(line, ChatLine::Head(_))
                && (entry_line(line)
                    || matches!(
                        line,
                        ChatLine::StaleNote | ChatLine::FailedText(..) | ChatLine::FailedNote
                    ))
        };
        if let Some(first) = lines.iter().position(keeps) {
            end = lines[..end]
                .iter()
                .rposition(keeps)
                .map_or(first + 1, |at| at + 1);
        }
    }
    let start = end.saturating_sub(room);
    let mut window = lines[start..end].to_vec();
    // The marker is the jump-to-bottom button, so it stands whenever the window is scrolled, also
    // when the scroll hides only the lines under the newest message and it has no message to count.
    if tail > 0 {
        let newer = lines[end..]
            .iter()
            .filter(|line| matches!(line, ChatLine::Head(_)))
            .count();
        window.push(ChatLine::Newer(newer));
    }
    Window {
        lines: window,
        below: len - end,
        talk: start..end,
    }
}

/// The largest scroll the window takes: the display lines that do not fit above it, so the last
/// step still reaches the first line. A transcript that fits its window whole takes no scroll.
pub fn chat_max_scroll(state: &State) -> usize {
    chat_max_scroll_over(state, &chat_lines(state, chat_width(state)))
}

/// The same over display lines already built, so a page key measures its whole press against
/// the one build it made.
pub fn chat_max_scroll_over(state: &State, lines: &[ChatLine]) -> usize {
    let rows = rest_and_scrolled_rows(state, chat_window_rows(state));
    scroll_limit(rows, lines.len())
}

/// The transcript window's scroll steps at one size, shared by the window the pane draws and the
/// keys and the wheel that move it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ChatScroll {
    /// The display lines under the window at rest. Under the line cut none stand under the window,
    /// which always draws the transcript's end; under the card's own cut they are the lines the
    /// marker under an entry too tall for the window names, and the whole-transcript viewer owns
    /// them, so the scroll never comes to rest among them.
    pub base: usize,
    /// The scroll one line up from the window at rest makes.
    pub line: usize,
}

/// The transcript window's scroll steps at the state's size.
///
/// The scroll counts display lines up from the transcript's last line. Under the line cut the
/// window at rest ends on that line; under the card's own cut it can stop short of it, and the
/// steps then count from the line that window really ends on.
pub fn chat_scroll(state: &State) -> ChatScroll {
    chat_scroll_over(state, &chat_lines(state, chat_width(state)))
}

/// The same over display lines already built, for the same reason as [`chat_max_scroll_over`].
pub fn chat_scroll_over(state: &State, lines: &[ChatLine]) -> ChatScroll {
    let (rows, scrolled) = rest_and_scrolled_rows(state, chat_window_rows(state));
    let len = lines.len();
    let rest = rest_window(lines, rows, cuts_by_entry(state, lines, rows));
    let most = scroll_limit((rows, scrolled), len);
    let base = len.saturating_sub(rest.end);
    ChatScroll {
        base,
        line: (base + 1).min(most),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A card needs no marker rows until it actually overflows.
    #[test]
    fn a_card_can_fill_the_window_without_scrolling() {
        let rows = 8;
        for len in [rows - 1, rows] {
            let lines: Vec<_> = (0..len).map(|line| ChatLine::Card(0, line)).collect();
            assert_eq!(rest_lines(&lines, rows, true, |_| false).0, lines);
            assert_eq!(scroll_limit((rows, rows), len), 0);
        }
    }

    /// A question the operator closed still reads as one in the shortest windows, directly or
    /// through its fixed folded row, and offers none of its answers, since they take no key there.
    #[test]
    fn a_closed_question_shows_no_answers() {
        use crate::ids::{BotId, ItemId};
        use crate::model::{InboxItem, ItemState};
        use crate::state::Size;

        let options = ["Widen the scope", "Split the spec", "Stop the run"];
        for (cols, rows) in [(24u16, 8u16), (30, 10), (80, 8), (80, 12)] {
            for (asked, stale) in [(0, false), (3, false), (0, true), (3, true)] {
                let mut state = State {
                    size: Size { cols, rows },
                    ..State::default()
                };
                state.chat_view.bot = Some(BotId("hello".to_string()));
                state.chat.last_ok_at = Some(0);
                state.inbox.last_ok_at = Some(0);
                state.inbox.rows = vec![InboxItem {
                    id: ItemId("q".to_string()),
                    bot_id: "hello".to_string(),
                    question: "Which one?".to_string(),
                    state: ItemState::Open,
                    options: options[..asked].iter().map(|o| o.to_string()).collect(),
                    ..InboxItem::default()
                }];
                state.closed_questions = vec![ItemId("q".to_string())];
                // The line under the card that says the conversation is old takes rows too.
                state.chat.error = stale.then(|| "index locked".to_string());
                let drawn = crate::selection::frame(&state);
                let all: Vec<String> = (0..rows)
                    .map(|y| (0..cols).map(|x| drawn[(x, y)].symbol()).collect())
                    .collect();
                let has = |words: &str| all.iter().any(|row| row.contains(words));
                let at = format!("{cols}x{rows} {asked} {stale}: {all:#?}");
                assert!(
                    has("Which one?") || has("Ctrl+] brings it back"),
                    "the question or its fixed folded row is visible: {at}"
                );
                // The line that says the talk is old may take the row of the name, never the question.
                assert!(stale || has("? hello asks"), "{at}");
                for answer in ["Approve once", "Deny"].iter().chain(&options) {
                    assert!(!has(answer), "{answer}: {at}");
                }
            }
        }
    }

    /// A message's words start in the mark's column at every width, and a drag over them copies
    /// the whole message, so the copy cuts each line where the draw starts it.
    #[test]
    fn a_narrow_copy_takes_the_whole_text() {
        use crate::model::Message;
        use crate::state::{Effect, Msg, Size};
        use crate::update::update;

        let text = "Phase 1 is built on branch bots/spec-factory-builder-3f9d2b11 and 31 tests \
                    pass, so the next step can start now.";
        for (cols, column) in [
            (24u16, MESSAGE_TEXT_COLUMN as u16),
            (40, MESSAGE_TEXT_COLUMN as u16),
            (59, MESSAGE_TEXT_COLUMN as u16),
            (60, MESSAGE_TEXT_COLUMN as u16),
            (120, MESSAGE_TEXT_COLUMN as u16),
        ] {
            for role in [Role::Human, Role::Bot] {
                let mut state = State {
                    size: Size { cols, rows: 24 },
                    mouse: true,
                    ..State::default()
                };
                state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
                state.chat.last_ok_at = Some(0);
                state.chat.rows.messages = vec![Message {
                    bot_id: "hello".to_string(),
                    role,
                    text: text.to_string(),
                    ..Message::default()
                }];
                let drawn = crate::selection::frame(&state);
                let x = crate::layout::frame::body_rect(&state).x;
                let row_has = |y: u16, words: &str| {
                    let row: String = (0..cols).map(|x| drawn[(x, y)].symbol()).collect();
                    row.contains(words)
                };
                let first = (0..24)
                    .find(|y| row_has(*y, "Phase 1"))
                    .expect("the text draws");
                let last = (0..24)
                    .find(|y| row_has(*y, "now."))
                    .expect("its end draws");
                assert_eq!(drawn[(x + column, first)].symbol(), "P", "{cols} columns");
                assert_eq!(
                    drawn[(x + column - 1, first)].symbol(),
                    " ",
                    "{cols} columns"
                );

                update(
                    &mut state,
                    Msg::Click {
                        column: x,
                        row: first,
                    },
                );
                update(
                    &mut state,
                    Msg::Drag {
                        column: cols - 1,
                        row: last,
                    },
                );
                assert_eq!(
                    update(&mut state, Msg::Release { column: 0, row: 0 }),
                    vec![Effect::Copy {
                        text: text.to_string()
                    }],
                    "{cols} columns"
                );
            }
        }
    }

    /// The page of `hello` with one human message and these entries, oldest first.
    fn page_with_entries(entries: Vec<TimelineEntry>) -> State {
        use crate::ids::BotId;
        use crate::model::{Message, TimelinePayload};
        let mut state = State {
            size: crate::state::Size { cols: 80, rows: 24 },
            ..State::default()
        };
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat.last_ok_at = Some(0);
        state.inbox.last_ok_at = Some(0);
        state.chat.rows.messages = vec![Message {
            bot_id: "hello".to_string(),
            role: Role::Human,
            text: "go".to_string(),
            at: "2026-11-25T21:00:00.000Z".to_string(),
            ..Message::default()
        }];
        state.timelines.by_bot.insert(
            "hello".to_string(),
            crate::state::Shown {
                payload: Some(TimelinePayload {
                    bot_id: "hello".to_string(),
                    entries,
                    ..TimelinePayload::default()
                }),
                error: None,
            },
        );
        state
    }

    /// One open decision item entry, asked at this instant, whose id is its run's id.
    fn open_item(at: &str, id: &str) -> TimelineEntry {
        TimelineEntry::Item(ItemEntry {
            id: crate::ids::ItemId(id.to_string()),
            at: at.to_string(),
            question: "Ship it?".to_string(),
            state: crate::model::ItemState::Open,
            expires_at: "2026-11-26T01:14:04.000Z".to_string(),
            ..ItemEntry::default()
        })
    }

    /// One `say` record kept for a run, as a read that ended would leave it.
    fn hold_say(state: &mut State, run_id: &str, text: &str) {
        let record = crate::model::StepRecord {
            seq: 1,
            record: "say".to_string(),
            text: Some(text.to_string()),
            ..crate::model::StepRecord::default()
        };
        let id = state.kept.begin(run_id);
        assert!(state.kept.add(id, run_id, vec![record], 0));
        assert!(state
            .kept
            .finish(id, run_id, crate::state::FollowEnd::Ended));
    }

    /// The rows of one run's kept steps in the page's lines, by their places.
    fn kept_at(lines: &[ChatLine], run: &str) -> Vec<usize> {
        lines
            .iter()
            .enumerate()
            .filter_map(|(at, line)| match line {
                ChatLine::Kept(id, ..) if id == run => Some(at),
                _ => None,
            })
            .collect()
    }

    /// The places of the ask and answer rows in the page's lines.
    fn answer_at(lines: &[ChatLine]) -> Vec<usize> {
        lines
            .iter()
            .enumerate()
            .filter_map(|(at, line)| match line {
                ChatLine::Answer(..) => Some(at),
                _ => None,
            })
            .collect()
    }

    /// The steps of the run that asked draw above the ask row while the page lists no run for
    /// it, and the ask row keeps its place under them.
    #[test]
    fn the_asking_runs_steps_draw_above_the_ask_row() {
        let mut state = page_with_entries(vec![open_item("2026-11-25T21:01:00.000Z", "r1")]);
        hold_say(
            &mut state,
            "r1",
            "Two codes can be handled in more than one way.",
        );
        let lines = chat_lines(&state, 80);
        let kept = kept_at(&lines, "r1");
        let asked = answer_at(&lines);
        assert!(!kept.is_empty(), "the held steps draw: {lines:?}");
        assert!(!asked.is_empty(), "the ask row stands: {lines:?}");
        assert!(
            kept.iter().all(|at| *at < asked[0]),
            "the steps stand above the ask row: {lines:?}"
        );
    }

    /// Once the read lists the run again, its own row draws the steps and the ask row adds none,
    /// so no step is drawn twice.
    #[test]
    fn the_listed_run_draws_its_steps_once() {
        let mut state = page_with_entries(vec![
            TimelineEntry::Run(RunEntry {
                at: "2026-11-25T21:00:30.000Z".to_string(),
                run_id: Some("r1".to_string()),
                state: "done".to_string(),
                ..RunEntry::default()
            }),
            open_item("2026-11-25T21:01:00.000Z", "r1"),
        ]);
        hold_say(
            &mut state,
            "r1",
            "Two codes can be handled in more than one way.",
        );
        let lines = chat_lines(&state, 80);
        assert_eq!(
            kept_at(&lines, "r1").len(),
            kept::kept_rows(&state, "r1", 80).len(),
            "the steps draw once, from the run's own row: {lines:?}"
        );
    }

    /// Two open asks of one bot each draw their own run's steps above their own ask row, and no
    /// step is drawn twice.
    #[test]
    fn two_open_asks_each_draw_their_own_runs_steps() {
        let mut state = page_with_entries(vec![
            open_item("2026-11-25T21:01:00.000Z", "r1"),
            open_item("2026-11-25T21:02:00.000Z", "r2"),
        ]);
        hold_say(&mut state, "r1", "The first question's work.");
        hold_say(&mut state, "r2", "The second question's work.");
        let lines = chat_lines(&state, 80);
        let (first, second) = (kept_at(&lines, "r1"), kept_at(&lines, "r2"));
        assert_eq!(first.len(), kept::kept_rows(&state, "r1", 80).len());
        assert_eq!(second.len(), kept::kept_rows(&state, "r2", 80).len());
        assert!(
            first[0] < second[0] && second[0] < *answer_at(&lines).last().expect("an ask row"),
            "each run's steps stand above its own ask row: {lines:?}"
        );
    }

    /// An ask that expired still draws its run's steps above the group's ask row.
    #[test]
    fn an_expired_ask_draws_its_runs_steps_above_its_row() {
        let mut state = page_with_entries(vec![open_item("2026-11-25T21:01:00.000Z", "r1")]);
        state.now = parse_utc("2026-11-26T02:00:00.000Z").expect("a fixed clock");
        hold_say(
            &mut state,
            "r1",
            "Two codes can be handled in more than one way.",
        );
        let lines = chat_lines(&state, 80);
        let kept = kept_at(&lines, "r1");
        let asked = answer_at(&lines);
        assert!(!kept.is_empty(), "the held steps draw: {lines:?}");
        assert!(!asked.is_empty(), "the group's ask row stands: {lines:?}");
        assert!(
            kept.iter().all(|at| *at < asked[0]),
            "the steps stand above the ask row: {lines:?}"
        );
    }

    /// A folded question stands above a plain conversation and gives way while a list is open,
    /// and comes back when the list closes.
    #[test]
    fn the_folded_question_gives_way_while_a_list_is_open() {
        use crate::ids::{BotId, ItemId};
        use crate::model::{InboxItem, ItemState};
        let mut state = State {
            size: crate::state::Size { cols: 80, rows: 24 },
            ..State::default()
        };
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat.last_ok_at = Some(0);
        state.inbox.last_ok_at = Some(0);
        state.inbox.rows = vec![InboxItem {
            id: ItemId("q".to_string()),
            bot_id: "hello".to_string(),
            question: "Ship it?".to_string(),
            state: ItemState::Open,
            at: "2026-11-25T21:12:04.000Z".to_string(),
            expires_at: "2026-11-26T01:14:04.000Z".to_string(),
            ..InboxItem::default()
        }];
        state.closed_questions = vec![ItemId("q".to_string())];
        assert!(folded_question_stands(&state), "it stands on a plain page");
        state.list_open = true;
        assert!(
            !folded_question_stands(&state),
            "it gives way under the bots list"
        );
        state.list_open = false;
        assert!(
            folded_question_stands(&state),
            "it comes back when the list closes"
        );
    }

    /// While a list is open the page above it draws no question card, since the list names the
    /// question, and the ask row with its waiting line stays.
    #[test]
    fn no_question_card_stands_above_an_open_list() {
        let mut state = page_with_entries(vec![open_item("2026-11-25T21:01:00.000Z", "r1")]);
        let cards = |state: &State| {
            chat_lines(state, 80)
                .iter()
                .filter(|line| matches!(line, ChatLine::Card(..)))
                .count()
        };
        assert!(cards(&state) > 0, "the card stands on a plain page");
        state.list_open = true;
        assert_eq!(cards(&state), 0, "no card stands above the list");
        assert!(
            chat_lines(&state, 80)
                .iter()
                .any(|line| matches!(line, ChatLine::Answer(..))),
            "the ask row stays above the list"
        );
    }
}
