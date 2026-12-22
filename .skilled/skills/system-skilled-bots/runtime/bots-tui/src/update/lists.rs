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
use crate::model::InboxItem;
use crate::state::status::{Source, StatusLine};
use crate::state::{
    Effect, OverlayView, PageItem, Palette, PanelFilter, State, Toast, Zone, TOAST_MS,
};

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

/// The line that stands while the next question waits for the questions to be read.
const READING_QUESTIONS: &str = "Reading the questions";

/// The line that says no question can be opened, because reading them failed.
const QUESTIONS_NOT_READ: &str = "Questions not read";

/// Answers the next-question key before any questions read has landed: it owes the question to the
/// read that is out, or says that the read failed. "Nothing waits on you" would be a guess here.
pub(super) fn wait_for_questions(state: &mut State) {
    let failed = state.inbox.error.is_some();
    state.question_owed = !failed;
    state.toast = Some(match failed {
        true => questions_not_read(state),
        // The line stands as long as the keys are held, so held keys never go unexplained.
        false => Toast {
            text: READING_QUESTIONS.to_string(),
            failed: false,
            until: crate::ids::EpochMs::MAX,
        },
    });
}

/// Ends the wait for the questions once their read landed, by opening the question the operator
/// asked for, or once it failed, by saying so.
pub(super) fn settle_owed_question(state: &mut State) -> Vec<Effect> {
    if !state.question_owed {
        return Vec::new();
    }
    if state.inbox.last_ok_at.is_some() {
        state.question_owed = false;
        state.toast = None;
        return super::apply(state, crate::keys::Action::NextNeedsYou);
    }
    if state.inbox.error.is_some() {
        state.question_owed = false;
        state.toast = Some(questions_not_read(state));
    }
    Vec::new()
}

fn questions_not_read(state: &State) -> Toast {
    Toast {
        text: QUESTIONS_NOT_READ.to_string(),
        failed: true,
        until: state.now + TOAST_MS,
    }
}

/// Opens the shown bot's oldest waiting question by itself, so a number pressed at a question on
/// the page answers it rather than goes to the bot as a message.
///
/// The keys stay where the operator left them in every other case: with words in the message box,
/// in anything open over the page, in the bots panel, and once they closed this question. Another
/// bot's question never opens here, because that would take the page away from the bot they read.
/// Opening it chooses and sends nothing, and what was pressed before it was drawn cannot answer it.
pub(super) fn open_shown_question(state: &mut State) {
    if state.overlay.is_some() || state.inbox.rows.is_empty() || !page_is_free(state) {
        return;
    }
    let Some(shown) = state.chat_view.bot.clone() else {
        return;
    };
    if let Some(id) = oldest_question(state, &shown, |id| !state.closed_questions.contains(id)) {
        // The card moves the rows under a selection, which holds cells and not words.
        state.selection = None;
        state.press = None;
        put_on_card(state, &id);
    }
}

/// The oldest question of one bot that still takes an answer, among those `wanted` keeps.
fn oldest_question(state: &State, bot: &BotId, wanted: impl Fn(&ItemId) -> bool) -> Option<ItemId> {
    let answerable = |item: &InboxItem| {
        crate::model::parse_utc(&item.expires_at).is_none_or(|until| until > state.now)
    };
    crate::state::waiting_walk(state)
        .into_iter()
        .find(|item| item.bot_id == bot.0 && answerable(item) && wanted(&item.id))
        .map(|item| item.id.clone())
}

/// Whether a bot has a question open, which keeps every message out until it is answered.
pub(super) fn bot_waits(state: &State, bot: &BotId) -> bool {
    oldest_question(state, bot, |_| true).is_some()
}

/// Opens the shown bot's waiting question with the words the message box sends as its answer, and
/// reports whether one took them. A question the operator closed opens too, because the bot takes
/// no message until it is answered.
pub(super) fn answer_with_draft(state: &mut State) -> bool {
    let sent = super::chat::sent_words(&state.chat_view);
    let Some(words) = crate::state::words_for_shown(state, &sent).filter(|words| !words.is_empty())
    else {
        return false;
    };
    let waiting = state.chat_view.bot.as_ref();
    let Some(id) = waiting.and_then(|bot| oldest_question(state, bot, |_| true)) else {
        return false;
    };
    state.selection = None;
    state.press = None;
    state.closed_questions.retain(|closed| closed != &id);
    // An answer typed into the question before stays kept for it, beside the words sent now.
    let kept = state.answer_drafts.iter().position(|(item, _)| item == &id);
    let kept = kept.map(|at| state.answer_drafts.remove(at));
    put_on_card(state, &id);
    state.answer_drafts.extend(kept);
    super::overlay::answer_with(state, words);
    true
}

/// Keeps the words in the message box while the shown bot is known to ask but the questions read does
/// not list its question yet, reads at once and reports whether it did. The bot would refuse the
/// words, and there is no question to give them to before that read.
pub(super) fn hold_for_unread_question(state: &mut State) -> bool {
    let sent = super::chat::sent_words(&state.chat_view);
    let ours = crate::state::words_for_shown(state, &sent).is_some_and(|words| !words.is_empty());
    if !ours || !asks_unread(state) {
        return false;
    }
    state.next_poll_at = state.now;
    state.toast = Some(match state.inbox.error.is_some() {
        true => questions_not_read(state),
        false => Toast {
            text: READING_QUESTIONS.to_string(),
            failed: false,
            until: state.now + TOAST_MS,
        },
    });
    true
}

/// Whether the shown bot's page or, before any questions read, the status read names a question the
/// questions read does not list. A page whose own read failed is old and proves nothing.
fn asks_unread(state: &State) -> bool {
    let Some(bot) = state.chat_view.bot.as_ref() else {
        return false;
    };
    let listed = |id: &ItemId| state.inbox.rows.iter().any(|item| &item.id == id);
    let on_page = || {
        crate::state::page_items(state)
            .iter()
            .any(|item| matches!(item, PageItem::Card(card) if !listed(&card.id)))
    };
    let in_status =
        || {
            state.status.rows.rows.iter().any(|row| {
                row.kind == "needs-you" && row.state == "needs-you" && row.bot_id == bot.0
            })
        };
    (!crate::state::page_stale(state) && on_page())
        || (state.inbox.last_ok_at.is_none() && in_status())
}

/// Whether the page is at rest with an empty message box, so a question on it may take the keys.
fn page_is_free(state: &State) -> bool {
    state.zone == Zone::Pane
        && !state.too_small()
        && !state.question_owed
        && state.chat_view.draft.trim().is_empty()
        && state.palette.is_none()
        && state.help.is_none()
        && state.health.is_none()
        && !state.chat_detail
        && state.viewer.is_none()
        && state.rename.is_none()
        && state.file_list.is_none()
        && state.history_search.is_none()
        && state.transcript_search.is_none()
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
    super::overlay::keep_typed_answer(state);
    // The answer in flight for the prompt left behind still lands, so only the prompt goes.
    state.overlay = None;
    state.overlay_view = OverlayView::default();
    state.chat_detail = false;
    // The card takes the keys, so the page is the zone that holds them.
    state.zone = Zone::Pane;
    // The card holds the keys by itself, so opening it on the shown bot leaves the composer as it
    // stood: a draft being written stays in the composer the notice stands in for and draws again
    // once the card closes. A card on another bot takes that bot's own page as it left it.
    let mode = state.chat_view.mode;
    let shown = state
        .chat_view
        .bot
        .as_ref()
        .is_some_and(|shown| shown.0 == bot);
    let effects = super::chat::choose_chat_bot(state, BotId(bot));
    if shown {
        state.chat_view.mode = mode;
    }
    state.closed_questions.retain(|closed| closed != &id);
    put_on_card(state, &id);
    effects
}

/// Opens the prompt on the card of a question of the shown bot and brings the card into view.
fn put_on_card(state: &mut State, id: &ItemId) {
    // What the last answer decided gives way to the question that waits now.
    state.receipt = state
        .receipt
        .take()
        .filter(|receipt| state.chat_view.bot.as_ref().map(|bot| &bot.0) != Some(&receipt.bot));
    super::overlay::open_prompt(state, id, true);
    state.chat_view.scroll_from_bottom = 0;
    if state.overlay.is_some() {
        super::overlay::reveal_card(state);
    }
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
