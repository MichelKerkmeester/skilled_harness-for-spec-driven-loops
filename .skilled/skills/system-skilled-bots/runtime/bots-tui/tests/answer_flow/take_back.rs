// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Take Back Tests
// ───────────────────────────────────────────────────────────────────

//! Taking an answer back while its new run waits.

use super::common::live::rows_of;
use super::support::*;
use bots_tui::ids::ItemId;
use bots_tui::keys::Key;
use bots_tui::state::{Effect, State, TakeBack};
use bots_tui::update::answers::{drops_after_take_back, on_took_back};

/// A page with one more question, whose first one was answered with a yes that landed.
fn answered() -> State {
    let mut state = open_among(vec![
        item(ASKED, "hello", permission()),
        item(OTHER, "digest", replies()),
    ]);
    press(&mut state, Key::Char('1'));
    let effects = press(&mut state, Key::Enter);
    let call = sent(&effects).cloned().expect("the yes is sent");
    reply(&mut state, &call, landed());
    state
}

fn take_back() -> Vec<Effect> {
    vec![Effect::TakeBack {
        id: ItemId(ASKED.to_string()),
    }]
}

/// Lands a read of the questions without the answered one, as the runtime sends it, and the status
/// that says its run waits.
fn read_after(state: &mut State) {
    for row in &mut state.status.rows.rows {
        row.resume_pending = row.bot_id == "hello";
    }
    read(state, vec![item(OTHER, "digest", replies())]);
}

/// The row of the window that holds these words.
fn row_with(state: &State, words: &str) -> String {
    let rows = rows_of(state);
    let row = rows.iter().find(|row| row.contains(words));
    row.unwrap_or_else(|| panic!("{words:?} in {rows:#?}"))
        .clone()
}

/// The list says at once what was answered, and a read that leaves the question out keeps it.
#[test]
fn the_list_says_the_same_before_and_after_a_read() {
    for (fields, keys, listed) in [
        (permission(), "1", "Yes. Runs next."),
        (permission(), "3Keep them.", "No. Runs next."),
        // The list has no room for the whole sentence, so the answer stands alone.
        (own_words(), "Hi there.", "Answered. "),
    ] {
        let mut state = open_among(vec![
            item(ASKED, "hello", fields),
            item(OTHER, "digest", replies()),
        ]);
        type_text(&mut state, keys);
        // Own words stand on the send line before they go: one Enter more.
        if card(&state).words_open() && !card(&state).words().is_empty() {
            assert!(
                press(&mut state, Key::Enter).is_empty(),
                "the first Enter confirms"
            );
            show(&mut state);
        }
        let effects = press(&mut state, Key::Enter);
        let call = sent(&effects).cloned().expect("the answer is sent");
        reply(&mut state, &call, landed());
        // The list is a layer over the page now, so it opens before its rows are read.
        press(&mut state, Key::Alt('s'));
        let list = row_with(&state, listed);
        assert!(!list.contains('…'), "{list}");
        read_after(&mut state);
        assert!(state.inbox.rows.iter().all(|row| row.id.0 != ASKED));
        row_with(&state, listed);
    }
}

/// A window the reopened card stands in says in the talk above it that the answer was taken
/// back. The card no longer fills the window, so the row of the talk that says so stands where
/// it always stood, and no notice stands in a header in its place.
#[test]
fn a_card_that_fills_the_window_says_taken_back() {
    let mut state = answered();
    state.size.cols = 46;
    on_took_back(
        &mut state,
        ItemId(ASKED.to_string()),
        Ok(TakeBack::Reopened),
    );
    let asked = vec![
        item(ASKED, "hello", permission()),
        item(OTHER, "digest", replies()),
    ];
    read(&mut state, asked);
    assert_eq!(opened(&state), Some(ASKED));
    let drawn = rows_of(&state).join("\n");
    assert!(drawn.contains("Taken back"), "{drawn}");
    state.now += 10_000;
    let drawn = rows_of(&state).join("\n");
    assert!(
        drawn.contains("Taken back"),
        "the talk keeps the row that says so: {drawn}"
    );
}

/// For ten seconds the newest answer can be taken back with one press, and its seconds count down.
#[test]
fn the_newest_answer_is_taken_back_with_one_press() {
    let mut state = answered();
    assert_eq!(
        state.take_back_offer().and_then(|offer| offer.seconds),
        Some(10)
    );
    state.now += 2_500;
    let offer = state.take_back_offer().expect("the run still waits");
    assert_eq!((offer.bot.as_str(), offer.seconds), ("hello", Some(8)));
    assert_eq!(
        bots_tui::update::answers::take_back_key(&mut state),
        take_back()
    );
    let again = bots_tui::update::answers::take_back_key(&mut state);
    assert!(again.is_empty(), "one press asks once");
}

/// After the ten seconds the key acts on the shown bot alone and only while its run has not started.
#[test]
fn after_ten_seconds_the_key_needs_a_run_that_waits() {
    let mut state = answered();
    state.now += 10_000;
    assert_eq!(state.take_back_offer(), None);
    state.status.rows.rows[0].resume_pending = true;
    let offer = state
        .take_back_offer()
        .expect("the answer waits for its run");
    assert_eq!((offer.item.0.as_str(), offer.seconds), (ASKED, None));
    state.chat_view.bot = Some(bots_tui::ids::BotId("digest".to_string()));
    assert_eq!(state.take_back_offer(), None);
}

/// While words stand in the message box or on a card the key does nothing.
#[test]
fn words_keep_the_key_from_taking_anything_back() {
    let mut state = answered();
    state.chat_view.draft = "a line".to_string();
    assert!(bots_tui::update::answers::take_back_key(&mut state).is_empty());

    let mut state = open(permission());
    type_text(&mut state, "words");
    state.overlay_view.given = answered().overlay_view.given;
    assert!(press(&mut state, Key::Ctrl('x')).is_empty());
    for _ in 0..5 {
        press(&mut state, Key::Backspace);
    }
    assert_eq!(press(&mut state, Key::Ctrl('x')), take_back());
}

/// One `Ctrl` key within a second of the key is the second half of an editor's habit and is dropped.
#[test]
fn the_second_half_of_an_editor_key_is_dropped_once() {
    let mut state = answered();
    bots_tui::update::answers::take_back_key(&mut state);
    state.now += 900;
    assert!(drops_after_take_back(&mut state, Key::Ctrl('e')));
    assert!(
        !drops_after_take_back(&mut state, Key::Ctrl('e')),
        "only one"
    );

    bots_tui::update::answers::take_back_key(&mut state);
    assert!(!drops_after_take_back(&mut state, Key::Char('a')));
    bots_tui::update::answers::take_back_key(&mut state);
    state.now += 1_100;
    assert!(
        !drops_after_take_back(&mut state, Key::Ctrl('e')),
        "too late"
    );
}

/// Each reply is kept for the talk. A question that is open again waits like any other, and a
/// failed call can be tried once more.
#[test]
fn a_take_back_says_what_it_did() {
    for fate in [
        TakeBack::Reopened,
        TakeBack::AlreadyStarted,
        TakeBack::Expired,
    ] {
        let mut state = answered();
        let id = ItemId(ASKED.to_string());
        on_took_back(&mut state, id, Ok(fate));
        let given = state
            .overlay_view
            .given
            .as_ref()
            .expect("the answer is known");
        assert_eq!(given.fate, Some(fate));
        assert_eq!(state.take_back_offer(), None);
        assert_eq!(state.answered.is_empty(), fate == TakeBack::Reopened);
    }
    let mut state = answered();
    bots_tui::update::answers::take_back_key(&mut state);
    let error = refusal("item-busy").expect_err("a refusal is an error");
    on_took_back(&mut state, ItemId(ASKED.to_string()), Err(error));
    assert_eq!(
        bots_tui::update::answers::take_back_key(&mut state),
        take_back()
    );
}

/// A proposal takes effect at once, so it offers no way back and leaves the one before it.
#[test]
fn a_proposal_offers_no_way_back() {
    let mut state = open(serde_json::json!({ "kind": "memory-proposal" }));
    press(&mut state, Key::Char('1'));
    let effects = press(&mut state, Key::Enter);
    let call = sent(&effects).cloned().expect("the memory is confirmed");
    reply(&mut state, &call, landed());
    assert_eq!(state.take_back_offer(), None);
}

/// After a yes with a permission the list of permissions is read, and it says whether one stands.
#[test]
fn a_permission_that_was_not_kept_is_known() {
    let mut state = open(permission());
    press(&mut state, Key::Char('2'));
    let effects = press(&mut state, Key::Enter);
    let call = sent(&effects).cloned().expect("the permission is sent");
    reply(&mut state, &call, landed());
    assert_eq!(state.permission_kept(), None, "nothing was read since");
    state.grants.generation += 1;
    assert_eq!(state.permission_kept(), Some(false));
}
