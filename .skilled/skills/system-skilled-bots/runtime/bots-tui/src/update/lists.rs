// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Actions
// ───────────────────────────────────────────────────────────────────

//! The reducer's bot actions: read everything again, show a bot on its page, walk to the next
//! question that waits, narrow the bots panel and act on the shown bot's schedule.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use super::reads::refresh;
use crate::ids::{BotId, ItemId};
use crate::state::status::{Source, StatusLine};
use crate::state::{Effect, OverlayView, Palette, PanelFilter, State, Toast, TOAST_MS};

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
    // The card holds the keys by itself, so opening it on the shown bot leaves the composer as it
    // stood: a draft being written stays in the composer the notice stands in for and draws again
    // once the card closes. A card on another bot takes that bot's own page as it left it.
    let mode = state.chat_view.mode;
    let shown = state
        .chat_view
        .bot
        .as_ref()
        .is_some_and(|shown| shown.0 == bot);
    let mut effects = super::chat::choose_chat_bot(state, BotId(bot));
    if shown {
        state.chat_view.mode = mode;
    }
    effects.extend(super::overlay::open_prompt(state, &id, true));
    state.chat_view.scroll_from_bottom = 0;
    if state.overlay.is_some() {
        super::overlay::reveal_card(state);
    }
    effects
}

/// Puts a filter on the bots panel, or takes it off. A shown bot the filter leaves out gives its
/// page to the first bot the panel still lists, so the page never shows a bot the panel hides.
pub fn set_filter(state: &mut State, filter: Option<PanelFilter>) -> Vec<Effect> {
    state.panel_filter = filter;
    let listed: Vec<String> = crate::state::panel_bots(state)
        .into_iter()
        .map(|row| row.bot_id.clone())
        .collect();
    let shown = crate::state::shown_bot(state).map(str::to_string);
    match listed.first() {
        Some(first) if !shown.is_some_and(|bot| listed.contains(&bot)) => {
            let first = first.clone();
            show_bot(state, &first)
        }
        _ => Vec::new(),
    }
}

/// Opens the menu on its confirm line for pausing or resuming the shown bot, so one stray key
/// never acts on a bot.
pub fn confirm_pause(state: &mut State) -> Vec<Effect> {
    let Some(bot) = crate::state::menu_bot(state) else {
        return Vec::new();
    };
    let verb = crate::state::pause_verb(state, &bot.0);
    state.palette = Some(Palette {
        confirm: Some((verb, bot)),
        ..Palette::default()
    });
    Vec::new()
}

/// The line the status row draws when the screen cannot name the bot's file: it was started
/// outside a checkout, or the id is not one a folder can carry.
pub const BOT_FILE_UNKNOWN: &str = "e: no checkout here to find the bot's BOT.md in";

/// The line the status row draws when no editor is named.
pub const BOT_EDITOR_UNSET: &str = "e: set VISUAL or EDITOR to edit a bot in an editor";

/// Hands the terminal to the operator's editor on the shown bot's `BOT.md`, where its schedule is
/// written. The screen writes nothing itself: the editor does, and the next read shows the change.
pub fn edit_bot(state: &mut State) -> Vec<Effect> {
    let Some(bot) = crate::state::menu_bot(state) else {
        return Vec::new();
    };
    // The id names a folder, so one that could climb out of `bots/` opens nothing.
    let plain = bot
        .0
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    let (Some(checkout), true) = (state.checkout.clone(), plain) else {
        state.last_error = Some(StatusLine {
            source: Source::Shell,
            text: BOT_FILE_UNKNOWN.to_string(),
        });
        return Vec::new();
    };
    let Some(command) = state.editor.clone() else {
        state.last_error = Some(StatusLine {
            source: Source::Shell,
            text: BOT_EDITOR_UNSET.to_string(),
        });
        return Vec::new();
    };
    let path = std::path::Path::new(&checkout)
        .join("bots")
        .join(&bot.0)
        .join("BOT.md");
    vec![Effect::EditFile { command, path }]
}

/// Takes the editor's outcome on a bot's file: a short line that it was edited, or why it was not,
/// and a read at once so the page shows the change.
pub fn on_bot_edited(state: &mut State, path: &std::path::Path, outcome: Result<(), String>) {
    let shown = path
        .strip_prefix(state.checkout.as_deref().unwrap_or_default())
        .unwrap_or(path)
        .display()
        .to_string();
    state.toast = Some(Toast {
        text: match &outcome {
            Ok(()) => crate::text::printable(&format!("Edited {shown}")),
            Err(error) => crate::text::printable(&format!("{shown} not edited: {error}")),
        },
        failed: outcome.is_err(),
        until: state.now + TOAST_MS,
    });
    state.next_poll_at = state.now;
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
