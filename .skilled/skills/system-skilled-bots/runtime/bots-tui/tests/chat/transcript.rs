// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Transcript Tests
// ───────────────────────────────────────────────────────────────────

//! The page keeps the reader's place when steps land while the reader is scrolled up: after each
//! landing the top drawn row and every visible row above the run are the same, whether the window
//! stands above the run, ends inside its steps, or the run's answer lands below it.

use super::support::*;
use bots_tui::ids::Surface;
use bots_tui::layout::chat::block::block_rows;
use bots_tui::layout::chat::{
    chat_lines, chat_max_scroll, chat_width, chat_window, chat_window_rows, page_holds_card,
    ChatLine,
};
use bots_tui::model::{
    Message, Role, RunEntry, StepRecord, TimelineEntry, TimelinePayload, Transcript,
};
use bots_tui::state::{page_items, Msg, PageItem, Payload, State};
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
        .expect("the run draws its head row")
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
