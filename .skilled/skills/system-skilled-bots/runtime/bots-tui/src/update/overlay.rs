// ───────────────────────────────────────────────────────────────────
// MODULE: Overlay Actions
// ───────────────────────────────────────────────────────────────────

//! The answer panel's actions in the reducer: moving, picking, confirming and pasting.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::ItemId;
use crate::keys::Action;
use crate::layout::overlay::ListLayout;
use crate::model::ItemState;
use crate::text::draft::draft_byte;

use super::readline_edit;
use crate::layout::chat::{asked_part, card_shows, chosen_part, question_page, read_on, reading};
use crate::state::{
    confirming_bypass, list_rows, AnswerError, AnswerOk, Effect, ListRow, Overlay, OverlayView,
    Phase, Scope, State, BYPASS_HOURS, GRANT_HOURS,
};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The overlay's own actions, the answer flow.
pub fn on_overlay_action(state: &mut State, action: Action) -> Vec<Effect> {
    match action {
        Action::Close => {
            // The answer in flight still lands, so the pending list is left alone.
            keep_typed_answer(state);
            state.overlay = None;
            state.overlay_view = OverlayView::default();
            Vec::new()
        }
        _ => {
            // The card's lines are measured on the page while the prompt is still in the state,
            // because the page draws the card from it.
            let on_card = state.overlay.is_some() && state.overlay_view.on_card;
            let mut lead = std::mem::take(&mut state.overlay_view.lead);
            let shortcut = match action {
                Action::ApproveOnce => Some('y'),
                Action::Deny => Some('n'),
                Action::Pick(k) => char::from_digit(u32::from(k), 10),
                _ => None,
            };
            if let Some(key) = shortcut {
                lead.push(key);
                state.overlay_view.lead.clone_from(&lead);
            }
            let ask_on_card = on_card && card_shows(state, None, false);
            let cursor_on_card = on_card && card_shows(state, state.overlay_view.cursor, false);
            let confirm_on_card = on_card && card_shows(state, None, true);
            // The reply the arming Enter would take: the cursor's row, and nothing while the
            // cursor rests on no row, so a fresh card arms nothing.
            let arm_row = state.overlay_view.cursor;
            let arm_row_on_card = on_card && card_shows(state, arm_row, false);
            // What the drawn frames showed, which decides whether an answer may leave. Keys that
            // arrive together are all handled before the next frame, so where the page stands now
            // says nothing about what the operator read.
            let seen = match on_card {
                true => reading(state),
                false => Default::default(),
            };
            // A question read to its end keeps its end in view when the answers take more rows.
            let ends = seen.question && asked_part(state).is_some_and(|part| part.end == part.of);
            // The page is paged with the prompt still in the state, so the card is measured at
            // the size it draws and the page can scroll up to its ask.
            if on_card
                && matches!(action, Action::PageUp | Action::PageDown)
                && page_question(state, action == Action::PageUp)
            {
                return Vec::new();
            }
            if on_card && matches!(action, Action::PageUp | Action::PageDown) {
                super::chat::scroll_page(state, action == Action::PageUp);
                // A page that cuts the ask in two moves on to end at the ask's last line, so a
                // window too short for the whole card still reaches a view the answer keys act in.
                let cut = !card_shows(state, None, false)
                    && crate::layout::chat::card_lines_shown(state)
                        .iter()
                        .any(|row| ask_rows(state).contains(row));
                if cut {
                    if let Some(scroll) = crate::layout::chat::ask_scroll(state) {
                        let most = crate::layout::chat::chat_max_scroll(state);
                        state.chat_view.scroll_from_bottom = scroll.min(most);
                    }
                }
                return Vec::new();
            }
            // A card the window draws none of takes no answer key: the key brings the card back,
            // so nothing is armed, picked or sent while the operator cannot see what it answers.
            if on_card
                && crate::layout::chat::card_lines_shown(state).is_empty()
                && !crate::keys::acts_off_card(&action)
            {
                reveal_card(state);
                return Vec::new();
            }
            // An answer taller than its room scrolls under the arrows before they leave it.
            if on_card && scroll_answer(state, action) {
                return Vec::new();
            }
            let mut reveal = false;
            // The view goes on to the words that were not drawn yet, in place of an answer.
            let mut unread = false;
            // The page moves to the reply under the cursor once the overlay is back in the state,
            // since the card is measured from it.
            let mut follow = false;
            let chosen_before = chosen(state);
            let Some(mut overlay) = state.overlay.take() else {
                return Vec::new();
            };
            let id = overlay.item_id.clone();
            // An item whose expiry has passed or that is withdrawn takes no answer, even while a
            // list read that predates it still shows it open, so nothing on it arms or sends.
            let expired = crate::model::parse_utc(&overlay.item.expires_at)
                .is_some_and(|until| until <= state.now);
            let answerable = matches!(overlay.phase, Phase::Idle | Phase::Refused(_))
                && overlay.item.state == ItemState::Open
                && !state.pending_answers.contains(&id)
                && !expired;
            // While the confirm line is open the list keys rest, so only Enter and Esc act.
            let listing = answerable && !state.overlay_view.confirm;
            let typing_before = overlay.phase == Phase::Typing;
            let armed = state.overlay_view.armed.as_ref() == Some(&id);
            let mut answer: Option<(String, Scope)> = None;
            match action {
                // `y` on the card picks the approve row into review rather than sending it, so no
                // single key answers a question the operator has not seen reviewed; an ask out of
                // view brings the card back and arms nothing.
                Action::ApproveOnce if listing && on_card && overlay.options.is_empty() => {
                    if let Some(index) = list_rows(&overlay)
                        .iter()
                        .position(|row| *row == ListRow::Approve)
                    {
                        if seen.question && ask_on_card {
                            state.overlay_view.cursor = Some(index);
                            state.overlay_view.armed = Some(id.clone());
                            follow = true;
                        } else {
                            reveal = true;
                            unread = true;
                        }
                    }
                }
                // `n` on the card picks the deny row into review the same way.
                Action::Deny if listing && on_card => {
                    if let Some(index) = list_rows(&overlay)
                        .iter()
                        .position(|row| *row == ListRow::Deny)
                    {
                        if seen.question && ask_on_card {
                            state.overlay_view.cursor = Some(index);
                            state.overlay_view.armed = Some(id.clone());
                            follow = true;
                        } else {
                            reveal = true;
                            unread = true;
                        }
                    }
                }
                Action::Deny if listing => answer = Some(("deny".to_string(), Scope::Deny)),
                Action::ApproveOnce if listing && overlay.options.is_empty() => {
                    // An approval given to a question the operator could not see is not an approval,
                    // so the key sends only while the view holds the last line of the ask.
                    let shown = match on_card {
                        true => ask_on_card,
                        false => crate::layout::overlay::ask_shown(state, &overlay),
                    };
                    if shown {
                        answer = Some(("approve".to_string(), Scope::Once));
                    } else {
                        reveal = on_card;
                    }
                }
                Action::Pick(k) if listing && on_card => {
                    // A digit on the card picks its reply and arms it, so the send is still the
                    // deliberate Enter that follows. The typed row writes nothing, so it opens at once.
                    if let Some(index) = usize::from(k).checked_sub(1) {
                        match list_rows(&overlay).get(index) {
                            Some(ListRow::Type) => {
                                overlay.phase = Phase::Typing;
                                state.overlay_view.cursor = Some(index);
                            }
                            Some(_) => {
                                state.overlay_view.cursor = Some(index);
                                state.overlay_view.armed = Some(id.clone());
                                follow = true;
                            }
                            // No reply carries the number, so it is an answer of its own, and the
                            // reply its first digit picked must not be sent in its place.
                            None => {
                                overlay.phase = Phase::Typing;
                                insert_typed(&mut overlay, &lead);
                                state.overlay_view.armed = None;
                                state.overlay_view.lead.clear();
                            }
                        }
                    }
                }
                Action::Arm
                    if on_card
                        && !state.overlay_view.confirm
                        && !seen.question
                        && (answerable || overlay.phase == Phase::Typing) =>
                {
                    reveal = true;
                    unread = true;
                }
                Action::Arm if on_card && !state.overlay_view.confirm => match overlay.phase {
                    // A typed line is armed only once it holds words, so an empty line arms nothing.
                    Phase::Typing => {
                        if !overlay.buffer.trim().is_empty() && !state.pending_answers.contains(&id)
                        {
                            state.overlay_view.armed = Some(id.clone());
                        }
                    }
                    _ if answerable => {
                        let row = state.overlay_view.cursor;
                        match row
                            .and_then(|index| list_rows(&overlay).get(index).map(|r| (index, *r)))
                        {
                            Some((index, ListRow::Type)) => {
                                overlay.phase = Phase::Typing;
                                state.overlay_view.cursor = Some(index);
                            }
                            // A reply out of view is not armed: the page moves to it first, so the
                            // operator sees what the next Enter would arm.
                            Some((index, _)) if !arm_row_on_card => {
                                state.overlay_view.cursor = Some(index);
                                follow = true;
                            }
                            Some((index, _)) => {
                                state.overlay_view.cursor = Some(index);
                                state.overlay_view.armed = Some(id.clone());
                                state.overlay_view.follows_cursor = true;
                                follow = true;
                            }
                            None => {}
                        }
                    }
                    _ => {}
                },
                Action::SendArmed if on_card && armed && !state.overlay_view.confirm => {
                    match overlay.phase {
                        Phase::Typing => {
                            if !overlay.buffer.trim().is_empty()
                                && !state.pending_answers.contains(&id)
                            {
                                if seen.question && seen.answer && ask_on_card {
                                    answer = Some((overlay.buffer.clone(), Scope::Once));
                                } else {
                                    reveal = true;
                                    unread = true;
                                }
                            }
                        }
                        _ if answerable => {
                            if let Some(index) = state.overlay_view.cursor {
                                if !(seen.question && seen.answer && cursor_on_card) {
                                    // Nothing is sent before the whole question was drawn and while
                                    // the answer was not on the screen: the page moves there first.
                                    follow = true;
                                    unread = true;
                                } else if matches!(
                                    list_rows(&overlay).get(index),
                                    Some(ListRow::Grant | ListRow::Bypass)
                                ) {
                                    // The grant keeps its confirm step, so its armed Enter opens
                                    // the confirm line and writes nothing.
                                    state.overlay_view.armed = None;
                                    state.overlay_view.confirm = true;
                                } else {
                                    answer = pick_row(&mut overlay, index);
                                }
                            }
                        }
                        _ => {}
                    }
                }
                Action::Disarm => {
                    state.overlay_view.armed = None;
                    follow = state.overlay_view.follows_cursor;
                }
                // The typed words stay in the buffer, so picking the typed row again resumes them.
                Action::StopTyping if on_card && overlay.phase == Phase::Typing => {
                    overlay.phase = Phase::Idle;
                }
                Action::GrantConfirm if on_card && answerable && state.overlay_view.confirm => {
                    if seen.question && seen.answer && confirm_on_card {
                        let scope = confirm_scope(&overlay, &state.overlay_view);
                        state.overlay_view.confirm = false;
                        answer = Some(("approve".to_string(), scope));
                    } else {
                        reveal = true;
                        unread = true;
                    }
                }
                Action::Pick(k) if listing => {
                    if let Some(index) = usize::from(k).checked_sub(1) {
                        let layout = crate::layout::overlay::layout(state, &overlay);
                        if row_shown(&layout, index, state.overlay_view.top) {
                            if matches!(
                                list_rows(&overlay).get(index),
                                Some(ListRow::Grant | ListRow::Bypass)
                            ) {
                                open_grant_confirm(state, &overlay, index);
                            } else {
                                answer = pick_row(&mut overlay, index);
                            }
                        } else if index < layout.rows.len() {
                            // A digit on a row out of view moves the cursor there and sends nothing.
                            state.overlay_view.cursor = Some(index);
                            reveal_row(state, &layout, index);
                        }
                    }
                }
                Action::PickRow if listing && !on_card => {
                    if let Some(index) = state.overlay_view.cursor {
                        let layout = crate::layout::overlay::layout(state, &overlay);
                        if row_shown(&layout, index, state.overlay_view.top) {
                            if matches!(
                                list_rows(&overlay).get(index),
                                Some(ListRow::Grant | ListRow::Bypass)
                            ) {
                                open_grant_confirm(state, &overlay, index);
                            } else {
                                answer = pick_row(&mut overlay, index);
                            }
                        } else {
                            // Enter on a row out of view pages toward it and sends nothing.
                            move_toward_shown(state, &layout, index);
                        }
                    }
                }
                Action::GrantConfirm if answerable && state.overlay_view.confirm => {
                    let layout = crate::layout::overlay::layout(state, &overlay);
                    if let Some(range) = layout.confirm {
                        if range_shown(&layout, range, state.overlay_view.top) {
                            let scope = confirm_scope(&overlay, &state.overlay_view);
                            state.overlay_view.confirm = false;
                            answer = Some(("approve".to_string(), scope));
                        } else {
                            // Enter on a confirm line out of view pages toward it and sends nothing.
                            move_range_toward_shown(state, &layout, range);
                        }
                    }
                }
                Action::BypassLonger | Action::BypassShorter
                    if confirming_bypass(&overlay, &state.overlay_view) =>
                {
                    // The length moves one step and stops at either end, and nothing is written.
                    let last = BYPASS_HOURS.len() - 1;
                    let at = state.overlay_view.bypass_length.min(last);
                    state.overlay_view.bypass_length = match action {
                        Action::BypassLonger => (at + 1).min(last),
                        _ => at.saturating_sub(1),
                    };
                }
                Action::GrantBack if state.overlay_view.confirm => {
                    // Going back writes nothing and leaves the cursor on the row that opened the line.
                    let opener = state.overlay_view.cursor.filter(|index| {
                        matches!(
                            list_rows(&overlay).get(*index),
                            Some(ListRow::Grant | ListRow::Bypass)
                        )
                    });
                    state.overlay_view.confirm = false;
                    if let Some(index) = opener.or_else(|| {
                        list_rows(&overlay)
                            .iter()
                            .position(|row| *row == ListRow::Grant)
                    }) {
                        state.overlay_view.cursor = Some(index);
                        let layout = crate::layout::overlay::layout(state, &overlay);
                        reveal_row(state, &layout, index);
                    }
                }
                Action::MoveDown if listing => {
                    let last = list_rows(&overlay).len().saturating_sub(1);
                    state.overlay_view.cursor = Some(match state.overlay_view.cursor {
                        None => 0,
                        Some(index) => (index + 1).min(last),
                    });
                    let layout = crate::layout::overlay::layout(state, &overlay);
                    if let Some(index) = state.overlay_view.cursor {
                        reveal_row(state, &layout, index);
                    }
                    follow = on_card;
                }
                Action::MoveUp if listing => {
                    let last = list_rows(&overlay).len().saturating_sub(1);
                    state.overlay_view.cursor = Some(match state.overlay_view.cursor {
                        None => last,
                        Some(index) => index.saturating_sub(1),
                    });
                    let layout = crate::layout::overlay::layout(state, &overlay);
                    if let Some(index) = state.overlay_view.cursor {
                        reveal_row(state, &layout, index);
                    }
                    follow = on_card;
                }
                Action::PageDown => {
                    let layout = crate::layout::overlay::layout(state, &overlay);
                    page_view(state, &layout, true);
                }
                Action::PageUp => {
                    let layout = crate::layout::overlay::layout(state, &overlay);
                    page_view(state, &layout, false);
                }
                Action::EnterText
                    if matches!(overlay.phase, Phase::Idle | Phase::Refused(_))
                        && !state.overlay_view.confirm =>
                {
                    // The buffer is kept, so a refused line comes back to be edited.
                    overlay.phase = Phase::Typing;
                }
                // Words typed at the replies are a typed answer from their first letter, with the
                // letters that were taken for shortcuts before the next one showed they open a word.
                Action::TypeChar(c) if listing && on_card && (!lead.is_empty() || c != ' ') => {
                    overlay.phase = Phase::Typing;
                    lead.push(c);
                    insert_typed(&mut overlay, &lead);
                }
                Action::TypeChar(c) if overlay.phase == Phase::Typing => {
                    // The character lands at the caret, so typing into the middle of a line keeps
                    // the tail that follows it.
                    insert_typed(&mut overlay, c.encode_utf8(&mut [0; 4]));
                }
                Action::DeleteChar if overlay.phase == Phase::Typing => {
                    // A caret at the start of the line has nothing before it, so the key leaves the
                    // line and the caret alone.
                    if overlay.caret > 0 {
                        let from = draft_byte(&overlay.buffer, overlay.caret - 1);
                        let to = draft_byte(&overlay.buffer, overlay.caret);
                        overlay.buffer.replace_range(from..to, "");
                        overlay.caret -= 1;
                    }
                }
                Action::CaretLeft if overlay.phase == Phase::Typing => {
                    overlay.caret = overlay.caret.saturating_sub(1);
                }
                Action::CaretRight if overlay.phase == Phase::Typing => {
                    let len = overlay.buffer.chars().count();
                    overlay.caret = overlay.caret.saturating_add(1).min(len);
                }
                Action::CaretHome if overlay.phase == Phase::Typing => overlay.caret = 0,
                Action::CaretEnd if overlay.phase == Phase::Typing => {
                    overlay.caret = overlay.buffer.chars().count();
                }
                Action::WordLeft
                | Action::WordRight
                | Action::DeleteWordBefore
                | Action::DeleteWordAfter
                | Action::DeleteToEnd
                | Action::PutBack
                    if overlay.phase == Phase::Typing =>
                {
                    let killed = &mut state.overlay_view.killed;
                    readline_edit(&mut overlay.buffer, &mut overlay.caret, killed, &action);
                }
                Action::SendText if overlay.phase == Phase::Typing && !on_card => {
                    if !overlay.buffer.trim().is_empty() && !state.pending_answers.contains(&id) {
                        answer = Some((overlay.buffer.clone(), Scope::Once));
                    }
                }
                _ => {}
            }
            // On the card a move or an edit takes back what was armed, so the answer a second Enter
            // sends is always the one the operator last armed and saw.
            if on_card
                && matches!(
                    action,
                    Action::MoveUp
                        | Action::MoveDown
                        | Action::EnterText
                        | Action::TypeChar(_)
                        | Action::DeleteChar
                        | Action::DeleteWordBefore
                        | Action::DeleteWordAfter
                        | Action::DeleteToEnd
                        | Action::PutBack
                )
            {
                state.overlay_view.armed = None;
            }
            // The typed line is the last content line, so entering text mode brings it into view.
            if overlay.phase == Phase::Typing && !typing_before && !on_card {
                let layout = crate::layout::overlay::layout(state, &overlay);
                state.overlay_view.top = state
                    .overlay_view
                    .top
                    .max(layout.lines.len().saturating_sub(layout.room));
            }
            // While the card takes a typed answer the window ends on the typed line, the card's
            // last, so on a short screen the words being written stay in view rather than the
            // earlier-lines marker and the card's head.
            if on_card && overlay.phase == Phase::Typing {
                reveal = true;
            }
            let effects = match answer {
                Some((text, scope)) => {
                    state.overlay_view.armed = None;
                    // The words the message box sent leave it with the answer, and stay in its
                    // history, so an answer changed on the card loses none of them.
                    if state.overlay_view.words.take().is_some() {
                        let sent = super::chat::sent_words(&state.chat_view);
                        super::chat::take_sent_draft(state, &sent);
                    }
                    overlay.phase = Phase::Sending;
                    state.pending_answers.push(id.clone());
                    vec![Effect::Answer { id, text, scope }]
                }
                None => Vec::new(),
            };
            state.overlay = Some(overlay);
            if on_card {
                if chosen_before != chosen(state) {
                    state.overlay_view.answer_top = 0;
                }
                if ends {
                    state.overlay_view.question_top = usize::MAX;
                }
                if let Some((question, answer)) = read_on(state).filter(|_| unread) {
                    state.overlay_view.question_top = question;
                    state.overlay_view.answer_top = answer;
                }
            }
            if reveal {
                reveal_card(state);
            }
            if follow {
                reveal_cursor(state);
            }
            effects
        }
    }
}

/// What the open card's keys act on: the row under the cursor, whether the typed line holds the
/// keys and whether the grant's confirm line does.
fn chosen(state: &State) -> (Option<usize>, bool, bool) {
    (
        state.overlay_view.cursor,
        state
            .overlay
            .as_ref()
            .is_some_and(|open| open.phase == Phase::Typing),
        state.overlay_view.confirm,
    )
}

/// Pages the open question inside its own rows, and reports whether it did. A card lets the page
/// take the key where the question has no more lines that way, or while the page stands scrolled
/// away from the card; the question page has nothing else to page.
fn page_question(state: &mut State, up: bool) -> bool {
    let Some(part) = asked_part(state) else {
        return false;
    };
    let page = question_page(state);
    if !page && state.chat_view.scroll_from_bottom > 0 {
        return false;
    }
    let step = (part.end - part.start).saturating_sub(1).max(1);
    scroll_question(state, up, step) || page
}

/// Moves the open question's view by `step` lines, and reports whether it had any left that way.
pub(super) fn scroll_question(state: &mut State, up: bool, step: usize) -> bool {
    let Some(part) = asked_part(state) else {
        return false;
    };
    let more = if up {
        part.start > 0
    } else {
        part.end < part.of
    };
    if more {
        state.overlay_view.question_top = match up {
            true => part.start.saturating_sub(step),
            false => part.start + step,
        };
    }
    more
}

/// Moves the view of an answer taller than its room by one line, and reports whether it did. The
/// answer stays the one the operator chose, so what they armed stays armed.
fn scroll_answer(state: &mut State, action: Action) -> bool {
    let up = match action {
        Action::MoveUp => true,
        Action::MoveDown => false,
        _ => return false,
    };
    let Some(part) = chosen_part(state) else {
        return false;
    };
    let more = if up {
        part.start > 0
    } else {
        part.end < part.of
    };
    if more {
        state.overlay_view.answer_top = match up {
            true => part.start - 1,
            false => part.start + 1,
        };
    }
    more
}

/// Opens the prompt on one listed item, in the docked panel or on the bot page's card.
pub(super) fn open_prompt(state: &mut State, id: &ItemId, on_card: bool) -> Vec<Effect> {
    let Some(item) = state.inbox.rows.iter().find(|item| &item.id == id).cloned() else {
        return Vec::new();
    };
    // The captured id decides the `Phase`, so a refresh that reorders rows cannot retarget the answer.
    let phase = if state.pending_answers.contains(&item.id) {
        Phase::Sending
    } else if item.state != ItemState::Open || state.answered.iter().any(|mark| mark.id == item.id)
    {
        Phase::Gone
    } else {
        Phase::Idle
    };
    state.overlay_view = OverlayView {
        on_card,
        ..OverlayView::default()
    };
    // A prompt the next-waiting key left with a typed answer opens on that answer.
    let draft = match phase {
        Phase::Idle => state
            .answer_drafts
            .iter()
            .position(|(id, _)| id == &item.id)
            .map(|at| state.answer_drafts.remove(at).1),
        _ => None,
    };
    let (phase, buffer) = match draft {
        Some(draft) => (Phase::Typing, draft),
        None => (phase, String::new()),
    };
    let caret = buffer.chars().count();
    state.overlay = Some(Overlay {
        item_id: item.id.clone(),
        options: item.options.clone(),
        item,
        phase,
        buffer,
        caret,
        rerun: None,
    });
    Vec::new()
}

/// Gives the open question the words the message box sent: the reply they name picked, or the words
/// as the typed answer. Either is only armed, so nothing leaves before it was drawn and the next
/// `Enter`, and the words stay in the message box until then.
pub(super) fn answer_with(state: &mut State, words: &str) {
    let Some(overlay) = state
        .overlay
        .as_mut()
        .filter(|open| open.phase == Phase::Idle)
    else {
        return;
    };
    let named = named_reply(overlay, words);
    if named.is_none() {
        overlay.phase = Phase::Typing;
        insert_typed(overlay, &one_line(words));
    }
    state.overlay_view.words = Some(overlay.buffer.clone());
    state.overlay_view.armed = Some(overlay.item_id.clone());
    state.overlay_view.cursor = named;
    match named {
        Some(_) => reveal_cursor(state),
        None => reveal_card(state),
    }
}

/// The row whose answer or number these words are, in any letter case. An answer's own words come
/// before a number, because an answer can be a number too, and the row that opens the typed line is
/// no answer.
fn named_reply(overlay: &Overlay, words: &str) -> Option<usize> {
    let said = words.to_lowercase();
    let rows = list_rows(overlay);
    let named = rows.iter().position(|row| match row {
        ListRow::Approve => said == "approve" || said == "approve once",
        ListRow::Deny => said == "deny",
        ListRow::Choice(at) => overlay
            .options
            .get(*at)
            .is_some_and(|option| option.trim().to_lowercase() == said),
        ListRow::Grant | ListRow::Bypass | ListRow::Type => false,
    });
    named.or_else(|| {
        let index = said.parse::<usize>().ok()?.checked_sub(1)?;
        rows.get(index)
            .is_some_and(|row| *row != ListRow::Type)
            .then_some(index)
    })
}

/// Puts text at the typed line's caret, so typing into the middle of a line keeps its tail.
fn insert_typed(overlay: &mut Overlay, text: &str) {
    let at = draft_byte(&overlay.buffer, overlay.caret);
    overlay.buffer.insert_str(at, text);
    overlay.caret += text.chars().count();
}

/// A text on one line, because the typed answer is one: each line break becomes one space.
fn one_line(text: &str) -> String {
    text.replace(['\r', '\n'], " ")
}

/// The card lines the open prompt's question takes, counted from the card's head at line 0.
fn ask_rows(state: &State) -> std::ops::Range<usize> {
    let Some(overlay) = state.overlay.as_ref() else {
        return 0..0;
    };
    let width = crate::layout::overlay::card_width(crate::layout::chat::chat_width(state));
    let (start, end) = crate::layout::overlay::card_content(state, overlay, width).question;
    start + 1..end + 1
}

/// Moves the page so its transcript window ends on the open prompt's card, the least it takes to
/// draw the whole card the window can hold.
pub(super) fn reveal_card(state: &mut State) {
    if let Some(scroll) = crate::layout::chat::card_scroll(state) {
        let most = crate::layout::chat::chat_max_scroll(state);
        state.chat_view.scroll_from_bottom = scroll.min(most);
    }
    state.overlay_view.revealed_at = Some(state.chat_view.scroll_from_bottom);
}

/// Moves the page so the card window draws the reply under the card's cursor, with the question
/// above it wherever both fit, when the window does not already draw them. A card taller than the
/// window would otherwise leave the cursor on a reply the operator cannot see, which an `Enter`
/// would then arm or try to send.
pub(super) fn reveal_cursor(state: &mut State) {
    let desired = crate::layout::chat::cursor_scroll(state);
    if card_shows(state, state.overlay_view.cursor, false)
        && desired.is_none_or(|scroll| scroll == state.chat_view.scroll_from_bottom)
    {
        return;
    }
    state.overlay_view.follows_cursor = true;
    if let Some(scroll) = desired {
        let most = crate::layout::chat::chat_max_scroll(state);
        state.chat_view.scroll_from_bottom = scroll.min(most);
    }
    state.overlay_view.revealed_at = Some(state.chat_view.scroll_from_bottom);
}

/// Places the open question again after the window or the page around it changed: by the chosen
/// answer when the page follows it, else by the card.
pub(super) fn place_question(state: &mut State) {
    if state.overlay_view.follows_cursor {
        reveal_cursor(state);
    } else {
        reveal_card(state);
    }
}

/// Whether the page still stands where it last moved to show the open card, so the operator has
/// not scrolled away from it since.
pub(super) fn follows_card(state: &State) -> bool {
    crate::layout::chat::page_holds_card(state)
        && state.overlay_view.revealed_at == Some(state.chat_view.scroll_from_bottom)
}

/// Picks one row of the prompt's list: the answer it sends, or the typed line it opens.
/// The scope the open confirm line sends: the bypass at the length it stands at, or the standing
/// grant of `GRANT_HOURS`.
fn confirm_scope(overlay: &Overlay, view: &OverlayView) -> Scope {
    if confirming_bypass(overlay, view) {
        Scope::Bypass(view.bypass_hours())
    } else {
        Scope::Always(GRANT_HOURS)
    }
}

pub(super) fn pick_row(overlay: &mut Overlay, index: usize) -> Option<(String, Scope)> {
    let row = *list_rows(overlay).get(index)?;
    match row {
        ListRow::Approve => Some(("approve".to_string(), Scope::Once)),
        // The grant and bypass rows open their confirm line in the caller, so a pick here sends
        // nothing.
        ListRow::Grant | ListRow::Bypass => None,
        ListRow::Choice(at) => overlay
            .options
            .get(at)
            .cloned()
            .map(|text| (text, Scope::Once)),
        ListRow::Deny => Some(("deny".to_string(), Scope::Deny)),
        ListRow::Type => {
            if matches!(overlay.phase, Phase::Idle | Phase::Refused(_)) {
                // The buffer is kept, so a refused line comes back to be edited.
                overlay.phase = Phase::Typing;
            }
            None
        }
    }
}

/// The last content line the prompt's view can start on and still fill itself.
pub(super) fn max_top(layout: &ListLayout) -> usize {
    layout.lines.len().saturating_sub(layout.room)
}

/// Whether the whole of one list row is in the view.
///
/// A row taller than the view counts as shown once its last line is the view's last line.
pub(super) fn row_shown(layout: &ListLayout, index: usize, top: usize) -> bool {
    layout
        .rows
        .get(index)
        .is_some_and(|&range| range_shown(layout, range, top))
}

/// Whether the whole of one line range is in the view.
///
/// A range taller than the view counts as shown once its last line is the view's last line.
pub(super) fn range_shown(layout: &ListLayout, range: (usize, usize), top: usize) -> bool {
    let (start, end) = range;
    let top = top.min(max_top(layout));
    let room = layout.room;
    if end.saturating_sub(start) > room {
        end == top.saturating_add(room)
    } else {
        start >= top && end <= top.saturating_add(room)
    }
}

/// Moves the view the least it takes to show the whole of one list row.
pub(super) fn reveal_row(state: &mut State, layout: &ListLayout, index: usize) {
    let Some(&(start, end)) = layout.rows.get(index) else {
        return;
    };
    let room = layout.room;
    let top = state.overlay_view.top.min(max_top(layout));
    let next = if end.saturating_sub(start) > room || start < top {
        start
    } else if end > top.saturating_add(room) {
        end.saturating_sub(room)
    } else {
        top
    };
    state.overlay_view.top = next.min(max_top(layout));
}

/// Opens the grant row's confirm line and moves the view the least it takes to show the row and
/// the whole line. Where both do not fit, the confirm line comes into view from its first line.
pub(super) fn open_grant_confirm(state: &mut State, overlay: &Overlay, index: usize) {
    state.overlay_view.confirm = true;
    state.overlay_view.cursor = Some(index);
    let layout = crate::layout::overlay::layout(state, overlay);
    let (Some(&(row_start, _)), Some((start, end))) = (layout.rows.get(index), layout.confirm)
    else {
        return;
    };
    let room = layout.room;
    let top = state.overlay_view.top.min(max_top(&layout));
    let next = if end.saturating_sub(row_start) <= room {
        if row_start < top {
            row_start
        } else if end > top.saturating_add(room) {
            end.saturating_sub(room)
        } else {
            top
        }
    } else {
        start
    };
    state.overlay_view.top = next.min(max_top(&layout));
}

/// Moves the view toward the place where one list row is shown, by no more than a screen.
pub(super) fn move_toward_shown(state: &mut State, layout: &ListLayout, index: usize) {
    if let Some(&range) = layout.rows.get(index) {
        move_range_toward_shown(state, layout, range);
    }
}

/// Moves the view toward the place where one line range is shown, by no more than a screen.
pub(super) fn move_range_toward_shown(
    state: &mut State,
    layout: &ListLayout,
    range: (usize, usize),
) {
    let (start, end) = range;
    let room = layout.room;
    let top = state.overlay_view.top.min(max_top(layout));
    let target = if end.saturating_sub(start) > room || start >= top {
        end.saturating_sub(room)
    } else {
        start
    };
    let next = if target > top {
        top.saturating_add(room).min(target)
    } else {
        top.saturating_sub(room).max(target)
    };
    state.overlay_view.top = next.min(max_top(layout));
}

/// Pages the view by one screen, and drops a cursor whose row the page left behind.
pub(super) fn page_view(state: &mut State, layout: &ListLayout, down: bool) {
    let limit = max_top(layout);
    let top = state.overlay_view.top.min(limit);
    state.overlay_view.top = if down {
        top.saturating_add(layout.room).min(limit)
    } else {
        top.saturating_sub(layout.room)
    };
    let top = state.overlay_view.top;
    let end = top.saturating_add(layout.room);
    if let Some(index) = state.overlay_view.cursor {
        if let Some(&(start, stop)) = layout.rows.get(index) {
            if stop <= top || start >= end {
                state.overlay_view.cursor = None;
            }
        }
    }
}

/// Moves an open overlay to gone when its item is no longer listed.
pub fn reconcile_overlay(state: &mut State) {
    let Some(mut overlay) = state.overlay.take() else {
        return;
    };
    if matches!(
        overlay.phase,
        Phase::Idle | Phase::Typing | Phase::Refused(_)
    ) {
        let listed = state
            .inbox
            .rows
            .iter()
            .any(|item| item.id == overlay.item_id && item.state == ItemState::Open);
        let changed = state.inbox.rows.iter().find(|item| {
            item.id == overlay.item_id
                && item.state == ItemState::Open
                && (item.question != overlay.item.question || item.options != overlay.options)
        });
        if let Some(item) = changed {
            // The same item with other words is another question: it is read from its first line,
            // and nothing chosen for the old words is sent for the new ones.
            overlay.item = item.clone();
            overlay.options.clone_from(&item.options);
            state.overlay_view.cursor = None;
            state.overlay_view.armed = None;
            state.overlay_view.confirm = false;
            state.overlay_view.question_top = 0;
            state.overlay_view.answer_top = 0;
        }
        if !listed {
            // The item is kept as it stood, because the gone panel draws it, and nothing stays
            // armed on an item that can no longer take the answer.
            if let Some(row) = state
                .inbox
                .rows
                .iter()
                .find(|item| item.id == overlay.item_id && item.state == ItemState::Withdrawn)
            {
                overlay.item.state = ItemState::Withdrawn;
                overlay.item.withdrawn_cause = row.withdrawn_cause.clone();
            } else if overlay.item.state == ItemState::Withdrawn {
                overlay.item.state = ItemState::Open;
            }
            overlay.phase = Phase::Gone;
            state.overlay_view.confirm = false;
            state.overlay_view.armed = None;
        }
    }
    state.overlay = Some(overlay);
}

/// Keeps what was typed into the open prompt for its item, before the prompt closes or gives way to
/// another, so no words are lost. An answer still out carries its own text, and words the message
/// box still holds as they are stand there once.
pub(super) fn keep_typed_answer(state: &mut State) {
    let Some(open) = state.overlay.as_ref() else {
        return;
    };
    let in_box = state.overlay_view.words.as_ref() == Some(&open.buffer);
    if open.buffer.is_empty() || open.phase == Phase::Sending || in_box {
        return;
    }
    let (id, typed) = (open.item_id.clone(), open.buffer.clone());
    stash_answer_draft(state, id, typed);
}

/// Keeps a typed answer for the item it was written for, so a panel that closed and an answer the
/// CLI refused both leave the words where opening the item again finds them. An earlier draft for
/// the item goes first, because the newest words are the line the operator typed last.
pub(super) fn stash_answer_draft(state: &mut State, id: ItemId, text: String) {
    state.answer_drafts.retain(|(item, _)| item != &id);
    state.answer_drafts.push((id, text));
}

/// Moves a sending overlay on the reply it was waiting for.
pub fn overlay_on_answered(
    state: &mut State,
    id: &ItemId,
    outcome: &Result<AnswerOk, AnswerError>,
) {
    let Some(mut overlay) = state.overlay.take() else {
        return;
    };
    if &overlay.item_id != id || overlay.phase != Phase::Sending {
        state.overlay = Some(overlay);
        return;
    }
    match outcome {
        Ok(_) => {
            // A landed answer closes the overlay, so the row draws the outcome word instead, and a
            // card answer's receipt names where to go next.
            state.overlay_view = OverlayView::default();
            return;
        }
        Err(error) => {
            // The command outlives the phase, because a write that may have landed is worth
            // re-running even once the item it answered has left the list.
            overlay.rerun = error.rerun.clone();
            state.overlay_view.armed = None;
            let gone_class = matches!(
                error.refusal.as_deref(),
                Some("item-unknown")
                    | Some("item-expired")
                    | Some("item-withdrawn")
                    | Some("item-answered-differently")
            );
            if gone_class {
                if error.refusal.as_deref() == Some("item-withdrawn") {
                    overlay.item.state = ItemState::Withdrawn;
                    if overlay.item.withdrawn_cause.is_none() {
                        let cause = error
                            .line
                            .split_once("item-withdrawn")
                            .map(|(_, rest)| rest.trim_start_matches(':').trim())
                            .and_then(|rest| rest.split_whitespace().next())
                            .filter(|word| {
                                matches!(*word, "bot-removed" | "bot-disabled" | "approval-changed")
                            })
                            .map(str::to_string);
                        overlay.item.withdrawn_cause = cause;
                    }
                }
                overlay.phase = Phase::Gone;
            } else {
                let listed = state
                    .inbox
                    .rows
                    .iter()
                    .any(|item| item.id == overlay.item_id && item.state == ItemState::Open);
                overlay.phase = if listed {
                    Phase::Refused(error.line.clone())
                } else {
                    Phase::Gone
                };
            }
        }
    }
    state.overlay = Some(overlay);
}

/// Inserts a pasted text at the typed line's caret. Keys typed fast can arrive as one paste too, so
/// at a card's replies a paste picks the reply it names or opens the typed line, as those words do
/// from the message box. One that holds a lone shortcut does nothing there, and neither does a
/// paste anywhere else. Nothing leaves on a paste.
pub(super) fn overlay_on_paste(state: &mut State, text: &str) {
    let view = &mut state.overlay_view;
    let Some(overlay) = state.overlay.as_mut() else {
        return;
    };
    if overlay.phase != Phase::Typing {
        let words = text.trim();
        let resting = matches!(overlay.phase, Phase::Idle | Phase::Refused(_));
        if !view.on_card || view.confirm || !resting {
            return;
        }
        if let Some(index) = named_reply(overlay, words) {
            view.cursor = Some(index);
            view.armed = Some(overlay.item_id.clone());
            reveal_cursor(state);
            return;
        }
        if words.chars().count() < 2 {
            return;
        }
        overlay.phase = Phase::Typing;
    }
    insert_typed(overlay, &one_line(text));
    // The line changed, so what was armed is no longer what it says.
    view.armed = None;
    if view.on_card {
        reveal_card(state);
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod on_overlay_action {
    use super::super::apply;
    use super::*;
    use crate::ids::{EpochMs, Surface};
    use crate::keys::Key;
    use crate::model::InboxItem;
    use crate::state::{
        cond, list_rows, row_label, utc, AnsweredRow, FailKind, Msg, Outcome, Payload, Read, Size,
    };
    use crate::update::test_support::overlay;
    use crate::update::update;

    /// A state at a size the screen draws, so keys resolve against the overlay and not the too-small context.
    fn state_on_inbox() -> State {
        State {
            size: Size { cols: 80, rows: 24 },
            ..State::default()
        }
    }

    /// Opens the prompt on the first listed item outside the card, the reducer path the answer
    /// keys share with the card, so a case reads the keys without a page around them.
    fn open_docked(state: &mut State) -> Vec<Effect> {
        let id = state.inbox.rows.first().map(|item| item.id.clone());
        match id {
            Some(id) => super::open_prompt(state, &id, false),
            None => Vec::new(),
        }
    }

    /// One inbox item with the fields the answer flow reads.
    fn item(id: &str, state: ItemState, options: &[&str]) -> InboxItem {
        InboxItem {
            id: ItemId(id.to_string()),
            bot_id: "hello".to_string(),
            question: "Ship it?".to_string(),
            state,
            options: options.iter().map(|option| option.to_string()).collect(),
            ..InboxItem::default()
        }
    }

    /// A state on the inbox with one item listed and an overlay open on it.
    fn state_with(phase: Phase, rows: Vec<InboxItem>) -> State {
        let mut state = state_on_inbox();
        state.inbox.generation = 1;
        state.inbox.rows = rows;
        if phase == Phase::Sending {
            state.pending_answers.push(ItemId("i1".to_string()));
        }
        state.overlay = Some(Overlay {
            item_id: ItemId("i1".to_string()),
            options: Vec::new(),
            item: item("i1", ItemState::Open, &[]),
            phase,
            buffer: String::new(),
            caret: 0,
            rerun: None,
        });
        state
    }

    /// One inbox read's reply at this generation.
    fn fetched(generation: u64, rows: Vec<InboxItem>) -> Msg {
        Msg::Fetched {
            surface: Surface::Inbox,
            generation,
            outcome: Ok(Read {
                payload: Payload::Inbox(rows),
                warning: None,
            }),
        }
    }

    /// One answer's reply for this item.
    fn answered(id: &str, outcome: Result<AnswerOk, AnswerError>) -> Msg {
        Msg::Answered {
            id: ItemId(id.to_string()),
            text: "approve".to_string(),
            scope: Scope::Once,
            outcome,
        }
    }

    /// The one effect an answer key returns for the overlay's item.
    fn answer(text: &str, scope: Scope) -> Vec<Effect> {
        vec![Effect::Answer {
            id: ItemId("i1".to_string()),
            text: text.to_string(),
            scope,
        }]
    }

    /// The `Phase` the overlay is in, absent when it is closed.
    fn phase_of(state: &State) -> Option<Phase> {
        state.overlay.as_ref().map(|open| open.phase.clone())
    }

    /// The typed line the overlay holds, empty when it is closed.
    fn buffer_of(state: &State) -> &str {
        state
            .overlay
            .as_ref()
            .map(|open| open.buffer.as_str())
            .unwrap_or("")
    }

    /// The first press sends one answer and every later answer key is a no-op until the reply lands.
    #[test]
    fn overlay_locks_after_first_press() {
        let mut state = state_on_inbox();
        state.inbox.rows = vec![item("i1", ItemState::Open, &[])];

        let effects = open_docked(&mut state);
        assert!(effects.is_empty());
        assert_eq!(phase_of(&state), Some(Phase::Idle));

        let effects = update(&mut state, Msg::Key(Key::Char('y')));
        assert_eq!(effects, answer("approve", Scope::Once));
        assert_eq!(phase_of(&state), Some(Phase::Sending));
        assert_eq!(state.pending_answers, vec![ItemId("i1".to_string())]);

        for key in [
            Key::Char('y'),
            Key::Char('n'),
            Key::Char('t'),
            Key::Enter,
            Key::Char('1'),
            Key::Backspace,
        ] {
            let effects = update(&mut state, Msg::Key(key));
            assert!(effects.is_empty(), "{key:?} produced {effects:?}");
            assert_eq!(
                state.pending_answers,
                vec![ItemId("i1".to_string())],
                "{key:?} changed the pending list"
            );
        }
    }

    /// Every key the overlay binds, from each `Phase` it can start in, with where it lands.
    #[test]
    fn overlay_transition_table() {
        type Case = (
            Phase,
            &'static [&'static str],
            &'static str,
            Key,
            Option<Phase>,
            &'static str,
            Vec<Effect>,
        );
        let refused = || Phase::Refused("bots: answer-not-approver".to_string());
        let cases: Vec<Case> = vec![
            // Idle, the decision shape.
            (
                Phase::Idle,
                &[],
                "",
                Key::Char('t'),
                Some(Phase::Typing),
                "",
                Vec::new(),
            ),
            (
                Phase::Idle,
                &[],
                "",
                Key::Char('n'),
                Some(Phase::Sending),
                "",
                answer("deny", Scope::Deny),
            ),
            (
                Phase::Idle,
                &[],
                "",
                Key::Char('y'),
                Some(Phase::Sending),
                "",
                answer("approve", Scope::Once),
            ),
            (
                Phase::Idle,
                &[],
                "",
                Key::Char('1'),
                Some(Phase::Sending),
                "",
                answer("approve", Scope::Once),
            ),
            (
                Phase::Idle,
                &[],
                "",
                Key::Char('2'),
                Some(Phase::Sending),
                "",
                answer("deny", Scope::Deny),
            ),
            (
                Phase::Idle,
                &[],
                "",
                Key::Char('3'),
                Some(Phase::Typing),
                "",
                Vec::new(),
            ),
            (Phase::Idle, &[], "", Key::Esc, None, "", Vec::new()),
            (Phase::Idle, &[], "", Key::Ctrl('c'), None, "", Vec::new()),
            (
                Phase::Idle,
                &[],
                "",
                Key::Char('x'),
                Some(Phase::Idle),
                "",
                Vec::new(),
            ),
            (
                Phase::Idle,
                &[],
                "",
                Key::Ctrl('d'),
                Some(Phase::Idle),
                "",
                Vec::new(),
            ),
            // Idle, the choice shape.
            (
                Phase::Idle,
                &["email", "chat"],
                "",
                Key::Char('2'),
                Some(Phase::Sending),
                "",
                answer("chat", Scope::Once),
            ),
            (
                Phase::Idle,
                &["email", "chat"],
                "",
                Key::Char('3'),
                Some(Phase::Sending),
                "",
                answer("deny", Scope::Deny),
            ),
            (
                Phase::Idle,
                &["email", "chat"],
                "",
                Key::Char('y'),
                Some(Phase::Idle),
                "",
                Vec::new(),
            ),
            (
                Phase::Idle,
                &["email", "chat"],
                "",
                Key::Char('t'),
                Some(Phase::Typing),
                "",
                Vec::new(),
            ),
            // Typing.
            (
                Phase::Typing,
                &[],
                "hol",
                Key::Char('d'),
                Some(Phase::Typing),
                "hold",
                Vec::new(),
            ),
            (
                Phase::Typing,
                &[],
                "hol",
                Key::Char('y'),
                Some(Phase::Typing),
                "holy",
                Vec::new(),
            ),
            (
                Phase::Typing,
                &[],
                "hold",
                Key::Backspace,
                Some(Phase::Typing),
                "hol",
                Vec::new(),
            ),
            (
                Phase::Typing,
                &[],
                "hold",
                Key::Enter,
                Some(Phase::Sending),
                "hold",
                answer("hold", Scope::Once),
            ),
            (
                Phase::Typing,
                &[],
                "   ",
                Key::Enter,
                Some(Phase::Typing),
                "   ",
                Vec::new(),
            ),
            (Phase::Typing, &[], "", Key::Esc, None, "", Vec::new()),
            // Sending.
            (
                Phase::Sending,
                &[],
                "",
                Key::Char('y'),
                Some(Phase::Sending),
                "",
                Vec::new(),
            ),
            (
                Phase::Sending,
                &[],
                "",
                Key::Char('n'),
                Some(Phase::Sending),
                "",
                Vec::new(),
            ),
            (
                Phase::Sending,
                &[],
                "",
                Key::Char('t'),
                Some(Phase::Sending),
                "",
                Vec::new(),
            ),
            (
                Phase::Sending,
                &[],
                "",
                Key::Enter,
                Some(Phase::Sending),
                "",
                Vec::new(),
            ),
            (
                Phase::Sending,
                &[],
                "",
                Key::Char('1'),
                Some(Phase::Sending),
                "",
                Vec::new(),
            ),
            (Phase::Sending, &[], "", Key::Esc, None, "", Vec::new()),
            // Refused.
            (
                refused(),
                &[],
                "",
                Key::Char('y'),
                Some(Phase::Sending),
                "",
                answer("approve", Scope::Once),
            ),
            (
                refused(),
                &[],
                "",
                Key::Char('n'),
                Some(Phase::Sending),
                "",
                answer("deny", Scope::Deny),
            ),
            (
                refused(),
                &[],
                "hold",
                Key::Char('t'),
                Some(Phase::Typing),
                "hold",
                Vec::new(),
            ),
            (refused(), &[], "", Key::Esc, None, "", Vec::new()),
            // Gone.
            (
                Phase::Gone,
                &[],
                "",
                Key::Char('y'),
                Some(Phase::Gone),
                "",
                Vec::new(),
            ),
            (
                Phase::Gone,
                &[],
                "",
                Key::Char('n'),
                Some(Phase::Gone),
                "",
                Vec::new(),
            ),
            (
                Phase::Gone,
                &[],
                "",
                Key::Char('t'),
                Some(Phase::Gone),
                "",
                Vec::new(),
            ),
            (
                Phase::Gone,
                &[],
                "",
                Key::Enter,
                Some(Phase::Gone),
                "",
                Vec::new(),
            ),
            (
                Phase::Gone,
                &[],
                "",
                Key::Char('1'),
                Some(Phase::Gone),
                "",
                Vec::new(),
            ),
            (Phase::Gone, &[], "", Key::Esc, None, "", Vec::new()),
            (Phase::Gone, &[], "", Key::Ctrl('c'), None, "", Vec::new()),
        ];

        for (phase, options, buffer, key, expected_phase, expected_buffer, expected_effects) in
            cases
        {
            let mut state = state_on_inbox();
            state.inbox.rows = vec![item("i1", ItemState::Open, options)];
            if phase == Phase::Sending {
                state.pending_answers.push(ItemId("i1".to_string()));
            }
            state.overlay = Some(Overlay {
                item_id: ItemId("i1".to_string()),
                options: options.iter().map(|option| option.to_string()).collect(),
                item: item("i1", ItemState::Open, options),
                phase: phase.clone(),
                buffer: buffer.to_string(),
                caret: buffer.chars().count(),
                rerun: None,
            });

            let effects = update(&mut state, Msg::Key(key));
            let label = format!("{phase:?} {key:?}");
            assert_eq!(phase_of(&state), expected_phase, "phase after {label}");
            assert_eq!(buffer_of(&state), expected_buffer, "buffer after {label}");
            assert_eq!(effects, expected_effects, "effects after {label}");
        }

        // The first exit press draws the hint, and the second one leaves the screen.
        let mut state = state_with(Phase::Idle, vec![item("i1", ItemState::Open, &[])]);
        update(&mut state, Msg::Key(Key::Ctrl('d')));
        let effects = update(&mut state, Msg::Key(Key::Ctrl('d')));
        assert_eq!(effects, vec![Effect::Quit { code: 0 }]);
    }

    /// Esc on a typed answer keeps it for its item, so reopening the prompt shows the words again,
    /// while an empty prompt leaves no draft behind for a reopen to restore.
    #[test]
    fn close_keeps_a_typed_answer_for_the_reopen() {
        let mut state = state_on_inbox();
        state.inbox.rows = vec![item("i1", ItemState::Open, &[])];

        open_docked(&mut state);
        update(&mut state, Msg::Key(Key::Char('t')));
        for c in "later".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        assert_eq!(buffer_of(&state), "later");

        let effects = update(&mut state, Msg::Key(Key::Esc));
        assert!(effects.is_empty());
        assert!(state.overlay.is_none());
        assert_eq!(
            state.answer_drafts,
            vec![(ItemId("i1".to_string()), "later".to_string())]
        );

        open_docked(&mut state);
        assert_eq!(phase_of(&state), Some(Phase::Typing));
        assert_eq!(buffer_of(&state), "later");

        let mut state = state_on_inbox();
        state.inbox.rows = vec![item("i1", ItemState::Open, &[])];
        update(&mut state, Msg::Key(Key::Enter));
        let effects = update(&mut state, Msg::Key(Key::Esc));
        assert!(effects.is_empty());
        assert!(state.answer_drafts.is_empty());
    }

    /// A refused answer whose panel was already closed goes back to its item, so a refusal that
    /// lands after Esc keeps the typed words. An approval and one of the item's own options are
    /// keys rather than typed text, so neither leaves a draft.
    #[test]
    fn refusal_after_close_keeps_the_typed_answer_for_the_reopen() {
        let mut state = state_on_inbox();
        state.inbox.rows = vec![item("i1", ItemState::Open, &[])];

        open_docked(&mut state);
        update(&mut state, Msg::Key(Key::Char('t')));
        for c in "later".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        let answered = update(&mut state, Msg::Key(Key::Enter));
        assert_eq!(answered, answer("later", Scope::Once));
        assert_eq!(phase_of(&state), Some(Phase::Sending));

        // The send is still out, so the panel leaves with the answer it is waiting for and no
        // draft, because the text it carried is already on its way.
        let effects = update(&mut state, Msg::Key(Key::Esc));
        assert!(effects.is_empty());
        assert!(state.overlay.is_none());
        assert!(state.answer_drafts.is_empty());

        let effects = update(
            &mut state,
            Msg::Answered {
                id: ItemId("i1".to_string()),
                text: "later".to_string(),
                scope: Scope::Once,
                outcome: Err(AnswerError {
                    kind: FailKind::Exit(4),
                    refusal: Some("answer-not-approver".to_string()),
                    rerun: None,
                    line: "bots: answer-not-approver".to_string(),
                }),
            },
        );
        assert!(effects.is_empty());
        assert_eq!(
            state.answer_drafts,
            vec![(ItemId("i1".to_string()), "later".to_string())]
        );

        open_docked(&mut state);
        assert_eq!(phase_of(&state), Some(Phase::Typing));
        assert_eq!(buffer_of(&state), "later");

        for text in ["approve", "ship it"] {
            let mut state = state_on_inbox();
            state.inbox.rows = vec![item("i1", ItemState::Open, &["ship it", "hold"])];

            update(&mut state, Msg::Key(Key::Enter));
            update(&mut state, Msg::Key(Key::Esc));
            let effects = update(
                &mut state,
                Msg::Answered {
                    id: ItemId("i1".to_string()),
                    text: text.to_string(),
                    scope: Scope::Once,
                    outcome: Err(AnswerError {
                        kind: FailKind::Exit(4),
                        refusal: None,
                        rerun: None,
                        line: "bots: answer-not-approver".to_string(),
                    }),
                },
            );
            assert!(effects.is_empty());
            assert!(state.answer_drafts.is_empty(), "{text} left a draft");
        }
    }

    /// A landed answer issues no read of its own, so the outcome word stays until the next poll.
    #[test]
    fn outcome_word_stays_until_the_next_poll() {
        let mut state = state_on_inbox();
        state.now = 1_000;
        state.next_poll_at = 6_000;
        state.inbox.generation = 1;
        state.inbox.in_flight = false;
        state.inbox.rows = vec![item("i1", ItemState::Open, &[])];

        open_docked(&mut state);
        let effects = update(&mut state, Msg::Key(Key::Char('y')));
        assert_eq!(effects, answer("approve", Scope::Once));
        assert!(!effects
            .iter()
            .any(|effect| matches!(effect, Effect::Fetch { .. })));
        assert!(!effects
            .iter()
            .any(|effect| matches!(effect, Effect::FetchRefresh { .. })));

        let effects = update(
            &mut state,
            Msg::Answered {
                id: ItemId("i1".to_string()),
                text: "approve".to_string(),
                scope: Scope::Once,
                outcome: Ok(AnswerOk { warning: None }),
            },
        );
        assert!(effects.is_empty());
        assert!(state.overlay.is_none());
        assert_eq!(state.answered.len(), 1);
        assert_eq!(state.answered[0].outcome, Outcome::Approved);

        let effects = update(&mut state, Msg::Tick { now: 2_000 });
        assert!(effects.is_empty());
        assert_eq!(state.answered.len(), 1);

        update(
            &mut state,
            fetched(1, vec![item("i1", ItemState::Open, &[])]),
        );
        assert_eq!(state.answered.len(), 1);

        let effects = update(&mut state, Msg::Tick { now: 6_000 });
        assert_eq!(
            effects,
            vec![
                Effect::FetchRefresh {
                    reads: vec![
                        (Surface::Inbox, 2),
                        (Surface::Activity, 1),
                        (Surface::Status, 1)
                    ],
                },
                Effect::Fetch {
                    surface: Surface::Board,
                    bot: None,
                    generation: 1
                },
                Effect::FetchGrants { generation: 1 },
            ]
        );

        update(&mut state, fetched(2, Vec::new()));
        assert!(state.answered.is_empty());
    }

    /// A refresh that drops the item moves the overlay on, and a reply moves it by the refusal it carries.
    #[test]
    fn overlay_moves_on_refresh_and_reply() {
        for phase in [
            Phase::Idle,
            Phase::Typing,
            Phase::Refused("bots: answer-not-approver".to_string()),
        ] {
            let mut state = state_with(phase.clone(), vec![item("i1", ItemState::Open, &[])]);
            update(&mut state, fetched(1, Vec::new()));
            assert_eq!(
                phase_of(&state),
                Some(Phase::Gone),
                "dropped from {phase:?}"
            );

            let mut state = state_with(phase.clone(), vec![item("i1", ItemState::Open, &[])]);
            update(
                &mut state,
                fetched(1, vec![item("i1", ItemState::Expired, &[])]),
            );
            assert_eq!(
                phase_of(&state),
                Some(Phase::Gone),
                "expired from {phase:?}"
            );
        }

        let mut state = state_with(Phase::Sending, vec![item("i1", ItemState::Open, &[])]);
        update(&mut state, fetched(1, Vec::new()));
        assert_eq!(phase_of(&state), Some(Phase::Sending));

        let mut state = state_with(Phase::Sending, vec![item("i1", ItemState::Open, &[])]);
        update(
            &mut state,
            answered(
                "i1",
                Err(AnswerError {
                    kind: FailKind::Exit(4),
                    refusal: Some("item-answered-differently".to_string()),
                    rerun: None,
                    line: "bots: item-answered-differently".to_string(),
                }),
            ),
        );
        assert_eq!(phase_of(&state), Some(Phase::Gone));

        let mut state = state_with(Phase::Sending, vec![item("i1", ItemState::Open, &[])]);
        update(
            &mut state,
            answered(
                "i1",
                Err(AnswerError {
                    kind: FailKind::Exit(4),
                    refusal: Some("item-busy".to_string()),
                    rerun: None,
                    line: "bots: item-busy".to_string(),
                }),
            ),
        );
        assert_eq!(
            phase_of(&state),
            Some(Phase::Refused("bots: item-busy".to_string()))
        );

        let mut state = state_with(Phase::Sending, Vec::new());
        update(
            &mut state,
            answered(
                "i1",
                Err(AnswerError {
                    kind: FailKind::Exit(4),
                    refusal: Some("item-busy".to_string()),
                    rerun: None,
                    line: "bots: item-busy".to_string(),
                }),
            ),
        );
        assert_eq!(phase_of(&state), Some(Phase::Gone));

        let mut state = state_with(Phase::Sending, vec![item("i1", ItemState::Open, &[])]);
        update(
            &mut state,
            answered(
                "i1",
                Err(AnswerError {
                    kind: FailKind::Timeout,
                    refusal: None,
                    rerun: None,
                    line: "bots-ui: answer timed out after 30s, it may have landed".to_string(),
                }),
            ),
        );
        assert_eq!(
            phase_of(&state),
            Some(Phase::Refused(
                "bots-ui: answer timed out after 30s, it may have landed".to_string()
            ))
        );

        let mut state = state_with(Phase::Sending, vec![item("i1", ItemState::Open, &[])]);
        update(
            &mut state,
            answered("other", Ok(AnswerOk { warning: None })),
        );
        assert_eq!(phase_of(&state), Some(Phase::Sending));
    }

    /// A paste adds text to a typed line and never answers, opens a row or leaves the overlay alone.
    #[test]
    fn paste_appends_only_while_typing() {
        let mut state = state_with(Phase::Typing, vec![item("i1", ItemState::Open, &[])]);
        let open = state.overlay.as_mut().expect("the overlay is open");
        open.buffer = "a".to_string();
        open.caret = open.buffer.chars().count();
        let effects = update(&mut state, Msg::Paste("y\nz\r".to_string()));
        assert!(effects.is_empty());
        assert_eq!(buffer_of(&state), "ay z ");

        let mut state = state_with(Phase::Idle, vec![item("i1", ItemState::Open, &[])]);
        let effects = update(&mut state, Msg::Paste("y\nz\r".to_string()));
        assert!(effects.is_empty());
        assert_eq!(phase_of(&state), Some(Phase::Idle));
        assert_eq!(buffer_of(&state), "");

        let mut state = state_on_inbox();
        state.inbox.rows = vec![item("i1", ItemState::Open, &[])];
        let effects = update(&mut state, Msg::Paste("y\n".to_string()));
        assert!(effects.is_empty());
        assert!(state.overlay.is_none());
    }

    /// Opening an item reads its state, its answered mark and the answers already out.
    #[test]
    fn open_item_picks_its_phase() {
        let mut state = state_on_inbox();
        state.inbox.rows = vec![item("i1", ItemState::Expired, &[])];
        open_docked(&mut state);
        assert_eq!(phase_of(&state), Some(Phase::Gone));

        let mut state = state_on_inbox();
        state.inbox.rows = vec![item("i1", ItemState::Open, &[])];
        state.answered.push(AnsweredRow {
            id: ItemId("i1".to_string()),
            outcome: Outcome::Approved,
            inbox_generation: 0,
        });
        open_docked(&mut state);
        assert_eq!(phase_of(&state), Some(Phase::Gone));

        let mut state = state_on_inbox();
        state.inbox.rows = vec![item("i1", ItemState::Open, &[])];
        state.pending_answers.push(ItemId("i1".to_string()));
        open_docked(&mut state);
        assert_eq!(phase_of(&state), Some(Phase::Sending));

        let mut state = state_on_inbox();
        let listed = item("i1", ItemState::Open, &["email", "chat"]);
        state.inbox.rows = vec![listed.clone()];
        open_docked(&mut state);
        let overlay = state.overlay.as_ref().expect("the overlay is open");
        assert_eq!(overlay.phase, Phase::Idle);
        assert_eq!(
            overlay.options,
            vec!["email".to_string(), "chat".to_string()]
        );
        assert_eq!(overlay.item, listed);

        let mut state = state_on_inbox();
        state.inbox.rows = vec![item("i1", ItemState::Open, &[])];
        update(&mut state, Msg::Key(Key::Enter));
        assert!(state.overlay.is_none());
    }

    /// The clock every grant test reads, so the grant row names a fixed end.
    const GRANT_NOW: i64 = 1_795_641_244_000;

    /// The id the grant item carries, so a test can open it by name.
    const GRANT_ID: &str = "20261125T211204Z-7c1e9a40";

    /// The decision item that carries a grant, the one shape the grant row is offered on.
    fn grant_item() -> InboxItem {
        InboxItem {
            id: ItemId(GRANT_ID.to_string()),
            bot_id: "hello".to_string(),
            question: "Ship the release?".to_string(),
            state: ItemState::Open,
            grants: Some(crate::model::Grant {
                kind: "send".to_string(),
                rung: "kind".to_string(),
            }),
            ..InboxItem::default()
        }
    }

    /// A state at the given size with the grant item listed and opened, so keys resolve against the overlay.
    fn grant_state(cols: u16, rows: u16) -> State {
        let mut state = State {
            size: Size { cols, rows },
            now: GRANT_NOW,
            ..State::default()
        };
        state.inbox.rows = vec![grant_item()];
        open_docked(&mut state);
        state
    }

    /// A decision item that carries a grant lists the grant as row two, and no other shape does.
    /// An item the runtime raised itself carries a kind, so it lists no grant row.
    #[test]
    fn ui_30_a_decision_item_with_a_grant_lists_the_grant_as_row_two() {
        let state = grant_state(80, 24);
        let overlay = state.overlay.as_ref().expect("the overlay is open");
        assert_eq!(
            list_rows(overlay),
            vec![
                ListRow::Approve,
                ListRow::Grant,
                ListRow::Deny,
                ListRow::Type
            ]
        );
        assert_eq!(
            row_label(
                overlay,
                ListRow::Grant,
                &overlay.item.bot_id,
                1,
                GRANT_NOW,
                utc
            ),
            "Approve and stop asking for send from hello until 22:14"
        );

        let mut bare = overlay.clone();
        bare.item.grants = None;
        assert_eq!(
            list_rows(&bare),
            vec![ListRow::Approve, ListRow::Deny, ListRow::Type]
        );

        let mut other = overlay.clone();
        let grant = other
            .item
            .grants
            .as_mut()
            .expect("the item carries a grant");
        grant.kind = "other".to_string();
        // No grant names the kind other, but a bypass covers it.
        assert_eq!(
            list_rows(&other),
            vec![
                ListRow::Approve,
                ListRow::Bypass,
                ListRow::Deny,
                ListRow::Type
            ]
        );

        let mut choice = overlay.clone();
        choice.options = vec!["email".to_string(), "chat".to_string()];
        assert_eq!(
            list_rows(&choice),
            vec![
                ListRow::Choice(0),
                ListRow::Choice(1),
                ListRow::Deny,
                ListRow::Type
            ]
        );

        let mut typing = overlay.clone();
        typing.phase = Phase::Typing;
        assert_eq!(
            list_rows(&typing),
            vec![ListRow::Approve, ListRow::Deny, ListRow::Type]
        );

        let mut failure = overlay.clone();
        failure.item.kind = Some("failure-notice".to_string());
        assert_eq!(
            list_rows(&failure),
            vec![ListRow::Approve, ListRow::Deny, ListRow::Type]
        );

        let mut proposal = overlay.clone();
        proposal.item.kind = Some("memory-proposal".to_string());
        assert_eq!(
            list_rows(&proposal),
            vec![ListRow::Approve, ListRow::Deny, ListRow::Type]
        );
    }

    /// The grant row and its confirming question name the end of the standing grant in the zone
    /// the state reads, with the hour and the minute and no zone word, so the operator meets the
    /// time their own clock will show.
    #[test]
    fn ui_30_the_grant_expiry_reads_as_a_local_time() {
        fn plus_hour(_: EpochMs) -> i64 {
            3_600
        }
        let mut state = grant_state(80, 24);
        let overlay = state.overlay.as_ref().expect("the overlay is open");
        assert_eq!(
            row_label(
                overlay,
                ListRow::Grant,
                &overlay.item.bot_id,
                1,
                GRANT_NOW,
                utc
            ),
            "Approve and stop asking for send from hello until 22:14"
        );
        assert_eq!(
            row_label(
                overlay,
                ListRow::Grant,
                &overlay.item.bot_id,
                1,
                GRANT_NOW,
                plus_hour
            ),
            "Approve and stop asking for send from hello until 23:14"
        );

        state.overlay_view.confirm = true;
        let overlay = state.overlay.as_ref().expect("the overlay is open");
        assert_eq!(
            crate::layout::overlay::grant_confirm_text(&state, overlay),
            Some("Approve this and stop asking for send from hello until 22:14?".to_string())
        );
        state.local_offset = plus_hour;
        let overlay = state.overlay.as_ref().expect("the overlay is open");
        assert_eq!(
            crate::layout::overlay::grant_confirm_text(&state, overlay),
            Some("Approve this and stop asking for send from hello until 23:14?".to_string())
        );
    }

    /// Esc on the confirm line goes back to the list with the cursor on the grant row.
    #[test]
    fn ui_30_esc_on_the_confirm_line_goes_back_to_the_grant_row() {
        let mut state = grant_state(80, 24);
        update(&mut state, Msg::Key(Key::Char('2')));
        assert!(state.overlay_view.confirm);

        let effects = update(&mut state, Msg::Key(Key::Esc));
        assert!(effects.is_empty(), "{effects:?}");
        assert_eq!(phase_of(&state), Some(Phase::Idle));
        assert!(!state.overlay_view.confirm);
        assert_eq!(state.overlay_view.cursor, Some(1));

        let effects = update(&mut state, Msg::Key(Key::Char('y')));
        assert_eq!(
            effects,
            vec![Effect::Answer {
                id: ItemId(GRANT_ID.to_string()),
                text: "approve".to_string(),
                scope: Scope::Once,
            }]
        );
    }

    /// A decision whose kind a bypass reaches offers the bypass as row three; its digit opens the
    /// confirm line, the arrows move its length within 1 to 24 hours, Esc goes back to its row and
    /// Enter sends the bypass at the length shown. An ungated kind, the grant item's send, offers
    /// no bypass row.
    #[test]
    fn a_bypass_row_confirms_at_the_length_the_arrows_chose() {
        let ungated = grant_state(80, 24);
        let overlay = ungated.overlay.as_ref().expect("the overlay is open");
        assert!(!list_rows(overlay).contains(&ListRow::Bypass));

        let mut state = State {
            size: Size { cols: 80, rows: 24 },
            now: GRANT_NOW,
            ..State::default()
        };
        let mut item = grant_item();
        if let Some(grant) = item.grants.as_mut() {
            grant.kind = "write".to_string();
        }
        state.inbox.rows = vec![item];
        open_docked(&mut state);
        let overlay = state.overlay.as_ref().expect("the overlay is open");
        assert_eq!(list_rows(overlay).get(2), Some(&ListRow::Bypass));

        update(&mut state, Msg::Key(Key::Char('3')));
        assert!(state.overlay_view.confirm);
        assert!(cond(&state).bypassing);
        update(&mut state, Msg::Key(Key::Left));
        assert_eq!(state.overlay_view.bypass_hours(), 1);
        for _ in 0..5 {
            update(&mut state, Msg::Key(Key::Right));
        }
        assert_eq!(state.overlay_view.bypass_hours(), 24);
        update(&mut state, Msg::Key(Key::Left));
        update(&mut state, Msg::Key(Key::Left));
        assert_eq!(state.overlay_view.bypass_hours(), 4);

        let effects = update(&mut state, Msg::Key(Key::Esc));
        assert!(effects.is_empty(), "{effects:?}");
        assert!(!state.overlay_view.confirm);
        assert_eq!(state.overlay_view.cursor, Some(2));

        update(&mut state, Msg::Key(Key::Char('3')));
        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert_eq!(
            effects,
            vec![Effect::Answer {
                id: ItemId(GRANT_ID.to_string()),
                text: "approve".to_string(),
                scope: Scope::Bypass(4),
            }]
        );
    }

    /// The standing grant needs its confirm line first, so the confirm key on its own grants nothing.
    #[test]
    fn grant_key_without_the_confirm_step_grants_nothing() {
        let mut state = grant_state(80, 24);
        let overlay = state.overlay.as_ref().expect("the overlay is open");
        assert!(
            list_rows(overlay).contains(&ListRow::Grant),
            "the item offers a grant row"
        );
        assert!(!state.overlay_view.confirm, "no confirm line is open");

        let effects = apply(&mut state, Action::GrantConfirm);
        assert!(
            !effects.iter().any(|effect| matches!(
                effect,
                Effect::Answer {
                    scope: Scope::Always(_),
                    ..
                }
            )),
            "a grant fired without its confirm line: {effects:?}"
        );
        assert!(effects.is_empty(), "{effects:?}");
        assert_eq!(phase_of(&state), Some(Phase::Idle));
        assert!(!state.overlay_view.confirm);
        assert!(state.pending_answers.is_empty());
        assert!(!cond(&state).confirming);
    }

    /// A gone item closes the confirm line, so no key sends the grant it named.
    #[test]
    fn ui_30_a_gone_item_closes_the_confirm_line() {
        let mut state = grant_state(80, 24);
        update(&mut state, Msg::Key(Key::Char('2')));
        assert!(state.overlay_view.confirm);

        state.inbox.rows = Vec::new();
        reconcile_overlay(&mut state);

        assert_eq!(phase_of(&state), Some(Phase::Gone));
        assert!(!state.overlay_view.confirm);
        assert!(!cond(&state).confirming);
    }

    #[test]
    fn esc_produces_no_answer_effect() {
        let mut state = State::default();
        let effects = update(&mut state, Msg::Key(Key::Esc));
        assert!(!effects
            .iter()
            .any(|effect| matches!(effect, Effect::Answer { .. })));

        let mut state = State {
            overlay: Some(overlay(Phase::Idle)),
            ..State::default()
        };
        let effects = apply(&mut state, Action::Close);
        assert!(!effects
            .iter()
            .any(|effect| matches!(effect, Effect::Answer { .. })));
    }
}
