// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Fold Tests
// ───────────────────────────────────────────────────────────────────

//! The fold key: one key puts the open card away and the same key brings it back, and neither
//! way answers anything.

use super::support::*;
use bots_tui::ids::ItemId;
use bots_tui::keys::Key;
use bots_tui::state::card::Answer;
use bots_tui::state::{ChatMode, Scope};

/// Folding puts the card away with its words kept and the question still waiting, and the same
/// key brings the card back with the words it had.
#[test]
fn a_folded_card_waits_and_comes_back_with_its_words() {
    for fields in [permission(), own_words()] {
        let mut state = open(fields);
        type_text(&mut state, "move them first");
        assert_eq!(card(&state).words(), "move them first");
        let effects = press(&mut state, Key::Ctrl(']'));
        assert!(sent(&effects).is_none(), "folding answers nothing");
        assert_eq!(opened(&state), None, "the card is folded away");
        assert_eq!(
            state.closed_questions,
            vec![ItemId(ASKED.to_string())],
            "the question still waits"
        );
        let effects = press(&mut state, Key::Ctrl(']'));
        assert!(sent(&effects).is_none(), "the way back answers nothing");
        assert_eq!(opened(&state), Some(ASKED), "the same card is back");
        assert_eq!(
            card(&state).words(),
            "move them first",
            "the words are back"
        );
    }
}

/// Ctrl+5, the form a plain terminal sends for the same byte, folds and brings back the same
/// card.
#[test]
fn ctrl_5_does_the_same() {
    for fields in [permission(), own_words()] {
        let mut state = open(fields);
        type_text(&mut state, "move them first");
        press(&mut state, Key::Ctrl('5'));
        assert_eq!(opened(&state), None, "Ctrl+5 folds the card away");
        assert_eq!(
            state.closed_questions,
            vec![ItemId(ASKED.to_string())],
            "the question still waits"
        );
        press(&mut state, Key::Ctrl('5'));
        assert_eq!(opened(&state), Some(ASKED), "Ctrl+5 brings the card back");
        assert_eq!(
            card(&state).words(),
            "move them first",
            "the words are back"
        );
    }
}

/// While the card is folded away, typing reaches the message box and nothing goes to the
/// question, and the way back keeps both the card's words and the draft.
#[test]
fn typing_while_folded_answers_nothing() {
    for fields in [permission(), own_words()] {
        let mut state = open(fields);
        type_text(&mut state, "move them first");
        press(&mut state, Key::Ctrl(']'));
        assert_eq!(opened(&state), None, "the card is folded away");
        let effects = type_text(&mut state, "run the tests");
        assert!(sent(&effects).is_none(), "typing answers nothing");
        assert_eq!(opened(&state), None, "typing opens no card");
        assert_eq!(
            state.chat_view.draft, "run the tests",
            "the typing reaches the message box"
        );
        assert_eq!(state.chat_view.mode, ChatMode::Typing);
        assert_eq!(
            state.closed_questions,
            vec![ItemId(ASKED.to_string())],
            "the question still waits"
        );
        press(&mut state, Key::Ctrl(']'));
        assert_eq!(opened(&state), Some(ASKED), "the card is back");
        assert_eq!(
            card(&state).words(),
            "move them first",
            "the card's words are back"
        );
        assert_eq!(state.chat_view.draft, "run the tests", "the draft stays");
    }
}

/// A card that comes back starts its wait again: an Enter pressed right after it opened, before
/// a frame drew it, sends nothing.
#[test]
fn an_enter_right_after_it_opened_again_sends_nothing() {
    // A question whose only answer is the operator's words could send them at once, so the wait
    // is what stands between the reopened card and a blind Enter.
    let mut state = open(own_words());
    type_text(&mut state, "the note says hello");
    press(&mut state, Key::Ctrl(']'));
    press_blind(&mut state, Key::Ctrl(']'));
    assert_eq!(
        opened(&state),
        Some(ASKED),
        "the same key brings the card back"
    );
    let effects = press_blind(&mut state, Key::Enter);
    assert!(
        effects.is_empty(),
        "an Enter before a frame drew the card sends nothing: {effects:?}"
    );
    show(&mut state);
    // Own words stand on the send line before they go: one Enter more.
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "the first Enter confirms"
    );
    show(&mut state);
    assert_eq!(
        sent(&press(&mut state, Key::Enter)),
        Some(&call("the note says hello", None)),
        "once a frame has drawn, Enter sends what stands on it"
    );

    // A permission comes back with nothing chosen, so the yes chosen before the fold does not
    // go out from an Enter pressed right after it opened.
    let mut state = open(permission());
    press(&mut state, Key::Char('1'));
    assert_eq!(card(&state).chosen(), Some(Answer::Yes));
    press(&mut state, Key::Ctrl(']'));
    press_blind(&mut state, Key::Ctrl(']'));
    assert_eq!(
        opened(&state),
        Some(ASKED),
        "the same key brings the card back"
    );
    assert_eq!(
        card(&state).chosen(),
        None,
        "nothing is chosen when it comes back"
    );
    let effects = press_blind(&mut state, Key::Enter);
    assert!(
        effects.is_empty(),
        "an Enter before a frame drew the card sends nothing: {effects:?}"
    );
    show(&mut state);
    press(&mut state, Key::Char('1'));
    assert_eq!(
        sent(&press(&mut state, Key::Enter)),
        Some(&call("approve", Some(Scope::Once))),
        "the card answers again once a frame has drawn"
    );
}
