// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Card Tests
// ───────────────────────────────────────────────────────────────────

//! Choosing an answer: which keys choose, which one sends and how the card is left.

use serde_json::json;

use super::click::{answer, cell, click, open_with_mouse, send, slide};
use super::support::*;
use bots_tui::keys::Key;
use bots_tui::state::card::Answer;
use bots_tui::state::{Effect, Scope, Zone};

/// Nothing is chosen when a card opens, a number chooses and `Enter` sends what stood on the screen.
#[test]
fn a_yes_takes_two_presses() {
    let mut state = open(permission());
    assert_eq!(card(&state).chosen(), None);
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "nothing is chosen"
    );
    assert!(press(&mut state, Key::Char('1')).is_empty());
    assert_eq!(card(&state).chosen(), Some(Answer::Yes));
    let effects = press(&mut state, Key::Enter);
    assert_eq!(sent(&effects), Some(&call("approve", Some(Scope::Once))));
}

/// A number and `Enter` that arrive together choose, and the answer waits for a second `Enter`.
#[test]
fn a_burst_chooses_and_does_not_send() {
    let mut state = open(permission());
    press_blind(&mut state, Key::Char('1'));
    assert!(press_blind(&mut state, Key::Enter).is_empty());
    assert_eq!(card(&state).chosen(), Some(Answer::Yes));
    show(&mut state);
    assert!(sent(&press(&mut state, Key::Enter)).is_some());
}

/// The first arrow down highlights the first answer and the first arrow up highlights the last
/// one. The arrows choose nothing by themselves.
#[test]
fn the_arrows_highlight_where_everything_is_in_view() {
    let mut state = open(permission());
    press(&mut state, Key::Down);
    assert_eq!(card(&state).chosen_number(), None);
    assert_eq!(card(&state).highlighted_number(), Some(1));
    press(&mut state, Key::Down);
    assert_eq!(card(&state).chosen_number(), None);
    assert_eq!(card(&state).highlighted_number(), Some(2));
    let mut state = open(permission());
    press(&mut state, Key::Up);
    assert_eq!(card(&state).chosen_number(), None);
    assert_eq!(card(&state).highlighted_number(), Some(3));
}

/// A highlighted yes is chosen by Enter and only the next Enter sends it.
#[test]
fn a_highlighted_yes_needs_enter_to_choose_and_enter_to_send() {
    let mut state = open(permission());
    press(&mut state, Key::Down);
    assert_eq!(card(&state).chosen(), None);
    assert_eq!(card(&state).highlighted_number(), Some(1));
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "the first Enter chooses and sends nothing"
    );
    assert_eq!(card(&state).chosen(), Some(Answer::Yes));
    assert_eq!(card(&state).highlighted_number(), None);
    assert!(text(&state).contains("Enter to send"), "{}", text(&state));
    let effects = press(&mut state, Key::Enter);
    assert_eq!(sent(&effects), Some(&call("approve", Some(Scope::Once))));
}

/// An untouched permission still allows nothing after the highlight left it, even with two
/// Enters pressed.
#[test]
fn two_enters_on_an_untouched_permission_still_allow_nothing_after_the_highlight_left() {
    let mut state = open(permission());
    press(&mut state, Key::Down);
    assert_eq!(card(&state).highlighted_number(), Some(1));
    state.card.as_mut().expect("a card").leave();
    show(&mut state);
    assert_eq!(card(&state).chosen(), None);
    assert_eq!(card(&state).highlighted_number(), None);
    assert!(press(&mut state, Key::Enter).is_empty());
    assert!(press(&mut state, Key::Enter).is_empty());
    assert_eq!(card(&state).chosen(), None);
    assert_eq!(card(&state).highlighted_number(), None);
}

/// The second answer carries its end, which the arrows change, and is sent as a permission.
#[test]
fn a_permission_is_sent_with_its_end() {
    let mut state = open(permission());
    press(&mut state, Key::Char('2'));
    press(&mut state, Key::Left);
    assert!(
        text(&state).contains("until ‹ tomorrow 05:14 ›"),
        "{:#?}",
        rows(&state)
    );
    let effects = press(&mut state, Key::Enter);
    let expected = call("approve", Some(Scope::Always(8)));
    assert_eq!(sent(&effects), Some(&expected));
}

/// A permission for one place names that place in the call.
#[test]
fn a_permission_for_a_place_names_it() {
    let mut fields = permission();
    fields["args"] = json!({ "channel": "#releases", "text": "Out now" });
    fields["kindShown"] = json!("post");
    fields["standing"] = json!({
        "offer": true, "kind": "post", "covers": "place",
        "target": { "type": "channel", "value": "#releases" }, "maxHours": 1
    });
    let mut state = open(fields);
    press(&mut state, Key::Char('2'));
    let effects = press(&mut state, Key::Enter);
    let call = sent(&effects).expect("the permission is sent");
    assert_eq!(call.target.as_deref(), Some("channel:#releases"));
    assert_eq!(call.scope, Some(Scope::Always(1)));
}

/// A question that offers no permission has a second answer nobody can choose.
#[test]
fn an_answer_that_cannot_be_given_is_not_chosen() {
    let mut fields = permission();
    fields["standing"] = json!({ "offer": false, "because": "two-actions" });
    let mut state = open(fields);
    press(&mut state, Key::Char('2'));
    assert_eq!(card(&state).chosen(), None);
    press(&mut state, Key::Down);
    press(&mut state, Key::Down);
    assert_eq!(
        card(&state).highlighted_number(),
        Some(3),
        "the arrow goes past it"
    );
    assert_eq!(
        card(&state).chosen_number(),
        None,
        "the arrows choose nothing"
    );
}

/// `Esc` takes the choice back, then folds what was opened, then leaves the question waiting.
#[test]
fn esc_goes_back_one_step_at_a_time() {
    let mut state = open(long_permission());
    press(&mut state, Key::Ctrl('o'));
    press(&mut state, Key::Char('3'));
    press(&mut state, Key::Esc);
    assert_eq!(card(&state).chosen(), None);
    assert!(card(&state).is_opened(), "the opened text stays open");
    press(&mut state, Key::Esc);
    assert!(!card(&state).is_opened());
    assert!(press(&mut state, Key::Esc).is_empty());
    assert_eq!(opened(&state), None);
    assert_eq!(
        state.closed_questions.len(),
        1,
        "it rests until it is opened again"
    );
}

/// Leaving for the bots or for the next question chooses nothing and keeps the words.
#[test]
fn leaving_keeps_the_words_and_no_choice() {
    for key in [Key::Tab, Key::Ctrl('n')] {
        let mut state = open_among(vec![
            item(ASKED, "hello", permission()),
            item(OTHER, "digest", replies()),
        ]);
        type_text(&mut state, "Move them first");
        press(&mut state, key);
        assert_ne!(opened(&state), Some(ASKED), "{key:?} leaves the card");
        if key == Key::Tab {
            assert_eq!(state.zone, Zone::Panel);
        }
        press(&mut state, Key::Ctrl('n'));
        while opened(&state) != Some(ASKED) {
            press(&mut state, Key::Ctrl('n'));
        }
        assert_eq!(card(&state).chosen(), None, "{key:?}");
        press(&mut state, Key::Char('3'));
        assert_eq!(card(&state).words(), "Move them first", "{key:?}");
    }
}

/// A reply goes out as the bot wrote it and approves nothing.
#[test]
fn a_reply_is_sent_without_a_scope() {
    let mut state = open(replies());
    press(&mut state, Key::Char('2'));
    let effects = press(&mut state, Key::Enter);
    assert_eq!(sent(&effects), Some(&call("#general", None)));
}

/// A proposal is bound to the text that was shown and starts no run that could wait.
#[test]
fn a_skill_is_confirmed_with_the_digest_of_its_text() {
    let mut state = open(json!({
        "kind": "skill-proposal",
        "question": "Propose skill notes?",
        "asked": null,
        "proposal": {
            "bot": "hello", "name": "notes", "body": "# Notes\n",
            "placeholder": false, "draftDigest": "9f2c",
        },
    }));
    press(&mut state, Key::Char('1'));
    let effects = press(&mut state, Key::Enter);
    let call = sent(&effects).expect("the skill is confirmed");
    assert_eq!((call.text.as_str(), call.hold), ("confirm", None));
    assert_eq!(call.shown.as_deref(), Some("9f2c"));
}

/// Both kinds take two steps and wait for a frame, by keys: nothing is sent before a second
/// step, and an `Enter` that arrives with the choice, before a frame showed it, sends nothing.
#[test]
fn two_steps_and_the_wait_hold_for_both_kinds_by_keys() {
    for (fields, expected) in [
        (permission(), call("approve", Some(Scope::Once))),
        (replies(), call("#releases", None)),
    ] {
        let mut state = open(fields);
        assert!(
            sent(&press(&mut state, Key::Enter)).is_none(),
            "nothing is chosen, so Enter sends nothing"
        );
        assert_eq!(card(&state).chosen(), None);
        press_blind(&mut state, Key::Char('1'));
        assert_eq!(card(&state).chosen_number(), Some(1));
        assert!(
            sent(&press_blind(&mut state, Key::Enter)).is_none(),
            "an Enter in the same burst as the choice sends nothing"
        );
        assert_eq!(card(&state).chosen_number(), Some(1), "the choice stays");
        show(&mut state);
        assert_eq!(sent(&press(&mut state, Key::Enter)), Some(&expected));
    }
}

/// Both kinds take two steps and wait for a frame, by clicks: a click on an answer chooses and
/// never sends, and a click on `Send` before a frame showed the choice sends nothing either.
#[test]
fn two_steps_and_the_wait_hold_for_both_kinds_by_clicks() {
    for (fields, expected) in [
        (permission(), call("approve", Some(Scope::Once))),
        (replies(), call("#releases", None)),
    ] {
        let mut state = open_with_mouse(fields);
        let at = cell(&state, answer(1));
        assert!(
            sent(&click_blind(&mut state, at)).is_none(),
            "a click on an answer never sends"
        );
        assert_eq!(card(&state).chosen_number(), Some(1));
        let at = cell(&state, send);
        assert!(
            sent(&click_blind(&mut state, at)).is_none(),
            "a Send click before a frame showed the choice sends nothing"
        );
        assert_eq!(card(&state).chosen_number(), Some(1), "the choice stays");
        show(&mut state);
        assert_eq!(sent(&click(&mut state, send)), Some(&expected));
    }
}

/// A fast double click on `Send` sends one answer: the first click sends and puts the answer
/// out, and the second finds a card that takes no answer any more.
#[test]
fn a_fast_double_click_on_send_sends_one_answer() {
    for (fields, expected) in [
        (permission(), call("approve", Some(Scope::Once))),
        (replies(), call("#releases", None)),
    ] {
        let mut state = open_with_mouse(fields);
        click(&mut state, answer(1));
        let at = cell(&state, send);
        let mut effects = slide(&mut state, at, at);
        effects.extend(slide(&mut state, at, at));
        let calls: Vec<_> = effects
            .iter()
            .filter_map(|effect| match effect {
                Effect::SendAnswer(call) => Some(call),
                _ => None,
            })
            .collect();
        assert_eq!(calls.len(), 1, "a fast double click sent {calls:?}");
        assert_eq!(calls[0], &expected);
    }
}
