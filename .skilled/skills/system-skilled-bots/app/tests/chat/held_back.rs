// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Held-Back Values Tests
// ───────────────────────────────────────────────────────────────────

//! A value the runtime held back reaches no row of the conversation page, over the whole way
//! from the run to the screen: the steps of one finished run come from the fixture the
//! runtime's own follow test holds byte for byte, parsed line by line the way the app parses a
//! follow's output, and at both sizes, folded and opened, the masked mark stands where the
//! output stands and the raw value stands in no row.

use super::support::*;

use bots_tui::ids::Surface;
use bots_tui::model::{
    Message, Role, RunEntry, StepRecord, TimelineEntry, TimelinePayload, Transcript,
};
use bots_tui::state::{FollowEnd, Msg, Payload};
use bots_tui::update::update;

/// The run these tests follow, as the fixture's own run record names it.
const RUN: &str = "run-1";

/// When the run was dispatched, as the fixture's records are stamped.
const AT: &str = "2026-12-22T10:00:00.000Z";

/// The invented value the run held back, repeated here so the test can prove it stands in no
/// row. An invented word no key shape matches.
const VALUE: &str = "invented-value-1237";

/// The mark the runtime wrote where the value stood.
const MARK: &str = "[redacted: demo-token]";

/// The output row's words once the value in them was held back.
const OUTPUT_MARK: &str = "token=[redacted: demo-token]";

/// The fixture's steps, parsed line by line with the same read the app gives a follow's
/// output, so the page draws what the runtime really printed.
fn fixture_records() -> Vec<StepRecord> {
    let path = payload_path("steps-held-back.jsonl");
    let text = std::fs::read_to_string(&path)
        .unwrap_or_else(|error| panic!("{path} did not read: {error}"));
    // The fixture must hold the mark and not the value, so an empty or unmasked file fails
    // here rather than passing silently later.
    assert!(text.contains(MARK), "{path} holds no mark: {text:?}");
    assert!(!text.contains(VALUE), "{path} holds the raw value");
    text.lines()
        .map(|line| {
            serde_json::from_str::<StepRecord>(line)
                .unwrap_or_else(|error| panic!("{line}: {error}"))
        })
        .collect()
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

/// One run of the page's timeline, dispatched at this instant in this state word.
fn run(at: &str, id: &str, word: &str) -> TimelineEntry {
    TimelineEntry::Run(RunEntry {
        at: at.to_string(),
        run_id: Some(id.to_string()),
        state: word.to_string(),
        ..RunEntry::default()
    })
}

/// A value the runtime held back reaches no row, over the whole way from the run to the page:
/// the finished run's steps come from the fixture, and at both sizes, folded and opened, the
/// mark stands where the output stands and the value stands in no row.
#[test]
fn a_held_back_value_reaches_no_row_from_the_run_to_the_page() {
    let records = fixture_records();
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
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
                entries: vec![run(AT, RUN, "done")],
                ..TimelinePayload::default()
            }),
        );
        // The read of the finished run's held steps, as the app lands it once the follow has
        // turned to another run.
        let id = state.kept.begin(RUN);
        update(
            &mut state,
            Msg::KeptSteps {
                id,
                run_id: RUN.to_string(),
                records: records.clone(),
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
        // Folded: the thought, the call's own line and the edit's changed lines stand with
        // their marks, the output stays inside the fold, and the value stands in no row.
        let frame = draw_frame(&state, cols, rows);
        assert!(
            frame.iter().any(|row| row.contains(MARK)),
            "{cols}x{rows}: no marked row stands folded: {frame:#?}"
        );
        assert!(
            !frame.iter().any(|row| row.contains("token=")),
            "{cols}x{rows}: the output stands folded: {frame:#?}"
        );
        assert!(
            !frame.iter().any(|row| row.contains(VALUE)),
            "{cols}x{rows}: the value stands folded: {frame:#?}"
        );
        // Opened: the output stands with its mark and its clean line beside it, and still the
        // value stands in no row.
        let number = state
            .steps_of(RUN)
            .and_then(|store| {
                store
                    .steps
                    .iter()
                    .find(|step| step.record.kind.as_deref() == Some("command"))
            })
            .map(|step| step.number)
            .expect("the command stands in the store");
        state
            .kept
            .by_run
            .get_mut(RUN)
            .expect("the run's steps are held")
            .store
            .toggle_tool_open(RUN, number);
        let frame = draw_frame(&state, cols, rows);
        assert!(
            frame.iter().any(|row| row.contains(OUTPUT_MARK)),
            "{cols}x{rows}: the opened output draws no mark: {frame:#?}"
        );
        assert!(
            frame.iter().any(|row| row.contains("mode=quiet")),
            "{cols}x{rows}: the clean line of the output does not stand: {frame:#?}"
        );
        assert!(
            !frame.iter().any(|row| row.contains(VALUE)),
            "{cols}x{rows}: the value stands opened: {frame:#?}"
        );
    }
}
