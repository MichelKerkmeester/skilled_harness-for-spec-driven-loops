// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Click Tests
// ───────────────────────────────────────────────────────────────────

//! An answer given with the mouse: one click chooses, a second one on `Send` sends, and a press
//! acts only where it is let go again.

use serde_json::Value;

use super::support::*;
use bots_tui::keys::Key;
use bots_tui::screens::buttons::buttons;
use bots_tui::state::card::Answer;
use bots_tui::state::{Button, Effect, Msg, Scope, State};
use bots_tui::update::update;

/// Opens a question with the mouse on, drawn.
pub fn open_with_mouse(fields: Value) -> State {
    let mut state = open(fields);
    state.mouse = true;
    show(&mut state);
    state
}

/// The first cell of the first button that `is` names.
pub fn cell(state: &State, is: impl Fn(&Button) -> bool) -> (u16, u16) {
    let all = buttons(state);
    let found = all.iter().find(|(button, _)| is(button));
    let (_, cells) = found.unwrap_or_else(|| panic!("no such button in {all:?}"));
    (cells.x, cells.y)
}

pub fn answer(number: usize) -> impl Fn(&Button) -> bool {
    move |button| matches!(button, Button::Answer(_, at) if *at == number)
}

pub fn send(button: &Button) -> bool {
    matches!(button, Button::Send(_))
}

/// The words of the footer that send, for a card without a row for a button of its own.
pub fn footer_send(button: &Button) -> bool {
    matches!(button, Button::Footer(Key::Enter, words) if words.contains("Send"))
}

fn change(button: &Button) -> bool {
    matches!(button, Button::Change(_))
}

/// The mouse button goes down on one cell and comes up on another.
pub fn slide(state: &mut State, from: (u16, u16), to: (u16, u16)) -> Vec<Effect> {
    let (column, row) = from;
    let mut effects = update(state, Msg::Press { column, row });
    show(state);
    let (column, row) = to;
    effects.extend(update(state, Msg::Release { column, row }));
    show(state);
    effects
}

pub fn click(state: &mut State, is: impl Fn(&Button) -> bool) -> Vec<Effect> {
    let at = cell(state, is);
    slide(state, at, at)
}

/// Each kind of answer leaves once, after the click on `Send`, and never after the first click.
#[test]
fn two_clicks_send_one_answer() {
    let yes = call("approve", Some(Scope::Once));
    for (fields, number, sends) in [
        (permission(), 1, Some(yes)),
        (permission(), 2, None),
        (permission(), 3, Some(call("deny", Some(Scope::Deny)))),
        (replies(), 2, Some(call("#general", None))),
    ] {
        let mut state = open_with_mouse(fields);
        assert!(!buttons(&state).iter().any(|(button, _)| send(button)));
        let first = click(&mut state, answer(number));
        assert_eq!(sent(&first), None, "{number}: one click sent");
        assert_eq!(card(&state).chosen_number(), Some(number));
        let second = click(&mut state, send);
        let calls: Vec<_> = second
            .iter()
            .filter_map(|effect| match effect {
                Effect::SendAnswer(call) => Some(call.clone()),
                _ => None,
            })
            .collect();
        assert_eq!(calls.len(), 1, "{number}: {second:?}");
        match sends {
            Some(sends) => assert_eq!(calls[0], sends),
            None => assert_eq!(card(&state).chosen(), Some(Answer::Standing)),
        }
    }
}

/// A press acts on the button it went down on. Letting go anywhere else takes it back, also on
/// another button, and coming back to the button before letting go still clicks it.
#[test]
fn a_press_let_go_elsewhere_does_nothing() {
    let mut state = open_with_mouse(permission());
    let (yes, no) = (cell(&state, answer(1)), cell(&state, answer(3)));
    for away in [(0, 0), no, (yes.0, 0)] {
        let before = card(&state).clone();
        assert!(slide(&mut state, yes, away).is_empty());
        assert_eq!(*card(&state), before, "{away:?}");
    }
    let (column, row) = yes;
    update(&mut state, Msg::Press { column, row });
    let (column, row) = no;
    update(&mut state, Msg::Drag { column, row });
    let (column, row) = (yes.0 + 4, yes.1);
    update(&mut state, Msg::Drag { column, row });
    update(&mut state, Msg::Release { column, row });
    assert_eq!(card(&state).chosen_number(), Some(1));

    show(&mut state);
    let sends = cell(&state, send);
    assert_eq!(sent(&slide(&mut state, sends, no)), None);
    assert_eq!(sent(&slide(&mut state, no, sends)), None);
    assert_eq!(card(&state).chosen_number(), Some(1));
}

/// A release whose press never arrived does nothing.
#[test]
fn a_release_alone_does_nothing() {
    let mut state = open_with_mouse(permission());
    let (column, row) = cell(&state, answer(3));
    assert!(update(&mut state, Msg::Release { column, row }).is_empty());
    assert_eq!(card(&state).chosen(), None);
}

/// `Change` lets go of the choice, and the same card can then be answered another way.
#[test]
fn change_lets_go_of_the_choice() {
    let mut state = open_with_mouse(permission());
    click(&mut state, answer(1));
    assert!(sent(&click(&mut state, change)).is_none());
    assert_eq!(card(&state).chosen(), None);
    click(&mut state, answer(3));
    let effects = click(&mut state, send);
    assert_eq!(sent(&effects).map(|call| call.text.as_str()), Some("deny"));
}

/// Without the mouse the card has no buttons and draws as it does for the keys alone.
#[test]
fn a_card_without_the_mouse_has_no_buttons() {
    let mut state = open(permission());
    press(&mut state, Key::Char('1'));
    assert!(buttons(&state).is_empty());
    assert!(!text(&state).contains("Change"), "{}", text(&state));
}
