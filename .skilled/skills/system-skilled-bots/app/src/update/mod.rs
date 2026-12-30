// ───────────────────────────────────────────────────────────────────
// MODULE: Reducer
// ───────────────────────────────────────────────────────────────────

//! How the state changes: the reducer's entry points and one file per area.

/// Answers and operator verbs.
pub mod answers;

/// The chat's actions and replies.
pub mod chat;

/// Which finished runs near the window are read, and how their reads land.
pub mod kept;

/// The list and drill actions, selection and scroll.
pub mod lists;

/// The live view and the one follow that reads a run's steps.
pub mod live;

/// The answer panel's actions.
pub mod overlay;

/// The page of standing permissions and the page of another repository.
pub mod permissions;

/// Reads, replies, generations and identity.
pub mod reads;

/// Focus, palette and help actions.
pub mod shell;

/// The bots open as tabs: opening, focusing, switching, closing and the board's reconciling.
pub mod tabs;

#[cfg(test)]
/// Fixtures the reducer tests share.
mod test_support;

#[cfg(test)]
/// The keys and clicks that take the operator to what needs them.
mod attention_tests;

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::{EpochMs, Surface};
use crate::keys::{self, Action, Context, Key};
use crate::layout::chat::{
    chat_lines, chat_max_scroll, chat_width, chat_window, chat_window_rows, viewer_max, ChatLine,
};
use crate::layout::palette::{health_hit_at, setting_hit_at};
use crate::screens::bot_page::tool_calls_in_line;
use crate::screens::bot_panel::Hit;
use crate::screens::buttons::button_at;
use crate::state::{
    close_list, cond, context_stack, detail_open, history_preview, open_list, page_items, Armed,
    Button, ChatMode, Effect, ExitHint, HistorySearch, Msg, NoticeKey, Size, State, Toast,
    TranscriptSearch, EXIT_HINT_MS, TOAST_MS,
};
use crate::text::draft::{byte_at, draft_byte, line_end};

use self::answers::{on_answered, on_verb_sent};
use self::chat::{
    chat_first_choice, chat_on_paste, draft_failed_run, early_draft, file_list_key,
    history_search_key, list_owed_conversations, on_chat_action, on_chat_progress, on_chat_sent,
    on_conversations_listed, on_renamed, open_rename, rename_key, rename_paste,
    transcript_search_key, viewer_key,
};
use self::lists::{
    open_card, open_next_waiting, open_shown_question, refresh_now, resting_question,
    settle_owed_question, show_bot, show_bot_step, wait_for_questions,
};
use self::overlay::{
    bring_back_folded, fold_for_list, on_overlay_action, overlay_on_paste, toggle_fold,
};
use self::reads::{
    issue_fetch, issue_page_fetch, issue_preview_run_fetch, on_fetched, on_shown, refresh,
};
use self::shell::{on_grants_listed, on_run_shown, on_shell_action, scroll_help};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Reduces one message and returns the effects it asks for, then keeps the runs the operator has
/// now seen: a status read counts the runs of bots it names for the first time as seen, and the bot
/// the main pane shows never reads as unseen. While the panel holds the keys on the shown bot, the
/// preview's own read of that bot's last run is issued too, so its delivery block draws without
/// the health sheet open.
pub fn update(state: &mut State, msg: Msg) -> Vec<Effect> {
    let status_read = matches!(
        msg,
        Msg::Fetched {
            surface: Surface::Status,
            ..
        }
    );
    let key = matches!(msg, Msg::Key(_));
    let begins = match msg {
        // What is typed on a run's page leaves it for a draft that answers no question.
        Msg::Key(_) | Msg::Paste(_) if state.chat_view.draft.is_empty() && !state.run_sheet() => {
            // Only words typed or pasted on the page answer the question there. A line the menu,
            // the list or a run's detail writes into the message box is about something else.
            let typed = matches!(msg, Msg::Paste(_))
                || matches!(
                    context_stack(state).first(),
                    Some(Context::Page | Context::Composer)
                );
            let question = resting_question(state).filter(|_| typed);
            Some((state.chat_view.bot.clone(), question))
        }
        _ => None,
    };
    let asked_to_stop = asks_to_stop(state);
    // A read can reorder a list, so the row its pick stands on is held across it.
    let held_pick = matches!(msg, Msg::Fetched { .. })
        .then(|| lists::drawn_pick(state))
        .flatten();
    // Read before the message is handled, to compare after it: whether the list stood open and
    // whether a layer covered the page.
    let list_open = state.list_open;
    let covered = layer_covers_page(state);
    let queued_before = state
        .chat_view
        .queued
        .as_ref()
        .map(|line| line.text.clone());
    // The conversation a run's page left him in. The message that leaves the page may itself show
    // another bot's conversation, so only one that already stood there is compared.
    let left_in = state
        .left_run
        .as_ref()
        .map(|_| state.chat_view.conversation.clone());
    // A tick redraws clocks and marks and moves no row, and the mouse's own messages set the
    // selection anew.
    let may_move = !matches!(
        msg,
        Msg::Tick { .. }
            | Msg::Click { .. }
            | Msg::MultiClick { .. }
            | Msg::Drag { .. }
            | Msg::Press { .. }
            | Msg::Point { .. }
            | Msg::Release { .. }
    );
    let selected = state
        .selection
        .filter(|_| may_move)
        .map(|selection| (selection, selection.text(&crate::selection::frame(state))));
    let mut effects = reduce(state, msg);
    if let Some(pick) = held_pick {
        lists::keep_pick(state, pick);
    }
    let sent = effects
        .iter()
        .any(|effect| matches!(effect, Effect::ChatSend { .. } | Effect::ChatSendTo { .. }))
        || state
            .chat_view
            .queued
            .as_ref()
            .is_some_and(|line| queued_before.as_ref() != Some(&line.text));
    let moved = left_in.is_some_and(|held| held != state.chat_view.conversation);
    if sent || moved || !still_in_run_box(state) {
        state.left_run = None;
    }
    close_stale_rename(state);
    drop_stale_failed_turn(state);
    if let Some((_, question)) = begins.filter(|(bot, _)| *bot == state.chat_view.bot) {
        state.chat_view.draft_answers = question;
    }
    // Whatever left the page at rest, a read, another bot, a sent answer or a closed menu, the
    // question on it takes the keys before the next one arrives.
    effects.extend(open_shown_question(state));
    if status_read {
        crate::state::baseline_seen(state);
    }
    crate::state::note_seen(state);
    effects.extend(issue_preview_run_fetch(state));
    // Last, so a question that opened above closes the view and a changed bot moves the follow.
    effects.extend(live::settle(state));
    settle_stop(state);
    // The run ended under the question, so `Enter` has another meaning now, which the operator has
    // not seen yet.
    state.footer_unseen |= asked_to_stop && !key && !asks_to_stop(state);
    // A key, a click or a read that opens or closes the list, or that closes a layer back onto a
    // page whose message box holds the keys, changes what `Enter` means before the next frame
    // draws it. An `Enter` pressed in between was meant for the frame still on the screen, so it
    // drops until a whole frame has drawn.
    if list_open != state.list_open
        || (covered && !layer_covers_page(state) && state.chat_view.mode == ChatMode::Typing)
    {
        state.footer_unseen = true;
    }
    if let Some((selection, before)) = selected {
        let still = state.selection == Some(selection);
        if still && selection.text(&crate::selection::frame(state)) != before {
            state.selection = None;
            state.press = None;
        }
    }
    effects
}

/// Whether the operator still stands in the message box a run's page left him in: its bot shown,
/// the box or the menu holding the keys and no other page or sheet open.
fn still_in_run_box(state: &State) -> bool {
    state.left_run.as_ref().is_some_and(|(bot, _)| {
        state.chat_view.bot.as_ref() == Some(bot)
            && (state.palette.is_some() || state.chat_view.mode == ChatMode::Typing)
            && state.conversation()
            && state.overlay.is_none()
            && state.viewer.is_none()
            && !state.chat_detail
            && !state.list_open
    })
}

/// Whether a character typed or pasted now is typed on a run's page, with nothing open over it
/// and a message box for it to land in.
fn typed_on_run_page(state: &State) -> bool {
    context_stack(state).first() == Some(&Context::Health)
        && crate::state::run_input_bot(state).is_some()
}

/// Closes a run's page for the message box of the run's bot, where what is being typed then lands
/// after any draft that stands there.
fn leave_run_page(state: &mut State) -> Vec<Effect> {
    let Some(bot) = crate::state::run_input_bot(state) else {
        return Vec::new();
    };
    let ask = crate::state::failed_draft(state).map(|(_, line)| line);
    crate::state::close_list(state);
    chat::close_chat_lines(state);
    lists::leave_sheets(state);
    let effects = chat::choose_chat_bot(state, bot.clone());
    if crate::state::chat_held(state).is_none() {
        state.chat_view.mode = ChatMode::Typing;
    }
    state.chat_view.caret = state.chat_view.draft.chars().count();
    state.left_run = Some((bot, ask));
    if state.chat_view.draft.is_empty() {
        // No question stood on the screen, so a draft begun here answers none.
        state.chat_view.draft_answers = None;
    }
    effects
}

/// Whether the operator is being asked if a run must stop, on the page or in the steps view.
fn asks_to_stop(state: &State) -> bool {
    state.timelines.stop_asks.is_some() || state.live.as_ref().is_some_and(|live| live.stopping)
}

/// Takes the question whether to stop away once it is about nothing on the page: the run ended,
/// another bot is shown or something opened over it. The open list takes the keys, so the
/// question goes once it opens, and `Enter` in the list never stops a run.
fn settle_stop(state: &mut State) {
    let Some(asked) = state.timelines.stop_asks.as_deref() else {
        return;
    };
    let here = crate::state::shown_bot(state) == Some(asked);
    let bare = matches!(
        context_stack(state).first(),
        Some(Context::Page | Context::Composer)
    );
    if !here || !bare || !cond(state).at_work || state.list_open {
        state.timelines.stop_asks = None;
    }
}

/// A key while the operator is asked whether a run must stop. `Enter` stops it, `Esc` keeps it and
/// a second `Ctrl+C` leaves the app while the run goes on. On the page any other key closes the
/// question and does what it always does. The steps view answers its other keys itself. Under the
/// open list the question is already gone: the list took the keys from the page, so no key there
/// answers it and `Enter` does what the list binds it to.
fn stop_key(state: &mut State, key: Key) -> Option<Vec<Effect>> {
    if !asks_to_stop(state) {
        return None;
    }
    // The steps view draws over the list and asks its own question, which stays answerable there.
    if state.list_open && state.live.is_none() {
        state.timelines.stop_asks = None;
        return None;
    }
    if key == Key::Ctrl('c') {
        return Some(vec![Effect::Quit { code: 0 }]);
    }
    let bot = state.timelines.stop_asks.take()?;
    match key {
        Key::Enter => Some(answers::stop_run(state, crate::ids::BotId(bot))),
        Key::Esc => Some(Vec::new()),
        _ => None,
    }
}

/// Drops the failed turn once the pane shows another conversation, whatever moved it, so a refused
/// line never stands in a transcript it was not written for.
fn drop_stale_failed_turn(state: &mut State) {
    let stale = state.chat_view.failed.as_ref().is_some_and(|failed| {
        state.chat_view.bot.as_ref() != Some(&failed.bot)
            || state.chat_view.conversation != failed.conversation
    });
    if stale {
        state.chat_view.failed = None;
    }
}

/// Closes the rename prompt once the page no longer shows the conversation it was opened for,
/// whatever moved it, so a rename never lands on a conversation the operator is not looking at.
fn close_stale_rename(state: &mut State) {
    let stale = state.rename.as_ref().is_some_and(|prompt| {
        state.chat_view.mode != crate::state::ChatMode::Main
            || state.chat_view.bot.as_ref() != Some(&prompt.bot)
            || state.chat_view.conversation != prompt.conversation
    });
    if stale {
        state.rename = None;
    }
}

/// Reduces one message and returns the effects it asks for.
fn reduce(state: &mut State, msg: Msg) -> Vec<Effect> {
    match msg {
        // The copy key copies the selection, and with nothing selected it does nothing, so it never
        // falls through to the exit key it shares a letter with.
        Msg::Key(Key::CopySelection) => {
            mark_touched(state);
            copy_selection(state)
        }
        Msg::Key(key) => {
            mark_touched(state);
            if answers::drops_after_take_back(state, key) {
                return Vec::new();
            }
            if state.footer_unseen && key == Key::Enter {
                return Vec::new();
            }
            if let Some(effects) = stop_key(state, key) {
                return effects;
            }
            // Moving, confirming or typing leaves the selection behind, as a terminal's does.
            if matches!(
                key,
                Key::Up | Key::Down | Key::Left | Key::Right | Key::Enter | Key::Char(_)
            ) {
                state.selection = None;
            }
            if state.question_owed {
                if let Some(effects) = held_key(state, key) {
                    return effects;
                }
            }
            if matches!(key, Key::Char(_)) && typed_on_run_page(state) {
                let mut effects = leave_run_page(state);
                // A slash starts a command over a standing draft as it does in an empty box. The
                // menu types into its own line, so the draft waits under it untouched.
                if key == Key::Char('/') && !state.chat_view.draft.is_empty() {
                    effects.extend(on_shell_action(state, Action::OpenPalette));
                } else {
                    effects.extend(reduce(state, Msg::Key(key)));
                }
                return effects;
            }
            // The rename prompt takes the keys it names while it is open, so a typed title never
            // reaches the draft and Enter never sends.
            if state.rename.is_some() {
                if let Some(effects) = rename_key(state, key) {
                    return effects;
                }
            }
            // The file list takes the keys it names while it is open, so Enter never sends.
            if state.file_list.is_some() {
                if let Some(effects) = file_list_key(state, key) {
                    return effects;
                }
            }
            // The transcript search line takes the keys it names while it is open.
            if state.transcript_search.is_some() {
                if let Some(effects) = transcript_search_key(state, key) {
                    return effects;
                }
            }
            // The history search line takes the keys it names while it is open.
            if state.history_search.is_some() {
                if let Some(effects) = history_search_key(state, key) {
                    return effects;
                }
            }
            // The live view's find takes the keys it names while it is open.
            if let Some(effects) = live::live_find_key(state, key) {
                return effects;
            }
            // The viewer is read-only and full screen, so it takes every key but the exit keys.
            if state.viewer.is_some() {
                if let Some(effects) = viewer_key(state, key) {
                    return effects;
                }
            }
            // Before the first status read chooses a bot the composer does not exist yet, so a
            // typed character waits in the draft, which the composer shows once the read focuses it.
            // No key writes the draft under the open list all the same, so the hidden message
            // box takes nothing whatever the page underneath is doing.
            if early_draft(state) && !state.list_open {
                match key {
                    // On an empty draft `?` and `/` keep opening help and the menu, as `?` does
                    // in a focused composer, so the first key can still reach them.
                    Key::Char('?' | '/') if state.chat_view.draft.is_empty() => {}
                    Key::Char(c) => {
                        let at = byte_at(&state.chat_view.draft, state.chat_view.caret);
                        state.chat_view.draft.insert(at, c);
                        state.chat_view.caret += 1;
                        return Vec::new();
                    }
                    Key::Backspace if state.chat_view.caret > 0 => {
                        state.chat_view.caret -= 1;
                        let at = byte_at(&state.chat_view.draft, state.chat_view.caret);
                        state.chat_view.draft.remove(at);
                        return Vec::new();
                    }
                    _ => {}
                }
            }
            on_key(state, key)
        }
        Msg::Wheel { up } => {
            mark_touched(state);
            // The selection holds cells, so text scrolled under it is not what was selected.
            state.selection = None;
            if state.viewer.is_some() {
                let key = if up { Key::Up } else { Key::Down };
                return viewer_key(state, key).unwrap_or_default();
            }
            on_wheel(state, up)
        }
        Msg::Click { column, row } => {
            mark_touched(state);
            state.selection = None;
            state.press = press_cell(state, column, row);
            on_click(state, column, row)
        }
        Msg::Drag { column, row } => {
            state.pointer = Some((column, row));
            on_drag(state, column, row);
            Vec::new()
        }
        Msg::FilesListed { id, files } => {
            if let Some(list) = state.file_list.as_mut().filter(|list| list.id == id) {
                list.files = Some(files);
                list.selected = 0;
            }
            Vec::new()
        }
        Msg::Press { column, row } => {
            on_press(state, column, row);
            Vec::new()
        }
        Msg::Point { column, row } => {
            state.pointer = Some((column, row));
            Vec::new()
        }
        // A release ends the drag and copies what it selected, as Claude Code copies on release.
        // Without a drag it is the click the press began.
        Msg::Release { column, row } => on_release(state, column, row),
        Msg::OpenAt { column, row } => {
            mark_touched(state);
            open_at(state, column, row)
        }
        Msg::Toast { text, failed } => {
            state.toast = Some(Toast {
                text,
                failed,
                until: state.now.saturating_add(TOAST_MS),
            });
            Vec::new()
        }
        Msg::Copied(copied) => {
            let (text, failed) = crate::clipboard::toast_text(&copied);
            state.toast = Some(Toast {
                text,
                failed,
                until: state.now.saturating_add(TOAST_MS),
            });
            Vec::new()
        }
        Msg::MultiClick { column, row, count } => {
            on_multi_click(state, column, row, count);
            Vec::new()
        }
        // A paste is one message and never a key, so it can only add text to a typed line.
        Msg::Paste(text) => {
            mark_touched(state);
            // The live view takes text only into its find, and the page's own lines stand hidden.
            if state.live.is_some() {
                live::find_paste(state, &text);
                return Vec::new();
            }
            // Fast typing can arrive as one paste, so a held answer is held in that shape too.
            if state.question_owed {
                return Vec::new();
            }
            if !text.is_empty() && typed_on_run_page(state) {
                let mut effects = leave_run_page(state);
                effects.extend(reduce(state, Msg::Paste(text)));
                return effects;
            }
            if let Some(search) = state.history_search.as_mut() {
                // A paste types its first line into the search text, never into the draft.
                search
                    .query
                    .push_str(text.lines().next().unwrap_or_default());
                search.skip = 0;
                history_preview(state);
                return Vec::new();
            }
            if let Some(search) = state
                .transcript_search
                .as_mut()
                .filter(|search| search.typing)
            {
                // The transcript search takes the paste's first line as it takes typed text.
                search
                    .query
                    .push_str(text.lines().next().unwrap_or_default());
                search.at = 0;
                return Vec::new();
            }
            if let Some(prompt) = state.rename.as_mut() {
                // A title is one line, so a pasted line break reads as a space.
                prompt.text.push_str(&rename_paste(&text));
                return Vec::new();
            }
            // A list holds the keys, so a paste reaches its search or nothing, and none of the
            // page's own lines. A menu open over the list still takes the text into its filter,
            // as the find and the searches above do.
            let listed = matches!(
                context_stack(state).first(),
                Some(Context::Panel | Context::Health)
            );
            if (state.list_open && state.palette.is_none()) || listed && sheet_open(state) {
                lists::type_search(state, &text);
                return Vec::new();
            }
            // A run's page that reaches here has no message box, so nothing pasted on it is kept
            // in a draft the operator cannot see. What decides is the page and its box, not the
            // window's size, which names no page at all when it is too small.
            if state.run_sheet() && crate::state::run_input_bot(state).is_none() {
                return Vec::new();
            }
            // A paste on the page starts the message, as a letter does.
            if context_stack(state).first() == Some(&Context::Page) {
                on_chat_action(state, Action::EnterText);
            }
            overlay_on_paste(state, &text);
            palette_on_paste(state, &text);
            chat_on_paste(state, &text);
            Vec::new()
        }
        Msg::Resize { cols, rows } => {
            state.selection = None;
            state.press = None;
            if state.size != (Size { cols, rows }) {
                if let Some(card) = state.card.as_mut() {
                    card.resized();
                    state.overlay_view.top = 0;
                    state.overlay_view.names_open = false;
                }
                // A card folded away while its answer was out comes back as it is kept.
                for card in &mut state.overlay_view.left {
                    card.resized();
                }
                // Nothing of the menu's confirm line stands at the new size before a frame draws it.
                if let Some(menu) = state.palette.as_mut() {
                    menu.drawn = None;
                }
            }
            on_resize(state, cols, rows);
            Vec::new()
        }
        // A report changes only what the screen knows of the operator's attention, so it starts no
        // read and moves no selection. `update` marks the shown run seen after it, which is how a
        // return of focus catches up on what landed while the terminal was away.
        Msg::Focus { focused } => {
            state.focus = if focused {
                crate::state::Focus::Focused
            } else {
                crate::state::Focus::Unfocused
            };
            // The pointer may be anywhere by the time the window is used again.
            if !focused {
                state.pointer = None;
                state.armed = None;
            }
            Vec::new()
        }
        Msg::Tick { now } => on_tick(state, now),
        Msg::Branch { name } => {
            state.branch = name;
            Vec::new()
        }
        Msg::InputClosed => vec![Effect::Quit { code: 0 }],
        Msg::Terminate { signal } => vec![Effect::Quit { code: 128 + signal }],
        Msg::Fetched {
            surface,
            generation,
            outcome,
        } => {
            let pending = state.identity_pending();
            let shown = state.chat_view.bot.clone();
            on_fetched(state, surface, generation, outcome);
            let mut effects = Vec::new();
            // A board read that closed the shown bot's tab gave the page to a neighbour, which
            // is read now.
            if surface == Surface::Board
                && state.chat_view.bot.is_some()
                && state.chat_view.bot != shown
            {
                effects.extend(issue_page_fetch(state));
            }
            // Until the status read names this checkout, no other pane can issue a filtered read.
            // Give those panes the same failure so their loading state does not hide the cause.
            if surface == Surface::Status && generation == state.status.generation {
                if let Some(error) = state.status.error.clone() {
                    state.inbox.error = Some(error.clone());
                    state.activity.error = Some(error.clone());
                    state.routines.error = Some(error);
                }
            }
            // The first status read names the bots, so the chat pane can choose one and read it.
            if surface == Surface::Status && chat_first_choice(state) {
                effects.extend(issue_page_fetch(state));
            }
            // A status read that ends the pending state is the first one that can filter the other
            // reads, so the panes' own reads are issued now instead of at the next poll.
            if surface == Surface::Status && pending && !state.identity_pending() {
                effects.extend(issue_fetch(&mut state.inbox, Surface::Inbox, None));
                effects.extend(issue_fetch(&mut state.activity, Surface::Activity, None));
                effects.extend(issue_page_fetch(state));
            }
            if surface == Surface::Chat {
                effects.extend(list_owed_conversations(state));
            }
            effects.extend(settle_owed_question(state));
            let newest = generation == state.inbox.generation && state.inbox.error.is_none();
            if surface == Surface::Inbox && newest {
                effects.extend(self::overlay::read_change_again(state));
            }
            effects
        }
        // A landed write is news, so the next poll waits five seconds.
        Msg::Answered {
            id,
            text,
            scope,
            outcome,
        } => {
            mark_touched(state);
            // A landed bypass is read back at once, so its mark draws without waiting on the poll.
            let bypass = matches!(scope, crate::state::Scope::Bypass(_)) && outcome.is_ok();
            on_answered(state, id, text, scope, outcome);
            match bypass {
                true => shell::issue_grants_fetch(state).into_iter().collect(),
                false => Vec::new(),
            }
        }
        Msg::VerbSent { verb, bot, outcome } => {
            mark_touched(state);
            on_verb_sent(state, verb, bot, outcome)
        }
        Msg::ChatProgress { bot, step } => {
            on_chat_progress(state, bot, step);
            Vec::new()
        }
        Msg::ChatSent {
            bot,
            conversation,
            text,
            outcome,
        } => {
            mark_touched(state);
            on_chat_sent(state, bot, conversation, text, outcome)
        }
        Msg::ConversationsListed { bot, outcome } => on_conversations_listed(state, bot, outcome),
        Msg::Shown {
            bot,
            generation,
            outcome,
        } => {
            let landed = outcome.is_ok() && state.chat_view.bot.as_ref() == Some(&bot);
            on_shown(state, bot, generation, outcome);
            match landed {
                true => live::on_page_read(state),
                false => Vec::new(),
            }
        }
        Msg::Renamed {
            bot,
            conversation,
            title,
            outcome,
        } => {
            mark_touched(state);
            on_renamed(state, bot, conversation, title, outcome)
        }
        Msg::GrantsListed {
            generation,
            outcome,
        } => {
            on_grants_listed(state, generation, outcome);
            Vec::new()
        }
        Msg::TookBack { id, outcome } => {
            mark_touched(state);
            answers::on_took_back(state, id, outcome)
        }
        Msg::PermissionTaken { grant_id, outcome } => {
            mark_touched(state);
            permissions::on_taken(state, &grant_id, outcome)
        }
        Msg::PermissionsListed {
            generation,
            outcome,
        } => {
            permissions::on_listed(state, generation, outcome);
            Vec::new()
        }
        Msg::RunShown { run_id, outcome } => {
            self::overlay::card_run_shown(state, &run_id, &outcome);
            on_run_shown(state, &run_id, outcome);
            Vec::new()
        }
        Msg::Steps {
            id,
            records,
            unread,
        } => {
            live::on_steps(state, id, records, unread);
            Vec::new()
        }
        Msg::FollowEnded { id, end } => {
            live::on_ended(state, id, end);
            Vec::new()
        }
        // A kept read's reply lands in its run's own store, under the window's hold.
        Msg::KeptSteps {
            id,
            run_id,
            records,
            unread,
        } => {
            kept::on_kept_steps(state, id, run_id, records, unread);
            Vec::new()
        }
        Msg::KeptEnded { id, run_id, end } => {
            kept::on_kept_ended(state, id, run_id, end);
            Vec::new()
        }
        Msg::ThreadLost { .. } => vec![Effect::Quit { code: 1 }],
    }
}

/// Ends the quiet wait on a key, a paste or a landed write, and pulls the next poll in to five
/// seconds from now. A screen that was left alone reads at once, so whoever comes back sees now.
fn mark_touched(state: &mut State) {
    let wait = if reads::away(state) { 0 } else { 5_000 };
    // The clock starts at the first refresh, so a key before it leaves the clock unset.
    state.touched_at = state.touched_at.map(|_| state.now);
    state.quiet = false;
    state.next_poll_at = state.next_poll_at.min(state.now + wait);
}

/// Sets the clock and refreshes when the poll is due.
pub fn on_tick(state: &mut State, now: EpochMs) -> Vec<Effect> {
    tick_exit_hint(state, now);
    state.now = now;
    self::overlay::card_tick(state);
    if now >= state.next_poll_at {
        refresh(state)
    } else {
        Vec::new()
    }
}

/// Clears the exit hint once two seconds have passed since the tick before the press, so a press
/// the operator walked away from stops offering to quit, and the hint stands as long while a send
/// ticks fast as on the idle tick.
fn tick_exit_hint(state: &mut State, now: EpochMs) {
    let Some(hint) = state.exit_hint.as_ref() else {
        return;
    };
    if now.saturating_sub(hint.at) >= EXIT_HINT_MS {
        state.exit_hint = None;
    }
}

/// Stores the new terminal size.
pub fn on_resize(state: &mut State, cols: u16, rows: u16) {
    state.size = Size { cols, rows };
    // A new size cuts the health list's picked block elsewhere, so it is read from its first line.
    // A run's page keeps its place.
    if let Some(open) = state.health.as_mut().filter(|open| open.run.is_none()) {
        open.scroll = 0;
    }
    if state.overlay.is_none() || !state.overlay_view.on_card {
        return;
    }
    self::overlay::resize_question(state);
}

/// Drops a key pressed while the next question is still being read, and gives back only the keys
/// that act without it: `Esc` ends the wait, and the next-question, exit, suspend and redraw keys
/// go on to the table.
fn held_key(state: &mut State, key: Key) -> Option<Vec<Effect>> {
    if key == Key::Esc {
        state.question_owed = false;
        state.toast = None;
        return Some(Vec::new());
    }
    let action = keys::resolve(&context_stack(state), &key, &cond(state));
    let acts = matches!(
        action,
        Some(
            Action::NextNeedsYou
                | Action::Exit(_)
                | Action::Quit
                | Action::Suspend
                | Action::Redraw
        )
    );
    (!acts).then(Vec::new)
}

/// The action a key binds as the screen stands now, read here and by the wait before a send.
pub fn action_of(state: &State, key: &Key) -> Option<Action> {
    let stack = context_stack(state);
    let facts = cond(state);
    // A modified Enter binds only while typing a chat draft, so everywhere else it is the Enter a
    // terminal without the modifier would have sent.
    keys::resolve(&stack, key, &facts)
        .or_else(|| match key {
            Key::ShiftEnter | Key::AltEnter => keys::resolve(&stack, &Key::Enter, &facts),
            _ => None,
        })
        .or_else(|| folded_key(key, &stack))
}

/// The fold key where no card holds the keys. The table binds it on an open card only, so the
/// same key that folded a question brings it back from here, on the page and in the message box,
/// and nowhere a layer holds the keys.
fn folded_key(key: &Key, stack: &[Context]) -> Option<Action> {
    if !matches!(key, Key::Ctrl(']') | Key::Ctrl('5')) {
        return None;
    }
    matches!(stack.first(), Some(Context::Page | Context::Composer)).then_some(Action::FoldCard)
}

/// Turns one key press into the action it binds and applies it.
///
/// Any key but an exit key clears the hint first, because only a second exit press may quit.
pub fn on_key(state: &mut State, key: Key) -> Vec<Effect> {
    let action = action_of(state, &key);
    if !matches!(action, Some(Action::Exit(_))) {
        state.exit_hint = None;
    }
    // Any key but a step through the list ends the walk, so the bots it showed take the place
    // their seen runs give them.
    if !matches!(action, Some(Action::NextBot | Action::PrevBot)) {
        state.held_rank.clear();
    }
    // `Esc` takes a typed search back before it closes the list that holds it.
    let backs_out = matches!(action, Some(Action::ToggleBotsList | Action::Close));
    if key == Key::Esc && backs_out && lists::clear_search(state) {
        return Vec::new();
    }
    match action {
        Some(action) => apply(state, action),
        None => Vec::new(),
    }
}

/// One wheel step: it scrolls the open panel, or else the body's list or transcript, one step.
///
/// The help panel, the menu and the prompt each hold the keys while open, so the wheel moves what
/// the operator is reading there. The open detail has nothing to scroll. Without `--mouse` the
/// wheel is unbound, so a report from a terminal another program left in mouse mode moves nothing.
fn on_wheel(state: &mut State, up: bool) -> Vec<Effect> {
    if !state.mouse || state.too_small() || detail_open(state) {
        return Vec::new();
    }
    let step = if up { Action::MoveUp } else { Action::MoveDown };
    // A list moves its pick, which the draw keeps in view. Help and a run's page scroll.
    if state.help.is_none() && state.health.is_some() && !state.run_sheet() {
        lists::move_pick(state, !up);
        return Vec::new();
    }
    if state.help.is_some() || state.health.is_some() {
        scroll_help(state, up, 1);
        return Vec::new();
    }
    if state.live.is_some() {
        live::on_wheel(state, up);
        return Vec::new();
    }
    if state.permissions.is_some() || state.elsewhere.is_some() {
        permissions::on_wheel(state, up);
        return Vec::new();
    }
    if let Some(palette) = state.palette.as_ref() {
        // The confirm line holds the menu still, so a wheel step never moves past the verb it names.
        if palette.confirming() {
            return Vec::new();
        }
        let move_row = if up {
            Action::PaletteUp
        } else {
            Action::PaletteDown
        };
        return on_shell_action(state, move_row);
    }
    // The question page has no transcript to scroll, so the wheel moves the question itself.
    if state.overlay.is_some() && crate::layout::chat::question_page(state) {
        self::overlay::scroll_question(state, up, 1);
        return Vec::new();
    }
    // The wheel moves the text of the card first, so a command longer than its room stays in view
    // while it is read. With no row left that way it scrolls the page the card stands on.
    if state.overlay.is_some() && state.overlay_view.on_card {
        if !self::overlay::scroll_question(state, up, 1) {
            chat::scroll_lines(state, up);
        }
        return Vec::new();
    }
    if state.overlay.is_some() {
        return on_overlay_action(state, step);
    }
    // The open list holds the wheel too, so the page it covers in part does not move behind it.
    if state.list_shown() {
        return Vec::new();
    }
    // The wheel scrolls the timeline, also while a draft is typed, where the arrows walk the draft
    // and the history instead.
    chat::scroll_lines(state, up);
    Vec::new()
}

/// The left button went down. It arms the button under it, or marks where a drag begins, and does
/// nothing else until the button comes up.
fn on_press(state: &mut State, column: u16, row: u16) {
    mark_touched(state);
    state.selection = None;
    state.pointer = Some((column, row));
    let button = button_at(state, column, row);
    // A drag that began on a button is a hand taking its press back and selects nothing.
    state.press = match button {
        None => press_cell(state, column, row),
        Some(_) => None,
    };
    // A press that came too soon was never meant for the button, so it arms none.
    let held = button.is_some() && state.press_held;
    state.armed = (!held).then_some(Armed {
        cell: (column, row),
        button,
    });
}

/// The left button came up. It copies what a drag selected, or else acts where it went down: on the
/// same button, on the same cell or on the same line of the bots panel.
fn on_release(state: &mut State, column: u16, row: u16) -> Vec<Effect> {
    let armed = state.armed.take();
    let dragged = state.press.take().is_some();
    if dragged && state.selection.is_some() {
        return copy_selection(state);
    }
    let Some(armed) = armed else {
        return Vec::new();
    };
    let button = button_at(state, column, row);
    if button != armed.button {
        return Vec::new();
    }
    let (from, to) = (armed.cell, (column, row));
    if button.is_none() && from != to && !same_target(state, from, to) {
        return Vec::new();
    }
    mark_touched(state);
    state.selection = None;
    on_click(state, column, row)
}

/// Whether two cells belong to the same line of a list, so a hand that shakes between the press
/// and the release still clicks.
fn same_target(state: &State, from: (u16, u16), to: (u16, u16)) -> bool {
    // A row of the health or the settings list is one target across its width.
    if state.health.is_some() && !state.run_sheet() {
        return from.1 == to.1;
    }
    let line = |cell: (u16, u16)| panel_hit_at(state, cell.0, cell.1);
    if let Some(hit) = line(from) {
        return line(to) == Some(hit);
    }
    false
}

/// A left click: on a footer key hint it runs that key, on the bots panel it shows a bot or folds a
/// quiet group, and on the page's own rows it acts as the page's keys would.
///
/// A click counts only where the page's keys bind, so an open panel, prompt or detail keeps the
/// keys, and only under `--mouse`, as the wheel.
fn on_click(state: &mut State, column: u16, row: u16) -> Vec<Effect> {
    if !state.mouse {
        return Vec::new();
    }
    // While the list is open it holds the pointer as it holds the keys, so a click reaches only its
    // own rows and none of the page that stays in view above it; while it is closed no row of the list is under the pointer.
    let page_drawn = !state.list_shown();
    // The card is read before the keys move, because the rows it stands in follow the zone.
    let pressed = button_at(state, column, row).filter(|_| !state.press_held);
    let look = plain_look().titled(state.title_row());
    let area = crate::layout::frame::body_rect(state);
    let answer = crate::screens::bot_page::card_answer_at(state, &look, area, column, row)
        .filter(|_| page_drawn);
    let resting = crate::screens::bot_page::card_reply_at(state, &look, area, column, row)
        .filter(|_| page_drawn);
    // A click anywhere but on a bot's line ends a walk through the list, as a key does.
    let on_panel = panel_hit_at(state, column, row);
    if !matches!(on_panel, Some(Hit::Bot(_))) {
        state.held_rank.clear();
    }
    // The words that ask why a run failed stand for no key, so they act by themselves.
    if pressed == Some(Button::AskWhy) && page_drawn {
        return apply(state, Action::AskFailed);
    }
    // A key hint on the footer runs its key in whatever context the footer draws, so a click on
    // `Esc close` closes the open panel as `Esc` would. The footer under the open list names no
    // key, so no hint is under the pointer while it is open.
    if !state.too_small() && page_drawn {
        if let Some(key) = crate::components::footer_keys::key_at(state, column, row) {
            // The first click can put another hint under the pointer, which nobody chose to press.
            if state.press_held {
                return Vec::new();
            }
            return update(state, Msg::Key(key));
        }
    }
    // The health and settings lists stand over whatever is under them, so they take the click.
    if state.health.is_some()
        && !state.run_sheet()
        && state.help.is_none()
        && state.palette.is_none()
    {
        return click_list(state, row);
    }
    if state.live.is_some() {
        return click_beside_live(state, on_panel, column, row);
    }
    // Under the live view and under a page of permissions the zone waits as it was, because
    // closing the view gives the keys back.
    let covered = state.permissions.is_some() || state.elsewhere.is_some();
    if covered && state.palette.is_none() && state.help.is_none() && state.health.is_none() {
        return click_beside_page(state, on_panel, column, row);
    }
    // The viewer covers the page, so a click on it never reaches the rows hidden under it.
    // A press there still starts a selection, and the header line still takes its click.
    if state.viewer.is_some() && (row != 0 || state.conversation()) {
        return Vec::new();
    }
    if let Some(effects) = click_panel(state, column, row) {
        return effects;
    }
    // The fields panel names its way back in its title, and a click on those words closes the
    // panel as Esc does there. A click elsewhere on the panel does nothing.
    if fields_back_at(state, column, row) {
        return apply(state, Action::CloseDetail);
    }
    // A click outside the command menu's panel closes the menu as Esc does there: it runs no
    // entry, moves no caret and reaches nothing behind the menu. While a confirm line holds the
    // menu, the click only leaves the question, as Esc does there.
    if state.palette.is_some() && crate::layout::palette::outside_menu(state, column, row) {
        let confirming = state
            .palette
            .as_ref()
            .is_some_and(|palette| palette.confirming());
        return apply(
            state,
            if confirming {
                Action::PaletteBack
            } else {
                Action::Close
            },
        );
    }
    let uncovered = state.palette.is_none()
        && state.help.is_none()
        && state.health.is_none()
        && state.rename.is_none()
        && !state.chat_detail;
    // A question on its card leaves the bots list beside it to the pointer, so a question that
    // opened by itself never holds the operator on its bot.
    let beside_question = uncovered
        && (state.overlay.is_none()
            || (state.overlay_view.on_card && !crate::layout::chat::question_page(state)));
    // A click on an answer chooses it, and only one on `Send` sends it. One on a question at rest
    // opens it with nothing chosen.
    match pressed {
        Some(Button::Send(_)) => return self::overlay::click_send(state),
        Some(Button::Change(_)) => return on_overlay_action(state, Action::CardEsc),
        Some(Button::Tab(_, tab)) => return self::overlay::click_tab(state, tab),
        _ => {}
    }
    if let Some((id, number)) = answer {
        return self::overlay::click_answer(state, id, number);
    }
    if let Some(id) = resting {
        // A search or a list open over the message box would keep taking the keys.
        self::chat::close_chat_lines(state);
        return open_card(state, id);
    }
    // The Chat pane's own rows take a click while no panel, prompt or fields panel is open, also
    // while a draft holds the keys.
    let bare = uncovered && state.overlay.is_none();
    // A bot's line in the bots list shows that bot and closes the list over it.
    if beside_question && (row != 0 || state.conversation()) && !state.too_small() {
        match on_panel {
            // A click on a row picks it, and only one on the picked row does what `Enter` does.
            Some(row @ (Hit::Bot(_) | Hit::Elsewhere(_))) => {
                if lists::list_pick(state).as_ref() != Some(&row) {
                    lists::put_list_pick(state, row);
                    return Vec::new();
                }
                leave_question(state);
                return apply(state, Action::FocusPage);
            }
            None => {}
        }
    }
    if bare && page_drawn && (row != 0 || state.conversation()) && !state.too_small() {
        if let Some(effects) = click_chat(state, column, row) {
            return effects;
        }
    }
    Vec::new()
}

/// A click on the health or the settings list. One on a row that is not picked picks it, one on
/// the picked row does what `Enter` does there, and one anywhere else does nothing.
fn click_list(state: &mut State, row: u16) -> Vec<Effect> {
    if state.health.as_ref().is_some_and(|open| open.settings) {
        let Some(setting) = setting_hit_at(state, row) else {
            return Vec::new();
        };
        if crate::state::picked_setting(state) != Some(setting) {
            if let Some(open) = state.health.as_mut() {
                open.setting_pick = Some(setting);
            }
            return Vec::new();
        }
    } else {
        let Some(stop) = health_hit_at(state, row) else {
            return Vec::new();
        };
        if crate::state::picked_health(state).as_ref() != Some(&stop) {
            if let Some(open) = state.health.as_mut() {
                open.pick = Some(stop);
                open.scroll = 0;
            }
            return Vec::new();
        }
    }
    apply(state, Action::OpenPick)
}

/// A click while the live view is open, which reaches nothing of the page under the view: only the
/// bots panel beside it takes one, and the keys stay with the view.
fn click_beside_live(
    state: &mut State,
    on_panel: Option<Hit>,
    column: u16,
    row: u16,
) -> Vec<Effect> {
    if state.help.is_some() || state.health.is_some() {
        return Vec::new();
    }
    match on_panel {
        // Showing the shown bot again would put its hidden page back to its own conversation.
        Some(Hit::Bot(bot)) if crate::state::shown_bot(state) != Some(bot.as_str()) => {
            return show_bot(state, &bot);
        }
        Some(Hit::Bot(_) | Hit::Elsewhere(_)) => {}
        None => live::on_click(state, column, row),
    }
    Vec::new()
}

/// A click while the permissions or another repository stand in the place of the page. A bot in the
/// list beside them closes them and is shown, and a permission takes the pick.
fn click_beside_page(
    state: &mut State,
    on_panel: Option<Hit>,
    column: u16,
    row: u16,
) -> Vec<Effect> {
    match on_panel {
        Some(Hit::Bot(bot)) => {
            permissions::close(state);
            close_list(state);
            show_bot(state, &bot)
        }
        Some(Hit::Elsewhere(identity)) => open_elsewhere(state, &identity),
        None => {
            permissions::on_click(state, column, row);
            Vec::new()
        }
    }
}

/// Opens the page of another repository with the list's pick on its row, so closing the page leads
/// back there. The list keeps its state under the page, so the zone stays the panel's.
fn open_elsewhere(state: &mut State, identity: &str) -> Vec<Effect> {
    if state.chat_view.mode != ChatMode::Main {
        on_chat_action(state, Action::Close);
    }
    state.panel_elsewhere = Some(permissions::elsewhere(identity));
    permissions::open_elsewhere(state, identity);
    Vec::new()
}

/// Takes the keys from the question on the page, keeping what was typed into it, as `Tab` does. The
/// operator did not close it, so it opens again once its page takes the keys back.
fn leave_question(state: &mut State) {
    if state.overlay.is_some() {
        on_overlay_action(state, Action::Close);
    }
}

/// What the bots list layer holds under a cell: a bot's line or another repository's row, read from
/// the same place the layer draws at, so a click lands on what the eye sees there. While the list is closed, or a view draws over it, nothing of the list is under the
/// pointer.
fn panel_hit_at(state: &State, column: u16, row: u16) -> Option<Hit> {
    if !state.list_open || state.too_small() {
        return None;
    }
    // A view that draws over the list takes the clicks its own rows get.
    let covered = state.live.is_some()
        || state.run_sheet()
        || state.health.is_some()
        || state.help.is_some()
        || state.palette.is_some()
        || state.permissions.is_some()
        || state.elsewhere.is_some()
        || state.viewer.is_some()
        || state.overlay.is_some()
        || state.card.is_some();
    if covered {
        return None;
    }
    if column >= state.size.cols {
        return None;
    }
    crate::screens::bot_panel::hit_at(state, row)
}

/// The region a selection is held in: the viewer's whole body while it is open, and otherwise
/// the text inside the page's rule, so a copy never carries a pane's rule or the gap beside it.
fn select_region(state: &State) -> ratatui::layout::Rect {
    use crate::layout::pane::{geometry, inset};
    if state.viewer.is_some() {
        return crate::layout::frame::state_bands(state).body;
    }
    if state.overlay.is_some() && crate::layout::chat::question_page(state) {
        return crate::layout::chat::question_rect(state);
    }
    let body = crate::layout::frame::body_rect(state);
    // The first-run page draws no rule under its blank title row, so its text starts a row higher.
    let titled = state.title_row() && !crate::state::first_run(state);
    inset(geometry(body, titled).frame, titled)
}

/// The body cell a press lands on, where a drag may start a selection, absent off the body, on a
/// list drawn alone that no sheet covers, on too small a screen, or without capture.
fn press_cell(state: &State, column: u16, row: u16) -> Option<(u16, u16)> {
    let region = select_region(state);
    let inside = region.contains(ratatui::layout::Position::new(column, row));
    let covered = state.viewer.is_some() || state.help.is_some() || state.health.is_some();
    let listed = state.list_shown() && !covered;
    // The page's cells under the live view are not on the screen, so no press reaches them.
    let drawn = !state.too_small() && state.live.is_none() && !listed;
    (state.mouse && drawn && inside).then_some((column, row))
}

/// The effect that opens the web link under a Cmd-click or Ctrl-click in the body. Only `http`
/// and `https` links open, and a modified click on anything else does nothing.
fn open_at(state: &State, column: u16, row: u16) -> Vec<Effect> {
    if press_cell(state, column, row).is_none() {
        return Vec::new();
    }
    let region = select_region(state);
    let frame = crate::selection::frame(state);
    let rows = select_rows(state);
    let row_of = |y: u16| {
        rows.iter()
            .find(|(at, _)| *at == y)
            .map_or(crate::selection::Row::Drawn, |(_, kind)| *kind)
    };
    match crate::selection::url_at(&frame, region, column, row, &row_of) {
        Some(url) => vec![Effect::OpenUrl { url }],
        None => Vec::new(),
    }
}

/// What each drawn row of the body holds for a copy or a link: the transcript's rows on the page,
/// a sheet's wrapped rows on the health and run detail sheets, and nothing under a viewer or the
/// help panel, where every row copies as it is drawn.
fn select_rows(state: &State) -> Vec<(u16, crate::selection::Row)> {
    if state.viewer.is_none() && state.health.is_some() {
        let body = crate::layout::frame::body_rect(state);
        let main = crate::layout::palette::panels_main(state, body);
        return crate::components::health_page::wrapped_rows(main, state)
            .into_iter()
            .map(|(y, from, join)| (y, crate::selection::Row::Text { from, join }))
            .collect();
    }
    if state.viewer.is_some() || state.help.is_some() {
        return Vec::new();
    }
    let area = crate::layout::frame::body_rect(state);
    crate::screens::bot_page::transcript_rows(state, area)
        .into_iter()
        .map(|(y, kind)| {
            let kind = match kind {
                Some((from, join)) => crate::selection::Row::Text { from, join },
                None => crate::selection::Row::Skip,
            };
            (y, kind)
        })
        .collect()
}

/// The effect that copies the selection's text, none while nothing or only blanks are selected.
fn copy_selection(state: &State) -> Vec<Effect> {
    let Some(selection) = state.selection else {
        return Vec::new();
    };
    let rows = select_rows(state);
    let row_of = |y: u16| {
        rows.iter()
            .find(|(at, _)| *at == y)
            .map_or(crate::selection::Row::Drawn, |(_, kind)| *kind)
    };
    let text = selection.text_in(&crate::selection::frame(state), &row_of);
    if text.trim().is_empty() {
        return Vec::new();
    }
    vec![Effect::Copy { text }]
}

/// A drag from a body press selects every cell from the press to the pointer in reading order,
/// held inside the body.
fn on_drag(state: &mut State, column: u16, row: u16) {
    let Some(anchor) = state.press else {
        return;
    };
    let region = select_region(state);
    let head = (
        column.clamp(region.x, region.right().saturating_sub(1)),
        row.clamp(region.y, region.bottom().saturating_sub(1)),
    );
    state.selection = (head != anchor).then_some(crate::state::Selection {
        anchor,
        head,
        region,
    });
}

/// A double-click selects the word, file path or URL under the pointer, a triple-click its row.
fn on_multi_click(state: &mut State, column: u16, row: u16, count: u8) {
    if press_cell(state, column, row).is_none() {
        return;
    }
    let region = select_region(state);
    let frame = crate::selection::frame(state);
    state.selection = if count >= 3 {
        crate::selection::line_at(&frame, region, row)
    } else {
        crate::selection::word_at(&frame, region, column, row)
    };
    // The press stays, so the release that follows copies the word or the line.
}

/// A click on an open panel's own row: a command menu entry runs as `Enter` on it would, through
/// its confirm line where the entry has one.
///
/// Absent when no such row is under the pointer, so the caller's guards decide the rest. The
/// menu waits on its confirm line, so while that line is drawn an entry click does nothing.
fn click_panel(state: &mut State, column: u16, row: u16) -> Option<Vec<Effect>> {
    if state.help.is_some() || state.health.is_some() {
        return None;
    }
    if state
        .palette
        .as_ref()
        .is_some_and(|palette| !palette.confirming())
    {
        let at = crate::layout::palette::menu_entry_at(state, column, row)?;
        if let Some(palette) = state.palette.as_mut() {
            palette.selected = at;
            palette.armed_by_move = true;
        }
        return Some(update(state, Msg::Key(Key::Enter)));
    }
    None
}

/// Whether a click lands on the fields panel's way-back words. The cells come from the same pass
/// that draws the words, so a click closes exactly the panel the eye sees named, and a click
/// beside the words on the panel reads none.
fn fields_back_at(state: &State, column: u16, row: u16) -> bool {
    if state.too_small() {
        return false;
    }
    let look = plain_look().titled(state.title_row());
    let area = crate::layout::frame::body_rect(state);
    crate::screens::fields_over_input(state, &look, area).is_some_and(|panel| {
        panel
            .back
            .contains(ratatui::layout::Position::new(column, row))
    })
}

/// A click on the page's own rows: a welcome key line runs its key's action, and a transcript
/// marker jumps to the end it names.
fn click_chat(state: &mut State, column: u16, row: u16) -> Option<Vec<Effect>> {
    let area = crate::layout::frame::body_rect(state);
    let look = plain_look().titled(state.title_row());
    if let Some(target) = crate::screens::bot_page::welcome_at(state, &look, area, column, row) {
        use crate::components::welcome::Target;
        return Some(match target {
            // The composer takes the keys as `Enter` at rest gives them, and a focused one stays.
            Target::Focus if state.chat_view.mode != ChatMode::Typing => {
                update(state, Msg::Key(Key::Enter))
            }
            Target::Focus => Vec::new(),
            Target::Panel => apply(state, Action::FocusPanel),
            Target::Help => on_shell_action(state, Action::OpenHelp),
            Target::Menu => on_shell_action(state, Action::OpenPalette),
        });
    }
    // A click on the queued line does what its key does: the line goes back into the draft, and
    // where that key binds nothing the click does nothing either.
    if crate::screens::bot_page::queued_at(state, &look, area, column, row) {
        return Some(update(state, Msg::Key(Key::AltUp)));
    }
    // A click in the composer focuses it, as `Enter` at rest does, and puts the caret on the clicked
    // cell, so a wide character or a wrapped row is reached the way the arrows reach it.
    if let Some(index) =
        crate::screens::bot_page::composer_index_at(state, &look, area, column, row)
    {
        let mut effects = Vec::new();
        if state.chat_view.mode != ChatMode::Typing {
            effects = update(state, Msg::Key(Key::Enter));
            // `Enter` can do something else at rest, such as open the question that waits.
            if state.chat_view.mode != ChatMode::Typing {
                return Some(effects);
            }
        }
        // The file list narrows on the text between its `@` and the caret, so a caret moved by a
        // click would splice its path into the wrong place: the list closes instead.
        state.file_list = None;
        state.chat_view.caret = index.min(state.chat_view.draft.chars().count());
        return Some(effects);
    }
    if let Some(key) = crate::screens::bot_page::notice_at(state, &look, area, column, row) {
        return Some(match key {
            NoticeKey::Resend => update(state, Msg::Key(Key::Enter)),
            NoticeKey::Retry => apply(state, Action::Refresh),
        });
    }
    if let Some(hit) = crate::screens::bot_page::talk_hit_at(state, &look, area, column, row) {
        use crate::screens::bot_page::TalkHit;
        return Some(match hit {
            TalkHit::TakeBack(id) => answers::take_back(state, id),
            TalkHit::Steps(number) => {
                live::open_at(state, number);
                Vec::new()
            }
            TalkHit::Thought(number) => {
                reads::holding_page(state, |state| state.steps.fold_thought(number));
                Vec::new()
            }
            // A row of calls opens and folds its output where it stands, under the window that
            // keeps the row where the reader clicked it.
            TalkHit::Tool(run, calls) => {
                let anchor = tool_row_named(state, &run, &calls);
                toggle_calls_held(state, anchor.as_ref(), &run, &calls);
                Vec::new()
            }
            TalkHit::Answer(_) => apply(state, Action::OpenViewer),
        });
    }
    let earlier = crate::screens::bot_page::marker_at(state, &look, area, column, row)?;
    state.chat_view.scroll_from_bottom = if earlier { chat_max_scroll(state) } else { 0 };
    Some(Vec::new())
}

/// Whether a call's output stands open, in the store that holds its run: the live store while it
/// names the run, else the kept store of a finished run.
fn tool_open(state: &State, run_id: &str, number: u64) -> bool {
    state
        .steps_of(run_id)
        .is_some_and(|store| store.is_tool_open(run_id, number))
}

/// Toggles one call's output in the store that holds its run.
fn toggle_tool(state: &mut State, run_id: &str, number: u64) {
    if state.steps.run_id.as_deref() == Some(run_id) {
        state.steps.toggle_tool_open(run_id, number);
    } else if let Some(kept) = state.kept.by_run.get_mut(run_id) {
        kept.store.toggle_tool_open(run_id, number);
    }
}

/// Toggles the calls a row of the talk names: the own line of one call flips that call, and the
/// sentence of a group opens every call of it while none stands open and folds them all
/// otherwise, so a click on the sentence never leaves the group half open.
fn toggle_calls(state: &mut State, run_id: &str, calls: &[u64]) {
    let any_open = calls.iter().any(|number| tool_open(state, run_id, *number));
    for number in calls {
        if calls.len() == 1 || tool_open(state, run_id, *number) == any_open {
            toggle_tool(state, run_id, *number);
        }
    }
}

/// The line of the window that names these calls, which a click reached through its hit.
fn tool_row_named(state: &State, run_id: &str, calls: &[u64]) -> Option<ChatLine> {
    let width = chat_width(state);
    let items = page_items(state);
    chat_window(state, width, chat_window_rows(state))
        .into_iter()
        .find(|line| {
            tool_calls_in_line(state, &items, width, line)
                .is_some_and(|(run, named)| run == run_id && named == calls)
        })
}

/// Toggles the calls a row names under the window that keeps the row where it stood.
fn toggle_calls_held(state: &mut State, anchor: Option<&ChatLine>, run_id: &str, calls: &[u64]) {
    holding_row(state, anchor, |state| toggle_calls(state, run_id, calls));
}

/// Runs a change of the page's lines under the row that asked for it, so the row keeps its place
/// on the screen when the rows under it open. The window moves by the lines the change adds or
/// takes away below the row, and the scroll is then checked against the window as it draws and
/// stepped to the nearest one that draws the row where it stood, since the window kinds set their
/// markers on different rows. A kept row keeps its name when a row of calls forms or grows, so
/// the row is found by that name on both sides of the change; a row of the run at work is found
/// by its place, which a cut window can move, and then the nearest scroll stands.
fn holding_row<T>(
    state: &mut State,
    anchor: Option<&ChatLine>,
    change: impl FnOnce(&mut State) -> T,
) -> T {
    let Some(anchor) = anchor else {
        return change(state);
    };
    let width = chat_width(state);
    let rows = chat_window_rows(state);
    let before_lines = chat_lines(state, width);
    let Some(before_at) = before_lines.iter().position(|line| line == anchor) else {
        return change(state);
    };
    let before_window = chat_window(state, width, rows);
    let Some(screen_row) = before_window.iter().position(|line| line == anchor) else {
        return change(state);
    };
    let below_before = before_lines.len() - 1 - before_at;
    let scroll_before = state.chat_view.scroll_from_bottom;
    let done = change(state);
    let after_lines = chat_lines(state, width);
    // Folding at rest cannot hold the row: the window already ends on the page's last line, and
    // no scroll reaches below it, so the row moves with the page as it shortens.
    if scroll_before == 0 && after_lines.len() < before_lines.len() {
        return done;
    }
    let Some(after_at) = after_lines.iter().position(|line| line == anchor) else {
        return done;
    };
    let below_after = after_lines.len() - 1 - after_at;
    let delta = below_after as isize - below_before as isize;
    if delta == 0 {
        return done;
    }
    let max = chat_max_scroll(state);
    let estimate = (scroll_before as isize + delta).clamp(0, max as isize) as usize;
    for step in 0..=rows {
        for candidate in [
            estimate.saturating_add(step).min(max),
            estimate.saturating_sub(step),
        ] {
            state.chat_view.scroll_from_bottom = candidate;
            // A scrolled window has one row more than the window at rest, so the rows are read
            // for this scroll.
            let window = chat_window(state, width, chat_window_rows(state));
            if window.iter().position(|line| line == anchor) == Some(screen_row) {
                return done;
            }
        }
    }
    state.chat_view.scroll_from_bottom = estimate;
    done
}

/// Routes one action to the arm that owns it.
pub fn apply(state: &mut State, action: Action) -> Vec<Effect> {
    if let Some(effects) = permissions::on_action(state, action) {
        return effects;
    }
    let chat = state.overlay.is_none() && state.palette.is_none();
    match action {
        Action::Quit => vec![Effect::Quit { code: 0 }],
        Action::NextTab => self::tabs::step(state, true),
        Action::PrevTab => self::tabs::step(state, false),
        Action::CloseTab => self::tabs::close_active(state),
        Action::TranscriptSearch => {
            if chat && state.chat_view.bot.is_some() {
                state.transcript_search = Some(TranscriptSearch {
                    query: String::new(),
                    typing: true,
                    at: 0,
                    scroll: state.chat_view.scroll_from_bottom,
                });
            }
            Vec::new()
        }
        Action::HistorySearch => {
            if state.chat_view.mode == ChatMode::Typing {
                state.history_search = Some(HistorySearch {
                    query: String::new(),
                    skip: 0,
                    draft: state.chat_view.draft.clone(),
                    caret: state.chat_view.caret,
                });
            }
            Vec::new()
        }
        Action::OpenViewer => {
            if chat && state.chat_view.bot.is_some() {
                state.selection = None;
                state.viewer = Some(viewer_max(state));
            }
            Vec::new()
        }
        // Every tool output on the page opens where it stands or folds again, under the window
        // that keeps the reader's place. A page with no call says nothing and does nothing, and
        // the key never chooses or sends an answer.
        Action::ToggleToolOutput => {
            if chat && state.chat_view.bot.is_some() {
                self::chat::toggle_all_tool_output(state);
            }
            Vec::new()
        }
        // The loop clears the terminal on this effect, so no field of the state moves.
        Action::Redraw => vec![Effect::Redraw],
        Action::ToggleHighlight => {
            state.chat_view.highlight_off = !state.chat_view.highlight_off;
            Vec::new()
        }
        // The loop stops the process and reads again on return, so no field of the state moves.
        Action::Suspend => vec![Effect::Suspend],
        Action::Exit(key) => match state.exit_hint {
            // A second exit press while the hint is drawn is the one that leaves the screen.
            Some(_) => vec![Effect::Quit { code: 0 }],
            None => {
                state.exit_hint = Some(ExitHint { key, at: state.now });
                Vec::new()
            }
        },
        Action::ToggleFocus | Action::ToggleBotsList => {
            // With no bot there is no list to open, so the keys stay on the page. Closing needs
            // no bot: the list comes down whatever became of the bots under it.
            if !state.list_open && !state.has_bots() {
                return Vec::new();
            }
            // The keys leave the card, keeping any typed answer, and nothing stays armed. A
            // message box that held the keys holds them again once the list closes, since the open
            // list takes every key whatever the page's mode is. The page's own search and rename
            // lines take keys before the list would, so they close.
            leave_question(state);
            if !state.list_open {
                self::chat::close_chat_lines(state);
            }
            state.panel_elsewhere = None;
            let mut effects = Vec::new();
            // The list and the zone move together, through the only two functions that write
            // either: opening gives the list the keys, closing gives them back to the page.
            if state.list_open {
                close_list(state);
                tabs::open_shown_tab(state);
                // Esc or Alt+S closes the list back onto the page it opened over, so a question
                // folded away for the list comes back as it was, with nothing chosen: a choice
                // still needs its own step before anything sends. Tab closes the list without
                // this way back, as it does today.
                if action == Action::ToggleBotsList {
                    effects.extend(bring_back_folded(state));
                }
            } else {
                open_list(state);
            }
            // Moving the focus leaves a selection behind, as moving the caret does.
            state.selection = None;
            effects
        }
        // Alt+S over an open card: the card folds away exactly as the fold key folds it, and the
        // bots list opens over the page. With no bot there is no list, and the card stays open.
        Action::FoldToList => {
            if !state.has_bots() {
                return Vec::new();
            }
            fold_for_list(state);
            // The page's own search and rename lines take keys before the list would, so they
            // close, as they do when the list opens from the page.
            self::chat::close_chat_lines(state);
            state.panel_elsewhere = None;
            open_list(state);
            state.selection = None;
            Vec::new()
        }
        Action::FocusPage => {
            if let Some(identity) = state.picked_elsewhere().map(|page| page.identity.clone()) {
                return open_elsewhere(state, &identity);
            }
            if state.list_open {
                // A search that matches no bot, or a list whose bots are gone, opens nothing.
                return match crate::state::picked_bot(state).map(str::to_string) {
                    Some(bot) => lists::open_bot(state, &bot),
                    None => Vec::new(),
                };
            }
            close_list(state);
            tabs::open_shown_tab(state);
            lists::enter_page(state)
        }
        Action::FocusPanel => {
            // With no bot there is no list to open, so the keys stay on the page.
            if state.has_bots() {
                open_list(state);
            }
            Vec::new()
        }
        Action::OpenPalette
        | Action::OpenHelp
        | Action::OpenHealth
        | Action::HelpUp
        | Action::HelpDown
        | Action::HelpPageUp
        | Action::HelpPageDown
        | Action::PaletteUp
        | Action::PaletteDown
        | Action::PaletteType(_)
        | Action::PaletteDelete
        | Action::PaletteRun
        | Action::PaletteConfirm
        | Action::PaletteBack => on_shell_action(state, action),
        Action::Close => {
            // The panel draws over the palette, so the panel is the one a key closes first.
            if state.help.is_some() || state.health.is_some() || state.palette.is_some() {
                on_shell_action(state, action)
            } else if state.overlay.is_some() {
                // The operator closed it, unlike the menu or Tab that take its keys for a while.
                self::overlay::put_off(state);
                Vec::new()
            } else if state.live.is_some() {
                live::on_action(state, action)
            } else if chat {
                on_chat_action(state, action)
            } else {
                Vec::new()
            }
        }
        Action::OpenLive
        | Action::LiveFold
        | Action::LiveTop
        | Action::LiveNewest
        | Action::OpenRun
        | Action::LiveFind
        | Action::LiveOlder
        | Action::LiveNewer
        | Action::LiveCopy => live::on_action(state, action),
        Action::MoveUp | Action::MoveDown | Action::PageUp | Action::PageDown => {
            if state.overlay.is_some() {
                on_overlay_action(state, action)
            } else if state.live.is_some() {
                live::on_action(state, action)
            } else if chat {
                on_chat_action(state, action)
            } else {
                Vec::new()
            }
        }
        Action::EnterText
        | Action::TypeChar(_)
        | Action::DeleteChar
        | Action::SendText
        | Action::QueueText
        | Action::StopSend
        | Action::BackslashNewLine => {
            if chat {
                on_chat_action(state, action)
            } else {
                on_overlay_action(state, action)
            }
        }
        // The prompt's typed line and the chat draft each hold a caret, so the open panel takes
        // the key first and the chat pane takes it on every screen without one.
        Action::CaretLeft
        | Action::CaretRight
        | Action::CaretHome
        | Action::CaretEnd
        | Action::JumpToBottom
        | Action::JumpToTop
        | Action::WordLeft
        | Action::WordRight
        | Action::DeleteWordBefore
        | Action::DeleteWordAfter
        | Action::DeleteToEnd
        | Action::PutBack => {
            if state.overlay.is_some() {
                on_overlay_action(state, action)
            } else if chat {
                on_chat_action(state, action)
            } else {
                Vec::new()
            }
        }
        Action::NextNeedsYou if state.inbox.last_ok_at.is_none() => {
            wait_for_questions(state);
            Vec::new()
        }
        // With nothing waiting the live view or the sheet stays open, and what is under it stays as
        // it was.
        Action::NextNeedsYou
            if (state.live.is_some() || sheet_open(state))
                && crate::state::next_card(state, None).is_none() =>
        {
            open_next_waiting(state)
        }
        Action::NextNeedsYou => {
            let effects = open_next_waiting(state);
            // A card that opened takes the keys to its page, so the list closes under it and
            // nobody answers a question hidden under the layer. With nothing waiting no card
            // opened, and the list stays up as it was.
            if state.overlay.is_some() {
                close_list(state);
            }
            effects
        }
        Action::AskFailed => draft_failed_run(state),
        Action::EditBot => lists::edit_bot(state),
        Action::NextBot => show_bot_step(state, true),
        Action::PrevBot => show_bot_step(state, false),
        Action::Pick(_) => on_overlay_action(state, action),
        Action::Refresh => refresh_now(state),
        Action::SearchType(c) => {
            lists::type_search(state, &c.to_string());
            Vec::new()
        }
        Action::SearchDelete => {
            lists::delete_search(state);
            Vec::new()
        }
        Action::PickUp | Action::PickDown => {
            lists::move_pick(state, action == Action::PickDown);
            Vec::new()
        }
        Action::OpenPick => shell::open_pick(state),
        Action::ChangeSetting => {
            shell::change_pick(state);
            Vec::new()
        }
        Action::OpenDetail => {
            // The fields describe the chosen bot's conversation, so with no bot chosen they open
            // nothing.
            state.chat_detail = state.chat_view.bot.is_some();
            Vec::new()
        }
        Action::CloseDetail => {
            state.chat_detail = false;
            Vec::new()
        }
        Action::ChatHistoryUp
        | Action::ChatHistoryDown
        | Action::ChatClear
        | Action::ChatStash
        | Action::OpenEditor
        | Action::OpenFileList => on_chat_action(state, action),
        Action::RenameConversation => open_rename(state),
        Action::ShowIds => {
            shell::show_ids(state);
            Vec::new()
        }
        Action::NextQuestionTab | Action::PrevQuestionTab | Action::ToggleNote => {
            if state.card.is_some() {
                on_overlay_action(state, action)
            } else {
                Vec::new()
            }
        }
        Action::CardEnter | Action::CardEsc => on_overlay_action(state, action),
        Action::FoldCard => toggle_fold(state),
        Action::OpenAll if state.card.is_some() => on_overlay_action(state, action),
        Action::OpenAll | Action::AskStop | Action::StopRun | Action::KeepRun
            if state.live.is_some() =>
        {
            live::on_action(state, action)
        }
        Action::TakeBack => answers::take_back_key(state),
        Action::TakeBackQueued => {
            // The queued line belongs to the chat pane, so a screen holding the keys takes nothing.
            if chat {
                on_chat_action(state, action)
            } else {
                Vec::new()
            }
        }
        Action::AskStop => {
            // The question stands in the row of the run, so the page goes to where that row is.
            self::chat::close_chat_lines(state);
            state.chat_view.scroll_from_bottom = 0;
            state.timelines.stop_asks = crate::state::shown_bot(state).map(str::to_string);
            // An `Enter` typed before the question was drawn was meant for something else.
            state.footer_unseen = true;
            Vec::new()
        }
        // The page of permissions and the question about a run answer theirs before this table.
        Action::OpenAll
        | Action::OpenPermissions
        | Action::AskTakeBack
        | Action::ConfirmTakeBack
        | Action::KeepPermission
        | Action::OpenLastUse
        | Action::CopyCommands
        | Action::StopRun
        | Action::KeepRun => Vec::new(),
    }
}

/// Whether the menu, the help or the sheet of health, settings and one run covers the page.
fn sheet_open(state: &State) -> bool {
    state.palette.is_some() || state.help.is_some() || state.health.is_some()
}

/// Whether a layer covers the page, so `Enter` means the layer's own thing and not the page's:
/// the bots list, the menu, the help panel, the health page, the live view, the pages of
/// permissions and of another repository, and the page's fields panel.
fn layer_covers_page(state: &State) -> bool {
    state.list_open
        || state.palette.is_some()
        || state.help.is_some()
        || state.health.is_some()
        || state.live.is_some()
        || state.permissions.is_some()
        || state.elsewhere.is_some()
        || state.chat_detail
}

/// The look a list is laid out in to find where its rows stand. Where a row stands depends on the
/// state and the body's size alone, never on colour or glyphs, so any look reads it.
fn plain_look() -> crate::style::look::Look {
    crate::style::look::Look::new(
        &crate::style::sheet::SHEET,
        crate::style::look::Tier::C16,
        false,
        false,
    )
}

/// Applies one readline edit to a typed line and its caret, and reports whether the text changed.
///
/// A word is a run of letters and digits for the word moves and the next-word delete, and a run of
/// anything but white space for the word delete before the caret, as a shell reads them. The word
/// delete before the caret and the delete to the line end keep what they removed in `killed`, so
/// the put back can insert it again. A delete that removed nothing leaves the kept text alone.
fn readline_edit(
    text: &mut String,
    caret: &mut usize,
    killed: &mut String,
    action: &Action,
) -> bool {
    let chars: Vec<char> = text.chars().collect();
    let at = (*caret).min(chars.len());
    let word = |c: char| c.is_alphanumeric();
    let mut back = at;
    let mut ahead = at;
    match action {
        Action::WordLeft | Action::DeleteWordBefore => {
            let inside: &dyn Fn(char) -> bool = if matches!(action, Action::WordLeft) {
                &word
            } else {
                &|c: char| !c.is_whitespace()
            };
            while back > 0 && !inside(chars[back - 1]) {
                back -= 1;
            }
            while back > 0 && inside(chars[back - 1]) {
                back -= 1;
            }
        }
        Action::WordRight | Action::DeleteWordAfter => {
            while ahead < chars.len() && !word(chars[ahead]) {
                ahead += 1;
            }
            while ahead < chars.len() && word(chars[ahead]) {
                ahead += 1;
            }
        }
        Action::DeleteToEnd => ahead = line_end(text, at),
        Action::PutBack => {
            if killed.is_empty() {
                return false;
            }
            text.insert_str(draft_byte(text, at), killed);
            *caret = at + killed.chars().count();
            return true;
        }
        _ => return false,
    }
    match action {
        Action::WordLeft => *caret = back,
        Action::WordRight => *caret = ahead,
        _ => {
            if back == ahead {
                return false;
            }
            let (from, to) = (draft_byte(text, back), draft_byte(text, ahead));
            let removed: String = text[from..to].to_string();
            text.replace_range(from..to, "");
            if !matches!(action, Action::DeleteWordAfter) {
                *killed = removed;
            }
            *caret = back;
            return true;
        }
    }
    false
}

/// Types the first line of a paste into the menu's filter, each character as a typed key would,
/// so keys that reach the loop together land there in order. The confirm line takes no paste,
/// so a run never confirms a verb.
fn palette_on_paste(state: &mut State, text: &str) {
    if state.overlay.is_some() {
        return;
    }
    let Some(palette) = state.palette.as_ref() else {
        return;
    };
    if palette.confirming() {
        return;
    }
    let first_line = text.split(['\r', '\n']).next().unwrap_or_default();
    for c in first_line.chars().filter(|c| !c.is_control()) {
        on_shell_action(state, Action::PaletteType(c));
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use crate::state::{Effect, Msg, State};
    use crate::update::update;

    #[test]
    fn quit_arms_return_their_codes() {
        let mut state = State::default();
        assert_eq!(
            update(&mut state, Msg::InputClosed),
            vec![Effect::Quit { code: 0 }]
        );
        assert_eq!(
            update(&mut state, Msg::Terminate { signal: 15 }),
            vec![Effect::Quit { code: 143 }]
        );
        assert_eq!(
            update(&mut state, Msg::ThreadLost { thread: "input" }),
            vec![Effect::Quit { code: 1 }]
        );
    }

    /// The branch the read worker found replaces the one the state held, and a read that found
    /// none clears it, so the status line drops a branch that is gone.
    #[test]
    fn a_branch_read_replaces_the_branch() {
        let mut state = State::default();
        let effects = update(
            &mut state,
            Msg::Branch {
                name: Some("main".to_string()),
            },
        );
        assert!(effects.is_empty());
        assert_eq!(state.branch.as_deref(), Some("main"));
        update(&mut state, Msg::Branch { name: None });
        assert_eq!(state.branch, None);
    }

    #[test]
    fn paste_does_nothing() {
        let mut state = State::default();
        let before = state.clone();
        let effects = update(&mut state, Msg::Paste("y".to_string()));
        assert!(effects.is_empty());
        assert_eq!(state, before);
    }

    /// A state on the bot page at a size, with two bots in the status read and the panel holding
    /// the keys.
    fn on_panel(cols: u16, rows: u16) -> State {
        let mut state = State {
            size: crate::state::Size { cols, rows },
            zone: crate::state::Zone::Panel,
            ..State::default()
        };
        state.status.rows.rows = ["digest", "hello"]
            .iter()
            .map(|id| crate::model::StatusRow {
                kind: "bot".to_string(),
                bot_id: (*id).to_string(),
                ..crate::model::StatusRow::default()
            })
            .collect();
        state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
        state
    }

    /// The list layer holds the keys over the page, so it reads no run for a preview while
    /// it is open, and `Esc` takes a typed search back first and then closes the list.
    #[test]
    fn the_list_layer_previews_nothing_and_esc_clears_the_search_then_closes() {
        use crate::keys::Key;

        let mut state = on_panel(59, 24);
        state.status.rows.rows[1].last_run = Some(crate::model::StatusLastRun {
            run_id: Some("20261201T000000Z-b".to_string()),
            ..crate::model::StatusLastRun::default()
        });
        crate::state::open_list(&mut state);
        assert!(update(&mut state, Msg::Branch { name: None }).is_empty());

        state.bots_search = "hel".to_string();
        update(&mut state, Msg::Key(Key::Esc));
        assert!(state.bots_search.is_empty());
        assert!(
            state.list_shown(),
            "the search comes off before the list closes"
        );
        update(&mut state, Msg::Key(Key::Esc));
        assert!(!state.list_shown());

        // With nothing waiting the next-question key leaves the list up.
        crate::state::open_list(&mut state);
        state.inbox.last_ok_at = Some(0);
        update(&mut state, Msg::Key(Key::Alt('n')));
        assert!(state.list_shown());
    }

    /// A sheet opened over the list layer gives its words to a drag as it does over the page. The
    /// list under it has none to give: its rows are not selectable while it is open.
    #[test]
    fn a_sheet_over_a_list_drawn_alone_can_be_copied() {
        let mut state = on_panel(59, 24);
        state.mouse = true;
        state.status.last_ok_at = Some(0);
        crate::state::open_list(&mut state);
        let drag = |state: &mut State| {
            update(state, Msg::Click { column: 1, row: 4 });
            update(state, Msg::Drag { column: 40, row: 8 });
            update(state, Msg::Release { column: 0, row: 0 })
        };
        assert!(state.list_shown());
        assert!(drag(&mut state).is_empty(), "the list layer gives no copy");
        update(&mut state, Msg::Key(crate::keys::Key::Alt('e')));
        assert!(state.health.is_some() && state.list_shown());
        // The sheet draws over the list, so the drag reads the sheet's own placed panel. The row
        // the message stands on and the cell it starts on are found in the drawn frame by its
        // words, not by fixed offsets.
        let body = crate::layout::frame::body_rect(&state);
        let panel = crate::layout::palette::health(&state, body).panel;
        let frame = crate::selection::frame(&state);
        let line = (panel.y..panel.bottom())
            .filter_map(|row| crate::selection::line_at(&frame, panel, row))
            .find(|line| line.text(&frame).contains("Every bot is fine."))
            .expect("the sheet draws its message");
        update(
            &mut state,
            Msg::Click {
                column: line.anchor.0,
                row: line.anchor.1,
            },
        );
        update(
            &mut state,
            Msg::Drag {
                column: panel.right().saturating_sub(2),
                row: panel.bottom().saturating_sub(2),
            },
        );
        let copied = update(&mut state, Msg::Release { column: 0, row: 0 });
        assert!(
            matches!(&copied[..], [Effect::Copy { text }] if text.contains("Every bot is fine.")),
            "{copied:?}"
        );
    }

    /// A copy from a sheet reads the rows the sheet draws, never what the conversation it covers
    /// would hold there.
    #[test]
    fn a_copy_from_a_sheet_ignores_the_conversation_under_it() {
        let copy = |talk: bool| {
            let mut state = on_panel(80, 24);
            state.mouse = true;
            state.status.last_ok_at = Some(0);
            state.zone = crate::state::Zone::Pane;
            if talk {
                state.chat_view.bot = Some(crate::ids::BotId("a".to_string()));
                state.chat.last_ok_at = Some(0);
                state.chat.rows.messages = vec![crate::model::Message {
                    bot_id: "a".to_string(),
                    text: "word ".repeat(120),
                    ..crate::model::Message::default()
                }];
            }
            update(&mut state, Msg::Key(crate::keys::Key::Alt('e')));
            assert!(state.health.is_some(), "Alt+E opens the health sheet");
            // Read the drag's cells from the sheet's own placed panel, so the copy starts inside
            // the rows the sheet draws whatever the conversation under it holds.
            let body = crate::layout::frame::body_rect(&state);
            let panel = crate::layout::palette::health(&state, body).panel;
            update(
                &mut state,
                Msg::Click {
                    column: panel.x + 2,
                    row: panel.y + 2,
                },
            );
            update(
                &mut state,
                Msg::Drag {
                    column: panel.right().saturating_sub(2),
                    row: panel.bottom().saturating_sub(2),
                },
            );
            update(&mut state, Msg::Release { column: 0, row: 0 })
        };
        let bare = copy(false);
        assert!(matches!(&bare[..], [Effect::Copy { .. }]), "{bare:?}");
        assert_eq!(copy(true), bare);
    }

    /// Rows that move under a marked text take the mark away, since it would stand on other words. A
    /// tick moves none, so the mark stays.
    #[test]
    fn rows_that_move_clear_the_marked_text() {
        let mut state = on_panel(80, 24);
        state.mouse = true;
        state.zone = crate::state::Zone::Pane;
        state.status.last_ok_at = Some(0);
        state.chat_view.bot = Some(crate::ids::BotId("a".to_string()));
        state.chat.last_ok_at = Some(0);
        state.chat.rows.messages = super::test_support::conversation(60);
        for message in &mut state.chat.rows.messages {
            message.bot_id = "a".to_string();
        }
        update(&mut state, Msg::Click { column: 30, row: 8 });
        update(
            &mut state,
            Msg::Drag {
                column: 70,
                row: 14,
            },
        );
        assert!(state.selection.is_some());
        update(&mut state, Msg::Tick { now: 1 });
        assert!(state.selection.is_some(), "a tick took the mark away");
        update(&mut state, Msg::Key(crate::keys::Key::PageUp));
        assert_eq!(state.selection, None);
    }

    /// While the panel holds the keys on the shown bot, the preview's read of that bot's last run
    /// is issued once and then kept: a further message asks for nothing while the read stands,
    /// the keys on the page ask for nothing, and a landed reply fills the kept read.
    #[test]
    fn the_panel_preview_reads_its_last_runs_detail_once() {
        let run_id = "20261201T000000Z-b";
        let mut state = on_panel(80, 24);
        state.status.rows.rows[1].last_run = Some(crate::model::StatusLastRun {
            run_id: Some(run_id.to_string()),
            ..crate::model::StatusLastRun::default()
        });

        let effects = update(&mut state, Msg::Branch { name: None });
        assert_eq!(
            effects,
            vec![Effect::FetchRun {
                run_id: run_id.to_string()
            }]
        );
        assert_eq!(
            state.preview_run.as_ref().map(|read| read.run_id.as_str()),
            Some(run_id)
        );

        let effects = update(&mut state, Msg::Branch { name: None });
        assert!(
            effects.is_empty(),
            "a held read is not asked again: {effects:?}"
        );

        state.zone = crate::state::Zone::Pane;
        let effects = update(&mut state, Msg::Branch { name: None });
        assert!(
            effects.is_empty(),
            "the page's keys ask for no read: {effects:?}"
        );

        state.zone = crate::state::Zone::Panel;
        let effects = update(
            &mut state,
            Msg::RunShown {
                run_id: run_id.to_string(),
                outcome: Ok(crate::state::Read {
                    payload: crate::state::Payload::Run(Box::default()),
                    warning: None,
                }),
            },
        );
        assert!(
            effects.is_empty(),
            "a landed reply asks for nothing: {effects:?}"
        );
        assert!(
            state
                .preview_run
                .as_ref()
                .and_then(|read| read.detail.as_ref())
                .is_some(),
            "the landed reply fills the kept read"
        );
    }

    /// A window that shrinks under an open question draws the chosen answer again, so the next `Enter` never speaks of an answer off the screen.
    #[test]
    fn a_resize_keeps_the_chosen_answer_in_view() {
        for (cols, rows) in [(80, 16), (80, 12), (40, 12), (24, 8)] {
            let mut state = super::test_support::chosen_answer(100, 40);
            assert!(super::test_support::answer_in_view(&mut state));
            update(&mut state, Msg::Resize { cols, rows });
            let shown = super::test_support::answer_in_view(&mut state);
            assert!(shown, "{cols}x{rows}");
        }
    }

    /// A state on the page at 80x24 with two bots read, the mouse captured, and one question
    /// waiting on the bot that is not shown.
    fn list_state() -> State {
        let mut state = State {
            size: crate::state::Size { cols: 80, rows: 24 },
            mouse: true,
            ..State::default()
        };
        state.status.rows.rows = ["digest", "hello"]
            .iter()
            .map(|id| crate::model::StatusRow {
                kind: "bot".to_string(),
                bot_id: (*id).to_string(),
                ..crate::model::StatusRow::default()
            })
            .collect();
        state.status.last_ok_at = Some(0);
        state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
        state.inbox.last_ok_at = Some(0);
        let mut question = super::test_support::item("q1");
        question.bot_id = "digest".to_string();
        question.state = crate::model::ItemState::Open;
        state.inbox.rows = vec![question];
        state
    }

    /// Every way to the list opens it and closes it again: Alt+S, Tab, Esc in the list, and the
    /// menu's bots command. Opening gives the list the keys, closing gives them back to the page.
    #[test]
    fn every_way_opens_and_closes_the_list() {
        use crate::keys::Key;
        use crate::state::Zone;

        let mut state = list_state();
        assert!(!state.list_open && state.zone == Zone::Pane);

        // Alt+S opens and closes.
        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open && state.zone == Zone::Panel);
        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(!state.list_open && state.zone == Zone::Pane);

        // Tab opens and closes through the same two functions.
        update(&mut state, Msg::Key(Key::Tab));
        assert!(state.list_open && state.zone == Zone::Panel);
        update(&mut state, Msg::Key(Key::Tab));
        assert!(!state.list_open && state.zone == Zone::Pane);

        // Esc in the open list closes it.
        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open);
        update(&mut state, Msg::Key(Key::Esc));
        assert!(!state.list_open && state.zone == Zone::Pane);

        // The menu's bots command opens and closes it too.
        for expected in [true, false] {
            // The loop draws a whole frame between these keys, which clears the `Enter` guard.
            state.footer_unseen = false;
            update(&mut state, Msg::Key(Key::Ctrl('p')));
            for c in "bots".chars() {
                update(&mut state, Msg::Key(Key::Char(c)));
            }
            update(&mut state, Msg::Key(Key::Enter));
            assert!(state.palette.is_none(), "the menu closed on the command");
            assert_eq!(
                state.list_open, expected,
                "the bots command toggles the list"
            );
            assert_eq!(state.zone, if expected { Zone::Panel } else { Zone::Pane });
        }
    }

    /// Opening and closing the list over a half-written draft leaves the draft, the caret and the
    /// scroll exactly as they were.
    #[test]
    fn opening_and_closing_the_list_keeps_the_draft_caret_and_scroll() {
        use crate::keys::Key;

        let mut state = list_state();
        state.chat_view.mode = crate::state::ChatMode::Typing;
        state.chat_view.draft = "half a thought".to_string();
        state.chat_view.caret = 4;
        state.chat_view.scroll_from_bottom = 3;

        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open);
        assert_eq!(state.chat_view.draft, "half a thought");
        assert_eq!(state.chat_view.caret, 4);
        assert_eq!(state.chat_view.scroll_from_bottom, 3);

        update(&mut state, Msg::Key(Key::Esc));
        assert!(!state.list_open);
        assert_eq!(state.chat_view.draft, "half a thought");
        assert_eq!(state.chat_view.caret, 4);
        assert_eq!(state.chat_view.scroll_from_bottom, 3);

        // The message box holds the keys again, so the next letter goes on where typing stopped.
        update(&mut state, Msg::Key(Key::Char('s')));
        assert_eq!(state.chat_view.draft, "halfs a thought");
    }

    /// The list and the zone that holds the keys never disagree: after every action of a walk
    /// through ten of them, the list is open exactly while the panel is the zone.
    #[test]
    fn list_open_and_the_zone_agree_after_every_action() {
        use crate::keys::Key;
        use crate::state::Zone;

        let mut state = list_state();
        // The row of the first bot's name in the layer, for the click that opens a bot.
        let bot_row = crate::screens::bot_panel::list_window(&state, usize::from(state.size.rows))
        .iter()
        .position(|entry| {
            matches!(entry, crate::screens::bot_panel::ListEntry::Bot(id) if id == "digest")
        })
        .expect("the list draws a row for digest") as u16;

        let actions: [Msg; 10] = [
            Msg::Key(Key::Alt('s')),
            Msg::Key(Key::Tab),
            Msg::Key(Key::Tab),
            Msg::Key(Key::Esc),
            Msg::Key(Key::Alt('s')),
            Msg::Key(Key::Enter),
            Msg::Key(Key::Alt('s')),
            Msg::Click {
                column: 1,
                row: bot_row,
            },
            Msg::Key(Key::Alt('s')),
            Msg::Key(Key::Ctrl('n')),
        ];
        for (at, action) in actions.into_iter().enumerate() {
            // The loop draws a whole frame between these keys, which clears the `Enter` guard.
            state.footer_unseen = false;
            update(&mut state, action);
            assert_eq!(
                state.list_open,
                state.zone == Zone::Panel,
                "action {at} left the list and the zone disagreeing"
            );
        }
        // The walk ended on the waiting question's card, which closed the list.
        assert!(state.overlay.is_some());
        assert!(!state.list_open && state.zone == Zone::Pane);
    }

    /// A click on a page button under the open list does nothing: the list holds the pointer
    /// as it holds the keys, also where the page stays in view.
    #[test]
    fn a_click_on_a_page_button_under_the_open_list_does_nothing() {
        use crate::keys::Key;
        use crate::state::Zone;

        let mut state = list_state();
        // The page's message box and footer stand here once the list closes.
        let (column, row) = (4, state.size.rows - 1);

        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open && state.zone == Zone::Panel);
        assert!(
            crate::screens::buttons::buttons(&state).is_empty(),
            "no page button stands under the open list"
        );

        let before = state.chat_view.clone();
        let effects = update(&mut state, Msg::Click { column, row });
        assert!(
            effects.is_empty(),
            "the click asked for nothing: {effects:?}"
        );
        assert!(state.list_open && state.zone == Zone::Panel);
        assert_eq!(
            state.chat_view, before,
            "the click moved nothing of the page"
        );
        assert!(state.overlay.is_none() && state.palette.is_none());
    }

    /// The steps view opened from the list asks its own question whether the run must stop, so a
    /// second `Ctrl+C` there leaves the app as it does over the page.
    #[test]
    fn a_second_ctrl_c_in_the_steps_over_the_list_leaves_the_app() {
        use crate::keys::Key;

        let mut state = list_state();
        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open);
        state.live = Some(crate::state::LiveView {
            stopping: true,
            ..crate::state::LiveView::default()
        });
        let effects = update(&mut state, Msg::Key(Key::Ctrl('c')));
        assert!(
            effects
                .iter()
                .any(|effect| matches!(effect, crate::state::Effect::Quit { code: 0 })),
            "the second Ctrl+C did not leave: {effects:?}"
        );
    }

    /// A card opening closes the list, so nobody answers a question hidden under the layer.
    #[test]
    fn a_card_opening_closes_the_list() {
        use crate::keys::Key;
        use crate::state::Zone;

        let mut state = list_state();
        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open && state.zone == Zone::Panel);

        update(&mut state, Msg::Key(Key::Ctrl('n')));
        assert!(
            state.overlay.is_some(),
            "the waiting question opened on its card"
        );
        assert!(!state.list_open, "the card opening closed the list");
        assert_eq!(state.zone, Zone::Pane);
    }

    /// A question of another bot arriving opens no card, touches neither the list nor the keys,
    /// and leaves the draft alone, whether the list is open or closed.
    #[test]
    fn another_bots_question_arriving_leaves_the_list_and_the_draft_alone() {
        use crate::ids::Surface;
        use crate::state::{Payload, Zone};

        for list_open in [true, false] {
            let mut state = list_state();
            state.chat_view.draft = "half a thought".to_string();
            state.chat_view.caret = 4;
            if list_open {
                update(&mut state, Msg::Key(crate::keys::Key::Alt('s')));
                assert!(state.list_open && state.zone == Zone::Panel);
            }
            // A read lands carrying a question of the bot that is not shown.
            let generation = state.inbox.generation;
            let mut question = super::test_support::item("q2");
            question.bot_id = "digest".to_string();
            question.state = crate::model::ItemState::Open;
            super::test_support::deliver(
                &mut state,
                Surface::Inbox,
                generation,
                Payload::Inbox(vec![question]),
            );
            assert!(
                state.overlay.is_none(),
                "another bot's question opens no card"
            );
            assert_eq!(state.list_open, list_open, "the list is untouched");
            assert_eq!(
                state.zone,
                if list_open { Zone::Panel } else { Zone::Pane },
                "the keys did not move"
            );
            assert_eq!(state.chat_view.draft, "half a thought");
            assert_eq!(state.chat_view.caret, 4);
        }
    }

    /// Asking why writes its line on the bot's page, so it closes the list first:
    /// the composer takes the keys where the operator sees them, not under the drawn list.
    #[test]
    fn asking_why_from_the_list_menu_closes_the_list() {
        use crate::keys::Key;
        use crate::state::{ChatMode, Zone};

        let mut state = list_state();
        state.status.rows.rows[1].last_run = Some(crate::model::StatusLastRun {
            run_id: Some("run-1".to_string()),
            dispatched_at: Some("2026-11-24T00:00:00.000Z".to_string()),
            exit_reason: Some("Upload timed out".to_string()),
            exit_class: Some("environment".to_string()),
        });
        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open && state.zone == Zone::Panel);

        for key in ['/', 'w', 'h', 'y'] {
            update(&mut state, Msg::Key(Key::Char(key)));
        }
        state.footer_unseen = false;
        update(&mut state, Msg::Key(Key::Enter));
        assert!(!state.list_open, "asking why closed the list");
        assert_eq!(state.zone, Zone::Pane);
        assert_eq!(state.chat_view.mode, ChatMode::Typing);
        assert!(
            state.chat_view.draft.contains("Run run-1 failed"),
            "the line stands in the composer: {}",
            state.chat_view.draft
        );
    }

    /// A sheet opened from the list keeps the list state, so closing the sheet goes back to the
    /// list, and only the Esc after that closes the list itself.
    #[test]
    fn a_sheet_opened_from_the_list_keeps_the_list_state() {
        use crate::keys::Key;
        use crate::state::Zone;

        let mut state = list_state();
        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open && state.zone == Zone::Panel);

        update(&mut state, Msg::Key(Key::Alt('e')));
        assert!(state.health.is_some(), "health opened over the list");
        assert!(state.list_open && state.zone == Zone::Panel);

        update(&mut state, Msg::Key(Key::Esc));
        assert!(state.health.is_none(), "Esc closed the sheet first");
        assert!(state.list_open && state.zone == Zone::Panel);

        update(&mut state, Msg::Key(Key::Esc));
        assert!(!state.list_open && state.zone == Zone::Pane);
    }

    /// A walk under the open list gives the hidden message box no key and no paste: every draft
    /// stays as it was, on the shown page and on the pages the tabs keep, and the list stays up.
    #[test]
    fn a_bot_walk_under_the_open_list_gives_the_message_box_no_key() {
        use crate::ids::BotId;
        use crate::keys::Key;
        use crate::state::{BotPage, ChatMode};

        let mut state = list_state();
        // The other bot's kept page is in mode Typing with a draft, and the shown page holds one.
        state.tabs.open_tab(&BotId("digest".to_string()));
        state.tabs.open_tab(&BotId("hello".to_string()));
        state.tabs.keep_page(
            &BotId("digest".to_string()),
            BotPage {
                mode: ChatMode::Typing,
                draft: "digest draft".to_string(),
                caret: 6,
                ..BotPage::default()
            },
        );
        state.chat_view.draft = "hello draft".to_string();
        state.chat_view.caret = 5;

        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open);
        for key in [
            Key::Down,
            Key::Up,
            Key::Alt('j'),
            Key::Alt('k'),
            Key::CtrlRight,
        ] {
            update(&mut state, Msg::Key(key));
            assert!(state.list_open, "the walk closed the list on {key:?}");
        }
        // The walk ends on the kept page, in mode Typing under the list.
        assert_eq!(state.chat_view.mode, ChatMode::Typing);

        update(&mut state, Msg::Key(Key::Char('y')));
        update(&mut state, Msg::Paste("yes".to_string()));

        assert!(state.list_open, "the list is still open");
        assert_eq!(state.chat_view.draft, "digest draft");
        assert_eq!(state.chat_view.caret, 6);
        assert_eq!(
            state
                .tabs
                .pages
                .iter()
                .find(|(bot, _)| bot.0 == "hello")
                .map(|(_, page)| page.draft.as_str()),
            Some("hello draft"),
            "the kept page's draft is as it was"
        );
    }

    /// A card opened from the permissions page closes the list over the page, so no question
    /// card stands under the open list.
    #[test]
    fn a_permission_card_closes_the_list() {
        use crate::keys::Key;
        use crate::model::StandingGrant;
        use crate::state::{Payload, Read, Zone};

        let mut state = list_state();
        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open && state.zone == Zone::Panel);
        // The loop draws a whole frame before the menu's keys, which clears the `Enter` guard.
        state.footer_unseen = false;

        // The permissions page opens over the list, through the menu's command.
        update(&mut state, Msg::Key(Key::Ctrl('p')));
        for c in "permissions".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        update(&mut state, Msg::Key(Key::Enter));
        assert!(state.permissions.is_some(), "the menu opened the page");
        assert!(state.list_open, "the list stays up under the page");

        // The read lists one grant whose last use was the waiting question, with no run named.
        let generation = state
            .permissions
            .as_ref()
            .map(|page| page.list.generation)
            .expect("the page is open");
        update(
            &mut state,
            Msg::PermissionsListed {
                generation,
                outcome: Ok(Read {
                    payload: Payload::Permissions(vec![StandingGrant {
                        grant_id: "g1".to_string(),
                        bot_id: "digest".to_string(),
                        kind: "action".to_string(),
                        expires_at: "2027-01-01T00:00:00.000Z".to_string(),
                        item_id: Some("q1".to_string()),
                        ..StandingGrant::default()
                    }]),
                    warning: None,
                }),
            },
        );

        // Enter on the picked grant opens the question it came from, on its card.
        update(&mut state, Msg::Key(Key::Enter));
        assert!(
            state.overlay.is_some() && state.card.is_some(),
            "the question opened on its card"
        );
        assert!(!state.list_open, "the card opening closed the list");
        assert_eq!(state.zone, Zone::Pane);
    }

    /// Enter in the open list never stops a run: the question whether a run must stop is gone
    /// once the list opens over the page it stood on.
    #[test]
    fn enter_in_the_list_never_stops_a_run() {
        use crate::keys::Key;
        use crate::model::{ActivityGroup, ActivityRow, RunState};
        use crate::state::Verb;

        let mut state = list_state();
        // A run of the shown bot is at work.
        state.activity.last_ok_at = Some(0);
        state.activity.rows = vec![ActivityGroup {
            id: "working".to_string(),
            title: "Working".to_string(),
            rows: vec![ActivityRow {
                identity: "hello".to_string(),
                bot_id: "hello".to_string(),
                run_id: Some("run-1".to_string()),
                state: RunState::Working,
                ..ActivityRow::default()
            }],
        }];

        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open);
        // The question whether the run must stop stands while the list is open over the page,
        // as a click that opened the list would leave it.
        state.timelines.stop_asks = Some("hello".to_string());

        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert!(
            !effects.iter().any(|effect| matches!(
                effect,
                Effect::Verb {
                    verb: Verb::Stop,
                    ..
                } | Effect::ChatStop
            )),
            "Enter in the list stopped a run: {effects:?}"
        );
        assert_eq!(
            state.timelines.stop_asks, None,
            "the question is gone once the list is open"
        );
        assert!(state.pending_verbs.is_empty(), "no stop verb was sent");
    }

    /// No question card stands under the open list: after every step of a long walk of keys, the
    /// list is not open over a card or an overlay.
    #[test]
    fn no_card_stands_under_the_open_list() {
        use crate::keys::Key;

        let mut state = list_state();
        let walk = [
            Key::Alt('s'),
            Key::Down,
            Key::Ctrl('n'),
            Key::Esc,
            Key::Tab,
            Key::Alt('j'),
            Key::Alt('s'),
            Key::Enter,
        ];
        for key in walk {
            update(&mut state, Msg::Key(key));
            assert!(
                !(state.list_open && (state.overlay.is_some() || state.card.is_some())),
                "the list stood open over a card after {key:?}"
            );
        }
    }
}
