// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow No Write Tests
// ───────────────────────────────────────────────────────────────────

//! What must never answer: fast typing on a card that opened by itself, a click, a paste and the
//! keys that leave.

use super::support::*;
use bots_tui::ids::ItemId;
use bots_tui::keys::Key;
use bots_tui::state::card::Answer;
use bots_tui::state::{ChatMode, Msg};
use bots_tui::update::update;

/// `↑ Enter` is the habit that sends the last message again. It answers nothing.
#[test]
fn up_and_enter_answer_nothing_on_a_guest() {
    for fields in [permission(), replies(), own_words()] {
        let mut state = open_itself(fields);
        state.now += 2_000;
        assert!(press(&mut state, Key::Up).is_empty());
        assert!(press(&mut state, Key::Enter).is_empty());
        assert_eq!(card(&state).chosen(), None);
        assert!(card(&state).is_guest());
    }
}

/// A sentence typed two seconds after a card opened by itself goes to the message box, letter by
/// letter, and the question rests.
#[test]
fn a_sentence_goes_to_the_message_box() {
    for fields in [permission(), own_words()] {
        let mut state = open_itself(fields);
        state.now += 2_000;
        let effects = type_text(&mut state, "run the tests");
        assert!(sent(&effects).is_none());
        assert_eq!(opened(&state), None);
        assert_eq!(state.chat_view.draft, "run the tests");
        assert_eq!(state.chat_view.mode, ChatMode::Typing);
        assert_eq!(state.closed_questions, vec![ItemId(ASKED.to_string())]);
    }
}

/// A number in the first second goes to the message box. The clock can be a second old, so it needs
/// two of its own to be sure of one. After it the number takes the card, and one
/// burst with `Enter` still sends nothing.
#[test]
fn a_number_takes_a_guest_after_a_quiet_second() {
    let mut state = open_itself(permission());
    state.now += 1_900;
    press(&mut state, Key::Char('1'));
    assert_eq!(opened(&state), None);
    assert_eq!(state.chat_view.draft, "1");

    let mut state = open_itself(permission());
    state.now += 2_000;
    press_blind(&mut state, Key::Char('1'));
    assert!(press_blind(&mut state, Key::Enter).is_empty());
    assert_eq!(card(&state).chosen(), Some(Answer::Yes));
    assert!(!card(&state).is_guest(), "the operator took it");
}

/// `Esc` on a card that opened by itself goes to the page, and the question rests.
#[test]
fn esc_on_a_guest_goes_to_the_page() {
    let mut state = open_itself(permission());
    state.chat_view.mode = ChatMode::Typing;
    press(&mut state, Key::Esc);
    assert_eq!(opened(&state), None);
    assert_eq!(state.chat_view.mode, ChatMode::Main);
    assert_eq!(state.closed_questions.len(), 1);
}

/// A paste is words. It never chooses by its number, never sends, and a guest leaves it to the
/// message box.
#[test]
fn a_paste_never_answers() {
    let mut state = open(permission());
    update(&mut state, Msg::Paste("1\r\nyes\n".to_string()));
    assert_eq!(card(&state).words(), "1\nyes\n");
    assert_eq!(card(&state).chosen(), Some(Answer::No));

    let mut state = open_itself(permission());
    update(&mut state, Msg::Paste("1".to_string()));
    assert_eq!(opened(&state), None);
    assert_eq!(state.chat_view.draft, "1");
}

/// `Ctrl+C` and a letter without a place for words answer nothing.
#[test]
fn leaving_and_stray_keys_answer_nothing() {
    let mut state = open(permission());
    press(&mut state, Key::Char('1'));
    let effects = press(&mut state, Key::Ctrl('c'));
    assert!(sent(&effects).is_none());
    assert_eq!(opened(&state), None);

    let mut state = open(serde_json::json!({ "kind": "memory-proposal" }));
    press(&mut state, Key::Char('y'));
    assert_eq!(card(&state).chosen(), None);
    assert!(sent(&press(&mut state, Key::Enter)).is_none());
}

/// A question that runs out while its card is open takes no answer any more.
#[test]
fn a_question_that_ran_out_takes_no_answer() {
    let mut state = open(permission());
    press(&mut state, Key::Char('1'));
    state.now += 5 * 3_600_000;
    assert!(press(&mut state, Key::Enter).is_empty());
    assert!(text(&state).contains("EXPIRED"), "{:#?}", rows(&state));
    press(&mut state, Key::Esc);
    assert_eq!(opened(&state), None);
}
