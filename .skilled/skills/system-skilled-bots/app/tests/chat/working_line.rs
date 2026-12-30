// ───────────────────────────────────────────────────────────────────
// MODULE: Working Line Tests
// ───────────────────────────────────────────────────────────────────

//! The working line stands in the fixed block above the input, not in the transcript: it names
//! the run at work on the row directly above the input's top rule, a click on it opens the steps,
//! the queued row names its key, a folded question keeps its own row, and a search open during a
//! run draws and counts without laying out the transcript twice.

use serde_json::{json, Value};
use unicode_width::UnicodeWidthStr;

use bots_tui::keys::Key;
use bots_tui::layout::chat::{chat_lines, chat_width, chat_window, chat_window_rows, ChatLine};
use bots_tui::layout::frame::body_rect;
use bots_tui::model::{
    parse_utc, ActivityGroup, ActivityRow, Message, Role, RunEntry, RunProgress, RunState, RunStep,
    TimelineEntry, TimelinePayload,
};
use bots_tui::screens::bot_page::{talk_hit_at, transcript_rows, TalkHit};
use bots_tui::state::{
    page_items, ChatMode, ChatOk, ChatQueued, Effect, Msg, PageItem, Source, State, StatusLine,
    Verb,
};
use bots_tui::update::update;

use super::support::{
    base, draw_frame, hello, inbox_items, inner, land_chat, land_show, no_question,
};

/// The instant the frames are drawn at.
const NOW: &str = "2026-11-25T21:14:04.000Z";

/// The run every frame shows.
const RUN: &str = "20261125T211319Z-1a2b3c4d";

/// The instant the run began.
const BEGAN_AT: &str = "2026-11-25T21:13:19.000Z";

/// The records of the run at work, oldest first: the run's own record, a thought and a command
/// still running.
fn records() -> Vec<Value> {
    vec![
        json!({"at": BEGAN_AT, "type": "run", "runId": RUN, "runtime": "cli-codex",
            "source": "a sample",
            "shares": {"thinking": "summary", "toolStart": true, "diff": "patch", "cost": "end"}}),
        json!({"at": "2026-11-25T21:13:20.000Z", "type": "thinking", "id": "thought",
            "form": "summary", "ms": 12_000,
            "text": "Looking at the address form."}),
        json!({"at": "2026-11-25T21:13:23.000Z", "type": "tool", "id": "build", "kind": "command",
            "state": "running", "title": "npm run build"}),
    ]
}

/// Lands records from the follow that is out, numbered after the last one read.
fn land_steps(state: &mut State, records: Vec<Value>) {
    let from = state.steps.last_seq + 1;
    let records = (from..)
        .zip(records)
        .map(|(seq, mut record)| {
            record["v"] = 1.into();
            record["seq"] = seq.into();
            serde_json::from_value(record).expect("a step record")
        })
        .collect();
    let id = state.steps.reader_id;
    update(
        state,
        Msg::Steps {
            id,
            records,
            unread: 0,
        },
    );
}

/// A conversation page at one size with a send out and a run at work whose steps are read: the
/// state a search open during a run draws from.
fn run_at_work(cols: u16, rows: u16) -> State {
    let began = parse_utc(BEGAN_AT).expect("the run's start parses");
    let mut state = base(cols, rows);
    no_question(&mut state);
    land_chat(&mut state, "chat-transcript.json");
    // The send goes out at the run's start, so the page reads the run as the send's own.
    state.now = began;
    update(&mut state, Msg::Key(Key::Enter));
    for c in "hi".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert_eq!(effects.len(), 1, "the send goes out: {effects:?}");
    state.now = parse_utc(NOW).expect("the drawn instant parses");
    // The page read names the run as working, which starts the follow of its steps.
    land_show(
        &mut state,
        Ok(TimelinePayload {
            bot_id: hello().0,
            entries: vec![TimelineEntry::Run(RunEntry {
                at: BEGAN_AT.to_string(),
                run_id: Some(RUN.to_string()),
                state: "working".to_string(),
                ..RunEntry::default()
            })],
            ..TimelinePayload::default()
        }),
    );
    land_steps(&mut state, records());
    assert_eq!(
        state.steps.run_id.as_deref(),
        Some(RUN),
        "the steps held are the run's own"
    );
    state
}

/// The row of the input's top rule, read from the frame rather than from a fixed screen row.
fn top_rule(frame: &[String]) -> usize {
    let input = (0..frame.len().saturating_sub(1))
        .rev()
        .find(|row| frame[*row].contains('\u{276f}'))
        .expect("the input draws");
    assert!(
        input > 0 && frame[input - 1].contains('\u{2500}'),
        "{frame:#?}"
    );
    input - 1
}

/// The row of the working line above the input's top rule: the row directly above the rule, or
/// one row higher where the page is tall enough for the blank row of air under the line.
fn working_row_of(frame: &[String], rule: usize) -> usize {
    match frame[rule - 1].trim().is_empty() {
        true => rule - 2,
        false => rule - 1,
    }
}

/// Reports the command the runtime says the shown run is executing.
fn report_command(state: &mut State) {
    state.activity.rows = vec![ActivityGroup {
        rows: vec![ActivityRow {
            identity: "hello".to_string(),
            bot_id: "hello".to_string(),
            state: RunState::Working,
            at: BEGAN_AT.to_string(),
            run_id: Some(RUN.to_string()),
            progress: Some(RunProgress {
                step: Some(RunStep {
                    kind: "command".to_string(),
                    title: "npm run build".to_string(),
                    since: BEGAN_AT.to_string(),
                    running: Some(true),
                }),
                ..RunProgress::default()
            }),
            ..ActivityRow::default()
        }],
        ..ActivityGroup::default()
    }];
    state.activity.last_ok_at = Some(state.now);
}

/// Adds enough short turns to make the transcript longer than its window.
fn fill_transcript(state: &mut State, count: usize) {
    state
        .chat
        .rows
        .messages
        .extend((0..count).map(|index| Message {
            id: format!("extra-{index}"),
            bot_id: hello().0,
            role: if index % 2 == 0 {
                Role::Human
            } else {
                Role::Bot
            },
            text: format!("transcript line {index}"),
            at: NOW.to_string(),
            by: (if index % 2 == 0 { "ada" } else { "bot" }).to_string(),
            run_id: None,
        }));
}

/// The turn rows a scrolled window draws, without its marker rows.
fn held_turns(state: &State) -> Vec<ChatLine> {
    chat_window(state, chat_width(state), chat_window_rows(state))
        .into_iter()
        .filter(|line| {
            matches!(
                line,
                ChatLine::EarlierLines(..) | ChatLine::Text(_) | ChatLine::Head(_)
            )
        })
        .collect()
}

/// Lands the shown run in one state, or with no run when `word` is None.
fn land_run(state: &mut State, word: Option<&str>) {
    let entries = word
        .map(|word| {
            vec![TimelineEntry::Run(RunEntry {
                at: BEGAN_AT.to_string(),
                run_id: Some(RUN.to_string()),
                state: word.to_string(),
                ..RunEntry::default()
            })]
        })
        .unwrap_or_default();
    land_show(
        state,
        Ok(TimelinePayload {
            bot_id: hello().0,
            entries,
            ..TimelinePayload::default()
        }),
    );
}

/// A conversation page at one size with a run at work that no send from this app started: the
/// timeline names the run as working, its steps are read, and the activity row reports the
/// command it runs.
fn run_nobody_sent(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows);
    no_question(&mut state);
    land_chat(&mut state, "chat-transcript.json");
    land_run(&mut state, Some("working"));
    land_steps(&mut state, records());
    assert_eq!(
        state.steps.run_id.as_deref(),
        Some(RUN),
        "the steps held are the run's own"
    );
    report_command(&mut state);
    assert!(state.chat_view.sending.is_none(), "no send from this app");
    state
}

/// A search open while a run works draws and counts at 120x40 and at 80x24: the search line
/// stands, a typed query with matches highlights them, `n` and `N` step through them, and a step
/// landing while the search is open draws again. Counting the rows must not need the matches, so
/// no draw recurses through the search line into the transcript and back.
#[test]
fn a_search_during_a_run_draws_and_counts() {
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16)] {
        let at = format!("{cols}x{rows}");
        let mut state = run_at_work(cols, rows);
        update(&mut state, Msg::Key(Key::Ctrl('f')));
        for c in "merges".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        let drawn = draw_frame(&state, cols, rows).join("\n");
        assert!(
            drawn.contains("search: merges"),
            "{at}: no search line:\n{drawn}"
        );
        assert!(
            drawn.contains("1 match"),
            "{at}: the match is not counted:\n{drawn}"
        );
        // `Enter` jumps to the match, and `n` and `N` step through the matches.
        update(&mut state, Msg::Key(Key::Enter));
        update(&mut state, Msg::Key(Key::Char('n')));
        update(&mut state, Msg::Key(Key::Char('N')));
        let drawn = draw_frame(&state, cols, rows).join("\n");
        assert!(drawn.contains("search: merges"), "{at}:\n{drawn}");
        // A step lands while the search is open, and the page draws again.
        land_steps(
            &mut state,
            vec![
                json!({"at": "2026-11-25T21:14:01.000Z", "type": "tool", "id": "tests",
                "kind": "command", "state": "ok", "title": "npm test", "exit": 0,
                "ms": 8_200, "output": "31 tests passed"}),
            ],
        );
        let drawn = draw_frame(&state, cols, rows).join("\n");
        assert!(drawn.contains("search: merges"), "{at}:\n{drawn}");
        assert!(
            drawn.contains("Working"),
            "{at}: the run at work is not named:\n{drawn}"
        );
        update(&mut state, Msg::Key(Key::Esc));
    }
}

/// A stop question that has no row at the smallest terminal is not armed: a whole frame clears
/// the wait for a footer, but it must not turn an unseen question into a stop on the next Enter.
#[test]
fn a_stop_question_that_is_not_drawn_is_never_answered() {
    let mut state = run_at_work(24, 8);
    update(&mut state, Msg::Key(Key::Ctrl('c')));
    assert_eq!(state.timelines.stop_asks.as_deref(), Some("hello"));
    // Three fixed rows already stand above the working row at this height. None of them takes
    // Enter itself, so the next key still tests the stop gate rather than another handler.
    state.chat_view.queued = Some(ChatQueued {
        bot: hello(),
        conversation: None,
        text: "next".to_string(),
        removed: 0,
    });
    state.last_error = Some(StatusLine {
        source: Source::ChatWaiting,
        text: "the earlier line still waits".to_string(),
    });
    let folded = inbox_items()
        .into_iter()
        .find(|item| item.bot_id == hello().0)
        .expect("the fixture holds a folded question");
    state.inbox.rows.push(folded);
    let drawn = draw_frame(&state, 24, 8).join("\n");
    assert!(!drawn.contains("Stop hello?"), "{drawn}");
    // The app calls this after every whole frame and then clears the footer wait.
    bots_tui::layout::chat::card_drawn(&mut state);
    state.footer_unseen = false;
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(
        !effects.iter().any(|effect| matches!(
            effect,
            Effect::ChatStop
                | Effect::Verb {
                    verb: Verb::Stop,
                    ..
                }
        )),
        "an unseen question stopped the run: {effects:?}\n{drawn}"
    );
}

/// A stop question drawn whole on the fixed working row still answers Enter after the whole-frame
/// hook has run, at both required sizes.
#[test]
fn a_visible_stop_question_still_answers_enter() {
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16)] {
        let mut state = run_at_work(cols, rows);
        update(&mut state, Msg::Key(Key::Ctrl('c')));
        assert_eq!(state.timelines.stop_asks.as_deref(), Some("hello"));
        let drawn = draw_frame(&state, cols, rows).join("\n");
        assert!(drawn.contains("Stop hello?"), "{cols}x{rows}:\n{drawn}");
        assert_eq!(
            drawn.matches("Stop hello?").count(),
            1,
            "{cols}x{rows}: the question stands more than once:\n{drawn}"
        );
        bots_tui::layout::chat::card_drawn(&mut state);
        assert_eq!(
            state.timelines.stop_asks.as_deref(),
            Some("hello"),
            "{cols}x{rows}: the visible question was disarmed"
        );
        state.footer_unseen = false;
        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert!(
            effects.iter().any(|effect| matches!(
                effect,
                Effect::ChatStop
                    | Effect::Verb {
                        verb: Verb::Stop,
                        ..
                    }
            )),
            "{cols}x{rows}: the visible question did not stop: {effects:?}"
        );
    }
}

/// The fixed row names the reported command on the row directly above the input rule, and a
/// click there still opens the run's steps.
#[test]
fn the_row_above_the_input_names_the_running_command() {
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16)] {
        let mut state = run_at_work(cols, rows);
        report_command(&mut state);
        let frame = draw_frame(&state, cols, rows);
        let rule = top_rule(&frame);
        let working = working_row_of(&frame, rule);
        assert!(
            frame[working].contains("npm run build"),
            "{cols}x{rows}:\n{}",
            frame.join("\n")
        );
        let look = bots_tui::style::Theme::new(&bots_tui::Options::default()).look();
        let hit = talk_hit_at(
            &state,
            &look,
            body_rect(&state),
            2,
            u16::try_from(working).expect("the row fits the terminal"),
        );
        assert_eq!(hit, Some(TalkHit::Steps(None)), "{cols}x{rows}");
    }
}

/// A run at work that no send from this app started still gets the row above the input, and the
/// transcript draws no second head row for it: one working line names the run and its steps
/// still stand in the talk, at both required sizes.
#[test]
fn a_run_at_work_without_a_send_draws_one_line_and_no_head_row() {
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16)] {
        let state = run_nobody_sent(cols, rows);
        let frame = draw_frame(&state, cols, rows);
        let rule = top_rule(&frame);
        let working = working_row_of(&frame, rule);
        assert!(
            frame[working].contains("Running npm run build"),
            "{cols}x{rows}:\n{}",
            frame.join("\n")
        );
        // The transcript draws no head row for the same run, and its steps still stand in it.
        let items = page_items(&state);
        let run_at = items
            .iter()
            .position(
                |item| matches!(item, PageItem::Run(run) if run.run_id.as_deref() == Some(RUN)),
            )
            .unwrap_or_else(|| panic!("{cols}x{rows}: the run at work is not on the page"));
        let lines = chat_lines(&state, chat_width(&state));
        assert!(
            !lines
                .iter()
                .any(|line| matches!(line, ChatLine::Event(at, 0) if *at == run_at)),
            "{cols}x{rows}: the transcript draws a second head row for the run"
        );
        assert!(
            lines
                .iter()
                .any(|line| matches!(line, ChatLine::Event(at, row) if *at == run_at && *row > 0)),
            "{cols}x{rows}: the run's steps no longer stand in the transcript"
        );
    }
}

/// A click on the key at the right edge of the working row opens the run's steps, for a run no
/// send from this app started too, at both required sizes.
#[test]
fn a_click_on_the_working_rows_key_opens_the_steps() {
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16)] {
        let mut state = run_nobody_sent(cols, rows);
        state.mouse = true;
        let frame = draw_frame(&state, cols, rows);
        let rule = top_rule(&frame);
        let working = working_row_of(&frame, rule);
        let byte = frame[working].find("Ctrl+T").unwrap_or_else(|| {
            panic!(
                "{cols}x{rows}: no key on the working row:\n{}",
                frame.join("\n")
            )
        });
        let column = u16::try_from(UnicodeWidthStr::width(&frame[working][..byte]))
            .expect("the key fits the terminal");
        update(
            &mut state,
            Msg::Click {
                column,
                row: u16::try_from(working).expect("the row fits the terminal"),
            },
        );
        assert!(
            state.live.is_some(),
            "{cols}x{rows}: the click on the key opened no steps"
        );
    }
}

/// A scrolled reader keeps the same turn rows when the fixed working row appears and disappears.
#[test]
fn a_scrolled_window_keeps_its_turns_when_a_send_starts_and_returns() {
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16)] {
        let mut state = base(cols, rows);
        no_question(&mut state);
        land_chat(&mut state, "chat-transcript.json");
        fill_transcript(&mut state, 30);
        state.chat_view.scroll_from_bottom = 20;
        let before = held_turns(&state);
        assert!(before.len() > 6, "{cols}x{rows}: {before:#?}");
        // The send goes out and comes back through `update`, which holds the window: the sent line
        // adds rows at the end, and its going takes them away again.
        state.chat_view.mode = ChatMode::Typing;
        state.chat_view.draft = "next".to_string();
        state.chat_view.caret = 4;
        update(&mut state, Msg::Key(Key::Enter));
        assert!(state.chat_view.sending.is_some(), "{cols}x{rows}");
        // The working row, its blank and the blank above the input take their rows from the foot,
        // so the window opens on the same line.
        let during = held_turns(&state);
        assert!(
            before.starts_with(&during) && before.len() - during.len() <= 3,
            "{cols}x{rows}: the send start moved the reader"
        );
        update(
            &mut state,
            Msg::ChatSent {
                bot: hello(),
                conversation: None,
                text: "next".to_string(),
                outcome: Ok(ChatOk {
                    code: 0,
                    warning: None,
                }),
            },
        );
        assert!(state.chat_view.sending.is_none(), "{cols}x{rows}");
        assert_eq!(
            held_turns(&state),
            before,
            "{cols}x{rows}: the send return moved the reader"
        );
    }
}

/// The working row stays above the input while the transcript scrolls, and a scrolled reader
/// keeps the same transcript anchor when the run leaves and returns.
#[test]
fn the_working_line_no_longer_scrolls_with_the_transcript() {
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16)] {
        let mut state = run_at_work(cols, rows);
        report_command(&mut state);
        fill_transcript(&mut state, 30);
        state.chat_view.scroll_from_bottom = 4;
        let before = draw_frame(&state, cols, rows);
        let rule = top_rule(&before);
        let working = working_row_of(&before, rule);
        assert!(before[working].contains("npm run build"), "{before:#?}");
        update(&mut state, Msg::Key(Key::PageUp));
        let scrolled = draw_frame(&state, cols, rows);
        assert_eq!(top_rule(&scrolled), rule, "{cols}x{rows}");
        assert!(
            scrolled[working].contains("npm run build"),
            "{cols}x{rows}:\n{}",
            scrolled.join("\n")
        );
        assert_ne!(before[..working], scrolled[..working], "{cols}x{rows}");
        let anchor_row = (0..working)
            .rev()
            .find(|row| scrolled[*row].contains("transcript line"))
            .expect("a transcript row is visible");
        let anchor = scrolled[anchor_row].clone();
        land_run(&mut state, None);
        let ended = draw_frame(&state, cols, rows);
        assert_eq!(top_rule(&ended), rule, "{cols}x{rows}");
        assert_eq!(
            ended[anchor_row],
            anchor,
            "{cols}x{rows}:\n{}",
            ended.join("\n")
        );
        land_run(&mut state, Some("working"));
        let restarted = draw_frame(&state, cols, rows);
        assert_eq!(top_rule(&restarted), rule, "{cols}x{rows}");
        assert_eq!(
            restarted[anchor_row],
            anchor,
            "{cols}x{rows}:\n{}",
            restarted.join("\n")
        );
        assert!(
            restarted[working].contains("npm run build"),
            "{restarted:#?}"
        );
    }
}

/// The queued block keeps the operator's line on its own row and says on the next what becomes of it
/// and which key takes it back. A narrow row keeps the key and drops the rest.
#[test]
fn the_queued_row_names_its_key() {
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16), (24u16, 24u16)] {
        let mut state = run_at_work(cols, rows);
        for c in "next".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        update(&mut state, Msg::Key(Key::Enter));
        assert!(state.chat_view.queued.is_some(), "{cols}x{rows}");
        let frame = draw_frame(&state, cols, rows);
        let at = frame
            .iter()
            .position(|row| row.trim_end() == " Queued: next")
            .unwrap_or_else(|| panic!("{cols}x{rows}:\n{}", frame.join("\n")));
        let becomes = frame[at + 1].trim_end();
        if cols == 24 {
            assert!(becomes.starts_with(" \u{21b3} Option+Up"), "{becomes}");
        } else {
            assert_eq!(
                becomes, " \u{21b3} Sends when this reply is in \u{b7} Option+Up takes it back",
                "{cols}x{rows}"
            );
        }
    }
}

/// One blank row parts the working line from the last step or turn above it, and one blank row
/// of air parts it from the input's upper rule, at both approved sizes.
#[test]
fn one_blank_stands_above_the_working_line() {
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16)] {
        let mut state = run_at_work(cols, rows);
        fill_transcript(&mut state, 30);
        report_command(&mut state);
        let frame = draw_frame(&state, cols, rows);
        let rule = top_rule(&frame);
        let working = working_row_of(&frame, rule);
        assert!(
            frame[working].contains("npm run build"),
            "{cols}x{rows}: the working line stands above the input:\n{}",
            frame.join("\n")
        );
        assert_eq!(
            working + 2,
            rule,
            "{cols}x{rows}: the working line is not one blank under the input's rule:\n{}",
            frame.join("\n")
        );
        assert_eq!(
            inner(&frame[working - 1]),
            "",
            "{cols}x{rows}: no blank row stands over the working line:\n{}",
            frame.join("\n")
        );
        assert!(
            !inner(&frame[working - 2]).is_empty(),
            "{cols}x{rows}: two blanks stand over the working line:\n{}",
            frame.join("\n")
        );
        assert_eq!(
            bots_tui::layout::chat::working_line_rows(&state),
            2,
            "{cols}x{rows}: the working line counts its row and the blank over it"
        );
    }
}

/// A folded question keeps its own row on a transcript longer than the window, without covering
/// any transcript row, at every required size.
#[test]
fn a_folded_permission_keeps_its_row_on_a_full_conversation() {
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16), (60u16, 24u16)] {
        let mut state = base(cols, rows);
        land_chat(&mut state, "chat-transcript.json");
        fill_transcript(&mut state, 40);
        assert!(
            chat_lines(&state, chat_width(&state)).len() > chat_window_rows(&state),
            "{cols}x{rows}: the transcript does not fill the window"
        );
        let frame = draw_frame(&state, cols, rows);
        let rule = top_rule(&frame);
        assert!(
            frame[rule - 1].trim().is_empty(),
            "{cols}x{rows}: the blank over the input rule:\n{}",
            frame.join("\n")
        );
        let hint = rule - 2;
        assert!(
            frame[hint].contains("Ctrl+]"),
            "{cols}x{rows}:\n{}",
            frame.join("\n")
        );
        let covered = transcript_rows(&state, body_rect(&state))
            .into_iter()
            .any(|(row, _)| row == u16::try_from(hint).expect("the row fits"));
        assert!(!covered, "{cols}x{rows}: the hint covers a transcript row");
    }
}

/// One thought, two reads and one command count 4 steps while a line waits: the queued block stands
/// two rows above and adds none. The wide row names the tokens out and the count, the narrow one
/// gives the count up.
#[test]
fn the_working_line_counts_tokens_and_steps_beside_a_queued_line() {
    for (cols, rows, counted) in [(120u16, 40u16, true), (80, 24, false)] {
        let mut state = run_at_work(cols, rows);
        let read = |id: &str| {
            json!({"at": BEGAN_AT, "type": "tool", "id": id, "kind": "read", "state": "ok",
                "title": format!("src/{id}.rs")})
        };
        land_steps(
            &mut state,
            vec![
                read("one"),
                read("two"),
                json!({"at": BEGAN_AT, "type": "usage", "id": "u", "out": 238, "scope": "step"}),
            ],
        );
        for c in "next".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        update(&mut state, Msg::Key(Key::Enter));
        let frame = draw_frame(&state, cols, rows);
        let queued = frame
            .iter()
            .position(|row| row.trim_end() == " Queued: next")
            .unwrap_or_else(|| panic!("{cols}x{rows}:\n{}", frame.join("\n")));
        let working = working_row_of(&frame, top_rule(&frame));
        let line = frame[working].trim_end();
        assert!(queued < working, "{cols}x{rows}: {frame:#?}");
        assert!(line.starts_with(" \u{273b} "), "{line}");
        assert!(line.contains("\u{2193} 238 tokens"), "{line}");
        assert_eq!(line.contains("4 steps"), counted, "{line}");
        assert!(line.contains("Ctrl+T"), "{line}");
    }
}
