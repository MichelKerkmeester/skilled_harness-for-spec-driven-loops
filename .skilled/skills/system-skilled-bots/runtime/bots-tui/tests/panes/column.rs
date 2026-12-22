// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Column Tests
// ───────────────────────────────────────────────────────────────────

//! The column of bots: a full column from 100 columns that grows with the width, and every bot
//! the checkout defines listed, a bot that never ran last with its idle mark.

use super::support::*;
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

#[test]
fn panel_heading_names_selection_only_while_the_panel_holds_the_keys() {
    use bots_tui::state::{ChatMode, Zone};

    let mut state = landed(120, 40);
    let heading = |state: &State| {
        draw_frame(state, 120, 40, Options::default())[2]
            .split('│')
            .next()
            .unwrap()
            .trim()
            .to_owned()
    };
    state.chat_view.mode = ChatMode::Typing;
    assert_eq!(heading(&state), "BOTS  4");
    state.chat_view.mode = ChatMode::Main;
    state.zone = Zone::Panel;
    assert_eq!(heading(&state), "BOTS  4   /   SELECT");
}

/// The ruled column takes three tenths of the width between 25 and 40 columns.
#[test]
fn from_100_columns_the_ruled_column_grows_with_the_width() {
    for (cols, width) in [(60u16, 25usize), (100, 30), (120, 36), (160, 40), (200, 40)] {
        let state = landed(cols, 30);
        assert_eq!(
            state.column_width(),
            u16::try_from(width).unwrap(),
            "{cols}"
        );
        let drawn = draw_frame(&state, cols, 30, Options::default());
        assert_eq!(drawn[1], "\u{2500}".repeat(usize::from(cols)), "{cols}");
        let panel: String = drawn[2].chars().take(width).collect();
        assert!(
            panel.contains("BOTS  4") && drawn[4].contains("NEEDS YOU  2"),
            "{cols}: {drawn:#?}"
        );
        let edge: Vec<char> = drawn[3].chars().collect();
        assert_eq!(edge[width], '┼', "{cols}: {drawn:#?}");
    }
}

/// At 60 columns the bots stand beside the page as a column, and one column narrower they are a
/// list of their own: the same bots, drawn once in either arrangement.
#[test]
fn the_column_breakpoint_sits_between_59_and_60_columns() {
    let wide = landed(60, 30);
    assert!(wide.sidebar() && !wide.one_view());
    let mut narrow = landed(59, 30);
    narrow.zone = bots_tui::state::Zone::Panel;
    assert!(narrow.list_shown() && !narrow.sidebar());
    for (state, cols) in [(&wide, 60u16), (&narrow, 59)] {
        let drawn = draw_frame(state, cols, 30, Options::default());
        let text = drawn.join("\n");
        for bot in ["hello", "digest", "nightly-report"] {
            assert_eq!(
                text.matches(bot).count(),
                1,
                "{cols} columns lists {bot} once: {drawn:#?}"
            );
        }
        for heading in ["NEEDS YOU  2", "FAILED  1"] {
            assert_eq!(
                text.matches(heading).count(),
                1,
                "{cols} columns counts {heading} once: {drawn:#?}"
            );
        }
        if cols == 60 {
            assert!(
                text.matches("BOTS  4").count() == 1,
                "{cols} columns repeats no panel title: {drawn:#?}"
            );
        }
    }
}

/// The panel lists every bot the checkout defines, and a bot that never ran stands last, in the
/// Idle group, with its idle mark and the words that say so once the group opens. The group draws
/// folded once the operator folds it.
#[test]
fn every_defined_bot_is_listed_and_a_new_one_stands_last() {
    let mut state = landed(140, 40);
    land(&mut state, Payload::Status(status_defining_a_new_bot()));
    let column_of = |state: &bots_tui::state::State| -> Vec<String> {
        // The column's own cells, from the body's edge up to its thin rule.
        let width = usize::from(state.column_width());
        draw_frame(state, 140, 40, Options::default())
            .iter()
            .map(|row| row.chars().take(width).collect())
            .collect()
    };
    state.panel_folded = vec![bots_tui::state::Group::Done, bots_tui::state::Group::Idle];
    let folded = column_of(&state);
    assert!(
        folded.iter().filter(|row| row.contains("BOTS  5")).count() == 1
            && folded.iter().any(|row| row.contains("NEEDS YOU  2")),
        "{folded:#?}"
    );
    let idle = folded
        .iter()
        .rposition(|row| row.trim_start().starts_with('\u{25b8}'))
        .expect("a folded group draws");
    assert!(folded[idle].contains("IDLE  1"), "{folded:#?}");

    state.panel_folded.clear();
    let column = column_of(&state);
    let row_of = |bot: &str| {
        column
            .iter()
            .position(|text| text.contains(&format!(" {bot}")))
            .unwrap_or_else(|| panic!("{bot} is not listed: {column:#?}"))
    };
    let new = row_of("zeta-new");
    for bot in ["hello", "digest", "nightly-report", "archive"] {
        assert!(
            row_of(bot) < new,
            "{bot} stands after the new bot: {column:#?}"
        );
    }
    assert!(
        column[new].contains("\u{25cb} zeta-new"),
        "the new bot has no idle mark: {column:#?}"
    );
    assert!(
        column[new + 1] == " ".repeat(usize::from(state.column_width())),
        "{column:#?}"
    );
}
