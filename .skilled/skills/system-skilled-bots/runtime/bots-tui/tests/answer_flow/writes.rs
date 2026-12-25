// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Write Tests
// ───────────────────────────────────────────────────────────────────

//! What the CLI is called with, read from the log of the fake one, and what its reply does.

use serde_json::json;

use super::support::*;
use bots_tui::keys::Key;

/// Each answer reaches the CLI with its own scope, its wait and its place, and closes its card.
#[test]
fn each_answer_reaches_the_cli_as_the_card_said() {
    let place = json!({
        "asks": "approval",
        "args": { "channel": "#releases" },
        "masked": false,
        "kindShown": "post",
        "standing": {
            "offer": true, "kind": "post", "covers": "place",
            "target": { "type": "channel", "value": "#releases" }, "maxHours": 24
        },
    });
    let cases = [
        (permission(), "1", "--scope once --hold 10", "approve"),
        (permission(), "3", "--scope deny --hold 10", "deny"),
        (
            place,
            "2",
            "--scope always --expires 24 --target channel:#releases --hold 10",
            "approve",
        ),
        (replies(), "1", "--hold 10", "#releases"),
    ];
    for (at, (fields, number, options, said)) in cases.into_iter().enumerate() {
        let desk = desk(&format!("af-writes-{at}"), "ok");
        let mut state = open(fields);
        type_text(&mut state, number);
        let effects = press(&mut state, Key::Enter);
        desk.run(&mut state, &effects);
        let repo = desk.fx.dir.display();
        assert_eq!(
            desk.answers(),
            vec![format!("answer {options} --repo {repo} -- {ASKED} {said}")]
        );
        assert_eq!(opened(&state), None);
        desk.worker.shutdown();
    }
}

/// Words that begin with a dash reach the CLI as words.
#[test]
fn words_that_begin_with_a_dash_stay_words() {
    let desk = desk("af-writes-dash", "ok");
    let mut state = open(own_words());
    type_text(&mut state, "--force is fine");
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "the first Enter confirms"
    );
    show(&mut state);
    let effects = press(&mut state, Key::Enter);
    desk.run(&mut state, &effects);
    let logged = desk.answers();
    assert!(
        logged[0].ends_with(&format!("-- {ASKED} --force is fine")),
        "{logged:?}"
    );
    desk.worker.shutdown();
}

/// The line the CLI refuses with stands on the card in the app's own words.
#[test]
fn a_refusal_of_the_cli_stands_on_the_card() {
    let desk = desk("af-writes-refused", "refuse-answer-not-approver");
    let mut state = open(permission());
    press(&mut state, Key::Char('1'));
    let effects = press(&mut state, Key::Enter);
    desk.run(&mut state, &effects);
    assert!(text(&state).contains("Not sent. You may not answer for this bot."));
    desk.worker.shutdown();
}
