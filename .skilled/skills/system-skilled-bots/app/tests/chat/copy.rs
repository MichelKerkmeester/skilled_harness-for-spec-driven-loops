// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Copy Tests
// ───────────────────────────────────────────────────────────────────

//! A copy over the rows of the run at work takes their words without what the page draws in front
//! of them: no indent, no mark, no branch, and a diff row keeps the sign of its line. The
//! transcript search marks only the rows it counts, so every mark a jump can reach.

use super::support::*;

use bots_tui::ids::Surface;
use bots_tui::layout::chat::{
    chat_lines, chat_top_rows, chat_width, chat_window, chat_window_rows, transcript_matches,
    ChatLine,
};
use bots_tui::layout::frame::body_rect;
use bots_tui::model::{
    Message, Role, RunEntry, StepFile, StepRecord, TimelineEntry, TimelinePayload, Transcript,
};
use bots_tui::state::{Effect, FollowEnd, Msg, Payload, State, TranscriptSearch};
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

/// One reply of the run, holding these words.
fn reply(n: usize, text: &str) -> Message {
    Message {
        id: format!("a{n}"),
        bot_id: HELLO.to_string(),
        role: Role::Bot,
        text: text.to_string(),
        at: NOW.to_string(),
        run_id: Some(RUN.to_string()),
        by: "bot".to_string(),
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

/// One tool record of this kind, title and state word.
fn tool(seq: u64, kind: &str, title: &str, word: &str) -> StepRecord {
    StepRecord {
        seq,
        record: "tool".to_string(),
        kind: Some(kind.to_string()),
        title: Some(title.to_string()),
        state: Some(word.to_string()),
        at: NOW.to_string(),
        ..StepRecord::default()
    }
}

/// One edit record that changed one file with this patch.
fn edit(seq: u64, path: &str, patch: &str) -> StepRecord {
    let mut record = tool(seq, "edit", path, "ok");
    record.files = Some(vec![StepFile {
        path: path.to_string(),
        change: "update".to_string(),
        patch: Some(patch.to_string()),
        ..StepFile::default()
    }]);
    record
}

/// The page of one question with the run at work, its steps read by the follow.
fn working_page(cols: u16, rows: u16, records: Vec<StepRecord>) -> State {
    let mut state = base(cols, rows);
    no_question(&mut state);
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
            records,
            unread: 0,
        },
    );
    state
}

/// The same page once the run has ended: its held steps stand as kept rows.
fn finished_page(cols: u16, rows: u16, records: Vec<StepRecord>) -> State {
    let mut state = working_page(cols, rows, records);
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

/// The frame at one size and its buffer, for reading what a row draws and in which style.
fn draw(state: &State, cols: u16, rows: u16) -> (Vec<String>, Buffer) {
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, &Options::default()))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer().clone();
    let rows: Vec<String> = (0..rows)
        .map(|y| (0..cols).map(|x| buffer[(x, y)].symbol()).collect())
        .collect();
    (rows, buffer)
}

/// The cell this text stands on, as a column count rather than a byte offset: the marks before
/// the words are wide in bytes.
fn cell_of(frame: &[String], text: &str) -> (u16, u16) {
    for (y, row) in frame.iter().enumerate() {
        if let Some(at) = row.find(text) {
            let column = UnicodeWidthStr::width(&row[..at]);
            return (column as u16, y as u16);
        }
    }
    panic!("{text:?} is not drawn:\n{}", frame.join("\n"));
}

/// Drags from one cell to another, as a mouse does: the press arms the drag, the drag selects,
/// and the release copies. Returns the copied text.
fn dragged(state: &mut State, from: (u16, u16), to: (u16, u16)) -> String {
    state.mouse = true;
    update(
        state,
        Msg::Press {
            column: from.0,
            row: from.1,
        },
    );
    update(
        state,
        Msg::Drag {
            column: to.0,
            row: to.1,
        },
    );
    match &update(state, Msg::Release { column: 0, row: 0 })[..] {
        [Effect::Copy { text }] => text.clone(),
        other => panic!("no copy: {other:?}"),
    }
}

/// A copy over a tool call leaves out its mark and its branches: the drag begins on the row's
/// first column, before the mark the page draws, and the copy holds the call's words alone. In a
/// small window a call under another step draws its branch glyph beside its mark, and the copy
/// leaves that out too.
#[test]
fn a_copy_over_a_tool_call_leaves_out_its_mark_and_branches() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let state = working_page(cols, rows, vec![tool(1, "command", "make test", "ok")]);
        let (frame, _) = draw(&state, cols, rows);
        let (x, y) = cell_of(&frame, "make test");
        let end = x + "make test".len() as u16 - 1;
        // The mark stands on the row before the words, so a copy that began before it would take it.
        assert!(
            frame[y as usize].contains('●'),
            "{cols}x{rows}: no mark is drawn before the call: {}",
            frame[y as usize]
        );
        let copied = dragged(&mut state.clone(), (0, y), (end, y));
        assert_eq!(
            copied, "Run make test",
            "{cols}x{rows}: the copy took the mark or the indent: {copied:?}"
        );
    }
    // A small window draws one line a step, and a call under another step draws its branch glyph
    // in front of its mark; the copy takes the words past both.
    let mut nested = tool(1, "command", "make test", "ok");
    nested.parent = Some("t0".to_string());
    let state = working_page(80, 20, vec![nested]);
    let (frame, _) = draw(&state, 80, 20);
    let (x, y) = cell_of(&frame, "make test");
    let end = x + "make test".len() as u16 - 1;
    let row = &frame[y as usize];
    assert!(
        row.contains('⎿') && row.contains('✓'),
        "the branch and the mark are drawn before the call: {row:?}"
    );
    let copied = dragged(&mut state.clone(), (0, y), (end, y));
    assert_eq!(
        copied, "Run    make test",
        "the copy took the branch or the mark: {copied:?}"
    );
    assert!(
        !copied.contains('⎿') && !copied.contains('✓'),
        "the copy holds a mark or a branch: {copied:?}"
    );
}

/// A copy over a diff leaves out its borders and keeps the signs of the lines: each changed line
/// copies its number, its sign and its text, with no indent or bar in front of them, and the edit's
/// head row copies without its mark.
#[test]
fn a_copy_over_a_diff_leaves_out_its_borders_and_keeps_the_signs_of_the_lines() {
    let patch = "@@ -1,1 +1,3 @@\n-a\n+b\n+c\n+d\n";
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let state = working_page(cols, rows, vec![edit(1, "src/form.rs", patch)]);
        let (frame, _) = draw(&state, cols, rows);
        // The number and the sign stand before the gutter's rule, which is a border of the page.
        for (line, taken) in [
            ("1- │  a", " 1-  a"),
            ("1+ │  b", " 1+  b"),
            ("2+ │  c", " 2+  c"),
            ("3+ │  d", " 3+  d"),
        ] {
            let (x, y) = cell_of(&frame, line);
            let end = x + UnicodeWidthStr::width(line) as u16 - 1;
            // The bar and the line are all the row draws past its indent.
            assert_eq!(
                frame[y as usize].trim(),
                format!("│ ▌ {line}"),
                "{cols}x{rows}: the row draws more than its line: {}",
                frame[y as usize]
            );
            let copied = dragged(&mut state.clone(), (0, y), (end, y));
            assert_eq!(
                copied, taken,
                "{cols}x{rows}: the copy took the indent or lost the sign: {copied:?}"
            );
        }
        // The head row of the edit copies its words without the mark in front of them.
        let (x, y) = cell_of(&frame, "src/form.rs");
        let end = x + "src/form.rs".len() as u16 - 1;
        let copied = dragged(&mut state.clone(), (0, y), (end, y));
        assert_eq!(
            copied, "Edit src/form.rs",
            "{cols}x{rows}: the head row's copy took its mark: {copied:?}"
        );
    }
}

/// A copy over a folded group takes its sentence: the one line that names the calls of the row
/// copies whole, without the dot the page draws in front of it.
#[test]
fn a_copy_over_a_folded_group_takes_its_sentence() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let state = working_page(
            cols,
            rows,
            vec![
                tool(1, "read", "src/a.rs", "ok"),
                tool(2, "read", "src/b.rs", "ok"),
                tool(3, "command", "make build", "ok"),
                tool(4, "command", "make test", "failed"),
            ],
        );
        let (frame, _) = draw(&state, cols, rows);
        let (_, y) = cell_of(&frame, "Read 2 files");
        let (x, _) = cell_of(&frame, "1 failed");
        let end = x + "1 failed".len() as u16 - 1;
        assert!(
            frame[y as usize].contains('●'),
            "{cols}x{rows}: no dot is drawn before the sentence: {}",
            frame[y as usize]
        );
        let copied = dragged(&mut state.clone(), (0, y), (end, y));
        assert_eq!(
            copied, "Read 2 files, ran 2 shell commands · 1 failed",
            "{cols}x{rows}: the copy took the dot or cut the sentence: {copied:?}"
        );
    }
}

/// Every row the search marks is a row the search counts: a mark stands only on a message's text
/// row, on a line `transcript_matches` holds, so a jump reaches every mark. A kept row that holds
/// the same word takes no mark, because the search does not count it.
#[test]
fn every_marked_row_is_a_counted_match() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        // A finished run whose kept call row holds the word, and a reply that holds it too.
        let mut state = finished_page(cols, rows, vec![tool(1, "command", "make test", "ok")]);
        land(
            &mut state,
            Surface::Chat,
            Payload::Chat(transcript_of(vec![
                question(0),
                reply(1, "make test passed"),
            ])),
        );
        state.transcript_search = Some(TranscriptSearch {
            query: "make".to_string(),
            ..Default::default()
        });
        let (frame, with) = draw(&state, cols, rows);
        let mut plain = state.clone();
        plain.transcript_search = None;
        let (_, without) = draw(&plain, cols, rows);
        // A mark patches the style of a cell that draws the same character without the search;
        // the query holds no space, so every marked cell draws a non-blank character.
        let mut marked = Vec::new();
        for y in 0..rows {
            for x in 0..cols {
                let (a, b) = (&with[(x, y)], &without[(x, y)]);
                if a.symbol() == b.symbol()
                    && !a.symbol().trim().is_empty()
                    && a.style() != b.style()
                {
                    marked.push(y);
                    break;
                }
            }
        }
        assert!(
            !marked.is_empty(),
            "{cols}x{rows}: the reply's row takes no mark: {frame:#?}"
        );
        // The window draws the whole transcript, so a window line is the line the search counts.
        let width = chat_width(&state);
        let window = chat_window(&state, width, chat_window_rows(&state));
        let lines = chat_lines(&state, width);
        assert_eq!(
            window, lines,
            "{cols}x{rows}: the transcript does not fit its window whole"
        );
        let counted = transcript_matches(&state);
        let area = body_rect(&state);
        let pad = chat_top_rows(&state);
        for y in &marked {
            let at = (*y as usize)
                .checked_sub(area.y as usize + pad)
                .unwrap_or_else(|| panic!("{cols}x{rows}: a mark stands off the body at row {y}"));
            match window.get(at) {
                Some(ChatLine::Text(_)) => {}
                other => panic!(
                    "{cols}x{rows}: a mark landed on row {y}, which draws {other:?}, not a message's text"
                ),
            }
            assert!(
                counted.contains(&at),
                "{cols}x{rows}: row {y} is marked but the search does not count it"
            );
        }
        // The kept row holds the same word and takes no mark, and the reply's row takes one.
        let kept = frame
            .iter()
            .position(|row| row.contains("Run make test"))
            .unwrap_or_else(|| panic!("{cols}x{rows}: no kept call row: {frame:#?}"));
        assert!(
            !marked.contains(&(kept as u16)),
            "{cols}x{rows}: the kept row holds the word but takes a mark: {frame:#?}"
        );
        let answered = frame
            .iter()
            .position(|row| row.contains("make test passed"))
            .unwrap_or_else(|| panic!("{cols}x{rows}: no reply row: {frame:#?}"));
        assert!(
            marked.contains(&(answered as u16)),
            "{cols}x{rows}: the reply's row takes no mark: {frame:#?}"
        );
    }
}
