// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Tests
// ───────────────────────────────────────────────────────────────────

//! The answer flow, proven from the effects a card gives and the fake CLI's argv log, so no test needs a terminal.
//! An integration test file is a crate root, so each group names its file under `tests/answer_flow/`.

#[path = "answer_flow/batch.rs"]
mod batch;
#[path = "answer_flow/card.rs"]
mod card;
#[path = "answer_flow/click.rs"]
mod click;
mod common;
#[path = "answer_flow/fold.rs"]
mod fold;
#[path = "answer_flow/lock.rs"]
mod lock;
#[path = "answer_flow/no_write.rs"]
mod no_write;
#[path = "answer_flow/quit.rs"]
mod quit;
#[path = "answer_flow/refusal.rs"]
mod refusal;
#[path = "answer_flow/resize.rs"]
mod resize;
#[path = "answer_flow/support.rs"]
mod support;
#[path = "answer_flow/switch.rs"]
mod switch;
#[path = "answer_flow/take_back.rs"]
mod take_back;
#[path = "answer_flow/typing.rs"]
mod typing;
#[path = "answer_flow/writes.rs"]
mod writes;

use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::time::Duration;

use ratatui::backend::TestBackend;
use ratatui::Terminal;

use bots_tui::cli::{answer, chat_transcript, read, Program};
use bots_tui::ids::{BotId, ItemId, Surface};
use bots_tui::model::{ActivityGroup, ActivityRow, StatusPayload, StatusRow};
use bots_tui::screens;
use bots_tui::state::{
    Effect, FailKind, Msg, PaneState, Payload, Read, ReadError, Scope, Size, State,
};
use bots_tui::update::update;
use bots_tui::Options;

/// The generation of the fetch the effects hold for one surface, absent when none is issued.
fn fetch_generation(effects: &[Effect], surface: Surface) -> Option<u64> {
    effects.iter().find_map(|effect| match effect {
        Effect::Fetch {
            surface: issued,
            generation,
            ..
        } if *issued == surface => Some(*generation),
        _ => None,
    })
}

/// A write that passes its deadline names the exact command that re-runs it.
#[test]
fn io_16_f105_a_timed_out_answer_names_the_command_to_re_run() {
    let repo = "/Users/ada/code/the-long-checkout-path-x";
    assert_eq!(repo.len(), 40);
    let id = "20261124T090000Z-0badf00d";
    assert_eq!(id.len(), 25);
    let command = format!("bots answer --scope once --repo {repo} -- {id} approve");
    let program = Program {
        program: PathBuf::from("bash"),
        leading: vec!["-c".to_string(), "sleep 5".to_string(), "bots".to_string()],
        repo: PathBuf::from(repo),
        read_timeout: Duration::from_secs(10),
        answer_timeout: Duration::from_secs(1),
    };
    let cancel = AtomicBool::new(false);
    let error = answer(
        &program,
        &ItemId(id.to_string()),
        "approve",
        Scope::Once,
        &cancel,
    )
    .expect_err("the write passes its deadline");
    assert_eq!(error.kind, FailKind::Timeout);
    assert_eq!(
        error.line,
        "bots-ui: answer timed out after 1s, it may have landed"
    );
    assert_eq!(error.rerun.as_deref(), Some(command.as_str()));
}

/// A read the quit flag stops is reported as cancelled, so the screen never calls a quit a timeout.
#[test]
fn io_16_f030_a_read_cancelled_at_quit_is_not_a_timeout() {
    let program = Program {
        program: PathBuf::from("bash"),
        leading: vec!["-c".to_string(), "sleep 5".to_string(), "bots".to_string()],
        repo: PathBuf::from("/r"),
        read_timeout: Duration::from_secs(10),
        answer_timeout: Duration::from_secs(30),
    };
    let cancel = AtomicBool::new(true);
    let error = read(&program, Surface::Status, &cancel).expect_err("the quit flag stops the read");
    assert_eq!(error.kind, FailKind::Cancelled);
    assert_ne!(error.kind, FailKind::Timeout);
    assert!(error.line.contains("stopped at quit"), "{}", error.line);
}

/// A payload without its envelope key is an error, so the pane never draws an empty list for it.
#[test]
fn io_16_f108_a_payload_without_its_envelope_key_is_an_error() {
    let program = Program {
        program: PathBuf::from("bash"),
        leading: vec![
            "-c".to_string(),
            "printf '{\"version\":1}'".to_string(),
            "bots".to_string(),
        ],
        repo: PathBuf::from("/r"),
        read_timeout: Duration::from_secs(10),
        answer_timeout: Duration::from_secs(30),
    };
    let cancel = AtomicBool::new(false);
    for surface in [
        Surface::Status,
        Surface::Activity,
        Surface::Inbox,
        Surface::Routines,
    ] {
        let error = read(&program, surface, &cancel)
            .expect_err("a payload without its envelope key is an error");
        assert_eq!(error.kind, FailKind::Parse, "{surface:?}: {}", error.line);
    }

    let bot = BotId("hello".to_string());
    let error = chat_transcript(&program, &bot, &cancel)
        .expect_err("a transcript without its messages key is an error");
    assert_eq!(error.kind, FailKind::Parse, "{}", error.line);
    assert!(
        error.line.contains("printed no payload") && error.line.contains("messages"),
        "the missing messages key is the failure, not the conversation: {}",
        error.line
    );

    let with_messages = Program {
        leading: vec![
            "-c".to_string(),
            "printf '{\"version\":1,\"conversationId\":\"hello\",\"messages\":[]}'".to_string(),
            "bots".to_string(),
        ],
        ..program.clone()
    };
    let outcome = chat_transcript(&with_messages, &bot, &cancel)
        .expect("a transcript that carries its messages key parses");
    match outcome.payload {
        Payload::Chat(transcript) => assert!(transcript.messages.is_empty(), "{transcript:?}"),
        other => panic!("expected a chat payload, got {other:?}"),
    }

    let present = Program {
        leading: vec![
            "-c".to_string(),
            "printf '{\"version\":1,\"items\":[]}'".to_string(),
            "bots".to_string(),
        ],
        ..program
    };
    let outcome = read(&present, Surface::Inbox, &cancel).expect("a present empty list parses");
    match outcome.payload {
        Payload::Inbox(items) => assert!(items.is_empty(), "{items:?}"),
        other => panic!("expected an inbox payload, got {other:?}"),
    }
}

/// The first poll reads the status first, so no pane draws another checkout's rows before it lands.
#[test]
fn io_16_f109_the_first_poll_draws_no_foreign_rows() {
    let mut state = State {
        size: Size { cols: 80, rows: 24 },
        checkout: Some("/own".to_string()),
        ..State::default()
    };
    assert!(state.identity_pending());

    let effects = update(&mut state, Msg::Tick { now: 1 });
    assert_eq!(
        effects,
        vec![Effect::Fetch {
            surface: Surface::Status,
            bot: None,
            generation: 1,
        }]
    );

    let effects = update(
        &mut state,
        Msg::Fetched {
            surface: Surface::Status,
            generation: 1,
            outcome: Ok(Read {
                payload: Payload::Status(StatusPayload {
                    rows: vec![
                        StatusRow {
                            kind: "bot".to_string(),
                            identity: "own/hello".to_string(),
                            bot_id: "hello".to_string(),
                            path: Some("/own".to_string()),
                            ..StatusRow::default()
                        },
                        StatusRow {
                            kind: "bot".to_string(),
                            identity: "other/digest".to_string(),
                            bot_id: "digest".to_string(),
                            path: Some("/other".to_string()),
                            ..StatusRow::default()
                        },
                    ],
                    ..StatusPayload::default()
                }),
                warning: None,
            }),
        },
    );
    assert!(!state.identity_pending());
    let activity = fetch_generation(&effects, Surface::Activity)
        .expect("the status read issues the activity read");
    assert!(
        fetch_generation(&effects, Surface::Inbox).is_some(),
        "the status read issues the inbox read"
    );

    update(
        &mut state,
        Msg::Fetched {
            surface: Surface::Activity,
            generation: activity,
            outcome: Ok(Read {
                payload: Payload::Activity(vec![ActivityGroup {
                    id: "needs-you".to_string(),
                    title: "Needs you".to_string(),
                    rows: vec![
                        ActivityRow {
                            identity: "own/hello".to_string(),
                            bot_id: "hello".to_string(),
                            ..ActivityRow::default()
                        },
                        ActivityRow {
                            identity: "other/digest".to_string(),
                            bot_id: "digest".to_string(),
                            ..ActivityRow::default()
                        },
                    ],
                }]),
                warning: None,
            }),
        },
    );

    let mut terminal = Terminal::new(TestBackend::new(80, 24)).expect("the test terminal opens");
    terminal
        .draw(|frame| screens::draw(frame, &state, &Options::default()))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer();
    let rows: Vec<String> = (0..24)
        .map(|y| (0..80).map(|x| buffer[(x, y)].symbol()).collect())
        .collect();
    assert!(rows.iter().any(|row| row.contains("hello")), "{rows:?}");
    assert!(!rows.iter().any(|row| row.contains("digest")), "{rows:?}");
}

/// A failed first status read gives every pane the cause instead of leaving them loading.
#[test]
fn io_16_a_failed_status_read_marks_the_three_waiting_panes() {
    let error = "bots: status --json exited 1: index locked".to_string();
    let mut state = State {
        checkout: Some("/own".to_string()),
        ..State::default()
    };
    state.status.generation = 1;

    update(
        &mut state,
        Msg::Fetched {
            surface: Surface::Status,
            generation: 1,
            outcome: Err(ReadError {
                kind: FailKind::Exit(1),
                line: error.clone(),
            }),
        },
    );

    assert_eq!(state.inbox.error.as_deref(), Some(error.as_str()));
    assert_eq!(state.inbox.pane_state(), PaneState::Error);
    assert_eq!(state.activity.error.as_deref(), Some(error.as_str()));
    assert_eq!(state.activity.pane_state(), PaneState::Error);
    assert_eq!(state.routines.error.as_deref(), Some(error.as_str()));
    assert_eq!(state.routines.pane_state(), PaneState::Error);
}
