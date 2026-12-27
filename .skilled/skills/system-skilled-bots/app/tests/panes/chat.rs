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
        // The first turn opens on the prompt mark in the message column; no head row of clock and
        // name stands above it.
        let text = drawn
            .iter()
            .position(|row| row.contains("❯ what changed on main since yesterday?"))
            .unwrap_or_else(|| {
                panic!("the page draws no first message at {cols}x{rows}: {drawn:#?}")
            });
        let mark_at = drawn[text]
            .chars()
            .position(|c| c == '❯')
            .expect("the prompt mark draws");
        assert_eq!(
            mark_at, 1,
            "the prompt mark stands at column {mark_at} at {cols}x{rows}"
        );
        // No facts line follows the text: the row under the message is blank.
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
        // From 24 rows on one blank parts the window from the foot.
        let foot = window + usize::from(state.size.rows >= 24);
        let rule = drawn
            .iter()
            .position(|row| row.chars().all(|c| c == '\u{2500}'))
            .unwrap_or_else(|| panic!("the page draws no foot rule at {cols}x{rows}: {drawn:#?}"));
        assert_eq!(
            rule, foot,
            "the foot stands off the window at {cols}x{rows}"
        );
        assert!(
            drawn[foot + 1].contains("\u{276f} Answer hello"),
            "the input does not open the foot at {cols}x{rows}: {:?}",
            drawn[foot + 1]
        );
    }

    // A long transcript draws only the window, so the foot still stands where the window ends.
    let mut state = page(80, 24);
    let first = state.chat.rows.messages[0].clone();
    state.chat.rows.messages = vec![first; 1_000];
    let drawn = draw_frame(&state, 80, 24, Options::default());
    let window = bots_tui::layout::chat::chat_window_rows(&state);
    // From 24 rows on one blank parts the window from the foot.
    let foot = window + usize::from(state.size.rows >= 24);
    let rule = drawn
        .iter()
        .position(|row| row.chars().all(|c| c == '\u{2500}'))
        .unwrap_or_else(|| panic!("a thousand messages drew no foot rule: {drawn:#?}"));
    assert_eq!(
        rule, foot,
        "a thousand messages pushed the foot off the window: {drawn:#?}"
    );
    assert!(
        drawn[foot + 1].contains("\u{276f} Answer hello"),
        "a thousand messages took the input row: {:?}",
        drawn[foot + 1]
    );
}

/// One speaker's conversation at one size: the operator and the shown bot only.
fn one_speaker(cols: u16, rows: u16) -> bots_tui::state::State {
    let mut state = base(cols, rows);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    let transcript: bots_tui::model::Transcript = serde_json::from_str(
        r#"{"version":1,"conversationId":"hello","messages":[
            {"schemaVersion":1,"id":"m1","conversationId":"hello","botId":"hello","role":"human","text":"what changed on main since yesterday?","at":"2026-11-25T21:02:12.000Z","runId":null,"by":"ada"},
            {"schemaVersion":1,"id":"m2","conversationId":"hello","botId":"hello","role":"bot","text":"Three merges: the lint fix, the changelog and the CI cache bump.","at":"2026-11-25T21:03:40.000Z","runId":null,"by":"bot"}
        ]}"#,
    )
    .expect("the transcript parses");
    land(&mut state, Payload::Chat(transcript));
    state
}

/// The operator's message stands on its quiet band with the prompt mark, and the bot's answer
/// starts with the round mark and its wrapped rows hang under the words. No column carries the
/// clock or the speaker's name.
#[test]
fn a_message_draws_on_its_mark_without_a_clock_column() {
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16)] {
        let state = one_speaker(cols, rows);
        let drawn = draw_frame(&state, cols, rows, Options::default());
        // The operator's turn opens on the prompt mark at column 1.
        let yours = drawn
            .iter()
            .position(|row| row.contains("what changed on main"))
            .expect("the operator's message draws");
        let mark = drawn[yours]
            .chars()
            .position(|c| c == '❯')
            .expect("the mark draws");
        assert_eq!(
            mark, 1,
            "{cols}x{rows}: the prompt mark stands at column {mark}"
        );
        // The row above the operator's words carries no clock and no name.
        let above = drawn[yours - 1].trim();
        assert!(
            !above.contains("21:02") && !above.contains("You") && !above.contains("ada"),
            "{cols}x{rows}: a head row stands above the operator: {above:?}"
        );
        // The bot's answer opens on the round mark at the same column.
        let reply = drawn
            .iter()
            .position(|row| row.contains("Three merges"))
            .expect("the reply draws");
        let mark = drawn[reply]
            .chars()
            .position(|c| c == '●')
            .expect("the mark draws");
        assert_eq!(
            mark, 1,
            "{cols}x{rows}: the reply mark stands at column {mark}"
        );
        let above = drawn[reply - 1].trim();
        assert!(
            !above.contains("21:03") && !above.contains("hello"),
            "{cols}x{rows}: a head row stands above the reply: {above:?}"
        );
        // No row of the conversation carries a clock time beside a speaker's name.
        for row in &drawn {
            let trimmed = row.trim();
            if trimmed.is_empty() || trimmed.starts_with('─') {
                continue;
            }
            assert!(
                !trimmed.contains("  You") && !trimmed.contains("  hello\n"),
                "{cols}x{rows}: a clock-and-name column survives: {trimmed:?}"
            );
        }
    }
}

/// Where a second voice speaks in one conversation, each message names its speaker quiet on its
/// own row, so no one's words pass for another's.
#[test]
fn two_bots_name_their_speakers_on_quiet_rows() {
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16)] {
        let mut state = base(cols, rows);
        state.chat_view.bot = Some(BotId("hello".to_string()));
        // A turn with no bot id stays on the page beside the shown bot's own turns, so two
        // speakers talk in one conversation.
        let transcript: bots_tui::model::Transcript = serde_json::from_str(
            r#"{"version":1,"conversationId":"hello","messages":[
                {"schemaVersion":1,"id":"m1","conversationId":"hello","botId":"hello","role":"human","text":"ping","at":"2026-11-25T21:02:12.000Z","runId":null,"by":"ada"},
                {"schemaVersion":1,"id":"m2","conversationId":"hello","botId":"hello","role":"bot","text":"pong","at":"2026-11-25T21:03:40.000Z","runId":null,"by":"bot"},
                {"schemaVersion":1,"id":"m3","conversationId":"hello","botId":"","role":"bot","text":"a second voice","at":"2026-11-25T21:04:40.000Z","runId":null,"by":"bot"}
            ]}"#,
        )
        .expect("the transcript parses");
        land(&mut state, Payload::Chat(transcript));
        let drawn = draw_frame(&state, cols, rows, Options::default());
        let joined = drawn.join("\n");
        // Each speaker's name stands on its own quiet row above its words.
        assert!(
            joined.contains("You"),
            "{cols}x{rows}: no row names the operator:\n{joined}"
        );
        assert!(
            joined.contains("hello"),
            "{cols}x{rows}: no row names the first bot:\n{joined}"
        );
        // The name rows carry no clock time.
        for name in ["You", "hello"] {
            let row = drawn
                .iter()
                .find(|row| row.trim() == name)
                .unwrap_or_else(|| panic!("{cols}x{rows}: no quiet row for {name}:\n{joined}"));
            assert!(
                !row.contains("21:"),
                "{cols}x{rows}: the name row for {name} carries a clock: {row:?}"
            );
        }
        // The second voice's words draw under its own name row, not under the first bot's.
        let second = drawn
            .iter()
            .position(|row| row.contains("a second voice"))
            .expect("the second voice draws");
        assert!(
            second > 0,
            "{cols}x{rows}: the second voice has no row above it:\n{joined}"
        );
    }
}
