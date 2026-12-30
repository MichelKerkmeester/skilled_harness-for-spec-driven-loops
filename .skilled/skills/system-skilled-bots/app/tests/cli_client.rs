// ───────────────────────────────────────────────────────────────────
// MODULE: CLI Client Tests
// ───────────────────────────────────────────────────────────────────

//! The bots CLI client's reads and writes, checked against the fake CLI's argv log.

mod common;

use std::ffi::OsStr;
use std::path::Path;
use std::sync::atomic::AtomicBool;
use std::time::{Duration, Instant};

use ratatui::backend::TestBackend;
use ratatui::style::Color;
use ratatui::Terminal;
use unicode_width::UnicodeWidthStr;

use bots_tui::cli::{
    answer, chat_list, chat_send_in, chat_transcript_in, grants, permissions, read, run_show,
    send_answer, send_verb, send_verb_unbounded, show, take_back, take_permission, Program,
};
use bots_tui::ids::{BotId, ItemId, Surface};
use bots_tui::model::{InboxItem, QuestionFacts, StatusPayload, StatusRow};
use bots_tui::screens;
use bots_tui::state::{
    AnswerCall, FailKind, Payload, Remote, Scope, Size, State, TakeBack, Verb, HOLD_SECONDS,
};
use bots_tui::Options;
use common::fixture::{fixture, Fixture};
use common::frames::load_frame;

/// The one line the fixture logs for a read of this verb.
fn read_line(fx: &Fixture, verb: &str) -> String {
    format!("{verb} --json --repo {}", fx.dir.display())
}

#[test]
fn reads_status() {
    let fx = fixture("reads_status", "ok");
    let cancel = AtomicBool::new(false);
    let outcome = read(&fx.program, Surface::Status, &cancel).expect("the fixture answers a read");
    assert_eq!(fx.logged(), vec![read_line(&fx, "status")]);
    match outcome.payload {
        Payload::Status(payload) => {
            assert_eq!(payload.rows.len(), 7);
            assert_eq!(
                payload.rows.iter().filter(|row| row.kind == "bot").count(),
                4
            );
        }
        other => panic!("expected a status payload, got {other:?}"),
    }
}

#[test]
fn reads_activity() {
    let fx = fixture("reads_activity", "ok");
    let cancel = AtomicBool::new(false);
    let outcome =
        read(&fx.program, Surface::Activity, &cancel).expect("the fixture answers a read");
    assert_eq!(fx.logged(), vec![read_line(&fx, "activity")]);
    match outcome.payload {
        Payload::Activity(groups) => {
            assert_eq!(groups.len(), 7);
            let rows: usize = groups.iter().map(|group| group.rows.len()).sum();
            assert_eq!(rows, 10);
        }
        other => panic!("expected an activity payload, got {other:?}"),
    }
}

#[test]
fn reads_inbox() {
    let fx = fixture("reads_inbox", "ok");
    let cancel = AtomicBool::new(false);
    let outcome = read(&fx.program, Surface::Inbox, &cancel).expect("the fixture answers a read");
    assert_eq!(fx.logged(), vec![read_line(&fx, "inbox")]);
    match outcome.payload {
        Payload::Inbox(items) => assert_eq!(items.len(), 3),
        other => panic!("expected an inbox payload, got {other:?}"),
    }
}

#[test]
fn reads_routines() {
    let fx = fixture("reads_routines", "ok");
    let cancel = AtomicBool::new(false);
    let outcome =
        read(&fx.program, Surface::Routines, &cancel).expect("the fixture answers a read");
    assert_eq!(fx.logged(), vec![read_line(&fx, "routines")]);
    match outcome.payload {
        Payload::Routines(routines) => assert_eq!(routines.len(), 2),
        other => panic!("expected a routines payload, got {other:?}"),
    }
}

#[test]
fn answer_once_and_deny_are_logged() {
    let fx = fixture("answer_once_and_deny_are_logged", "ok");
    let cancel = AtomicBool::new(false);
    let inbox = read(&fx.program, Surface::Inbox, &cancel).expect("the fixture answers a read");
    let id = match inbox.payload {
        Payload::Inbox(items) => items.first().expect("the fixture lists an item").id.clone(),
        other => panic!("expected an inbox payload, got {other:?}"),
    };

    let once = answer(&fx.program, &id, "hold", Scope::Once, &cancel);
    assert!(once.is_ok(), "{once:?}");
    let deny = answer(&fx.program, &id, "deny", Scope::Deny, &cancel);
    assert!(deny.is_ok(), "{deny:?}");

    let repo = fx.dir.display();
    assert_eq!(
        fx.logged(),
        vec![
            format!("inbox --json --repo {repo}"),
            format!("answer --scope once --repo {repo} -- {} hold", id.0),
            format!("answer --scope deny --repo {repo} -- {} deny", id.0),
        ]
    );
}

#[test]
fn non_zero_exit_carries_stderr() {
    let fx = fixture("non_zero_exit_carries_stderr", "fail-status");
    let cancel = AtomicBool::new(false);
    let failed = read(&fx.program, Surface::Status, &cancel);
    let inbox = read(&fx.program, Surface::Inbox, &cancel).expect("the fixture answers a read");

    let repo = fx.dir.display();
    assert_eq!(
        fx.logged(),
        vec![
            format!("status --json --repo {repo}"),
            format!("inbox --json --repo {repo}"),
        ]
    );

    let error = failed.expect_err("the fixture fails a status read");
    assert_eq!(error.kind, FailKind::Exit(1));
    assert_eq!(error.line, "bots: status --json exited 1: index locked");
    match inbox.payload {
        Payload::Inbox(items) => assert_eq!(items.len(), 3),
        other => panic!("expected an inbox payload, got {other:?}"),
    }
}

#[test]
fn empty_scenario_reads_no_rows() {
    let fx = fixture("empty_scenario_reads_no_rows", "empty");
    let cancel = AtomicBool::new(false);
    let status = read(&fx.program, Surface::Status, &cancel).expect("the fixture answers a read");
    let inbox = read(&fx.program, Surface::Inbox, &cancel).expect("the fixture answers a read");

    let repo = fx.dir.display();
    assert_eq!(
        fx.logged(),
        vec![
            format!("status --json --repo {repo}"),
            format!("inbox --json --repo {repo}"),
        ]
    );

    match status.payload {
        Payload::Status(payload) => assert_eq!(payload.rows.len(), 0),
        other => panic!("expected a status payload, got {other:?}"),
    }
    match inbox.payload {
        Payload::Inbox(items) => assert_eq!(items.len(), 0),
        other => panic!("expected an inbox payload, got {other:?}"),
    }
}

/// The pause verb reaches the fake CLI as one write, with the bot after the `--`.
#[test]
fn io_12_verb_sends_pause_with_the_bot_after_the_double_dash() {
    let fx = fixture("io_12_verb_pause", "ok");
    let outcome = send_verb(
        &fx.program,
        Verb::Pause,
        &BotId("digest".to_string()),
        &AtomicBool::new(false),
    );
    assert!(outcome.is_ok(), "{outcome:?}");
    assert_eq!(
        fx.logged(),
        vec![format!("pause --repo {} -- digest", fx.dir.display())]
    );
}

/// A refused verb carries the first stderr line as the failure line.
#[test]
fn io_12_verb_refusal_carries_the_first_stderr_line() {
    let fx = fixture("io_12_verb_refuse", "verb-refuse-bot-disabled");
    let error = send_verb(
        &fx.program,
        Verb::Resume,
        &BotId("digest".to_string()),
        &AtomicBool::new(false),
    )
    .expect_err("the fixture refuses the verb");
    assert_eq!(error.kind, FailKind::Exit(4));
    assert_eq!(error.line, "bots: bot-disabled");
}

/// A run waits past the write deadline, because a bot run lasts as long as its own bound.
#[test]
fn io_12_run_outlives_the_write_deadline() {
    let mut fx = fixture("io_12_run_outlives_the_write_deadline", "run-slow");
    fx.program.answer_timeout = Duration::from_secs(1);
    let started = Instant::now();
    let outcome = send_verb_unbounded(
        &fx.program,
        Verb::Run,
        &BotId("digest".to_string()),
        &AtomicBool::new(false),
    );
    let elapsed = started.elapsed();
    assert!(outcome.is_ok(), "{outcome:?}");
    assert!(elapsed >= Duration::from_secs(2), "{elapsed:?}");
}

/// A pause returns at once, so it stays under the write deadline the worker holds other verbs to.
#[test]
fn io_12_pause_keeps_the_write_deadline() {
    let mut fx = fixture("io_12_pause_keeps_the_write_deadline", "run-slow");
    fx.program.answer_timeout = Duration::from_secs(1);
    let outcome = send_verb(
        &fx.program,
        Verb::Pause,
        &BotId("digest".to_string()),
        &AtomicBool::new(false),
    );
    assert!(outcome.is_ok(), "{outcome:?}");
}

/// The argv every case parses, so the case reads as the command line it names.
fn argv(extra: &[&str]) -> Vec<String> {
    let mut items = vec!["--repo", "/r", "--skilled-tree", "/s"];
    items.extend_from_slice(extra);
    items.iter().map(|item| item.to_string()).collect()
}

/// A state that has seen one resize and one status read that landed.
fn landed_state() -> State {
    let now = 1_795_641_244_000;
    State {
        size: Size { cols: 80, rows: 24 },
        now,
        status: Remote {
            rows: StatusPayload {
                updated_at: Some("2026-11-25T21:13:52.000Z".to_string()),
                rows: vec![StatusRow {
                    kind: "bot".to_string(),
                    ..StatusRow::default()
                }],
                ..StatusPayload::default()
            },
            last_ok_at: Some(now),
            ..Remote::default()
        },
        ..State::default()
    }
}

/// Draws one frame at 80x24 and asserts every cell carries no colour.
fn assert_no_colour(opts: &Options) {
    let state = landed_state();
    let mut terminal = Terminal::new(TestBackend::new(80, 24)).expect("the test terminal opens");
    terminal
        .draw(|frame| screens::draw(frame, &state, opts))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer();
    for y in 0..24 {
        for x in 0..80 {
            let cell = &buffer[(x, y)];
            assert_eq!(cell.fg, Color::Reset, "cell {x},{y} draws a foreground");
            assert_eq!(cell.bg, Color::Reset, "cell {x},{y} draws a background");
        }
    }
}

#[test]
fn ui_28_no_color_and_a_dumb_term_draw_mono() {
    assert!(bots_tui::env_mono(Some(OsStr::new("1")), None));
    assert!(!bots_tui::env_mono(Some(OsStr::new("")), None));
    assert!(bots_tui::env_mono(None, Some(OsStr::new("dumb"))));
    assert!(!bots_tui::env_mono(
        None,
        Some(OsStr::new("xterm-256color"))
    ));
    assert!(!bots_tui::env_mono(None, None));

    let no_color = bots_tui::parse_args(&argv(&[]))
        .expect("the flags parse")
        .with_env_mono(Some(OsStr::new("1")), None);
    assert!(no_color.options().mono);
    assert_no_colour(&no_color.options());

    let dumb = bots_tui::parse_args(&argv(&[]))
        .expect("the flags parse")
        .with_env_mono(None, Some(OsStr::new("dumb")));
    assert!(dumb.options().mono);
    assert_no_colour(&dumb.options());

    let flagged = bots_tui::parse_args(&argv(&["--mono"]))
        .expect("the flags parse")
        .with_env_mono(Some(OsStr::new("")), None);
    assert!(flagged.options().mono);
    assert_no_colour(&flagged.options());
}

#[test]
fn frame_loader_reads_frame_1() {
    let frame = load_frame("Page, the first frame", "80x24");
    assert_eq!(frame.len(), 24);
    // An empty page opens on the start header, which says the bot has no conversation yet, and its
    // footer names the shown bot and the first bot that waits.
    assert!(
        frame[22].starts_with("shop \u{b7} archive") && frame[22].contains("? digest +1 needs you"),
        "{frame:#?}"
    );
    assert_eq!(frame[1].trim_end(), " bots", "{frame:#?}");
    assert_eq!(
        frame[9].trim_end(),
        " archive has no conversation yet. Write a message to start one.",
        "{frame:#?}"
    );
    for line in &frame {
        assert_eq!(line.width(), 80, "{line:?}");
    }

    let tall = load_frame("Page, the first frame", "120x40");
    assert_eq!(tall.len(), 40);
}

/// The conversation list read names one bot and keeps its two conversations in the order printed.
#[test]
fn io_33_chat_list_reads_the_conversations_of_one_bot() {
    let fx = fixture("io_33_chat_list", "ok");
    let outcome = chat_list(
        &fx.program,
        &BotId("hello".to_string()),
        &AtomicBool::new(false),
    )
    .expect("the fixture answers a conversation list");
    assert_eq!(
        fx.logged(),
        vec![format!(
            "chat --list --json --repo {} -- hello",
            fx.dir.display()
        )]
    );
    match outcome.payload {
        Payload::Conversations(list) => {
            assert_eq!(list.len(), 2);
            assert_eq!(list[0].conversation_id, "standup");
        }
        other => panic!("expected a conversation list payload, got {other:?}"),
    }
}

/// A list printed for another bot is an error, so one bot's conversations never land under another.
#[test]
fn io_33_chat_list_for_another_bot_is_an_error() {
    let fx = fixture("io_33_chat_list_other_bot", "ok");
    let error = chat_list(
        &fx.program,
        &BotId("digest".to_string()),
        &AtomicBool::new(false),
    )
    .expect_err("the fixture prints the hello bot");
    assert!(
        error.line.contains("printed bot hello, not digest"),
        "{error:?}"
    );
}

/// A named read names its conversation on the argv and keeps the transcript that conversation printed.
#[test]
fn io_33_a_named_transcript_passes_the_conversation() {
    let fx = fixture("io_33_named_transcript", "ok");
    let outcome = chat_transcript_in(
        &fx.program,
        &BotId("hello".to_string()),
        "standup",
        &AtomicBool::new(false),
    )
    .expect("the fixture answers a named read");
    assert_eq!(
        fx.logged(),
        vec![format!(
            "chat --transcript --json --conversation standup --repo {} -- hello",
            fx.dir.display()
        )]
    );
    match outcome.payload {
        Payload::Chat(transcript) => assert_eq!(transcript.conversation_id, "standup"),
        other => panic!("expected a chat payload, got {other:?}"),
    }
}

/// A named send names its conversation on the argv, so the reply lands in the conversation it was written for.
#[test]
fn io_33_a_named_send_passes_the_conversation() {
    let fx = fixture("io_33_named_send", "ok");
    let outcome = chat_send_in(
        &fx.program,
        &BotId("hello".to_string()),
        Some("standup"),
        "hi",
    );
    assert!(outcome.is_ok(), "{outcome:?}");
    let lines = fx.logged();
    assert!(
        lines
            .iter()
            .any(|line| line.starts_with("chat --message - --conversation standup --repo ")),
        "{lines:?}"
    );
}

/// The board read names no bot and asks for the machine form of this checkout.
#[test]
fn the_list_read_asks_for_the_board_of_the_checkout() {
    let program = Program::production(Path::new("/skilled"), Path::new("/repo"));
    assert_eq!(
        program.list_argv(),
        vec![
            "/skilled/.skilled/bin/bots.cjs",
            "list",
            "--json",
            "--repo",
            "/repo"
        ]
    );
}

/// The timeline read keeps a bot id that starts with a dash after the `--`, so the CLI never reads
/// it as a flag, and asks for answered questions only when told to.
#[test]
fn the_show_read_ends_the_options_before_the_bot() {
    let program = Program::production(Path::new("/skilled"), Path::new("/repo"));
    let bot = BotId("-all".to_string());
    let plain = program.show_argv(&bot, false);
    assert_eq!(plain[plain.len() - 2..], ["--", "-all"]);
    assert!(!plain.iter().any(|word| word == "--answered"));
    let answered = program.show_argv(&bot, true);
    let ends = answered.iter().position(|word| word == "--").unwrap_or(0);
    let flag = answered
        .iter()
        .position(|word| word == "--answered")
        .unwrap_or(usize::MAX);
    assert!(flag < ends, "{answered:?}");
}

/// The grants read and the run detail read go out as the CLI takes them, and the run detail names
/// the run it was asked for. The words that take a permission back while the screen closes and the
/// ones of the run detail put the id after the `--`, so an id is never read as a flag.
#[test]
fn a_grant_and_a_run_id_stand_after_the_double_dash() {
    let fx = fixture("grants_and_runs", "ok");
    let cancel = AtomicBool::new(false);
    let listed = grants(&fx.program, &cancel).expect("the fixture lists the grants");
    assert_eq!(listed.payload, Payload::Grants(Vec::new()));
    let shown = run_show(&fx.program, "-r1", &cancel).expect("the fixture shows the run");
    match shown.payload {
        Payload::Run(run) => {
            assert_eq!(run.run_id, "-r1");
            assert_eq!(run.exit.reason, "executor-failed");
            assert_eq!(run.delivery.len(), 1);
        }
        other => panic!("expected a run's detail, got {other:?}"),
    }
    let repo = fx.dir.display();
    assert_eq!(
        fx.logged(),
        vec![
            format!("grants list --json --repo {repo}"),
            format!("runs show --json --repo {repo} -- -r1"),
        ]
    );
    let revoke = fx.program.grant_revoke_argv("-g1");
    assert!(
        revoke.ends_with(&["--".to_string(), "-g1".to_string()]),
        "{revoke:?}"
    );
}

/// A run detail that names another run is refused, so a slow read never fills another run's sheet,
/// and the sample grants list parses into its one grant.
#[test]
fn a_run_detail_for_another_run_is_an_error_and_the_grants_sample_parses() {
    let detail = include_str!("fixtures/payloads/run-show.json");
    let error = bots_tui::cli::parse_run("another", detail).expect_err("another run is refused");
    assert!(
        error.contains("printed run 20261124T205000Z-aa11bb22, not another"),
        "{error}"
    );
    let listed = bots_tui::cli::parse_grants(include_str!("fixtures/payloads/grants.json"))
        .expect("the grants sample parses");
    match listed {
        Payload::Grants(rows) => {
            assert_eq!(rows.len(), 1);
            assert_eq!(rows[0].kind, "send");
        }
        other => panic!("expected the grants, got {other:?}"),
    }
}

/// The one inbox read of the fake CLI under a scenario.
fn inbox_of(fx: &Fixture) -> Vec<InboxItem> {
    let outcome = read(&fx.program, Surface::Inbox, &AtomicBool::new(false))
        .expect("the fixture answers an inbox read");
    match outcome.payload {
        Payload::Inbox(items) => items,
        other => panic!("expected the inbox, got {other:?}"),
    }
}

/// Every field a card draws from reaches the row, the offer and the place it covers included.
#[test]
fn an_inbox_row_carries_what_a_card_reads() {
    let fx = fixture("card_fields", "questions");
    let items = inbox_of(&fx);
    let command = &items[0].facts;
    assert_eq!(command.asks.as_deref(), Some("approval"));
    assert_eq!(command.asked.as_deref(), Some("Delete the build folders?"));
    assert_eq!(
        command
            .args
            .as_ref()
            .and_then(|args| args["command"].as_str()),
        Some("rm -r dist/2025-*")
    );
    assert_eq!(command.command_kinds, Some(vec!["delete".to_string()]));
    let place = command
        .runs_in
        .as_ref()
        .expect("the row says where it runs");
    assert_eq!(place.kind, "copy");
    let offer = command.standing.as_ref().expect("the row holds an offer");
    assert!(offer.offer);
    assert_eq!(offer.max_hours, Some(24));
    assert_eq!(
        command.clash.as_ref().map(|clash| clash.row.as_str()),
        Some("also")
    );

    let posted = &items[1].facts;
    let target = posted
        .standing
        .as_ref()
        .and_then(|offer| offer.target.clone());
    assert_eq!(
        target.map(|target| target.value),
        Some("#releases".to_string())
    );
    let changed = posted.changed_keys.as_deref().unwrap_or_default();
    assert_eq!(changed[0].before, None);

    let proposal = items[2]
        .facts
        .proposal
        .as_ref()
        .expect("a skill is proposed");
    assert_eq!(proposal.placeholder, Some(false));
    assert!(proposal.draft_digest.is_some());
}

/// A row from an older runtime says nothing about itself, so nothing on it can open a yes or a
/// permission.
#[test]
fn a_row_without_the_new_fields_offers_nothing() {
    let fx = fixture("older_row", "ok");
    let facts = inbox_of(&fx)[0].facts.clone();
    assert_eq!(facts, QuestionFacts::default());
    assert!(facts.standing.is_none() && facts.asks.is_none() && facts.masked.is_none());
}

/// An answer names its wait, its place and the draft it was shown, all before the `--`, and one
/// that approves nothing names no scope.
#[test]
fn an_answer_carries_what_it_is_bound_to() {
    let fx = fixture("bound_answer", "ok");
    let mut call = AnswerCall {
        id: ItemId("-i1".to_string()),
        text: "no".to_string(),
        answers: Vec::new(),
        scope: None,
        hold: Some(HOLD_SECONDS),
        target: None,
        shown: None,
    };
    send_answer(&fx.program, &call, &AtomicBool::new(false)).expect("the fixture answers");
    call.scope = Some(Scope::Always(8));
    call.target = Some("channel:#releases".to_string());
    call.shown = Some("9f2c".to_string());
    call.hold = Some(600);
    send_answer(&fx.program, &call, &AtomicBool::new(false)).expect("the fixture answers");
    let repo = fx.dir.display();
    assert_eq!(
        fx.logged(),
        vec![
            format!("answer --hold 10 --repo {repo} -- -i1 no"),
            format!(
                "answer --scope always --expires 8 --target channel:#releases --hold 60 --shown 9f2c --repo {repo} -- -i1 no"
            ),
        ]
    );
}

/// A take back says which of the three things happened, and a print it cannot read is a failure
/// that says the call may have landed.
#[test]
fn a_take_back_says_what_became_of_the_answer() {
    let id = ItemId("i1".to_string());
    for (scenario, expected) in [
        ("ok", TakeBack::Reopened),
        ("take-back-started", TakeBack::AlreadyStarted),
        ("take-back-expired", TakeBack::Expired),
    ] {
        let fx = fixture(&format!("take_back_{scenario}"), scenario);
        let took = take_back(&fx.program, &id, &AtomicBool::new(false));
        assert_eq!(took, Ok(expected), "{scenario}");
        assert_eq!(
            fx.logged(),
            vec![format!(
                "answer --take-back --repo {} -- i1",
                fx.dir.display()
            )]
        );
    }
    let fx = fixture("take_back_mute", "take-back-mute");
    let error = take_back(&fx.program, &id, &AtomicBool::new(false))
        .expect_err("a print without a result is no take back");
    assert_eq!(error.kind, FailKind::Parse);
    assert!(error.rerun.is_some(), "{error:?}");
}

/// The page of permissions reads the ended ones too, and taking one back says which question
/// opened again.
#[test]
fn the_permissions_are_listed_whole_and_taken_back_by_id() {
    let fx = fixture("all_permissions", "revoke-reopens");
    let cancel = AtomicBool::new(false);
    let listed = permissions(&fx.program, &cancel).expect("the fixture lists them");
    match listed.payload {
        Payload::Permissions(rows) => {
            assert_eq!(rows.len(), 2);
            assert_eq!(rows[0].covers.as_deref(), Some("action"));
            assert_eq!((rows[0].uses, rows[0].max_uses), (Some(3), Some(20)));
            assert_eq!(rows[1].ended_because.as_deref(), Some("expired"));
            assert_eq!(
                rows[1].target.as_ref().map(|t| t.place.as_str()),
                Some("channel")
            );
        }
        other => panic!("expected the permissions, got {other:?}"),
    }
    let taken = take_permission(&fx.program, "-g1", &cancel).expect("the fixture revokes");
    assert_eq!(
        taken.reopened,
        Some(ItemId("20261125T211204Z-7c1e9a40".to_string()))
    );
    let repo = fx.dir.display();
    assert_eq!(
        fx.logged(),
        vec![
            format!("grants list --all --json --repo {repo}"),
            format!("grants revoke --json --repo {repo} -- -g1"),
        ]
    );
}

/// The page asks for the answered questions, the run detail carries the measured change and the
/// status fields of this screen read when they are printed and stay empty when they are not.
#[test]
fn answered_rows_the_change_and_the_small_fields_are_read() {
    let fx = fixture("small_fields", "ok");
    let cancel = AtomicBool::new(false);
    let bot = BotId("hello".to_string());
    show(&fx.program, &bot, &cancel).expect("the fixture shows the bot");
    assert!(
        fx.logged()[0].starts_with("show --json --answered --repo "),
        "{:?}",
        fx.logged()
    );
    let shown = run_show(&fx.program, "r1", &cancel).expect("the fixture shows the run");
    match shown.payload {
        Payload::Run(run) => {
            let change = run.change.expect("the sample measured a change");
            assert_eq!((change.state.as_str(), change.added), ("read", Some(14)));
            assert!(change.files[0].top);
        }
        other => panic!("expected a run's detail, got {other:?}"),
    }
    let status: StatusPayload = serde_json::from_str(
        r##"{"rows":[{"kind":"bot","resumePending":true},{"kind":"bot"}],
            "checkout":{"waitingElsewhere":[{"identity":"a/b","waiting":1,"checkout":"/code/shop"}]}}"##,
    )
    .expect("the status parses");
    assert!(status.rows[0].resume_pending && !status.rows[1].resume_pending);
    let elsewhere = status
        .checkout
        .expect("the payload names a checkout")
        .waiting_elsewhere;
    assert_eq!(elsewhere[0].checkout.as_deref(), Some("/code/shop"));
}

/// A run's detail measures the changed files, so it outlasts the limit the other reads are held to.
#[test]
fn a_run_detail_outlasts_the_limit_of_the_other_reads() {
    let mut fx = fixture("slow_detail", "slow");
    fx.program.read_timeout = Duration::from_secs(1);
    let shown = run_show(&fx.program, "r1", &AtomicBool::new(false));
    assert!(shown.is_ok(), "{shown:?}");
}
