// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Open Tool Output Tests
// ───────────────────────────────────────────────────────────────────

//! Ctrl+O and a click open and fold a tool call's output where it stands on the conversation
//! page. The key opens every group and command output and folds them all again, or opens the
//! rest when some stand open; a click reaches only the row it lands on, the clicked row stays
//! where it stood while the rows under it open, a card holding the keys keeps the key off the
//! page, and the whole transcript opens by its slash command now that the key toggles the output.

use super::support::*;
use super::type_text;

use bots_tui::components::status_mark::state_color;
use bots_tui::ids::Surface;
use bots_tui::keys::Key;
use bots_tui::model::{
    Message, Role, RunEntry, RunState, StepRecord, TimelineEntry, TimelinePayload, Transcript,
};
use bots_tui::state::{Effect, FollowEnd, Msg, Payload, State};
use bots_tui::style::look::Tier;
use bots_tui::style::Theme;
use bots_tui::update::update;
use bots_tui::Options;
use ratatui::backend::TestBackend;
use ratatui::buffer::Buffer;
use ratatui::Terminal;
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

/// One finished command that failed, carrying the exit code the record holds, when it has one.
fn failed_command(seq: u64, title: &str, output: &str, exit: Option<i64>) -> StepRecord {
    StepRecord {
        seq,
        record: "tool".to_string(),
        kind: Some("command".to_string()),
        title: Some(title.to_string()),
        state: Some("failed".to_string()),
        at: NOW.to_string(),
        output: Some(output.to_string()),
        exit,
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

/// The frame's buffer at truecolor, for reading the ink of a cell.
fn buffer_of(state: &State, cols: u16, rows: u16) -> Buffer {
    let opts = Options {
        tier: Tier::Rgb,
        ..Options::default()
    };
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, &opts))
        .expect("the frame draws");
    terminal.backend().buffer().clone()
}

/// The row of the frame just under the earlier marker of a scrolled window, absent when the
/// window opens at the top of the conversation and draws no marker with a count.
fn top_content_row(frame: &[String]) -> Option<usize> {
    let marker = frame.iter().position(|row| row.contains('↑'))?;
    frame[marker + 1..]
        .iter()
        .position(|row| !row.trim().is_empty())
        .map(|at| marker + 1 + at)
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

/// Ctrl+O opens the output of every tool call on the page and folds them all again, on the run
/// at work and on a finished run, and never chooses or sends an answer.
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

/// Ctrl+O opens every group and every command output on the page, then folds them all again, on
/// the run at work and on a finished run, at both sizes.
#[test]
fn the_key_opens_every_output_and_folds_them_all() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for page in [working_page, finished_page] {
            let mut state = page(
                cols,
                rows,
                vec![
                    command(1, "make build", "alpha"),
                    command(2, "make test", "beta"),
                    said(3, "between them"),
                    command(4, "make lint", "gamma"),
                ],
            );
            let drawn = frame(&state, cols, rows);
            for hidden in ["alpha", "beta", "gamma"] {
                assert!(
                    !drawn.iter().any(|row| row.contains(hidden)),
                    "{cols}x{rows}: {hidden} stands folded:\n{}",
                    drawn.join("\n")
                );
            }
            let effects = update(&mut state, Msg::Key(Key::Ctrl('o')));
            assert!(!sends(&effects), "{cols}x{rows}: the key sent: {effects:?}");
            let drawn = frame(&state, cols, rows);
            // A run at work fills a short window from its newest step back, so the two oldest
            // opened calls no longer fit and the page counts them.
            let open: &[&str] = match drawn
                .iter()
                .any(|row| row.trim_end() == " ▸ 2 steps not shown")
            {
                true => {
                    assert_eq!(rows, 24, "{cols}x{rows}:\n{}", drawn.join("\n"));
                    &["gamma"]
                }
                false => &["alpha", "beta", "gamma"],
            };
            for shown in open {
                assert!(
                    drawn.iter().any(|row| row.contains(shown)),
                    "{cols}x{rows}: the key did not open {shown}:\n{}",
                    drawn.join("\n")
                );
            }
            let effects = update(&mut state, Msg::Key(Key::Ctrl('o')));
            assert!(!sends(&effects), "{cols}x{rows}: the key sent: {effects:?}");
            let drawn = frame(&state, cols, rows);
            for hidden in ["alpha", "beta", "gamma"] {
                assert!(
                    !drawn.iter().any(|row| row.contains(hidden)),
                    "{cols}x{rows}: the key did not fold {hidden}:\n{}",
                    drawn.join("\n")
                );
            }
        }
    }
}

/// When one call stands open, Ctrl+O opens the rest and leaves the open one open; a second press
/// folds them all.
#[test]
fn the_key_opens_the_rest_when_some_are_open() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for page in [working_page, finished_page] {
            let mut state = page(
                cols,
                rows,
                vec![
                    command(1, "make build", "alpha"),
                    said(2, "between them"),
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
                "{cols}x{rows}: the clicked command did not open:\n{}",
                drawn.join("\n")
            );
            assert!(
                !drawn.iter().any(|row| row.contains("beta")),
                "{cols}x{rows}: the unclicked command opened:\n{}",
                drawn.join("\n")
            );
            let effects = update(&mut state, Msg::Key(Key::Ctrl('o')));
            assert!(!sends(&effects), "{cols}x{rows}: the key sent: {effects:?}");
            let drawn = frame(&state, cols, rows);
            assert!(
                drawn.iter().any(|row| row.contains("alpha"))
                    && drawn.iter().any(|row| row.contains("beta")),
                "{cols}x{rows}: the key did not open the rest:\n{}",
                drawn.join("\n")
            );
            let effects = update(&mut state, Msg::Key(Key::Ctrl('o')));
            assert!(!sends(&effects), "{cols}x{rows}: the key sent: {effects:?}");
            let drawn = frame(&state, cols, rows);
            assert!(
                !drawn.iter().any(|row| row.contains("alpha"))
                    && !drawn.iter().any(|row| row.contains("beta")),
                "{cols}x{rows}: the key did not fold them all:\n{}",
                drawn.join("\n")
            );
        }
    }
}

/// An opened group shows each call on its own row: a failed command carries its red dot and its
/// exit code when the record holds one, and no exit code is made up where the record holds none.
#[test]
fn a_failed_call_of_a_group_shows_its_exit_code() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for page in [working_page, finished_page] {
            let mut state = page(
                cols,
                rows,
                vec![
                    command(1, "make build", "alpha"),
                    failed_command(2, "make test", "beta", Some(1)),
                ],
            );
            let effects = update(&mut state, Msg::Key(Key::Ctrl('o')));
            assert!(!sends(&effects), "{cols}x{rows}: the key sent: {effects:?}");
            let drawn = frame(&state, cols, rows);
            let build = drawn
                .iter()
                .position(|row| row.contains("make build"))
                .unwrap_or_else(|| {
                    panic!(
                        "{cols}x{rows}: no own row for make build:\n{}",
                        drawn.join("\n")
                    )
                });
            let failed = drawn
                .iter()
                .position(|row| row.contains("make test"))
                .unwrap_or_else(|| {
                    panic!(
                        "{cols}x{rows}: no own row for make test:\n{}",
                        drawn.join("\n")
                    )
                });
            assert_ne!(
                build,
                failed,
                "{cols}x{rows}: the calls share a row:\n{}",
                drawn.join("\n")
            );
            assert_eq!(
                drawn[failed + 1].trim_end(),
                "   └ Exit 1 (1 line) (Ctrl+O to toggle)",
                "{cols}x{rows}: the failed call shows no exit code:\n{}",
                drawn.join("\n")
            );
            let look = Theme::new(&Options {
                tier: Tier::Rgb,
                ..Options::default()
            })
            .look();
            let failed_ink = state_color(&look, &RunState::Failed).fg;
            let dot_glyph = look.glyph(|glyphs| glyphs.reply);
            let dot_at = drawn[failed].find(dot_glyph).unwrap_or_else(|| {
                panic!(
                    "{cols}x{rows}: no dot on the failed row: {:?}",
                    drawn[failed]
                )
            });
            let column = UnicodeWidthStr::width(&drawn[failed][..dot_at]) as u16;
            let row_y = failed as u16;
            let buffer = buffer_of(&state, cols, rows);
            assert_eq!(
                buffer[(column, row_y)].fg,
                failed_ink.unwrap_or(ratatui::style::Color::Reset),
                "{cols}x{rows}: the failed dot does not read as a failure"
            );
        }
    }
    let mut state = finished_page(120, 40, vec![failed_command(1, "make fail", "oops", None)]);
    update(&mut state, Msg::Key(Key::Ctrl('o')));
    let drawn = frame(&state, 120, 40);
    let at = drawn
        .iter()
        .position(|row| row.contains("make fail"))
        .unwrap_or_else(|| panic!("no failed call row:\n{}", drawn.join("\n")));
    assert!(
        !drawn[at..=at + 1]
            .iter()
            .any(|row| row.to_lowercase().contains("exit")),
        "a record with no exit code draws no exit code: {drawn:#?}"
    );
}

/// Ctrl+O keeps the reader's place: the top drawn row of a scrolled window stands there after,
/// and a window at rest stays at the end.
#[test]
fn opening_all_keeps_the_readers_place() {
    let messages: Vec<Message> = (0..14).map(question).collect();
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let records = vec![
            command(1, "make build", "alpha"),
            said(2, "top row"),
            command(3, "make test", "beta"),
            said(4, "bottom row"),
        ];
        let mut many = records.clone();
        for n in 5..=24 {
            many.push(said(n, "filler line"));
        }
        let mut state = finished_page_of(cols, rows, messages.clone(), many);
        let mut found = None;
        for scroll in 1..=bots_tui::layout::chat::chat_max_scroll(&state) {
            state.chat_view.scroll_from_bottom = scroll;
            let drawn = frame(&state, cols, rows);
            if let Some(top) = top_content_row(&drawn) {
                if drawn[top].contains("top row") {
                    found = Some((scroll, top, drawn[top].clone()));
                    break;
                }
            }
        }
        let (scroll, top, row) =
            found.unwrap_or_else(|| panic!("{cols}x{rows}: no scroll puts top row on top"));
        state.chat_view.scroll_from_bottom = scroll;
        let effects = update(&mut state, Msg::Key(Key::Ctrl('o')));
        assert!(!sends(&effects), "{cols}x{rows}: the key sent: {effects:?}");
        let drawn = frame(&state, cols, rows);
        assert!(
            drawn.iter().any(|row| row.contains("beta")),
            "{cols}x{rows}: the key opened nothing:\n{}",
            drawn.join("\n")
        );
        assert!(
            state
                .steps_of(RUN)
                .is_some_and(|store| store.is_tool_open(RUN, 0) && store.is_tool_open(RUN, 2)),
            "{cols}x{rows}: not every call stands open in its store"
        );
        let after_top = top_content_row(&drawn).unwrap_or_else(|| {
            panic!(
                "{cols}x{rows}: the earlier marker left the window:\n{}",
                drawn.join("\n")
            )
        });
        assert_eq!(
            after_top,
            top,
            "{cols}x{rows}: the top row moved:\n{}",
            drawn.join("\n")
        );
        assert_eq!(drawn[after_top], row, "{cols}x{rows}: the top row changed");

        let mut rest = finished_page_of(cols, rows, messages.clone(), records);
        let before = frame(&rest, cols, rows);
        let bottom = before
            .iter()
            .position(|row| row.contains("bottom row"))
            .unwrap_or_else(|| {
                panic!(
                    "{cols}x{rows}: no bottom row at rest:\n{}",
                    before.join("\n")
                )
            });
        update(&mut rest, Msg::Key(Key::Ctrl('o')));
        assert_eq!(
            rest.chat_view.scroll_from_bottom, 0,
            "{cols}x{rows}: rest left the end"
        );
        let after = frame(&rest, cols, rows);
        let bottom_after = after
            .iter()
            .position(|row| row.contains("bottom row"))
            .unwrap_or_else(|| {
                panic!(
                    "{cols}x{rows}: the bottom row left the end:\n{}",
                    after.join("\n")
                )
            });
        assert_eq!(bottom_after, bottom, "{cols}x{rows}: the end moved");
    }
}
