// ───────────────────────────────────────────────────────────────────
// MODULE: Row Budget Tests
// ───────────────────────────────────────────────────────────────────

//! The row budget: a large payload visits at most the body height.

use std::time::{Duration, Instant};

use ratatui::backend::TestBackend;
use ratatui::Terminal;

use super::support::*;
use bots_tui::ids::Tab;
use bots_tui::keys::Key;
use bots_tui::model::{ActivityGroup, ActivityRow, RunState};
use bots_tui::screens;
use bots_tui::state::{ActivityKey, Msg, Payload, State};
use bots_tui::update::update;
use bots_tui::Options;

/// The text rows a 120x40 terminal leaves inside the pane's title row and the rules around it.
const BODY_ROWS: usize = 35;

/// The rows one page key moves by: the rows the list keeps above the detail stacked under it.
const PAGE_ROWS: usize = 21;

/// One row of the large payload, named by its index.
fn row(index: usize) -> ActivityRow {
    ActivityRow {
        bot_id: format!("b{index}"),
        identity: "x".to_string(),
        state: RunState::Failed,
        at: NOW.to_string(),
        actor: None,
        run_id: Some(format!("r{index}")),
        schedule: None,
        ..ActivityRow::default()
    }
}

/// One group of the large payload, holding `count` rows from `first` on.
fn group(id: String, title: String, first: usize, count: usize) -> ActivityGroup {
    ActivityGroup {
        id,
        title,
        rows: (first..first + count).map(row).collect(),
    }
}

/// The 2,000 rows in one group that never folds, landed on the activity tab at 120x40.
fn one_group() -> State {
    let mut state = base(120, 40, Tab::Activity);
    land(
        &mut state,
        Payload::Activity(vec![group(
            "failed".to_string(),
            "Failed".to_string(),
            0,
            2_000,
        )]),
    );
    state
}

/// The 2,000 rows spread over 200 groups of ten, landed on the activity tab at 120x40.
fn many_groups() -> State {
    let mut state = base(120, 40, Tab::Activity);
    let groups = (0..200)
        .map(|n| group(format!("g{n}"), format!("g{n}"), n * 10, 10))
        .collect();
    land(&mut state, Payload::Activity(groups));
    state
}

/// The bot id and run id the activity selection names.
fn selected_row(state: &State) -> (String, String) {
    match state.activity_view.selected.as_ref() {
        Some(ActivityKey::Run { bot_id, run_id, .. }) => (bot_id.clone(), run_id.clone()),
        other => panic!("the activity selection is not a run: {other:?}"),
    }
}

/// The list row that stands in reverse video, which marks the picked row at sixteen colours. The
/// detail under the list stands in reverse on its own heading, so the list row is the first.
fn focus_row(state: &State) -> String {
    let marked = reversed_rows(state, 120, 40, Options::default());
    assert!(!marked.is_empty(), "no row stands in reverse video");
    marked[0].clone()
}

/// The count a draw returns stays inside the list window and the body height.
fn assert_within_budget(state: &State, count: usize) {
    assert_eq!(state.body_rows(), BODY_ROWS, "the body band at 120x40");
    assert_eq!(
        state.page_rows(),
        PAGE_ROWS,
        "the page a key moves by at 120x40"
    );
    assert!(count >= 1, "the draw built no list line");
    // The caption heads the list rather than sitting above it, so the list draws in every body
    // row and a larger payload still costs no more than the body shows.
    assert!(
        count <= BODY_ROWS,
        "the draw built {count} lines for a {BODY_ROWS} row window"
    );
}

/// A payload of 2,000 rows costs only the lines the body shows, however far the selection moves.
#[test]
fn two_thousand_rows_visit_at_most_the_body_height() {
    let mut state = one_group();
    let (_, count) = draw_body(&state, 120, 40, Options::default());
    assert_within_budget(&state, count);

    for _ in 0..40 {
        update(&mut state, Msg::Key(Key::PageDown));
    }
    let (bot, run) = selected_row(&state);
    assert_eq!(run, "r840", "forty pages of 21 rows land on the 841st row");
    assert_eq!(bot, "b840", "the 841st row belongs to the 841st bot");
    let (_, count) = draw_body(&state, 120, 40, Options::default());
    assert_within_budget(&state, count);
    assert!(
        focus_row(&state).contains("b840"),
        "the focus row does not hold b840: {}",
        focus_row(&state)
    );

    let mut state = many_groups();
    for _ in 0..50 {
        update(&mut state, Msg::Key(Key::PageDown));
    }
    let (bot, _) = selected_row(&state);
    let (_, count) = draw_body(&state, 120, 40, Options::default());
    assert_within_budget(&state, count);
    assert!(
        focus_row(&state).contains(&bot),
        "the focus row does not hold {bot}: {}",
        focus_row(&state)
    );
}

/// Ten draws of the 2,000-row payload stay inside one 60 Hz frame.
#[test]
#[ignore = "a timing check the operator runs locally, so a loaded runner cannot fail the gate"]
fn two_thousand_rows_draw_under_16ms() {
    let state = one_group();
    let opts = Options::default();
    let mut terminal = Terminal::new(TestBackend::new(120, 40)).expect("the test terminal opens");
    terminal
        .draw(|frame| screens::draw(frame, &state, &opts))
        .expect("the warm up frame draws");

    let mut times = Vec::new();
    for _ in 0..10 {
        let start = Instant::now();
        terminal
            .draw(|frame| screens::draw(frame, &state, &opts))
            .expect("the timed frame draws");
        times.push(start.elapsed());
    }
    println!("ten draws of 2,000 rows: {times:?}");

    let slowest = times.iter().max().copied().unwrap_or_default();
    assert!(
        slowest < Duration::from_millis(16),
        "the slowest draw took {slowest:?}, over the 16 ms frame budget: {times:?}"
    );
}

/// Stacked at 80x24, the bots panel keeps at least eight rows over its rule and the page under it
/// keeps its composer and at least five transcript rows, on the titled frame and one row short of
/// it, where the page's title stands on the panel's rule.
#[test]
fn stacked_budget_keeps_eight_panel_rows_and_a_usable_page() {
    for rows in [24u16, 20] {
        let mut state = base(80, rows, Tab::Chat);
        land(&mut state, Payload::Inbox(inbox_fixture()));
        state.chat_view.bot = Some(bots_tui::ids::BotId("hello".to_string()));
        land(&mut state, Payload::Chat(chat_fixture()));
        let split = bots_tui::layout::frame::state_split(&state);
        let panel = split.sidebar.expect("80 columns stacks the bots");
        assert!(split.stacked, "80x{rows}");
        assert!(
            panel.height.saturating_sub(1) >= 8,
            "the panel keeps {} rows at 80x{rows}",
            panel.height - 1
        );
        assert!(
            bots_tui::layout::chat::chat_window_rows(&state) >= 5,
            "the page keeps {} transcript rows at 80x{rows}",
            bots_tui::layout::chat::chat_window_rows(&state)
        );
        let drawn = draw_frame(&state, 80, rows, Options::default());
        assert!(
            drawn[usize::from(split.main.y)..]
                .iter()
                .any(|row| row.contains("\u{276f} Enter to type")),
            "the page draws no composer at 80x{rows}: {drawn:#?}"
        );
    }
}
