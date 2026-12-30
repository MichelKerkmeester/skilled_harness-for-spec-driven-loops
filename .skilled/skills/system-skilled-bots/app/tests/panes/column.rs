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

/// The layer's title names the count of bots, whichever mode the page under it is in, and stands
/// in the input band between its two rules with the page above it.
#[test]
fn the_list_title_names_the_bot_count_in_every_chat_mode() {
    use bots_tui::state::ChatMode;
    for (mode, at) in [(ChatMode::Main, "Main"), (ChatMode::Typing, "Typing")] {
        let mut state = landed(120, 40);
        state.chat_view.mode = mode;
        let drawn = list_at(&state, 120, 40);
        let title = drawn
            .iter()
            .find(|row| row.starts_with("Bots ("))
            .unwrap_or_else(|| panic!("{at}: no list title stands: {drawn:#?}"));
        assert!(
            title.contains("Bots (4)"),
            "{at}: the title names the count: {title:?}"
        );
    }
}

/// The title counts every bot the read names while a typed search narrows the rows to the bots
/// it names, case aside, and the search line shows what was typed.
#[test]
fn the_title_counts_every_bot_and_a_search_narrows_the_rows() {
    // Three bots in the read: the title says so.
    let mut state = landed(120, 40);
    let mut status = status_fixture();
    status
        .rows
        .retain(|row| row.kind == "bot" && row.bot_id != "archive");
    land(&mut state, Payload::Status(status));
    let drawn = list_at(&state, 120, 40);
    let title = drawn
        .iter()
        .find(|row| row.starts_with("Bots ("))
        .expect("the title stands");
    assert!(
        title.contains("Bots (3)"),
        "the title counts the read: {title:?}"
    );

    // A typed search narrows the rows case aside; the title still counts every bot.
    let mut state = landed(120, 40);
    press(&mut state, Key::Alt('s'));
    for c in "DIGEST".chars() {
        press(&mut state, Key::Char(c));
    }
    let drawn = draw_frame(&state, 120, 40, Options::default());
    let text = drawn.join("\n");
    assert!(
        drawn.iter().any(|row| row.starts_with("> DIGEST")),
        "the search line shows the typed text: {drawn:#?}"
    );
    let waiting: Vec<&String> = drawn
        .iter()
        .filter(|row| row.contains("Needs you"))
        .collect();
    assert_eq!(
        waiting.len(),
        1,
        "the search leaves one waiting row: {drawn:#?}"
    );
    assert!(waiting[0].contains("digest"), "{drawn:#?}");
    assert!(
        !text.contains("Ship the release?"),
        "the search leaves another bot's row: {drawn:#?}"
    );
    assert!(
        drawn
            .iter()
            .any(|row| row.starts_with("Bots (") && row.contains("Bots (4)")),
        "the title still counts every bot: {drawn:#?}"
    );
}

/// The list layer draws the same bots once at 59 and at 60 columns: one flat layout at every
/// width, so a narrow window changes how the rows cut and nothing else.
#[test]
fn the_list_layer_draws_the_same_bots_at_59_and_60_columns() {
    for cols in [59u16, 60] {
        let state = landed(cols, 30);
        let drawn = list_at(&state, cols, 30);
        let text = drawn.join("\n");
        for bot in ["hello", "digest", "nightly-report", "archive"] {
            assert_eq!(
                text.matches(bot).count(),
                1,
                "{cols} columns lists {bot} once: {drawn:#?}"
            );
        }
        // One flat row per bot carries its state words beside its name; no group heading stands.
        assert_eq!(
            text.matches("Needs you").count(),
            2,
            "{cols} columns says the waiting words once per bot: {drawn:#?}"
        );
        assert_eq!(
            text.matches("Run failed").count(),
            1,
            "{cols} columns says the failed words once: {drawn:#?}"
        );
        assert_eq!(
            text.matches("Bots (4)").count(),
            1,
            "{cols} columns repeats no list title: {drawn:#?}"
        );
    }
}

/// The list lists every bot the checkout defines, and a bot that never ran stands last, in the
/// Idle group, with its idle mark.
#[test]
fn every_defined_bot_is_listed_and_a_new_one_stands_last() {
    let mut state = landed(140, 40);
    land(&mut state, Payload::Status(status_defining_a_new_bot()));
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
