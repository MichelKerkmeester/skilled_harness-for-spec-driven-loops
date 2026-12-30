// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Ended Run Tests
// ───────────────────────────────────────────────────────────────────

//! A finished run stays readable on the conversation page: its work stands in the order it
//! happened once the run ended and its held steps were read back, cut output and the rows above
//! the window keep their one wording each, and opening a long page reads the steps of the runs
//! near the window only.

use super::support::*;

use bots_tui::ids::Surface;
use bots_tui::keys::Key;
use bots_tui::layout::chat::kept::NO_STEP;
use bots_tui::layout::chat::{chat_lines, chat_width, chat_window_rows, ChatLine};
use bots_tui::model::{
    Message, Role, RunEntry, StepCut, StepRecord, TimelineEntry, TimelinePayload, Transcript,
};
use bots_tui::state::{Effect, FollowEnd, Msg, Payload, Read, State, RUNS_KEPT};
use bots_tui::update::update;

/// The run these tests follow, dispatched after the conversation's questions.
const RUN: &str = "20261125T210204Z-00000000";

/// The run at work when the followed run ends, started earlier and still running, so the follow
/// turns to it and the ended run's steps are read back through the bots command.
const NEXT: &str = "20261125T203000Z-00000009";

/// The words of the followed run's work, in the order they happened: a thought, two commands,
/// an edit and the answer.
const THOUGHT: &str = "plan the notes";
const COMMAND_ONE: &str = "make docs";
const COMMAND_TWO: &str = "make check";
const OUTPUT_ONE: &str = "docs built";
const OUTPUT_TWO: &str = "checks passed";
const EDIT: &str = "src/notes.rs";
const ANSWER: &str = "The notes are ready.";

/// The sentence the two commands fold into on the page.
const SENTENCE: &str = "Ran 2 shell commands";

/// One run of the page's timeline, dispatched at this instant in this state word.
fn run(at: &str, id: &str, word: &str) -> TimelineEntry {
    TimelineEntry::Run(RunEntry {
        at: at.to_string(),
        run_id: Some(id.to_string()),
        state: word.to_string(),
        ..RunEntry::default()
    })
}

/// One finished run of a long page, with the detail row the read carries under its head.
fn detailed_run(at: &str, id: &str) -> TimelineEntry {
    TimelineEntry::Run(RunEntry {
        at: at.to_string(),
        run_id: Some(id.to_string()),
        state: "done".to_string(),
        trigger: Some("chat".to_string()),
        detail: Some("last event assistant, 2.0 KB".to_string()),
        ..RunEntry::default()
    })
}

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

/// One command record whose output went over the stored limit: the store kept the first lines
/// and cut the rest, with the count of what was cut known.
fn cut_command() -> StepRecord {
    StepRecord {
        seq: 1,
        record: "tool".to_string(),
        kind: Some("command".to_string()),
        name: Some("Bash".to_string()),
        title: Some("make report".to_string()),
        state: Some("ok".to_string()),
        output: Some("line one\nline two".to_string()),
        cut: Some(StepCut {
            at: 2,
            lines: 40,
            chars: 900,
            ..StepCut::default()
        }),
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

/// The five records of the followed run's work, in the order they happened.
fn work() -> Vec<StepRecord> {
    vec![
        thinking(1, THOUGHT),
        command(2, COMMAND_ONE, OUTPUT_ONE),
        command(3, COMMAND_TWO, OUTPUT_TWO),
        edit(4, EDIT),
        say(5, ANSWER),
    ]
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

/// Asserts these words stand once each on the page, in this order. The window is drawn tall enough
/// to hold the whole page, so a row that scrolled above a short window is still read.
fn assert_words_once_in_order(state: &State, cols: u16, rows: u16, words: &[&str]) {
    let mut tall = state.clone();
    tall.size.rows = 60;
    let frame = draw_frame(&tall, cols, 60).join("\n");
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

/// One question of the conversation, written a minute after the one before it.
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

/// Lands the shown bot's timeline as the newest `show` read's reply and returns the effects the
/// landing issued, so a case can read the reads the app asked for.
fn show_effects(state: &mut State, entries: Vec<TimelineEntry>) -> Vec<Effect> {
    state.timelines.generation += 1;
    let generation = state.timelines.generation;
    update(
        state,
        Msg::Shown {
            bot: hello(),
            generation,
            outcome: Ok(Read {
                payload: Payload::Timeline(TimelinePayload {
                    entries,
                    ..TimelinePayload::default()
                }),
                warning: None,
            }),
        },
    )
}

/// A run with a thought, two commands, an edit and an answer ends, and its work stands on the
/// page in that order and once each when its held steps are read back. Driven as the app drives
/// it: first the run at work with its live steps, then the read that says it ended, then the
/// read of its held steps, at the common size and at a large one. Folded, the two commands stand
/// as one sentence between the thought and the edit; opened, each command's own line and its
/// output stand once each, in the order they ran.
#[test]
fn an_ended_run_read_back_keeps_its_work_in_order_once() {
    for (cols, rows) in [(80u16, 24u16), (120, 40)] {
        let mut state = base(cols, rows);
        no_question(&mut state);
        land(
            &mut state,
            Surface::Chat,
            Payload::Chat(transcript_of(vec![question(0)])),
        );
        // The run at work: the page read names it, the follow starts, and its live steps land.
        let effects = show_effects(
            &mut state,
            vec![run("2026-11-25T21:02:04.000Z", RUN, "working")],
        );
        assert!(
            effects
                .iter()
                .any(|effect| matches!(effect, Effect::Follow { .. })),
            "{cols}x{rows}: the follow did not start: {effects:?}"
        );
        for record in work() {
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
        assert_eq!(
            state.steps.steps.len(),
            5,
            "{cols}x{rows}: the live steps did not land"
        );
        // The read that says it ended: the page read names the run done and another run at
        // work. The follow turns to that run before the ended run's own end landed, so nothing
        // of the ended run is held yet and the app reads its steps back through the bots
        // command.
        let effects = show_effects(
            &mut state,
            vec![
                run("2026-11-25T21:02:04.000Z", RUN, "done"),
                run("2026-11-25T20:30:00.000Z", NEXT, "working"),
            ],
        );
        assert_eq!(
            state.steps.run_id.as_deref(),
            Some(NEXT),
            "{cols}x{rows}: the follow did not turn: {effects:?}"
        );
        // The read of its held steps, as the app asked for it.
        let (id, run_id) = effects
            .iter()
            .find_map(|effect| match effect {
                Effect::FetchRunSteps { id, run_id, .. } if run_id.as_str() == RUN => {
                    Some((*id, run_id.clone()))
                }
                _ => None,
            })
            .unwrap_or_else(|| {
                panic!("{cols}x{rows}: the app asked for no read of the ended run: {effects:?}")
            });
        update(
            &mut state,
            Msg::KeptSteps {
                id,
                run_id: run_id.clone(),
                records: work(),
                unread: 0,
            },
        );
        update(
            &mut state,
            Msg::KeptEnded {
                id,
                run_id,
                end: FollowEnd::Ended,
            },
        );
        // The answer lands as the bot's reply.
        land(
            &mut state,
            Surface::Chat,
            Payload::Chat(transcript_of(vec![question(0), reply(RUN, ANSWER)])),
        );
        // The kept rows stand in step order, each step once; the said word that equals the
        // reply is not drawn a second time.
        assert_kept_steps_in_order(&state, cols, rows, "folded", &[0, 1, 2, 3]);
        // The folded page: the thought, one sentence that counts the two commands, the edit and
        // the answer stand once each, in the order they happened, and no command's title stands
        // outside the fold.
        assert_words_once_in_order(&state, cols, rows, &[THOUGHT, SENTENCE, EDIT, ANSWER]);
        let frame = draw_frame(&state, cols, rows).join("\n");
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

/// Output over the stored limit and the rows above the window each draw their one wording on
/// the page: a kept command whose output was cut at the stored limit stands folded as its own
/// line, and once its call is open its output draws under that line and says so in the one
/// wording for cut text, while a window scrolled up counts the rows above it in the one wording
/// for rows above, at the common size and at a large one.
#[test]
fn an_ended_run_draws_cut_output_and_rows_above_in_one_wording_each() {
    for (cols, rows) in [(80u16, 24u16), (120, 40)] {
        let mut state = base(cols, rows);
        no_question(&mut state);
        // A conversation taller than its window, with the ended run newest on the page.
        let turns: Vec<Message> = (0..30).map(question).collect();
        land(
            &mut state,
            Surface::Chat,
            Payload::Chat(transcript_of(turns)),
        );
        show_effects(
            &mut state,
            vec![run("2026-11-25T21:02:04.000Z", RUN, "done")],
        );
        // The read of the run's held steps: one command whose output was cut at the stored
        // limit.
        let id = state.kept.begin(RUN);
        update(
            &mut state,
            Msg::KeptSteps {
                id,
                run_id: RUN.to_string(),
                records: vec![cut_command()],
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
        // Folded, the one call stands as its own line and its output stays inside the fold.
        let frame = draw_frame(&state, cols, rows).join("\n");
        assert_eq!(
            frame.matches("make report").count(),
            1,
            "{cols}x{rows}: the call does not stand as its own line once:\n{frame}"
        );
        assert_eq!(
            frame.matches("line one").count(),
            0,
            "{cols}x{rows}: the output stands while the call is folded:\n{frame}"
        );
        // The call opens: its title and its output stand once each, the output under its own
        // line, and the cut says so in the one wording for cut text.
        let numbers = command_numbers(&state);
        assert_eq!(
            numbers.len(),
            1,
            "{cols}x{rows}: the one command stands in the store: {numbers:?}"
        );
        open_call(&mut state, numbers[0]);
        let frame = draw_frame(&state, cols, rows).join("\n");
        for word in ["make report", "line one", "line two", "40 lines cut here"] {
            assert_eq!(
                frame.matches(word).count(),
                1,
                "{cols}x{rows}: {word:?} does not stand once once the call is open:\n{frame}"
            );
        }
        // The reader scrolls up, so the window counts the rows above it in the one wording for
        // rows above, once.
        update(&mut state, Msg::Key(Key::Up));
        assert!(
            state.chat_view.scroll_from_bottom > 0,
            "{cols}x{rows}: the window did not scroll"
        );
        let frame = draw_frame(&state, cols, rows).join("\n");
        assert_eq!(
            frame.matches(" lines above").count(),
            1,
            "{cols}x{rows}: the rows above the window do not draw their one wording once:\n{frame}"
        );
    }
}

/// Opening a page of two hundred ended runs reads the steps of the runs near the window only:
/// every read the opening asks for names a run within the window and one page above it, and
/// their number stays within what the near band and the store hold.
#[test]
fn opening_a_page_of_200_ended_runs_asks_only_for_those_near_the_window() {
    for (cols, rows) in [(80u16, 24u16), (120, 40)] {
        let mut state = base(cols, rows);
        no_question(&mut state);
        let entries: Vec<TimelineEntry> = (0..200)
            .map(|n| {
                detailed_run(
                    &format!("2026-11-25T10:{:02}:{:02}.000Z", n / 60, n % 60),
                    &format!("r{n:03}"),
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
        // Every run a read of steps was asked for, draining each read as it ends so the next
        // pass can ask.
        let mut asked: Vec<String> = state.kept.by_run.keys().cloned().collect();
        for _ in 0..400 {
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
        let window = chat_window_rows(&state);
        assert!(
            !asked.is_empty(),
            "{cols}x{rows}: no run near the window was read"
        );
        assert!(
            asked.len() <= RUNS_KEPT,
            "{cols}x{rows}: more runs are asked than the store holds: {asked:?}"
        );
        assert!(
            asked.len() <= 2 * window,
            "{cols}x{rows}: more runs are asked than the near band holds lines: {asked:?}"
        );
        for run_id in &asked {
            let n: usize = run_id[1..].parse().expect("the run id is rNNN");
            assert!(
                n + 2 * window >= 200,
                "{cols}x{rows}: a run far above the window was asked for: {run_id} (of {asked:?})"
            );
        }
    }
}
