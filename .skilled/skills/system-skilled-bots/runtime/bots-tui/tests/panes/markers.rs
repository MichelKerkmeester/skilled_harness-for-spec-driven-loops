// ───────────────────────────────────────────────────────────────────
// MODULE: Marker Column Tests
// ───────────────────────────────────────────────────────────────────

//! The marker column, in both glyph sets.

use super::support::*;
use bots_tui::ids::Tab;
use bots_tui::model::{ActivityGroup, ActivityRow, RunState};
use bots_tui::state::Payload;
use bots_tui::Options;

/// The column the state marker draws in: the body's margin, the pane's rule and its padding, then
/// the focus mark and its space, so one marker column holds on every row.
const MARKER_COLUMN: usize = 5;

/// One group per state word, each holding one row, so every marker lands on its own line.
fn groups_of(raws: &[&str]) -> Vec<ActivityGroup> {
    raws.iter()
        .enumerate()
        .map(|(i, raw)| ActivityGroup {
            id: format!("g{i}"),
            title: format!("Group {i}"),
            rows: vec![ActivityRow {
                bot_id: format!("b{i}"),
                identity: "x".to_string(),
                state: RunState::from_raw(raw),
                at: NOW.to_string(),
                ..ActivityRow::default()
            }],
        })
        .collect()
}

/// The symbol one column of a drawn row holds.
fn cell(line: &str, column: usize) -> String {
    line.chars().skip(column).take(1).collect()
}

/// Every run state draws its own ASCII marker in the marker column.
#[test]
fn panes_draw_the_ascii_markers() {
    let mut state = opened(base(80, 60, Tab::Activity));
    let raws = [
        "working",
        "done",
        "failed",
        "needs_you",
        "stopped",
        "scheduled",
        "recurring",
        "some-new-state",
    ];
    land(&mut state, Payload::Activity(groups_of(&raws)));
    // Each group takes its heading, its row and the blank row after it, so the markers land three
    // lines apart from the first text row under the pane's title.
    let (drawn, _) = draw_body(
        &state,
        80,
        60,
        Options {
            mono: false,
            ascii: true,
            ..boxed()
        },
    );
    let marks = ["*", "+", "x", "!", "-", "o", "r", "?"];
    for (i, mark) in marks.iter().enumerate() {
        let row = 4 + 3 * i;
        assert_eq!(cell(&drawn[row], MARKER_COLUMN), *mark, "row {row}");
    }
    // Sixteen colours mark the picked row in reverse video, so the ASCII frame draws no `>` there.
    assert!(in_pane(&drawn[4]).starts_with("   * "), "{}", drawn[4]);
}

/// The scheduled, recurring and unknown states keep their own glyph, and an empty state reads
/// missing on the page under the list, the row holding no column for the word.
#[test]
fn scheduled_recurring_and_unknown_carry_their_own_glyph() {
    // Three rows over the old 24 hold the strip and its rule the stacked panel keeps.
    let mut state = opened(base(80, 27, Tab::Activity));
    let raws = ["scheduled", "recurring", "some-new-state", ""];
    land(&mut state, Payload::Activity(groups_of(&raws)));
    let (drawn, _) = draw_body(&state, 80, 27, boxed());
    let marks = ["\u{25cc}", "\u{21bb}", "\u{25c7}", "\u{25c7}"];
    // The heading, the row and the blank row after it put one group every three lines.
    for (i, mark) in marks.iter().enumerate() {
        let row = 4 + 3 * i;
        assert_eq!(cell(&drawn[row], MARKER_COLUMN), *mark, "row {row}");
    }
    assert!(drawn[10].contains("b2"), "{}", drawn[10]);
    assert!(drawn[13].contains("b3"), "{}", drawn[13]);

    // The page of the empty state names the word the row can no longer carry.
    let mut state = base(120, 40, Tab::Activity);
    land(&mut state, Payload::Activity(groups_of(&[""])));
    let (drawn, _) = draw_body(&state, 120, 40, boxed());
    let page: String = drawn[2..].join("\n");
    assert!(page.contains("missing"), "{page:?}");
}
