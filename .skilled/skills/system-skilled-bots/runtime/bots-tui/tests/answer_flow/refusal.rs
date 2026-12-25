// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Refusal Tests
// ───────────────────────────────────────────────────────────────────

//! What a card says after an answer that did not land, that nobody replied to or that came too late.

use serde_json::json;

use super::support::*;
use bots_tui::ids::ItemId;
use bots_tui::keys::Key;
use bots_tui::state::card::Answer;
use bots_tui::state::{Msg, Scope, State};
use bots_tui::update::update;

/// The card of a permission whose yes is out.
fn yes_out() -> State {
    let mut state = open(permission());
    press(&mut state, Key::Char('1'));
    assert!(sent(&press(&mut state, Key::Enter)).is_some());
    state
}

fn yes() -> bots_tui::state::AnswerCall {
    call("approve", Some(Scope::Once))
}

/// The question answered by somebody, as a read lists it.
fn answered_as(answer: serde_json::Value) -> Vec<bots_tui::model::InboxItem> {
    let mut fields = permission();
    fields["state"] = json!("answered");
    fields["answer"] = answer;
    vec![item(ASKED, "hello", fields)]
}

/// A refusal for good offers no answer again.
#[test]
fn a_person_who_may_not_answer_gets_no_second_try() {
    for code in ["answer-not-approver", "not-approver-for-kind"] {
        let mut state = yes_out();
        reply(&mut state, &yes(), refusal(code));
        assert!(text(&state).contains("Not sent. You may not answer for this bot."));
        press(&mut state, Key::Char('1'));
        assert!(press(&mut state, Key::Enter).is_empty(), "{code}");
    }
}

/// A failure that can pass keeps the choice, and `Enter` sends the same answer again.
#[test]
fn a_failed_answer_is_sent_again() {
    let mut state = yes_out();
    reply(
        &mut state,
        &yes(),
        refusal("item-busy: another call holds the question"),
    );
    let drawn = text(&state);
    assert!(
        drawn.contains("Not sent. Another call holds the question."),
        "{drawn}"
    );
    assert!(
        !drawn.contains("item-busy"),
        "no code word reaches a person: {drawn}"
    );
    assert_eq!(card(&state).chosen(), Some(Answer::Yes));
    let effects = press(&mut state, Key::Enter);
    assert_eq!(sent(&effects), Some(&yes()));
}

/// A refused permission sends no yes either, and leaves the answer for this once.
#[test]
fn a_refused_permission_leaves_this_once() {
    let mut state = open(permission());
    press(&mut state, Key::Char('2'));
    let effects = press(&mut state, Key::Enter);
    let sent_call = sent(&effects).cloned().expect("the permission is sent");
    reply(&mut state, &sent_call, refusal("grant-kind-unsupported"));
    assert!(
        text(&state).contains("Choose 1 for this once."),
        "{:#?}",
        rows(&state)
    );
    press(&mut state, Key::Char('2'));
    assert_eq!(card(&state).chosen(), None);
    press(&mut state, Key::Char('1'));
    assert!(sent(&press(&mut state, Key::Enter)).is_some());
}

/// Without a reply nothing is offered until a read that started later says what arrived.
#[test]
fn no_reply_is_checked_before_anything_is_offered() {
    let mut state = yes_out();
    reply(&mut state, &yes(), no_reply());
    assert!(text(&state).contains("No reply yet. Checking what arrived."));
    assert!(press(&mut state, Key::Enter).is_empty());

    read_fails(&mut state);
    assert!(
        text(&state).contains("It may have arrived."),
        "{:#?}",
        rows(&state)
    );
    assert!(press(&mut state, Key::Enter).is_empty());

    read(&mut state, vec![item(ASKED, "hello", permission())]);
    assert!(
        text(&state).contains("Not sent. Nothing arrived."),
        "{:#?}",
        rows(&state)
    );
    assert_eq!(sent(&press(&mut state, Key::Enter)), Some(&yes()));
}

/// The same answer found by the read closes the card as sent. Another one turns it over.
#[test]
fn the_read_says_which_answer_arrived() {
    let at = "2026-11-25T21:10:00.000Z";
    let mut state = yes_out();
    reply(&mut state, &yes(), no_reply());
    read(
        &mut state,
        answered_as(json!({ "text": "approve", "scope": "once", "by": "ada", "answeredAt": at })),
    );
    assert_eq!(opened(&state), None, "it was this answer");
    assert!(state.take_back_offer().is_some());

    let mut state = yes_out();
    reply(&mut state, &yes(), no_reply());
    read(
        &mut state,
        answered_as(json!({ "text": "deny", "scope": "deny", "by": "anna", "answeredAt": at })),
    );
    let drawn = text(&state);
    assert!(drawn.contains("ANSWERED"), "{drawn}");
    assert!(drawn.contains("anna answered at 21:10: No"), "{drawn}");
}

/// An answer that is too late turns the card over and keeps the words until `Esc`.
#[test]
fn too_late_keeps_the_words() {
    for (line, title, words) in [
        ("item-expired", "EXPIRED", "Nobody answered by"),
        (
            "item-withdrawn: bot-removed",
            "WITHDRAWN",
            "Withdrawn: hello was removed.",
        ),
    ] {
        let mut state = open(permission());
        type_text(&mut state, "Move them first");
        // Own words stand on the send line before they go: one Enter more.
        assert!(
            press(&mut state, Key::Enter).is_empty(),
            "the first Enter confirms"
        );
        show(&mut state);
        let effects = press(&mut state, Key::Enter);
        let sent_call = sent(&effects).cloned().expect("the No is sent");
        reply(&mut state, &sent_call, refusal(line));
        let drawn = text(&state);
        for part in [title, words, "Move them first"] {
            assert!(drawn.contains(part), "{part:?}: {drawn}");
        }
        assert!(press(&mut state, Key::Enter).is_empty());
        press(&mut state, Key::Esc);
        assert_eq!(opened(&state), None);
    }
}

/// An answer that fails after its card was left names the question, and the card opens again with
/// its choice and its words. `Enter` still needs a frame that shows them.
#[test]
fn a_failure_after_leaving_brings_the_card_back() {
    let mut state = open(permission());
    type_text(&mut state, "Move them first");
    // Own words stand on the send line before they go: one Enter more.
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "the first Enter confirms"
    );
    show(&mut state);
    let effects = press(&mut state, Key::Enter);
    let sent_call = sent(&effects).cloned().expect("the No is sent");
    press(&mut state, Key::Esc);
    assert_eq!(opened(&state), None);
    reply(
        &mut state,
        &sent_call,
        refusal("item-busy: another call holds the question"),
    );
    assert_eq!(state.overlay_view.unsent, Some(ItemId(ASKED.to_string())));

    // Nothing keeps it closed any more, so the next message opens it on its page.
    state.closed_questions.clear();
    update(&mut state, Msg::Focus { focused: true });
    assert_eq!(opened(&state), Some(ASKED));
    assert_eq!(state.overlay_view.unsent, None);
    assert_eq!(card(&state).words(), "Move them first");
    assert_eq!(card(&state).chosen(), Some(Answer::No));
    assert!(
        press_blind(&mut state, Key::Enter).is_empty(),
        "no frame showed it yet"
    );
    show(&mut state);
    // The words are back on the send line: one Enter confirms, the next sends.
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "the first Enter confirms"
    );
    show(&mut state);
    assert_eq!(sent(&press(&mut state, Key::Enter)), Some(&sent_call));
}

/// Without a reply after leaving, only a later read calls the answer unsent.
#[test]
fn a_left_answer_is_unsent_once_a_read_says_so() {
    let mut state = yes_out();
    press(&mut state, Key::Esc);
    reply(&mut state, &yes(), no_reply());
    assert_eq!(state.overlay_view.unsent, None, "it may have arrived");
    read(&mut state, vec![item(ASKED, "hello", permission())]);
    assert_eq!(state.overlay_view.unsent, Some(ItemId(ASKED.to_string())));

    let mut state = yes_out();
    press(&mut state, Key::Esc);
    reply(&mut state, &yes(), no_reply());
    read(&mut state, Vec::new());
    assert_eq!(state.overlay_view.unsent, None, "it arrived");
}

/// A question whose command changed is read anew, so no choice made for the old one counts.
#[test]
fn a_changed_command_takes_the_choice_away() {
    let mut state = open(permission());
    press(&mut state, Key::Char('1'));
    let mut other = permission();
    other["args"] = json!({ "command": "rm -r src" });
    read(&mut state, vec![item(ASKED, "hello", other)]);
    assert_eq!(card(&state).chosen(), None);
    assert!(press(&mut state, Key::Enter).is_empty());
}
