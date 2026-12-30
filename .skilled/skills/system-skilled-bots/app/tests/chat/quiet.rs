// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Quiet Tools Tests
// ───────────────────────────────────────────────────────────────────

//! Reads, searches and commands in a row fold into one sentence on the conversation page, for the
//! run at work and for a finished run. An edit never folds and keeps its changed lines, a running
//! command stays one line with its count and its clock, only changed lines stand on a ground, and
//! a value the recorder held back stands in no row, folded or opened.

use super::support::*;

use bots_tui::components::status_mark::state_color;
use bots_tui::ids::Surface;
use bots_tui::keys::Key;
use bots_tui::model::{
    Message, Role, RunEntry, RunState, StepFile, StepRecord, TimelineEntry, TimelinePayload,
    Transcript,
};
use bots_tui::state::{FollowEnd, Msg, Payload, State};
use bots_tui::style::look::Tier;
use bots_tui::style::Theme;
use bots_tui::update::update;
use bots_tui::Options;
use ratatui::backend::TestBackend;
use ratatui::buffer::Buffer;
use ratatui::Terminal;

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

/// The same page once the run has ended: the follow ended, the page says the run is done, and its
/// held steps stand as kept rows.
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

/// The frame at one size with these options, and its buffer for reading colours.
fn draw(state: &State, cols: u16, rows: u16, opts: &Options) -> (Vec<String>, Buffer) {
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, opts))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer().clone();
    let rows: Vec<String> = (0..rows)
        .map(|y| (0..cols).map(|x| buffer[(x, y)].symbol()).collect())
        .collect();
    (rows, buffer)
}

/// The colour tier the colour reads need.
fn rgb() -> Options {
    Options {
        tier: Tier::Rgb,
        ..Options::default()
    }
}

/// The four calls of a row: two reads and two commands, the last failed.
fn four_calls() -> Vec<StepRecord> {
    vec![
        tool(1, "read", "src/a.rs", "ok"),
        tool(2, "read", "src/b.rs", "ok"),
        tool(3, "command", "make build", "ok"),
        tool(4, "command", "make test", "failed"),
    ]
}

/// Reads, searches and commands in a row fold into one sentence, on the run at work and on a
/// finished run: one line names all four calls, says how many failed, and draws its dot in the
/// ink of a failure.
#[test]
fn four_calls_with_one_failure_are_one_line_with_a_red_dot() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for page in [working_page, finished_page] {
            let state = page(cols, rows, four_calls());
            let opts = rgb();
            let (frame, buffer) = draw(&state, cols, rows, &opts);
            let sentence = frame
                .iter()
                .filter(|row| row.contains("Read 2 files"))
                .collect::<Vec<_>>();
            assert_eq!(sentence.len(), 1, "{cols}x{rows}: {frame:#?}");
            let line = sentence[0];
            assert!(
                line.contains("ran 2 shell commands"),
                "{cols}x{rows}: {line:?}"
            );
            assert!(line.contains("1 failed"), "{cols}x{rows}: {line:?}");
            // No call stands on a row of its own: the row of calls is one line.
            for title in ["src/a.rs", "src/b.rs", "make build", "make test"] {
                assert!(
                    !frame.iter().any(|row| row.contains(title)),
                    "{cols}x{rows}: {title} stands in {frame:#?}"
                );
            }
            // The dot of the one line reads in the ink of a failure.
            let look = Theme::new(&opts).look();
            let failed = state_color(&look, &RunState::Failed);
            let y = frame
                .iter()
                .position(|row| row.contains("Read 2 files"))
                .expect("the sentence draws");
            let x = frame[y]
                .char_indices()
                .find(|(_, c)| *c == '●')
                .map(|(at, _)| frame[y][..at].chars().count())
                .expect("the dot draws");
            assert_eq!(
                buffer[(x as u16, y as u16)].fg,
                failed.fg.unwrap_or(ratatui::style::Color::Reset),
                "{cols}x{rows}: the dot does not read as a failure"
            );
        }
    }
}

/// Two reads and one command in a row fold into one sentence, on the run at work and on a
/// finished run: one line names all three calls, and no title of a call stands on a row of its
/// own.
#[test]
fn two_reads_and_one_command_are_one_sentence() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for page in [working_page, finished_page] {
            let state = page(
                cols,
                rows,
                vec![
                    tool(1, "read", "src/a.rs", "ok"),
                    tool(2, "read", "src/b.rs", "ok"),
                    tool(3, "command", "make build", "ok"),
                ],
            );
            let (frame, _) = draw(&state, cols, rows, &Options::default());
            let sentence = frame
                .iter()
                .filter(|row| row.contains("Read 2 files"))
                .collect::<Vec<_>>();
            assert_eq!(sentence.len(), 1, "{cols}x{rows}: {frame:#?}");
            let line = sentence[0];
            assert!(
                line.contains("ran 1 shell command"),
                "{cols}x{rows}: {line:?}"
            );
            // No call stands on a row of its own: the row of calls is one line.
            for title in ["src/a.rs", "src/b.rs", "make build"] {
                assert!(
                    !frame.iter().any(|row| row.contains(title)),
                    "{cols}x{rows}: {title} stands in {frame:#?}"
                );
            }
        }
    }
}

/// An edit never folds: its changed lines stand on the page at every size, on the run at work
/// and on a finished run, without any key opened.
#[test]
fn an_edit_keeps_its_changed_lines() {
    let patch = "@@ -1,1 +1,3 @@\n-a\n+b\n+c\n+d\n";
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for page in [working_page, finished_page] {
            let state = page(cols, rows, vec![edit(1, "src/form.rs", patch)]);
            let (frame, _) = draw(&state, cols, rows, &Options::default());
            for line in ["1- │  a", "1+ │  b", "2+ │  c", "3+ │  d"] {
                let drawn = format!("   │ ▌ {line}");
                assert!(
                    frame.iter().any(|row| row.trim_end() == drawn),
                    "{cols}x{rows}: {line:?} is not drawn: {frame:#?}"
                );
            }
            assert!(
                frame.iter().any(|row| row.contains("src/form.rs")),
                "{cols}x{rows}: the edit names no file: {frame:#?}"
            );
        }
    }
}

/// The rows the page draws while the window scrolls from the transcript's top to its end, one row
/// at a time, so a line that stands anywhere in the transcript stands in this list.
fn rows_scrolled(mut state: State, cols: u16, rows: u16) -> Vec<String> {
    let mut drawn = Vec::new();
    for _ in 0..1000 {
        let before = state.chat_view.scroll_from_bottom;
        update(&mut state, Msg::Key(Key::Up));
        if state.chat_view.scroll_from_bottom == before {
            break;
        }
    }
    loop {
        let (frame, _) = draw(&state, cols, rows, &Options::default());
        drawn.extend(frame);
        if state.chat_view.scroll_from_bottom == 0 {
            return drawn;
        }
        update(&mut state, Msg::Key(Key::Down));
    }
}

/// Every changed word stands in the rows drawn while scrolling, and no drawn row counts lines the
/// page left out.
fn keeps_every_changed_word(page: &str, state: State, cols: u16, rows: u16, words: &[String]) {
    let drawn = rows_scrolled(state, cols, rows);
    for word in words {
        assert!(
            drawn.iter().any(|row| row.contains(word.as_str())),
            "{page} page at {cols}x{rows}: no drawn row holds {word:?}: {drawn:#?}"
        );
    }
    assert!(
        !drawn.iter().any(|row| row.contains("more lines")),
        "{page} page at {cols}x{rows}: a drawn row counts lines left out: {drawn:#?}"
    );
}

/// A page a run's steps stand on, built from its records.
type Page = fn(u16, u16, Vec<StepRecord>) -> State;

/// The pages a run's steps stand on: the run at work and the finished run.
const PAGES: [(&str, Page); 2] = [("working", working_page), ("finished", finished_page)];

/// An edit of twenty changed lines keeps every one of them, on the working page and on a finished
/// page at 120x40 and at 80x24: scrolling from the top to the end draws each changed word, and no
/// row says how many lines are left out. The same holds for an edit of two files and for a new
/// file.
#[test]
fn an_edit_of_twenty_lines_keeps_every_changed_line() {
    let words: Vec<String> = (1..=20).map(|n| format!("word{n:02}")).collect();
    // Ten lines gone and ten in their place, each with a word of its own.
    let mut patch = String::from("@@ -1,10 +1,10 @@\n");
    for word in &words[..10] {
        patch.push_str(&format!("-old {word}\n"));
    }
    for word in &words[10..] {
        patch.push_str(&format!("+new {word}\n"));
    }
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for (name, page) in PAGES {
            let state = page(cols, rows, vec![edit(1, "src/form.rs", &patch)]);
            keeps_every_changed_word(name, state, cols, rows, &words);
        }
    }
    // An edit of two files, each with changed lines of its own.
    let first: Vec<String> = (1..=8).map(|n| format!("first{n:02}")).collect();
    let second: Vec<String> = (1..=8).map(|n| format!("second{n:02}")).collect();
    let hunk = |words: &[String]| {
        let mut patch = String::from("@@ -1,4 +1,4 @@\n");
        for word in &words[..4] {
            patch.push_str(&format!("-old {word}\n"));
        }
        for word in &words[4..] {
            patch.push_str(&format!("+new {word}\n"));
        }
        patch
    };
    let both = {
        let mut record = tool(1, "edit", "src/form.rs, src/other.rs", "ok");
        record.files = Some(vec![
            StepFile {
                path: "src/form.rs".to_string(),
                change: "update".to_string(),
                patch: Some(hunk(&first)),
                ..StepFile::default()
            },
            StepFile {
                path: "src/other.rs".to_string(),
                change: "update".to_string(),
                patch: Some(hunk(&second)),
                ..StepFile::default()
            },
        ]);
        record
    };
    let all: Vec<String> = first.iter().chain(second.iter()).cloned().collect();
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for (name, page) in PAGES {
            let state = page(cols, rows, vec![both.clone()]);
            keeps_every_changed_word(name, state, cols, rows, &all);
        }
    }
    // A new file, every line of it added, each with a word of its own.
    let added: Vec<String> = (1..=20).map(|n| format!("added{n:02}")).collect();
    let mut new_file = String::from("@@ -0,0 +1,20 @@\n");
    for word in &added {
        new_file.push_str(&format!("+{word}\n"));
    }
    let fresh = {
        let mut record = tool(1, "edit", "src/fresh.rs", "ok");
        record.files = Some(vec![StepFile {
            path: "src/fresh.rs".to_string(),
            change: "add".to_string(),
            patch: Some(new_file),
            ..StepFile::default()
        }]);
        record
    };
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for (name, page) in PAGES {
            let state = page(cols, rows, vec![fresh.clone()]);
            keeps_every_changed_word(name, state, cols, rows, &added);
        }
    }
}

/// An edit keeps its changed lines while the run goes on: newer steps that take the rows of a
/// small window push it up the page, where scrolling reaches it, and never under a count of steps.
#[test]
fn an_edit_under_newer_steps_keeps_every_changed_line() {
    let words: Vec<String> = (1..=20).map(|n| format!("word{n:02}")).collect();
    let mut patch = String::from("@@ -0,0 +1,20 @@\n");
    for word in &words {
        patch.push_str(&format!("+new {word}\n"));
    }
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for (name, page) in PAGES {
            let steps = vec![
                tool(1, "command", "make lint", "ok"),
                edit(2, "src/form.rs", &patch),
                edit(3, "src/other.rs", "@@ -1,1 +1,1 @@\n-a\n+b\n"),
                tool(4, "command", "make test", "running"),
            ];
            let state = page(cols, rows, steps);
            let (frame, _) = draw(&state, cols, rows, &Options::default());
            assert!(
                !frame.iter().any(|row| row.contains("not shown")),
                "{name} at {cols}x{rows}: steps are left out: {frame:#?}"
            );
            keeps_every_changed_word(name, state, cols, rows, &words);
        }
    }
}

/// A running command stays one line: its count of lines and its clock beside its title, and no
/// line of its output yet.
#[test]
fn a_running_command_shows_its_lines_and_its_clock() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut record = tool(1, "command", "make test", "running");
        record.at = "2026-11-25T21:14:00.000Z".to_string();
        record.output = Some("alpha\nbeta\ngamma".to_string());
        let state = working_page(cols, rows, vec![record]);
        let (frame, _) = draw(&state, cols, rows, &Options::default());
        let lines = frame
            .iter()
            .filter(|row| row.contains("make test"))
            .collect::<Vec<_>>();
        assert_eq!(lines.len(), 1, "{cols}x{rows}: {frame:#?}");
        let line = lines[0];
        assert!(line.contains("3 lines"), "{cols}x{rows}: {line:?}");
        assert!(line.contains("4s"), "{cols}x{rows}: {line:?}");
        assert!(
            !frame.iter().any(|row| row.contains("alpha")),
            "{cols}x{rows}: the output stands while the command runs: {frame:#?}"
        );
    }
}

/// Only the rows of a diff stand on a ground: the changed lines of an edit carry one, and no
/// other row of the page does.
#[test]
fn only_changed_lines_have_a_ground() {
    let patch = "@@ -1,1 +1,3 @@\n-a\n+b\n+c\n+d\n";
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let opts = rgb();
        let with_edit = working_page(
            cols,
            rows,
            vec![
                edit(1, "src/form.rs", patch),
                tool(2, "command", "make build", "ok"),
            ],
        );
        let without_edit = working_page(cols, rows, vec![tool(1, "command", "make build", "ok")]);
        let (frame, buffer) = draw(&with_edit, cols, rows, &opts);
        let (plain, plain_buffer) = draw(&without_edit, cols, rows, &opts);
        let grounded = |buffer: &Buffer, y: u16| {
            (0..cols).any(|x| buffer[(x, y)].bg != ratatui::style::Color::Reset)
        };
        let mut diff_rows = 0;
        for y in 0..rows {
            // A ground this frame has and the frame without the edit does not is the edit's own.
            if !grounded(&buffer, y) || grounded(&plain_buffer, y) {
                continue;
            }
            let trimmed = frame[y as usize].trim();
            assert!(
                ["1- │  a", "1+ │  b", "2+ │  c", "3+ │  d"]
                    .iter()
                    .any(|line| trimmed == format!("│ ▌ {line}")),
                "{cols}x{rows}: a ground stands on no diff row: {trimmed:?}"
            );
            diff_rows += 1;
        }
        assert!(
            diff_rows >= 4,
            "{cols}x{rows}: only {diff_rows} changed rows stand on a ground: {frame:#?}"
        );
        // The head of the edit and the line of the command stand on no ground.
        for words in ["src/form.rs", "make build"] {
            let y = frame
                .iter()
                .position(|row| row.contains(words))
                .unwrap_or_else(|| panic!("{cols}x{rows}: no row says {words:?}: {frame:#?}"));
            assert!(
                !grounded(&buffer, y as u16),
                "{cols}x{rows}: {words:?} stands on a ground"
            );
        }
        let _ = plain;
    }
}

/// A value the recorder held back stands in no row, folded or opened: the output carries its
/// mark, and the invented value behind it reaches no drawn row.
#[test]
fn a_held_back_value_stands_in_no_row() {
    const VALUE: &str = "invented-value-123";
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut record = tool(1, "command", "cat src/config.rs", "ok");
        record.output = Some("token=[redacted: INVENTED_TOKEN]\nmode=quiet".to_string());
        let mut state = working_page(cols, rows, vec![record]);
        // Folded: no row holds the output, so none holds the value.
        let (frame, _) = draw(&state, cols, rows, &Options::default());
        assert!(
            !frame.iter().any(|row| row.contains(VALUE)),
            "{cols}x{rows}: the value stands folded: {frame:#?}"
        );
        assert!(
            !frame.iter().any(|row| row.contains("token=")),
            "{cols}x{rows}: the output stands folded: {frame:#?}"
        );
        // Opened: the output draws with its mark, and still no row holds the value.
        let number = state
            .steps
            .steps
            .front()
            .map(|step| step.number)
            .expect("a step");
        state.steps.toggle_tool_open(RUN, number);
        assert!(state.steps.is_tool_open(RUN, number));
        let (frame, _) = draw(&state, cols, rows, &Options::default());
        assert!(
            frame
                .iter()
                .any(|row| row.contains("[redacted: INVENTED_TOKEN]")),
            "{cols}x{rows}: the opened output draws no mark: {frame:#?}"
        );
        assert!(
            !frame.iter().any(|row| row.contains(VALUE)),
            "{cols}x{rows}: the value stands opened: {frame:#?}"
        );
        // The same hold asks and toggles by run: another run's call is not open.
        assert!(!state.steps.is_tool_open("another-run", number));
        state.steps.toggle_tool_open(RUN, number);
        assert!(!state.steps.is_tool_open(RUN, number));
    }
}

/// In a failed command's output only a line that opens on a cross is red whole, and on a summary
/// line only the count of failures: a count of none and every other line stay as they were.
#[test]
fn only_crossed_lines_and_failure_counts_are_red() {
    let mut record = tool(1, "command", "make test", "failed");
    record.output =
        Some("\u{2717} one.test.ts\nTests 0 failed | 12 failed\n\u{2713} two.test.ts".to_string());
    let mut state = working_page(120, 40, vec![record]);
    let number = state.steps.steps.front().expect("a step").number;
    state.steps.toggle_tool_open(RUN, number);
    let opts = rgb();
    let (frame, buffer) = draw(&state, 120, 40, &opts);
    let look = Theme::new(&opts).look();
    let red = state_color(&look, &RunState::Failed)
        .fg
        .expect("failed has an ink");
    let reds = |words: &str| -> String {
        let y = frame
            .iter()
            .position(|row| row.contains(words))
            .unwrap_or_else(|| panic!("{words}: {frame:#?}"));
        let start = frame[y].find(words).expect("found above");
        let from = frame[y][..start].chars().count() as u16;
        (from..from + words.chars().count() as u16)
            .filter(|x| buffer[(*x, y as u16)].fg == red)
            .map(|x| buffer[(x, y as u16)].symbol())
            .collect()
    };
    assert_eq!(reds("\u{2717} one.test.ts"), "\u{2717} one.test.ts");
    assert_eq!(reds("Tests 0 failed | 12 failed"), "12 failed");
    assert_eq!(reds("\u{2713} two.test.ts"), "");
}
