// ───────────────────────────────────────────────────────────────────
// MODULE: Activity Pane Tests
// ───────────────────────────────────────────────────────────────────

//! The activity pane: its rows, their order, the blank rows between its blocks, the window its
//! scroll opens on and the words its lines carry.

use std::ops::RangeInclusive;

use super::support::*;
use bots_tui::ids::Tab;
use bots_tui::keys::Key;
use bots_tui::model::ActivityGroup;
use bots_tui::state::{Msg, Payload};
use bots_tui::update::update;

/// The list side of one drawn row at a hundred and twenty columns, the columns left of the
/// three blank columns that stand before the detail text.
fn left(line: &str) -> String {
    in_pane(line)
}

/// One list row of the 80-wide body read inside its pane: its text, then its age at the right end
/// of the 74 columns the list draws in, after the one blank column the rule keeps.
fn row_with_age(text: &str, age: &str) -> String {
    let gap = 75 - text.chars().count() - age.chars().count();
    format!("{text}{}{age}", " ".repeat(gap))
}

/// The drawn body rows, each with the buffer's padding taken off.
fn body(drawn: &[String], rows: RangeInclusive<usize>) -> Vec<String> {
    drawn[rows].iter().map(|row| in_pane(row)).collect()
}

/// The frame rows a drawn body leaves blank inside its pane.
fn blank_rows(drawn: &[String], rows: RangeInclusive<usize>) -> Vec<usize> {
    rows.filter(|row| in_pane(&drawn[*row]).trim().is_empty())
        .collect()
}

/// The activity pane draws its groups in payload order and leaves an empty group out.
#[test]
fn activity_groups_draw_in_payload_order() {
    let mut state = base(120, 60, Tab::Activity);
    let mut groups = activity_fixture();
    groups.insert(
        1,
        ActivityGroup {
            id: "empty".to_string(),
            title: "Empty".to_string(),
            rows: Vec::new(),
        },
    );
    land(&mut state, Payload::Activity(groups));
    let (drawn, _) = draw_body(&state, 120, 60, boxed());

    // The counts stand in the pane's title on its own row.
    assert!(
        drawn[2].contains("Activity \u{b7} 2 need you \u{b7} 1 working \u{b7} 1 failed"),
        "{}",
        drawn[2]
    );

    // The whole list fits the rows above the stacked detail, so no group folds.
    let headings = [
        "Needs you 2",
        "Working 1",
        "Scheduled 2",
        "Done 1",
        "Stopped 1",
        "Failed 1",
        "Recurring 2",
    ];
    let mut positions: Vec<usize> = Vec::new();
    for heading in headings {
        let found = (2..60).find(|row| left(&drawn[*row]).trim() == heading);
        positions.push(found.unwrap_or_else(|| panic!("the heading {heading} is not drawn")));
    }
    assert!(
        positions.windows(2).all(|pair| pair[0] < pair[1]),
        "{positions:?}"
    );

    for row in &drawn {
        assert!(!row.contains("Empty"), "{row}");
    }

    // Every row is drawn inside its own group's block, in payload order.
    for (index, group) in activity_fixture().into_iter().enumerate() {
        let from = positions[index] + 1;
        let to = positions.get(index + 1).copied().unwrap_or(60);
        let mut at = from;
        for row in &group.rows {
            let found = (at..to).find(|line| left(&drawn[*line]).contains(&row.bot_id));
            at = found.unwrap_or_else(|| {
                panic!("the row {} {} is not drawn", row.bot_id, row.state.as_str())
            }) + 1;
        }
    }
}

/// The 80x24 list is each group's heading over its own rows, with the question under a needs-you
/// row, every age at the list's right end, the working run counting how long it has worked, and
/// the quiet groups folded to their headings above the stacked detail.
#[test]
fn activity_body_reads_the_counts_over_its_rows() {
    // An opened page at 80x27 keeps the 19 body rows an 80x24 page kept before the bots panel
    // stacked above it: the strip and its rule take the three rows between.
    let state = opened(frame_state("Shell, Activity tab, rows", 80, 27));
    assert_eq!(
        state.body_rows(),
        19,
        "80x27 opened leaves a body of 19 rows"
    );
    let (drawn, _) = draw_body(&state, 80, 27, boxed());
    let expected = vec![
        " Needs you 2".to_string(),
        row_with_age("   ? hello", "2m ago"),
        "     Ship the release?".to_string(),
        row_with_age("   ? digest", "9m ago"),
        "     Which channel?".to_string(),
        String::new(),
        " Working 1".to_string(),
        row_with_age("   \u{25d0} nightly-report", "24s"),
        String::new(),
        " \u{25b8} Scheduled 2".to_string(),
        " \u{25b8} Done 1".to_string(),
        " \u{25b8} Stopped 1".to_string(),
    ];
    assert_eq!(body(&drawn, 3..=14), expected);
}

/// The blank rows between blocks stand after every group above the stacked detail. Folded
/// headings that follow one another take no blank row between them. A window whose last line lands
/// on a heading draws that line blank rather than a heading with no row under it.
#[test]
fn activity_blank_rows_follow_the_blocks_that_fit() {
    let state = frame_state("Shell, Activity tab, rows", 100, 30);
    assert_eq!(state.body_rows(), 25, "100x30 leaves a body of 25 rows");
    let (drawn, _) = draw_body(&state, 100, 30, boxed());
    assert_eq!(blank_rows(&drawn, 3..=17), vec![8, 11, 15]);

    // An opened page keeps the body an unstacked one kept three rows lower: the strip and its
    // rule take those rows on a titled frame, and two on a shorter one, which shares the rule.
    let state = opened(frame_state("Shell, Activity tab, rows", 46, 39));
    assert_eq!(
        state.body_rows(),
        31,
        "46x39 opened leaves a body of 31 rows"
    );
    let (drawn, _) = draw_body(&state, 46, 39, boxed());
    assert_eq!(blank_rows(&drawn, 3..=21), vec![8, 11, 15, 18, 20, 21]);

    // At 14 body rows the window's last line falls on the Working heading, so the heading gives
    // way to a blank line rather than naming a group whose rows the window hides.
    let state = opened(frame_state("Shell, Activity tab, rows", 80, 20));
    assert_eq!(
        state.body_rows(),
        14,
        "80x20 opened leaves a body of 14 rows"
    );
    let (drawn, _) = draw_body(&state, 80, 20, boxed());
    assert_eq!(blank_rows(&drawn, 2..=8), vec![7, 8]);
    assert!(
        !drawn.iter().any(|row| row.contains("Working")),
        "the heading under the window's last line is drawn"
    );
}

/// The smallest body, four rows, draws the selected row and its question whole and one row in
/// reverse video, because a window never ends on a group heading with no row under it.
#[test]
fn activity_scrolls_the_heading_off_the_top() {
    let state = frame_state("Shell, Activity tab, rows", 24, 8);
    assert_eq!(state.body_rows(), 4, "24x8 leaves a body of four rows");
    let (drawn, _) = draw_body(&state, 24, 8, boxed());
    let rows: Vec<String> = drawn[2..=5].iter().map(|row| in_pane(row)).collect();
    assert!(rows[1].starts_with("   ? hello"), "{rows:?}");
    assert!(rows[2].starts_with("     Ship the rele"), "{rows:?}");
    assert!(rows[3].starts_with("   ? digest"), "{rows:?}");
    let marked = reversed_rows(&state, 24, 8, boxed());
    assert_eq!(
        marked.len(),
        1,
        "one row stands in reverse video: {marked:?}"
    );
    assert!(marked[0].contains("? hello"), "{marked:?}");
}

/// Down moves the mark to the next row and the detail stacked under the list follows it.
#[test]
fn down_moves_the_mark_and_the_detail() {
    let mut state = frame_state("Shell, Activity tab, rows", 120, 40);
    update(&mut state, Msg::Key(Key::Down));
    let (drawn, _) = draw_body(&state, 120, 40, boxed());
    assert!(
        drawn[6].trim_start().starts_with("? digest"),
        "{}",
        drawn[6]
    );
    let marked = reversed_rows(&state, 120, 40, boxed());
    assert!(
        marked
            .iter()
            .any(|row| row.contains("\u{2502}     ? digest")),
        "{marked:?}"
    );
    assert!(
        !marked.iter().any(|row| row.contains("? hello")),
        "{marked:?}"
    );
    assert!(drawn[4].trim_start().starts_with("? hello"), "{}", drawn[4]);
    // The detail under the list names the bot on its first line and opens on the ask.
    let rule = (3..40)
        .find(|row| drawn[*row].trim().starts_with('\u{2500}'))
        .expect("the detail stands under a rule");
    assert_eq!(drawn[rule + 1].trim(), "digest \u{b7} 1 needs you");
    assert_eq!(drawn[rule + 3].trim(), "Which channel?");
}
