// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Open Tool Output Tests
// ───────────────────────────────────────────────────────────────────

//! Ctrl+O and a click open and fold a tool call's output where it stands on the conversation
//! page. The key reaches the newest group or command in view and does nothing where there is
//! none, a click reaches only the row it lands on, the clicked row stays where it stood while
//! the rows under it open, a card holding the keys keeps the key off the page, and the whole
//! transcript opens by its slash command now that the key toggles the output.

use super::support::*;
use super::type_text;

use bots_tui::ids::Surface;
use bots_tui::keys::Key;
use bots_tui::model::{
    Message, Role, RunEntry, StepRecord, TimelineEntry, TimelinePayload, Transcript,
};
use bots_tui::state::{Effect, FollowEnd, Msg, Payload, State};
use bots_tui::update::update;
use unicode_width::UnicodeWidthStr;

/// The run these tests follow.
const RUN: &str = "20261125T210204Z-00000000";

/// When the run was dispatched.
const AT: &str = "2026-11-25T21:02:04.000Z";

/// The waiting question of the inbox fixture that the shown bot asks.
const ASKS: &str = "20261125T211204Z-7c1e9a40";

/// One run of the page's timeline, dispatched at this instant in this state word.
fn run(at: &str, id: &str, word: &str) -> TimelineEntry {
    TimelineEntry::Run(RunEntry {
        at: at.to_string(),
        run_id: Some(id.to_string()),
        state: word.to_string(),
        ..RunEntry::default()
    })
}

/// One question of the conversation.
fn question(n: usize) -> Message {
    Message {
        id: format!("q{n}"),
        bot_id: HELLO.to_string(),
        role: Role::Human,
        text: format!("Question {n}"),
        at: format!("2026-11-25T20:{:02}:00.000Z", n),
        run_id: None,
        by: "ada".to_string(),
    }
}

/// One conversation of these messages.
fn transcript_of(messages: Vec<Message>) -> Transcript {
    Transcript {
        version: 1,
        conversation_id: HELLO.to_string(),
        messages,
    }
}

/// One finished command with this output.
fn command(seq: u64, title: &str, output: &str) -> StepRecord {
    StepRecord {
        seq,
        record: "tool".to_string(),
        kind: Some("command".to_string()),
        title: Some(title.to_string()),
        state: Some("ok".to_string()),
        at: NOW.to_string(),
        output: Some(output.to_string()),
        ..StepRecord::default()
    }
}

/// One word said between two calls, so they do not fold into one group.
fn said(seq: u64, text: &str) -> StepRecord {
    StepRecord {
        seq,
        record: "say".to_string(),
        text: Some(text.to_string()),
        at: NOW.to_string(),
        ..StepRecord::default()
    }
}

/// The page of these questions with the run at work, its steps read by the follow.
fn working_page_of(
    cols: u16,
    rows: u16,
    messages: Vec<Message>,
    records: Vec<StepRecord>,
) -> State {
    let mut state = base(cols, rows);
    no_question(&mut state);
    land(
        &mut state,
        Surface::Chat,
        Payload::Chat(transcript_of(messages)),
    );
    land_show(
        &mut state,
        Ok(TimelinePayload {
            entries: vec![run(AT, RUN, "working")],
            ..TimelinePayload::default()
        }),
    );
    let id = state.steps.reader_id;
    update(
        &mut state,
        Msg::Steps {
            id,
            records,
            unread: 0,
        },
    );
    state
}

/// The page of one question with the run at work.
fn working_page(cols: u16, rows: u16, records: Vec<StepRecord>) -> State {
    working_page_of(cols, rows, vec![question(0)], records)
}

/// The same page once the run has ended: its held steps stand as kept rows.
fn finished_page_of(
    cols: u16,
    rows: u16,
    messages: Vec<Message>,
    records: Vec<StepRecord>,
) -> State {
    let mut state = working_page_of(cols, rows, messages, records);
    let id = state.steps.reader_id;
    update(
        &mut state,
        Msg::FollowEnded {
            id,
            end: FollowEnd::Ended,
        },
    );
    land_show(
        &mut state,
        Ok(TimelinePayload {
            entries: vec![run(AT, RUN, "done")],
            ..TimelinePayload::default()
        }),
    );
    state
}

/// The page of one question once the run has ended.
fn finished_page(cols: u16, rows: u16, records: Vec<StepRecord>) -> State {
    finished_page_of(cols, rows, vec![question(0)], records)
}

/// The frame at one size.
fn frame(state: &State, cols: u16, rows: u16) -> Vec<String> {
    draw_frame(state, cols, rows)
}

/// The cell a text stands on in the frame: its column counted in cells, not bytes, since the
/// mark before the words is wide in bytes.
fn cell_of(frame: &[String], text: &str) -> (u16, u16) {
    let (row, line) = frame
        .iter()
        .enumerate()
        .find(|(_, line)| line.contains(text))
        .unwrap_or_else(|| panic!("no row draws {text:?}:\n{}", frame.join("\n")));
    let byte = line.find(text).expect("the words stand on the row");
    (UnicodeWidthStr::width(&line[..byte]) as u16, row as u16)
}

/// Whether the effects choose or send an answer or a message.
fn sends(effects: &[Effect]) -> bool {
    effects.iter().any(|effect| {
        matches!(
            effect,
            Effect::Answer { .. }
                | Effect::SendAnswer(_)
                | Effect::ChatSend { .. }
                | Effect::ChatSendTo { .. }
        )
    })
}

/// Ctrl+O opens the output of the newest command in view where it stands and folds it again, on
/// the run at work and on a finished run, and never chooses or sends an answer.
#[test]
fn ctrl_o_opens_and_folds_a_commands_output() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for page in [working_page, finished_page] {
            let mut state = page(cols, rows, vec![command(1, "make test", "alpha\nbeta")]);
            let drawn = frame(&state, cols, rows);
            assert!(
                drawn.iter().any(|row| row.contains("make test")),
                "{cols}x{rows}: no command line:\n{}",
                drawn.join("\n")
            );
            assert!(
                !drawn.iter().any(|row| row.contains("alpha")),
                "{cols}x{rows}: the output stands folded:\n{}",
                drawn.join("\n")
            );
            let effects = update(&mut state, Msg::Key(Key::Ctrl('o')));
            assert!(!sends(&effects), "{cols}x{rows}: the key sent: {effects:?}");
            let drawn = frame(&state, cols, rows);
            assert!(
                drawn.iter().any(|row| row.contains("alpha"))
                    && drawn.iter().any(|row| row.contains("beta")),
                "{cols}x{rows}: the output did not open:\n{}",
                drawn.join("\n")
            );
            let effects = update(&mut state, Msg::Key(Key::Ctrl('o')));
            assert!(!sends(&effects), "{cols}x{rows}: the key sent: {effects:?}");
            let drawn = frame(&state, cols, rows);
            assert!(
                !drawn.iter().any(|row| row.contains("alpha")),
                "{cols}x{rows}: the output did not fold:\n{}",
                drawn.join("\n")
            );
        }
    }
}

/// A click on a command's own line opens that command's output and no other's, and a second
/// click on the same line folds it again, on the run at work and on a finished run.
#[test]
fn a_click_opens_and_folds_that_command_only() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for page in [working_page, finished_page] {
            let mut state = page(
                cols,
                rows,
                vec![
                    command(1, "make build", "alpha"),
                    said(2, "building"),
                    command(3, "make test", "beta"),
                ],
            );
            state.mouse = true;
            let drawn = frame(&state, cols, rows);
            let (column, row) = cell_of(&drawn, "make build");
            let effects = update(&mut state, Msg::Click { column, row });
            assert!(
                !sends(&effects),
                "{cols}x{rows}: the click sent: {effects:?}"
            );
            let drawn = frame(&state, cols, rows);
            assert!(
                drawn.iter().any(|row| row.contains("alpha")),
                "{cols}x{rows}: the clicked command's output did not open:\n{}",
                drawn.join("\n")
            );
            assert!(
                !drawn.iter().any(|row| row.contains("beta")),
                "{cols}x{rows}: the other command's output opened too:\n{}",
                drawn.join("\n")
            );
            let (column, row) = cell_of(&drawn, "make build");
            let effects = update(&mut state, Msg::Click { column, row });
            assert!(
                !sends(&effects),
                "{cols}x{rows}: the click sent: {effects:?}"
            );
            let drawn = frame(&state, cols, rows);
            assert!(
                !drawn.iter().any(|row| row.contains("alpha")),
                "{cols}x{rows}: the output did not fold:\n{}",
                drawn.join("\n")
            );
        }
    }
}

/// The row a click opened stays on its place of the screen while the rows under it open: on a
/// page taller than its window the command line stands on the same row after its output opens,
/// with the output drawn under it and the rows below it moved down.
#[test]
fn the_clicked_row_stays_in_place() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let messages: Vec<Message> = (0..14).map(question).collect();
        let mut state = finished_page_of(
            cols,
            rows,
            messages,
            vec![
                command(1, "make test", "alpha\nbeta"),
                said(2, "after one"),
                said(3, "after two"),
                said(4, "after three"),
            ],
        );
        state.mouse = true;
        let drawn = frame(&state, cols, rows);
        let (column, row) = cell_of(&drawn, "make test");
        let effects = update(&mut state, Msg::Click { column, row });
        assert!(
            !sends(&effects),
            "{cols}x{rows}: the click sent: {effects:?}"
        );
        let drawn = frame(&state, cols, rows);
        assert!(
            drawn.iter().any(|row| row.contains("alpha"))
                && drawn.iter().any(|row| row.contains("beta")),
            "{cols}x{rows}: the output did not open under the row:\n{}",
            drawn.join("\n")
        );
        let (_, after) = cell_of(&drawn, "make test");
        assert_eq!(
            after,
            row,
            "{cols}x{rows}: the clicked row moved from {row} to {after}:\n{}",
            drawn.join("\n")
        );
    }
}

/// While a card holds the keys, Ctrl+O does nothing on the page: the command's output stays
/// folded and no answer is chosen or sent.
#[test]
fn ctrl_o_does_nothing_while_a_card_is_open() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = base(cols, rows);
        // The shown bot's question waits, so the next-waiting key opens its card.
        state.closed_questions.retain(|id| id.0 != ASKS);
        land(
            &mut state,
            Surface::Chat,
            Payload::Chat(transcript_of(vec![question(0)])),
        );
        land_show(
            &mut state,
            Ok(TimelinePayload {
                entries: vec![run(AT, RUN, "working")],
                ..TimelinePayload::default()
            }),
        );
        let id = state.steps.reader_id;
        update(
            &mut state,
            Msg::Steps {
                id,
                records: vec![command(1, "make test", "alpha")],
                unread: 0,
            },
        );
        let id = state.steps.reader_id;
        update(
            &mut state,
            Msg::FollowEnded {
                id,
                end: FollowEnd::Ended,
            },
        );
        land_show(
            &mut state,
            Ok(TimelinePayload {
                entries: vec![run(AT, RUN, "done")],
                ..TimelinePayload::default()
            }),
        );
        let effects = update(&mut state, Msg::Key(Key::Alt('n')));
        assert!(
            state.overlay.is_some(),
            "{cols}x{rows}: the card did not open: {effects:?}"
        );
        let effects = update(&mut state, Msg::Key(Key::Ctrl('o')));
        assert!(!sends(&effects), "{cols}x{rows}: the key sent: {effects:?}");
        assert!(
            state.steps.open_tools.is_empty(),
            "{cols}x{rows}: the key toggled the page's output under the card"
        );
        let drawn = frame(&state, cols, rows);
        assert!(
            !drawn.iter().any(|row| row.contains("alpha")),
            "{cols}x{rows}: the output opened under the card:\n{}",
            drawn.join("\n")
        );
    }
}

/// The whole transcript opens by its slash command, not by the key that now toggles a tool
/// output: on a page with no group or command in view the key does nothing, and `/transcript`
/// still opens the viewer.
#[test]
fn the_transcript_opens_by_its_slash_command() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = base(cols, rows);
        no_question(&mut state);
        land_chat(&mut state, "chat-transcript.json");
        let effects = update(&mut state, Msg::Key(Key::Ctrl('o')));
        assert!(!sends(&effects), "{cols}x{rows}: the key sent: {effects:?}");
        assert!(
            state.viewer.is_none(),
            "{cols}x{rows}: the key opened the viewer on a page with no command in view"
        );
        assert!(
            state.steps.open_tools.is_empty(),
            "{cols}x{rows}: the key toggled an output on a page with no command in view"
        );
        update(&mut state, Msg::Key(Key::Char('/')));
        type_text(&mut state, "transcript");
        update(&mut state, Msg::Key(Key::Enter));
        assert!(
            state.viewer.is_some(),
            "{cols}x{rows}: the slash command opened no viewer"
        );
    }
}
