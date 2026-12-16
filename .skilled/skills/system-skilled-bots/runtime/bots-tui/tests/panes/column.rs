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

/// The ruled dark page draws its full column from 60 columns, a quarter of the width between 25
/// and 40 columns, its groups on the rows under the rule beneath the tab strip, and no title of
/// its own because the brand already names the screen.
#[test]
fn from_100_columns_the_ruled_column_grows_with_the_width() {
    for (cols, width) in [(60u16, 25usize), (100, 25), (120, 30), (160, 40), (200, 40)] {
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
            panel.contains("Needs you 2") && !panel.contains("Bots 4"),
            "{cols}: {drawn:#?}"
        );
        let edge: Vec<char> = drawn[3].chars().collect();
        assert_eq!(edge[width], '\u{2502}', "{cols}: {drawn:#?}");
    }
}

/// At 60 columns the bots stand beside the page as a column, and one column narrower they stack
/// above it: the same bots, drawn once in either arrangement.
#[test]
fn the_column_breakpoint_sits_between_59_and_60_columns() {
    let wide = landed(60, 30);
    assert!(wide.sidebar() && !wide.stacked());
    let narrow = landed(59, 30);
    assert!(narrow.stacked() && !narrow.sidebar());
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
        for heading in ["Needs you 2", "Failed 1"] {
            assert_eq!(
                text.matches(heading).count(),
                1,
                "{cols} columns counts {heading} once: {drawn:#?}"
            );
        }
        if cols == 60 {
            assert!(
                !text.contains("Bots 4"),
                "{cols} columns repeats no panel title: {drawn:#?}"
            );
        }
    }
}

/// The panel lists every bot the checkout defines, and a bot that never ran stands last, in the
/// folded Idle group, with its idle mark and the words that say so once the group opens.
#[test]
fn every_defined_bot_is_listed_and_a_new_one_stands_last() {
    let mut state = landed(140, 40);
    land(&mut state, Payload::Status(status_defining_a_new_bot()));
    let column_of = |state: &bots_tui::state::State| -> Vec<String> {
        // The column's own cells, past the body's margin, up to its thin rule.
        draw_frame(state, 140, 40, Options::default())
            .iter()
            .map(|row| row.chars().skip(2).take(28).collect())
            .collect()
    };
    let folded = column_of(&state);
    assert!(
        folded.iter().all(|row| !row.contains("Bots 5"))
            && folded.iter().any(|row| row.contains("Needs you 2")),
        "{folded:#?}"
    );
    let idle = folded
        .iter()
        .rposition(|row| row.trim_start().starts_with('\u{25b8}'))
        .expect("a folded group draws");
    assert!(folded[idle].contains("Idle 1"), "{folded:#?}");

    state.panel_open.push(bots_tui::state::Group::Done);
    state.panel_open.push(bots_tui::state::Group::Idle);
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
        column[new + 1].contains("Idle \u{b7} no run yet"),
        "{column:#?}"
    );
}
