// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Lock Tests
// ───────────────────────────────────────────────────────────────────

//! No yes before everything it covers stood on the screen, and no second answer while one is out.

use serde_json::json;

use super::click::{answer, cell, click, footer_send, open_with_mouse, slide};
use super::support::*;
use bots_tui::keys::Key;
use bots_tui::model::{ChangedFile, RunChange, RunDetail};
use bots_tui::screens::buttons::buttons;
use bots_tui::state::card::Answer;
use bots_tui::state::{Button, Phase, State};

/// A long command is read page by page. No key takes a yes before, the last page chooses nothing and
/// the key that reads never sends.
#[test]
fn a_yes_waits_for_the_last_row() {
    let mut state = open(long_permission());
    let mut seen = text(&state);
    let mut pages = 0;
    while card(&state).unread().is_some() {
        press(&mut state, Key::Char('1'));
        press(&mut state, Key::Char('2'));
        assert_eq!(card(&state).chosen(), None, "page {pages}");
        assert!(press(&mut state, Key::Enter).is_empty(), "page {pages}");
        seen.push_str(&text(&state));
        pages += 1;
        assert!(pages < 60, "the last row never came: {:#?}", rows(&state));
    }
    assert!(pages > 1);
    for n in 1..=60 {
        assert!(
            seen.contains(&format!("part-{n:02}")),
            "line {n} was never drawn"
        );
    }
    assert_eq!(card(&state).chosen(), None);
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "nothing is chosen"
    );
    press(&mut state, Key::Char('1'));
    assert!(sent(&press(&mut state, Key::Enter)).is_some());
}

/// A click takes no yes before the last row either: the answer is no button until then, and the
/// card keeps saying what is left. A No is one from the start.
#[test]
fn a_click_on_a_locked_yes_does_nothing() {
    let mut state = open_with_mouse(long_permission());
    let live = |state: &State, is: &dyn Fn(&Button) -> bool| {
        buttons(state).iter().any(|(button, _)| is(button))
    };
    assert!(!live(&state, &answer(1)) && !live(&state, &answer(2)));
    let (no_column, no_row) = cell(&state, answer(3));
    let left = card(&state).unread();
    assert!(left.is_some());
    for up in 1..=2 {
        let at = (no_column, no_row - up);
        assert!(slide(&mut state, at, at).is_empty());
        assert_eq!(card(&state).chosen(), None);
        assert_eq!(card(&state).unread(), left);
    }
    assert!(text(&state).contains("more"), "{}", text(&state));
    while card(&state).unread().is_some() {
        press(&mut state, Key::Enter);
    }
    click(&mut state, answer(1));
    assert_eq!(card(&state).chosen(), Some(Answer::Yes));
    assert!(sent(&click(&mut state, footer_send)).is_some());
}

/// A No needs no reading, because it approves nothing.
#[test]
fn a_no_does_not_wait() {
    let mut state = open(long_permission());
    press(&mut state, Key::Char('3'));
    let effects = press(&mut state, Key::Enter);
    assert_eq!(sent(&effects).map(|call| call.text.as_str()), Some("deny"));
}

/// Two presses of `Enter` that arrive together move one page, so no row is skipped.
#[test]
fn a_burst_of_enter_skips_no_page() {
    let mut state = open(long_permission());
    press_blind(&mut state, Key::Enter);
    let top = state.overlay_view.top;
    press_blind(&mut state, Key::Enter);
    assert!(top > 0);
    assert_eq!(state.overlay_view.top, top);
}

/// Another width wraps the text anew, so it is read from its first row again.
#[test]
fn another_width_starts_at_the_first_row() {
    let mut state = open(long_permission());
    press(&mut state, Key::Enter);
    assert!(state.overlay_view.top > 0);
    bots_tui::update::update(
        &mut state,
        bots_tui::state::Msg::Resize { cols: 46, rows: 24 },
    );
    assert_eq!(state.overlay_view.top, 0);
}

/// A hidden part of the command takes a yes for good, also as a typed word.
#[test]
fn a_masked_command_gets_no_yes() {
    let mut fields = permission();
    fields["args"] = json!({ "command": "curl -H [redacted: TOKEN] example.com" });
    fields["masked"] = json!(true);
    let mut state = open(fields);
    press(&mut state, Key::Char('1'));
    assert_eq!(card(&state).chosen(), None);
    type_text(&mut state, "yes");
    assert!(press(&mut state, Key::Enter).is_empty());
    assert_eq!(card(&state).chosen(), Some(Answer::No));
}

/// A run in a copy of its own may have changed files. The yes waits until the change arrived and
/// until each file name stood on the screen.
#[test]
fn a_yes_waits_for_the_changed_files() {
    let mut fields = permission();
    fields["where"] = json!({ "kind": "copy", "path": "~/code/shop", "branch": "worktrees/1" });
    let mut state = open_unmeasured(vec![item(ASKED, "hello", fields)]);
    press(&mut state, Key::Char('1'));
    assert_eq!(
        card(&state).chosen(),
        None,
        "the change is still being read"
    );

    let files = (1..=30)
        .map(|n| ChangedFile {
            path: format!("src/file-{n:02}.rs"),
            status: "changed".to_string(),
            added: Some(1),
            removed: Some(0),
            ..ChangedFile::default()
        })
        .collect();
    let detail = RunDetail {
        change: Some(RunChange {
            state: "read".to_string(),
            files,
            added: Some(30),
            removed: Some(0),
            ..RunChange::default()
        }),
        ..RunDetail::default()
    };
    land_change(&mut state, detail);
    let mut seen = String::new();
    for _ in 0..60 {
        if card(&state).unread().is_none() {
            break;
        }
        press(&mut state, Key::Char('1'));
        assert_eq!(card(&state).chosen(), None);
        press(&mut state, Key::Enter);
        seen.push_str(&text(&state));
    }
    for n in 1..=30 {
        assert!(
            seen.contains(&format!("file-{n:02}")),
            "file {n} was never drawn: {seen}"
        );
    }
    press(&mut state, Key::Char('1'));
    assert_eq!(card(&state).chosen(), Some(Answer::Yes));
}

/// Lands the detail of the run that asked.
fn land_change(state: &mut bots_tui::state::State, detail: RunDetail) {
    let read = state
        .overlay_view
        .run
        .as_mut()
        .expect("the run was asked for");
    assert_eq!(read.run_id, ASKED);
    read.detail = Some(detail);
    let item = state.inbox.rows[0].clone();
    let facts = state.card_facts(&item);
    state.card.as_mut().expect("a card is open").update(facts);
    show(state);
}

/// While an answer is out no key answers again, and a read that drops the question changes nothing.
#[test]
fn a_second_press_while_sending_does_nothing() {
    let mut state = open(permission());
    press(&mut state, Key::Char('1'));
    press(&mut state, Key::Enter);
    assert_eq!(phase(&state), Some(Phase::Sending));
    assert!(text(&state).contains("Sending Yes to hello…"));
    for key in [
        Key::Enter,
        Key::Char('3'),
        Key::Char('n'),
        Key::Down,
        Key::Enter,
    ] {
        assert!(press(&mut state, key).is_empty(), "{key:?}");
    }
    read(&mut state, Vec::new());
    assert_eq!(phase(&state), Some(Phase::Sending));
    reply(&mut state, &call("approve", None), landed());
    assert_eq!(opened(&state), None);
}
