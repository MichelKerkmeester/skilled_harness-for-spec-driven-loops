// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Replies
// ───────────────────────────────────────────────────────────────────

//! Answers and operator verbs in the reducer: what is sent and what comes back.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::{BotId, ItemId};
use crate::keys::Key;
use crate::model::Answer;

use super::overlay::{on_card_verb, overlay_on_answered};
use super::reads::refresh;
use crate::state::{
    AnswerError, AnswerOk, AnsweredRow, Effect, LastSaid, Outcome, Receipt, Scope, Source, State,
    StatusLine, TakeBack, Verb,
};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// How long after `Ctrl+X` one more `Ctrl` key is dropped.
const SECOND_HALF_MS: i64 = 1_000;

/// The answers a key gives, which no operator typed.
const PLAIN_ANSWERS: [&str; 7] = [
    "approve", "deny", "yes", "no", "confirm", "reject", "dismiss",
];

/// Stores one write's reply and marks the answered row.
pub fn on_answered(
    state: &mut State,
    id: ItemId,
    text: String,
    scope: Scope,
    outcome: Result<AnswerOk, AnswerError>,
) {
    state.pending_answers.retain(|pending| pending != &id);
    match &outcome {
        Ok(ok) => {
            match &ok.warning {
                Some(warning) => {
                    state.last_error = Some(StatusLine {
                        source: Source::Answer,
                        text: warning.clone(),
                    });
                }
                None => {
                    if matches!(&state.last_error, Some(line) if line.source == Source::Answer) {
                        state.last_error = None;
                    }
                }
            }
            let word = match scope {
                Scope::Deny => Outcome::Denied,
                Scope::Always(_) | Scope::Bypass(_) => Outcome::Approved,
                Scope::Once if text == "approve" => Outcome::Approved,
                Scope::Once => Outcome::Answered,
            };
            state.answered.push(AnsweredRow {
                id: id.clone(),
                outcome: word,
                inbox_generation: state.inbox.generation,
            });
            keep_said(state, &id, &text, scope, word);
        }
        Err(error) => {
            // A typed answer the card no longer holds goes back to its item's draft, so an answer
            // pressed after Esc keeps its words. A plain yes or no and one of the item's own
            // replies are keys rather than typed text, so none of them is kept.
            let left = state.overlay.as_ref().is_none_or(|open| open.item_id != id);
            // A batch answer is never kept as one draft text: its card, left or open, holds
            // every pick by question already.
            let batch_sent = state
                .overlay_view
                .sent
                .iter()
                .any(|sent| sent.call.id == id && !sent.call.answers.is_empty());
            let typed = left
                && !batch_sent
                && !matches!(scope, Scope::Always(_) | Scope::Bypass(_))
                && !PLAIN_ANSWERS.contains(&text.as_str())
                && !state
                    .inbox
                    .rows
                    .iter()
                    .any(|row| row.id == id && row.options.contains(&text));
            if typed {
                super::overlay::stash_answer_draft(state, id.clone(), text.clone());
            }
            // The open card says itself what went wrong.
            if left {
                state.last_error = Some(StatusLine {
                    source: Source::Answer,
                    text: error.line.clone(),
                });
            }
        }
    }
    if outcome.is_ok() {
        leave_receipt(state, &id, &text, scope);
        state.note_given(&id);
        if matches!(scope, Scope::Always(_)) {
            // The talk says whether the permission stands, so the list of them is read at once.
            state.grants_read_at = None;
            state.next_poll_at = state.now;
        }
    }
    overlay_on_answered(state, &id, &outcome);
}

/// Keeps what this answer said for the bot that got it, in place of the one before.
fn keep_said(state: &mut State, id: &ItemId, text: &str, scope: Scope, outcome: Outcome) {
    let mut sent = state.overlay_view.sent.iter();
    let found = sent
        .find(|sent| &sent.call.id == id)
        .map(|sent| (sent.bot.clone(), sent.call.answers.clone()));
    let Some((bot, answers)) = found else {
        return;
    };
    let scope = match scope {
        Scope::Deny => "deny",
        Scope::Always(_) | Scope::Bypass(_) => "always",
        Scope::Once => "once",
    };
    state.last_said.retain(|said| said.bot != bot);
    state.last_said.push(LastSaid {
        id: id.clone(),
        bot,
        outcome,
        answer: Answer {
            text: text.to_string(),
            scope: Some(scope.to_string()),
            answers,
            ..Answer::default()
        },
        at: state.now,
        taken_back_at: None,
        page_due: Some(state.timelines.generation),
    });
}

/// Leaves the receipt line on the shown bot's page when an answer to its question landed: the
/// decision in words. The card may be left by then, or the answer came from the menu.
///
/// The page keeps showing the bot that was answered, so the bots column's selection follows it to
/// the group its new state puts it in rather than jumping to the next bot.
fn leave_receipt(state: &mut State, id: &ItemId, text: &str, scope: Scope) {
    let on_card = state
        .overlay
        .as_ref()
        .filter(|open| state.overlay_view.on_card && &open.item_id == id)
        .map(|open| &open.item);
    let shown = state.chat_view.bot.as_ref();
    let listed = || {
        let mut rows = state.inbox.rows.iter();
        rows.find(|item| &item.id == id && shown.is_some_and(|bot| bot.0 == item.bot_id))
    };
    let Some(item) = on_card.or_else(listed) else {
        return;
    };
    let words = match scope {
        Scope::Deny => "You said no".to_string(),
        Scope::Always(_) | Scope::Bypass(_) => "You said yes".to_string(),
        Scope::Once if matches!(text, "approve" | "yes" | "confirm") => "You said yes".to_string(),
        Scope::Once if matches!(text, "no" | "reject") => "You said no".to_string(),
        // A batch text is the joined rendering, so the receipt counts its questions.
        Scope::Once if item.questions.len() > 1 => {
            format!("Sent {} answers", item.questions.len())
        }
        Scope::Once if item.options.iter().any(|option| option == text) => {
            format!("Sent \"{text}\"")
        }
        Scope::Once => "Sent your answer".to_string(),
    };
    let bot = item.bot_id.clone();
    super::lists::rest_waiting(state, &bot);
    state.receipt = Some(Receipt {
        bot,
        item_id: id.clone(),
        words,
        denied: scope == Scope::Deny || matches!(text, "no" | "reject"),
    });
}

/// Sends one operator verb on one bot and marks it pending, so its reply can be matched to it.
pub fn send_verb(state: &mut State, verb: Verb, bot: BotId) -> Vec<Effect> {
    state.pending_verbs.push((verb, bot.clone()));
    vec![Effect::Verb { verb, bot }]
}

/// Takes one operator verb's reply: a refusal takes the status row and a landed verb reads again.
pub fn on_verb_sent(
    state: &mut State,
    verb: Verb,
    bot: BotId,
    outcome: Result<AnswerOk, AnswerError>,
) -> Vec<Effect> {
    // One reply takes one pending entry, so two verbs on the same bot keep their own places.
    if let Some(index) = state
        .pending_verbs
        .iter()
        .position(|pending| pending.0 == verb && pending.1 == bot)
    {
        state.pending_verbs.remove(index);
    }
    // A notice that asked for the verb closes once the verb landed.
    let mut effects = on_card_verb(state, verb, &bot, &outcome);
    match outcome {
        Err(error) => {
            state.last_error = Some(StatusLine {
                source: Source::Verb,
                text: error.line,
            });
            effects
        }
        Ok(ok) => {
            if matches!(&state.last_error, Some(line) if line.source == Source::Verb) {
                state.last_error = None;
            }
            if let Some(warning) = ok.warning {
                state.last_error = Some(StatusLine {
                    source: Source::Verb,
                    text: warning,
                });
            }
            effects.extend(refresh(state));
            effects
        }
    }
}

/// Stops the run a bot is at work on. One a message from here started is stopped where it was sent,
/// so the message comes back when the bot kept nothing of it.
pub(super) fn stop_run(state: &mut State, bot: BotId) -> Vec<Effect> {
    let view = &mut state.chat_view;
    if view
        .sending
        .as_ref()
        .is_none_or(|sending| sending.bot != bot)
    {
        return send_verb(state, Verb::Stop, bot);
    }
    // One stop for each message: a second one would only signal the command again.
    match std::mem::replace(&mut view.stopping, true) {
        true => Vec::new(),
        false => vec![Effect::ChatStop],
    }
}

/// Takes the newest answer back, for the menu, which names it also while something is typed.
pub(super) fn take_back_newest(state: &mut State) -> Vec<Effect> {
    match state.take_back_offer() {
        Some(offer) => take_back(state, offer.item),
        None => Vec::new(),
    }
}

/// Takes the newest answer back, for the key. While the message box or the line for words holds
/// text the key does nothing, because it opens other keys in an editor's line.
pub fn take_back_key(state: &mut State) -> Vec<Effect> {
    state.overlay_view.took_back_at = Some(state.now);
    let typing = state
        .card
        .as_ref()
        .is_some_and(|card| card.words_open() && !card.words().is_empty());
    if typing || !state.chat_view.draft.is_empty() {
        return Vec::new();
    }
    take_back_newest(state)
}

/// Whether this key is the second half of a habit from an editor's line, where `Ctrl+X` opens the
/// way to another key. It is dropped once, and only within a second.
pub fn drops_after_take_back(state: &mut State, key: Key) -> bool {
    let Some(at) = state.overlay_view.took_back_at else {
        return false;
    };
    let late = state.now.saturating_sub(at) > SECOND_HALF_MS;
    if key == Key::Ctrl('x') && !late {
        return false;
    }
    state.overlay_view.took_back_at = None;
    !late && matches!(key, Key::Ctrl(_))
}

/// Takes the answer of one item back, for the menu and a click. One press asks once.
pub fn take_back(state: &mut State, id: ItemId) -> Vec<Effect> {
    if let Some(given) = state
        .overlay_view
        .given
        .as_mut()
        .filter(|given| given.item == id)
    {
        if given.asked || given.fate.is_some() {
            return Vec::new();
        }
        given.asked = true;
    }
    vec![Effect::TakeBack { id }]
}

/// Stores what a take back did. A question that is open again shows as any question that came by
/// itself, once the read it asks for lists it.
pub fn on_took_back(
    state: &mut State,
    id: ItemId,
    outcome: Result<TakeBack, AnswerError>,
) -> Vec<Effect> {
    let given = state
        .overlay_view
        .given
        .as_mut()
        .filter(|given| given.item == id);
    match outcome {
        Err(error) => {
            if let Some(given) = given {
                given.asked = false;
            }
            state.last_error = Some(StatusLine {
                source: Source::Answer,
                text: error.line,
            });
            Vec::new()
        }
        Ok(fate) => {
            if let Some(given) = given {
                given.asked = false;
                given.fate = Some(fate);
            }
            if let Some(said) = state.last_said.iter_mut().find(|said| said.id == id) {
                said.taken_back_at = Some(state.now);
                said.page_due = Some(state.timelines.generation);
            }
            if fate == TakeBack::Reopened {
                state.answered.retain(|mark| mark.id != id);
                state.closed_questions.retain(|closed| closed != &id);
                state.receipt = state.receipt.take().filter(|receipt| receipt.item_id != id);
                // The permission given with it is gone too.
                state.grants_read_at = None;
            }
            refresh(state)
        }
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::super::test_support::*;
    use super::*;
    use crate::ids::Surface;
    use crate::state::{Msg, Remote};
    use crate::update::reads::on_fetched;
    use crate::update::update;

    #[test]
    fn answered_issues_no_fetch() {
        let mut state = State::default();
        let effects = update(
            &mut state,
            Msg::Answered {
                id: ItemId("x".to_string()),
                text: "approve".to_string(),
                scope: Scope::Once,
                outcome: Ok(AnswerOk { warning: None }),
            },
        );
        assert!(effects.is_empty());
        assert_eq!(state.answered.len(), 1);
        assert_eq!(state.answered[0].id, ItemId("x".to_string()));
        assert_eq!(state.answered[0].outcome, Outcome::Approved);

        let mut state = State::default();
        let effects = update(
            &mut state,
            Msg::Answered {
                id: ItemId("y".to_string()),
                text: "deny".to_string(),
                scope: Scope::Deny,
                outcome: Ok(AnswerOk { warning: None }),
            },
        );
        assert!(effects.is_empty());
        assert_eq!(state.answered.len(), 1);
        assert_eq!(state.answered[0].outcome, Outcome::Denied);
    }

    #[test]
    fn outcome_word_survives_an_older_read() {
        let mut state = State {
            inbox: Remote {
                rows: vec![item("x"), item("y")],
                generation: 1,
                in_flight: true,
                ..Remote::default()
            },
            ..State::default()
        };
        let generation = state.inbox.generation;
        on_answered(
            &mut state,
            ItemId("x".to_string()),
            "approve".to_string(),
            Scope::Once,
            Ok(AnswerOk { warning: None }),
        );
        assert_eq!(state.answered.len(), 1);
        assert_eq!(state.answered[0].inbox_generation, generation);

        on_fetched(
            &mut state,
            Surface::Inbox,
            generation,
            inbox_read(vec![item("y")]),
        );
        assert_eq!(state.answered.len(), 1);
        assert!(state
            .inbox
            .rows
            .iter()
            .any(|row| row.id == ItemId("x".to_string())));

        let effects = refresh(&mut state);
        assert!(
            effects.iter().any(|effect| matches!(
                effect,
                Effect::FetchRefresh { reads, .. } if reads.contains(&(Surface::Inbox, generation + 1))
            )),
            "{effects:?}"
        );

        on_fetched(
            &mut state,
            Surface::Inbox,
            generation + 1,
            inbox_read(vec![item("y")]),
        );
        assert!(state.answered.is_empty());
        assert!(!state
            .inbox
            .rows
            .iter()
            .any(|row| row.id == ItemId("x".to_string())));
    }
}

#[cfg(test)]
mod verb_tests {
    use super::*;
    use crate::state::{FailKind, Msg};
    use crate::update::update;

    /// Sending a verb hands the worker one write and remembers it until its reply lands.
    #[test]
    fn io_12_send_verb_queues_one_write_and_marks_it_pending() {
        let mut state = State::default();
        let effects = send_verb(&mut state, Verb::Pause, BotId("digest".to_string()));
        assert_eq!(
            effects,
            vec![Effect::Verb {
                verb: Verb::Pause,
                bot: BotId("digest".to_string()),
            }]
        );
        assert_eq!(
            state.pending_verbs,
            vec![(Verb::Pause, BotId("digest".to_string()))]
        );
    }

    /// A landed verb clears its pending entry, drops an old verb line and reads the screen again.
    #[test]
    fn io_12_landed_verb_clears_pending_and_reads_again() {
        let mut state = State {
            pending_verbs: vec![(Verb::Pause, BotId("digest".to_string()))],
            last_error: Some(StatusLine {
                source: Source::Verb,
                text: "old".to_string(),
            }),
            ..State::default()
        };

        let effects = update(
            &mut state,
            Msg::VerbSent {
                verb: Verb::Pause,
                bot: BotId("digest".to_string()),
                outcome: Ok(AnswerOk { warning: None }),
            },
        );

        assert!(
            effects
                .iter()
                .any(|effect| matches!(effect, Effect::Fetch { .. } | Effect::FetchRefresh { .. })),
            "{effects:?}"
        );
        assert!(state.pending_verbs.is_empty());
        assert_eq!(state.last_error, None);
    }

    /// A refused verb draws its own line on the status row and asks for no read.
    #[test]
    fn io_12_refused_verb_draws_its_line_and_reads_nothing() {
        let mut state = State {
            pending_verbs: vec![(Verb::Pause, BotId("digest".to_string()))],
            ..State::default()
        };

        let effects = update(
            &mut state,
            Msg::VerbSent {
                verb: Verb::Pause,
                bot: BotId("digest".to_string()),
                outcome: Err(AnswerError {
                    kind: FailKind::Exit(4),
                    refusal: None,
                    rerun: None,
                    line: "bots: bot-disabled".to_string(),
                }),
            },
        );

        assert!(effects.is_empty(), "{effects:?}");
        assert!(state.pending_verbs.is_empty());
        assert_eq!(
            state.last_error,
            Some(StatusLine {
                source: Source::Verb,
                text: "bots: bot-disabled".to_string(),
            })
        );
    }
}
