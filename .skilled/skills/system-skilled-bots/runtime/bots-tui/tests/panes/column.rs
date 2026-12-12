// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Column Tests
// ───────────────────────────────────────────────────────────────────

//! The column of bots: a full column from 100 columns that grows with the width, and every bot
//! the checkout defines listed, a bot that never ran last with its idle mark.

use super::support::*;
use bots_tui::ids::Tab;
use bots_tui::model::CheckoutScope;
use bots_tui::state::{Payload, State};
use bots_tui::Options;

/// The Activity tab at a size, with the status, inbox and activity fixtures landed.
fn landed(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows, Tab::Activity);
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

/// The ruled dark page draws its full column from 100 columns, a quarter of the width between 25
/// and 40 columns, its title on its own row under the rule beneath the tab strip, and no compact
/// column at any width.
#[test]
fn from_100_columns_the_ruled_column_grows_with_the_width() {
    for (cols, width) in [(100u16, 25usize), (120, 30), (160, 40), (200, 40)] {
        let state = landed(cols, 30);
        assert_eq!(
            state.column_width(),
            u16::try_from(width).unwrap(),
            "{cols}"
        );
        let drawn = draw_frame(&state, cols, 30, Options::default());
        assert_eq!(drawn[1], "\u{2500}".repeat(usize::from(cols)), "{cols}");
        let title: String = drawn[2].chars().take(width).collect();
        assert!(title.contains("Bots 4"), "{cols}: {drawn:#?}");
        let edge: Vec<char> = drawn[3].chars().collect();
        assert_eq!(edge[width], '\u{2502}', "{cols}: {drawn:#?}");
    }
}

/// Below 100 columns no column draws: the bots stack above the page across the whole width, their
/// count on the body's first row and the page's title under the rule that ends them, and the page
/// keeps its list with the selected row's detail.
#[test]
fn below_100_columns_no_column_draws() {
    let state = landed(99, 30);
    assert_eq!(state.column_width(), 0);
    let split = bots_tui::layout::frame::state_split(&state);
    let panel = split.sidebar.expect("99 columns stacks the bots");
    assert!(split.stacked);
    let drawn = draw_frame(&state, 99, 30, Options::default());
    assert_eq!(drawn[2].trim(), "Bots 4", "{drawn:#?}");
    let rule = usize::from(panel.bottom() - 1);
    assert_eq!(drawn[rule], "\u{2500}".repeat(99), "{drawn:#?}");
    assert!(drawn[rule + 1].starts_with("   Activity"), "{drawn:#?}");
    assert!(
        !drawn.iter().any(|row| row.contains('\u{2502}')),
        "a stacked frame draws a divider: {drawn:#?}"
    );
    // Opened, the page takes the list's rows and draws the selected row's detail under its list.
    let opened = State {
        page_expanded: true,
        ..landed(99, 30)
    };
    let drawn = draw_frame(&opened, 99, 30, Options::default());
    assert!(
        drawn
            .iter()
            .any(|row| row.contains("hello \u{b7} 1 needs you")),
        "{drawn:#?}"
    );
}

/// At 100 columns the bots stand beside the page as a column, and one column narrower they stack
/// above it: the same bots, drawn once in either arrangement.
#[test]
fn the_column_breakpoint_sits_between_99_and_100_columns() {
    let wide = landed(100, 30);
    assert!(wide.sidebar() && !wide.stacked());
    let narrow = landed(99, 30);
    assert!(narrow.stacked() && !narrow.sidebar());
    for (state, cols) in [(&wide, 100u16), (&narrow, 99)] {
        let drawn = draw_frame(state, cols, 30, Options::default());
        let counts = drawn.iter().filter(|row| row.contains("Bots 4")).count();
        assert_eq!(counts, 1, "{cols} columns names the bots once: {drawn:#?}");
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
    assert!(folded[2].contains(" Bots 5"), "{folded:#?}");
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
