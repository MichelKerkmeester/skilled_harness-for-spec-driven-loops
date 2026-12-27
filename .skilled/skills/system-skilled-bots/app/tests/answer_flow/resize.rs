// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Resize Tests
// ───────────────────────────────────────────────────────────────────

//! A resize over the open question's send line: the resize itself sends nothing, an `Enter`
//! that comes before the new frame was drawn sends exactly the answer that stood there and never
//! twice, and a click sends only where the send line is drawn now.

use serde_json::Value;

use super::click::{cell, send};
use super::support::*;
use bots_tui::ids::BotId;
use bots_tui::keys::Key;
use bots_tui::model::{InboxItem, StatusRow};
use bots_tui::state::card::Answer;
use bots_tui::state::{AnswerCall, Effect, Msg, Scope, Size, State, Zone};
use bots_tui::update::update;

/// A page at one size with these questions read, as `support::page` builds it at 80 by 24.
fn page_at(cols: u16, rows: u16, items: Vec<InboxItem>) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: NOW,
        zone: Zone::Pane,
        local_offset: |_| 0,
        // No case waits for the poll, so none of them starts one by its clock.
        next_poll_at: i64::MAX,
        ..State::default()
    };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.inbox.last_ok_at = Some(NOW);
    state.inbox.generation = 1;
    state.status.rows.rows = ["hello", "digest"]
        .map(|bot| StatusRow {
            kind: "bot".to_string(),
            bot_id: bot.to_string(),
            ..StatusRow::default()
        })
        .to_vec();
    state.inbox.rows = items;
    state
}

/// The page at one size with one question whose card the operator opened, drawn.
fn open_at(cols: u16, rows: u16, fields: Value) -> State {
    let mut state = page_at(cols, rows, vec![item(ASKED, "hello", fields)]);
    press(&mut state, Key::Ctrl('n'));
    assert_eq!(
        opened(&state),
        Some(ASKED),
        "the next-question key opens it"
    );
    land_change(&mut state);
    state
}

/// The answers among the effects, so a case can count them.
fn answers_sent(effects: &[Effect]) -> Vec<AnswerCall> {
    effects
        .iter()
        .filter_map(|effect| match effect {
            Effect::SendAnswer(call) => Some(call.clone()),
            _ => None,
        })
        .collect()
}

/// A resize on the send line sends nothing by itself. A permission with a chosen yes stands on
/// its send line at 120 by 40, and the window shrinks to 80 by 24 and grows back. Each resize
/// gives no effect. An `Enter` that comes before the new frame was drawn sends exactly the
/// answer that stood there, never another one, and a second `Enter` sends nothing. After a frame
/// was drawn, `Enter` sends exactly one answer. A click on the cell where the send line stood
/// before the resize sends nothing while the send line stands elsewhere, and exactly one answer
/// once the send line is drawn under that cell again.
#[test]
fn a_resize_on_the_send_line_sends_nothing_by_itself() {
    let yes = call("approve", Some(Scope::Once));
    let mut state = open_at(120, 40, permission());
    state.mouse = true;
    show(&mut state);
    // The yes is chosen and the send line stands in place of the options.
    let effects = press(&mut state, Key::Char('1'));
    assert!(
        sent(&effects).is_none(),
        "choosing the yes sent: {effects:?}"
    );
    assert_eq!(card(&state).chosen(), Some(Answer::Yes));
    assert!(
        text(&state).contains("Enter to send"),
        "the send line stands nowhere: {}",
        text(&state)
    );
    let old_cell = cell(&state, send);

    // The window shrinks, and the resize itself sends nothing.
    let effects = update(&mut state, Msg::Resize { cols: 80, rows: 24 });
    assert!(effects.is_empty(), "the resize sent something: {effects:?}");
    assert_eq!(card(&state).chosen(), Some(Answer::Yes));

    // An `Enter` that comes before the new frame was drawn sends exactly the answer that stood
    // there, and a second `Enter` sends nothing.
    let mut early = state.clone();
    let effects = press_blind(&mut early, Key::Enter);
    assert_eq!(
        answers_sent(&effects),
        vec![yes.clone()],
        "the early Enter sent another answer: {effects:?}"
    );
    let effects = press_blind(&mut early, Key::Enter);
    assert!(
        answers_sent(&effects).is_empty(),
        "a second Enter sent again: {effects:?}"
    );

    // A click on the cell where the send line stood before the resize sends nothing while the
    // send line stands elsewhere, with no frame drawn since the resize and after one.
    let mut clicked = state.clone();
    assert!(
        answers_sent(&click_blind(&mut clicked, old_cell)).is_empty(),
        "a click on the old cell sent before a frame was drawn"
    );
    show(&mut clicked);
    assert!(
        answers_sent(&click_blind(&mut clicked, old_cell)).is_empty(),
        "a click on the old cell sent after a frame was drawn"
    );

    // After a frame was drawn at the new size, `Enter` sends exactly one answer.
    let mut drawn = state.clone();
    show(&mut drawn);
    assert!(
        text(&drawn).contains("Enter to send"),
        "the send line stands nowhere at the new size: {}",
        text(&drawn)
    );
    let new_cell = cell(&drawn, send);
    assert_ne!(
        new_cell, old_cell,
        "the send line did not move with the resize"
    );
    let effects = press_blind(&mut drawn, Key::Enter);
    assert_eq!(
        answers_sent(&effects),
        vec![yes.clone()],
        "the Enter after a frame sent another answer: {effects:?}"
    );
    let effects = press_blind(&mut drawn, Key::Enter);
    assert!(
        answers_sent(&effects).is_empty(),
        "a second Enter sent again: {effects:?}"
    );

    // A click sends only where the send line is drawn now: exactly one answer on the cell the
    // send line stands on at the new size.
    let mut clicked = state.clone();
    show(&mut clicked);
    assert_eq!(
        answers_sent(&click_blind(&mut clicked, new_cell)),
        vec![yes.clone()],
        "a click on the send line sent another answer"
    );

    // The window grows back: the resize sends nothing, an early `Enter` still sends exactly the
    // answer that stood there, and a click on the old cell sends once the send line is drawn
    // under it again.
    let effects = update(
        &mut state,
        Msg::Resize {
            cols: 120,
            rows: 40,
        },
    );
    assert!(
        effects.is_empty(),
        "the resize back sent something: {effects:?}"
    );
    let mut early = state.clone();
    assert_eq!(
        answers_sent(&press_blind(&mut early, Key::Enter)),
        vec![yes.clone()],
        "the early Enter after the resize back sent another answer"
    );
    let mut back = state.clone();
    show(&mut back);
    assert_eq!(
        answers_sent(&click_blind(&mut back, old_cell)),
        vec![yes.clone()],
        "a click on the cell the send line stands on again sent another answer"
    );
}
