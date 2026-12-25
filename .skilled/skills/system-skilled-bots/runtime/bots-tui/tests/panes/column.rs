// ───────────────────────────────────────────────────────────────────
// MODULE: Bots List Tests
// ───────────────────────────────────────────────────────────────────

//! The bots list layer over the page: its title names the count of bots in every chat mode, the
//! same bots are listed once at 59 and at 60 columns, and every bot the checkout defines is
//! listed, a bot that never ran last with its idle mark.

use super::support::*;
use bots_tui::keys::Key;
use bots_tui::model::CheckoutScope;
use bots_tui::state::{Payload, State};
use bots_tui::Options;

/// The Activity tab at a size, with the status, inbox and activity fixtures landed.
fn landed(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    land(&mut state, Payload::Activity(activity_fixture()));
    state
}

/// The status fixture with the checkout it was read from, which defines one bot no status row
/// names because it never ran.
fn status_defining_a_new_bot() -> bots_tui::model::StatusPayload {
    let mut status = status_fixture();
    status.checkout = Some(CheckoutScope {
        identity: Some("skilled-scratch/hello".to_string()),
        bots: ["archive", "digest", "hello", "nightly-report", "zeta-new"]
            .iter()
            .map(|bot| bot.to_string())
            .collect(),
        last_bot: None,
        ..CheckoutScope::default()
    });
    status
}

/// The frame with the bots list open over the page, opened by its own key.
fn list_at(state: &State, cols: u16, rows: u16) -> Vec<String> {
    let mut state = state.clone();
    press(&mut state, Key::Alt('s'));
    draw_frame(&state, cols, rows, Options::default())
}

/// The layer's title names the count of bots, whichever mode the page under it is in.
#[test]
fn the_list_title_names_the_bot_count_in_every_chat_mode() {
    use bots_tui::state::ChatMode;
    for (mode, at) in [(ChatMode::Main, "Main"), (ChatMode::Typing, "Typing")] {
        let mut state = landed(120, 40);
        state.chat_view.mode = mode;
        let drawn = list_at(&state, 120, 40);
        assert!(
            drawn[0].contains("Bots · 4"),
            "{at}: the title names the count: {drawn:#?}"
        );
    }
}

/// The list layer draws the same bots once at 59 and at 60 columns: one layout at every width, so
/// a narrow window changes how the rows wrap and nothing else.
#[test]
fn the_list_layer_draws_the_same_bots_at_59_and_60_columns() {
    for cols in [59u16, 60] {
        let state = landed(cols, 30);
        let drawn = list_at(&state, cols, 30);
        let text = drawn.join("\n");
        for bot in ["hello", "digest", "nightly-report"] {
            assert_eq!(
                text.matches(bot).count(),
                1,
                "{cols} columns lists {bot} once: {drawn:#?}"
            );
        }
        for heading in ["Needs you  2", "Failed  1"] {
            assert_eq!(
                text.matches(heading).count(),
                1,
                "{cols} columns counts {heading} once: {drawn:#?}"
            );
        }
        assert_eq!(
            text.matches("Bots · 4").count(),
            1,
            "{cols} columns repeats no list title: {drawn:#?}"
        );
    }
}

/// The list lists every bot the checkout defines, and a bot that never ran stands last, in the
/// Idle group, with its idle mark. The group draws folded once the operator folds it.
#[test]
fn every_defined_bot_is_listed_and_a_new_one_stands_last() {
    let mut state = landed(140, 40);
    land(&mut state, Payload::Status(status_defining_a_new_bot()));
    state.panel_folded = vec![bots_tui::state::Group::Done, bots_tui::state::Group::Idle];
    let folded = list_at(&state, 140, 40);
    assert!(
        folded.iter().filter(|row| row.contains("Bots · 5")).count() == 1
            && folded.iter().any(|row| row.contains("Needs you  2")),
        "{folded:#?}"
    );
    let idle = folded
        .iter()
        .rposition(|row| row.trim_start().starts_with('\u{25b8}'))
        .expect("a folded group draws");
    assert!(folded[idle].contains("Idle  2"), "{folded:#?}");

    state.panel_folded.clear();
    let list = list_at(&state, 140, 40);
    let row_of = |bot: &str| {
        list.iter()
            .position(|text| text.contains(&format!(" {bot}")))
            .unwrap_or_else(|| panic!("{bot} is not listed: {list:#?}"))
    };
    let new = row_of("zeta-new");
    for bot in ["hello", "digest", "nightly-report", "archive"] {
        assert!(
            row_of(bot) < new,
            "{bot} stands after the new bot: {list:#?}"
        );
    }
    assert!(
        list[new].contains("\u{25cb} zeta-new"),
        "the new bot has no idle mark: {list:#?}"
    );
    assert!(
        list[new + 1].trim().is_empty(),
        "no blank row stands under the last bot: {list:#?}"
    );
}
