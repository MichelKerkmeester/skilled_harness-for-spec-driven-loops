// ───────────────────────────────────────────────────────────────────
// MODULE: Row Budget Tests
// ───────────────────────────────────────────────────────────────────

//! The row budget: a large payload visits at most the body height.

use super::support::*;
use bots_tui::state::Payload;
use bots_tui::Options;

/// Stacked at 80x24, the bots panel keeps at least eight rows over its rule and the page under it
/// keeps its composer and at least five transcript rows, on the titled frame and one row short of
/// it, where the page's title stands on the panel's rule.
#[test]
fn stacked_budget_keeps_eight_panel_rows_and_a_usable_page() {
    for rows in [24u16, 20] {
        let mut state = base(80, rows);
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
