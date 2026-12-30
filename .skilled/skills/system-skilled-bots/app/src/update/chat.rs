// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Actions
// ───────────────────────────────────────────────────────────────────

//! The chat's actions in the reducer: the draft, sends, searches and the file list.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::{BTreeMap, BTreeSet};

use crate::ids::{BotId, Surface};
use crate::keys::{Action, Key};
use crate::layout::chat::block::block_rows;
use crate::layout::chat::kept::{kept_rows, KeptDraw, NO_STEP};
use crate::layout::chat::{
    chat_draft_width, chat_lines, chat_max_scroll, chat_max_scroll_over, chat_scroll,
    chat_scroll_over, chat_talk_drawn_over, chat_width, chat_window, chat_window_rows,
    transcript_matches, viewer_max, viewer_rows, ChatLine,
};
use crate::model::{RunState, Transcript};
use crate::text::draft::{
    chip_spans, draft_byte, draft_caret, draft_index_at, expand_pastes, line_end, line_start,
    wrap_draft, PASTE_CHIP_LINES,
};

use super::reads::{issue_chat_fetch, issue_page_fetch};
use super::{apply, readline_edit};
use crate::state::{
    chat_bots, chat_held, file_list_matches, file_list_passes, held_message, history_matches,
    history_preview, is_notice, page_items, AnswerError, AnswerOk, ChatError, ChatMode, ChatOk,
    ChatQueued, ChatSending, ChatView, Effect, FileList, PageItem, Payload, Read, ReadError,
    RenamePrompt, Source, State, StatusLine,
};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Closes the page's own lines before the keys move away from it: the transcript search, the history search
/// with its draft put back, and the viewer with any selection made in it. Each is drawn only on
/// the page yet takes the keys on every screen, so one left open would swallow the keys of the zone they move to.
pub(super) fn close_chat_lines(state: &mut State) {
    state.transcript_search = None;
    state.rename = None;
    state.file_list = None;
    if let Some(search) = state.history_search.take() {
        state.chat_view.draft = search.draft;
        state.chat_view.caret = search.caret;
    }
    if state.viewer.take().is_some() {
        state.selection = None;
        state.press = None;
    }
}

/// Opens every tool call's output on the page, or folds them all: where any call stands folded
/// the key opens the rest, and where all stand open it folds them all. A click still toggles
/// only the row it lands on, through the same store fields. The reader keeps the place the way
/// the single-row toggle keeps it: the row at the top of the window still stands there, or the
/// end stays the end when the reader was there.
pub(super) fn toggle_all_tool_output(state: &mut State) {
    let width = chat_width(state);
    let items = page_items(state);
    let lines = chat_lines(state, width);
    let block = block_rows(state, width);
    let run_id = state.steps.run_id.clone();
    let mut kept: BTreeMap<String, Vec<crate::layout::chat::kept::KeptRow>> = BTreeMap::new();
    // Every tool call the page draws, by run and step number, each once: a call stands on its
    // group's sentence and on its own line when open, so the same number can name two lines.
    let mut calls: BTreeSet<(String, u64)> = BTreeSet::new();
    for line in &lines {
        let named = match line {
            ChatLine::Step(row) => {
                let calls = block.get(*row).and_then(|row| row.toggled_calls());
                run_id.clone().zip(calls)
            }
            ChatLine::Event(at, row) if *row > 0 => match (&items.get(*at), run_id.as_deref()) {
                (Some(PageItem::Run(run)), Some(run_id))
                    if run.run_id.as_deref() == Some(run_id) =>
                {
                    block
                        .get(*row - 1)
                        .and_then(|row| row.toggled_calls())
                        .map(|calls| (run_id.to_string(), calls))
                }
                _ => None,
            },
            ChatLine::Kept(run_id, step, at) => {
                let rows = kept
                    .entry(run_id.clone())
                    .or_insert_with(|| kept_rows(state, run_id, width));
                rows.iter()
                    .find(|row| row.step.unwrap_or(NO_STEP) == *step && row.row == *at)
                    .and_then(|row| match &row.draw {
                        KeptDraw::Calls(numbers) => Some((run_id.clone(), numbers.clone())),
                        _ => None,
                    })
            }
            _ => None,
        };
        if let Some((run, numbers)) = named {
            for number in numbers {
                calls.insert((run.clone(), number));
            }
        }
    }
    // A short page counts the older steps of the run at work instead of drawing them. Their calls
    // take the key too, or a second press would leave the ones the first press opened standing.
    if let (false, Some(run_id)) = (block.is_empty(), run_id.as_deref()) {
        for step in &state.steps.steps {
            if step.record.record == "tool" {
                calls.insert((run_id.to_string(), step.number));
            }
        }
    }
    if calls.is_empty() {
        return;
    }
    let calls: Vec<(String, u64)> = calls.into_iter().collect();
    // Where any call stands folded the key opens the rest; where all stand open it folds them all.
    let any_folded = calls
        .iter()
        .any(|(run_id, number)| !super::tool_open(state, run_id, *number));
    // The reader keeps the place: the top drawn row of the window while scrolled, and the end
    // at rest, where the window follows the newest line.
    let at_rest = state.chat_view.scroll_from_bottom == 0;
    let anchor = match at_rest {
        true => None,
        false => chat_window(state, width, chat_window_rows(state))
            .into_iter()
            .find(|line| {
                !matches!(
                    line,
                    ChatLine::EarlierLines(..)
                        | ChatLine::Newer(..)
                        | ChatLine::Below(..)
                        | ChatLine::Blank
                ) && lines.contains(line)
            }),
    };
    super::holding_row(state, anchor.as_ref(), |state| {
        for (run_id, number) in &calls {
            if super::tool_open(state, run_id, *number) != any_folded {
                super::toggle_tool(state, run_id, *number);
            }
        }
    });
    if at_rest {
        state.chat_view.scroll_from_bottom = 0;
    }
}

/// A key while the history search is open: a character and Backspace edit the search text, `Ctrl+R`
/// steps to the next older match, `Enter` keeps the match in the draft and `Esc` puts the draft
/// back. The exit keys fall through to the shell; every other key does nothing.
pub(super) fn history_search_key(state: &mut State, key: Key) -> Option<Vec<Effect>> {
    let search = state.history_search.as_mut()?;
    match key {
        Key::Ctrl('c') | Key::Ctrl('d') | Key::Ctrl('z') | Key::Ctrl('l') => return None,
        Key::Char(c) => {
            search.query.push(c);
            search.skip = 0;
        }
        Key::Backspace => {
            search.query.pop();
            search.skip = 0;
        }
        Key::Ctrl('r') => {
            let next = search.skip + 1;
            if next < history_matches(state).len() {
                if let Some(search) = state.history_search.as_mut() {
                    search.skip = next;
                }
            }
        }
        Key::Enter => {
            history_preview(state);
            state.history_search = None;
            state.chat_view.history_index = None;
            return Some(Vec::new());
        }
        Key::Esc => {
            if let Some(search) = state.history_search.take() {
                state.chat_view.draft = search.draft;
                state.chat_view.caret = search.caret;
            }
            return Some(Vec::new());
        }
        _ => return Some(Vec::new()),
    }
    history_preview(state);
    Some(Vec::new())
}

/// Scrolls the transcript so the match the search stands on is in view, a line above the window's
/// end so the turn's facts line shows under it.
///
/// The scroll may come to rest among the lines the window at rest leaves under a turn too tall for
/// it, which no key and no read may do: the reader asked for that line by name, so it is drawn
/// rather than left under the marker that names it.
pub(super) fn transcript_search_jump(state: &mut State) {
    let Some(at) = state.transcript_search.as_ref().map(|search| search.at) else {
        return;
    };
    let Some(line) = transcript_matches(state).get(at).copied() else {
        return;
    };
    let len = chat_lines(state, chat_width(state)).len();
    state.chat_view.scroll_from_bottom = len
        .saturating_sub(line + 1)
        .saturating_sub(1)
        .min(chat_max_scroll(state));
}

/// Moves the transcript's scroll one line, up or down.
///
/// The lines under the window at rest are the ones its marker leaves to the whole-transcript
/// viewer, so up from rest opens the scrolled window just over them and down returns to rest rather
/// than to a view of them.
pub(super) fn scroll_lines(state: &mut State, up: bool) {
    let steps = chat_scroll(state);
    let most = chat_max_scroll(state);
    let scroll = state.chat_view.scroll_from_bottom.min(most);
    state.chat_view.scroll_from_bottom = if up {
        if scroll <= steps.base {
            steps.line
        } else {
            (scroll + 1).min(most)
        }
    } else {
        let down = scroll.saturating_sub(1);
        if down <= steps.base {
            0
        } else {
            down
        }
    };
}

/// Moves the transcript's scroll one page, up or down, keeping one line of the text in view.
///
/// The step is measured on the windows themselves: how many lines a window draws changes with
/// the rows docked under it, so no size worked out beforehand holds in every state.
///
/// A page up ends on the line the window opened on, and a page down opens on the line it ended on,
/// or returns to rest once the window at rest reaches that line or already draws all the next page
/// would. A step that would draw the same lines, or none with words, goes on until the talk moves.
pub(super) fn scroll_page(state: &mut State, up: bool) {
    // The display lines do not depend on the scroll, so one build serves every probe of the
    // press; only the window a probe measures moves with the scroll it sets in the state.
    let width = chat_width(state);
    let lines = chat_lines(state, width);
    let steps = chat_scroll_over(state, &lines);
    let most = chat_max_scroll_over(state, &lines);
    let scroll = state.chat_view.scroll_from_bottom.min(most);
    let drawn = |state: &mut State, scroll: usize| {
        state.chat_view.scroll_from_bottom = scroll;
        chat_talk_drawn_over(state, &lines, width)
    };
    let now = drawn(state, scroll).lines;
    let next = if up {
        let len = lines.len();
        let floor = if scroll <= steps.base {
            steps.line
        } else {
            (scroll + 1).min(most)
        };
        let mut next = len.saturating_sub(now.start + 1).max(floor).min(most);
        while next > floor && drawn(state, next).lines.end <= now.start {
            next -= 1;
        }
        while next < most && {
            let page = drawn(state, next);
            !page.words || page.lines.start >= now.start
        } {
            next += 1;
        }
        next
    } else {
        let rest = drawn(state, 0).lines;
        if rest.start < now.end || scroll <= steps.line {
            state.chat_view.scroll_from_bottom = 0;
            return;
        }
        let page = now.len().saturating_sub(1).max(1);
        let mut next = scroll.saturating_sub(page).max(steps.line);
        while next + 1 < scroll && drawn(state, next).lines.start >= now.end {
            next += 1;
        }
        // Names, days and blanks cut from the page's edges leave its length short of the window's,
        // so the step goes on while the lower page still opens on the line this one ends on.
        while next > steps.line && {
            let lower = drawn(state, next - 1);
            lower.words && lower.lines.start < now.end
        } {
            next -= 1;
        }
        while next > steps.line && {
            let page = drawn(state, next);
            !page.words || page.lines.end <= now.end
        } {
            next -= 1;
        }
        let page = drawn(state, next).lines;
        match page.start >= rest.start && page.end <= rest.end {
            true => 0,
            false => next,
        }
    };
    state.chat_view.scroll_from_bottom = next;
}

/// Lifts the transcript's scroll off the lines under the window at rest, to the scrolled window
/// just over them.
///
/// Those lines are the ones the marker under a turn too tall for the window names, and the
/// whole-transcript viewer owns them, so a read that keeps the reader's place, and the scroll the
/// search puts back on `Esc`, never come to rest among them. The search's own jump is the one
/// scroll that stays on them, because that line is the one the reader asked for.
pub(super) fn off_rest_lines(state: &mut State) {
    let steps = chat_scroll(state);
    if state.chat_view.scroll_from_bottom == 0 || state.chat_view.scroll_from_bottom > steps.base {
        return;
    }
    state.chat_view.scroll_from_bottom = steps.line;
}

/// A key while the transcript search is open. While it takes typing, a character and Backspace
/// edit the search text and `Enter` jumps to the newest match; after that `n` and `N` step to the
/// next older and newer match and `Ctrl+F` takes typing again. `Esc` closes it with the scroll put
/// back. The scroll keys and the exit keys fall through; every other key does nothing.
pub(super) fn transcript_search_key(state: &mut State, key: Key) -> Option<Vec<Effect>> {
    state.transcript_search.as_ref()?;
    // From the focused input the table would give the scroll keys to the caret and the history,
    // so they run as the transcript's own scroll keys at rest do, and the draft stays as it is.
    if state.chat_view.mode == ChatMode::Typing {
        let scroll = match key {
            Key::Up => Some(Action::MoveUp),
            Key::Down => Some(Action::MoveDown),
            Key::PageUp => Some(Action::PageUp),
            Key::PageDown => Some(Action::PageDown),
            Key::Home => Some(Action::JumpToTop),
            Key::End => Some(Action::JumpToBottom),
            _ => None,
        };
        if let Some(action) = scroll {
            state.chat_view.mode = ChatMode::Main;
            let effects = apply(state, action);
            state.chat_view.mode = ChatMode::Typing;
            return Some(effects);
        }
    }
    let search = state.transcript_search.as_mut()?;
    match key {
        Key::Ctrl('c')
        | Key::Ctrl('d')
        | Key::Ctrl('z')
        | Key::Ctrl('l')
        | Key::Up
        | Key::Down
        | Key::PageUp
        | Key::PageDown
        | Key::Home
        | Key::End => return None,
        Key::Esc => {
            let scroll = search.scroll;
            state.transcript_search = None;
            state.chat_view.scroll_from_bottom = scroll.min(chat_max_scroll(state));
            off_rest_lines(state);
        }
        Key::Char(c) if search.typing => {
            search.query.push(c);
            search.at = 0;
        }
        Key::Backspace if search.typing => {
            search.query.pop();
            search.at = 0;
        }
        Key::Enter if search.typing => {
            // The search starts on the newest match, the last one in reading order.
            let last = transcript_matches(state).len().saturating_sub(1);
            if let Some(search) = state.transcript_search.as_mut() {
                search.typing = false;
                search.at = last;
            }
            transcript_search_jump(state);
        }
        Key::Char('n') => {
            search.at = search.at.saturating_sub(1);
            transcript_search_jump(state);
        }
        Key::Char('N') => {
            let last = transcript_matches(state).len().saturating_sub(1);
            if let Some(search) = state.transcript_search.as_mut() {
                search.at = (search.at + 1).min(last);
            }
            transcript_search_jump(state);
        }
        Key::Ctrl('f') => search.typing = true,
        _ => {}
    }
    Some(Vec::new())
}

/// A key while the viewer is open: the arrows and the page keys scroll it, `Home` and `End` jump
/// to either end, and `Esc` closes it, leaving the Chat window where it was. The exit keys fall
/// through to the shell; every other key does nothing.
pub(super) fn viewer_key(state: &mut State, key: Key) -> Option<Vec<Effect>> {
    if matches!(
        key,
        Key::Ctrl('c') | Key::Ctrl('d') | Key::Ctrl('z') | Key::Ctrl('l')
    ) {
        return None;
    }
    let max = viewer_max(state);
    let page = viewer_rows(state);
    let top = state.viewer.unwrap_or(max).min(max);
    let next = match key {
        Key::Esc => {
            // A selection made in the viewer marks its cells, which mean nothing on the pane.
            state.viewer = None;
            state.selection = None;
            state.press = None;
            return Some(Vec::new());
        }
        Key::Up => top.saturating_sub(1),
        Key::Down => (top + 1).min(max),
        Key::PageUp => top.saturating_sub(page),
        Key::PageDown => (top + page).min(max),
        Key::Home => 0,
        Key::End => max,
        _ => top,
    };
    state.viewer = Some(next);
    Some(Vec::new())
}

/// Whether the screen is still waiting at start-up for the read that chooses a bot and focuses the
/// composer, on the page with no panel open, so a typed key belongs to the draft to come.
///
/// The window ends when the first status read lands, whatever it returns: a read that lists no
/// bot or fails focuses no composer, so its keys must keep their bindings.
pub(super) fn early_draft(state: &State) -> bool {
    state.start_on_chat
        && state.status.last_ok_at.is_none()
        && state.status.error.is_none()
        && state.chat_view.bot.is_none()
        && state.chat_view.mode == ChatMode::Main
        && state.help.is_none()
        && state.health.is_none()
        && state.palette.is_none()
}

/// Picks the pane's first bot when none is chosen: one listed bot is chosen, and of several the
/// operator picks one in the bots panel.
///
/// At start-up a bot is chosen whatever the count, the last one chatted with first, and the
/// composer takes the keys, so typing and Enter talk to a bot at once. The list starts closed:
/// the page shows the bot the rules pick first, and the list is one key away.
pub(super) fn chat_first_choice(state: &mut State) -> bool {
    // Once a tab has been opened the operator chooses every bot, so closing the last tab leaves
    // the choose-a-bot page rather than opening the only bot again.
    if state.chat_view.bot.is_some() || state.chat_view.mode != ChatMode::Main || state.tabs.opened
    {
        return false;
    }
    let bots = chat_bots(state);
    if state.start_on_chat && !bots.is_empty() {
        state.start_on_chat = false;
        let remembered = start_bot(state, &bots);
        let listed = crate::state::bots_by_attention(state);
        let first = listed.first().map(|row| BotId(row.bot_id.clone()));
        let Some(bot) = remembered.or(first) else {
            return false;
        };
        state.chat_view.bot = Some(bot.clone());
        state.tabs.open_tab(&bot);
        if chat_held(state).is_none() {
            state.chat_view.mode = ChatMode::Typing;
        }
        return true;
    }
    if bots.len() != 1 {
        return false;
    }
    state.chat_view.bot = bots.first().cloned();
    if let Some(bot) = state.chat_view.bot.clone() {
        state.tabs.open_tab(&bot);
    }
    true
}

/// Reads the shown bot's transcript once a send to it has returned.
///
/// A poll that is still out may have read the transcript before the line was saved, so its reply
/// is given up: the new read takes the next generation and the older reply no longer matches.
fn read_after_send(state: &mut State, bot: &BotId) -> Vec<Effect> {
    if state.chat_view.bot.as_ref() != Some(bot) {
        return Vec::new();
    }
    state.chat.in_flight = false;
    issue_chat_fetch(state).into_iter().collect()
}

/// The bot the screen opens a chat with: the one last chatted with while the checkout still
/// defines it, else the only bot. A checkout that remembers no bot of several asks the operator,
/// so the first visit opens no tab. A status read from before checkouts were named cannot say
/// what was remembered, so it opens the first bot in sorted order, as such a read always did.
pub(super) fn start_bot(state: &State, bots: &[BotId]) -> Option<BotId> {
    let scope = state.status.rows.checkout.as_ref();
    let last = scope
        .and_then(|scope| scope.last_bot.as_ref())
        .map(|bot| BotId(bot.clone()));
    match last {
        Some(bot) if bots.contains(&bot) => Some(bot),
        _ if bots.len() == 1 || scope.is_none() => bots.first().cloned(),
        _ => None,
    }
}

/// Clears the transcript, as a change of bot or of conversation does, so the lines of the
/// conversation left behind are not drawn under the newest one.
pub(super) fn clear_transcript(state: &mut State) {
    // The generation is kept, so a reply for the conversation left behind is dropped.
    state.chat.rows = Transcript::default();
    state.chat.last_ok_at = None;
    state.chat.error = None;
    state.chat.in_flight = false;
    state.chat_view.scroll_from_bottom = 0;
}

/// Chooses one bot for the page and reads its conversation: its tab takes the page, opened at
/// the end of the tabs when it has none, and the page it left behind comes back as it was.
pub(super) fn choose_chat_bot(state: &mut State, bot: BotId) -> Vec<Effect> {
    if state.chat_view.bot.as_ref() != Some(&bot) {
        super::tabs::swap_page(state, &bot);
        if matches!(&state.last_error, Some(line) if line.source == Source::Read(Surface::Chat)) {
            state.last_error = None;
        }
    } else {
        state.tabs.open_tab(&bot);
        state.chat_view.mode = ChatMode::Main;
    }
    issue_page_fetch(state)
}

/// Reads one conversation of a bot on its page: the named one, or the bot's own when absent.
pub(super) fn choose_conversation(
    state: &mut State,
    bot: BotId,
    conversation: Option<String>,
) -> Vec<Effect> {
    // A choice says the operator came to read that conversation, so the page takes the keys back
    // and the list closes over it, as `Enter` on a bot in the list does.
    crate::state::close_list(state);
    let Some(conversation) = conversation else {
        // The bot's own conversation replaces a named one of the same bot, so the name and its
        // transcript go before the read.
        if state.chat_view.bot.as_ref() == Some(&bot) && state.chat_view.conversation.is_some() {
            state.chat_view.conversation = None;
            clear_transcript(state);
        }
        return choose_chat_bot(state, bot);
    };
    // The bot's own read is replaced by the named conversation's read below.
    let own_read = choose_chat_bot(state, bot);
    if state.chat_view.conversation.as_ref() == Some(&conversation) {
        return own_read;
    }
    state.chat_view.conversation = Some(conversation);
    clear_transcript(state);
    issue_chat_fetch(state).into_iter().collect()
}

/// Opens the page on a failed run's bot with an unsent line asking what went wrong, so the
/// operator reads it, edits it if they like, and sends it with Enter.
///
/// A draft already in the composer is never lost. With nothing set aside it goes aside, as
/// `Ctrl+S` sets a draft aside, and the notice names the key that brings it back. With a draft
/// already set aside a swap would put that one out of reach, so the composer stays as it is and
/// the notice says why. A composer already holding the same line keeps it, so a second press sets
/// nothing aside.
pub(super) fn draft_failed_run(state: &mut State) -> Vec<Effect> {
    let Some((bot, line)) = crate::state::failed_draft(state) else {
        return Vec::new();
    };
    // The line is written on the bot's own page, so the list closes over it: the composer takes
    // the keys where the operator sees them, not under the drawn list.
    crate::state::close_list(state);
    close_chat_lines(state);
    // Asked from a run's detail, the line stands on the page under it.
    super::lists::leave_sheets(state);
    let effects = choose_chat_bot(state, bot);
    let view = &mut state.chat_view;
    // A recalled sent line stands in the composer over the draft it kept aside, and that kept
    // draft is the operator's own text, so it is the one the rule below protects.
    if view.history_index.take().is_some() {
        view.draft = std::mem::take(&mut view.saved_draft);
    }
    let notice = if view.draft.is_empty() || view.draft == line {
        view.draft = line;
        view.draft_answers = None;
        None
    } else if view.stash.is_empty() {
        view.stash = std::mem::replace(&mut view.draft, line);
        // The words set aside may have answered a question on the page, and this line never does.
        view.draft_answers = None;
        Some("Your draft is set aside; Ctrl+S brings it back")
    } else {
        Some("The composer holds a draft and a set-aside one, so the question was not written")
    };
    view.caret = view.draft.chars().count();
    view.saved_draft.clear();
    if chat_held(state).is_none() {
        state.chat_view.mode = ChatMode::Typing;
    }
    if let Some(text) = notice {
        state.toast = Some(crate::state::Toast {
            text: text.to_string(),
            failed: false,
            until: state.now.saturating_add(crate::state::TOAST_MS),
        });
    }
    effects
}

/// The chat pane's own actions: the transcript window, the draft and its history and the send.
///
/// A chip is one unit while a draft is typed, so a typed action never leaves part of one behind.
pub fn on_chat_action(state: &mut State, action: Action) -> Vec<Effect> {
    if state.chat_view.mode != ChatMode::Typing {
        return chat_action(state, action);
    }
    let before = state.chat_view.draft.clone();
    let effects = chat_action(state, action);
    keep_chips_whole(&mut state.chat_view, &before, action);
    effects
}

/// The chat pane's actions before the chip rule is applied.
pub(super) fn chat_action(state: &mut State, action: Action) -> Vec<Effect> {
    let sends = matches!(action, Action::SendText | Action::QueueText);
    if sends && state.chat_view.mode == ChatMode::Typing {
        // The bot refuses every message while its question is open, so `Enter` leads to it.
        if let Some(effects) = super::lists::answer_with_draft(state) {
            return effects;
        }
        if super::lists::hold_for_unread_question(state) {
            return Vec::new();
        }
    }
    match state.chat_view.mode {
        ChatMode::Main => match action {
            Action::MoveUp => {
                scroll_lines(state, true);
                Vec::new()
            }
            Action::MoveDown => {
                scroll_lines(state, false);
                Vec::new()
            }
            Action::PageUp => {
                scroll_page(state, true);
                Vec::new()
            }
            Action::PageDown => {
                scroll_page(state, false);
                Vec::new()
            }
            Action::JumpToBottom => {
                state.chat_view.scroll_from_bottom = 0;
                Vec::new()
            }
            Action::JumpToTop => {
                state.chat_view.scroll_from_bottom = chat_max_scroll(state);
                Vec::new()
            }
            Action::EnterText => {
                // The key table binds this key only once a bot is chosen, so no bot leaves nothing to type to.
                // A held composer takes no typing, since no line typed there could be sent.
                if state.chat_view.bot.is_some() && chat_held(state).is_none() {
                    state.chat_view.mode = ChatMode::Typing;
                    state.chat_view.history_index = None;
                }
                Vec::new()
            }
            // A letter starts the message, and does in the box what it does there.
            Action::TypeChar(c) => {
                let _ = chat_action(state, Action::EnterText);
                match state.chat_view.mode {
                    ChatMode::Typing => super::on_key(state, Key::Char(c)),
                    ChatMode::Main => Vec::new(),
                }
            }
            Action::TakeBackQueued => {
                // The row binds at rest too, and the draft keeps the line in view there until the
                // next letter joins it, so the same handler runs without changing the mode.
                take_back_queued(state);
                Vec::new()
            }
            _ => Vec::new(),
        },
        ChatMode::Typing => match action {
            // A page moves the transcript and nothing else, so the words typed so far and the
            // caret in them keep the place they had.
            Action::PageUp => {
                scroll_page(state, true);
                Vec::new()
            }
            Action::PageDown => {
                scroll_page(state, false);
                Vec::new()
            }
            Action::TypeChar(c) => {
                let at = draft_byte(&state.chat_view.draft, state.chat_view.caret);
                state.chat_view.draft.insert(at, c);
                state.chat_view.caret += 1;
                state.chat_view.history_index = None;
                state.chat_view.saved_draft.clear();
                Vec::new()
            }
            Action::DeleteChar => {
                // A chip just before the caret goes whole, so a long paste is never left half cut.
                let view = &mut state.chat_view;
                let end = draft_byte(&view.draft, view.caret);
                let chip = view
                    .pastes
                    .iter()
                    .position(|(chip, _)| view.draft[..end].ends_with(chip.as_str()));
                if let Some(index) = chip {
                    let chip = view.pastes[index].0.clone();
                    view.draft.replace_range(end - chip.len()..end, "");
                    view.caret -= chip.chars().count();
                    view.history_index = None;
                    view.saved_draft.clear();
                    return Vec::new();
                }
                // A caret at the start of the draft has nothing before it, so the key leaves the
                // draft and the caret alone.
                if state.chat_view.caret > 0 {
                    let from = draft_byte(&state.chat_view.draft, state.chat_view.caret - 1);
                    let to = draft_byte(&state.chat_view.draft, state.chat_view.caret);
                    state.chat_view.draft.replace_range(from..to, "");
                    state.chat_view.caret -= 1;
                }
                state.chat_view.history_index = None;
                state.chat_view.saved_draft.clear();
                Vec::new()
            }
            Action::CaretLeft => {
                state.chat_view.caret = state.chat_view.caret.saturating_sub(1);
                Vec::new()
            }
            Action::CaretRight => {
                let len = state.chat_view.draft.chars().count();
                state.chat_view.caret = state.chat_view.caret.saturating_add(1).min(len);
                Vec::new()
            }
            Action::CaretHome => {
                let caret = state.chat_view.caret;
                state.chat_view.caret = line_start(&state.chat_view.draft, caret);
                Vec::new()
            }
            Action::CaretEnd => {
                let caret = state.chat_view.caret;
                // At the draft's very end there is no line left to end, so End jumps the
                // transcript to its newest line, as it does with the composer at rest.
                if caret >= state.chat_view.draft.chars().count() {
                    state.chat_view.scroll_from_bottom = 0;
                }
                state.chat_view.caret = line_end(&state.chat_view.draft, caret);
                Vec::new()
            }
            Action::ChatStash => {
                // With nothing set aside the draft goes aside, with an empty draft the stash comes
                // back, and with both the two change places. An empty draft with nothing aside
                // stays as it is.
                let view = &mut state.chat_view;
                if view.stash.is_empty() && view.draft.is_empty() {
                    return Vec::new();
                }
                std::mem::swap(&mut view.draft, &mut view.stash);
                view.caret = view.draft.chars().count();
                view.history_index = None;
                view.saved_draft.clear();
                Vec::new()
            }
            Action::BackslashNewLine => {
                // The backslash only marked the Enter, so it leaves the draft and the line feed
                // takes its place at the caret.
                let view = &mut state.chat_view;
                if view.caret > 0 {
                    let from = draft_byte(&view.draft, view.caret - 1);
                    let to = draft_byte(&view.draft, view.caret);
                    view.draft.replace_range(from..to, "\n");
                }
                view.history_index = None;
                view.saved_draft.clear();
                Vec::new()
            }
            Action::WordLeft
            | Action::WordRight
            | Action::DeleteWordBefore
            | Action::DeleteWordAfter
            | Action::DeleteToEnd
            | Action::PutBack => {
                let view = &mut state.chat_view;
                let changed =
                    readline_edit(&mut view.draft, &mut view.caret, &mut view.killed, &action);
                // An edit makes the draft a new line, so a recalled line stops being the history's.
                if changed {
                    view.history_index = None;
                    view.saved_draft.clear();
                }
                Vec::new()
            }
            Action::ChatHistoryUp => {
                let width = chat_draft_width(state);
                let caret = state.chat_view.caret;
                let (row, column) = draft_caret(&state.chat_view.draft, width, caret);
                // A draft of more than one row takes the caret up a row and leaves the text as it
                // is, so only the first row recalls a sent line.
                if row > 0 {
                    let above = draft_index_at(&state.chat_view.draft, width, row - 1, column);
                    state.chat_view.caret = above;
                    return Vec::new();
                }
                let len = state.chat_view.history.len();
                if len == 0 {
                    return Vec::new();
                }
                let index = match state.chat_view.history_index {
                    Some(index) => index.saturating_sub(1),
                    None => {
                        // The draft is kept aside, so the newest line's Down puts it back.
                        state.chat_view.saved_draft = state.chat_view.draft.clone();
                        len - 1
                    }
                };
                state.chat_view.history_index = Some(index);
                state.chat_view.draft = state.chat_view.history[index].clone();
                state.chat_view.caret = state.chat_view.draft.chars().count();
                Vec::new()
            }
            Action::ChatHistoryDown => {
                let width = chat_draft_width(state);
                let caret = state.chat_view.caret;
                let (row, column) = draft_caret(&state.chat_view.draft, width, caret);
                // A draft of more than one row takes the caret down a row and leaves the text as it
                // is, so only the last row steps to the next sent line.
                if row + 1 < wrap_draft(&state.chat_view.draft, width).len() {
                    let below = draft_index_at(&state.chat_view.draft, width, row + 1, column);
                    state.chat_view.caret = below;
                    return Vec::new();
                }
                let Some(index) = state.chat_view.history_index else {
                    return Vec::new();
                };
                if index + 1 < state.chat_view.history.len() {
                    let next = index + 1;
                    state.chat_view.history_index = Some(next);
                    state.chat_view.draft = state.chat_view.history[next].clone();
                } else {
                    state.chat_view.history_index = None;
                    state.chat_view.draft = std::mem::take(&mut state.chat_view.saved_draft);
                }
                state.chat_view.caret = state.chat_view.draft.chars().count();
                Vec::new()
            }
            Action::ChatClear => {
                // A non-blank draft is kept as the newest line, so Up brings it back. Its chips are
                // kept as the pastes they stand for, as a send keeps them, so the recalled line
                // still holds the paste once its chip has left the store.
                let draft = expand_pastes(&state.chat_view.draft, &state.chat_view.pastes);
                if !draft.trim().is_empty() && state.chat_view.history.last() != Some(&draft) {
                    state.chat_view.history.push(draft);
                }
                state.chat_view.draft.clear();
                state.chat_view.caret = 0;
                state.chat_view.history_index = None;
                state.chat_view.saved_draft.clear();
                Vec::new()
            }
            Action::SendText => {
                // A conversation whose last read failed takes no send: the line would go to a
                // conversation the screen cannot read back, so the draft stays untouched and the
                // notice names the failed read, with the key that reads it again on its row.
                if state.chat.error.is_some() && !state.chat_view.draft.trim().is_empty() {
                    state.last_error = Some(StatusLine {
                        source: Source::Read(Surface::Chat),
                        text: "Not sent: the last read failed".to_string(),
                    });
                    return Vec::new();
                }
                let (text, removed) = draft_for_send(state);
                let Some(bot) = state.chat_view.bot.clone() else {
                    return Vec::new();
                };
                if text.is_empty() || state.chat_view.sending.is_some() {
                    return Vec::new();
                }
                // The sent line adds rows at the end, so a scrolled window keeps its place.
                super::reads::holding_page(state, |state| {
                    take_sent_draft(state, &text);
                    let conversation = state.chat_view.conversation.clone();
                    start_chat_send(state, bot, conversation, text, removed)
                })
            }
            Action::OpenFileList => {
                // The `@` is typed as text first, so closing the list keeps it in the draft.
                let at = state.chat_view.caret;
                let _ = on_chat_action(state, Action::TypeChar('@'));
                state.file_lists_opened += 1;
                let id = state.file_lists_opened;
                state.file_list = Some(FileList {
                    id,
                    at,
                    files: None,
                    selected: 0,
                });
                vec![Effect::ListFiles { id }]
            }
            Action::OpenEditor => {
                let Some(command) = state.editor.clone() else {
                    state.last_error = Some(StatusLine {
                        source: Source::Shell,
                        text: EDITOR_UNSET.to_string(),
                    });
                    return Vec::new();
                };
                let draft = expand_pastes(&state.chat_view.draft, &state.chat_view.pastes);
                vec![Effect::OpenEditor { command, draft }]
            }
            Action::QueueText => {
                // One line waits at a time, and it goes to the conversation it was typed in even
                // when the operator reads another one before the send returns.
                let (text, removed) = draft_for_send(state);
                let Some(bot) = state.chat_view.bot.clone() else {
                    return Vec::new();
                };
                if text.is_empty()
                    || state.chat_view.sending.is_none()
                    || state.chat_view.queued.is_some()
                {
                    return Vec::new();
                }
                take_sent_draft(state, &text);
                state.chat_view.queued = Some(ChatQueued {
                    bot,
                    conversation: state.chat_view.conversation.clone(),
                    text,
                    removed,
                });
                Vec::new()
            }
            Action::TakeBackQueued => {
                // The line goes back in front of the draft and sends nothing; one written for
                // another bot or conversation stays queued, because no draft here would hold it.
                take_back_queued(state);
                Vec::new()
            }
            Action::Close => {
                // The draft is kept, so a half-written message survives a look at another bot.
                state.chat_view.mode = ChatMode::Main;
                Vec::new()
            }
            Action::StopSend => {
                // One stop per send: a second Esc while it runs would only signal the CLI again.
                if state.chat_view.sending.is_none() || state.chat_view.stopping {
                    return Vec::new();
                }
                state.chat_view.stopping = true;
                vec![Effect::ChatStop]
            }
            _ => Vec::new(),
        },
    }
}

/// The first five words of a line, joined by one space, so a refusal that went into no draft can
/// name the line it refused without quoting all of it.
fn first_words(text: &str) -> String {
    text.split_whitespace()
        .take(5)
        .collect::<Vec<_>>()
        .join(" ")
}

/// The status line a send draws when it removed hidden characters from the draft.
pub(super) fn removed_notice(count: usize) -> String {
    if count == 1 {
        "Removed 1 hidden character before sending.".to_string()
    } else {
        format!("Removed {count} hidden characters before sending.")
    }
}

/// Keeps the step the send in flight reached, for the working line. A step for a bot no send is
/// out to belongs to a send that already returned, so it is dropped.
pub fn on_chat_progress(state: &mut State, bot: BotId, step: String) {
    let ours = state
        .chat_view
        .sending
        .as_ref()
        .is_some_and(|sending| sending.bot == bot);
    if ours {
        state.chat_view.send_step = Some(step);
    }
}

/// Ends the send in flight: a send that appended re-reads the transcript, a refused one puts its draft back.
///
/// The notice a send drew for the hidden characters it removed outlives that send's own reply, so
/// the count stays readable. The next send that removes nothing clears it.
pub fn on_chat_sent(
    state: &mut State,
    bot: BotId,
    conversation: Option<String>,
    text: String,
    outcome: Result<ChatOk, ChatError>,
) -> Vec<Effect> {
    // The working line and the steps under it go, and a scrolled window keeps its place.
    let mut effects = super::reads::holding_page(state, |state| {
        end_chat_send(state, bot, conversation, text, outcome)
    });
    // Each bot an ask named is its own send, so one that failed or was stopped holds none of the
    // others back. A line queued behind the send went out first and holds the next one.
    if state.chat_view.sending.is_none() {
        effects.extend(next_ask(state));
    }
    effects
}

/// Sends one chat message to each bot an `ask` named, through the send a typed line takes: the
/// first at once while no send is out, the rest one after another as each send returns.
pub fn send_asks(state: &mut State, bots: Vec<BotId>, text: &str) -> Vec<Effect> {
    state
        .chat_view
        .asks
        .extend(bots.into_iter().map(|bot| ChatQueued {
            bot,
            conversation: None,
            text: text.to_string(),
            removed: 0,
        }));
    if state.chat_view.sending.is_some() {
        return Vec::new();
    }
    next_ask(state)
}

/// Starts the next ask line still waiting, if any.
fn next_ask(state: &mut State) -> Vec<Effect> {
    if state.chat_view.asks.is_empty() {
        return Vec::new();
    }
    let ask = state.chat_view.asks.remove(0);
    super::reads::holding_page(state, |state| {
        start_chat_send(state, ask.bot, ask.conversation, ask.text, ask.removed)
    })
}

/// The body of `on_chat_sent`, before the next ask line goes out.
fn end_chat_send(
    state: &mut State,
    bot: BotId,
    conversation: Option<String>,
    text: String,
    outcome: Result<ChatOk, ChatError>,
) -> Vec<Effect> {
    // The count is read before the send in flight is cleared, so the reply of the send that drew
    // the notice does not clear it.
    let removed = match &state.chat_view.sending {
        Some(sending) => sending.removed,
        None => 0,
    };
    let since = state
        .chat_view
        .sending
        .as_ref()
        .filter(|sending| sending.bot == bot)
        .map(|sending| sending.started_at);
    let stopped = state.chat_view.stopping;
    state.chat_view.sending = None;
    state.chat_view.stopping = false;
    state.chat_view.send_step = None;
    let here = state.chat_view.bot.as_ref() == Some(&bot)
        && state.chat_view.conversation.as_ref() == conversation.as_ref();
    // A stop that reached the CLI before it saved the line ends the send with nothing sent: the
    // CLI refuses the send, or the signal ends it while it starts and it reports no code. The
    // line is in no conversation, so it goes back into the input, as the operator's own stop.
    let unsent = stopped
        && match &outcome {
            Err(_) => true,
            Ok(ok) => ok.code == -1,
        };
    if unsent {
        let note = restore_queued_text(state);
        restore_failed_text(state, &bot, conversation.as_ref(), text);
        state.chat_view.notice_target = here.then(|| (bot.clone(), conversation.clone()));
        state.last_error = Some(StatusLine {
            source: Source::ChatSend,
            text: "stopped before it was sent".to_string(),
        });
        if let Some(note) = note {
            add_send_note(state, note);
        }
        return Vec::new();
    }
    match outcome {
        // The operator ended this run, so nothing about it is a failure to fix: the line stays
        // sent, the transcript shows the stopped turn, and a line queued behind it goes back to
        // the input rather than out, since the operator just stopped the bot.
        Ok(ok) if stopped && ok.code != 0 => {
            state.announced = Some(crate::state::Announced {
                bot: bot.0.clone(),
                since,
                run: None,
            });
            super::reads::note_finished(
                state,
                crate::state::Finished {
                    bot: bot.0.clone(),
                    state: RunState::Stopped,
                    more: 0,
                    until: state.now + crate::state::FINISHED_MS,
                },
            );
            if let Some(note) = restore_queued_text(state) {
                add_send_note(state, note);
            }
            read_after_send(state, &bot)
        }
        Ok(ok) => {
            // The send reached the conversation file, so the transcript now holds the line and the
            // failed turn of an earlier refusal there has nothing left to say.
            let landed = state.chat_view.failed.as_ref().is_some_and(|failed| {
                failed.bot == bot && failed.conversation.as_ref() == conversation.as_ref()
            });
            if landed {
                state.chat_view.failed = None;
            }
            // The send was a run, so its end is news on the status row whatever the page shows.
            // A send that parked on a question is not finished, and the inbox count says so.
            let ended = match ok.code {
                0 => Some(RunState::Done),
                1 => Some(RunState::Failed),
                _ => None,
            };
            if let Some(ended) = ended {
                state.announced = Some(crate::state::Announced {
                    bot: bot.0.clone(),
                    since,
                    run: None,
                });
                super::reads::note_finished(
                    state,
                    crate::state::Finished {
                        bot: bot.0.clone(),
                        state: ended,
                        more: 0,
                        until: state.now + crate::state::FINISHED_MS,
                    },
                );
            }
            // A line saved behind a busy bot waits for that bot, so it is no line to edit.
            // A run that failed after the message was appended puts the line back, so the
            // notice's resend key sends it again, as a refused send's line is put back below.
            // A line queued for a bot that now asks a question comes back too: the bot would refuse
            // it, and `Enter` gives it to the question.
            let landed = matches!(ok.code, 0 | 5 | 6);
            let asks = state.chat_view.queued.as_ref().is_some_and(|queued| {
                (ok.code == 5 && queued.bot == bot) || super::lists::bot_waits(state, &queued.bot)
            });
            let note = match landed && !asks {
                true => None,
                false => restore_queued_text(state),
            };
            if !landed {
                restore_failed_text(state, &bot, conversation.as_ref(), text);
            }
            let held = ok.warning.as_deref().and_then(held_message);
            if held.is_some() {
                // The question arrived since the last read, so it is read now rather than at the
                // next poll.
                state.next_poll_at = state.now;
            }
            match held.map(str::to_string).or(ok.warning) {
                Some(warning) => {
                    // A line saved behind a busy bot waits rather than fails, and a reworded
                    // sentence must not change that, so the exit code names the line.
                    let waiting = matches!(ok.code, 5 | 6);
                    let source = if waiting {
                        Source::ChatWaiting
                    } else {
                        Source::ChatSend
                    };
                    // A waiting line offers no resend key, so it names no conversation either.
                    // One that waits for an answer offers none either: `Enter` answers instead.
                    state.chat_view.notice_target = if waiting || held.is_some() {
                        None
                    } else {
                        here.then(|| (bot.clone(), conversation.clone()))
                    };
                    state.last_error = Some(StatusLine {
                        source,
                        text: warning,
                    });
                }
                None => {
                    let kept =
                        removed > 0 && matches!(&state.last_error, Some(line) if is_notice(line));
                    if !kept
                        && matches!(
                            &state.last_error,
                            Some(line)
                                if matches!(line.source, Source::ChatSend | Source::ChatWaiting)
                        )
                    {
                        // The line goes, so the send it named goes with it.
                        state.chat_view.notice_target = None;
                        state.last_error = None;
                    }
                }
            }
            if let Some(note) = note {
                add_send_note(state, note);
            }
            let mut effects = read_after_send(state, &bot);
            // The line queued behind this send goes out now that the send has returned.
            if let Some(queued) = state.chat_view.queued.take() {
                effects.extend(start_chat_send(
                    state,
                    queued.bot,
                    queued.conversation,
                    queued.text,
                    queued.removed,
                ));
            }
            effects
        }
        Err(error) => {
            // Nothing was appended, so the text goes back to be edited and sent again, but only
            // into the conversation it was written for. A line queued behind it is not sent out
            // of order: it goes back too, after the failed one.
            let note = restore_queued_text(state);
            // The refused line stands as a turn at the foot of the conversation it was written
            // for, a second refusal replacing the first. Only the shown conversation keeps one,
            // because that is the only one whose input the text goes back into.
            if here {
                state.chat_view.failed = Some(crate::state::ChatFailed {
                    bot: bot.clone(),
                    conversation: conversation.clone(),
                    text: text.clone(),
                    reason: error.line.clone(),
                });
            }
            // A refusal that put the text into no draft here names the bot and the first words of
            // the line, so the row says which line did not go out rather than a reason alone.
            let said = if here {
                error.line
            } else {
                format!(
                    "{}: not sent: {}: {}",
                    crate::state::bot_name(state, &bot.0),
                    first_words(&text),
                    error.line
                )
            };
            restore_failed_text(state, &bot, conversation.as_ref(), text);
            state.chat_view.notice_target = here.then(|| (bot.clone(), conversation.clone()));
            state.last_error = Some(StatusLine {
                source: Source::ChatSend,
                text: said,
            });
            if let Some(note) = note {
                add_send_note(state, note);
            }
            Vec::new()
        }
    }
}

/// The draft's words as a send carries them, the draft itself left as it is.
pub(super) fn sent_words(view: &ChatView) -> String {
    let (cleaned, _) = crate::text::strip_hidden(&view.draft);
    let (full, _) = crate::text::strip_hidden(&expand_pastes(&cleaned, &view.pastes));
    full.trim().to_string()
}

/// The draft as a send carries it, with the count of hidden characters it removed.
///
/// The hidden characters leave the draft first, so the line that goes out and the line the
/// history keeps are the one the reader can see, and a chip carries the whole paste it stands for,
/// cleaned the same way. A removal draws its notice.
pub(super) fn draft_for_send(state: &mut State) -> (String, usize) {
    let (cleaned, mut removed) = crate::text::strip_hidden(&state.chat_view.draft);
    state.chat_view.draft = cleaned;
    state.chat_view.caret = state.chat_view.draft.chars().count();
    let (full, hidden) = crate::text::strip_hidden(&expand_pastes(
        &state.chat_view.draft,
        &state.chat_view.pastes,
    ));
    removed += hidden;
    if removed > 0 {
        // A removal notice reports no failure, so it names no send to ask for again.
        state.chat_view.notice_target = None;
        state.last_error = Some(StatusLine {
            source: Source::ChatSend,
            text: removed_notice(removed),
        });
    }
    (full.trim().to_string(), removed)
}

/// Empties the draft a line was sent or queued from and keeps the line as the newest history
/// line, once, so a retry does not fill the history.
pub(super) fn take_sent_draft(state: &mut State, text: &str) {
    if state.chat_view.history.last().map(String::as_str) != Some(text) {
        state.chat_view.history.push(text.to_string());
    }
    state.chat_view.history_index = None;
    state.chat_view.saved_draft.clear();
    state.chat_view.draft.clear();
    state.chat_view.caret = 0;
}

/// Marks a send as out and gives the effect that runs it.
pub(super) fn start_chat_send(
    state: &mut State,
    bot: BotId,
    conversation: Option<String>,
    text: String,
    removed: usize,
) -> Vec<Effect> {
    // Another line, or a line to another conversation, leaves the refused one behind; the same
    // line sent again keeps its failed turn until the send lands or is refused again.
    let resend = state.chat_view.failed.as_ref().is_some_and(|failed| {
        failed.bot == bot && failed.conversation == conversation && failed.text == text
    });
    if !resend {
        state.chat_view.failed = None;
    }
    state.chat_view.sending = Some(ChatSending {
        bot: bot.clone(),
        text: text.clone(),
        removed,
        started_at: state.now,
    });
    state.chat_view.stopping = false;
    state.chat_view.send_step = None;
    match conversation {
        Some(conversation) => vec![Effect::ChatSendTo {
            bot,
            conversation,
            text,
        }],
        None => vec![Effect::ChatSend { bot, text }],
    }
}

/// Puts a failed send's text back in front of the draft, so `Enter` sends it again, but only into
/// the conversation it was written for: the same bot and the same named conversation, or the bot's
/// own when the send named none.
///
/// While the operator reads another bot or another conversation of the same bot the text goes into
/// no draft there, because `Enter` would send it where it was never written. The send's failure
/// line still names what happened, and on another conversation of the same bot the sent text is
/// still the newest history line, because the history belongs to the bot.
pub(super) fn restore_failed_text(
    state: &mut State,
    bot: &BotId,
    conversation: Option<&String>,
    text: String,
) {
    let here = state.chat_view.bot.as_ref() == Some(bot)
        && state.chat_view.conversation.as_ref() == conversation;
    if !here {
        // A send whose tab went to the background puts its line back in that tab's own draft,
        // so the shown draft never takes a line written for another bot.
        if let Some(page) = state.tabs.page_mut(bot) {
            if page.conversation.as_ref() == conversation {
                page.draft = match page.draft.trim().is_empty() {
                    true => text,
                    false => format!("{text} {}", page.draft),
                };
                page.caret = page.draft.chars().count();
                page.history_index = None;
            }
        }
        return;
    }
    // The text goes in front of the draft, so an open file list's `@` index no longer stands on
    // its `@`.
    state.file_list = None;
    if state.chat_view.draft.trim().is_empty() {
        state.chat_view.draft = text;
    } else {
        state.chat_view.draft = format!("{text} {}", state.chat_view.draft);
    }
    state.chat_view.caret = state.chat_view.draft.chars().count();
    state.chat_view.history_index = None;
}

/// A key while the file list is open. A printable key and `Backspace` edit the text after the
/// `@` and narrow the list, and a space, or a `Backspace` that removes the `@`, closes it. The
/// arrows move the highlight, `Enter` replaces the `@` and its text with the highlighted path, or
/// with no match closes the list and keeps the text, and `Esc` closes it and keeps the text. The
/// exit, redraw and suspend keys pass through; every other key does nothing.
pub(super) fn file_list_key(state: &mut State, key: Key) -> Option<Vec<Effect>> {
    let list = state.file_list.as_ref()?;
    let at = list.at;
    if file_list_passes(key) {
        return None;
    }
    match key {
        Key::Char(' ') => {
            state.file_list = None;
            return Some(on_chat_action(state, Action::TypeChar(' ')));
        }
        Key::Char(c) if !c.is_control() => {
            let effects = on_chat_action(state, Action::TypeChar(c));
            if let Some(list) = state.file_list.as_mut() {
                list.selected = 0;
            }
            return Some(effects);
        }
        Key::Backspace => {
            let effects = on_chat_action(state, Action::DeleteChar);
            if state.chat_view.caret <= at {
                state.file_list = None;
            } else if let Some(list) = state.file_list.as_mut() {
                list.selected = 0;
            }
            return Some(effects);
        }
        Key::Up => {
            if let Some(list) = state.file_list.as_mut() {
                list.selected = list.selected.saturating_sub(1);
            }
        }
        Key::Down => {
            let last = file_list_matches(state).len().saturating_sub(1);
            if let Some(list) = state.file_list.as_mut() {
                list.selected = (list.selected + 1).min(last);
            }
        }
        Key::Enter => {
            let matches = file_list_matches(state);
            let selected = state.file_list.as_ref().map_or(0, |list| list.selected);
            let caret = state.chat_view.caret;
            let draft: Vec<char> = state.chat_view.draft.chars().collect();
            // A path replaces only an `@` still standing where the list opened, before the caret.
            let anchored = caret > at && draft.get(at) == Some(&'@');
            if let Some(path) = matches.get(selected).filter(|_| anchored) {
                let mut text: String = draft[..at.min(draft.len())].iter().collect();
                text.push_str(path);
                let tail: String = draft[caret.min(draft.len())..].iter().collect();
                state.chat_view.caret = text.chars().count();
                text.push_str(&tail);
                state.chat_view.draft = text;
            }
            state.file_list = None;
        }
        Key::Esc => state.file_list = None,
        _ => {}
    }
    Some(Vec::new())
}

/// The status line `Ctrl+G` draws when neither `VISUAL` nor `EDITOR` names an editor.
pub const EDITOR_UNSET: &str = "Ctrl+G: set VISUAL or EDITOR to edit the draft in an editor";

/// Puts what the editor left in the draft file back as the draft, or names on the status row why
/// the draft is unchanged.
///
/// The file is the whole draft, so a file the operator emptied empties the draft. The one line
/// feed an editor adds at the end of its last line is dropped, so the caret lands after the text.
/// The draft's chips were expanded into the file, so the pastes they stood for are dropped too,
/// and a selection made before the editor ran is cleared, because the frame under it is redrawn.
pub fn on_editor_done(state: &mut State, outcome: Result<String, String>) {
    state.selection = None;
    state.press = None;
    match outcome {
        Ok(text) => {
            let text = text.strip_suffix('\n').unwrap_or(&text);
            let text = text.strip_suffix('\r').unwrap_or(text);
            state.chat_view.draft = text.to_string();
            state.chat_view.pastes.clear();
            state.chat_view.caret = state.chat_view.draft.chars().count();
            state.chat_view.history_index = None;
            if matches!(&state.last_error, Some(line) if line.source == Source::Shell
                && line.text.starts_with("Ctrl+G"))
            {
                state.last_error = None;
            }
        }
        Err(reason) => {
            state.last_error = Some(StatusLine {
                source: Source::Shell,
                text: format!("Ctrl+G: {reason}; the draft is unchanged"),
            });
        }
    }
}

/// Puts the queued line back in front of the draft and clears the queue, sending nothing. The
/// line belongs to its bot and conversation, so while the operator reads another one it stays
/// queued: no draft on screen would hold it, and taking it would lose the words.
pub(super) fn take_back_queued(state: &mut State) {
    let here = state.chat_view.queued.as_ref().is_some_and(|queued| {
        state.chat_view.bot.as_ref() == Some(&queued.bot)
            && state.chat_view.conversation == queued.conversation
    });
    if !here {
        return;
    }
    let queued = state
        .chat_view
        .queued
        .take()
        .expect("the queued line was read above");
    restore_failed_text(
        state,
        &queued.bot,
        queued.conversation.as_ref(),
        queued.text,
    );
}

/// Puts the queued line back in front of the draft instead of sending it, as a failed send's text
/// is put back, so a failed first send never lets the line behind it go out of order.
///
/// The line belongs to its bot and conversation, so while the operator reads another one it goes
/// into no draft there, and the status note this returns names it instead.
pub(super) fn restore_queued_text(state: &mut State) -> Option<String> {
    let queued = state.chat_view.queued.take()?;
    if state.chat_view.bot.as_ref() == Some(&queued.bot)
        && state.chat_view.conversation == queued.conversation
    {
        restore_failed_text(
            state,
            &queued.bot,
            queued.conversation.as_ref(),
            queued.text,
        );
        return None;
    }
    Some(format!(
        "queued line to {} not sent",
        crate::state::bot_name(state, &queued.bot.0)
    ))
}

/// Adds `note` to the send's status line, or makes it the line when the send drew none.
pub(super) fn add_send_note(state: &mut State, note: String) {
    let appended = match &state.last_error {
        Some(line) if line.source == Source::ChatSend => Some(format!("{} · {note}", line.text)),
        _ => None,
    };
    let text = match appended {
        Some(text) => text,
        None => {
            // A note that makes the line names no send of its own, so it draws no resend key.
            state.chat_view.notice_target = None;
            note
        }
    };
    state.last_error = Some(StatusLine {
        source: Source::ChatSend,
        text,
    });
}

/// Reads the chosen bot's conversation list, once at a time.
pub fn list_conversations(state: &mut State) -> Vec<Effect> {
    let Some(bot) = state.chat_view.bot.clone() else {
        return Vec::new();
    };
    // A read the operator asked for is never quiet, also when a quiet title read is already out
    // and this one waits on it.
    state.chat_view.listing_quiet = false;
    if state.chat_view.listing {
        return Vec::new();
    }
    state.chat_view.listing = true;
    vec![Effect::ListConversations { bot }]
}

/// Keeps a conversation list that still belongs to the chosen bot, and draws a failed read's line.
pub fn on_conversations_listed(
    state: &mut State,
    bot: BotId,
    outcome: Result<Read, ReadError>,
) -> Vec<Effect> {
    state.chat_view.listing = false;
    let quiet = std::mem::take(&mut state.chat_view.listing_quiet);
    match outcome {
        Ok(Read {
            payload: Payload::Conversations(list),
            ..
        }) => {
            // A reply for the bot left behind would draw its conversations under another bot's name.
            if state.chat_view.bot.as_ref() == Some(&bot) {
                state.chat_view.conversations = list;
                state.chat_view.conversations_for = Some(bot);
            }
        }
        Ok(_) => {}
        // A title is a nicety, so a read the screen asked for on its own keeps a failure to itself.
        Err(_) if quiet => {}
        Err(error) => {
            state.last_error = Some(StatusLine {
                source: Source::Read(Surface::Chat),
                text: error.line,
            });
        }
    }
    Vec::new()
}

/// Reads the chosen bot's conversation list once a transcript read of it has landed, when that
/// list was never read or does not yet hold a conversation that now has messages.
///
/// The list carries each conversation's title, so the pane's title names the conversation after
/// the screen opens, after a pick and after the first send of a new conversation, while a
/// conversation with no message yet asks for nothing on every poll.
pub fn list_owed_conversations(state: &mut State) -> Vec<Effect> {
    let Some(bot) = state.chat_view.bot.as_ref() else {
        return Vec::new();
    };
    if state.chat.error.is_some() {
        return Vec::new();
    }
    let shown = state.chat_view.conversation.as_deref().unwrap_or(&bot.0);
    let read = state.chat_view.conversations_for.as_ref() == Some(bot);
    let listed = state
        .chat_view
        .conversations
        .iter()
        .any(|summary| summary.conversation_id == shown);
    if read && (listed || state.chat.rows.messages.is_empty()) {
        return Vec::new();
    }
    let asked = (
        bot.clone(),
        shown.to_string(),
        state.chat.rows.messages.len(),
    );
    if state.chat_view.owed_list.as_ref() == Some(&asked) {
        return Vec::new();
    }
    let effects = list_conversations(state);
    if !effects.is_empty() {
        state.chat_view.owed_list = Some(asked);
        state.chat_view.listing_quiet = true;
    }
    effects
}

/// Opens the rename prompt for the conversation on screen, empty, while the page is at rest on
/// a chosen bot. With no bot chosen there is no conversation to rename, so the key does nothing.
pub fn open_rename(state: &mut State) -> Vec<Effect> {
    if state.chat_view.mode != ChatMode::Main {
        return Vec::new();
    }
    let Some(bot) = state.chat_view.bot.clone() else {
        return Vec::new();
    };
    state.rename = Some(RenamePrompt {
        bot,
        conversation: state.chat_view.conversation.clone(),
        text: String::new(),
    });
    Vec::new()
}

/// A key while the rename prompt is open. A printable key adds to the title and `Backspace` takes
/// its last character, `Enter` asks the CLI for the rename and closes the prompt, and `Esc` or
/// `Ctrl+C` closes it with nothing asked. The exit, redraw and suspend keys pass through; every
/// other key does nothing, so a typed title never lands in the draft.
///
/// The prompt sends what was typed, empty or long, and the CLI's own refusal answers it, so the
/// screen keeps no second copy of the CLI's rules.
pub(super) fn rename_key(state: &mut State, key: Key) -> Option<Vec<Effect>> {
    let prompt = state.rename.as_mut()?;
    match key {
        Key::Ctrl('d') | Key::Ctrl('l') | Key::Ctrl('z') => return None,
        Key::Char(c) if !c.is_control() => prompt.text.push(c),
        Key::Backspace => {
            prompt.text.pop();
        }
        Key::Esc | Key::Ctrl('c') => state.rename = None,
        Key::Enter => {
            let prompt = state.rename.take()?;
            // A prompt opened for another conversation than the one on screen renames nothing.
            let shown = state.chat_view.bot.as_ref() == Some(&prompt.bot)
                && state.chat_view.conversation == prompt.conversation;
            if !shown {
                return Some(Vec::new());
            }
            return Some(vec![Effect::RenameConversation {
                bot: prompt.bot,
                conversation: prompt.conversation,
                title: prompt.text,
            }]);
        }
        _ => {}
    }
    Some(Vec::new())
}

/// A paste as rename text: one line, each line break, tab or carriage return a single space and
/// every other control character dropped.
pub(super) fn rename_paste(text: &str) -> String {
    let mut line = String::new();
    for c in text.chars() {
        if matches!(c, '\n' | '\r' | '\t') {
            if !line.ends_with(' ') {
                line.push(' ');
            }
        } else if !c.is_control() {
            line.push(c);
        }
    }
    line
}

/// The rename's reply: a landed rename says so on the status row and reads the list again, so the
/// pane's title names the new title; a refused one draws the CLI's line on the notice row.
pub fn on_renamed(
    state: &mut State,
    bot: BotId,
    _conversation: Option<String>,
    title: String,
    outcome: Result<AnswerOk, AnswerError>,
) -> Vec<Effect> {
    match outcome {
        Ok(_) => {
            if matches!(&state.last_error, Some(line) if line.source == Source::Rename) {
                state.last_error = None;
            }
            let shown = crate::text::title_line(&title).unwrap_or_default();
            state.toast = Some(crate::state::Toast {
                text: format!("Renamed to {shown}"),
                failed: false,
                until: state.now.saturating_add(crate::state::TOAST_MS),
            });
            if state.chat_view.bot.as_ref() == Some(&bot) {
                // The list read in flight may predate the rename, so a fresh one is asked for.
                state.chat_view.listing = false;
                return list_conversations(state);
            }
            Vec::new()
        }
        Err(error) => {
            state.last_error = Some(StatusLine {
                source: Source::Rename,
                text: error.line,
            });
            Vec::new()
        }
    }
}

/// Keeps every chip of the draft whole after one typed action, and keeps the paste store to the
/// chips the pane still holds.
///
/// A delete whose range cuts into a chip takes the whole chip, and the word and line deletes keep
/// it for the put back. A caret left inside a chip moves to the edge the key was heading for, so
/// typed text never lands in one. A paste leaves the store only once no draft, stash, saved draft
/// or put back text holds its chip, so a chip that comes back still sends in full.
pub(super) fn keep_chips_whole(view: &mut ChatView, before: &str, action: Action) {
    let old: Vec<char> = before.chars().collect();
    let new_len = view.draft.chars().count();
    let delete = matches!(
        action,
        Action::DeleteChar
            | Action::DeleteWordBefore
            | Action::DeleteWordAfter
            | Action::DeleteToEnd
    );
    if delete && new_len < old.len() {
        let from = view.caret.min(new_len);
        let to = from + old.len() - new_len;
        let cut: String = old[..from].iter().chain(&old[to..]).collect();
        if cut == view.draft {
            let (mut start, mut end) = (from, to);
            for (chip_start, chip_end) in chip_spans(before, &view.pastes) {
                if chip_start < end && chip_end > start {
                    start = start.min(chip_start);
                    end = end.max(chip_end);
                }
            }
            if (start, end) != (from, to) {
                view.draft = old[..start].iter().chain(&old[end..]).collect();
                view.caret = start;
                if matches!(action, Action::DeleteWordBefore | Action::DeleteToEnd) {
                    view.killed = old[start..end].iter().collect();
                }
            }
        }
    }
    let caret = view.caret;
    if let Some((start, end)) = chip_spans(&view.draft, &view.pastes)
        .into_iter()
        .find(|(start, end)| *start < caret && caret < *end)
    {
        view.caret = match action {
            Action::CaretLeft | Action::WordLeft => start,
            Action::CaretRight | Action::WordRight => end,
            _ if caret - start <= end - caret => start,
            _ => end,
        };
    }
    let held = [&view.draft, &view.stash, &view.saved_draft, &view.killed];
    view.pastes
        .retain(|(chip, _)| held.iter().any(|text| text.contains(chip.as_str())));
}

/// Inserts a pasted text into the chat draft at the caret while typing, keeping its line feeds. A
/// carriage return and line feed pair or a lone carriage return each reads as one line feed. A
/// paste of more than ten lines lands as one chip naming its line count, which the send replaces
/// with the whole paste. A paste never sends.
pub(super) fn chat_on_paste(state: &mut State, text: &str) {
    if state.overlay.is_some() || state.palette.is_some() {
        return;
    }
    if state.chat_view.mode != ChatMode::Typing {
        return;
    }
    // A terminal sends a pasted line break as a carriage return and line feed pair or as a lone
    // carriage return, so the pair is read first and both forms land as one feed. A paste that
    // lands where the caret is keeps every other character as it came.
    let pasted = text.replace("\r\n", "\n").replace('\r', "\n");
    // A paste of more than ten lines would fill the composer, so the draft holds a chip naming its
    // line count and the send puts the whole paste back in its place.
    let lines = pasted.lines().count();
    let pasted = if lines > PASTE_CHIP_LINES {
        let base = format!("[pasted {lines} lines]");
        let mut chip = base.clone();
        let mut n = 1;
        while state.chat_view.pastes.iter().any(|(held, _)| *held == chip) {
            n += 1;
            chip = format!("[pasted {lines} lines #{n}]");
        }
        state.chat_view.pastes.push((chip.clone(), pasted));
        chip
    } else {
        pasted
    };
    let mut at = draft_byte(&state.chat_view.draft, state.chat_view.caret);
    for c in pasted.chars() {
        state.chat_view.draft.insert(at, c);
        at += c.len_utf8();
        state.chat_view.caret += 1;
    }
    state.chat_view.history_index = None;
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod on_chat_action {
    use super::*;
    use unicode_width::UnicodeWidthStr;

    use crate::ids::ItemId;
    use crate::keys::Context;
    use crate::layout::chat::{
        chat_composer_framed, chat_text_lines, chat_window, chat_window_rows, ChatLine, TextLine,
    };
    use crate::model::{InboxItem, ItemState, Message, Role, StatusPayload, StatusRow};
    use crate::state::{context_stack, FailKind, Msg, Palette, ReadError, Size, Verb};
    use crate::update::update;

    /// The status payload the bots list reads, one bot row per id.
    fn status_with(bots: &[&str]) -> StatusPayload {
        StatusPayload {
            rows: bots
                .iter()
                .map(|bot_id| StatusRow {
                    kind: "bot".to_string(),
                    bot_id: bot_id.to_string(),
                    ..StatusRow::default()
                })
                .collect(),
            ..StatusPayload::default()
        }
    }

    /// A state on the page with a bot chosen and four bots listed.
    fn state_on_chat() -> State {
        let mut state = State {
            size: Size { cols: 80, rows: 24 },
            ..State::default()
        };
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.status.rows = status_with(&["archive", "digest", "hello", "nightly-report"]);
        state
    }

    /// One message of the transcript, with the fields the window reads.
    fn message(role: Role, text: &str) -> Message {
        Message {
            role,
            text: text.to_string(),
            ..Message::default()
        }
    }

    /// The composer is the stack while typing, and the page over the shared rows is the stack at
    /// rest.
    #[test]
    fn context_follows_the_chat_mode() {
        let mut state = state_on_chat();
        assert_eq!(context_stack(&state), vec![Context::Page, Context::Main]);
        state.chat_view.mode = ChatMode::Typing;
        assert_eq!(context_stack(&state), vec![Context::Composer]);
    }

    /// Enter enters typing, the typed line is sent trimmed, and a second Enter finds the send still out.
    #[test]
    fn enter_types_and_send_hands_off_the_trimmed_draft() {
        let mut state = state_on_chat();
        update(&mut state, Msg::Key(Key::Enter));
        assert_eq!(state.chat_view.mode, ChatMode::Typing);
        for c in "  hi  ".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        assert_eq!(state.chat_view.draft, "  hi  ");

        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert_eq!(
            effects,
            vec![Effect::ChatSend {
                bot: BotId("hello".to_string()),
                text: "hi".to_string(),
            }]
        );
        assert_eq!(
            state.chat_view.sending,
            Some(ChatSending {
                bot: BotId("hello".to_string()),
                text: "hi".to_string(),
                removed: 0,
                started_at: 0,
            })
        );
        assert!(state.chat_view.draft.is_empty());
        assert!(update(&mut state, Msg::Key(Key::Enter)).is_empty());
    }

    /// A draft that is blank after trimming sends nothing and leaves the history alone.
    #[test]
    fn blank_draft_sends_nothing() {
        let mut state = state_on_chat();
        update(&mut state, Msg::Key(Key::Enter));
        for c in "   ".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        assert!(update(&mut state, Msg::Key(Key::Enter)).is_empty());
        assert_eq!(state.chat_view.sending, None);
        assert!(state.chat_view.history.is_empty());
    }

    /// Up walks the sent lines back to the oldest, and Down walks them forward to the kept draft.
    #[test]
    fn history_recalls_and_restores_the_draft() {
        let mut state = state_on_chat();
        update(&mut state, Msg::Key(Key::Enter));
        for text in ["one", "two"] {
            for c in text.chars() {
                update(&mut state, Msg::Key(Key::Char(c)));
            }
            update(&mut state, Msg::Key(Key::Enter));
            on_chat_sent(
                &mut state,
                BotId("hello".to_string()),
                None,
                text.to_string(),
                Ok(ChatOk {
                    code: 0,
                    warning: None,
                }),
            );
        }
        assert_eq!(
            state.chat_view.history,
            vec!["one".to_string(), "two".to_string()]
        );

        for c in "dra".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        update(&mut state, Msg::Key(Key::Up));
        assert_eq!(state.chat_view.draft, "two");
        update(&mut state, Msg::Key(Key::Up));
        assert_eq!(state.chat_view.draft, "one");
        update(&mut state, Msg::Key(Key::Down));
        assert_eq!(state.chat_view.draft, "two");
        update(&mut state, Msg::Key(Key::Down));
        assert_eq!(state.chat_view.draft, "dra");
    }

    /// A refused send appended nothing, so the text comes back and the next Enter sends it once.
    #[test]
    fn refused_send_puts_the_draft_back() {
        let mut state = state_on_chat();
        update(&mut state, Msg::Key(Key::Enter));
        for c in "hi".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        assert_eq!(update(&mut state, Msg::Key(Key::Enter)).len(), 1);

        let effects = on_chat_sent(
            &mut state,
            BotId("hello".to_string()),
            None,
            "hi".to_string(),
            Err(ChatError {
                kind: FailKind::Exit(4),
                line: "bots: body-secret".to_string(),
            }),
        );
        assert!(effects.is_empty());
        assert_eq!(state.chat_view.draft, "hi");
        assert_eq!(
            state.last_error,
            Some(StatusLine {
                source: Source::ChatSend,
                text: "bots: body-secret".to_string(),
            })
        );

        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert_eq!(
            effects,
            vec![Effect::ChatSend {
                bot: BotId("hello".to_string()),
                text: "hi".to_string(),
            }]
        );
    }

    /// A message the bot refused because it asked something a moment earlier says so in words, on
    /// the status row and in the conversation, comes back to the box and is read about at once.
    #[test]
    fn a_held_send_says_the_question_comes_first() {
        let mut state = state_on_chat();
        send_out(&mut state, "hi");
        state.now = 7_000;
        state.next_poll_at = 12_000;
        on_chat_sent(
            &mut state,
            BotId("hello".to_string()),
            None,
            "hi".to_string(),
            Ok(ChatOk {
                code: 1,
                warning: Some("bots: abc123 quarantined: held-needs-you".to_string()),
            }),
        );
        let words = "Not delivered: the bot waits for an answer to its question first.";
        let line = state.last_error.as_ref().map(|line| line.text.as_str());
        assert_eq!(line, Some(words));
        assert_eq!(state.chat_view.notice_target, None);
        assert_eq!(state.chat_view.draft, "hi");
        assert_eq!(state.next_poll_at, 7_000);

        state.chat.rows.messages = vec![message(Role::Bot, "failed: held-needs-you")];
        for width in [80, 30] {
            let drawn: Vec<String> = crate::layout::chat::chat_turn_lines(&state, 0, width)
                .into_iter()
                .map(|line| line.line)
                .collect();
            assert_eq!(drawn.join(" "), words, "{width}");
        }
        state.chat.rows.messages = vec![message(Role::Bot, "failed: budget-spent")];
        let drawn = crate::layout::chat::chat_turn_lines(&state, 0, 80);
        assert_eq!(drawn[0].line, "failed: budget-spent");
    }

    /// A line queued behind a send that ended on a question goes back to the box, because the bot
    /// would refuse it.
    #[test]
    fn a_line_queued_behind_a_question_comes_back() {
        let mut state = state_on_chat();
        send_out(&mut state, "hi");
        for c in "next".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        update(&mut state, Msg::Key(Key::Enter));
        assert!(state.chat_view.queued.is_some());
        let effects = on_chat_sent(
            &mut state,
            BotId("hello".to_string()),
            None,
            "hi".to_string(),
            Ok(ChatOk {
                code: 5,
                warning: None,
            }),
        );
        assert!(
            !effects
                .iter()
                .any(|effect| matches!(effect, Effect::ChatSend { .. })),
            "{effects:?}"
        );
        assert_eq!(state.chat_view.draft, "next");
        assert!(state.chat_view.queued.is_none());
    }

    /// Types `text` and sends it to hello's own conversation, leaving the send out.
    fn send_out(state: &mut State, text: &str) {
        update(state, Msg::Key(Key::Enter));
        for c in text.chars() {
            update(state, Msg::Key(Key::Char(c)));
        }
        assert_eq!(update(state, Msg::Key(Key::Enter)).len(), 1);
        assert!(state.chat_view.sending.is_some());
    }

    /// Asks whether the run must stop and says yes.
    fn stop(state: &mut State) -> Vec<Effect> {
        update(state, Msg::Key(Key::Ctrl('c')));
        // The question stands on the screen before it is answered.
        state.footer_unseen = false;
        update(state, Msg::Key(Key::Enter))
    }

    /// `Ctrl+C` and `Enter` while a send is out ask the chat worker to stop it and keep the input
    /// open. The same again while that stop runs signals nothing twice.
    #[test]
    fn a_confirmed_stop_ends_a_pending_send_once() {
        let mut state = state_on_chat();
        send_out(&mut state, "hi");

        let effects = stop(&mut state);
        assert_eq!(effects, vec![Effect::ChatStop]);
        assert!(state.chat_view.stopping);
        assert_eq!(state.chat_view.mode, ChatMode::Typing);

        let effects = stop(&mut state);
        assert!(effects.is_empty(), "{effects:?}");
        assert!(state.chat_view.stopping);
        assert_eq!(state.chat_view.mode, ChatMode::Typing);
    }

    /// With no send out, Esc leaves the input as it always has and asks for no stop.
    #[test]
    fn esc_leaves_when_no_send_is_out() {
        let mut state = state_on_chat();
        update(&mut state, Msg::Key(Key::Enter));
        let effects = update(&mut state, Msg::Key(Key::Esc));
        assert!(effects.is_empty(), "{effects:?}");
        assert_eq!(state.chat_view.mode, ChatMode::Main);
        assert!(!state.chat_view.stopping);
    }

    /// A send the operator stopped ends as the operator asked: its text does not come back into
    /// the input, no failure line is drawn, and the transcript is read again for the stopped turn.
    #[test]
    fn a_stopped_send_restores_no_text_and_draws_no_failure() {
        let mut state = state_on_chat();
        send_out(&mut state, "hi");
        stop(&mut state);
        update(
            &mut state,
            Msg::ChatProgress {
                bot: BotId("hello".to_string()),
                step: "using a tool".to_string(),
            },
        );

        let effects = on_chat_sent(
            &mut state,
            BotId("hello".to_string()),
            None,
            "hi".to_string(),
            Ok(ChatOk {
                code: 1,
                warning: Some(
                    "bots: chat --message exited 1: hello run 20261125T211404Z-0f1e2d3c stopped"
                        .to_string(),
                ),
            }),
        );
        assert_eq!(state.chat_view.draft, "");
        assert_eq!(state.last_error, None);
        assert_eq!(state.chat_view.failed, None);
        assert!(!state.chat_view.stopping);
        assert_eq!(state.chat_view.send_step, None);
        assert!(
            effects
                .iter()
                .any(|effect| matches!(effect, Effect::Fetch { bot: Some(_), .. })),
            "{effects:?}"
        );
    }

    /// A stop that reaches the CLI before it saved the line ends the send with nothing sent, by
    /// its refusal or by the signal itself. The line goes back into the input to send again, as
    /// the operator's own stop and not as a failed turn.
    #[test]
    fn a_send_stopped_before_its_line_was_saved_puts_the_line_back() {
        let outcomes = [
            Err(ChatError {
                kind: FailKind::Exit(4),
                line: "bots: chat-stopped-before-sent: nothing was sent".to_string(),
            }),
            Ok(ChatOk {
                code: -1,
                warning: None,
            }),
        ];
        for outcome in outcomes {
            let mut state = state_on_chat();
            send_out(&mut state, "hi");
            stop(&mut state);

            on_chat_sent(
                &mut state,
                BotId("hello".to_string()),
                None,
                "hi".to_string(),
                outcome,
            );
            assert_eq!(state.chat_view.draft, "hi");
            assert_eq!(state.chat_view.failed, None);
            assert!(!state.chat_view.stopping);
            assert_eq!(
                state.last_error.as_ref().map(|line| line.text.as_str()),
                Some("stopped before it was sent")
            );
        }
    }

    /// A progress message names the step the send's run is at, for the send that is out only.
    #[test]
    fn a_progress_message_sets_the_step_of_the_send_out() {
        let mut state = state_on_chat();
        update(
            &mut state,
            Msg::ChatProgress {
                bot: BotId("hello".to_string()),
                step: "writing".to_string(),
            },
        );
        assert_eq!(state.chat_view.send_step, None, "no send was out");

        send_out(&mut state, "hi");
        update(
            &mut state,
            Msg::ChatProgress {
                bot: BotId("hello".to_string()),
                step: "using a tool".to_string(),
            },
        );
        assert_eq!(state.chat_view.send_step.as_deref(), Some("using a tool"));
    }

    /// Refuses the send of `text` to hello's own conversation with the CLI's `reason`.
    fn refuse(state: &mut State, text: &str, reason: &str) {
        on_chat_sent(
            state,
            BotId("hello".to_string()),
            None,
            text.to_string(),
            Err(ChatError {
                kind: FailKind::Exit(4),
                line: reason.to_string(),
            }),
        );
    }

    /// A refused send keeps a failed turn holding its text and its reason. A second refusal
    /// replaces it, sending the same text again keeps it while that send is out, and a send that
    /// lands clears it.
    #[test]
    fn a_refused_send_keeps_a_failed_turn_until_a_later_send_lands() {
        let mut state = state_on_chat();
        update(&mut state, Msg::Key(Key::Enter));
        for c in "hi".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        update(&mut state, Msg::Key(Key::Enter));
        refuse(
            &mut state,
            "hi",
            "Not sent: the bots listener is not running",
        );
        assert_eq!(
            state.chat_view.failed,
            Some(crate::state::ChatFailed {
                bot: BotId("hello".to_string()),
                conversation: None,
                text: "hi".to_string(),
                reason: "Not sent: the bots listener is not running".to_string(),
            })
        );
        assert_eq!(state.chat_view.draft, "hi", "the text still goes back");

        update(&mut state, Msg::Key(Key::Enter));
        refuse(&mut state, "hi", "Not sent: the queue is full");
        assert_eq!(state.chat_view.draft, "hi");
        assert_eq!(
            state
                .chat_view
                .failed
                .as_ref()
                .map(|failed| failed.reason.as_str()),
            Some("Not sent: the queue is full")
        );

        update(&mut state, Msg::Key(Key::Enter));
        assert!(state.chat_view.sending.is_some());
        assert!(
            state.chat_view.failed.is_some(),
            "the same text sent again keeps its failed turn while it is out"
        );
        on_chat_sent(
            &mut state,
            BotId("hello".to_string()),
            None,
            "hi".to_string(),
            Ok(ChatOk {
                code: 0,
                warning: None,
            }),
        );
        assert_eq!(state.chat_view.failed, None);
    }

    /// A poll that went out before the send returned may hold the transcript from before the line,
    /// so the send reads again and the poll's older reply is dropped.
    #[test]
    fn a_landed_or_stopped_send_replaces_the_chat_read_that_is_still_out() {
        for (code, stopping) in [(0, false), (1, true)] {
            let mut state = state_on_chat();
            send_out(&mut state, "x");
            if stopping {
                stop(&mut state);
            }
            state.chat.in_flight = true;
            let polled = state.chat.generation;

            let effects = on_chat_sent(
                &mut state,
                BotId("hello".to_string()),
                None,
                "x".to_string(),
                Ok(ChatOk {
                    code,
                    warning: None,
                }),
            );
            assert_eq!(
                effects,
                vec![Effect::Fetch {
                    surface: Surface::Chat,
                    bot: Some(BotId("hello".to_string())),
                    generation: polled + 1,
                }]
            );

            crate::update::on_fetched(
                &mut state,
                Surface::Chat,
                polled,
                Err(ReadError {
                    kind: FailKind::Timeout,
                    line: "the reply of the older poll".to_string(),
                }),
            );
            assert!(state.chat.in_flight, "the newer read is still awaited");
            assert_eq!(state.chat.error, None);
        }
    }

    /// A failed turn clears once the operator sends another line, and once the pane shows another
    /// conversation.
    #[test]
    fn a_failed_turn_clears_on_another_line_or_another_conversation() {
        let mut state = state_on_chat();
        update(&mut state, Msg::Key(Key::Enter));
        refuse(
            &mut state,
            "hi",
            "Not sent: the bots listener is not running",
        );
        assert!(state.chat_view.failed.is_some());
        state.chat_view.draft = "something else".to_string();
        state.chat_view.caret = state.chat_view.draft.chars().count();
        update(&mut state, Msg::Key(Key::Enter));
        assert_eq!(state.chat_view.failed, None, "another line clears it");

        state.chat_view.sending = None;
        refuse(
            &mut state,
            "hi",
            "Not sent: the bots listener is not running",
        );
        assert!(state.chat_view.failed.is_some());
        state.chat_view.conversation = Some("other".to_string());
        let now = state.now;
        update(&mut state, Msg::Tick { now });
        assert_eq!(
            state.chat_view.failed, None,
            "another conversation clears it"
        );
    }

    /// A send that appended draws its warning and reads the transcript again.
    #[test]
    fn appended_send_reads_the_transcript_again() {
        let mut state = state_on_chat();
        let effects = on_chat_sent(
            &mut state,
            BotId("hello".to_string()),
            None,
            "hi".to_string(),
            Ok(ChatOk {
                code: 1,
                warning: Some("bots: chat --message exited 1: executor exited 1".to_string()),
            }),
        );
        assert_eq!(
            state.last_error,
            Some(StatusLine {
                source: Source::ChatSend,
                text: "bots: chat --message exited 1: executor exited 1".to_string(),
            })
        );
        assert_eq!(
            effects,
            vec![Effect::Fetch {
                surface: Surface::Chat,
                bot: Some(BotId("hello".to_string())),
                generation: 1,
            }]
        );
    }

    /// `b` on the page at rest is a letter: it starts the message, opens no list and starts no
    /// read, at a width where the panel stacks and at one where it stands beside the page.
    #[test]
    fn b_on_the_page_starts_the_message() {
        for cols in [80, 120] {
            let mut state = state_on_chat();
            state.size.cols = cols;
            let effects = update(&mut state, Msg::Key(Key::Char('b')));
            assert!(effects.is_empty(), "{cols}: {effects:?}");
            assert_eq!(state.chat_view.draft, "b", "{cols}");
            assert_eq!(context_stack(&state), vec![Context::Composer], "{cols}");
        }
    }

    /// The first status read chooses the only bot when one is listed, and leaves several to the
    /// bots panel with no list of its own opened.
    #[test]
    fn first_visit_chooses_a_lone_bot_and_leaves_several_to_the_panel() {
        let mut state = State {
            size: Size { cols: 80, rows: 24 },
            ..State::default()
        };
        state.status.rows = status_with(&["archive", "digest", "hello", "nightly-report"]);
        assert!(!chat_first_choice(&mut state), "nothing is chosen yet");
        assert_eq!(state.chat_view.bot, None);
        assert_eq!(state.chat_view.mode, ChatMode::Main);

        let mut state = State {
            size: Size { cols: 80, rows: 24 },
            ..State::default()
        };
        state.status.rows = status_with(&["hello"]);
        assert!(chat_first_choice(&mut state));
        assert_eq!(state.chat_view.bot, Some(BotId("hello".to_string())));
    }

    /// A paste adds text to the draft while typing, each line break as one line feed, and never sends.
    #[test]
    fn paste_appends_while_typing_and_never_sends() {
        let mut state = state_on_chat();
        update(&mut state, Msg::Key(Key::Enter));
        let effects = update(&mut state, Msg::Paste("a\nb\rc".to_string()));
        assert!(effects.is_empty());
        assert_eq!(state.chat_view.draft, "a\nb\nc");
        assert_eq!(state.chat_view.sending, None);

        let mut state = state_on_chat();
        let effects = update(&mut state, Msg::Paste("a\nb\rc".to_string()));
        assert!(effects.is_empty());
        assert_eq!(
            state.chat_view.draft, "a\nb\nc",
            "a paste starts the message"
        );
    }

    /// A paste on the open menu types its first line into the filter and drops the rest.
    #[test]
    fn tx_10_a_menu_paste_types_its_first_line_only() {
        let mut state = State {
            palette: Some(Palette::default()),
            ..State::default()
        };
        let effects = update(&mut state, Msg::Paste("pa\nuse\rx".to_string()));
        assert!(effects.is_empty());
        assert_eq!(
            state
                .palette
                .as_ref()
                .map(|palette| palette.filter.as_str()),
            Some("pa")
        );
    }

    /// A paste on the menu's confirm line types nothing and leaves the menu as it was.
    #[test]
    fn tx_10_a_menu_paste_on_the_confirm_line_changes_nothing() {
        let mut state = State {
            palette: Some(Palette {
                filter: "pau".to_string(),
                confirm: Some((Verb::Pause, BotId("hello".to_string()))),
                ..Palette::default()
            }),
            ..State::default()
        };
        let before = state.clone();
        let effects = update(&mut state, Msg::Paste("yes".to_string()));
        assert!(effects.is_empty());
        assert_eq!(state.palette, before.palette);
    }

    /// A message's text wraps to the pane less the two columns of the turn's mark and keeps the
    /// indent each of its own lines came with, so a list item and a code line hang inside the
    /// reply's column.
    #[test]
    fn text_lines_keep_the_column_and_their_own_indent() {
        assert_eq!(
            chat_text_lines(
                &state_on_chat(),
                "a reply:\n- a list item\n\n    cargo test",
                80
            ),
            vec![
                "a reply:".to_string(),
                "- a list item".to_string(),
                String::new(),
                "    cargo test".to_string(),
            ]
        );
    }

    /// The text column stops growing at 100 columns, so a line on a wide terminal never runs the
    /// whole width of the pane and a narrow one still gives the mark its two cells.
    #[test]
    fn text_lines_stop_at_the_text_column() {
        let long = "word ".repeat(60);
        for (width, most) in [(200, 100), (30, 28)] {
            let lines = chat_text_lines(&state_on_chat(), &long, width);
            assert!(lines.len() > 1, "the text wraps at {width} columns");
            for line in lines {
                assert!(
                    UnicodeWidthStr::width(line.as_str()) <= most,
                    "a line of {width} columns draws {} cells",
                    UnicodeWidthStr::width(line.as_str())
                );
            }
        }
    }

    /// A window that cannot hold every line fills every row with the transcript's last lines, cut
    /// by line, and its earlier marker counts the lines hidden above it.
    #[test]
    fn window_drops_whole_turns_and_marks_them() {
        let mut state = state_on_chat();
        state.chat.rows.messages = (0..5)
            .map(|index| message(Role::Human, &format!("m{index}")))
            .collect();
        state.chat_view.sending = Some(ChatSending {
            bot: BotId("hello".to_string()),
            text: "m4".to_string(),
            removed: 0,
            started_at: 0,
        });

        // The read never landed, so the pane is loading, and a loading pane frames its composer
        // as every other state with a bot does. A conversation takes the whole terminal, so
        // fifteen rows leave nine for the transcript once the composer's rules, footer lines and
        // the fixed working row are taken.
        state.size.cols = 59;
        state.size.rows = 15;
        let rows = chat_window_rows(&state);
        assert_eq!(rows, 9);
        let window = chat_window(&state, chat_width(&state), rows);
        // The marker takes one row and the last eight lines are cut by line, so the window fills
        // all nine rows and the marker counts the two lines hidden above it.
        assert_eq!(window.len(), rows);
        assert_eq!(window[0], ChatLine::EarlierLines(2));
        assert_eq!(window[1], ChatLine::Head(1));
        // The cut lands by line, inside the second turn, whose text draws under the marker.
        assert!(
            matches!(
                &window[2],
                ChatLine::Text(TextLine { index: 1, line, first: true, .. }) if line == "m1"
            ),
            "{:?}",
            window[2]
        );
        // The head row of the next turn stands where a blank parts the two.
        assert_eq!(window[3], ChatLine::Head(2));
        assert_eq!(window[window.len() - 2], ChatLine::Head(4));
        assert!(
            matches!(
                &window[window.len() - 1],
                ChatLine::Text(TextLine { index: 4, line, .. }) if line == "m4"
            ),
            "{:?}",
            window[window.len() - 1]
        );
    }

    /// Every body row outside the composer is available to the transcript.
    #[test]
    fn window_rows_leave_room_for_the_caption_and_the_composer() {
        let mut state = state_on_chat();
        state.chat.last_ok_at = Some(0);
        state.size.cols = 120;
        // A conversation is the whole terminal: no chrome rows are taken from the body.
        assert_eq!(state.body_rows(), 24);
        assert_eq!(chat_window_rows(&state), 18);
        // One layout at every width: a narrow window wraps text and changes nothing else.
        state.size.cols = 59;
        assert_eq!(state.body_rows(), 24);
        assert!(chat_composer_framed(&state));
        assert_eq!(chat_window_rows(&state), 18);

        // A short window still frames the composer between its rules and footer lines, and the
        // transcript takes the rows the composer leaves.
        state.size = Size { cols: 92, rows: 11 };
        assert!(chat_composer_framed(&state));
        assert_eq!(chat_window_rows(&state), 6);
    }

    /// An open ask costs the transcript no row: no separate ask line stands above the composer,
    /// so the window keeps the same rows whether the item waits or was answered.
    #[test]
    fn the_folded_ask_costs_no_transcript_rows() {
        let mut state = State {
            size: Size {
                cols: 140,
                rows: 40,
            },
            ..State::default()
        };
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.status.rows = status_with(&["hello"]);
        state.chat.last_ok_at = Some(0);
        state.inbox.rows = vec![InboxItem {
            id: ItemId("i1".to_string()),
            bot_id: "hello".to_string(),
            question: "Ship the release?".to_string(),
            state: ItemState::Open,
            ..InboxItem::default()
        }];
        // A conversation is the whole terminal: no chrome rows are taken from the body.
        assert_eq!(state.body_rows(), 40);
        assert_eq!(chat_window_rows(&state), 34);

        // An answered item keeps the same room for the transcript.
        state.inbox.rows[0].state = ItemState::Answered;
        assert_eq!(chat_window_rows(&state), 34);
    }

    /// The scroll stops at the lines above the window and comes back to the bottom.
    #[test]
    fn scroll_clamps_to_the_lines_above_the_window() {
        let mut state = state_on_chat();
        state.chat.rows.messages = (0..30)
            .map(|index| message(Role::Human, &format!("m{index}")))
            .collect();

        for _ in 0..1_000 {
            update(&mut state, Msg::Key(Key::Up));
        }
        assert_eq!(state.chat_view.scroll_from_bottom, chat_max_scroll(&state));

        for _ in 0..1_000 {
            update(&mut state, Msg::Key(Key::Down));
        }
        assert_eq!(state.chat_view.scroll_from_bottom, 0);
    }
}

#[cfg(test)]
mod conversation_tests {
    use super::*;
    use crate::model::ConversationSummary;
    use crate::state::{FailKind, Msg};
    use crate::update::update;

    /// A state with one bot chosen, so a conversation list read has a bot to name.
    fn state_with_hello() -> State {
        let mut state = State::default();
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state
    }

    /// One conversation summary, with the name and the time the list carries.
    fn summary(name: &str, at: &str) -> ConversationSummary {
        ConversationSummary {
            conversation_id: name.to_string(),
            last_message_at: at.to_string(),
            ..ConversationSummary::default()
        }
    }

    /// The read is issued for the chosen bot, and a second ask waits for the first reply.
    #[test]
    fn io_33_list_reads_the_chosen_bot_once_at_a_time() {
        let mut state = state_with_hello();

        assert_eq!(
            list_conversations(&mut state),
            vec![Effect::ListConversations {
                bot: BotId("hello".to_string()),
            }]
        );
        assert!(state.chat_view.listing);
        assert!(list_conversations(&mut state).is_empty());
    }

    /// A list that landed for the chosen bot is kept, so the menu can list its conversations.
    #[test]
    fn io_33_a_landed_list_is_kept_for_its_bot() {
        let mut state = state_with_hello();
        list_conversations(&mut state);
        let listed = vec![
            summary("standup", "2026-11-25T21:10:00.000Z"),
            summary("hello", "2026-11-25T21:04:00.000Z"),
        ];

        let effects = update(
            &mut state,
            Msg::ConversationsListed {
                bot: BotId("hello".to_string()),
                outcome: Ok(Read {
                    payload: Payload::Conversations(listed.clone()),
                    warning: None,
                }),
            },
        );

        assert!(effects.is_empty(), "{effects:?}");
        assert!(!state.chat_view.listing);
        assert_eq!(state.chat_view.conversations, listed);
        assert_eq!(
            state.chat_view.conversations_for,
            Some(BotId("hello".to_string()))
        );
    }

    /// A list that landed for another bot is dropped, so the chosen bot keeps its own conversations.
    #[test]
    fn io_33_a_list_for_another_bot_is_dropped() {
        let mut state = state_with_hello();
        list_conversations(&mut state);

        update(
            &mut state,
            Msg::ConversationsListed {
                bot: BotId("digest".to_string()),
                outcome: Ok(Read {
                    payload: Payload::Conversations(vec![summary(
                        "digest",
                        "2026-11-25T21:10:00.000Z",
                    )]),
                    warning: None,
                }),
            },
        );

        assert!(!state.chat_view.listing);
        assert!(state.chat_view.conversations.is_empty());
        assert_eq!(state.chat_view.conversations_for, None);
    }

    /// A refused list read draws its line and leaves the listed conversations as they were.
    #[test]
    fn io_33_a_refused_list_draws_its_line() {
        let mut state = state_with_hello();
        list_conversations(&mut state);
        let listed = state.chat_view.conversations.clone();

        let effects = on_conversations_listed(
            &mut state,
            BotId("hello".to_string()),
            Err(ReadError {
                kind: FailKind::Exit(2),
                line: "bots: chat takes no --list".to_string(),
            }),
        );

        assert!(effects.is_empty(), "{effects:?}");
        assert_eq!(
            state.last_error,
            Some(StatusLine {
                source: Source::Read(Surface::Chat),
                text: "bots: chat takes no --list".to_string(),
            })
        );
        assert!(!state.chat_view.listing);
        assert_eq!(state.chat_view.conversations, listed);
    }
}

#[cfg(test)]
mod named_conversation_tests {
    use super::*;
    use crate::state::{Msg, Size};
    use crate::update::reads::refresh;
    use crate::update::update;

    /// A state on the page with the hello bot chosen and one named conversation picked.
    fn state_on_chat(conversation: Option<&str>) -> State {
        let mut state = State {
            size: Size { cols: 80, rows: 24 },
            ..State::default()
        };
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat_view.conversation = conversation.map(str::to_string);
        state
    }

    /// The chat read one effect list carries, so a test names the read the pane issued.
    fn chat_read(effects: &[Effect]) -> Vec<&Effect> {
        effects
            .iter()
            .filter(|effect| {
                matches!(
                    effect,
                    Effect::Fetch {
                        surface: Surface::Chat,
                        ..
                    } | Effect::FetchConversation { .. }
                )
            })
            .collect()
    }

    /// The conversation a refresh reads for the page and the generation of that read.
    fn page_read(effects: &[Effect]) -> Option<(Option<&str>, u64)> {
        effects.iter().find_map(|effect| match effect {
            Effect::FetchRefresh {
                reads,
                page: Some(page),
            } => {
                let (_, generation) = reads.iter().find(|(read, _)| *read == Surface::Chat)?;
                Some((page.conversation.as_deref(), *generation))
            }
            _ => None,
        })
    }

    /// A chosen conversation is read and sent by its own name, never as the bot's own conversation.
    #[test]
    fn io_33_a_named_conversation_reads_and_sends_by_name() {
        let mut state = state_on_chat(Some("standup"));
        let effects = refresh(&mut state);
        assert_eq!(page_read(&effects), Some((Some("standup"), 1)));

        update(&mut state, Msg::Key(Key::Enter));
        assert_eq!(state.chat_view.mode, ChatMode::Typing);
        for c in "hi".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert_eq!(
            effects,
            vec![Effect::ChatSendTo {
                bot: BotId("hello".to_string()),
                conversation: "standup".to_string(),
                text: "hi".to_string(),
            }]
        );
    }

    /// The listed bots and conversations a menu test needs: the hello bot on a status read, with
    /// its list read naming its own conversation and two named ones.
    fn state_with_listed(conversation: Option<&str>) -> State {
        let mut state = state_on_chat(conversation);
        state.status.rows.rows = vec![crate::model::StatusRow {
            kind: "bot".to_string(),
            bot_id: "hello".to_string(),
            ..crate::model::StatusRow::default()
        }];
        state.chat_view.conversations_for = Some(BotId("hello".to_string()));
        state.chat_view.conversations = ["standup", "retro", "hello"]
            .iter()
            .map(|name| crate::model::ConversationSummary {
                conversation_id: name.to_string(),
                ..crate::model::ConversationSummary::default()
            })
            .collect();
        state
    }

    /// The conversation entries the menu lists, as the command each runs.
    fn menu_conversations(state: &State) -> Vec<crate::state::Command> {
        crate::state::palette_listed(state)
            .into_iter()
            .map(|entry| entry.command)
            .filter(|command| matches!(command, crate::state::Command::Conversation(_)))
            .collect()
    }

    /// The menu reads the conversation list as it opens and lists the named conversations the page
    /// does not show; running one reads it by name and, where one view fills the frame,
    /// opens the page.
    #[test]
    fn the_menu_lists_the_conversations_and_reads_the_one_run() {
        let mut state = state_with_listed(None);
        let effects = update(&mut state, Msg::Key(Key::Ctrl('p')));
        // The grants the menu offers to revoke are read on the same open.
        assert_eq!(
            effects,
            vec![
                Effect::FetchGrants { generation: 1 },
                Effect::ListConversations {
                    bot: BotId("hello".to_string()),
                },
            ]
        );
        assert_eq!(
            menu_conversations(&state),
            vec![
                crate::state::Command::Conversation(Some("standup".to_string())),
                crate::state::Command::Conversation(Some("retro".to_string())),
            ]
        );

        for c in "retro".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert!(state.palette.is_none());
        assert_eq!(state.chat_view.conversation.as_deref(), Some("retro"));
        let reads = chat_read(&effects);
        assert!(
            matches!(
                reads.as_slice(),
                [Effect::FetchConversation { bot, conversation, .. }]
                    if bot.0 == "hello" && conversation == "retro"
            ),
            "{reads:?}"
        );
    }

    /// While a named conversation is shown the menu offers the bot's own first and leaves the shown
    /// one out; running the bot's own reads it with the name dropped.
    #[test]
    fn the_menu_goes_back_to_the_bots_own_conversation() {
        let mut state = state_with_listed(Some("standup"));
        state.size.cols = 120;
        update(&mut state, Msg::Key(Key::Ctrl('p')));
        assert_eq!(
            menu_conversations(&state),
            vec![
                crate::state::Command::Conversation(None),
                crate::state::Command::Conversation(Some("retro".to_string())),
            ]
        );

        for c in "own".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert_eq!(state.chat_view.conversation, None);
        assert_eq!(
            chat_read(&effects),
            vec![&Effect::Fetch {
                surface: Surface::Chat,
                bot: Some(BotId("hello".to_string())),
                generation: 1,
            }]
        );
    }

    /// With no name picked the chat pane reads and sends to the bot's own conversation as it did before.
    #[test]
    fn io_33_the_bots_own_conversation_reads_as_before() {
        let mut state = state_on_chat(None);
        let effects = refresh(&mut state);
        assert_eq!(page_read(&effects), Some((None, 1)));

        update(&mut state, Msg::Key(Key::Enter));
        for c in "hi".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert_eq!(
            effects,
            vec![Effect::ChatSend {
                bot: BotId("hello".to_string()),
                text: "hi".to_string(),
            }]
        );
    }
}
