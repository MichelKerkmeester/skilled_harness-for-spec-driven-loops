// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Transcript Tests
// ───────────────────────────────────────────────────────────────────

//! The page keeps the reader's place when steps land while the reader is scrolled up: after each
//! landing the top drawn row and every visible row above the run are the same, whether the window
//! stands above the run, ends inside its steps, or the run's answer lands below it.

use super::support::*;
use unicode_width::UnicodeWidthStr;

use bots_tui::ids::Surface;
use bots_tui::layout::chat::block::block_rows;
use bots_tui::layout::chat::kept::NO_STEP;
use bots_tui::layout::chat::{
    chat_lines, chat_max_scroll, chat_width, chat_window, chat_window_rows, names_stand,
    page_holds_card, ChatLine,
};
use bots_tui::model::{
    Message, Role, RunEntry, StepRecord, TimelineEntry, TimelinePayload, Transcript,
};
use bots_tui::state::{page_items, Effect, FollowEnd, Msg, PageItem, Payload, State, RUNS_KEPT};
use bots_tui::update::update;

/// The run the page follows, dispatched after every question of the conversation.
const RUN: &str = "20261125T210204Z-00000000";

/// One run of the page's timeline, dispatched at this instant in this state word. The detail gives
/// a finished run a second row, so the page above the working run holds rows of its own.
fn run(at: &str, id: &str, word: &str) -> TimelineEntry {
    TimelineEntry::Run(RunEntry {
        at: at.to_string(),
        run_id: Some(id.to_string()),
        state: word.to_string(),
        trigger: Some("chat".to_string()),
        detail: Some("last event assistant, 2.0 KB".to_string()),
        ..RunEntry::default()
    })
}

/// One question of the long conversation, written a minute after the one before it.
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

/// The conversation the page reads, with the run's answer appended when one is given. The answer
/// is the bot's reply, written after the run and naming it.
fn conversation(answer: bool) -> Transcript {
    let mut messages: Vec<Message> = (0..30).map(question).collect();
    if answer {
        messages.push(Message {
            id: "a1".to_string(),
            bot_id: HELLO.to_string(),
            role: Role::Bot,
            text: "The answer.".to_string(),
            at: NOW.to_string(),
            run_id: Some(RUN.to_string()),
            by: "bot".to_string(),
        });
    }
    Transcript {
        version: 1,
        conversation_id: HELLO.to_string(),
        messages,
    }
}

/// Lands one step of the run from the follow that is out, as one message of one record.
fn land_step(state: &mut State, n: u64) {
    let seq = state.steps.last_seq + 1;
    let record = StepRecord {
        seq,
        record: "tool".to_string(),
        id: Some(format!("t{n}")),
        title: Some(format!("step {n}")),
        state: Some("ok".to_string()),
        ..StepRecord::default()
    };
    let id = state.steps.reader_id;
    update(
        state,
        Msg::Steps {
            id,
            records: vec![record],
            unread: 0,
        },
    );
}

/// The long page at one size: two finished runs, thirty questions and the run at work last, its
/// follow out and this many steps already read. No question card stands on it, so the window is
/// the transcript's own.
fn long_page(cols: u16, rows: u16, steps: u64) -> State {
    let mut state = base(cols, rows);
    no_question(&mut state);
    land(
        &mut state,
        Surface::Chat,
        Payload::Chat(conversation(false)),
    );
    land_show(
        &mut state,
        Ok(TimelinePayload {
            entries: vec![
                run(
                    "2026-11-25T19:30:00.000Z",
                    "20261125T193000Z-00000001",
                    "done",
                ),
                run(
                    "2026-11-25T19:45:00.000Z",
                    "20261125T194500Z-00000002",
                    "failed",
                ),
                run("2026-11-25T21:02:04.000Z", RUN, "working"),
            ],
            ..TimelinePayload::default()
        }),
    );
    for n in 0..steps {
        land_step(&mut state, n);
    }
    assert!(
        !page_holds_card(&state),
        "no question card stands on the page"
    );
    state
}

/// The place of the working run among the page's items, which its drawn rows name.
fn run_item(state: &State) -> usize {
    page_items(state)
        .iter()
        .position(|item| matches!(item, PageItem::Run(run) if run.run_id.as_deref() == Some(RUN)))
        .expect("the working run stands on the page")
}

/// The index of the run's first drawn row: its head row among the page's lines.
fn run_first_line(state: &State, at: usize) -> usize {
    chat_lines(state, chat_width(state))
        .iter()
        .position(|line| matches!(line, ChatLine::Event(item, _) if *item == at))
        .expect("the run draws its first row")
}

/// Scrolls the window so its last drawn row is the line at this index of the page's lines.
fn scroll_to_end_at(state: &mut State, end: usize) {
    let len = chat_lines(state, chat_width(state)).len();
    state.chat_view.scroll_from_bottom = len - end;
    assert!(
        state.chat_view.scroll_from_bottom > 0,
        "the window is scrolled up"
    );
    assert!(
        state.chat_view.scroll_from_bottom <= chat_max_scroll(state),
        "the scroll stands within the page's limit"
    );
}

/// The drawn rows of the scrolled window above the run: the top chip and every row before the
/// run's own rows. The jump marker at the foot is left out, because it counts what stands below
/// the window and honestly changes when a message lands there.
fn rows_above_run(state: &State, at: usize) -> Vec<ChatLine> {
    let window = chat_window(state, chat_width(state), chat_window_rows(state));
    let mut rows = Vec::new();
    for line in window {
        match line {
            ChatLine::Newer(_) => break,
            ChatLine::Event(item, _) if item == at => break,
            // A head that names no speaker draws as a blank row, so the two are one to the reader.
            ChatLine::Head(_) if !names_stand(state) => rows.push(ChatLine::Blank),
            other => rows.push(other),
        }
    }
    rows
}

/// Asserts the window still draws the rows it drew above the run, with the same top row.
fn assert_held(state: &State, at: usize, held: &[ChatLine], what: &str) {
    let rows = rows_above_run(state, at);
    assert_eq!(
        rows.first(),
        held.first(),
        "{what}: the top drawn row moved"
    );
    assert_eq!(rows, held, "{what}: the rows above the run moved");
}

/// A reader scrolled up above the run keeps the same top row and the same visible rows above the
/// run when ten steps land one after another, at the common size and at a large one.
#[test]
fn a_scrolled_reader_keeps_the_same_top_row_when_ten_steps_arrive() {
    for (cols, rows) in [(80u16, 24u16), (120, 40)] {
        let mut state = long_page(cols, rows, 3);
        let at = run_item(&state);
        // The window ends on the blank row above the run's head, so every drawn row is above it.
        let first = run_first_line(&state, at);
        scroll_to_end_at(&mut state, first);
        let held = rows_above_run(&state, at);
        assert!(
            held.len() > 4,
            "{cols}x{rows}: the window shows rows above the run: {held:?}"
        );
        for n in 3..13 {
            land_step(&mut state, n);
            assert_held(
                &state,
                at,
                &held,
                &format!("{cols}x{rows}, step {n} landed"),
            );
        }
    }
}

/// A reader whose window ends inside the run's steps keeps the same top row and the same visible
/// rows above the run when ten steps land one after another.
#[test]
fn a_window_ending_inside_the_steps_keeps_the_rows_above_the_run() {
    for (cols, rows) in [(80u16, 24u16), (120, 40)] {
        let mut state = long_page(cols, rows, 6);
        let at = run_item(&state);
        let block = block_rows(&state, chat_width(&state)).len();
        assert!(
            block >= 3,
            "{cols}x{rows}: the run draws a block of steps, got {block}"
        );
        // The window ends on the block's second row, inside the run's steps.
        let lines = chat_lines(&state, chat_width(&state));
        let last = lines
            .iter()
            .position(|line| *line == ChatLine::Event(at, 2))
            .expect("the block draws a second row");
        scroll_to_end_at(&mut state, last + 1);
        let held = rows_above_run(&state, at);
        assert!(
            held.len() > 4,
            "{cols}x{rows}: the window shows rows above the run: {held:?}"
        );
        for n in 6..16 {
            land_step(&mut state, n);
            assert_held(
                &state,
                at,
                &held,
                &format!("{cols}x{rows}, step {n} landed"),
            );
        }
    }
}

/// The run's answer lands as the bot's reply while the reader is further up, and the top row and
/// the visible rows above the run stay where they were.
#[test]
fn an_answer_landing_while_the_reader_is_up_keeps_the_rows_above_the_run() {
    for (cols, rows) in [(80u16, 24u16), (120, 40)] {
        let mut state = long_page(cols, rows, 3);
        let at = run_item(&state);
        let first = run_first_line(&state, at);
        scroll_to_end_at(&mut state, first);
        let held = rows_above_run(&state, at);
        assert!(
            held.len() > 4,
            "{cols}x{rows}: the window shows rows above the run: {held:?}"
        );
        // The answer lands as a read of the conversation that carries the bot's reply.
        land(&mut state, Surface::Chat, Payload::Chat(conversation(true)));
        assert_held(
            &state,
            at,
            &held,
            &format!("{cols}x{rows}, the answer landed"),
        );
    }
}

// ───────────────────────────────────────────────────────────────────
// Kept runs: a finished run keeps its work on the page
// ───────────────────────────────────────────────────────────────────

/// The second finished run of the landing tests, between the questions and the run at work.
const R2: &str = "20261125T204500Z-00000002";

/// The words of the recorded run's work, in the order they happened: a thought, two commands,
/// an edit and the answer.
const THOUGHT: &str = "hmm thought";
const COMMAND_ONE: &str = "make build";
const COMMAND_TWO: &str = "make test";
const OUTPUT_ONE: &str = "lib built";
const OUTPUT_TWO: &str = "tests passed";
const EDIT: &str = "src/lib.rs";
const ANSWER: &str = "The answer.";

/// The sentence the two commands fold into on the page.
const SENTENCE: &str = "Ran 2 shell commands";

/// One thought record with these words.
fn thinking(seq: u64, text: &str) -> StepRecord {
    StepRecord {
        seq,
        record: "thinking".to_string(),
        text: Some(text.to_string()),
        at: NOW.to_string(),
        ..StepRecord::default()
    }
}

/// One command record that ran and printed this output.
fn command(seq: u64, title: &str, output: &str) -> StepRecord {
    StepRecord {
        seq,
        record: "tool".to_string(),
        kind: Some("command".to_string()),
        name: Some("Bash".to_string()),
        title: Some(title.to_string()),
        state: Some("ok".to_string()),
        output: Some(output.to_string()),
        at: NOW.to_string(),
        ..StepRecord::default()
    }
}

/// One edit record that changed a file.
fn edit(seq: u64, title: &str) -> StepRecord {
    StepRecord {
        seq,
        record: "tool".to_string(),
        kind: Some("edit".to_string()),
        name: Some("Edit".to_string()),
        title: Some(title.to_string()),
        state: Some("ok".to_string()),
        output: Some("edited".to_string()),
        at: NOW.to_string(),
        ..StepRecord::default()
    }
}

/// One word-said record, the run's final answer.
fn say(seq: u64, text: &str) -> StepRecord {
    StepRecord {
        seq,
        record: "say".to_string(),
        text: Some(text.to_string()),
        is_final: Some(true),
        at: NOW.to_string(),
        ..StepRecord::default()
    }
}

/// The bot's reply of one run, written after it.
fn reply(run_id: &str, text: &str) -> Message {
    Message {
        id: format!("a-{run_id}"),
        bot_id: HELLO.to_string(),
        role: Role::Bot,
        text: text.to_string(),
        at: NOW.to_string(),
        run_id: Some(run_id.to_string()),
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

/// The page of one recorded run that has ended: a question, the run with its five steps read by
/// the follow while it worked, the follow ended, the page saying the run is done, and the reply
/// landed.
fn recorded_page(cols: u16, rows: u16) -> State {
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
            entries: vec![run("2026-11-25T21:02:04.000Z", RUN, "working")],
            ..TimelinePayload::default()
        }),
    );
    for record in [
        thinking(1, THOUGHT),
        command(2, COMMAND_ONE, OUTPUT_ONE),
        command(3, COMMAND_TWO, OUTPUT_TWO),
        edit(4, EDIT),
        say(5, ANSWER),
    ] {
        let id = state.steps.reader_id;
        update(
            &mut state,
            Msg::Steps {
                id,
                records: vec![record],
                unread: 0,
            },
        );
    }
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
            entries: vec![run("2026-11-25T21:02:04.000Z", RUN, "done")],
            ..TimelinePayload::default()
        }),
    );
    land(
        &mut state,
        Surface::Chat,
        Payload::Chat(transcript_of(vec![question(0), reply(RUN, "The answer.")])),
    );
    state
}

/// The drawn frame as one text, for reading the words a page draws.
fn frame_text(state: &State, cols: u16, rows: u16) -> String {
    draw_frame(state, cols, rows).join("\n")
}

/// The numbers of the run's kept rows on the page, in the order they stand.
fn kept_step_numbers(state: &State) -> Vec<u64> {
    chat_lines(state, chat_width(state))
        .iter()
        .filter_map(|line| match line {
            ChatLine::Kept(id, step, _) if id == RUN && *step != NO_STEP => Some(*step),
            _ => None,
        })
        .collect()
}

/// Asserts the kept rows stand in step order, each step once: nothing of the run is lost and
/// nothing stands twice.
fn assert_kept_steps_in_order(state: &State, cols: u16, rows: u16, what: &str, expected: &[u64]) {
    let steps = kept_step_numbers(state);
    assert!(!steps.is_empty(), "{cols}x{rows}: {what}: no kept rows");
    assert!(
        steps.windows(2).all(|pair| pair[0] <= pair[1]),
        "{cols}x{rows}: {what}: the steps stand out of order: {steps:?}"
    );
    let mut once = steps.clone();
    once.dedup();
    assert_eq!(once, expected, "{cols}x{rows}: {what}: {steps:?}");
}

/// Asserts these words stand once each on the drawn frame, in this order.
fn assert_words_once_in_order(state: &State, cols: u16, rows: u16, words: &[&str]) {
    // Drawn tall enough to hold the whole page, so a row above a short window is still read.
    let mut tall = state.clone();
    tall.size.rows = 60;
    let frame = frame_text(&tall, cols, 60);
    let mut at = 0;
    for word in words {
        assert_eq!(
            frame.matches(word).count(),
            1,
            "{cols}x{rows}: {word:?} does not stand once:\n{frame}"
        );
        let found = at
            + frame[at..].find(word).unwrap_or_else(|| {
                panic!("{cols}x{rows}: {word:?} is missing or out of order:\n{frame}")
            });
        at = found + word.len();
    }
}

/// The numbers of the run's command calls, oldest first.
fn command_numbers(state: &State) -> Vec<u64> {
    state
        .steps_of(RUN)
        .expect("the run's steps are held")
        .steps
        .iter()
        .filter(|step| step.record.kind.as_deref() == Some("command"))
        .map(|step| step.number)
        .collect()
}

/// Opens the call with this number on the page, in whichever store holds the run.
fn open_call(state: &mut State, number: u64) {
    match state.steps.run_id.as_deref() == Some(RUN) {
        true => state.steps.toggle_tool_open(RUN, number),
        false => state
            .kept
            .by_run
            .get_mut(RUN)
            .expect("the run's steps are held")
            .store
            .toggle_tool_open(RUN, number),
    }
}

/// The index of the run's first drawn row among the page's lines, by its run id.
fn run_first_line_of(state: &State, run_id: &str) -> usize {
    let items = page_items(state);
    chat_lines(state, chat_width(state))
        .iter()
        .position(|line| match line {
            ChatLine::Event(at, 1) => {
                matches!(items.get(*at), Some(PageItem::Run(run)) if run.run_id.as_deref() == Some(run_id))
            }
            ChatLine::Kept(id, _, 0) => id == run_id,
            _ => false,
        })
        .expect("the run draws its first row")
}

/// The drawn rows of the scrolled window above the run with this id: every row before its first.
fn rows_above(state: &State, run_id: &str) -> Vec<ChatLine> {
    let items = page_items(state);
    let window = chat_window(state, chat_width(state), chat_window_rows(state));
    let mut rows = Vec::new();
    for line in window {
        let mine = match &line {
            ChatLine::Kept(id, ..) => id == run_id,
            ChatLine::Event(at, _) => matches!(
                items.get(*at),
                Some(PageItem::Run(run) | PageItem::KeptSteps(run))
                    if run.run_id.as_deref() == Some(run_id)
            ),
            ChatLine::Newer(_) => break,
            _ => false,
        };
        if mine {
            break;
        }
        rows.push(line);
    }
    rows
}

/// A recorded run ends and its thought, commands, edit and answer stand on the page in the order
/// they happened, each once, at the common size and at a large one. Folded, the two commands
/// stand as one sentence between the thought and the edit; opened, each command's own line and
/// its output stand once each, in the order they ran.
#[test]
fn a_recorded_run_ends_and_its_work_stands_in_order_once() {
    for (cols, rows) in [(80u16, 24u16), (120, 40)] {
        let mut state = recorded_page(cols, rows);
        // The kept rows stand in step order, each step once, and the say step that equals the
        // reply is not drawn: steps 0 to 3 stand, step 4 does not.
        assert_kept_steps_in_order(&state, cols, rows, "folded", &[0, 1, 2, 3]);
        // The reply's turn stands after the kept rows.
        let lines = chat_lines(&state, chat_width(&state));
        let last_kept = lines
            .iter()
            .rposition(|line| matches!(line, ChatLine::Kept(id, ..) if id == RUN))
            .expect("kept rows stand");
        let reply_head = lines
            .iter()
            .position(|line| matches!(line, ChatLine::Head(1)))
            .expect("the reply draws its head");
        assert!(
            last_kept < reply_head,
            "{cols}x{rows}: the kept rows stand after the reply"
        );
        // The folded page: the thought, one sentence that counts the two commands, the edit and
        // the answer stand once each, in the order they happened, and no command's title stands
        // outside the fold.
        assert_words_once_in_order(&state, cols, rows, &[THOUGHT, SENTENCE, EDIT, ANSWER]);
        let frame = frame_text(&state, cols, rows);
        for title in [COMMAND_ONE, COMMAND_TWO] {
            assert_eq!(
                frame.matches(title).count(),
                0,
                "{cols}x{rows}: {title:?} stands outside the fold:\n{frame}"
            );
        }
        // The calls open: each command's own line and its output stand under the sentence, once
        // each and in the order they ran, and the kept rows still stand in step order, each step
        // once.
        let numbers = command_numbers(&state);
        assert_eq!(
            numbers.len(),
            2,
            "{cols}x{rows}: the two commands stand in the store: {numbers:?}"
        );
        for number in numbers {
            open_call(&mut state, number);
        }
        assert_kept_steps_in_order(&state, cols, rows, "opened", &[0, 1, 2, 3]);
        assert_words_once_in_order(
            &state,
            cols,
            rows,
            &[
                THOUGHT,
                SENTENCE,
                COMMAND_ONE,
                OUTPUT_ONE,
                COMMAND_TWO,
                OUTPUT_TWO,
                EDIT,
                ANSWER,
            ],
        );
    }
}

/// The work of a run that just ended stays on the page when the next run starts, without a second
/// read of it.
#[test]
fn the_next_run_leaves_the_work_of_the_one_before_it() {
    let mut state = recorded_page(120, 40);
    let kept = |state: &State| -> Vec<ChatLine> {
        chat_lines(state, chat_width(state))
            .into_iter()
            .filter(|line| matches!(line, ChatLine::Kept(id, ..) if id == RUN))
            .collect()
    };
    let before = kept(&state);
    assert!(!before.is_empty());
    let next = "20261125T213000Z-00000009";
    land_show(
        &mut state,
        Ok(TimelinePayload {
            entries: vec![
                run("2026-11-25T21:02:04.000Z", RUN, "done"),
                run("2026-11-25T21:30:00.000Z", next, "working"),
            ],
            ..TimelinePayload::default()
        }),
    );
    assert_eq!(
        state.steps.run_id.as_deref(),
        Some(next),
        "the follow turned"
    );
    assert_eq!(kept(&state), before);
    assert!(!state.kept.kept(RUN).expect("held").reading);
}

/// A run whose steps file was not kept shows its answer and one quiet line that says so.
#[test]
fn a_run_without_a_steps_file_shows_its_answer_and_the_line() {
    for (cols, rows) in [(80u16, 24u16), (120, 40)] {
        let mut state = base(cols, rows);
        no_question(&mut state);
        land(
            &mut state,
            Surface::Chat,
            Payload::Chat(transcript_of(vec![question(0), reply(RUN, "The answer.")])),
        );
        land_show(
            &mut state,
            Ok(TimelinePayload {
                entries: vec![run("2026-11-25T21:02:04.000Z", RUN, "done")],
                ..TimelinePayload::default()
            }),
        );
        // The read of its steps ends with nothing kept.
        let id = state.kept.begin(RUN);
        update(
            &mut state,
            Msg::KeptEnded {
                id,
                run_id: RUN.to_string(),
                end: FollowEnd::NothingKept,
            },
        );
        let lines = chat_lines(&state, chat_width(&state));
        let kept: Vec<(u64, usize)> = lines
            .iter()
            .filter_map(|line| match line {
                ChatLine::Kept(id, step, row) if id == RUN => Some((*step, *row)),
                _ => None,
            })
            .collect();
        assert!(
            kept.iter().all(|(step, _)| *step == NO_STEP),
            "{cols}x{rows}: no step rows stand: {kept:?}"
        );
        assert!(
            kept.contains(&(NO_STEP, 2)),
            "{cols}x{rows}: the line stands: {kept:?}"
        );
        let frame = frame_text(&state, cols, rows);
        assert_eq!(
            frame.matches("The work of this run was not kept.").count(),
            1,
            "{cols}x{rows}: the line does not stand once:\n{frame}"
        );
        assert_eq!(
            frame.matches("The answer.").count(),
            1,
            "{cols}x{rows}: the answer does not stand once:\n{frame}"
        );
    }
}

/// A thought longer than the page is drawn whole and scrolls: every line keeps its row, the end
/// shows at rest and the start shows scrolled up.
#[test]
fn a_thought_longer_than_the_page_is_whole_and_scrolls() {
    for (cols, rows) in [(80u16, 24u16), (120, 40)] {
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
                entries: vec![run("2026-11-25T21:02:04.000Z", RUN, "done")],
                ..TimelinePayload::default()
            }),
        );
        let text = (0..80)
            .map(|n| format!("thought line {n}"))
            .collect::<Vec<_>>()
            .join("\n");
        let id = state.kept.begin(RUN);
        update(
            &mut state,
            Msg::KeptSteps {
                id,
                run_id: RUN.to_string(),
                records: vec![thinking(1, &text)],
                unread: 0,
            },
        );
        update(
            &mut state,
            Msg::KeptEnded {
                id,
                run_id: RUN.to_string(),
                end: FollowEnd::Ended,
            },
        );
        let lines = chat_lines(&state, chat_width(&state));
        let thought_rows = lines
            .iter()
            .filter(|line| matches!(line, ChatLine::Kept(id, 0, _) if id == RUN))
            .count();
        assert!(
            thought_rows >= 80,
            "{cols}x{rows}: the thought is not whole, got {thought_rows} rows"
        );
        assert!(
            lines.len() > chat_window_rows(&state),
            "{cols}x{rows}: the page is not taller than the window"
        );
        let rest = frame_text(&state, cols, rows);
        assert!(
            rest.contains("thought line 79"),
            "{cols}x{rows}: the end of the thought does not show at rest:\n{rest}"
        );
        state.chat_view.scroll_from_bottom = chat_max_scroll(&state);
        let up = frame_text(&state, cols, rows);
        assert!(
            up.contains("thought line 0"),
            "{cols}x{rows}: the start of the thought does not show scrolled up:\n{up}"
        );
        assert!(
            !up.contains("thought line 79"),
            "{cols}x{rows}: the whole thought fits one window after all:\n{up}"
        );
    }
}

/// Kept steps that land while the reader is further up leave the top row in place: with the run
/// below the window, and with the window ending inside the run's own rows.
#[test]
fn kept_steps_landing_while_the_reader_is_up_leave_the_top_row() {
    for (cols, rows) in [(80u16, 24u16), (120, 40)] {
        for inside in [false, true] {
            let mut state = base(cols, rows);
            no_question(&mut state);
            land(
                &mut state,
                Surface::Chat,
                Payload::Chat(transcript_of((0..30).map(question).collect())),
            );
            land_show(
                &mut state,
                Ok(TimelinePayload {
                    entries: vec![
                        run(
                            "2026-11-25T19:30:00.000Z",
                            "20261125T193000Z-00000001",
                            "done",
                        ),
                        run("2026-11-25T20:45:00.000Z", R2, "done"),
                        run("2026-11-25T21:02:04.000Z", RUN, "working"),
                    ],
                    ..TimelinePayload::default()
                }),
            );
            // The run at work draws its block under its head, so rows stand below the finished run.
            for n in 0..3 {
                land_step(&mut state, n);
            }
            let first = run_first_line_of(&state, R2);
            // The window ends on the blank above the run, or three rows into what is below it.
            scroll_to_end_at(&mut state, first + if inside { 3 } else { 0 });
            let held = rows_above(&state, R2);
            assert!(
                held.len() > 4,
                "{cols}x{rows}, inside={inside}: the window shows rows above the run: {held:?}"
            );
            // A read of the run's steps lands while the reader is up.
            let id = state.kept.begin(R2);
            update(
                &mut state,
                Msg::KeptSteps {
                    id,
                    run_id: R2.to_string(),
                    records: vec![
                        thinking(1, "r2 thought"),
                        command(2, "r2 command", "r2 printed"),
                        say(3, "r2 said"),
                    ],
                    unread: 0,
                },
            );
            update(
                &mut state,
                Msg::KeptEnded {
                    id,
                    run_id: R2.to_string(),
                    end: FollowEnd::Ended,
                },
            );
            let lines = chat_lines(&state, chat_width(&state));
            assert!(
                lines
                    .iter()
                    .any(|line| matches!(line, ChatLine::Kept(id, ..) if id == R2)),
                "{cols}x{rows}, inside={inside}: the kept rows did not land"
            );
            let now = rows_above(&state, R2);
            assert_eq!(
                now.first(),
                held.first(),
                "{cols}x{rows}, inside={inside}: the top drawn row moved"
            );
            assert_eq!(
                now, held,
                "{cols}x{rows}, inside={inside}: the rows above the run moved"
            );
        }
    }
}

/// Opening a page with many runs asks only for those near the window: the runs far above it are
/// never asked for, and the asking comes to rest.
#[test]
fn opening_a_page_with_many_runs_asks_only_for_those_near_the_window() {
    let mut state = base(80, 24);
    no_question(&mut state);
    let entries: Vec<TimelineEntry> = (0..60)
        .map(|n| {
            run(
                &format!("2026-11-25T10:{:02}:00.000Z", n),
                &format!("r{n:02}"),
                "done",
            )
        })
        .collect();
    land_show(
        &mut state,
        Ok(TimelinePayload {
            entries,
            ..TimelinePayload::default()
        }),
    );
    // Every run a read was asked for, draining each read as it ends so the next pass can ask.
    let mut asked: Vec<String> = state.kept.by_run.keys().cloned().collect();
    for _ in 0..200 {
        let reading: Vec<(u64, String)> = state
            .kept
            .by_run
            .iter()
            .filter(|(_, kept)| kept.reading)
            .map(|(run_id, kept)| (kept.reader_id, run_id.clone()))
            .collect();
        if reading.is_empty() {
            break;
        }
        for (id, run_id) in reading {
            let effects = update(
                &mut state,
                Msg::KeptEnded {
                    id,
                    run_id: run_id.clone(),
                    end: FollowEnd::Ended,
                },
            );
            asked.extend(effects.into_iter().filter_map(|effect| match effect {
                Effect::FetchRunSteps { run_id, .. } => Some(run_id),
                _ => None,
            }));
        }
    }
    assert!(!asked.is_empty(), "the runs near the window are asked for");
    assert!(
        asked.len() <= RUNS_KEPT,
        "no more runs are asked than the store holds: {asked:?}"
    );
    for run_id in &asked {
        let n: usize = run_id[1..].parse().expect("the run id is rNN");
        assert!(
            n >= 30,
            "a run far above the window was asked for: {run_id} (of {asked:?})"
        );
    }
    assert!(
        asked.len() < 30,
        "only the runs near the window are asked for: {asked:?}"
    );
}

/// A copy over the kept rows takes their words, without the marks.
#[test]
fn a_copy_over_kept_rows_takes_their_words_without_the_marks() {
    for (cols, rows) in [(80u16, 24u16), (120, 40)] {
        let mut state = recorded_page(cols, rows);
        state.mouse = true;
        let frame = draw_frame(&state, cols, rows);
        let row = frame
            .iter()
            .position(|line| line.contains("hmm thought"))
            .unwrap_or_else(|| panic!("{cols}x{rows}: no thought row:\n{}", frame.join("\n")));
        let byte = frame[row]
            .find("hmm thought")
            .expect("the words stand on the row");
        // The column is a cell count, not a byte offset: the mark before the words is wide in bytes.
        let column = UnicodeWidthStr::width(&frame[row][..byte]);
        update(
            &mut state,
            Msg::Click {
                column: column as u16,
                row: row as u16,
            },
        );
        update(
            &mut state,
            Msg::Drag {
                column: (column + "hmm thought".len()) as u16,
                row: row as u16,
            },
        );
        let effects = update(&mut state, Msg::Release { column: 0, row: 0 });
        let copied = effects
            .iter()
            .find_map(|effect| match effect {
                Effect::Copy { text } => Some(text.as_str()),
                _ => None,
            })
            .unwrap_or_else(|| panic!("{cols}x{rows}: the drag copied nothing: {effects:?}"));
        assert_eq!(
            copied.trim(),
            "hmm thought",
            "{cols}x{rows}: the copy took the marks or the indent: {copied:?}"
        );
    }
}

/// A failed command keeps the end of what it printed on the page under the count of the lines
/// above, at both approved sizes.
#[test]
fn a_failed_command_folds_under_the_count_of_the_lines_above() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let output: Vec<String> = (1..=20).map(|n| format!("out {n}.")).collect();
        let mut record = command(1, "make test", &output.join("\n"));
        record.state = Some("failed".to_string());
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
                entries: vec![run("2026-11-25T21:02:04.000Z", RUN, "working")],
                ..TimelinePayload::default()
            }),
        );
        let id = state.steps.reader_id;
        update(
            &mut state,
            Msg::Steps {
                id,
                records: vec![record],
                unread: 0,
            },
        );
        let frame = draw_frame(&state, cols, rows);
        let at = frame
            .iter()
            .position(|row| row.contains("lines above") && row.contains('\u{25b8}'))
            .unwrap_or_else(|| panic!("{cols}x{rows}:\n{}", frame.join("\n")));
        assert!(
            frame[at].contains("\u{25b8} 15 lines above"),
            "{}",
            frame[at]
        );
        assert!(frame[at + 1].contains("out 16."), "{frame:#?}");
    }
}
