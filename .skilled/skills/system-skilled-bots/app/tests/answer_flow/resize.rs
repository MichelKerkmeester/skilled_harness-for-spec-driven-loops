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

/// A resize lets a chosen yes go and sends nothing. A permission with a chosen yes stands on its
/// send line at 120 by 40, and the window shrinks to 80 by 24. No `Enter`, no digit and no click
/// acts before the new frame was drawn. After it the yes is chosen again and then sent.
#[test]
fn a_resize_on_the_send_line_lets_the_yes_go() {
    let yes = call("approve", Some(Scope::Once));
    let mut state = open_at(120, 40, permission());
    state.mouse = true;
    show(&mut state);
    let effects = press(&mut state, Key::Char('1'));
    assert!(
        sent(&effects).is_none(),
        "choosing the yes sent: {effects:?}"
    );
    assert_eq!(card(&state).chosen(), Some(Answer::Yes));
    let old_cell = cell(&state, send);

    let effects = update(&mut state, Msg::Resize { cols: 80, rows: 24 });
    assert!(effects.is_empty(), "the resize sent something: {effects:?}");
    assert_eq!(card(&state).chosen(), None);

    for key in [Key::Enter, Key::Char('1'), Key::Enter] {
        let effects = press_blind(&mut state, key);
        assert!(
            answers_sent(&effects).is_empty(),
            "a key before the frame sent: {effects:?}"
        );
    }
    assert_eq!(
        card(&state).chosen(),
        None,
        "a digit chose before the frame"
    );
    assert!(answers_sent(&click_blind(&mut state, old_cell)).is_empty());

    show(&mut state);
    press(&mut state, Key::Char('1'));
    assert_eq!(card(&state).chosen(), Some(Answer::Yes));
    let effects = press_blind(&mut state, Key::Enter);
    assert_eq!(answers_sent(&effects), vec![yes]);
    let effects = press_blind(&mut state, Key::Enter);
    assert!(
        answers_sent(&effects).is_empty(),
        "a second Enter sent again: {effects:?}"
    );
}
