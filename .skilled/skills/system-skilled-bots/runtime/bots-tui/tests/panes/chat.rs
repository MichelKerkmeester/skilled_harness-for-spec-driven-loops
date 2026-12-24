// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Pane Tests
// ───────────────────────────────────────────────────────────────────

//! The chat body's pane test.

use super::support::*;
use bots_tui::ids::BotId;
use bots_tui::state::Payload;
use bots_tui::Options;

/// The page of a chosen bot with the fixture transcript landed, at one size.
fn page(cols: u16, rows: u16) -> bots_tui::state::State {
    let mut state = base(cols, rows);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(&mut state, Payload::Chat(chat_fixture()));
    state
}

/// The chat body draws the transcript's first turn and never more lines than its window holds.
#[test]
fn chat_body_draws_the_first_message() {
    for (cols, rows) in [(80u16, 24u16), (120u16, 40u16)] {
        let state = page(cols, rows);
        // The conversation is the whole terminal, so the whole frame is read, not a band of it.
        let drawn = draw_frame(&state, cols, rows, Options::default());
        assert!(
            drawn.iter().any(|row| row.contains("21:02  You")),
            "the page draws no first turn's head at {cols}x{rows}: {drawn:#?}"
        );
        let text = drawn
            .iter()
            .position(|row| row.contains("       what changed on main since yesterday?"))
            .unwrap_or_else(|| {
                panic!("the page draws no first message at {cols}x{rows}: {drawn:#?}")
            });
        // The head above a turn carries its clock time, and no facts line follows the text: the
        // row under the message is blank.
        assert!(
            drawn[text + 1].trim().is_empty(),
            "a facts line follows the first message at {cols}x{rows}: {:?}",
            drawn[text + 1]
        );
        assert!(
            !drawn.iter().any(|row| row.contains("phase 010")),
            "the page draws a placeholder at {cols}x{rows}: {drawn:#?}"
        );
        // The window the app measures for the transcript ends where the foot begins: the rule
        // above the input stands on the first row past the window, and the input opens on " ❯ ".
        let window = bots_tui::layout::chat::chat_window_rows(&state);
        let rule = drawn
            .iter()
            .position(|row| row.chars().all(|c| c == '\u{2500}'))
            .unwrap_or_else(|| panic!("the page draws no foot rule at {cols}x{rows}: {drawn:#?}"));
        assert_eq!(
            rule, window,
            "the foot stands off the window at {cols}x{rows}"
        );
        assert!(
            drawn[window + 1].contains("\u{276f} Answer hello"),
            "the input does not open the foot at {cols}x{rows}: {:?}",
            drawn[window + 1]
        );
    }

    // A long transcript draws only the window, so the foot still stands where the window ends.
    let mut state = page(80, 24);
    let first = state.chat.rows.messages[0].clone();
    state.chat.rows.messages = vec![first; 1_000];
    let drawn = draw_frame(&state, 80, 24, Options::default());
    let window = bots_tui::layout::chat::chat_window_rows(&state);
    let rule = drawn
        .iter()
        .position(|row| row.chars().all(|c| c == '\u{2500}'))
        .unwrap_or_else(|| panic!("a thousand messages drew no foot rule: {drawn:#?}"));
    assert_eq!(
        rule, window,
        "a thousand messages pushed the foot off the window: {drawn:#?}"
    );
    assert!(
        drawn[window + 1].contains("\u{276f} Answer hello"),
        "a thousand messages took the input row: {:?}",
        drawn[window + 1]
    );
}
