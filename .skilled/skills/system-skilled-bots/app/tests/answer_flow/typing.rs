// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Typing Tests
// ───────────────────────────────────────────────────────────────────

//! The operator's own words on a card: how they open, how they are edited and what they are sent as.

use super::batch::three_fields;
use super::support::*;
use bots_tui::keys::Key;
use bots_tui::state::card::Answer;
use bots_tui::state::Scope;

/// The first letter opens the line of No, and the words go back as a No with a reason. The first
/// `Enter` shows them on the send line, the second sends.
#[test]
fn words_on_a_permission_are_a_no() {
    let mut state = open(permission());
    type_text(&mut state, "yes, but move 3 of them first");
    assert_eq!(card(&state).chosen(), Some(Answer::No));
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "the first Enter only confirms"
    );
    show(&mut state);
    let effects = press(&mut state, Key::Enter);
    let expected = call("yes, but move 3 of them first", Some(Scope::Deny));
    assert_eq!(sent(&effects), Some(&expected));
}

/// `yes` typed whole takes its letters and two times `Enter`. The first one only chooses.
#[test]
fn a_typed_yes_chooses_and_does_not_send() {
    for word in ["y", "yes", "OK", "approve"] {
        let mut state = open(permission());
        type_text(&mut state, word);
        assert!(press(&mut state, Key::Enter).is_empty(), "{word}");
        assert_eq!(card(&state).chosen(), Some(Answer::Yes), "{word}");
        assert_eq!(card(&state).words(), "");
        let effects = press(&mut state, Key::Enter);
        assert_eq!(sent(&effects), Some(&call("approve", Some(Scope::Once))));
    }
}

/// A plain No needs no words. A word typed into its editor stands on the send line first.
#[test]
fn a_no_without_words_is_a_plain_no() {
    for (word, confirms) in [("", false), ("no", true)] {
        let mut state = open(permission());
        press(&mut state, Key::Char('3'));
        type_text(&mut state, word);
        if confirms {
            assert!(
                press(&mut state, Key::Enter).is_empty(),
                "the first Enter confirms"
            );
            show(&mut state);
        }
        let effects = press(&mut state, Key::Enter);
        assert_eq!(sent(&effects), Some(&call("deny", Some(Scope::Deny))));
    }
}

/// On an open line a number chooses until a character stands there, and is text after it. On the
/// only line there is it is always text.
#[test]
fn a_digit_is_text_once_words_stand() {
    let mut state = open(permission());
    press(&mut state, Key::Char('3'));
    press(&mut state, Key::Char('1'));
    assert_eq!(card(&state).chosen(), Some(Answer::Yes));
    press(&mut state, Key::Char('3'));
    type_text(&mut state, "a1");
    assert_eq!(card(&state).words(), "a1");

    let mut state = open(own_words());
    type_text(&mut state, "1");
    assert_eq!(card(&state).words(), "1");
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "the first Enter only confirms"
    );
    show(&mut state);
    assert!(sent(&press(&mut state, Key::Enter)).is_some());
}

/// An empty line sends nothing where only words answer.
#[test]
fn an_empty_line_sends_nothing() {
    let mut state = open(own_words());
    assert!(press(&mut state, Key::Enter).is_empty());
    let mut state = open(replies());
    press(&mut state, Key::Char('3'));
    type_text(&mut state, " ");
    assert!(press(&mut state, Key::Enter).is_empty());
}

/// The line is edited as a shell edits its own, and a new line sends nothing.
#[test]
fn the_words_are_edited_like_a_shell_line() {
    let mut state = open(permission());
    type_text(&mut state, "movethem now");
    for _ in 0..8 {
        press(&mut state, Key::Left);
    }
    press(&mut state, Key::Char(' '));
    assert_eq!(card(&state).words(), "move them now");
    press(&mut state, Key::Ctrl('e'));
    press(&mut state, Key::Ctrl('w'));
    assert_eq!(card(&state).words(), "move them ");
    press(&mut state, Key::Ctrl('y'));
    press(&mut state, Key::Backspace);
    assert!(press(&mut state, Key::Ctrl('j')).is_empty());
    type_text(&mut state, "ok");
    assert_eq!(card(&state).words(), "move them no\nok");
    press(&mut state, Key::Ctrl('a'));
    press(&mut state, Key::Backspace);
    assert_eq!(card(&state).words(), "move them nook");
}

/// The arrow up walks the rows of the words and leaves the line at its first row. Leaving the
/// line chooses nothing: the words are kept and the highlight stands on the neighbour.
#[test]
fn the_arrows_walk_the_words_and_leave_them_at_their_ends() {
    let mut state = open(permission());
    type_text(&mut state, "one");
    press(&mut state, Key::Ctrl('j'));
    type_text(&mut state, "two");
    press(&mut state, Key::Up);
    assert_eq!(
        (card(&state).caret(), card(&state).chosen_number()),
        (3, Some(3))
    );
    press(&mut state, Key::Up);
    assert_eq!(
        card(&state).chosen_number(),
        None,
        "leaving the words chooses nothing"
    );
    assert_eq!(
        card(&state).highlighted_number(),
        Some(2),
        "the highlight stands on the neighbour"
    );
    press(&mut state, Key::Down);
    assert_eq!(card(&state).words(), "one\ntwo", "the words are kept");
}

/// Own words stand on the short send line first, and Esc there goes back to the words with
/// nothing lost. A typed letter does the same.
#[test]
fn esc_on_the_send_line_of_own_words_keeps_them() {
    let mut state = open(own_words());
    type_text(&mut state, "keep the phone sizes");
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "the first Enter confirms"
    );
    assert!(card(&state).words_confirmed());
    show(&mut state);
    assert!(
        press(&mut state, Key::Esc).is_empty(),
        "Esc stays on the card"
    );
    assert!(!card(&state).words_confirmed());
    assert_eq!(card(&state).words(), "keep the phone sizes");
    assert_eq!(card(&state).chosen(), Some(Answer::Own));
    // Any typed letter comes back to the same words too.
    assert!(press(&mut state, Key::Enter).is_empty());
    assert!(card(&state).words_confirmed());
    show(&mut state);
    press(&mut state, Key::Char('!'));
    assert!(!card(&state).words_confirmed());
    assert_eq!(card(&state).words(), "keep the phone sizes!");
}

/// Words above the limit of the runtime are kept and not sent.
#[test]
fn too_many_words_are_not_sent() {
    let mut state = open(permission());
    let long = "a".repeat(2_120);
    bots_tui::update::update(&mut state, bots_tui::state::Msg::Paste(long));
    show(&mut state);
    assert!(press(&mut state, Key::Enter).is_empty());
    assert!(text(&state).contains("Too long by 120 characters."));
}

/// `Something else` keeps the typed words for the send line: the first Enter shows them in
/// quotes and sends nothing, the second sends them, empty words send nothing, and on a batch
/// the words stay on their own tab and leave only from the Send screen.
#[test]
fn something_else_keeps_typed_words_for_the_send_line() {
    // The last answer of a question with options is Something else, and a number chooses it.
    let mut state = open(replies());
    press(&mut state, Key::Char('3'));
    assert_eq!(card(&state).chosen(), Some(Answer::Other));
    type_text(&mut state, "post it here");
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "the first Enter only shows the words on the send line"
    );
    assert!(card(&state).words_confirmed());
    assert!(
        text(&state).contains("“post it here”"),
        "the words stand in quotes on the send line: {}",
        text(&state)
    );
    let effects = press(&mut state, Key::Enter);
    assert_eq!(sent(&effects), Some(&call("post it here", None)));

    // Empty words are not sent.
    let mut state = open(replies());
    press(&mut state, Key::Char('3'));
    type_text(&mut state, " ");
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "empty words send nothing"
    );
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "empty words send nothing"
    );

    // On a batch the words stay on their own tab and leave only from the Send screen.
    let mut state = open(three_fields());
    press(&mut state, Key::Char('3'));
    type_text(&mut state, "own words");
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "the first Enter only confirms the words"
    );
    let effects = press(&mut state, Key::Enter);
    assert!(sent(&effects).is_none(), "a batch tab Enter sends nothing");
    assert_eq!(
        card(&state).tab(),
        1,
        "the Enter puts the words aside and moves to the next question"
    );
    assert_eq!(card(&state).batch_answers()[0].text, "own words");
    // The other questions take their answers; Enter on the last one sends nothing.
    press(&mut state, Key::Char('1'));
    press(&mut state, Key::Enter);
    press(&mut state, Key::Char('1'));
    let effects = press(&mut state, Key::Enter);
    assert!(
        sent(&effects).is_none(),
        "Enter on the last question sends nothing"
    );
    press(&mut state, Key::Tab);
    assert!(card(&state).on_review(), "Tab opens the Send screen");
    let effects = press(&mut state, Key::Enter);
    let call = sent(&effects).expect("one Enter on Send sends").clone();
    assert_eq!(call.answers.len(), 3);
    assert_eq!(call.answers[0].text, "own words");
    assert_eq!(call.answers[1].text, "daily");
    assert_eq!(call.answers[2].text, "nobody");
}
