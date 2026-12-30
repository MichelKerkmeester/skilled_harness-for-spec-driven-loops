// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Batch Tests
// ───────────────────────────────────────────────────────────────────

//! One parked run asking several questions: tabs keep each pick, the review sends the
//! whole set once through `--answers`, and a refusal keeps every pick.

use std::path::Path;

use serde_json::{json, Value};

use super::click::{answer, click, open_with_mouse, send};
use super::support::*;
use bots_tui::cli::Program;
use bots_tui::keys::Key;
use bots_tui::state::{AnswerCall, AnswerDraft, Button, State};

/// A batch item as the runtime sends it: a choice question with descriptions, then a
/// free-text question.
pub fn batch_fields() -> Value {
    json!({
        "asks": "answer",
        "asked": "Which channel should hold the notes?",
        "question": "Which channel should hold the notes?",
        "options": ["email", "chat"],
        "questions": [
            {
                "id": "q1", "text": "Which channel should hold the notes?", "required": true,
                "options": [
                    {"label": "email", "description": "One message a day, easy to search later."},
                    {"label": "chat", "description": "Everyone sees it at once."}
                ],
                "asks": "answer",
                "facts": {"asks": "answer", "asked": "Which channel should hold the notes?", "yesNo": false}
            },
            {
                "id": "q2", "text": "What should the note say?", "required": true,
                "options": null,
                "asks": "answer",
                "facts": {"asks": "answer", "asked": "What should the note say?", "yesNo": false}
            }
        ]
    })
}

/// A batch of three choice questions.
pub fn three_fields() -> Value {
    let question = |id: &str, text: &str, first: &str, second: &str| {
        json!({
            "id": id, "text": text, "required": true,
            "options": [{"label": first, "description": null}, {"label": second, "description": null}],
            "asks": "answer",
            "facts": {"asks": "answer", "asked": text, "yesNo": false}
        })
    };
    json!({
        "asks": "answer",
        "asked": "Which channel should hold the notes?",
        "question": "Which channel should hold the notes?",
        "options": ["email", "chat"],
        "questions": [
            question("q1", "Which channel should hold the notes?", "email", "chat"),
            question("q2", "How often should it digest?", "daily", "weekly"),
            question("q3", "Who else should be told?", "nobody", "everyone"),
        ]
    })
}

/// Answers the batch on the keyboard and sends it from the Send screen. Returns the call sent.
fn send_batch(state: &mut State) -> AnswerCall {
    press(state, Key::Char('1'));
    let effects = press(state, Key::Enter);
    assert!(sent(&effects).is_none(), "a tab Enter sends nothing");
    assert_eq!(card(state).tab(), 1);
    type_text(state, "hello team");
    assert!(
        press(state, Key::Enter).is_empty(),
        "the first Enter only confirms the words"
    );
    // Enter on the last question does not open the Send screen.
    let effects = press(state, Key::Enter);
    assert!(
        sent(&effects).is_none(),
        "an Enter on the last question sends nothing"
    );
    assert!(!card(state).on_review());
    press(state, Key::Tab);
    assert!(card(state).on_review(), "Tab opens the Send screen");
    let effects = press(state, Key::Enter);
    sent(&effects).expect("one Enter on Send sends").clone()
}

/// One Enter on the Send screen sends the set once, as one `--answers` argument with no
/// positional text.
#[test]
fn enter_on_the_review_sends_one_batch_answer() {
    let mut state = open(batch_fields());
    let call = send_batch(&mut state);
    assert_eq!(call.answers.len(), 2);
    assert_eq!(call.answers[0].question_id, "q1");
    assert_eq!(call.answers[0].text, "email");
    assert_eq!(call.answers[0].selected, ["email"]);
    assert_eq!(call.answers[1].question_id, "q2");
    assert_eq!(call.answers[1].text, "hello team");
    assert!(call.answers[1].selected.is_empty());
    assert_eq!(call.text, "q1: email\nq2: hello team");
    assert_eq!(call.scope, None);

    let program = Program::production(Path::new("/skilled"), Path::new("/repo"));
    let argv = program.answer_call_argv(&call);
    let at = argv
        .iter()
        .position(|word| word == "--answers")
        .expect("the batch argument stands");
    let sent_answers: Value =
        serde_json::from_str(&argv[at + 1]).expect("the answers are one JSON value");
    assert_eq!(sent_answers[0]["questionId"], "q1");
    assert_eq!(sent_answers[0]["selected"], json!(["email"]));
    assert_eq!(sent_answers[1]["text"], "hello team");
    assert_eq!(
        argv.last().map(String::as_str),
        Some(ASKED),
        "no positional text follows the id: {argv:?}"
    );
}

/// A click on the submit button of the review sends the same one call.
#[test]
fn a_click_on_submit_sends_one_batch_answer() {
    let mut state = open_with_mouse(batch_fields());
    let effects = click(&mut state, answer(1));
    assert!(sent(&effects).is_none(), "choosing sends nothing");
    let tab = |at: usize| move |button: &Button| matches!(button, Button::Tab(_, t) if *t == at);
    click(&mut state, tab(1));
    type_text(&mut state, "hello team");
    click(&mut state, tab(2));
    assert!(card(&state).on_review());
    let effects = click(&mut state, send);
    let calls: Vec<&AnswerCall> = effects
        .iter()
        .filter_map(|effect| match effect {
            bots_tui::state::Effect::SendAnswer(call) => Some(call),
            _ => None,
        })
        .collect();
    assert_eq!(calls.len(), 1, "{effects:?}");
    assert_eq!(calls[0].answers.len(), 2);
    assert_eq!(calls[0].text, "q1: email\nq2: hello team");
}

/// A click on the third tab opens it and a click there picks its second answer, sending
/// nothing.
#[test]
fn a_click_on_the_third_tab_and_its_answer_sends_nothing() {
    let mut state = open_with_mouse(three_fields());
    let tab = |button: &Button| matches!(button, Button::Tab(_, 2));
    let effects = click(&mut state, tab);
    assert!(sent(&effects).is_none(), "{effects:?}");
    assert_eq!(card(&state).tab(), 2);
    let effects = click(&mut state, answer(2));
    assert!(sent(&effects).is_none(), "{effects:?}");
    assert_eq!(card(&state).chosen_number(), Some(2));
    assert_eq!(card(&state).batch_answers()[2].text, "everyone");
    assert!(card(&state).batch_answers()[0].text.is_empty());
}

/// A refusal keeps every tab pick, and the review names the reason.
#[test]
fn a_refusal_keeps_every_pick_and_the_review_names_it() {
    let mut state = open(batch_fields());
    let call = send_batch(&mut state);
    reply(&mut state, &call, refusal("answer-secret"));
    assert!(
        text(&state).contains("Not sent."),
        "the review names the refusal: {}",
        text(&state)
    );
    let answers = card(&state).batch_answers();
    assert_eq!(answers[0].text, "email");
    assert_eq!(answers[1].text, "hello team");
    // Walking the tabs still shows each pick where it was left.
    press(&mut state, Key::Tab);
    assert_eq!(card(&state).tab(), 0);
    assert_eq!(card(&state).chosen_number(), Some(1));
    press(&mut state, Key::Tab);
    press(&mut state, Key::Tab);
    assert!(card(&state).on_review());
    assert_eq!(card(&state).batch_answers()[1].text, "hello team");
}

/// Words typed for one tab are stashed for that question only, and come back on its tab.
#[test]
fn drafts_are_kept_per_tab() {
    let mut state = open(batch_fields());
    press(&mut state, Key::Tab);
    type_text(&mut state, "only for q2");
    let effects = press(&mut state, Key::Alt('s'));
    assert!(sent(&effects).is_none(), "{effects:?}");
    assert_eq!(
        state.answer_drafts,
        vec![AnswerDraft {
            item: bots_tui::ids::ItemId(ASKED.to_string()),
            question: "q2".to_string(),
            text: "only for q2".to_string(),
            note: String::new(),
        }],
        "the words are kept for their question while the list stands"
    );
    press(&mut state, Key::Esc);
    assert_eq!(opened(&state), Some(ASKED), "the question comes back");
    assert_eq!(card(&state).tab(), 0);
    assert!(card(&state).words().is_empty(), "q1 holds none of q2 words");
    press(&mut state, Key::Tab);
    assert_eq!(card(&state).words(), "only for q2");
    assert!(
        state.answer_drafts.is_empty(),
        "the kept words moved back onto their tab"
    );
}

/// Words sent from the message box to a restored review card change nothing on the card, and
/// they stay in the message box where they were written.
#[test]
fn message_box_words_leave_a_restored_review_card_and_its_picks_alone() {
    let mut state = open(batch_fields());
    let call = send_batch(&mut state);
    press(&mut state, Key::Esc);
    reply(&mut state, &call, no_reply());
    read(&mut state, vec![item(ASKED, "hello", batch_fields())]);
    type_text(&mut state, "later words");
    press(&mut state, Key::Enter);
    let card = card(&state);
    assert!(card.on_review(), "the review stands as it was left");
    assert_eq!(card.batch_answers()[0].text, "email");
    assert_eq!(card.batch_answers()[1].text, "hello team");
    assert_eq!(
        state.chat_view.draft, "later words",
        "the words stay in the message box"
    );
}

/// The Send tab stays shut while a required question holds no answer, opens once every required
/// question has one, and sends an empty entry for an optional question left open.
#[test]
fn the_send_tab_opens_only_when_every_required_question_is_answered() {
    let mut fields = batch_fields();
    fields["questions"][1]["required"] = json!(false);
    let mut state = open(fields);
    // Send is shut: Tab walks the two questions and wraps back to the first.
    press(&mut state, Key::Tab);
    assert_eq!(card(&state).tab(), 1);
    press(&mut state, Key::Tab);
    assert_eq!(card(&state).tab(), 0, "Tab wraps while Send is shut");
    assert!(!card(&state).on_review());
    // The required answer opens Send, and the optional question may stay empty.
    press(&mut state, Key::Char('1'));
    press(&mut state, Key::Tab);
    assert_eq!(card(&state).tab(), 1);
    press(&mut state, Key::Tab);
    assert!(
        card(&state).on_review(),
        "Send opens with the optional question still open"
    );
    let effects = press(&mut state, Key::Enter);
    let call = sent(&effects).expect("one Enter on Send sends").clone();
    assert_eq!(call.answers.len(), 2);
    assert_eq!(call.answers[0].text, "email");
    assert_eq!(call.answers[1].question_id, "q2");
    assert_eq!(
        call.answers[1].text, "",
        "the optional question sends an empty entry"
    );
    assert!(call.answers[1].selected.is_empty());
}

/// Esc on the Send screen goes back to the last question with every answer kept, and one Enter
/// on Send sends the whole set once.
#[test]
fn esc_on_send_keeps_every_answer_and_one_enter_sends() {
    let mut state = open(batch_fields());
    press(&mut state, Key::Char('1'));
    press(&mut state, Key::Enter);
    type_text(&mut state, "hello team");
    press(&mut state, Key::Enter);
    press(&mut state, Key::Tab);
    assert!(card(&state).on_review(), "Tab opens the Send screen");
    // Esc goes back to the last question and keeps every answer.
    press(&mut state, Key::Esc);
    assert_eq!(card(&state).tab(), 1, "Esc returns to the last question");
    assert!(!card(&state).on_review());
    let answers = card(&state).batch_answers();
    assert_eq!(answers[0].text, "email");
    assert_eq!(answers[1].text, "hello team");
    assert_eq!(
        card(&state).words(),
        "hello team",
        "the words come back on their own tab"
    );
    // Tab returns to Send, and one Enter sends the set once.
    press(&mut state, Key::Tab);
    assert!(card(&state).on_review());
    let effects = press(&mut state, Key::Enter);
    let call = sent(&effects).expect("one Enter on Send sends").clone();
    assert_eq!(call.answers.len(), 2);
    assert_eq!(call.answers[0].text, "email");
    assert_eq!(call.answers[1].text, "hello team");
    assert!(
        sent(&press(&mut state, Key::Enter)).is_none(),
        "a second Enter sends nothing"
    );
}

/// Tab and right move to the next question, Shift+Tab and left move to the one before, and
/// while words are typed left and right move the caret in them and not the tabs.
#[test]
fn left_right_and_shift_tab_move_between_the_questions() {
    let mut state = open(three_fields());
    // Tab moves forward and wraps from the last open tab to the first; Send is shut.
    press(&mut state, Key::Tab);
    assert_eq!(card(&state).tab(), 1);
    press(&mut state, Key::Tab);
    assert_eq!(card(&state).tab(), 2);
    press(&mut state, Key::Tab);
    assert_eq!(card(&state).tab(), 0, "Tab wraps to the first question");
    // Shift+Tab moves back and wraps from the first to the last open tab.
    press(&mut state, Key::ShiftTab);
    assert_eq!(
        card(&state).tab(),
        2,
        "Shift+Tab wraps to the last open tab"
    );
    press(&mut state, Key::ShiftTab);
    assert_eq!(card(&state).tab(), 1);
    // Right and left move one tab and stop at the ends.
    press(&mut state, Key::Right);
    assert_eq!(card(&state).tab(), 2);
    press(&mut state, Key::Right);
    assert_eq!(card(&state).tab(), 2, "right stops at the last open tab");
    press(&mut state, Key::Left);
    assert_eq!(card(&state).tab(), 1);
    press(&mut state, Key::Left);
    assert_eq!(card(&state).tab(), 0);
    press(&mut state, Key::Left);
    assert_eq!(card(&state).tab(), 0, "left stops at the first question");
    // While words are typed, left and right move the caret and not the tab.
    press(&mut state, Key::Tab);
    assert_eq!(card(&state).tab(), 1);
    type_text(&mut state, "ab");
    assert!(card(&state).words_open(), "the words line is open");
    press(&mut state, Key::Left);
    assert_eq!(card(&state).tab(), 1, "left moves the caret, not the tab");
    assert_eq!(card(&state).caret(), 1);
    press(&mut state, Key::Right);
    assert_eq!(card(&state).tab(), 1, "right moves the caret, not the tab");
    assert_eq!(card(&state).caret(), 2);
}
