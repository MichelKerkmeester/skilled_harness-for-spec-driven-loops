// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Actions
// ───────────────────────────────────────────────────────────────────

//! The reducer's bot actions: read everything again, show a bot on its page and walk to the next
//! question that waits.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use super::reads::refresh;
use crate::ids::{BotId, ItemId};
use crate::state::{Effect, OverlayView, State, Toast, TOAST_MS};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Reads every surface again now.
pub fn refresh_now(state: &mut State) -> Vec<Effect> {
    // The poll due time moves back to now, so the next read runs at once rather than at the end of
    // the wait the last refresh set.
    state.next_poll_at = state.now;
    refresh(state)
}

/// Goes to the next bot that needs you and puts the cursor on its question's card:
/// the question after the open one in the walk, or the shown bot's own when none is open.
pub fn open_next_waiting(state: &mut State) -> Vec<Effect> {
    let after = state.overlay.as_ref().map(|open| open.item_id.clone());
    let Some(next) = crate::state::next_card(state, after.as_ref()) else {
        state.toast = Some(Toast {
            text: "nothing waits on you".to_string(),
            failed: false,
            until: state.now + TOAST_MS,
        });
        return Vec::new();
    };
    open_card(state, next)
}

/// Shows one waiting question's bot on its page and puts the cursor on the question's card.
///
/// The bot becomes the shown one, which is the selection the bots column marks, so the column's
/// selection follows the bot wherever its state moves it. Nothing is armed, so the first `Enter`
/// on the card still only arms.
pub(super) fn open_card(state: &mut State, id: ItemId) -> Vec<Effect> {
    let Some(bot) = state
        .inbox
        .rows
        .iter()
        .find(|item| item.id == id)
        .map(|item| item.bot_id.clone())
    else {
        return Vec::new();
    };
    // A typed answer the prompt left behind is kept for its item, so the walk loses no words.
    if let Some(open) = state.overlay.as_ref() {
        if !open.buffer.is_empty() && open.phase != crate::state::Phase::Sending {
            let left = open.item_id.clone();
            let draft = open.buffer.clone();
            state.answer_drafts.retain(|(item, _)| item != &left);
            state.answer_drafts.push((left, draft));
        }
    }
    // The answer in flight for the prompt left behind still lands, so only the prompt goes.
    state.overlay = None;
    state.overlay_view = OverlayView::default();
    state.chat_detail = false;
    if state
        .receipt
        .as_ref()
        .is_some_and(|receipt| receipt.bot == bot)
    {
        state.receipt = None;
    }
    // The card takes the keys, so the page is the zone that holds them.
    state.zone = crate::state::Zone::Pane;
    let mut effects = super::chat::choose_chat_bot(state, BotId(bot));
    effects.extend(super::overlay::open_prompt(state, &id, true));
    state.chat_view.scroll_from_bottom = 0;
    if state.overlay.is_some() {
        super::overlay::reveal_card(state);
    }
    effects
}

/// Shows the next or the previous bot in the bots column's order, wrapping.
pub fn show_bot_step(state: &mut State, forward: bool) -> Vec<Effect> {
    // A list with no row for the next bot keeps its selection, so the walk moves on to the bot
    // after it rather than stalling where it stands.
    for bot in crate::state::step_order(state, forward) {
        let effects = show_bot(state, &bot);
        if crate::state::shown_bot(state) == Some(bot.as_str()) {
            return effects;
        }
    }
    Vec::new()
}

/// Shows one bot on the page: its conversation and its timeline.
pub fn show_bot(state: &mut State, bot: &str) -> Vec<Effect> {
    if state.chat_view.bot.as_ref().map(|chosen| chosen.0.as_str()) == Some(bot)
        && state.chat_view.conversation.is_none()
    {
        return Vec::new();
    }
    if state.chat_view.bot.as_ref().map(|chosen| chosen.0.as_str()) == Some(bot) {
        state.chat_view.conversation = None;
        super::chat::clear_transcript(state);
    }
    super::chat::choose_chat_bot(state, BotId(bot.to_string()))
}
