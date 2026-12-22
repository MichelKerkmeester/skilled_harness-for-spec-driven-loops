// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Pane Layout
// ───────────────────────────────────────────────────────────────────

//! The chat pane's measured lines, rows and windows, and the viewer's sizes. Nothing here draws.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use unicode_width::UnicodeWidthStr;

use crate::ids::Surface;
use crate::layout::overlay::{
    answer_read, card_content, card_width, question_frame, question_read, Content,
};
use crate::model::{ItemEntry, Role};
use crate::state::{
    chat_held_step_words, chat_queued_line, file_list_matches, history_matches, is_notice,
    local_day, page_item_at, page_items, page_schedule, page_unread, ChatFailed, ChatMode, ListRow,
    NoticeKey, Overlay, PageItem, PaneState, QuestionFrame, QuestionSeen, Source, State,
    StatusLine, Zone,
};
use crate::style::metrics::{
    COMPOSER_FRAMED_ROWS, COMPOSER_MAX_ROWS, QUESTION_CARD_ROWS, QUESTION_PAGE_BELOW,
    RULED_SIDEBAR_FROM,
};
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
    /// The chip for what stands above the window: how many whole messages are above it, which name
    /// the operator line it shows, and how many display lines, which it counts.
    Earlier(usize, usize),
    /// The chip for the window that stands under part of the first message alone, holding how many
    /// display lines are above it, since no whole message is.
    EarlierLines(usize),
    /// The marker for the messages below the window, holding how many there are.
    Newer(usize),
    /// The marker under a turn too tall for the window, holding how many of its lines are below.
    Below(usize),
    /// One line of a message's text.
    Text(TextLine),
    /// The head of the turn at this message index: its clock time and its speaker.
    Head(usize),
    /// The line under the newest human message while its send is in flight.
    Working,
    /// One line of the text of a send the CLI refused, drawn as the operator's own line.
    FailedText(String),
    /// The line under a refused send: why it did not go out and the key that sends it again.
    FailedNote,
    /// The note a stale transcript draws under its messages.
    StaleNote,
    /// The line where the page's day changes, holding the UTC day it changes to.
    Day(i64),
    /// The day line carrying the marker for the lines a cut window hides above it: the day, and
    /// how many display lines stand hidden above the window.
    DayMarked(i64, usize),
    /// One row of the run at this index of the page's items: its head, or the detail row under it.
    Event(usize, usize),
    /// One line of the question card at this index of the page's items, then which of its lines
    /// it is: its head, its question or an answer at rest, or one of the answer flow's lines while the
    /// cursor is on it.
    Card(usize, usize),
    /// The receipt the last answer given on a card left on this bot's page.
    Receipt,
    /// The one line of the expired questions' group at this index of the page's items.
    Expired(usize),
    /// An empty line.
    Blank,
}

/// The lines a question card at rest takes over its answers: its head and its question.
pub const CARD_HEAD_LINES: usize = 2;

// ───────────────────────────────────────────────────────────────────
// 3. THE PANE AND ITS ROWS
// ───────────────────────────────────────────────────────────────────

/// The display lines the transcript viewer reads, the whole transcript at the body's width.
pub fn viewer_lines(state: &State) -> Vec<ChatLine> {
    chat_lines(state, viewer_width(state))
}

/// The columns the viewer's lines wrap to: the whole body less the one-column margin each side.
pub fn viewer_width(state: &State) -> usize {
    usize::from(state.size.cols).saturating_sub(2).max(1)
}

/// The rows the viewer draws lines in: the whole body, since its keys take the footer.
pub fn viewer_rows(state: &State) -> usize {
    state.body_rows().max(1)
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

/// Whether the chat composer draws its rounded frame: a body of nine rows or more with a bot chosen.
///
/// The composer draws in every state a chosen bot's read can leave the pane in, loading and failed
/// included, so a key that types always types into a row the screen shows.
pub fn chat_composer_framed(state: &State) -> bool {
    state.body_rows() >= COMPOSER_FRAMED_ROWS && state.chat_view.bot.is_some()
}

/// Whether the framed composer draws its rule above the input. While the open card holds the keys
/// the composer row carries only the card's notice, so the card's own bottom border sets it off
/// and the conversation keeps the row the rule would take.
pub fn chat_composer_ruled(state: &State) -> bool {
    chat_composer_framed(state) && !card_holds_keys(state)
}

/// The rows the composer's rule takes: one while it draws, none otherwise.
fn chat_rule_rows(state: &State) -> usize {
    if chat_composer_ruled(state) {
        COMPOSER_FRAME_ROWS
    } else {
        0
    }
}

/// Whether the bots panel holds the keys, so the page draws as the panel's preview of the shown
/// bot: the panel's zone holds them, no sheet, menu or prompt is open and the chat rests.
///
/// The health sheet is not counted: while it is open it covers the whole page and takes every
/// click, so the page column reads the preview whenever the panel's zone holds the keys. The
/// preview's delivery row reads the run detail the preview keeps for the shown bot's last run
/// rather than the sheet's, so the row draws with the sheet closed too.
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

/// The rows the page draws above its timeline: the schedule line once the bot's timeline has read,
/// and the line that names a source it could not read. None under a bare composer, where every row
/// the body has goes to the conversation. While the panel holds the keys the page leads with its
/// preview title line instead, one row whatever the schedule and unread lines would take.
pub fn chat_top_rows(state: &State) -> usize {
    if state.chat_view.bot.is_some() && page_previewed(state) {
        return 1;
    }
    if !chat_composer_framed(state) {
        return 0;
    }
    usize::from(page_schedule(state).is_some()) + usize::from(page_unread(state).is_some())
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

/// The search line drawn above the composer while a search is open: the transcript search's text,
/// its place among the matches and its keys, or the history search's text and keys.
pub fn chat_search_line(state: &State) -> Option<String> {
    // The rename prompt stands where a search line would, so it takes the row here. The pane draws that row through `rename_line` at its own width, and this unclipped
    // form only counts the row.
    if let Some(prompt) = &state.rename {
        return Some(rename_line(&prompt.text, usize::MAX));
    }
    if let Some(search) = &state.transcript_search {
        let found = transcript_matches(state).len();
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
pub(super) fn chat_head_rows(state: &State) -> usize {
    chat_top_rows(state)
        + usize::from(chat_notice_row(state))
        + usize::from(chat_held_step(state).is_some())
        + usize::from(chat_search_line(state).is_some())
        + usize::from(chat_queued_line(state).is_some())
        + chat_file_list_rows(state)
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

/// The rows the composer takes with a one-row draft: its frame and the line inside it, or its one
/// bare row under the height the frame needs.
pub(super) fn chat_composer_rows(state: &State) -> usize {
    if chat_composer_framed(state) {
        1 + chat_rule_rows(state)
    } else {
        1
    }
}

/// The rows the transcript draws in: the body less the caption, the composer as it draws and the
/// folded ask.
pub fn chat_transcript_rows(state: &State) -> usize {
    let composer = if chat_composer_framed(state) {
        chat_draft_drawn_rows(state) + chat_rule_rows(state)
    } else {
        1
    };
    state
        .body_rows()
        .saturating_sub(chat_head_rows(state) + composer)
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

/// Whether the open card of the shown bot holds the keys, so the composer row carries the card's
/// notice in place of a prompt.
pub fn card_holds_keys(state: &State) -> bool {
    let Some(overlay) = state.overlay.as_ref() else {
        return false;
    };
    let Some(bot) = state.chat_view.bot.as_ref() else {
        return false;
    };
    state.overlay_view.on_card && overlay.item.bot_id == bot.0
}

/// The shown bot's name in capitals, the label the framed composer's top rule carries at its far
/// end so the reader sees where a send goes without the input row giving up a column for it.
/// Absent on a bare composer and while the card's notice stands in the row, since neither draws
/// the rule.
pub fn composer_label(state: &State) -> Option<String> {
    if !chat_composer_ruled(state) {
        return None;
    }
    let bot = state.chat_view.bot.as_ref()?;
    Some(crate::text::printable(&crate::state::bot_name(state, &bot.0)).to_uppercase())
}

/// The columns one draft row holds: the composer width less the two the prompt takes, and less the
/// blank and side after the row where the input draws its frame. The prompt opens the row in the
/// page's own text column, so nothing stands in front of it.
pub fn chat_draft_width(state: &State) -> usize {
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
/// window keeps three rows, up to `COMPOSER_MAX_ROWS`, six.
pub fn chat_draft_drawn_rows(state: &State) -> usize {
    if !chat_composer_framed(state) {
        return 1;
    }
    let room = 1 + chat_window_rows_one_row(state).saturating_sub(3);
    chat_draft_rows(state)
        .len()
        .min(COMPOSER_MAX_ROWS)
        .min(room)
        .max(1)
}

// ───────────────────────────────────────────────────────────────────
// 4. THE TEXT COLUMN
// ───────────────────────────────────────────────────────────────────

/// The widest the transcript's text column grows, so a line stays readable on a wide terminal.
pub(super) const CHAT_TEXT_MAX: usize = 100;

/// The column a turn's speaker and body text start on: the five cells of the head's time and the
/// two spaces after it.
const SPEAKER_COLUMN: usize = 7;

/// The column that text starts on where one view fills the frame: the mark and a space, so a narrow
/// line spends its cells on words.
const NARROW_TEXT_COLUMN: usize = 2;

/// The column a turn's words start on at the state's width. The wrap, the draw and the copy all
/// read it here, so a copy never cuts words the draw put further left.
pub fn text_column(state: &State) -> usize {
    match state.size.cols < RULED_SIDEBAR_FROM {
        true => NARROW_TEXT_COLUMN,
        false => SPEAKER_COLUMN,
    }
}

/// A message's text as the lines its turn draws: split on each line feed, made printable and
/// wrapped to the text column, with the indent each line came with kept inside that column.
///
/// The column leaves the cells before the speaker's column for the head's time and the turn's
/// mark, and never grows past its own widest measure, so a reply reads as one column on a
/// terminal of any width.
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

/// The cells a turn's text takes at a pane width: the columns before the speaker's column are
/// the head's time and the mark's hang, never past the column's widest measure.
pub(super) fn chat_text_budget(state: &State, width: usize) -> usize {
    width
        .saturating_sub(text_column(state))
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
// 5. THE TRANSCRIPT WINDOW
// ───────────────────────────────────────────────────────────────────

/// Every display line of the page in time order, with the working line and the stale note after it.
///
/// A turn is its head and its text lines, and one blank line stands between two turns, so a reply
/// never sits against the message above it. A run is its head row and the detail row under it
/// where the read carries one, and runs in a row stand together under one blank; a question is a
/// card under a blank of its own. A day line opens every day the page draws, the
/// first one included, under a blank that sets it off from the page's top line, so the page always
/// says which day its turns belong to.
pub fn chat_lines(state: &State, width: usize) -> Vec<ChatLine> {
    page_lines(state, &page_items(state), width)
}

/// The display lines of the page's items, the items as `page_items` gives them.
pub fn page_lines(state: &State, items: &[PageItem], width: usize) -> Vec<ChatLine> {
    let mut lines = Vec::new();
    let mut day: Option<i64> = None;
    let mut last_was_run = false;
    let mut card_spacer = None;
    // An open group's cards stand under its line in the order they were asked, so their own days
    // draw no day line between them and the group.
    let mut grouped: Vec<&str> = Vec::new();
    for (at, item) in items.iter().enumerate() {
        let in_group =
            matches!(item, PageItem::Card(card) if grouped.contains(&card.id.0.as_str()));
        let item_day = match in_group {
            true => day,
            false => page_item_at(state, item).map(|at| local_day(state, at)),
        };
        if let Some(now) = item_day {
            if day != Some(now) {
                lines.push(ChatLine::Blank);
                lines.push(ChatLine::Day(now));
                last_was_run = false;
            }
        }
        day = item_day.or(day);
        match item {
            PageItem::Message(index) => {
                if !lines.is_empty() {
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
                if !lines.is_empty() && !last_was_run {
                    lines.push(ChatLine::Blank);
                }
                lines.push(ChatLine::Event(at, 0));
                if run.detail.is_some() {
                    lines.push(ChatLine::Event(at, 1));
                }
                last_was_run = true;
            }
            PageItem::Card(card) => {
                if !lines.is_empty() {
                    if card_overlay(state, card).is_some() {
                        card_spacer = Some(lines.len());
                    }
                    lines.push(ChatLine::Blank);
                }
                let rows = card_rows(state, card, width);
                lines.extend((0..rows).map(|row| ChatLine::Card(at, row)));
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
    }
    // A receipt says what the last card answer decided, so a question standing on the page since
    // takes its place rather than sit above a line about an older one.
    let carded = items.iter().any(|item| matches!(item, PageItem::Card(_)));
    if page_receipt(state).is_some() && !carded {
        if !lines.is_empty() {
            lines.push(ChatLine::Blank);
        }
        lines.push(ChatLine::Receipt);
    }
    if let Some(failed) = chat_failed_turn(state) {
        if !lines.is_empty() {
            lines.push(ChatLine::Blank);
        }
        lines.extend(
            chat_text_rows(state, &failed.text, width)
                .into_iter()
                .map(|(line, _)| ChatLine::FailedText(line)),
        );
        lines.push(ChatLine::FailedNote);
    }
    if state.chat_view.sending_to_chosen().is_some() {
        if !lines.is_empty() {
            lines.push(ChatLine::Blank);
        }
        lines.push(ChatLine::Working);
    }
    if state.chat.pane_state() == PaneState::Stale {
        if !lines.is_empty() {
            lines.push(ChatLine::Blank);
        }
        lines.push(ChatLine::StaleNote);
    }
    // The open card's border can separate it from the preceding turn when that single
    // spacer would otherwise push the start of the conversation out of view.
    if let Some(at) = card_spacer {
        if lines.len() == chat_window_rows(state) + 1 {
            lines.remove(at);
        }
    }
    lines
}

/// The open prompt, while it answers on this card.
pub fn card_overlay<'a>(state: &'a State, card: &ItemEntry) -> Option<&'a Overlay> {
    let overlay = state.overlay.as_ref()?;
    (state.overlay_view.on_card && overlay.item_id == card.id).then_some(overlay)
}

/// The answers a card at rest offers, one line each: the question's own options, or the two ways
/// to decide. The replies that need a line of their own, such as a typed one, wait on the open card.
pub fn resting_replies(card: &ItemEntry) -> Vec<ListRow> {
    match card.options.is_empty() {
        true => vec![ListRow::Approve, ListRow::Deny],
        false => (0..card.options.len()).map(ListRow::Choice).collect(),
    }
}

/// The lines one card takes on the page: its head, its question and its answers at rest, and its
/// head over the whole answer flow while the cursor is on it.
pub fn card_rows(state: &State, card: &ItemEntry, width: usize) -> usize {
    match card_overlay(state, card) {
        Some(overlay) => 1 + card_content(state, overlay, card_width(width)).lines.len(),
        None => CARD_HEAD_LINES + resting_replies(card).len(),
    }
}

/// Whether the open question takes the whole page and hides the list, as it does on a terminal
/// too narrow, or with a conversation too short, for its card.
pub fn question_page(state: &State) -> bool {
    state.overlay_view.on_card
        && !state.too_small()
        && (state.size.cols < QUESTION_PAGE_BELOW || chat_window_rows(state) < QUESTION_CARD_ROWS)
}

/// The rows the question page draws in: all of them between the header line and the status bar.
pub fn question_rect(state: &State) -> Rect {
    Rect::new(0, 1, state.size.cols, state.size.rows.saturating_sub(2))
}

/// Whether a sheet, the menu or the viewer draws over the rows the open question stands in. The
/// question page draws last over the whole body, so only the run sheet replaces it.
fn question_covered(state: &State) -> bool {
    if question_page(state) {
        return state.run_sheet();
    }
    state.palette.is_some()
        || state.help.is_some()
        || state.health.is_some()
        || state.viewer.is_some()
        || crate::state::chat_fields_open(state)
}

/// The open question's content at the state's size, with the frame that draws it: what the window
/// shows of the question and of the chosen answer.
fn open_question(state: &State) -> Option<(Content, QuestionFrame)> {
    let overlay = state.overlay.as_ref()?;
    if !state.overlay_view.on_card || state.too_small() {
        return None;
    }
    let content = card_content(state, overlay, card_width(chat_width(state)));
    let shown = match question_covered(state) {
        true => Vec::new(),
        false => card_lines_shown(state),
    };
    // The card's head is its line 0, so its answer line `n` is the card's line `n + 1`.
    let drawn = |(start, end): (usize, usize)| (start..end).all(|line| shown.contains(&(line + 1)));
    let asked = drawn(content.question);
    let chosen = content
        .chosen
        .as_ref()
        .is_some_and(|chosen| drawn(chosen.lines));
    let frame = question_frame(state, overlay, &content, asked, chosen);
    Some((content, frame))
}

/// The record of what was seen of the open question once a frame of this state was drawn, absent
/// while no question is open on the page.
pub fn question_seen_after(state: &State) -> Option<QuestionSeen> {
    let (_, frame) = open_question(state)?;
    Some(QuestionSeen::after(state.question_seen.as_ref(), frame))
}

/// What the drawn frames showed of the open question so far, which is what the keys that send an
/// answer ask before they act.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Reading {
    /// Every line of the question was drawn.
    pub question: bool,
    /// The last frame drew the chosen answer as the one `Enter` acts on, and all its lines were.
    pub answer: bool,
}

/// How much of the open question was seen, with nothing seen while no question is open.
pub fn reading(state: &State) -> Reading {
    let (Some((_, frame)), Some(seen)) = (open_question(state), state.question_seen.as_ref())
    else {
        return Reading::default();
    };
    Reading {
        question: question_read(seen, &frame),
        answer: answer_read(seen, &frame),
    }
}

/// Where the view of the open question starts next, so that it goes on from the last line that was
/// drawn: the first line of the question's view and of the chosen answer's.
///
/// One line stays in sight where the view has a second row for it. The start is counted from what
/// was drawn and not from where the view stands, so pressing twice before a frame skips no line.
pub fn read_on(state: &State) -> Option<(usize, usize)> {
    let (content, frame) = open_question(state)?;
    let seen = state.question_seen.as_ref()?;
    let next = |read: usize, rows: usize| read.saturating_sub(usize::from(rows > 1));
    let asked = seen.asked_of(&frame);
    if asked < content.asked.of {
        let rows = content.asked.end - content.asked.start;
        return Some((next(asked, rows), state.overlay_view.answer_top));
    }
    let rows = content
        .chosen
        .as_ref()
        .map_or(0, |chosen| chosen.part.end - chosen.part.start);
    Some((
        state.overlay_view.question_top,
        next(seen.answer_of(&frame), rows),
    ))
}

/// The part of the question the open card draws, absent while no question is open on the page.
pub fn asked_part(state: &State) -> Option<crate::state::Part> {
    open_question(state).map(|(content, _)| content.asked)
}

/// The part of the chosen answer the open card draws, absent while none is chosen.
pub fn chosen_part(state: &State) -> Option<crate::state::Part> {
    open_question(state).and_then(|(content, _)| content.chosen.map(|chosen| chosen.part))
}

/// Whether `Enter` on the open question reads on once this frame is drawn, rather than chooses or
/// sends.
pub fn enter_reads_on(state: &State) -> bool {
    open_question(state).is_some_and(|(content, _)| content.unread)
}

/// Whether the open prompt answers on a card of the shown bot's page.
pub fn page_holds_card(state: &State) -> bool {
    let (Some(overlay), Some(bot)) = (state.overlay.as_ref(), state.chat_view.bot.as_ref()) else {
        return false;
    };
    state.overlay_view.on_card && overlay.item.bot_id == bot.0
}

/// The receipt the shown bot's page draws, absent when the last card answer went to another bot.
pub fn page_receipt(state: &State) -> Option<&crate::state::Receipt> {
    let bot = state.chat_view.bot.as_ref()?;
    state
        .receipt
        .as_ref()
        .filter(|receipt| receipt.bot == bot.0)
}

/// The lines of the open prompt's card the transcript window draws, by their place in the card.
/// Empty while no prompt answers on a card of the shown page, or its card is out of the window.
pub fn card_lines_shown(state: &State) -> Vec<usize> {
    let Some(overlay) = state.overlay.as_ref() else {
        return Vec::new();
    };
    // The question page holds all its lines at once.
    if question_page(state) {
        let content = card_content(state, overlay, card_width(chat_width(state)));
        return (0..=content.lines.len()).collect();
    }
    let items = page_items(state);
    let Some(at) = items
        .iter()
        .position(|item| matches!(item, PageItem::Card(card) if card.id == overlay.item_id))
    else {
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

/// Whether the page draws the open card's question lines, and the whole of the reply at `row` and
/// of the grant's confirming question where they are asked for.
///
/// It says where the page stands and not what was read: a question taller than its room draws part
/// of its lines, and `reading` tells whether the rest was seen.
pub fn card_shows(state: &State, row: Option<usize>, confirm: bool) -> bool {
    let Some(overlay) = state.overlay.as_ref() else {
        return false;
    };
    let shown = card_lines_shown(state);
    let content = card_content(state, overlay, card_width(chat_width(state)));
    // The card's head is its line 0, so its answer line `n` is the card's line `n + 1`.
    let drawn = |(start, end): (usize, usize)| {
        start < end && (start..end).all(|line| shown.contains(&(line + 1)))
    };
    drawn(content.question)
        && row.is_none_or(|index| content.rows.get(index).is_some_and(|range| drawn(*range)))
        && (!confirm || content.confirm.is_some_and(drawn))
}

/// The scroll that ends the transcript window on the open prompt's card, so the whole card the
/// window can hold is drawn. Absent while no card of the shown page holds the prompt, or the
/// window already draws the card's last line.
pub fn card_scroll(state: &State) -> Option<usize> {
    let overlay = state.overlay.as_ref()?;
    let items = page_items(state);
    let at = items
        .iter()
        .position(|item| matches!(item, PageItem::Card(card) if card.id == overlay.item_id))?;
    let lines = chat_lines(state, chat_width(state));
    let last = lines
        .iter()
        .rposition(|line| matches!(line, ChatLine::Card(item, _) if *item == at))?;
    let ChatLine::Card(_, last_row) = lines[last] else {
        return None;
    };
    // A card whose last line the window already draws needs no move.
    if card_lines_shown(state).contains(&last_row) {
        return None;
    }
    Some(lines.len().saturating_sub(last + 1))
}

/// The scroll that ends the transcript window on the last line of the open card's question, so a
/// window too short for the whole card still draws the whole ask. Absent while no card of the shown
/// page holds the prompt.
pub fn ask_scroll(state: &State) -> Option<usize> {
    let overlay = state.overlay.as_ref()?;
    let items = page_items(state);
    let at = items
        .iter()
        .position(|item| matches!(item, PageItem::Card(card) if card.id == overlay.item_id))?;
    let width = chat_width(state);
    let lines = chat_lines(state, width);
    let head = lines
        .iter()
        .position(|line| matches!(line, ChatLine::Card(item, 0) if *item == at))?;
    // The card's head is its line 0, so the question's last content line is the card's line `end`.
    let (_, end) = card_content(state, overlay, card_width(width)).question;
    Some(lines.len().saturating_sub(head + end + 1))
}

/// Whether a display line opens an entry of the page: a turn's head, a run's head row or a card's
/// head. The card's own cut at rest opens only at such a line, so no entry draws without its start.
fn opens_entry(line: &ChatLine) -> bool {
    matches!(
        line,
        ChatLine::Head(_)
            | ChatLine::Event(_, 0)
            | ChatLine::Card(_, 0)
            | ChatLine::Receipt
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
            | ChatLine::Card(..)
            | ChatLine::Receipt
            | ChatLine::Expired(_)
    )
}

/// The messages whose whole turn stands above the first drawn line at `start`: a turn counts once
/// its last line — its last text line — stands above the window, so a turn the window cuts in half
/// counts as on screen, not above it.
fn turns_above(lines: &[ChatLine], start: usize) -> usize {
    let mut count = 0;
    let mut at = 0;
    while at < start {
        if matches!(lines[at], ChatLine::Head(_)) {
            let mut end = at + 1;
            while end < lines.len() && matches!(lines[end], ChatLine::Text(_)) {
                end += 1;
            }
            if end > start {
                break;
            }
            count += 1;
            at = end;
        } else {
            at += 1;
        }
    }
    count
}

/// The transcript's display lines holding the search text, as indexes into `chat_lines`, oldest
/// first, so a reply that lands at the end keeps every earlier match at its index. Each message is
/// searched as its logical text: a soft wrap joins consecutive rows the way the copy path joins
/// them, hard line breaks and message boundaries stop a match, and each hit maps to the first
/// display row holding its first character. A run of whitespace counts as one space in the text
/// and in the search, so a soft wrap that lands inside a run of spaces finds the same phrase the
/// unwrapped row does. An empty search text holds no match.
pub fn transcript_matches(state: &State) -> Vec<usize> {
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
    let lines = chat_lines(state, chat_width(state));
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
            crate::text::markdown::Join::Space => {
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

/// The rows the marker for the messages below the window takes. A window of four rows or more
/// gives it its own row and the blank above it, except a five-row window, which gives it the
/// marker alone. A three-row window gives it the marker alone too. A shorter window gives it
/// nothing, so its rows stay with the messages. The rows left for messages are therefore never
/// exactly three, which is too few to hold the earlier marker, a blank and one message line.
pub(super) fn chat_marker_rows(rows: usize) -> usize {
    match rows {
        0..=2 => 0,
        3 | 5 => 1,
        _ => 2,
    }
}

/// The rows a scrolled window gives the lines above the scroll position, and whether the blank
/// that sets the jump marker off them is among the rows it has.
///
/// The earlier marker and the blank under it take two rows and the jump marker one, so a window
/// of four rows draws a single line. The blank above the jump marker is the first row spent: only
/// a window with a line to spare, under a marker that keeps such a blank, spends one on it.
pub(super) fn chat_scrolled_room(rows: usize) -> (usize, bool) {
    let room = rows.saturating_sub(3);
    let blank = room > 1 && chat_marker_rows(rows) > 1;
    (room.saturating_sub(usize::from(blank)), blank)
}

/// The largest scroll a window of these rows takes over a transcript of this many lines.
///
/// A scrolled window hides its rows behind the markers, so its last step is the one that brings
/// the first line to the top of the lines it draws. A window of three rows or fewer keeps the room
/// its marker rows leave it. A transcript that fits needs no marker or scroll.
fn scroll_limit(rows: usize, len: usize) -> usize {
    if len <= rows {
        0
    } else if rows > 3 {
        len.saturating_sub(chat_scrolled_room(rows).0)
    } else {
        len.saturating_sub(rows.saturating_sub(chat_marker_rows(rows)))
    }
}

/// The row above a window: the chip counting the display lines above it, with the count of the
/// messages wholly above it where there are any, or a blank where nothing is above.
///
/// A blank row is the honest first row at the top of the conversation, where a count of zero would
/// claim there are earlier lines to page up to.
fn earlier_row(earlier: usize, lines_above: usize) -> ChatLine {
    match (earlier, lines_above) {
        (0, 0) => ChatLine::Blank,
        (0, lines) => ChatLine::EarlierLines(lines),
        (count, lines) => ChatLine::Earlier(count, lines),
    }
}

/// The lines a scrolled window draws: the marker for the lines above it, the blank under it, the
/// last lines above the scroll position and the jump marker, with the blank above the marker where
/// the window has the row.
///
/// The lines are cut by line rather than at the start of a turn, so every row the window has draws
/// a line of the conversation and one notch moves the text by one line. A cut that lands inside a
/// turn leaves that turn's mark and its first lines above the window, on the rows the reader
/// scrolled past.
fn scrolled_window(lines: &[ChatLine], rows: usize, scroll: usize) -> Vec<ChatLine> {
    let (room, blank) = chat_scrolled_room(rows);
    let end = lines.len() - scroll;
    let start = end - room;
    // A message counts as above the window once its whole turn stands above the first line the
    // window draws.
    let earlier = turns_above(lines, start);
    // A message counts as below the window only while its first line is still to come.
    let newer = lines[end..]
        .iter()
        .filter(|line| matches!(line, ChatLine::Head(_)))
        .count();
    let mut window = vec![earlier_row(earlier, start), ChatLine::Blank];
    window.extend(lines[start..end].iter().cloned());
    if blank {
        window.push(ChatLine::Blank);
    }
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
        start: len - (rows - 2),
        end: len,
        marker: true,
    }
}

/// Whether the window at rest keeps whole entries rather than cut by line: while the open card
/// holds the keys, and over a card at rest with more answers than the window has rows, which the
/// line cut would draw without the question they answer.
fn cuts_by_entry(state: &State, lines: &[ChatLine], rows: usize) -> bool {
    let of_card = |line: &&ChatLine| matches!(line, ChatLine::Card(..));
    let foot = lines.iter().rev().take_while(of_card).count();
    page_holds_card(state) || foot + 2 > rows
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
    if let Some(at) = entries.iter().copied().find(|at| 2 + (len - at) <= rows) {
        return RestWindow {
            start: at,
            end: len,
            marker: true,
        };
    }
    // Drop status lines alone without claiming any conversation is hidden.
    if entries.last().is_some_and(|at| {
        len.saturating_sub(rows) <= *at && !lines[at + rows - 2..len].iter().any(entry_line)
    }) {
        return tail;
    }
    if let Some(at) = entries.last().copied() {
        return RestWindow {
            start: at,
            end: at + rows - 3,
            marker: true,
        };
    }
    tail
}

/// The line past the last one the card window draws, counted in the page's display lines.
///
/// A typed answer ends the window on the card's last line, the typed one. A cursor the page
/// follows ends it there too while the question still fits above it, so the status line saying
/// what `Enter` does stays in sight; on a card too tall for that, the window ends where it keeps
/// the question and the cursor's reply both, or on the reply alone when even those two do not fit.
/// Absent while no card on the page holds the keys, or the card neither takes typing nor follows
/// its cursor.
fn card_window_end(
    state: &State,
    lines: &[ChatLine],
    width: usize,
    rows: usize,
    follow: bool,
) -> Option<usize> {
    let overlay = state.overlay.as_ref()?;
    let typing = overlay.phase == crate::state::Phase::Typing;
    if !state.overlay_view.on_card || !(typing || follow) {
        return None;
    }
    let items = page_items(state);
    let at = items
        .iter()
        .position(|item| matches!(item, PageItem::Card(card) if card.id == overlay.item_id))?;
    let head = lines
        .iter()
        .position(|line| matches!(line, ChatLine::Card(item, 0) if *item == at))?;
    let card_end = lines
        .iter()
        .rposition(|line| matches!(line, ChatLine::Card(item, _) if *item == at))?
        + 1;
    if typing {
        return Some(card_end);
    }
    // The card's head is its line 0, so its content line `n` stands at `head + 1 + n`.
    let content = card_content(state, overlay, card_width(width));
    let question = head + 1 + content.question.0;
    let reply_end = state
        .overlay_view
        .cursor
        .and_then(|index| content.rows.get(index))
        .map_or(head + 1 + content.question.1, |(_, end)| head + 1 + end);
    let end_at = |room: usize| {
        if card_end.saturating_sub(room) <= question {
            card_end
        } else {
            (question + room).max(reply_end).min(card_end)
        }
    };
    let below = card_end < lines.len();
    let end = end_at(rows.saturating_sub(1 + usize::from(below)));
    // A window that stops short of the card's end has lines under it, and their marker takes a row.
    if end < lines.len() && !below {
        return Some(end_at(rows.saturating_sub(2)));
    }
    Some(end)
}

/// The scroll that brings the reply under the open card's cursor into the card window, with the
/// question above it wherever both fit. Absent while no card on the page holds the prompt.
pub fn cursor_scroll(state: &State) -> Option<usize> {
    let width = chat_width(state);
    let lines = chat_lines(state, width);
    let end = card_window_end(state, &lines, width, chat_window_rows(state), true)?;
    Some(lines.len() - end)
}

/// The window the open card takes while it is typed into or follows its cursor, and the page
/// stands where it moved to show the card: the card's lines down to the window's end.
///
/// It draws one marker row over the card's lines and, when lines follow the window, one under
/// them, with no blank beside either. The words being written, or the reply an `Enter` would arm
/// or send, are what the operator must see, and a short window keeps the question above them
/// whenever both fit. The card's head comes back once the typing ends. Absent while no card takes
/// typing or follows its cursor, the page stands elsewhere, or a typed card stands too near the
/// top to need the window.
fn card_window(
    state: &State,
    lines: &[ChatLine],
    width: usize,
    rows: usize,
    scroll: usize,
) -> Option<Vec<ChatLine>> {
    let follow = state.overlay_view.follows_cursor;
    let end = card_window_end(state, lines, width, rows, follow)?;
    if lines.len() - end != scroll {
        return None;
    }
    let below = scroll > 0;
    let room = rows - 1 - usize::from(below);
    let typing = state
        .overlay
        .as_ref()
        .is_some_and(|overlay| overlay.phase == crate::state::Phase::Typing);
    if end <= room && typing {
        return None;
    }
    let start = end.saturating_sub(room);
    // A message counts as above the window once its whole turn stands above the first line drawn.
    let above = turns_above(lines, start);
    let mut window = vec![earlier_row(above, start)];
    window.extend(lines[start..end].iter().cloned());
    if below {
        let newer = lines[end..]
            .iter()
            .filter(|line| matches!(line, ChatLine::Head(_)))
            .count();
        window.push(ChatLine::Newer(newer));
    }
    Some(window)
}

/// The lines the transcript window draws at rest, top first.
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
fn rest_lines(lines: &[ChatLine], rows: usize, card_open: bool) -> Vec<ChatLine> {
    let rest = rest_window(lines, rows, card_open);
    // Only the card's own cut stops short of the transcript's end, under an entry too tall for
    // the window, and the marker that names the lines below it takes a row of its own.
    let below = rest.end < lines.len();
    if !rest.marker {
        return lines[rest.start..rest.end].to_vec();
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
                return window;
            }
        }
    }
    // No day line reaches: the window keeps the earlier marker row it always had, and a message
    // counts as above it once its whole turn stands above the first line drawn.
    let mut window = vec![
        earlier_row(turns_above(lines, rest.start), rest.start),
        ChatLine::Blank,
    ];
    window.extend(lines[rest.start..rest.end].iter().cloned());
    if below {
        window.push(ChatLine::Below(below_count(lines, rest.end)));
    }
    window
}

/// The entries a window that stops short of the transcript's end hides below it: the count the
/// marker under the window names.
fn below_count(lines: &[ChatLine], end: usize) -> usize {
    lines[end..]
        .iter()
        .filter(|line| {
            matches!(
                line,
                ChatLine::Text(_) | ChatLine::Head(_) | ChatLine::Event(..) | ChatLine::Card(..)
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
    let lines = chat_lines(state, width);
    let mut window = transcript_window(state, &lines, width, rows);
    if state.chat_view.scroll_from_bottom == 0 && !page_holds_card(state) {
        window = keep_question(&lines, rows, window);
    }
    keep_open_card(state, &lines, rows, window)
}

/// The window with the open card whole in it. A card that fills the window leaves no row for the
/// markers a cut window draws, and a window that spent rows on them would cut the card's answers.
/// A page the operator scrolled up from the card keeps its lines.
fn keep_open_card(
    state: &State,
    lines: &[ChatLine],
    rows: usize,
    window: Vec<ChatLine>,
) -> Vec<ChatLine> {
    let Some(overlay) = state.overlay.as_ref().filter(|_| page_holds_card(state)) else {
        return window;
    };
    let items = page_items(state);
    let Some(at) = items
        .iter()
        .position(|item| matches!(item, PageItem::Card(card) if card.id == overlay.item_id))
    else {
        return window;
    };
    let of_card = |line: &ChatLine| matches!(line, ChatLine::Card(item, _) if *item == at);
    let (Some(head), Some(last)) = (
        lines.iter().position(of_card),
        lines.iter().rposition(of_card),
    ) else {
        return window;
    };
    let card = &lines[head..=last];
    let scrolled_away = state.chat_view.scroll_from_bottom > lines.len() - (last + 1);
    let drawn = window.iter().filter(|line| of_card(line)).count();
    if scrolled_away || drawn == card.len() || card.len() > rows {
        return window;
    }
    let mut window = vec![ChatLine::Blank; rows - card.len()];
    window.extend_from_slice(card);
    window
}

/// The window at rest with a question at rest whole enough to read. Answers with no question above
/// them say nothing, so a window that would cut the question off its last card starts on the
/// question instead: as many answers as fit follow it, then the count of the lines left out and the
/// status lines that stand under the card.
fn keep_question(lines: &[ChatLine], rows: usize, window: Vec<ChatLine>) -> Vec<ChatLine> {
    let last = lines.iter().rposition(entry_line);
    let Some((last, card)) = last.and_then(|at| match lines[at] {
        ChatLine::Card(card, _) => Some((at, card)),
        _ => None,
    }) else {
        return window;
    };
    let is = |line: &ChatLine, row: usize| matches!(line, ChatLine::Card(at, of) if *at == card && *of == row);
    let answers = |line: &ChatLine| matches!(line, ChatLine::Card(at, of) if *at == card && *of >= CARD_HEAD_LINES);
    let cut = window.iter().any(answers) && !window.iter().any(|line| is(line, 1));
    let status: Vec<&ChatLine> = lines[last + 1..]
        .iter()
        .filter(|line| !matches!(line, ChatLine::Blank))
        .collect();
    let Some(question) = lines.iter().position(|line| is(line, 1)).filter(|_| cut) else {
        return window;
    };
    let room = rows.saturating_sub(status.len());
    // Beside a status the question needs its own row and the one that counts its answers.
    if room == 0 || (room == 1 && !status.is_empty()) {
        return window;
    }
    let end = last + 1;
    let mut kept = Vec::with_capacity(rows);
    if end - question <= room {
        kept.extend_from_slice(&lines[question..end]);
    } else if room == 1 {
        kept.push(lines[question].clone());
    } else {
        // A window with a row to spare still says how much stands above.
        if room > 3 {
            kept.push(earlier_row(turns_above(lines, question), question));
        }
        let stop = question + room - 1 - kept.len();
        kept.extend_from_slice(&lines[question..stop]);
        kept.push(ChatLine::Below(end - stop));
    }
    kept.extend(status.into_iter().cloned());
    kept
}

/// The lines the transcript window draws before the open card claims its rows.
fn transcript_window(
    state: &State,
    lines: &[ChatLine],
    width: usize,
    rows: usize,
) -> Vec<ChatLine> {
    let len = lines.len();
    let scroll = state
        .chat_view
        .scroll_from_bottom
        .min(scroll_limit(rows, len));
    if rows > 3 {
        if len > rows {
            if let Some(window) = card_window(state, lines, width, rows, scroll) {
                return window;
            }
        }
        return if scroll > 0 {
            scrolled_window(lines, rows, scroll)
        } else {
            let window = rest_lines(lines, rows, cuts_by_entry(state, lines, rows));
            if page_holds_card(state) {
                pin_open_card(window, rows)
            } else {
                window
            }
        };
    }
    // A window of three rows or fewer keeps the whole-turn cut and the scroll step it always had,
    // so its few rows stay with the conversation rather than with markers.
    let marker = chat_marker_rows(rows);
    let tail = if scroll > 0 { marker } else { 0 };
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
                        ChatLine::Working
                            | ChatLine::StaleNote
                            | ChatLine::FailedText(_)
                            | ChatLine::FailedNote
                    ))
        };
        if let Some(first) = lines.iter().position(keeps) {
            end = lines[..end]
                .iter()
                .rposition(keeps)
                .map_or(first + 1, |at| at + 1);
        }
    }
    let mut window = lines[end.saturating_sub(room)..end].to_vec();
    // The marker is the jump-to-bottom button, so it stands whenever the window is scrolled, also
    // when the scroll hides only the lines under the newest message and it has no message to count.
    if tail > 0 {
        if tail > 1 {
            window.push(ChatLine::Blank);
        }
        let newer = lines[end..]
            .iter()
            .filter(|line| matches!(line, ChatLine::Head(_)))
            .count();
        window.push(ChatLine::Newer(newer));
    }
    window
}

/// The open question is the operator's next step, so it stands on the input like the place they
/// type: the rows a short transcript leaves over go between the conversation and the card, and
/// the conversation still reads from the top. A window whose last line is not the card, such as
/// one closing on a receipt, keeps its rows where they are.
fn pin_open_card(mut window: Vec<ChatLine>, rows: usize) -> Vec<ChatLine> {
    let spare = rows.saturating_sub(window.len());
    let Some(ChatLine::Card(card, _)) = window.last().cloned() else {
        return window;
    };
    if spare == 0 {
        return window;
    }
    let Some(head) = window
        .iter()
        .position(|line| matches!(line, ChatLine::Card(at, _) if *at == card))
    else {
        return window;
    };
    window.splice(head..head, std::iter::repeat_n(ChatLine::Blank, spare));
    window
}

/// The largest scroll the window takes: the display lines that do not fit above it, so the last
/// step still reaches the first line. A transcript that fits its window whole takes no scroll.
pub fn chat_max_scroll(state: &State) -> usize {
    let rows = chat_window_rows(state);
    let len = chat_lines(state, chat_width(state)).len();
    scroll_limit(rows, len)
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
    /// The scroll one page up from the window at rest makes, its first line still drawn.
    pub from_rest: usize,
    /// The scroll one page up from a scrolled window makes, its last line still drawn.
    pub page: usize,
}

/// The transcript window's scroll steps at the state's size.
///
/// The scroll counts display lines up from the transcript's last line. Under the line cut the
/// window at rest ends on that line; under the card's own cut it can stop short of it, and the
/// steps then count from the line that window really ends on. A page keeps one line of the text in
/// view, so the line the window drew before the key is the last one it draws after: no line of the
/// conversation is a page away from the ones drawn.
pub fn chat_scroll(state: &State) -> ChatScroll {
    let rows = chat_window_rows(state);
    let lines = chat_lines(state, chat_width(state));
    let len = lines.len();
    let rest = rest_window(&lines, rows, cuts_by_entry(state, &lines, rows));
    let most = scroll_limit(rows, len);
    let base = len.saturating_sub(rest.end);
    // A window of three rows or fewer keeps the page it always had.
    let page = if rows > 3 {
        chat_scrolled_room(rows).0.saturating_sub(1).max(1)
    } else {
        rows
    };
    let line = (base + 1).min(most);
    ChatScroll {
        base,
        line,
        from_rest: if rows > 3 {
            // The first line the window at rest drew is the last one the page from rest draws.
            len.saturating_sub(rest.start + 1).min(most).max(line)
        } else {
            page.min(most)
        },
        page,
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
            assert_eq!(rest_lines(&lines, rows, true), lines);
            assert_eq!(scroll_limit(rows, len), 0);
        }
    }

    /// A question the operator closed still reads as one in the shortest windows: its first line
    /// stands over its answers, and a window too short for them counts the lines it leaves out.
    #[test]
    fn a_closed_question_never_shows_answers_alone() {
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
                assert!(has("Which one?"), "{at}");
                let answers = match asked {
                    0 => vec!["Approve once", "Deny"],
                    _ => options.to_vec(),
                };
                let hidden = answers.iter().filter(|answer| !has(answer)).count();
                assert!(
                    hidden == 0 || has(&format!("\u{2193} {hidden} more")),
                    "{at}"
                );
            }
        }
    }

    /// Under 60 columns a turn's words start two columns in, and a drag over them copies the whole
    /// message, so the copy cuts each line where the draw starts it. From 60 they keep their column
    /// beside the time.
    #[test]
    fn a_narrow_copy_takes_the_whole_text() {
        use crate::model::Message;
        use crate::state::{Effect, Msg, Size};
        use crate::update::update;

        let text = "Phase 1 is built on branch bots/spec-factory-builder-3f9d2b11 and 31 tests \
                    pass, so the next step can start now.";
        for (cols, column) in [(24u16, 2u16), (40, 2), (59, 2), (60, 7)] {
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
                    update(&mut state, Msg::Release),
                    vec![Effect::Copy {
                        text: text.to_string()
                    }],
                    "{cols} columns"
                );
            }
        }
    }
}
