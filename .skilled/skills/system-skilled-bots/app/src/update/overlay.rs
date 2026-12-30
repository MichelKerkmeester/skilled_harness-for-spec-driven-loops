// ───────────────────────────────────────────────────────────────────
// MODULE: Overlay Actions
// ───────────────────────────────────────────────────────────────────

//! The open card in the reducer: its keys, its words, what leaves the app and what comes back.
//!
//! The card itself decides what a key does. This file hands it the keys, moves the text under it,
//! turns its reply into an effect and tells it what a later read found. The overlay beside the card
//! names the open item for the rest of the app, so both open and close together.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::{BotId, ItemId};
use crate::keys::{Action, Key};
use crate::layout::overlay::card::{card_view, first_row, next_page, words_width};
use crate::model::{parse_utc, GrantTarget, ItemState};
use crate::text::draft::{
    draft_byte, draft_caret, draft_index_at, line_end, line_start, wrap_draft,
};

use super::readline_edit;
use crate::state::card::{
    After, Answer, Arrows, Card, Ended, Enter, Esc, Found, Opening, Part, Reply,
    Scope as CardScope, Shows, Sort, Typed,
};
use crate::state::{
    AnswerCall, AnswerDraft, AnswerError, AnswerOk, ChatMode, Effect, FailKind, Overlay,
    OverlayView, Payload, Phase, Read, ReadError, RunRead, Scope, State, Verb, HOLD_SECONDS,
};

// ───────────────────────────────────────────────────────────────────
// 2. OPENING AND CLOSING
// ───────────────────────────────────────────────────────────────────

/// Opens the card of one listed question and reads the change its run left behind.
///
/// The words an earlier card of the same question kept stand on it again.
pub(super) fn open_question(state: &mut State, id: &ItemId, opening: Opening) -> Vec<Effect> {
    let Some(item) = state.inbox.rows.iter().find(|item| &item.id == id).cloned() else {
        return Vec::new();
    };
    clear_view(state);
    state.overlay_view.on_card = true;
    if state.overlay_view.unsent.as_ref() == Some(id) {
        state.overlay_view.unsent = None;
    }
    let mut effects = Vec::new();
    let sort = state.card_facts(&item).sort;
    if is_question(&sort) && item.state == ItemState::Open {
        // A read that already holds this run is kept, since the measurement takes long.
        let held = state
            .overlay_view
            .run
            .as_ref()
            .is_some_and(|read| read.run_id == id.0 && read.error.is_none());
        if !held {
            state.overlay_view.run = Some(RunRead {
                run_id: id.0.clone(),
                ..RunRead::default()
            });
            effects.push(Effect::FetchRun {
                run_id: id.0.clone(),
            });
        }
    } else if matches!(sort, Sort::Skill { .. }) {
        // The operator may have edited the draft since, so the card asks for its text again.
        state.next_poll_at = state.now;
    }
    let mut kept: Vec<AnswerDraft> = Vec::new();
    let mut at = 0;
    while at < state.answer_drafts.len() {
        if state.answer_drafts[at].item == *id {
            kept.push(state.answer_drafts.remove(at));
        } else {
            at += 1;
        }
    }
    let left = state
        .overlay_view
        .left
        .iter()
        .position(|card| &card.facts().item == id)
        .map(|at| state.overlay_view.left.remove(at));
    let given_words = matches!(opening, Opening::Words(_));
    let restored = left.is_some() && !given_words;
    let mut card = match left.filter(|_| !given_words) {
        // It was left with an answer on its way, so it stands as it was left.
        Some(mut card) => {
            card.update(state.card_facts(&item));
            // No key counts for it before a frame showed it again.
            card.scrolled();
            card
        }
        None => Card::open(state.card_facts(&item), opening),
    };
    if !kept.is_empty() {
        if restored {
            // The card kept through `left` holds its picks already.
        } else if !given_words {
            for draft in &kept {
                card.apply_draft(&draft.question, &draft.text, &draft.note);
            }
        } else {
            // The words sent now go first, and the older ones wait for the next card.
            state.answer_drafts.extend(kept);
        }
    }
    let open = item.state == ItemState::Open;
    state.overlay = Some(Overlay {
        item_id: item.id.clone(),
        options: item.options.clone(),
        item,
        phase: Phase::Idle,
        buffer: String::new(),
        caret: 0,
        rerun: None,
    });
    let landed = state.answered.iter().any(|mark| &mark.id == id);
    let pending = state.pending_answers.contains(id);
    if landed || pending && !restored {
        // An answer from this window is on its way or landed, so this card offers none.
        wait_for_truth(state, &mut card);
    } else if pending {
        // The card says itself that its answer is on its way.
    } else if restored && card.is_closed() && !card.is_over() {
        // Nobody replied in time and the card was left before it was known what arrived.
        read_again(state);
    } else if !open {
        match state.card_ended() {
            Some(ended) => card.end(ended),
            None => wait_for_truth(state, &mut card),
        }
    }
    state.card = Some(card);
    state.overlay_view.top = first_row(state);
    expire(state);
    mirror(state);
    effects
}

/// Whether a card holds a question of a bot, whose answer starts a new run.
fn is_question(sort: &Sort) -> bool {
    matches!(sort, Sort::Ask(_))
}

/// Closes the card, keeping what the operator typed for its item. What was given and what is on
/// its way stay known, because a take back outlives the card.
pub(super) fn close_prompt(state: &mut State) {
    keep_typed_answer(state);
    state.overlay = None;
    state.card = None;
    clear_view(state);
}

/// Starts the view of the card anew and keeps what belongs to no single card.
fn clear_view(state: &mut State) {
    let view = std::mem::take(&mut state.overlay_view);
    state.overlay_view = OverlayView {
        run: view.run,
        sent: view.sent,
        given: view.given,
        unsent: view.unsent,
        left: view.left,
        took_back_at: view.took_back_at,
        read_whole: view.read_whole,
        ..OverlayView::default()
    };
}

/// Closes the card and sends its question to the end of the walk through the ones that wait.
pub(super) fn put_off(state: &mut State) {
    let closed = state.overlay.as_ref().map(|open| open.item_id.clone());
    let later = &mut state.later_questions;
    later.retain(|id| Some(id) != closed.as_ref());
    later.extend(closed);
    rest(state);
}

/// Folds the open card away, or brings the shown bot's folded question back with the same key.
/// Both ways reuse the paths the card already has: the fold is `put_off`, which keeps the words
/// typed into the card for their item and leaves the message box's draft alone, and the way back
/// is `bring_back_folded`, so every guard on a pending answer holds and no card is built here.
pub(super) fn toggle_fold(state: &mut State) -> Vec<Effect> {
    if state.overlay.is_some() {
        put_off(state);
        return Vec::new();
    }
    bring_back_folded(state)
}

/// Folds the open card away for the bots list, exactly as the fold key folds it: nothing is
/// answered, nothing is sent, and the words typed into the card are kept for their item. The way
/// back is the list closing on the same bot, which `bring_back_folded` walks. With no card open
/// it does nothing, so the key that opens the list never also reaches the question.
pub(super) fn fold_for_list(state: &mut State) {
    if state.overlay.is_some() {
        put_off(state);
    }
}

/// Brings the shown bot's newest folded question back, as the fold key does with the same key: it
/// leaves the closed list, opens with nothing chosen and the words it kept, and the page scrolls
/// the card into view. Absent while the shown bot has no folded question that still waits, so
/// choosing another bot in the list leaves the question folded and waiting.
pub(super) fn bring_back_folded(state: &mut State) -> Vec<Effect> {
    let Some(id) = folded_question(state) else {
        return Vec::new();
    };
    // A question opened again rests no more, so it leaves the closed list, as every way back
    // does; the page also scrolls the card into view, as every opener on the page does.
    state.closed_questions.retain(|closed| closed != &id);
    let effects = open_question(state, &id, Opening::Asked);
    state.chat_view.scroll_from_bottom = 0;
    if state.overlay.is_some() {
        reveal_card(state);
    }
    effects
}

/// The shown bot's newest question that was folded away and still waits on an answer, absent
/// while none does. The closed list holds the most recently closed question last, so the walk
/// reads it backwards.
fn folded_question(state: &State) -> Option<ItemId> {
    let shown = state.chat_view.bot.as_ref()?;
    let waiting: Vec<ItemId> = crate::state::waiting_items(state)
        .into_iter()
        .filter(|item| item.bot_id == shown.0)
        .map(|item| item.id.clone())
        .collect();
    state
        .closed_questions
        .iter()
        .rev()
        .find(|id| waiting.contains(*id))
        .cloned()
}

/// Closes the card for good until the operator opens it again. The question rests in the talk.
/// While its answer is on the way the other questions of the bot rest too, because the next one
/// would open in its place.
fn rest(state: &mut State) {
    let closed = state.overlay.as_ref().map(|open| open.item_id.clone());
    let sending = state
        .overlay
        .as_ref()
        .filter(|open| state.pending_answers.contains(&open.item_id))
        .map(|open| open.item.bot_id.clone());
    if let Some(bot) = sending {
        super::lists::rest_waiting(state, &bot);
    }
    // The newest one goes to the end, which is where the walk through the questions puts it.
    state
        .closed_questions
        .retain(|id| Some(id) != closed.as_ref());
    state.closed_questions.extend(closed);
    close_prompt(state);
}

/// Gives the keys to the message box. The card of a question that came by itself gives way to it,
/// so a sentence begun for something else never answers the question.
fn to_message_box(state: &mut State) {
    rest(state);
    // The message box takes the keys where the operator sees them, so the list closes over it.
    crate::state::close_list(state);
    state.chat_view.mode = ChatMode::Typing;
}

/// Gives the open question the words the message box sent. They stand on the line of the answer
/// that takes words, or they choose the reply they name. Nothing is sent, and the words stay in
/// the message box until the answer leaves.
pub(super) fn answer_with(state: &mut State, words: &str) {
    let Some(open) = state.overlay.as_ref() else {
        return;
    };
    if state.card.as_ref().is_none_or(Card::is_closed) {
        return;
    }
    // On a batch card the words land on the shown tab only, and no pick of another tab moves.
    // The review shows no tab to take them, so they stay in the message box where they were
    // written and the card stands as it was restored, picks and all.
    if state
        .card
        .as_ref()
        .is_some_and(|card| card.is_batch() && card.on_review())
    {
        return;
    }
    if state.card.as_ref().is_some_and(|card| card.is_batch()) {
        let named = state.card.as_ref().and_then(|card| {
            card.current_ask().and_then(|ask| {
                if ask.replies.is_empty() {
                    None
                } else {
                    named_reply(&ask.replies, words)
                }
            })
        });
        if let Some(card) = state.card.as_mut() {
            card.receive_words(words, named);
        }
        state.overlay_view.words = Some(words.to_string());
        mirror(state);
        return;
    }
    let facts = state.card_facts(&open.item);
    let named = match &facts.sort {
        Sort::Ask(ask) if !ask.replies.is_empty() => named_reply(&open.options, words),
        _ => None,
    };
    let mut card = Card::open(facts.clone(), Opening::Words(words.to_string()));
    if let Some(number) = named {
        card = Card::open(facts, Opening::Asked);
        card.choose(number);
    } else if !card.words_open() {
        // This card takes no words of its own, so they wait where they were written.
        state.card = Some(Card::open(facts, Opening::Draft));
        mirror(state);
        return;
    }
    state.card = Some(card);
    state.overlay_view.words = Some(words.to_string());
    mirror(state);
}

/// The number of the reply whose text or number these words are, in any letter case. The text comes
/// first, because a reply can be a number too.
fn named_reply(options: &[String], words: &str) -> Option<usize> {
    let said = words.trim().to_lowercase();
    options
        .iter()
        .position(|option| option.trim().to_lowercase() == said)
        .map(|at| at + 1)
        .or_else(|| said.parse().ok())
        .filter(|number| (1..=options.len()).contains(number))
}

/// Keeps what was typed into the open card for its item and puts the card away, before the prompt
/// closes or gives way to another, so no words are lost. An answer still out carries its own text,
/// words of a question that is over have nowhere to go and words the message box still holds stand
/// there once.
pub(super) fn keep_typed_answer(state: &mut State) {
    let Some(card) = state.card.take() else {
        return;
    };
    let Some(open) = state.overlay.as_ref() else {
        return;
    };
    let sent = state.overlay_view.sent.iter_mut();
    if let Some(sent) = sent
        .filter(|sent| sent.call.id == open.item_id)
        .find(|_| !card.is_over())
    {
        // Its answer may still fail. Then it opens again as it stands now.
        if !state.pending_answers.contains(&sent.call.id) {
            sent.unsure = state
                .overlay_view
                .waits_after
                .or(Some(state.inbox.generation));
        }
        keep_left(&mut state.overlay_view, card);
        return;
    }
    if card.is_over() {
        return;
    }
    // Every tab keeps its own words and note, keyed by its question. Words the message box
    // still holds stand there once, so the shown tab draft is skipped for them.
    let in_box = state.overlay_view.words.clone();
    let current = card
        .current_question()
        .map(|question| question.id)
        .unwrap_or_default();
    let id = open.item_id.clone();
    for (question, words, note) in card.drafts() {
        if question == current && in_box.as_deref() == Some(words.as_str()) {
            continue;
        }
        stash_answer_draft_for(state, id.clone(), question, words, note);
    }
}

/// Keeps a card that was left, one for each question.
fn keep_left(view: &mut OverlayView, card: Card) {
    let id = card.facts().item.clone();
    view.left.retain(|left| left.facts().item != id);
    view.left.push(card);
}

/// Keeps a typed answer for the item it was written for, so a card that closed and an answer the
/// CLI refused both leave the words where opening the item again finds them. An earlier draft for
/// the item goes first, because the newest words are the line the operator typed last.
pub(super) fn stash_answer_draft(state: &mut State, id: ItemId, text: String) {
    stash_answer_draft_for(state, id, "q1".to_string(), text, String::new());
}

/// Keeps a typed answer for one question of one item. A later draft for the same question goes
/// first, because the newest words are the line the operator typed last.
pub(super) fn stash_answer_draft_for(
    state: &mut State,
    id: ItemId,
    question: String,
    text: String,
    note: String,
) {
    state
        .answer_drafts
        .retain(|draft| !(draft.item == id && draft.question == question));
    state.answer_drafts.push(AnswerDraft {
        item: id,
        question,
        text,
        note,
    });
}

// ───────────────────────────────────────────────────────────────────
// 3. KEYS
// ───────────────────────────────────────────────────────────────────

/// The open card's own actions, the answer flow.
pub fn on_overlay_action(state: &mut State, action: Action) -> Vec<Effect> {
    overlay_action(state, action, false)
}

/// A click on the send button. It sends the words of the open line at once, while a key shows
/// them on the send line first.
pub(super) fn click_send(state: &mut State) -> Vec<Effect> {
    overlay_action(state, Action::CardEnter, true)
}

fn overlay_action(state: &mut State, action: Action, clicked_send: bool) -> Vec<Effect> {
    if action == Action::Close {
        close_prompt(state);
        return Vec::new();
    }
    expire(state);
    let now = state.now;
    let Some(card) = state.card.as_mut() else {
        return Vec::new();
    };
    let mut effects = Vec::new();
    let before = card.chosen();
    match action {
        Action::CardEnter => {
            let unread = card.unread();
            // Asked before the key, which can open the file names and so another text.
            let next = next_page(state);
            let Some(card) = state.card.as_mut() else {
                return Vec::new();
            };
            let enter = if clicked_send {
                card.press_send()
            } else {
                card.press_enter()
            };
            match enter {
                Enter::Nothing => card.stirred(now),
                Enter::ReadOn => read_on(state, unread, next),
                Enter::Choose(_) => {}
                Enter::ConfirmWords => {}
                Enter::Advance => {}
                Enter::FinishNote => {}
                Enter::Send(reply) => effects = send(state, reply),
            }
        }
        Action::CardEsc => {
            let guest = card.is_guest();
            match card.press_esc() {
                Esc::Change => {}
                Esc::Fold => to_first_row(state),
                Esc::Later | Esc::Close => {
                    put_off(state);
                    if guest {
                        // The question came by itself, so this key does what it does without one.
                        crate::state::close_list(state);
                        state.chat_view.mode = ChatMode::Main;
                    }
                    return Vec::new();
                }
            }
        }
        Action::OpenAll => {
            card.toggle_evidence();
            to_first_row(state);
        }
        Action::NextQuestionTab => {
            card.next_tab();
        }
        Action::PrevQuestionTab => {
            card.prev_tab();
        }
        Action::ToggleNote => {
            card.toggle_note();
        }
        Action::Pick(number) => {
            if let Some(digit) = char::from_digit(u32::from(number), 10) {
                return type_char(state, digit);
            }
        }
        Action::TypeChar(c) => return type_char(state, c),
        Action::MoveUp | Action::MoveDown => {
            let down = action == Action::MoveDown;
            match card.arrows() {
                Arrows::Nothing => card.stirred(now),
                Arrows::Choose => {
                    card.step(down);
                }
                Arrows::Scroll => {
                    scroll_question(state, !down, 1);
                }
                Arrows::Words => walk_words(state, down),
            }
        }
        Action::PageUp | Action::PageDown => page(state, action == Action::PageDown),
        Action::CaretLeft | Action::CaretRight if !card.words_open() && !card.editing_note() => {
            let right = action == Action::CaretRight;
            // A permission is never a card of several questions, so it keeps these for its end.
            let moved = match card.is_batch() {
                true => card.side_tab(right),
                false => card.move_end(right),
            };
            if !moved {
                card.stirred(now);
            }
        }
        _ if card.words_open() || card.editing_note() => edit_words(state, &action),
        _ => {}
    }
    show_command(state, before);
    mirror(state);
    effects
}

/// Types one character. Where it belongs into the message box the card gives way first.
fn type_char(state: &mut State, c: char) -> Vec<Effect> {
    let now = state.now;
    let Some(card) = state.card.as_mut() else {
        return Vec::new();
    };
    // A line break is a key of its own and no letter, so it never opens a line or leaves the card.
    if c == '\n' {
        if card.words_open() {
            card.paste("\n");
        } else {
            card.stirred(now);
        }
        mirror(state);
        return Vec::new();
    }
    let before = card.chosen();
    if card.typed(c, now) == Typed::MessageBox {
        to_message_box(state);
        // The key does there what it does without a card, the ones that open a list among them.
        return super::on_key(state, Key::Char(c));
    }
    show_command(state, before);
    mirror(state);
    Vec::new()
}

/// Edits the words at their caret as a shell edits its line.
fn edit_words(state: &mut State, action: &Action) {
    let Some(card) = state.card.as_mut() else {
        return;
    };
    let mut words = card.active_words().to_string();
    let mut caret = card.active_caret();
    match action {
        Action::DeleteChar => {
            if caret == 0 {
                return;
            }
            words.replace_range(draft_byte(&words, caret - 1)..draft_byte(&words, caret), "");
            caret -= 1;
        }
        Action::CaretLeft => caret = caret.saturating_sub(1),
        Action::CaretRight => caret += 1,
        Action::CaretHome => caret = line_start(&words, caret),
        Action::CaretEnd => caret = line_end(&words, caret),
        _ => {
            readline_edit(
                &mut words,
                &mut caret,
                &mut state.overlay_view.killed,
                action,
            );
        }
    }
    card.set_active_words(words, caret);
}

/// Moves the caret one drawn row up or down. Past the first or the last row the arrow leaves the
/// line: nothing stays chosen, the words are kept, and the highlight stands on the neighbour.
fn walk_words(state: &mut State, down: bool) {
    let width = words_width(state);
    let Some(card) = state.card.as_mut() else {
        return;
    };
    let editing = card.editing_note();
    let words = card.active_words().to_string();
    let (row, column) = draft_caret(&words, width, card.active_caret());
    let last = wrap_draft(&words, width).len().saturating_sub(1);
    let next = match down {
        true if row < last => row + 1,
        false if row > 0 => row - 1,
        _ => {
            if editing {
                card.toggle_note();
            } else {
                card.leave_words(down);
            }
            return;
        }
    };
    let caret = draft_index_at(&words, width, next, column);
    card.set_active_words(words, caret);
}

/// Shows the text from its first row, after it was opened or folded.
fn to_first_row(state: &mut State) {
    state.overlay_view.top = 0;
    state.overlay_view.names_open = false;
}

/// Brings the command back once a yes to it was chosen while no row of it is on the screen, because
/// the last line then says that exactly this is run. What was read stays read.
fn show_command(state: &mut State, before: Option<Answer>) {
    let chosen = state.card.as_ref().and_then(Card::chosen);
    if chosen == before || !matches!(chosen, Some(Answer::Yes | Answer::Standing)) {
        return;
    }
    if let Some(row) = card_view(state).and_then(|view| view.command_at) {
        state.overlay_view.top = row;
    }
}

/// Shows the next rows of what is still unread. The names under a command are a text of their own,
/// so their first page comes before the next one.
fn read_on(state: &mut State, unread: Option<Part>, next: usize) {
    let below_action = state.card.as_ref().is_some_and(|card| {
        !card.is_opened()
            && matches!(&card.facts().sort, Sort::Ask(ask) if ask.shows != Shows::Nothing)
    });
    if unread == Some(Part::Change) && below_action && !state.overlay_view.names_open {
        state.overlay_view.top = 0;
        state.overlay_view.names_open = true;
        // Without room for two texts the names stand under the command in one, whose first page is
        // on the screen already.
        if let Some(row) = card_view(state).and_then(|view| view.names_at) {
            state.overlay_view.top = row;
        }
        return;
    }
    state.overlay_view.top = next;
}

/// Shows the next or the last page of the text, one row after the ones on the screen, so paging
/// draws each row.
fn page(state: &mut State, down: bool) {
    let Some(scroll) = card_view(state).map(|view| view.scroll) else {
        return;
    };
    let step = match down {
        true => scroll.next.saturating_sub(scroll.view.start),
        false => scroll.view.end.saturating_sub(scroll.view.start),
    };
    scroll_question(state, !down, step.max(1));
}

/// Moves the text of the open card by `step` rows, and reports whether it had any left that way.
pub(super) fn scroll_question(state: &mut State, up: bool, step: usize) -> bool {
    let Some(scroll) = card_view(state).map(|view| view.scroll) else {
        return false;
    };
    let start = scroll.view.start;
    let more = scroll.moves
        && if up {
            start > 0
        } else {
            scroll.view.end < scroll.of
        };
    if more {
        // The rule over the first name is never a first row, so one step up passes it as well.
        let step = match card_view(state).and_then(|view| view.names_at) {
            Some(names) if up && start == names => step.max(2),
            _ => step,
        };
        state.overlay_view.top = match up {
            true => start.saturating_sub(step),
            false => start + step,
        };
        if let Some(card) = state.card.as_mut() {
            card.scrolled();
        }
    }
    more
}

/// A click on an answer of a question on the page. It opens the question first when another one or
/// none is open. It chooses and never sends.
pub(super) fn click_answer(state: &mut State, id: ItemId, number: usize) -> Vec<Effect> {
    let mut effects = Vec::new();
    if state.overlay.as_ref().map(|open| &open.item_id) != Some(&id) || state.card.is_none() {
        // A search or a list open over the message box would keep taking the keys.
        super::chat::close_chat_lines(state);
        effects = super::lists::open_card(state, id);
    }
    expire(state);
    let repeats = state.press_held;
    if let Some(card) = state.card.as_mut() {
        let before = card.chosen();
        card.click(number, repeats);
        show_command(state, before);
    }
    mirror(state);
    effects
}

/// A click on a tab of a batch card opens that tab and sends nothing.
pub(super) fn click_tab(state: &mut State, tab: usize) -> Vec<Effect> {
    expire(state);
    let repeats = state.press_held;
    if let Some(card) = state.card.as_mut() {
        card.click_tab(tab, repeats);
    }
    mirror(state);
    Vec::new()
}

/// Puts a pasted text into the words. It never chooses an answer and never sends. A card that
/// opened by itself gives way, and the message box takes the text.
pub(super) fn overlay_on_paste(state: &mut State, text: &str) {
    expire(state);
    let Some(card) = state.card.as_mut() else {
        return;
    };
    if card.paste(text) == Typed::MessageBox {
        to_message_box(state);
        return;
    }
    mirror(state);
}

/// Keeps the overlay beside the card in step with it, because the key table and the page read
/// there whether words are typed, an answer is out or none is taken.
fn mirror(state: &mut State) {
    let (Some(card), Some(overlay)) = (state.card.as_ref(), state.overlay.as_mut()) else {
        return;
    };
    overlay.phase = if state.pending_answers.contains(&overlay.item_id) {
        Phase::Sending
    } else if card.is_closed() {
        Phase::Gone
    } else if card.words_open() || card.editing_note() {
        Phase::Typing
    } else {
        Phase::Idle
    };
    overlay.buffer = card.active_words().to_string();
    overlay.caret = card.active_caret();
}

// ───────────────────────────────────────────────────────────────────
// 4. SENDING
// ───────────────────────────────────────────────────────────────────

/// Turns what the card sends into its effect.
fn send(state: &mut State, reply: Reply) -> Vec<Effect> {
    let Some(item) = state.overlay.as_ref().map(|open| open.item.clone()) else {
        return Vec::new();
    };
    // The words of the message box leave it with the answer and stay in its history.
    if state.overlay_view.words.take().is_some() {
        let sent = super::chat::sent_words(&state.chat_view);
        super::chat::take_sent_draft(state, &sent);
    }
    let bot = BotId(item.bot_id.clone());
    match reply {
        // The notice closes once the bot was really switched on, see `on_card_verb`.
        Reply::SwitchOn => super::answers::send_verb(state, Verb::Enable, bot),
        Reply::GoOn => super::answers::send_verb(state, Verb::Resume, bot),
        Reply::Batch { text, answers } => {
            // The card holds a reply as drawn, and the bot gets the label it offered, read from
            // the payload question at the chosen index.
            let indexes = state
                .card
                .as_ref()
                .map_or_else(Vec::new, |card| card.batch_reply_indexes());
            let answers: Vec<_> = answers
                .into_iter()
                .enumerate()
                .map(|(at, mut answer)| {
                    if let Some(Some(reply)) = indexes.get(at) {
                        if let Some(raw) = item
                            .questions
                            .get(at)
                            .and_then(|question| question.options.as_ref())
                            .and_then(|options| options.get(*reply))
                        {
                            answer.text.clone_from(&raw.label);
                            answer.selected = vec![raw.label.clone()];
                        }
                    }
                    answer
                })
                .collect();
            let call = AnswerCall {
                id: item.id.clone(),
                text,
                answers,
                scope: None,
                hold: Some(HOLD_SECONDS),
                target: None,
                shown: None,
            };
            send_call(state, call, item.bot_id)
        }
        Reply::Answer { text, scope, shown } => {
            let chosen = state.card.as_ref().and_then(Card::chosen);
            let call = AnswerCall {
                id: item.id.clone(),
                answers: Vec::new(),
                // The card holds a reply as it is drawn, and the bot gets the one it offered.
                text: match chosen {
                    Some(Answer::Reply(at)) => item.options.get(at).cloned().unwrap_or(text),
                    _ => text,
                },
                target: match &scope {
                    CardScope::Always {
                        target: Some(_), ..
                    } => item
                        .facts
                        .standing
                        .as_ref()
                        .and_then(|standing| standing.target.as_ref())
                        .map(GrantTarget::named),
                    _ => None,
                },
                scope: match scope {
                    CardScope::Plain => None,
                    CardScope::Once => Some(Scope::Once),
                    CardScope::Deny => Some(Scope::Deny),
                    CardScope::Always { hours, .. } => Some(Scope::Always(hours)),
                },
                // Only an answer to a bot starts a run that can wait. A proposal takes effect at
                // once.
                hold: state
                    .card
                    .as_ref()
                    .is_some_and(|card| is_question(&card.facts().sort))
                    .then_some(HOLD_SECONDS),
                shown,
            };
            send_call(state, call, item.bot_id)
        }
    }
}

/// Says yes to a question and lets its bot ask nothing for `hours`. The question stays closed while
/// the answer is on its way, and one that fails is named like any other answer that did not leave.
pub(super) fn send_pass(state: &mut State, id: ItemId, hours: u32) -> Vec<Effect> {
    let item = state.inbox.rows.iter().find(|item| item.id == id);
    let Some(bot) = item.map(|item| item.bot_id.clone()) else {
        return Vec::new();
    };
    if state.pending_answers.contains(&id) {
        return Vec::new();
    }
    state.closed_questions.retain(|closed| closed != &id);
    state.closed_questions.push(id.clone());
    let call = AnswerCall {
        id,
        text: "yes".to_string(),
        answers: Vec::new(),
        scope: Some(Scope::Bypass(hours)),
        hold: Some(HOLD_SECONDS),
        target: None,
        shown: None,
    };
    send_call(state, call, bot)
}

fn send_call(state: &mut State, call: AnswerCall, bot: String) -> Vec<Effect> {
    state.pending_answers.push(call.id.clone());
    // The card can be left before the reply lands, and no other question may take its place then.
    // The answered one waits no more by now, so its card still comes back when the answer fails.
    super::lists::rest_waiting(state, &bot);
    state.note_sent(&call, bot);
    vec![Effect::SendAnswer(call)]
}

/// The verb a notice sent came back. A landed one closes the notice, and a refused one leaves it
/// open and says why.
pub(super) fn on_card_verb(
    state: &mut State,
    verb: Verb,
    bot: &BotId,
    outcome: &Result<AnswerOk, AnswerError>,
) -> Vec<Effect> {
    let Some(open) = state
        .overlay
        .as_ref()
        .filter(|open| open.item.bot_id == bot.0)
    else {
        return Vec::new();
    };
    let id = open.item_id.clone();
    let Some(card) = state.card.as_mut() else {
        return Vec::new();
    };
    let sent = match verb {
        Verb::Enable => Answer::SwitchOn,
        Verb::Resume => Answer::GoOn,
        _ => return Vec::new(),
    };
    if card.chosen() != Some(sent) || !card.is_closed() || state.pending_answers.contains(&id) {
        return Vec::new();
    }
    let effects = match outcome {
        Ok(_) => {
            let call = AnswerCall {
                id,
                text: "dismiss".to_string(),
                answers: Vec::new(),
                scope: None,
                hold: None,
                target: None,
                shown: None,
            };
            send_call(state, call, bot.0.clone())
        }
        Err(error) => {
            card.refused("", None, &sentence(error).1);
            Vec::new()
        }
    };
    mirror(state);
    effects
}

// ───────────────────────────────────────────────────────────────────
// 5. WHAT COMES BACK
// ───────────────────────────────────────────────────────────────────

/// Moves the card on the reply it was waiting for. An answer that landed closes it. One that failed
/// after its card was left is named, so the operator finds the way back to it.
pub fn overlay_on_answered(
    state: &mut State,
    id: &ItemId,
    outcome: &Result<AnswerOk, AnswerError>,
) {
    let open = state.overlay.as_ref().map(|open| &open.item_id) == Some(id);
    let on_screen = open && state.card.is_some();
    let Err(error) = outcome else {
        let view = &mut state.overlay_view;
        view.unsent = view.unsent.take().filter(|left| left != id);
        view.left.retain(|card| &card.facts().item != id);
        if on_screen {
            state.overlay = None;
            state.card = None;
            clear_view(state);
        }
        return;
    };
    let no_reply = error.rerun.is_some() || error.kind == FailKind::Timeout;
    if !no_reply {
        // A refused answer did not land, so nothing is left to look for.
        state.forget_sent(id);
    }
    if !on_screen {
        if let Some(card) = state
            .overlay_view
            .left
            .iter_mut()
            .find(|card| &card.facts().item == id)
        {
            fail(card, error, no_reply);
        }
        if no_reply {
            // Whether it arrived is not known yet, so nothing calls it unsent before a read does.
            let out = state.inbox.generation;
            let sent = state.overlay_view.sent.iter_mut();
            sent.filter(|sent| &sent.call.id == id)
                .for_each(|sent| sent.unsure = Some(out));
            state.next_poll_at = state.now;
        } else {
            state.overlay_view.unsent = Some(id.clone());
        }
        return;
    }
    let again = state
        .card
        .as_mut()
        .is_some_and(|card| fail(card, error, no_reply));
    if let Some(open) = state.overlay.as_mut() {
        open.rerun = error.rerun.clone();
    }
    if again {
        read_again(state);
    }
    mirror(state);
}

/// Tells a card that its answer failed, and reports whether the question must be read again.
fn fail(card: &mut Card, error: &AnswerError, no_reply: bool) -> bool {
    if no_reply {
        card.timed_out();
        return true;
    }
    let code = error.refusal.clone().unwrap_or_default();
    let (detail, words) = sentence(error);
    let again = card.refused(&code, detail.as_deref(), &words) == After::ReadAgain;
    if code == "item-withdrawn" {
        // The line names the cause as its first word, where the runtime gave one.
        card.end(Ended::Withdrawn(detail));
    }
    again
}

/// What stands behind the code word of a refusal: its first word and the whole as a sentence of
/// its own. A call that never ran has none.
fn sentence(error: &AnswerError) -> (Option<String>, String) {
    if !matches!(error.kind, FailKind::Exit(_)) {
        return (None, String::new());
    }
    let line = error.line.trim();
    let line = line.strip_prefix("bots:").unwrap_or(line).trim_start();
    let rest = match error.refusal.as_deref() {
        Some(code) => line.strip_prefix(code).unwrap_or(line),
        None => line,
    };
    let rest = rest.trim_start_matches(':').trim();
    let first = rest
        .split_whitespace()
        .next()
        .map(|word| word.trim_matches([',', '.', ':']).to_string());
    let mut letters = crate::text::printable(rest).chars().collect::<Vec<_>>();
    if let Some(letter) = letters.first_mut() {
        letter.make_ascii_uppercase();
    }
    let mut words: String = letters.into_iter().collect();
    if !words.is_empty() && !words.ends_with(['.', '!', '?']) {
        words.push('.');
    }
    (first, words)
}

/// Reads the question again at the next tick, and notes which reads are too old to say anything.
fn read_again(state: &mut State) {
    state.next_poll_at = state.now;
    state.overlay_view.waits_after = Some(state.inbox.generation);
}

/// Shows that the truth about an answer is being looked up, and offers nothing meanwhile.
fn wait_for_truth(state: &mut State, card: &mut Card) {
    card.refused("item-answered-differently", None, "");
    read_again(state);
}

/// Ends the card of a question whose time ran out, so no key answers it any more. An answer on its
/// way still says how it ended.
fn expire(state: &mut State) {
    let Some(open) = state.overlay.as_ref() else {
        return;
    };
    let late = parse_utc(&open.item.expires_at).is_some_and(|until| until <= state.now);
    if !late || state.pending_answers.contains(&open.item_id) {
        return;
    }
    if let Some(card) = state.card.as_mut().filter(|card| !card.is_closed()) {
        card.end(Ended::Expired);
        mirror(state);
    }
}

/// Lets the time pass for the open card, so a question that ran out says so without a key.
pub(super) fn card_tick(state: &mut State) {
    expire(state);
}

/// Brings the open card in line with the newest read: the words of its question, how many wait and
/// whether it still takes an answer.
pub fn reconcile_overlay(state: &mut State) {
    settle_left(state);
    let Some(id) = state.overlay.as_ref().map(|open| open.item_id.clone()) else {
        return;
    };
    let Some(mut card) = state.card.take() else {
        return;
    };
    settle(state, &id, &mut card);
    // An answer that was found to have landed closed the card.
    if state.overlay.is_some() {
        state.card = Some(card);
        expire(state);
        mirror(state);
    }
}

/// Looks what became of the answers nobody replied to after their cards were left. A question that
/// is still open got none of them, so its bot is named and its card opens again as it was left.
fn settle_left(state: &mut State) {
    if state.inbox.error.is_some() || state.inbox.in_flight {
        return;
    }
    let open = state.overlay.as_ref().map(|open| open.item_id.clone());
    let read = state.inbox.generation;
    let known: Vec<ItemId> = state
        .overlay_view
        .sent
        .iter()
        .filter(|sent| sent.unsure.is_some_and(|out| read > out))
        .map(|sent| sent.call.id.clone())
        .filter(|id| Some(id) != open.as_ref())
        .collect();
    for id in known {
        let still_open = state
            .inbox
            .rows
            .iter()
            .any(|item| item.id == id && item.state == ItemState::Open);
        state.forget_sent(&id);
        let left = &mut state.overlay_view.left;
        if !still_open {
            left.retain(|card| card.facts().item != id);
            continue;
        }
        if let Some(card) = left.iter_mut().find(|card| card.facts().item == id) {
            card.found(Found::StillOpen);
        }
        state.overlay_view.unsent = Some(id);
    }
}

fn settle(state: &mut State, id: &ItemId, card: &mut Card) {
    if card.is_over() || state.pending_answers.contains(id) {
        return;
    }
    let waits = state.overlay_view.waits_after;
    let fresh = !state.inbox.in_flight
        && waits.is_none_or(|generation| state.inbox.generation > generation);
    if state.inbox.error.is_some() {
        if waits.is_some() && fresh {
            card.found(Found::Unreadable);
        }
        return;
    }
    let row = state
        .inbox
        .rows
        .iter()
        .find(|item| &item.id == id && item.state == ItemState::Open)
        .filter(|_| !state.answered.iter().any(|mark| &mark.id == id))
        .cloned();
    let sent = state
        .overlay_view
        .sent
        .iter()
        .find(|sent| &sent.call.id == id)
        .cloned();
    if let Some(item) = row {
        let facts = state.card_facts(&item);
        if let Some(open) = state.overlay.as_mut() {
            open.options.clone_from(&item.options);
            open.item = item;
        }
        if waits.is_some() && fresh {
            state.overlay_view.waits_after = None;
            match sent {
                Some(_) => {
                    state.forget_sent(id);
                    card.update(facts);
                    card.found(Found::StillOpen);
                }
                // Nothing was sent from here, so the question starts anew with the words kept.
                None if card.is_closed() => {
                    let words = card.words().to_string();
                    *card = Card::open(facts, Opening::Asked);
                    card.keep_words(&words);
                }
                None => card.update(facts),
            }
        } else {
            let text = card.facts().text.clone();
            card.update(facts);
            // Another text is read from its first row again.
            if card.facts().text != text {
                state.overlay_view.top = 0;
                state.overlay_view.names_open = false;
            }
        }
        return;
    }
    if waits.is_some() && !fresh {
        return;
    }
    if let (Some(sent), Some(answer)) = (&sent, state.card_answer()) {
        let same = answer.text == sent.call.text
            && scope_word(sent.call.scope) == answer.scope.as_deref().unwrap_or("once");
        // A permission can give an answer meanwhile, and that one is not the operator's.
        if same && answer.grant_id.is_none() {
            let call = sent.call.clone();
            super::answers::on_answered(
                state,
                call.id,
                call.text,
                call.scope.unwrap_or(Scope::Once),
                Ok(AnswerOk { warning: None }),
            );
            state.overlay = None;
            clear_view(state);
            return;
        }
    }
    match state.card_ended() {
        Some(ended) => {
            state.forget_sent(id);
            card.end(ended);
        }
        // The question is gone and nothing says how yet, so the card offers no answer until a
        // read does.
        None if !card.is_closed() => wait_for_truth(state, card),
        None => {}
    }
}

/// The scope the runtime stores for an answer. A permission stores its own answer as `once`.
fn scope_word(scope: Option<Scope>) -> &'static str {
    match scope {
        Some(Scope::Deny) => "deny",
        _ => "once",
    }
}

/// Asks once more for a change that could not be read, after a newer read of the questions. The run
/// that asked writes its record after its question, so the first read can come too early.
///
/// The card keeps saying that the change could not be read until a reply does better, because
/// anything else would take a choice away at each read.
pub(super) fn read_change_again(state: &mut State) -> Vec<Effect> {
    let Some(open) = state.overlay.as_ref() else {
        return Vec::new();
    };
    let waits = state.card.as_ref().is_some_and(|card| !card.is_over());
    let view = &mut state.overlay_view;
    let failed = view.run.as_ref().is_some_and(|read| {
        read.run_id == open.item_id.0 && read.detail.is_none() && read.error.is_some()
    });
    if !waits || !failed || view.change_asked {
        return Vec::new();
    }
    view.change_asked = true;
    vec![Effect::FetchRun {
        run_id: open.item_id.0.clone(),
    }]
}

/// Takes the detail of the run that asked, which holds the change it left behind. A reply for
/// another run is dropped.
pub(super) fn card_run_shown(state: &mut State, run_id: &str, outcome: &Result<Read, ReadError>) {
    let Some(read) = state
        .overlay_view
        .run
        .as_mut()
        .filter(|read| read.run_id == run_id)
    else {
        return;
    };
    state.overlay_view.change_asked = false;
    let mut first = false;
    match outcome {
        Ok(Read {
            payload: Payload::Run(detail),
            ..
        }) => {
            first = read.detail.is_none();
            read.detail = Some((**detail).clone());
            read.error = None;
        }
        Ok(_) => {}
        Err(error) => read.error = Some(error.line.clone()),
    }
    let Some(item) = state
        .overlay
        .as_ref()
        .filter(|open| open.item_id.0 == run_id)
        .map(|open| open.item.clone())
    else {
        return;
    };
    let facts = state.card_facts(&item);
    if let Some(card) = state.card.as_mut() {
        card.update(facts);
        // The record of the run is there now, so the next read of the questions names the place.
        // Only the first reply asks for it, so a place that never comes starts no loop.
        if first && card.lacks_place() {
            state.next_poll_at = state.now;
        }
    }
    mirror(state);
}

// ───────────────────────────────────────────────────────────────────
// 6. THE PLACE ON THE PAGE
// ───────────────────────────────────────────────────────────────────

/// Moves the page so its transcript window ends on the open prompt's card, the least it takes to
/// draw the whole card the window can hold.
pub(super) fn reveal_card(state: &mut State) {
    // Another width wraps the text anew, so it is read from its first row again.
    if state.overlay_view.cols != state.size.cols {
        if state.overlay_view.cols != 0 {
            state.overlay_view.top = 0;
            state.overlay_view.names_open = false;
            // No key reads past the first row of the new wrap before a frame showed it. A choice
            // that stood on the screen may still leave.
            if let Some(card) = state.card.as_mut().filter(|card| card.chosen().is_none()) {
                card.scrolled();
            }
        }
        state.overlay_view.cols = state.size.cols;
    }
    if let Some(scroll) = crate::layout::chat::card_scroll(state) {
        let most = crate::layout::chat::chat_max_scroll(state);
        state.chat_view.scroll_from_bottom = scroll.min(most);
    }
    state.overlay_view.revealed_at = Some(state.chat_view.scroll_from_bottom);
}

/// Places the open question again in a window of another size. A chosen yes keeps its command on
/// the screen, since the rows it had can be gone.
pub(super) fn resize_question(state: &mut State) {
    place_question(state);
    show_command(state, None);
}

/// Places the open question again after the page around it changed.
pub(super) fn place_question(state: &mut State) {
    reveal_card(state);
}

/// Whether the page still stands where it last moved to show the open card, so the operator has
/// not scrolled away from it since.
pub(super) fn follows_card(state: &State) -> bool {
    crate::layout::chat::page_holds_card(state)
        && state.overlay_view.revealed_at == Some(state.chat_view.scroll_from_bottom)
}
