// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Switch Tests
// ───────────────────────────────────────────────────────────────────

//! A switch of bots while a card is open: the words typed into the card are kept for their
//! item, nothing is sent, the question still waits, and going back shows the words again.

use super::support::*;
use bots_tui::ids::ItemId;
use bots_tui::keys::Key;
use bots_tui::model::ItemState;
use bots_tui::state::card::Answer;
use bots_tui::state::{AnswerDraft, Scope};

/// Alt+S over an open permission folds the question away, as the fold key does, and opens the
/// bots list. Before the repair the key resolved to no action on the card's stack, so the list
/// never opened and the key did nothing.
#[test]
fn alt_s_opens_the_list_over_an_open_permission() {
    let mut state = open(permission());
    assert_eq!(opened(&state), Some(ASKED), "the permission card is open");
    let effects = press(&mut state, Key::Alt('s'));
    assert!(
        state.list_open,
        "Alt+S opens the bots list over the open permission"
    );
    assert_eq!(opened(&state), None, "the question is folded away");
    assert_eq!(
        state.closed_questions,
        vec![ItemId(ASKED.to_string())],
        "the question waits folded, as the fold key leaves it"
    );
    assert!(
        sent(&effects).is_none(),
        "Alt+S answers nothing: {effects:?}"
    );
    let asked = state
        .inbox
        .rows
        .iter()
        .find(|row| row.id == ItemId(ASKED.to_string()))
        .expect("the question still stands in the inbox");
    assert_eq!(asked.state, ItemState::Open, "the question was answered");
    assert!(asked.answer.is_none(), "the question gained an answer");
}

/// Closing the list with Esc or Alt+S on the same bot brings the question back as it was:
/// unanswered, not a guest, with nothing chosen, so a choice still needs its own step before
/// Enter sends. A yes chosen before the fold does not survive it.
#[test]
fn closing_the_list_brings_the_question_back_unanswered() {
    for close in [Key::Esc, Key::Alt('s')] {
        let mut state = open(permission());
        press(&mut state, Key::Char('1'));
        assert_eq!(card(&state).chosen(), Some(Answer::Yes));
        press(&mut state, Key::Alt('s'));
        assert!(state.list_open, "{close:?}: the list is open");
        assert_eq!(
            opened(&state),
            None,
            "{close:?}: the question is folded away"
        );
        // Close the list without drawing a frame, as keys that arrive together do.
        let effects = press_blind(&mut state, close);
        assert!(!state.list_open, "{close:?}: the list closes");
        assert!(
            sent(&effects).is_none(),
            "{close:?} sent an answer: {effects:?}"
        );
        assert_eq!(
            opened(&state),
            Some(ASKED),
            "{close:?}: the question comes back"
        );
        assert!(
            !card(&state).is_guest(),
            "{close:?}: the card holds the keys as it did before"
        );
        assert_eq!(
            card(&state).chosen(),
            None,
            "{close:?}: nothing is armed when it comes back"
        );
        // An Enter before a frame drew the card sends nothing.
        let effects = press_blind(&mut state, Key::Enter);
        assert!(
            effects.is_empty(),
            "{close:?}: an Enter before a frame sends nothing: {effects:?}"
        );
        show(&mut state);
        // After the wait Enter still sends nothing while nothing is chosen.
        assert!(
            sent(&press_blind(&mut state, Key::Enter)).is_none(),
            "{close:?}: Enter with nothing chosen sends nothing"
        );
        show(&mut state);
        // A choice still needs its own step, and only the step after it sends.
        press(&mut state, Key::Char('1'));
        assert_eq!(card(&state).chosen(), Some(Answer::Yes));
        assert_eq!(
            sent(&press(&mut state, Key::Enter)),
            Some(&call("approve", Some(Scope::Once))),
            "{close:?}: the card answers once a choice stands"
        );
    }
}

/// What was typed into the deny editor survives the list: the fold keeps the words for their
/// item while the list stands, and the question comes back with the words on its card.
#[test]
fn a_typed_reason_survives_the_list() {
    let mut state = open(permission());
    // The deny editor: the no answer opens the line for a reason.
    press(&mut state, Key::Char('3'));
    assert_eq!(card(&state).chosen(), Some(Answer::No));
    assert!(card(&state).words_open(), "the deny editor is open");
    type_text(&mut state, "not on a Friday");
    assert_eq!(card(&state).words(), "not on a Friday");
    let effects = press(&mut state, Key::Alt('s'));
    assert!(state.list_open, "the list is open over the folded question");
    assert_eq!(opened(&state), None, "the question is folded away");
    assert!(
        sent(&effects).is_none(),
        "Alt+S answers nothing: {effects:?}"
    );
    assert_eq!(
        state.answer_drafts,
        vec![AnswerDraft {
            item: ItemId(ASKED.to_string()),
            question: "q1".to_string(),
            text: "not on a Friday".to_string(),
            note: String::new(),
        }],
        "the words are kept for their item while the list stands"
    );
    let effects = press(&mut state, Key::Esc);
    assert!(
        sent(&effects).is_none(),
        "closing the list sent an answer: {effects:?}"
    );
    assert_eq!(opened(&state), Some(ASKED), "the question comes back");
    assert_eq!(
        card(&state).words(),
        "not on a Friday",
        "the words are back on the card"
    );
    assert_eq!(
        card(&state).chosen(),
        None,
        "nothing is armed when it comes back"
    );
    assert!(
        state.answer_drafts.is_empty(),
        "the kept words moved back onto the card"
    );
}

/// Keys pressed in the list over a folded question never reach the question: no key sends an
/// answer, and the question still waits unanswered. Alt+J, Alt+K and Alt+N keep what they do.
#[test]
fn keys_pressed_in_the_list_never_answer() {
    for key in [
        Key::Enter,
        Key::Up,
        Key::Down,
        Key::Char('1'),
        Key::Char('3'),
        Key::Char('y'),
        Key::Char('n'),
        Key::Alt('j'),
        Key::Alt('k'),
        Key::Alt('n'),
    ] {
        let mut state = open(permission());
        type_text(&mut state, "my reason");
        press(&mut state, Key::Alt('s'));
        assert!(
            state.list_open,
            "{key:?}: the list is open over the folded question"
        );
        let effects = press(&mut state, key);
        assert!(
            sent(&effects).is_none(),
            "{key:?} in the list sent an answer: {effects:?}"
        );
        let asked = state
            .inbox
            .rows
            .iter()
            .find(|row| row.id == ItemId(ASKED.to_string()))
            .expect("the question still stands in the inbox");
        assert_eq!(
            asked.state,
            ItemState::Open,
            "{key:?} answered the question"
        );
        assert!(asked.answer.is_none(), "{key:?} gained an answer");
    }
}

/// Alt+N over an open card keeps what it does: it opens the next waiting question, choosing and
/// sending nothing, and the question left behind still waits with its words kept for their item.
#[test]
fn alt_n_over_a_card_never_answers() {
    let mut state = open_among(vec![
        item(ASKED, "hello", permission()),
        item(OTHER, "digest", permission()),
    ]);
    type_text(&mut state, "my reason");
    let effects = press(&mut state, Key::Alt('n'));
    assert!(
        sent(&effects).is_none(),
        "Alt+N sent an answer: {effects:?}"
    );
    assert_eq!(
        opened(&state),
        Some(OTHER),
        "Alt+N opens the next waiting question"
    );
    let asked = state
        .inbox
        .rows
        .iter()
        .find(|row| row.id == ItemId(ASKED.to_string()))
        .expect("the question still stands in the inbox");
    assert_eq!(asked.state, ItemState::Open, "Alt+N answered the question");
    assert!(asked.answer.is_none(), "Alt+N gained an answer");
    assert_eq!(
        state.answer_drafts,
        vec![AnswerDraft {
            item: ItemId(ASKED.to_string()),
            question: "q1".to_string(),
            text: "my reason".to_string(),
            note: String::new(),
        }],
        "the words are kept for their item"
    );
}

/// For a question and for a permission: words typed into the open card survive a switch of
/// bots. Nothing is sent on either switch, the question still waits unanswered in the inbox,
/// the words are kept for their item while the card is away, and switching back reopens the
/// card with the words on it.
#[test]
fn a_switch_of_bots_with_an_open_question_keeps_the_words_and_the_question() {
    for fields in [replies(), permission()] {
        let mut state = open_among(vec![
            item(ASKED, "hello", fields.clone()),
            item(OTHER, "digest", fields.clone()),
        ]);
        let mut effects = type_text(&mut state, "my words");
        assert_eq!(card(&state).words(), "my words");
        // Switch to the other bot with the card open, as Alt+J does from the card.
        effects.extend(press(&mut state, Key::Alt('j')));
        assert_eq!(
            state.chat_view.bot.as_ref().map(|bot| bot.0.as_str()),
            Some("digest"),
            "the switch did not move the page"
        );
        assert_ne!(
            opened(&state),
            Some(ASKED),
            "the card stayed open on the bot it left"
        );
        // Nothing was sent, and the question still waits unanswered.
        assert!(
            sent(&effects).is_none(),
            "the switch sent an answer: {effects:?}"
        );
        let asked = state
            .inbox
            .rows
            .iter()
            .find(|row| row.id == ItemId(ASKED.to_string()))
            .expect("the question still stands in the inbox");
        assert_eq!(asked.state, ItemState::Open, "the question was answered");
        assert!(asked.answer.is_none(), "the question gained an answer");
        // The words are kept for their item while the card is away.
        assert_eq!(
            state.answer_drafts,
            vec![AnswerDraft {
                item: ItemId(ASKED.to_string()),
                question: "q1".to_string(),
                text: "my words".to_string(),
                note: String::new(),
            }],
            "the words were not kept for their item"
        );
        // Switch back: the card reopens with the words on it, and still nothing is sent.
        effects.extend(press(&mut state, Key::Alt('k')));
        assert_eq!(
            state.chat_view.bot.as_ref().map(|bot| bot.0.as_str()),
            Some("hello"),
            "the way back did not return the page"
        );
        assert_eq!(
            opened(&state),
            Some(ASKED),
            "going back did not reopen the question"
        );
        assert_eq!(
            card(&state).words(),
            "my words",
            "the words did not come back onto the card"
        );
        assert!(
            state.answer_drafts.is_empty(),
            "the kept words did not move onto the card"
        );
        assert!(
            sent(&effects).is_none(),
            "going back sent an answer: {effects:?}"
        );
    }
}
