// ───────────────────────────────────────────────────────────────────
// MODULE: Tab Actions
// ───────────────────────────────────────────────────────────────────

//! The bots open as tabs above the page. Every path that shows a bot comes through
//! `choose_chat_bot`, which opens the bot's tab or focuses the one it has; this module adds the
//! keys and clicks that step between tabs and close them, and the board read that closes the tab
//! of a bot that is gone.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::BotId;
use crate::model::BoardRow;
use crate::state::{
    capture_page, fresh_page, neighbour_after_close, restore_page, step_tab, tab_order, Effect,
    State,
};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Shows one bot: focuses its tab when it has one, else opens a tab for it at the end.
pub fn open_or_focus(state: &mut State, bot: &str) -> Vec<Effect> {
    super::lists::show_bot(state, bot)
}

/// Moves the page from the shown bot to `bot`: the page the shown bot holds is kept for its tab,
/// and the page `bot` left behind comes back, or a fresh one opens for a bot shown for the first
/// time. The tab order gains `bot` at its end when it has no tab yet.
///
/// The prompt open on the shown bot's card belongs to that page, so it closes, and the words
/// typed into it are kept for its item as the next-waiting walk keeps them.
///
/// While the bots panel holds the keys or the list covers the page, the page is only the
/// panel's preview, so walking the panel opens no tab: a previewed bot gains its tab when its
/// page takes the keys, and one the walk passes over leaves no tab behind.
pub(super) fn swap_page(state: &mut State, bot: &BotId) {
    // The list covers the whole page whatever mode the page underneath holds, so a walk under
    // the open list previews, also while the message box held the keys.
    let previewing = state.list_open || crate::layout::chat::panel_holds_keys(state);
    if let Some(shown) = state.chat_view.bot.clone() {
        if &shown != bot {
            leave_card(state);
            let page = capture_page(state);
            if !previewing || state.tabs.open.contains(&shown) {
                state.tabs.open_tab(&shown);
                state.tabs.keep_page(&shown, page);
            } else if !page.draft.is_empty() {
                // Words typed before the list came up belong to the bot it opened on.
                state.tabs.keep_page(&shown, page);
            }
        }
    }
    if state.chat_view.bot.as_ref() != Some(bot) {
        match state.tabs.take_page(bot) {
            Some(page) => restore_page(state, page),
            None => fresh_page(state),
        }
        state.chat_view.bot = Some(bot.clone());
        // The page's own popups read the page they opened on, so none follows it to another.
        close_popups(state);
    }
    if !previewing {
        state.tabs.open_tab(bot);
    }
}

/// Gives the shown bot its tab as its page takes the keys from the panel, so a preview the
/// operator opens joins the tabs at their end.
pub(super) fn open_shown_tab(state: &mut State) {
    if let Some(bot) = state.chat_view.bot.clone() {
        state.tabs.open_tab(&bot);
    }
}

/// Closes the prompt on the shown bot's card, keeping what was typed into it for its item.
fn leave_card(state: &mut State) {
    if state.overlay.is_none() || !state.overlay_view.on_card {
        return;
    }
    super::overlay::close_prompt(state);
}

/// Steps to the tab after the shown one, or before it, wrapping. One tab steps nowhere.
pub fn step(state: &mut State, forward: bool) -> Vec<Effect> {
    match step_tab(state, forward) {
        Some(next) => super::chat::choose_chat_bot(state, next),
        None => Vec::new(),
    }
}

/// Closes the shown bot's tab.
pub fn close_active(state: &mut State) -> Vec<Effect> {
    match state.chat_view.bot.clone() {
        Some(bot) => close_tab(state, &bot),
        None => Vec::new(),
    }
}

/// Closes one bot's tab and drops the page it kept. Closing the shown tab hands the page to the
/// tab that stood to its right, else the one to its left, and reads that page; closing the last
/// one leaves the choose-a-bot page and opens nothing by itself.
pub fn close_tab(state: &mut State, bot: &BotId) -> Vec<Effect> {
    if close_quietly(state, bot) && state.chat_view.bot.is_some() {
        return super::reads::issue_page_fetch(state);
    }
    Vec::new()
}

/// Closes one bot's tab without issuing a read, and says whether the page moved to another bot
/// or to none.
fn close_quietly(state: &mut State, bot: &BotId) -> bool {
    let mut order = tab_order(state);
    let Some(at) = order.iter().position(|open| open == bot) else {
        return false;
    };
    order.remove(at);
    state.tabs.drop_tab(bot);
    if state.chat_view.bot.as_ref() != Some(bot) {
        return false;
    }
    leave_card(state);
    // The closed page is dropped rather than kept, so the swap starts from no shown bot.
    state.chat_view.bot = None;
    match neighbour_after_close(&order, at) {
        Some(next) => swap_page(state, &next),
        None => {
            fresh_page(state);
            close_popups(state);
        }
    }
    true
}

/// Closes the page's own popups, which read the page they opened on.
fn close_popups(state: &mut State) {
    state.file_list = None;
    state.history_search = None;
    state.transcript_search = None;
    state.rename = None;
    state.selection = None;
    state.viewer = None;
    state.chat_detail = false;
}

/// Closes the tab of every bot a successful board read no longer names, issuing no read: the
/// reducer reads the page that took over once the board read is stored. A bot that comes back
/// later opens no tab by itself.
pub(super) fn reconcile(state: &mut State, rows: &[BoardRow]) {
    let gone: Vec<BotId> = tab_order(state)
        .into_iter()
        .filter(|bot| !rows.iter().any(|row| row.id == bot.0))
        .collect();
    for bot in gone {
        close_quietly(state, &bot);
    }
}
