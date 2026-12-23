// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Pane Layout
// ───────────────────────────────────────────────────────────────────

//! The chat pane's measured lines, rows and windows, and the viewer's sizes. Nothing here draws.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use unicode_width::UnicodeWidthStr;

/// The rows of a question in the talk and what the page keeps of a thought.
pub mod talk;

use self::talk::{
    active_permissions, answer_rows, page_answer, resting_rows, spoken_words, taken_back_rows,
    thought_words, TalkRow,
};
use crate::ids::Surface;
use crate::layout::live::verb_column;
use crate::layout::overlay::card::{card_view, saw, CardView};
use crate::model::{parse_utc, ItemEntry, Role, RunEntry};
use crate::state::card::Card;
use crate::state::{
    chat_held_step_words, chat_queued_line, file_list_matches, history_matches, is_notice,
    local_day, page_item_at, page_items, page_schedule, page_unread, working_run, ChatFailed,
    ChatMode, NoticeKey, Overlay, PageItem, PaneState, RunStep, Source, State, StatusLine, Zone,
};
use crate::style::metrics::{
    BODY_MARGIN, COMPOSER_FRAMED_ROWS, COMPOSER_MAX_ROWS, RULED_SIDEBAR_FROM, TITLE_ROW_FROM_ROWS,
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
    /// One row of the run at this index of the page's items: its head, or a row under it, which is
    /// one of its last steps while the page holds those and its detail otherwise.
    Event(usize, usize),
    /// One of the last steps of the run a send started, under the working line.
    Step(usize),
    /// One line of the question card at this index of the page's items, then which of its lines
    /// it is: a row of the question at rest or of the open card's box.
    Card(usize, usize),
    /// One row of the answered question at this index of the page's items, or of what the take back
    /// of an answer did.
    Answer(usize, usize),
    /// The one line of the expired questions' group at this index of the page's items.
    Expired(usize),
    /// An empty line.
    Blank,
}

/// The drawn shape a page takes, picked by the width of its pane and not of the window, since the
/// bots list takes cells from it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PageForm {
    /// Under 46 cells: words start two columns in and a fact with no room gets a row of its own.
    Small,
    /// From 46 cells: the same column, with room for a fact at the right edge.
    Middle,
    /// From 54 cells beside the list: words start under the speaker.
    Wide,
}

/// The pane widths a page changes its form at.
const MIDDLE_FROM: usize = 46;
const WIDE_FROM: usize = 54;

/// The form the shown page takes. A page that fills the window keeps the form of the next smaller
/// one drawn for it, so it never moves its words under the speaker.
pub fn page_form(state: &State) -> PageForm {
    let pane = chat_width(state) + 2 * usize::from(BODY_MARGIN);
    match (state.size.cols < RULED_SIDEBAR_FROM, pane) {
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

/// Whether the page has a message box: with a bot chosen, while no open question holds the keys and
/// the page is no preview, since nothing can be typed there.
pub fn page_has_composer(state: &State) -> bool {
    state.chat_view.bot.is_some() && !card_holds_keys(state) && !page_previewed(state)
}

/// Whether the framed composer draws its rule above the input.
pub fn chat_composer_ruled(state: &State) -> bool {
    chat_composer_framed(state) && page_has_composer(state)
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
/// could not read. A short body gives every row to the conversation, and its preview keeps the name.
pub fn chat_top_rows(state: &State) -> usize {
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

/// Whether the page draws its schedule line. An open question takes that row, since when the bot
/// runs next says nothing about the answer. A window with room for one view gives it to the talk.
pub fn chat_schedule_row(state: &State) -> bool {
    state.size.cols >= RULED_SIDEBAR_FROM
        && page_schedule(state).is_some()
        && !card_holds_keys(state)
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
    let composer = if state.chat_view.bot.is_some() && !page_has_composer(state) {
        0
    } else if chat_composer_framed(state) {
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
// 5. THE STEPS OF THE HELD RUN
// ───────────────────────────────────────────────────────────────────

/// The most entries the page draws of the run at work, and the most in a narrow pane.
const BLOCK_STEPS: usize = 4;
const BLOCK_STEPS_NARROW: usize = 3;

/// One row of the run at work: a step, or a further row of its newest thought.
#[derive(Clone, Debug, PartialEq)]
pub struct BlockRow<'a> {
    /// The step the row belongs to.
    pub step: &'a RunStep,
    /// What was thought or said, absent on a step that is neither.
    pub words: Option<String>,
    /// Whether the row goes on with the thought of the one above.
    pub continued: bool,
}

/// The rows of the run the shown bot works on, oldest first: its newest thought and its last steps.
/// Empty while the steps held are those of another run, so the page never draws an older run's
/// steps as the current ones.
///
/// They are taken from the newest end, so a long run costs a frame no more than a short one.
pub fn block_rows(state: &State, width: usize) -> Vec<BlockRow<'_>> {
    let steps = &state.steps;
    let working = working_run(state).is_some_and(|run| run.run_id == steps.run_id);
    if !working || steps.bot != state.chat_view.bot {
        return Vec::new();
    }
    let wide = page_form(state) == PageForm::Wide;
    let most = if wide {
        BLOCK_STEPS
    } else {
        BLOCK_STEPS_NARROW
    };
    let drawn = || steps.steps.iter().rev().filter(|step| in_block(step));
    let thinks = |step: &&RunStep| step.record.record == "thinking";
    let thought = drawn().find(thinks);
    let mut block: Vec<&RunStep> = drawn().take(most).collect();
    // The newest thought always stands, since it says why the steps after it are taken.
    if let Some(thought) = thought.filter(|thought| {
        block.len() == most && block.iter().all(|step| step.number != thought.number)
    }) {
        block.pop();
        block.push(thought);
    }
    block.reverse();
    let cells = u16::try_from(width).unwrap_or(u16::MAX);
    let room = width.saturating_sub(text_column(state) + 2 + verb_column(cells));
    let two = wide && state.size.rows >= TITLE_ROW_FROM_ROWS;
    let mut rows = Vec::new();
    for step in block {
        let text = step.record.text.as_deref().unwrap_or_default();
        let newest = thought.is_some_and(|thought| thought.number == step.number);
        let words = match step.record.record.as_str() {
            "thinking" => Some(thought_words(text)),
            "say" => Some(spoken_words(text)),
            _ => None,
        };
        let mut parts = Vec::from_iter(words);
        if newest && two {
            let lines = parts
                .first()
                .map(|words| crate::text::wrap(words, room.max(1)));
            if let Some((first, rest)) = lines.as_deref().and_then(|lines| lines.split_first()) {
                if !rest.is_empty() {
                    parts = vec![first.clone(), rest.join(" ")];
                }
            }
        }
        let mut parts = parts.into_iter();
        rows.push(BlockRow {
            step,
            words: parts.next(),
            continued: false,
        });
        rows.extend(parts.map(|words| BlockRow {
            step,
            words: Some(words),
            continued: true,
        }));
    }
    rows
}

/// Whether the run at work began after the send that is out. The page can still name the run before
/// that send as working, and a busy bot works on a run of somebody else.
pub fn sent_run_works(state: &State) -> bool {
    let began = working_run(state).and_then(|run| parse_utc(&run.at));
    let sent = state.chat_view.sending_to_chosen();
    began
        .zip(sent)
        .is_some_and(|(began, sent)| began >= sent.started_at)
}

/// Whether the block draws this step. The task is the turn above it, and a thought the model does
/// not share has no words.
fn in_block(step: &RunStep) -> bool {
    let words = step.record.text.as_deref().unwrap_or_default();
    match step.record.record.as_str() {
        "task" => false,
        "thinking" => !words.trim().is_empty(),
        _ => true,
    }
}

// ───────────────────────────────────────────────────────────────────
// 6. THE TRANSCRIPT WINDOW
// ───────────────────────────────────────────────────────────────────

/// Every display line of the page in time order, with the working line and the stale note after it.
///
/// A turn is its head and its text lines, and one blank line stands between two turns, so a reply
/// never sits against the message above it. A run is its head row and the detail row under it
/// where the read carries one, and runs in a row stand together under one blank; a question and an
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

/// The rows an answered question or a take back takes on the page, none for any other entry. `whole`
/// leaves nothing of what was shown folded.
pub fn talk_rows(state: &State, item: &PageItem, width: usize, whole: bool) -> Vec<TalkRow> {
    match item {
        PageItem::Answer(item, at) => {
            answer_rows(state, &page_answer(state, item, *at), width, whole)
        }
        PageItem::TakenBack(fate, at) => taken_back_rows(state, *fate, *at, width),
        PageItem::Card(card) => resting_rows(state, card, width),
        _ => Vec::new(),
    }
}

/// Whether the talk holds what this run answered, which says more than the line its log gave.
fn replied(state: &State, run: &RunEntry) -> bool {
    let mut messages = state.chat.rows.messages.iter();
    run.run_id.is_some()
        && messages.any(|message| message.role == Role::Bot && message.run_id == run.run_id)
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
                if block > 0 && run.run_id == state.steps.run_id {
                    lines.extend((1..=block).map(|row| ChatLine::Event(at, row)));
                } else if run.detail.is_some() && !replied(state, run) {
                    lines.push(ChatLine::Event(at, 1));
                }
                last_was_run = true;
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
    }
    let carded = items.iter().any(|item| matches!(item, PageItem::Card(_)));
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
        // A question on the page goes first, so the steps leave it their rows.
        if !carded && sent_run_works(state) {
            lines.extend((0..block).map(ChatLine::Step));
        }
    }
    if state.chat.pane_state() == PaneState::Stale {
        if !lines.is_empty() {
            lines.push(ChatLine::Blank);
        }
        lines.push(ChatLine::StaleNote);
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
/// short for its box and while its evidence is open.
pub fn question_page(state: &State) -> bool {
    let Some(card) = state.card.as_ref().filter(|_| !state.too_small()) else {
        return false;
    };
    card.is_opened() || card_view(state).is_some_and(|open| !open.boxed)
}

/// The rows an open question that takes the window draws in: all of them but the footer, and the
/// header where the card leaves it one.
pub fn question_rect(state: &State) -> Rect {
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

/// Whether a display line opens an entry of the page: a turn's head, a run's head row or a card's
/// head. The card's own cut at rest opens only at such a line, so no entry draws without its start.
fn opens_entry(line: &ChatLine) -> bool {
    matches!(
        line,
        ChatLine::Head(_)
            | ChatLine::Event(_, 0)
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
            | ChatLine::Card(..)
            | ChatLine::Answer(..)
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
/// holds the keys, and over a card at rest with more rows than the window, which the line cut
/// would draw without the question on top of them.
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
                ChatLine::Text(_)
                    | ChatLine::Head(_)
                    | ChatLine::Event(..)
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
    let lines = chat_lines(state, width);
    if let Some(window) = open_card_window(state, &lines, rows) {
        return window;
    }
    let window = transcript_window(state, &lines, rows);
    if state.chat_view.scroll_from_bottom == 0 && !page_holds_card(state) {
        return keep_question(&lines, rows, window);
    }
    window
}

/// The window that ends on the open card, which stands whole in it. Absent while no box is open or
/// the operator scrolled the page up from it.
///
/// The rows a short page leaves over go between the conversation and the card, so the card stands
/// at the foot like the place one types. A page that is cut starts on the count of the lines above
/// where four rows or more are left to it, and a single row holds the line that led to the question
/// rather than a blank.
fn open_card_window(state: &State, lines: &[ChatLine], rows: usize) -> Option<Vec<ChatLine>> {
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
            window[0] = earlier_row(turns_above(lines, start + 1), start + 1);
        }
    } else {
        window.extend_from_slice(above);
        window.resize(room, ChatLine::Blank);
    }
    window.extend_from_slice(&lines[head..end]);
    Some(window)
}

/// The window at rest with a question at rest whole enough to read. A command with no question above
/// it says nothing, so a window that would cut the question off its last card starts on the
/// question instead: as many of the rows under it as fit follow it, then the count of the lines left out and the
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
    let under = |line: &ChatLine| matches!(line, ChatLine::Card(at, of) if *at == card && *of > 1);
    let cut = window.iter().any(under) && !window.iter().any(|line| is(line, 1));
    let status: Vec<&ChatLine> = lines[last + 1..]
        .iter()
        .filter(|line| !matches!(line, ChatLine::Blank))
        .collect();
    let Some(question) = lines.iter().position(|line| is(line, 1)).filter(|_| cut) else {
        return window;
    };
    let room = rows.saturating_sub(status.len());
    // Beside a status the question needs its own row and the one that counts the rows under it.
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
fn transcript_window(state: &State, lines: &[ChatLine], rows: usize) -> Vec<ChatLine> {
    let len = lines.len();
    let scroll = state
        .chat_view
        .scroll_from_bottom
        .min(scroll_limit(rows, len));
    if rows > 3 {
        return match scroll {
            0 => rest_lines(lines, rows, cuts_by_entry(state, lines, rows)),
            _ => scrolled_window(lines, rows, scroll),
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

    /// A question the operator closed still reads as one in the shortest windows, and offers none of
    /// its answers, since they take no key there.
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
                assert!(has("Which one?"), "{at}");
                // The line that says the talk is old may take the row of the name, never the question.
                assert!(stale || has("? hello asks"), "{at}");
                for answer in ["Approve once", "Deny"].iter().chain(&options) {
                    assert!(!has(answer), "{answer}: {at}");
                }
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
                    update(&mut state, Msg::Release { column: 0, row: 0 }),
                    vec![Effect::Copy {
                        text: text.to_string()
                    }],
                    "{cols} columns"
                );
            }
        }
    }
}
