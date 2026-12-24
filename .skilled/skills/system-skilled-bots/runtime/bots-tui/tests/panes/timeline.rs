// ───────────────────────────────────────────────────────────────────
// MODULE: Timeline Records
// ───────────────────────────────────────────────────────────────────

//! A run's detail opened from the page's runs, the health and settings sheets over the page, and
//! the page's expired questions folded into one group, each drawn whole at the sizes the layout
//! must hold.

use bots_tui::components::timeline_event::expired_line;
use bots_tui::ids::{BotId, ItemId, Surface};
use bots_tui::keys::Key;
use bots_tui::layout::chat::block::block_rows;
use bots_tui::layout::chat::{card_drawn, chat_width, chat_window, chat_window_rows, ChatLine};
use bots_tui::model::{
    ItemEntry, ItemState, KeptTree, Message, Role, RunDelivery, RunDetail, RunEntry, RunExit,
    SinceApproval, StandingGrant, StatusLastRun, StatusRow, TimelineEntry, TimelinePayload,
    Transcript,
};
use bots_tui::state::{
    AnswerOk, ChatOk, ChatQueued, ChatSending, Effect, FileList, FollowEnd, Msg, OverlayView,
    Payload, Read, Scope, Source, State, StatusLine, TakeBack, TranscriptSearch,
};
use bots_tui::style::look::{Look, Tier};
use bots_tui::style::sheet::SHEET;
use bots_tui::update::update;
use bots_tui::Options;

use super::support::*;

/// The three sizes every new element must draw whole at: the common terminal, the short one and
/// the narrowest the side-by-side layout serves.
const SIZES: [(u16, u16); 3] = [(80, 24), (70, 16), (60, 14)];

/// A state at one size showing `hello`'s page, with its transcript landed and this timeline.
fn page_with(cols: u16, rows: u16, entries: Vec<TimelineEntry>) -> State {
    let mut state = base(cols, rows);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land(&mut state, Payload::Chat(chat_fixture()));
    state.timelines.generation += 1;
    let generation = state.timelines.generation;
    update(
        &mut state,
        Msg::Shown {
            bot: BotId("hello".to_string()),
            generation,
            outcome: Ok(Read {
                payload: Payload::Timeline(TimelinePayload {
                    version: 1,
                    bot_id: "hello".to_string(),
                    transcript: "ok".to_string(),
                    runs: "ok".to_string(),
                    items: "ok".to_string(),
                    truncated: false,
                    entries,
                }),
                warning: None,
            }),
        },
    );
    state
}

/// One failed run of `hello`, ten minutes before the fixture instant.
fn failed_run() -> TimelineEntry {
    TimelineEntry::Run(RunEntry {
        at: "2026-11-25T21:04:04.000Z".to_string(),
        run_id: Some("20261125T210404Z-e7d1c0a5".to_string()),
        state: "failed".to_string(),
        reason: Some("timeout".to_string()),
        ..RunEntry::default()
    })
}

/// The detail `runs show --json` prints for the failed run.
fn failed_detail() -> RunDetail {
    RunDetail {
        run_id: "20261125T210404Z-e7d1c0a5".to_string(),
        bot_id: "hello".to_string(),
        source: "schedule".to_string(),
        dispatched_at: "2026-11-25T21:04:04.000Z".to_string(),
        exit: RunExit {
            reason: "timeout".to_string(),
            class: Some("budget".to_string()),
            detail: Some("ran past 30 minutes".to_string()),
            refusal: None,
        },
        duration_minutes: Some(30.0),
        cost_usd: Some(0.0123),
        delivery: vec![RunDelivery {
            channel: "telegram".to_string(),
            target: "ops".to_string(),
            state: "sent".to_string(),
            evidence: None,
        }],
        run_folder: "/state/runs/20261125T210404Z-e7d1c0a5".to_string(),
        worktree: Some(KeptTree {
            path: "/trees/hello-1".to_string(),
            branch: Some("bots/hello-1".to_string()),
            kept_reason: Some("dirty".to_string()),
            diff_stat: Some("2 files changed".to_string()),
        }),
        answer: Some("Partial notes before the timeout.".to_string()),
        ..RunDetail::default()
    }
}

/// `n` questions of `hello` that can no longer be answered, asked after the transcript's last turn
/// so the group stands at the foot of the page: the odd ones the read calls expired, the even ones
/// still open with their time run out on the screen's clock.
fn expired_items(n: usize) -> Vec<TimelineEntry> {
    (0..n)
        .map(|at| {
            TimelineEntry::Item(ItemEntry {
                id: ItemId(format!("x{at:02}")),
                at: format!("2026-11-25T21:05:{:02}.000Z", at % 60),
                question: format!("Old question {at}?"),
                state: if at % 2 == 0 {
                    ItemState::Open
                } else {
                    ItemState::Expired
                },
                expires_at: "2026-11-25T21:10:00.000Z".to_string(),
                ..ItemEntry::default()
            })
        })
        .collect()
}

/// Opens the command menu and types a filter into it.
fn type_in_menu(state: &mut State, filter: &str) {
    press(state, Key::Ctrl('p'));
    for c in filter.chars() {
        press(state, Key::Char(c));
    }
}

/// The run detail opens from the menu entry for the page's run and reads that run, then draws
/// its diagnosis, its fields, its steps and its record on the sheet, and Esc closes it, at every
/// size. The sheet clips at narrow widths by design, so every phrase and the no-cut check are read
/// on a frame wide enough to hold every row whole, and the narrow sizes read the section headings.
#[test]
fn run_detail_opens_from_the_menu_and_draws_reason_times_and_steps() {
    for (cols, rows) in std::iter::once((120, 40)).chain(SIZES) {
        let wide = cols >= 120;
        let mut state = page_with(cols, rows, vec![failed_run()]);
        state.timelines.in_flight = false;
        type_in_menu(&mut state, "detail");
        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert_eq!(
            effects,
            vec![Effect::FetchRun {
                run_id: "20261125T210404Z-e7d1c0a5".to_string()
            }],
            "{cols}x{rows}"
        );
        let waiting_drawn = draw_frame(&state, cols, rows, Options::default());
        let main = bots_tui::layout::frame::body_rect(&state);
        let waiting: String = waiting_drawn
            .iter()
            .map(|row| {
                row.chars()
                    .skip(usize::from(main.x))
                    .take(usize::from(main.width))
                    .collect::<String>()
            })
            .collect::<Vec<_>>()
            .join(" ");
        let waiting_flat = waiting.split_whitespace().collect::<Vec<_>>().join(" ");
        assert!(
            waiting_flat.contains("Reading run 20261125T210404Z-e7d1c0a5."),
            "{cols}x{rows}: the sheet does not say it is reading:\n{waiting}"
        );

        update(
            &mut state,
            Msg::RunShown {
                run_id: "20261125T210404Z-e7d1c0a5".to_string(),
                outcome: Ok(Read {
                    payload: Payload::Run(Box::new(failed_detail())),
                    warning: None,
                }),
            },
        );
        let mut seen = String::new();
        // The sheet pages through its rows, so every row is read by walking it down. Only the
        // page's own columns are kept, and wrapped rows are joined so a phrase reads whole.
        for _ in 0..12 {
            let drawn = draw_frame(&state, cols, rows, Options::default());
            let page: String = drawn
                .iter()
                .map(|row| {
                    row.chars()
                        .skip(usize::from(main.x))
                        .take(usize::from(main.width))
                        .collect::<String>()
                })
                .collect::<Vec<_>>()
                .join(" ");
            seen.push_str(&page);
            seen.push(' ');
            press(&mut state, Key::PageDown);
        }
        let flat = seen.split_whitespace().collect::<Vec<_>>().join(" ");
        if !wide {
            for text in [
                "RUN DETAIL",
                "× failed",
                "WHAT HAPPENED",
                "WHERE TO LOOK",
                "RUN RECORD",
            ] {
                assert!(
                    flat.contains(text),
                    "{cols}x{rows}: the sheet never drew {text:?}:\n{seen}"
                );
            }
        }
        let phrases: &[&str] = if wide {
            &[
                "RUN DETAIL",
                "× failed after 30m · Ran out of time",
                "ran past 30 minutes",
                "Local changes kept",
                "2 files changed",
                "Delivery sent",
                "Telegram / ops",
                "Answer",
                "Partial notes before the timeout.",
                "WHAT HAPPENED",
                "Started on schedule",
                "Sent to ops on telegram",
                "Kept the working tree for inspection",
                "WHERE TO LOOK",
                "Tree",
                "/trees/hello-1",
                "Branch",
                "bots/hello-1",
                "Reason",
                "timeout (budget)",
                "Evidence",
                "RUN RECORD",
                "ID",
                "20261125T210404Z-e7d1c0a5",
                "Duration",
                "30.0 min",
                "Cost",
                "$0.0123",
            ]
        } else {
            &[]
        };
        for text in phrases {
            assert!(
                flat.contains(text),
                "{cols}x{rows}: the sheet never drew {text:?}:\n{seen}"
            );
        }
        if wide {
            assert!(!seen.contains('…'), "{cols}x{rows}: a row was cut:\n{seen}");
        }

        press(&mut state, Key::Esc);
        assert!(
            state.health.is_none(),
            "{cols}x{rows}: Esc left the sheet open"
        );
    }
}

/// A run's menu entry leads with its age and fits the panel: whole where it fits, and else cut
/// after the last whole word that fits and marked with the ellipsis, never mid-word and never run
/// into the panel's edge. The menu's command row still tells which run it is.
#[test]
fn run_detail_entry_names_its_run_and_fits_the_menu() {
    let long_reason = TimelineEntry::Run(RunEntry {
        reason: Some("git push rejected by the remote".to_string()),
        ..match failed_run() {
            TimelineEntry::Run(run) => run,
            _ => unreachable!(),
        }
    });
    let whole = "failed · git push rejected by the remote";
    for cols in [80, 70, 60] {
        let rows = 24;
        let mut state = page_with(cols, rows, vec![long_reason.clone()]);
        type_in_menu(&mut state, "detail");
        let frame = draw_frame(&state, cols, rows, Options::default());
        let row = frame
            .iter()
            .find(|row| row.contains("run 10m ago"))
            .unwrap_or_else(|| {
                panic!("{cols} columns: no run detail entry:\n{}", frame.join("\n"))
            });
        let drawn = row.trim_end();
        assert!(
            frame.iter().any(|row| row.contains("e7d1c0a5")),
            "{cols} columns: the menu does not name the run:\n{}",
            frame.join("\n")
        );
        assert!(
            drawn.ends_with(whole) || drawn.ends_with('…'),
            "{cols} columns: the entry is cut with no ellipsis: {row:?}"
        );
        let shown = &drawn[drawn
            .find("failed")
            .expect("the entry says how the run ended")..];
        assert!(
            cut_on_a_word(whole, shown),
            "{cols} columns: the entry is cut mid-word: {row:?}"
        );
    }
}

/// Whether a drawn detail is the whole detail, or a cut that keeps only whole words before its
/// ellipsis; a detail of one token has no blank to cut at, so any cut of it counts.
fn cut_on_a_word(whole: &str, shown: &str) -> bool {
    if shown == whole {
        return true;
    }
    let Some(kept) = shown.strip_suffix('…') else {
        return false;
    };
    whole.starts_with(kept)
        && !kept.ends_with(' ')
        && (whole[kept.len()..].starts_with(' ') || !whole.contains(' '))
}

/// A run read that fails says so on the sheet rather than drawing an empty run, and a reply for
/// a run the sheet no longer shows is dropped.
#[test]
fn run_detail_says_a_failed_read_and_drops_a_late_reply() {
    let (cols, rows) = (80, 24);
    let mut state = page_with(cols, rows, vec![failed_run()]);
    type_in_menu(&mut state, "detail");
    press(&mut state, Key::Enter);
    update(
        &mut state,
        Msg::RunShown {
            run_id: "20261125T210404Z-e7d1c0a5".to_string(),
            outcome: Err(bots_tui::state::ReadError {
                kind: bots_tui::state::FailKind::Exit(4),
                line: "bots: run-unknown".to_string(),
            }),
        },
    );
    let frame = draw_frame(&state, cols, rows, Options::default()).join("\n");
    assert!(
        frame.contains("The run read failed: bots: run-unknown"),
        "{frame}"
    );

    update(
        &mut state,
        Msg::RunShown {
            run_id: "another-run".to_string(),
            outcome: Ok(Read {
                payload: Payload::Run(Box::new(failed_detail())),
                warning: None,
            }),
        },
    );
    let read = state
        .health
        .as_ref()
        .and_then(|health| health.run.as_ref())
        .expect("the sheet still shows the run");
    assert!(read.detail.is_none(), "a reply for another run landed");
}

/// Thirty questions that can no longer be answered draw as one folded line that counts them, not
/// as thirty cards, at every size; the menu opens the group into its cards and folds it again.
#[test]
fn expired_questions_fold_into_one_group_with_a_count() {
    for (cols, rows) in SIZES {
        let mut state = page_with(cols, rows, expired_items(30));
        let frame = draw_frame(&state, cols, rows, Options::default());
        let groups: Vec<&String> = frame
            .iter()
            .filter(|row| row.contains("30 expired questions"))
            .collect();
        assert_eq!(
            groups.len(),
            1,
            "{cols}x{rows}: the group draws {} times:\n{}",
            groups.len(),
            frame.join("\n")
        );
        assert!(
            !frame.iter().any(|row| row.contains("Old question")),
            "{cols}x{rows}: a folded question drew as a card:\n{}",
            frame.join("\n")
        );

        type_in_menu(&mut state, "expired");
        press(&mut state, Key::Enter);
        assert!(state.timelines.expired_open.contains("hello"));
        let open = draw_frame(&state, cols, rows, Options::default()).join("\n");
        assert!(
            open.contains("Old question 29?"),
            "{cols}x{rows}: the open group shows no card:\n{open}"
        );

        type_in_menu(&mut state, "expired");
        press(&mut state, Key::Enter);
        assert!(state.timelines.expired_open.is_empty());
    }
}

/// An open question whose time runs out while the page is shown joins the group on the next draw:
/// the count rises by one and its card leaves the page, with no new read.
#[test]
fn an_open_question_joins_the_group_when_the_clock_passes_its_expiry() {
    let mut entries = expired_items(2);
    entries.push(TimelineEntry::Item(ItemEntry {
        id: ItemId("soon".to_string()),
        at: "2026-11-25T21:10:00.000Z".to_string(),
        question: "Ship the release?".to_string(),
        state: ItemState::Open,
        expires_at: "2026-11-25T21:20:00.000Z".to_string(),
        ..ItemEntry::default()
    }));
    let mut state = page_with(140, 40, entries);
    let before = draw_frame(&state, 140, 40, Options::default()).join("\n");
    assert!(before.contains("2 expired questions"), "{before}");
    assert!(before.contains("Ship the release?"), "{before}");

    state.now += 10 * 60 * 1000;
    let after = draw_frame(&state, 140, 40, Options::default()).join("\n");
    assert!(after.contains("3 expired questions"), "{after}");
    assert!(!after.contains("Ship the release?"), "{after}");
}

/// A question still open folds into no group, and the parked-question turn of an expired one
/// folds into the group with it, so the page names an expired question once.
#[test]
fn expired_group_leaves_open_questions_and_takes_their_parked_turns() {
    let mut entries = expired_items(2);
    entries.push(TimelineEntry::Item(ItemEntry {
        id: ItemId("live".to_string()),
        at: "2026-11-25T21:10:00.000Z".to_string(),
        question: "Ship the release?".to_string(),
        state: ItemState::Open,
        expires_at: "2099-01-01T00:00:00.000Z".to_string(),
        ..ItemEntry::default()
    }));
    let mut state = page_with(140, 40, entries);
    let mut parked = state.chat.rows.messages[1].clone();
    parked.text = "needs you: Old question 1? (item x01)".to_string();
    parked.run_id = None;
    state.chat.rows.messages.push(parked);
    let frame = draw_frame(&state, 140, 40, Options::default()).join("\n");
    assert!(frame.contains("2 expired questions"), "{frame}");
    assert!(frame.contains("Ship the release?"), "{frame}");
    assert!(!frame.contains("needs you: Old question 1?"), "{frame}");
}

/// A page with two expired and one withdrawn question folds all three into one group whose line
/// counts both kinds, and the `expired` command opens all three as cards again at every size.
#[test]
fn withdrawn_questions_fold_beside_expired_with_both_counts() {
    for (cols, rows) in SIZES {
        let mut entries = expired_items(2);
        entries.push(TimelineEntry::Item(ItemEntry {
            id: ItemId("w1".to_string()),
            at: "2026-11-25T21:11:00.000Z".to_string(),
            question: "Ship the withdrawn release?".to_string(),
            state: ItemState::Withdrawn,
            expires_at: "2026-11-26T21:12:04.000Z".to_string(),
            withdrawn_cause: Some("approval-changed".to_string()),
            ..ItemEntry::default()
        }));
        let mut state = page_with(cols, rows, entries);
        let frame = draw_frame(&state, cols, rows, Options::default());
        let group = frame
            .iter()
            .find(|row| row.contains("2 expired, 1 withdrawn"))
            .unwrap_or_else(|| {
                panic!(
                    "{cols}x{rows}: no both-counts group line:\n{}",
                    frame.join("\n")
                )
            });
        // The page gives the group line the whole terminal width now, so the hint it holds is
        // read from the app's own line function at the width its own layout gives, never from a
        // fixed column boundary.
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let expected: String = expired_line(&look, 2, 1, false, chat_width(&state))
            .spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect();
        assert_eq!(
            group.trim(),
            expected,
            "{cols}x{rows}: the group line draws other than the app fits at this width"
        );
        assert!(
            !group.contains('…'),
            "{cols}x{rows}: the group line was clipped: {group:?}"
        );
        assert!(
            !frame
                .iter()
                .any(|row| row.contains("Ship the withdrawn release?")),
            "{cols}x{rows}: a folded withdrawn question drew as a card:\n{}",
            frame.join("\n")
        );
        assert!(
            !frame.iter().any(|row| row.contains("expired questions")),
            "{cols}x{rows}: the expired-only wording drew beside the withdrawn count:\n{}",
            frame.join("\n")
        );

        type_in_menu(&mut state, "expired");
        press(&mut state, Key::Enter);
        assert!(state.timelines.expired_open.contains("hello"));
        let cards: Vec<String> = bots_tui::state::page_items(&state)
            .iter()
            .filter_map(|item| match item {
                bots_tui::state::PageItem::Card(card) => Some(card.question.clone()),
                _ => None,
            })
            .collect();
        assert_eq!(
            cards.len(),
            3,
            "{cols}x{rows}: the opened group shows {cards:?}"
        );
        for question in [
            "Old question 0?",
            "Old question 1?",
            "Ship the withdrawn release?",
        ] {
            assert!(
                cards.contains(&question.to_string()),
                "{cols}x{rows}: the opened group misses {question:?}: {cards:?}"
            );
        }

        type_in_menu(&mut state, "expired");
        press(&mut state, Key::Enter);
        assert!(state.timelines.expired_open.is_empty());
    }

    let entries = {
        let mut entries = expired_items(2);
        entries.push(TimelineEntry::Item(ItemEntry {
            id: ItemId("w1".to_string()),
            at: "2026-11-25T21:11:00.000Z".to_string(),
            question: "Ship the withdrawn release?".to_string(),
            state: ItemState::Withdrawn,
            expires_at: "2026-11-26T21:12:04.000Z".to_string(),
            withdrawn_cause: Some("approval-changed".to_string()),
            ..ItemEntry::default()
        }));
        entries
    };
    let wide = page_with(140, 40, entries);
    let frame = draw_frame(&wide, 140, 40, Options::default()).join("\n");
    assert!(
        frame.contains("2 expired, 1 withdrawn · Ctrl+P expired shows them"),
        "{frame}"
    );
}

/// The run detail sheet draws the since-approval fact on the run record line with nothing clipped
/// at a wide size; at narrow widths the facts line drops its rightmost pairs by design.
#[test]
fn run_detail_draws_the_success_line_since_approval() {
    let detail = RunDetail {
        since_approval: Some(SinceApproval {
            approved_at: "2026-11-25T20:00:00.000Z".to_string(),
            done: 2,
            failed: 0,
        }),
        ..failed_detail()
    };
    for (cols, rows) in [(140, 40)] {
        let mut state = page_with(cols, rows, vec![failed_run()]);
        state.timelines.in_flight = false;
        type_in_menu(&mut state, "detail");
        press(&mut state, Key::Enter);
        update(
            &mut state,
            Msg::RunShown {
                run_id: "20261125T210404Z-e7d1c0a5".to_string(),
                outcome: Ok(Read {
                    payload: Payload::Run(Box::new(detail.clone())),
                    warning: None,
                }),
            },
        );
        let main = bots_tui::layout::frame::body_rect(&state);
        let mut seen = String::new();
        for _ in 0..12 {
            let drawn = draw_frame(&state, cols, rows, Options::default());
            let page: String = drawn
                .iter()
                .map(|row| {
                    row.chars()
                        .skip(usize::from(main.x))
                        .take(usize::from(main.width))
                        .collect::<String>()
                })
                .collect::<Vec<_>>()
                .join(" ");
            seen.push_str(&page);
            seen.push(' ');
            press(&mut state, Key::PageDown);
        }
        let flat = seen.split_whitespace().collect::<Vec<_>>().join(" ");
        assert!(
            flat.contains("Since approval"),
            "{cols}x{rows}: the sheet never drew Since approval:\n{seen}"
        );
        assert!(
            flat.contains("2 of 2 runs done"),
            "{cols}x{rows}: the sheet never drew the success line:\n{seen}"
        );
        assert!(!seen.contains('…'), "{cols}x{rows}: a row was cut:\n{seen}");
    }
}

/// The run detail sheet at 100 columns leads with the diagnosis before the metadata: the title
/// line draws `RUN DETAIL` first, then the `× failed` row, then the `WHAT HAPPENED`,
/// `WHERE TO LOOK` and `RUN RECORD` sections in that order.
#[test]
fn run_detail_leads_with_the_diagnosis_before_the_sections() {
    let (cols, rows) = (100, 40);
    let mut state = page_with(cols, rows, vec![failed_run()]);
    state.timelines.in_flight = false;
    type_in_menu(&mut state, "detail");
    press(&mut state, Key::Enter);
    update(
        &mut state,
        Msg::RunShown {
            run_id: "20261125T210404Z-e7d1c0a5".to_string(),
            outcome: Ok(Read {
                payload: Payload::Run(Box::new(failed_detail())),
                warning: None,
            }),
        },
    );
    let main = bots_tui::layout::frame::body_rect(&state);
    let mut seen = String::new();
    for _ in 0..12 {
        let drawn = draw_frame(&state, cols, rows, Options::default());
        let page: String = drawn
            .iter()
            .map(|row| {
                row.chars()
                    .skip(usize::from(main.x))
                    .take(usize::from(main.width))
                    .collect::<String>()
            })
            .collect::<Vec<_>>()
            .join(" ");
        seen.push_str(&page);
        seen.push(' ');
        press(&mut state, Key::PageDown);
    }
    let flat = seen.split_whitespace().collect::<Vec<_>>().join(" ");
    let title = flat.find("RUN DETAIL").expect("the title draws RUN DETAIL");
    let diagnosis = flat
        .find("× failed")
        .expect("the diagnosis says that it failed");
    let happened = flat
        .find("WHAT HAPPENED")
        .expect("the WHAT HAPPENED section draws");
    let look = flat
        .find("WHERE TO LOOK")
        .expect("the WHERE TO LOOK section draws");
    let record = flat
        .find("RUN RECORD")
        .expect("the RUN RECORD section draws");
    assert!(
        title < diagnosis && diagnosis < happened && happened < look && look < record,
        "the sheet draws the title, diagnosis, WHAT HAPPENED, WHERE TO LOOK and RUN RECORD in order:\n{flat}"
    );
}

/// The health and the settings sheets take the page's full height: on a tall frame whose page
/// centres the welcome block, no row of the frame draws the block's words while either sheet is
/// open, where a sheet docked to its content leaves the block on show above it.
#[test]
fn health_and_settings_sheets_cover_the_welcome_block() {
    let (cols, rows) = (120, 40);
    let mut state = base(cols, rows);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    // Two bots in the status read, `hello` with a failed last run an hour ago, so the welcome
    // block draws its ready count and its last-run line.
    state.status.rows.rows = vec![
        StatusRow {
            kind: "bot".to_string(),
            bot_id: "hello".to_string(),
            state: "ok".to_string(),
            last_run: Some(StatusLastRun {
                dispatched_at: Some("2026-11-25T20:14:04.000Z".to_string()),
                exit_reason: Some("Upload timed out".to_string()),
                exit_class: Some("environment".to_string()),
                ..StatusLastRun::default()
            }),
            ..StatusRow::default()
        },
        StatusRow {
            kind: "bot".to_string(),
            bot_id: "digest".to_string(),
            state: "ok".to_string(),
            ..StatusRow::default()
        },
    ];
    // An empty conversation lands, so the page centres the welcome block.
    land(
        &mut state,
        Payload::Chat(Transcript {
            version: 1,
            conversation_id: "hello".to_string(),
            messages: Vec::new(),
        }),
    );
    let frame = draw_frame(&state, cols, rows, Options::default());
    for words in ["bots ready", "Last run"] {
        assert!(
            frame.iter().any(|row| row.contains(words)),
            "the fixture draws no {words:?} row:\n{}",
            frame.join("\n")
        );
    }
    // The health sheet, opened with its own key.
    press(&mut state, Key::Alt('e'));
    assert!(state.health.is_some(), "Alt+E opened no sheet");
    let frame = draw_frame(&state, cols, rows, Options::default());
    for row in &frame {
        assert!(
            !row.contains("bots ready") && !row.contains("Last run"),
            "the health sheet left the welcome block on show: {row:?}"
        );
    }
    press(&mut state, Key::Esc);
    assert!(state.health.is_none(), "Esc left the health sheet open");
    // The settings sheet, opened from its menu entry.
    type_in_menu(&mut state, "settings");
    press(&mut state, Key::Enter);
    let open = state.health.as_ref().expect("settings opens the sheet");
    assert!(open.settings, "the menu entry opened no settings sheet");
    let frame = draw_frame(&state, cols, rows, Options::default());
    for row in &frame {
        assert!(
            !row.contains("bots ready") && !row.contains("Last run"),
            "the settings sheet left the welcome block on show: {row:?}"
        );
    }
}

/// The sample timeline the pictures are taken from parses and draws its thirty expired questions
/// as one group at 80x24.
#[test]
fn expired_sample_draws_one_group_of_thirty() {
    let payload: TimelinePayload =
        serde_json::from_str(include_str!("../fixtures/payloads/show-hello-expired.json"))
            .expect("the expired sample parses");
    let state = page_with(80, 24, payload.entries);
    let frame = draw_frame(&state, 80, 24, Options::default()).join("\n");
    assert!(frame.contains("▸ 30 expired questions"), "{frame}");
}

// ───────────────────────────────────────────────────────────────────
// THE STEPS OF THE HELD RUN
// ───────────────────────────────────────────────────────────────────

/// The run the step cases follow.
const RUN: &str = "20261125T210204Z-a1b2c3d4";

/// A run of `hello` that began twelve minutes before the screen's clock, in one state.
fn run_at_work(word: &str) -> RunEntry {
    RunEntry {
        at: "2026-11-25T21:02:04.000Z".to_string(),
        run_id: Some(RUN.to_string()),
        state: word.to_string(),
        trigger: Some("chat".to_string()),
        detail: Some("last event assistant, 2.0 KB".to_string()),
        ..RunEntry::default()
    }
}

/// Lands a read of the page that names this one run and gives what it asked for.
fn land_run(state: &mut State, run: RunEntry) -> Vec<Effect> {
    state.timelines.generation += 1;
    let generation = state.timelines.generation;
    update(
        state,
        Msg::Shown {
            bot: BotId("hello".to_string()),
            generation,
            outcome: Ok(Read {
                payload: Payload::Timeline(TimelinePayload {
                    entries: vec![TimelineEntry::Run(run)],
                    ..TimelinePayload::default()
                }),
                warning: None,
            }),
        },
    )
}

/// Lands these records from the follow that is out, numbered on from the last one read.
fn land_records(state: &mut State, records: &[serde_json::Value]) {
    let from = state.steps.last_seq + 1;
    let records = (from..)
        .zip(records)
        .map(|(seq, record)| {
            let mut record = record.clone();
            record["seq"] = seq.into();
            if record["at"].is_null() {
                record["at"] = "2026-11-25T21:13:23.000Z".into();
            }
            serde_json::from_value(record).expect("a record")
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

fn command(id: &str, title: &str, word: &str) -> serde_json::Value {
    serde_json::json!({"type": "tool", "id": id, "kind": "command", "title": title, "state": word})
}

/// The records of a run that thought, edited, failed a command and runs the next one.
fn five_steps() -> Vec<serde_json::Value> {
    let mut lint = command("c", "npm run lint", "failed");
    lint["exit"] = 1.into();
    vec![
        serde_json::json!({"type": "run", "runId": RUN, "at": "2026-11-25T21:02:04.000Z"}),
        serde_json::json!({"type": "task", "text": "Fix the empty address form"}),
        command("a", "git status", "ok"),
        serde_json::json!({"type": "thinking", "id": "t", "form": "withheld"}),
        serde_json::json!({"type": "thinking", "id": "b", "form": "summary",
            "text": "I will check **how** the lookup client reports a timeout before I change it."}),
        serde_json::json!({"type": "tool", "id": "e", "kind": "edit", "state": "ok",
            "title": "src/checkout/address-form.tsx",
            "files": [{"path": "src/checkout/address-form.tsx", "change": "update",
                "patch": "@@ -1,1 +1,3 @@\n-a\n+b\n+c\n+d\n"}]}),
        lint,
        command("d", "npm run build", "running"),
    ]
}

/// The page of `hello` with one question of the operator, its run at work and that run's steps.
fn watched(cols: u16, rows: u16) -> State {
    let mut state = page_with(cols, rows, Vec::new());
    land(&mut state, Payload::Chat(talk(1, None)));
    land_run(&mut state, run_at_work("working"));
    land_records(&mut state, &five_steps());
    state
}

/// A conversation of this many questions, the last one answered by the followed run with `reply`.
fn talk(questions: usize, reply: Option<&str>) -> Transcript {
    let turn = |id: String, role: Role, text: String, run: Option<&str>| Message {
        id,
        bot_id: "hello".to_string(),
        role,
        text,
        at: "2026-11-25T21:02:00.000Z".to_string(),
        run_id: run.map(str::to_string),
        by: "ada".to_string(),
    };
    let mut messages: Vec<Message> = (0..questions)
        .map(|n| turn(format!("q{n}"), Role::Human, format!("Question {n}"), None))
        .collect();
    messages.extend(reply.map(|text| Message {
        at: "2026-11-25T21:14:04.000Z".to_string(),
        ..turn("r".to_string(), Role::Bot, text.to_string(), Some(RUN))
    }));
    Transcript {
        version: 1,
        conversation_id: "hello".to_string(),
        messages,
    }
}

/// The page's own rows, without the blanks around them.
fn page_rows(state: &State) -> Vec<String> {
    let (cols, rows) = (state.size.cols, state.size.rows);
    let drawn = draw_frame(state, cols, rows, Options::default());
    drawn
        .iter()
        .map(|row| row.trim().to_string())
        .filter(|row| !row.is_empty())
        .collect()
}

/// The rows from the one with these words on, this many.
fn rows_from(state: &State, words: &str, count: usize) -> Vec<String> {
    let rows = page_rows(state);
    let at = rows.iter().position(|row| row.contains(words));
    let at = at.unwrap_or_else(|| panic!("no row says {words:?}: {rows:#?}"));
    rows[at..].iter().take(count).cloned().collect()
}

/// How many follows and how many stops a message asked for.
fn follow_effects(effects: &[Effect]) -> (usize, usize) {
    let of = |is: fn(&Effect) -> bool| effects.iter().filter(|effect| is(effect)).count();
    (
        of(|effect| matches!(effect, Effect::Follow { .. })),
        of(|effect| matches!(effect, Effect::FollowStop)),
    )
}

/// A run at work in a small window draws one head with its time, its step count and the key, its
/// newest thought in one row and its last steps, in place of the row its log gave. The task, which is the turn
/// above, and a thought without words are not among them, and no Markdown sign is drawn.
#[test]
fn a_run_at_work_draws_its_last_four_steps() {
    let state = watched(80, 20);
    let rows = rows_from(&state, "Ctrl+T Steps", 5);
    let cells = |row: &str| row.split_whitespace().collect::<Vec<_>>().join(" ");
    assert!(rows[0].contains("◐ working 12m · 5 steps "), "{rows:#?}");
    assert!(rows[0].ends_with("Ctrl+T Steps"), "{rows:#?}");
    // The verb column widens with the row, so the words are read past any padding.
    assert!(
        cells(&rows[1]).starts_with("✻ Think I will check how the"),
        "{rows:#?}"
    );
    assert_eq!(
        cells(&rows[2]),
        "✓ Edit src/checkout/address-form.tsx +3 -1"
    );
    assert_eq!(cells(&rows[3]), "× Run npm run lint exit 1");
    assert_eq!(cells(&rows[4]), "◐ Run npm run build 41s");
    let page = page_rows(&state).join("\n");
    for gone in ["run working", "last event", "git status", "Fix the empty"] {
        assert!(!page.contains(gone), "{gone:?} is drawn:\n{page}");
    }
}

/// Every fact ends in the column the head's key ends in, and every mark stands under the head's,
/// at each width the page draws the block in.
#[test]
fn the_steps_line_up_with_their_head() {
    for cols in [38, 52, 59, 60, 80, 100, 120, 200] {
        let state = watched(cols, 23);
        let (body, _) = draw_body(&state, cols, 23, Options::default());
        let head = body.iter().position(|row| row.contains("working 12m"));
        let head = head.unwrap_or_else(|| panic!("no head at {cols}: {body:#?}"));
        let wide = bots_tui::layout::chat::text_column(&state) == 7;
        let last = body.iter().position(|row| row.contains("npm run b"));
        let last = last.unwrap_or_else(|| panic!("no last step at {cols}: {body:#?}"));
        let rows = if wide { 4 } else { 3 };
        assert!(last - head == rows, "{cols}: {body:#?}");
        let block = &body[head..=last];
        let end = |row: &String| row.trim_end().chars().count();
        let build = block.last().expect("the last step");
        assert!(build.contains("npm run b"), "{cols}: {body:#?}");
        assert!(block[0].contains("Ctrl+T"), "{cols}: {body:#?}");
        assert_eq!(end(build), end(&block[0]), "{cols}: {body:#?}");
        let mark = |row: &String| row.chars().position(|c| "◐✻✓×".contains(c));
        // The rows of a small pane hang two columns in, those of a wide one under the words.
        let under = mark(&block[0]).map(|at| if wide { at } else { at - 5 });
        for row in block[1..].iter().filter(|row| mark(row).is_some()) {
            assert_eq!(mark(row), under, "{cols}: {body:#?}");
        }
    }
}

/// Where one view fills the frame the block has three steps and its head no count.
#[test]
fn a_narrow_page_draws_three_steps_and_no_count() {
    let state = watched(59, 20);
    let rows = rows_from(&state, "Ctrl+T Steps", 4);
    assert!(rows[0].contains("◐ working 12m  "), "{rows:#?}");
    assert!(rows[1].starts_with("✻ Think"), "{rows:#?}");
    assert!(rows[3].starts_with("◐ Run"), "{rows:#?}");
    assert!(!page_rows(&state).join("\n").contains("steps"));
}

/// A run keeps the row its log gave while no step is held and while the steps held are of another
/// run. One that lost its runner says why.
#[test]
fn a_run_without_held_steps_keeps_its_rows() {
    let plain = |state: &State| {
        let rows = rows_from(state, "◐ working 12m", 2);
        assert!(!rows[0].contains("steps"), "{rows:#?}");
        assert_eq!(rows[1], "last event assistant, 2.0 KB", "{rows:#?}");
    };
    let mut state = page_with(80, 24, Vec::new());
    land_run(&mut state, run_at_work("working"));
    plain(&state);
    land_records(&mut state, &five_steps()[..2]);
    plain(&state);

    let mut state = watched(80, 24);
    state.steps.run_id = Some("20261125T200000Z-00000000".to_string());
    plain(&state);

    let mut state = watched(80, 24);
    let mut left = run_at_work("working");
    left.reason = Some("leftover-child".to_string());
    land_run(&mut state, left);
    let page = page_rows(&state).join("\n");
    assert!(page.contains("◐ working 12m · "), "{page}");
    assert!(!page.contains("npm run build"), "{page}");
}

/// One follow reads the shown bot's run while it works, whether the view is open or not. Closing
/// the view on a bot that rests ends the read.
#[test]
fn one_follow_reads_the_shown_run() {
    let mut state = page_with(80, 23, Vec::new());
    assert_eq!(state.steps.reader_id, 0);
    let effects = land_run(&mut state, run_at_work("working"));
    assert_eq!(follow_effects(&effects), (1, 0));
    let effects = land_run(&mut state, run_at_work("working"));
    assert_eq!(follow_effects(&effects), (0, 0));
    land_records(&mut state, &five_steps());
    for key in [Key::Ctrl('t'), Key::Ctrl('t')] {
        let effects = update(&mut state, Msg::Key(key));
        assert_eq!(follow_effects(&effects), (0, 0), "{key:?}");
    }
    assert!(state.live.is_none());
    assert!(page_rows(&state).join("\n").contains("Ctrl+T Steps"));

    let mut state = page_with(80, 24, Vec::new());
    let effects = land_run(&mut state, run_at_work("done"));
    assert_eq!(follow_effects(&effects), (0, 0));
    let effects = update(&mut state, Msg::Key(Key::Ctrl('t')));
    assert_eq!(follow_effects(&effects), (1, 0));
    let effects = update(&mut state, Msg::Key(Key::Ctrl('t')));
    assert_eq!(follow_effects(&effects), (0, 1));
}

/// A runtime without the verb is asked once, says nothing on the page and leaves its rows.
#[test]
fn an_old_runtime_keeps_the_rows_and_is_asked_once() {
    let mut state = page_with(80, 24, Vec::new());
    let effects = land_run(&mut state, run_at_work("working"));
    assert_eq!(follow_effects(&effects), (1, 0));
    let before = page_rows(&state);
    let id = state.steps.reader_id;
    let end = FollowEnd::NoVerb;
    assert_eq!(update(&mut state, Msg::FollowEnded { id, end }), []);
    let effects = land_run(&mut state, run_at_work("working"));
    assert_eq!(follow_effects(&effects), (0, 0));
    assert_eq!(page_rows(&state), before);
}

/// While a send is out its row reads as that of any run with a mark that moves, and the steps stand
/// under it with no second head. A question on the page keeps those rows for itself.
#[test]
fn a_send_draws_the_steps_under_its_working_line() {
    let mut state = watched(80, 20);
    state.chat_view.sending = Some(ChatSending {
        bot: BotId("hello".to_string()),
        text: "Question 0".to_string(),
        removed: 0,
        started_at: state.now - 13 * 60_000,
    });
    let rows = rows_from(&state, "working 12m · 5 steps", 5);
    let cells = |row: &str| row.split_whitespace().collect::<Vec<_>>().join(" ");
    assert!(rows[0].ends_with("Ctrl+T Steps"), "{rows:#?}");
    assert!(!rows[0].contains('◐'), "{rows:#?}");
    assert!(
        cells(&rows[1]).starts_with("✻ Think I will check"),
        "{rows:#?}"
    );
    assert!(rows[4].starts_with("◐ Run"), "{rows:#?}");
    let page = page_rows(&state).join("\n");
    assert_eq!(page.matches("Ctrl+T Steps").count(), 1, "{page}");
    assert!(!page.contains("Esc to stop"), "{page}");

    let asked = TimelineEntry::Item(ItemEntry {
        id: ItemId("q".to_string()),
        at: "2026-11-25T21:03:00.000Z".to_string(),
        question: "Which channel?".to_string(),
        state: ItemState::Open,
        expires_at: "2026-11-26T21:03:00.000Z".to_string(),
        ..ItemEntry::default()
    });
    let shown = state.timelines.by_bot.get_mut("hello").expect("a read");
    let payload = shown.payload.as_mut().expect("a payload");
    payload.entries.push(asked);
    let page = page_rows(&state).join("\n");
    assert!(
        page.contains("Which channel?") && page.contains("working 12m"),
        "{page}"
    );
    assert!(!page.contains("npm run build"), "{page}");
}

/// The page is read less often than a send goes out, so it can still name the run before the send
/// as working. The steps of that run are not drawn as those of the new send.
#[test]
fn a_send_draws_no_step_of_the_run_before_it() {
    let mut state = watched(80, 24);
    state.chat_view.sending = Some(ChatSending {
        bot: BotId("hello".to_string()),
        text: "Question 0".to_string(),
        removed: 0,
        started_at: state.now,
    });
    let page = page_rows(&state).join("\n");
    assert!(page.contains(" working 0s"), "{page}");
    assert!(!page.contains("npm run build"), "{page}");
}

/// Once the run ended its row stands above its reply and says how it ended, after how long and
/// after how many steps. Steps read in part give no count.
#[test]
fn the_reply_stands_under_the_row_of_its_run() {
    let mut state = watched(80, 24);
    land_run(&mut state, run_at_work("done"));
    land(&mut state, Payload::Chat(talk(1, Some("All fixed."))));
    let page = page_rows(&state).join("\n");
    assert!(page.contains("✓ done"), "{page}");
    assert!(
        page.contains("All fixed.") && !page.contains(" steps"),
        "{page}"
    );
    let mut end = serde_json::json!({
        "type": "end", "outcome": "completed", "at": "2026-11-25T21:14:04.000Z"
    });
    land_records(&mut state, &[end.clone()]);
    let rows = rows_from(&state, "5 steps", 3);
    assert!(
        rows[0].starts_with("21:02  ✓ done in 12m · 5 steps  "),
        "{rows:#?}"
    );
    assert!(rows[0].ends_with("Ctrl+T Steps"), "{rows:#?}");
    assert!(rows[1].starts_with("21:14  "), "{rows:#?}");
    assert_eq!(rows[2], "All fixed.");
    for (outcome, reason, words) in [
        (
            "failed",
            "timeout",
            "× failed after 12m · 5 steps · Ran out of time",
        ),
        (
            "failed",
            "stopped-by-operator",
            "⊘ stopped after 12m · 5 steps",
        ),
        ("awaiting-decision", "", "? asked you a question"),
    ] {
        end["outcome"] = outcome.into();
        end["reason"] = reason.into();
        state.steps.end = Some(serde_json::from_value(end.clone()).expect("an end"));
        let rows = rows_from(&state, "21:02  ", 9);
        // The key hint stands right-aligned on the head row, so it is read by its words.
        assert!(
            rows.iter()
                .any(|row| row.contains(words) && row.contains("Ctrl+T")),
            "{words}: {rows:#?}"
        );
    }
}

/// The turns a scrolled window draws, with the marker that counts the lines above them.
fn held_lines(state: &State) -> Vec<ChatLine> {
    let window = chat_window(state, chat_width(state), chat_window_rows(state));
    let turn = |line: &ChatLine| {
        matches!(
            line,
            ChatLine::Earlier(..) | ChatLine::Text(_) | ChatLine::Head(_)
        )
    };
    window.into_iter().filter(turn).collect()
}

/// A window the operator scrolled up keeps its lines while the block comes, grows and rolls, when
/// it becomes one line, when the send returns and when the reply lands, in either order.
#[test]
fn a_scrolled_window_holds_still_through_the_whole_run() {
    for (reply_first, sending) in [(false, false), (true, false), (false, true), (true, true)] {
        let at = format!("reply first {reply_first}, sending {sending}");
        let mut state = page_with(80, 24, Vec::new());
        land(&mut state, Payload::Chat(talk(30, None)));
        if sending {
            state.chat_view.sending = Some(ChatSending {
                bot: BotId("hello".to_string()),
                text: "Question 29".to_string(),
                removed: 0,
                started_at: state.now - 13 * 60_000,
            });
        }
        state.chat_view.scroll_from_bottom = 20;
        let held = held_lines(&state);
        assert!(held.len() > 6, "{held:#?}");
        let still = |state: &State, what: &str| assert_eq!(held_lines(state), held, "{at}: {what}");
        land_run(&mut state, run_at_work("working"));
        still(&state, "the run begins");
        for record in five_steps() {
            land_records(&mut state, &[record]);
            still(&state, "a step");
        }
        let end = serde_json::json!({"type": "end", "outcome": "completed"});
        land_records(&mut state, &[end]);
        if sending {
            update(
                &mut state,
                Msg::ChatSent {
                    bot: BotId("hello".to_string()),
                    conversation: None,
                    text: "Question 29".to_string(),
                    outcome: Ok(ChatOk {
                        code: 0,
                        warning: None,
                    }),
                },
            );
            still(&state, "the send returns");
        }
        for reply in [reply_first, !reply_first] {
            if reply {
                let talk = talk(30, Some("One.\n\nTwo.\n\nThree."));
                land(&mut state, Payload::Chat(talk));
                still(&state, "the reply");
            } else {
                land_run(&mut state, run_at_work("done"));
                still(&state, "the run ends");
            }
        }
    }
}

/// A read that takes an old run from the top of the page and puts the run at work at its foot
/// leaves the turns of a scrolled window where they were.
#[test]
fn a_scrolled_window_holds_still_when_the_page_changes_at_both_ends() {
    let mut state = page_with(80, 24, Vec::new());
    land(&mut state, Payload::Chat(talk(30, None)));
    land_run(
        &mut state,
        RunEntry {
            at: "2026-11-25T20:00:00.000Z".to_string(),
            run_id: Some("20261125T200000Z-00000000".to_string()),
            state: "failed".to_string(),
            ..RunEntry::default()
        },
    );
    state.chat_view.scroll_from_bottom = 20;
    let turns = |state: &State| {
        let mut lines = held_lines(state);
        lines.retain(|line| matches!(line, ChatLine::Text(_) | ChatLine::Head(_)));
        lines
    };
    let held = turns(&state);
    assert!(held.len() > 6, "{held:#?}");
    land_run(&mut state, run_at_work("working"));
    assert_eq!(turns(&state), held);
}

/// A window scrolled up inside the reply keeps its lines when the line above that reply goes,
/// because the live view reads the run again, and when it comes back.
#[test]
fn a_window_inside_the_reply_holds_still() {
    let mut state = watched(80, 24);
    let reply: Vec<String> = (0..60).map(|n| format!("- Line {n}")).collect();
    land(&mut state, Payload::Chat(talk(1, Some(&reply.join("\n")))));
    land_run(&mut state, run_at_work("done"));
    let mut records = five_steps();
    records.push(serde_json::json!({"type": "end", "outcome": "completed"}));
    land_records(&mut state, &records[7..]);
    let id = state.steps.reader_id;
    let end = FollowEnd::Ended;
    update(&mut state, Msg::FollowEnded { id, end });
    state.chat_view.scroll_from_bottom = 20;
    let text = |state: &State| {
        let mut lines = held_lines(state);
        lines.retain(|line| matches!(line, ChatLine::Text(_)));
        lines
    };
    let held = text(&state);
    press(&mut state, Key::Ctrl('t'));
    assert!(state.live.is_some() && state.steps.steps.is_empty());
    // The live view draws no page under it, so the window is read on the page once the view
    // closes: the lines the operator scrolled to are the ones the page gives back.
    press(&mut state, Key::Ctrl('t'));
    assert!(state.live.is_none());
    assert_eq!(text(&state), held);
    press(&mut state, Key::Ctrl('t'));
    land_records(&mut state, &records);
    press(&mut state, Key::Ctrl('t'));
    assert!(state.live.is_none());
    assert_eq!(text(&state), held);
}

// ───────────────────────────────────────────────────────────────────
// THE TALK AS IT IS DRAWN
// ───────────────────────────────────────────────────────────────────

/// The page's rows from the first one with these words on, without the blanks at their ends. The
/// conversation draws from the terminal's first column, so a row starts where its clock time does.
fn drawn_from(state: &State, words: &str, count: usize) -> Vec<String> {
    let (cols, rows) = (state.size.cols, state.size.rows);
    let body = draw_frame(state, cols, rows, Options::default());
    let at = body.iter().position(|row| row.contains(words));
    let at = at.unwrap_or_else(|| panic!("no row says {words:?}: {body:#?}"));
    let margin = body[at].chars().take_while(|c| *c == ' ').count();
    body[at..]
        .iter()
        .take(count)
        .map(|row| {
            let row: String = row.chars().skip(margin).collect();
            row.trim_end().to_string()
        })
        .collect()
}

/// The rows of a drawing, without the indent it has in this file.
fn drawing(rows: &str) -> Vec<String> {
    rows.trim_matches('\n')
        .lines()
        .map(|row| {
            row.strip_prefix("        ")
                .unwrap_or(row)
                .trim_end()
                .to_string()
        })
        .collect()
}

/// The run of a sent message with the steps of the drawing: a thought, an edit, a failed command
/// and a running one.
fn sent(cols: u16, rows: u16) -> State {
    let mut state = watched(cols, rows);
    let mut records = five_steps();
    records[4]["text"] =
        "**Reading the form**\n\nThe lookup can time out. I will check how the lookup \
        client reports a timeout before I change the form."
            .into();
    state.steps = bots_tui::state::StepStore::default();
    land_run(&mut state, run_at_work("working"));
    land_records(&mut state, &records);
    state
}

#[test]
fn a_run_at_work_in_a_small_window_equals_the_drawing() {
    for (cols, words, drawn) in [
        (
            120,
            "working 12m",
            "
        21:02  ◐ working 12m · 5 steps                                                                              Ctrl+T Steps
               ✻ Think  I will check how the lookup client reports a timeout before I change the form.
               ✓ Edit   src/checkout/address-form.tsx                                                                      +3 -1
               × Run    npm run lint                                                                                      exit 1
               ◐ Run    npm run build                                                                                        41s",
        ),
        (
            80,
            "working 12m",
            "
        21:02  ◐ working 12m · 5 steps                                      Ctrl+T Steps
               ✻ Think  I will check how the lookup client reports a timeout before I c…
               ✓ Edit   src/checkout/address-form.tsx                              +3 -1
               × Run    npm run lint                                              exit 1
               ◐ Run    npm run build                                                41s",
        ),
        (
            60,
            "working 12m",
            "
        21:02  ◐ working 12m · 5 steps                  Ctrl+T Steps
               ✻ Think  I will check how the lookup client reports…
               ✓ Edit   src/checkout/address-form.tsx          +3 -1
               × Run    npm run lint                          exit 1
               ◐ Run    npm run build                            41s",
        ),
        (
            46,
            "working 12m",
            "
        21:02  ◐ working 12m              Ctrl+T Steps
          ✻ Think I will check how the lookup client…
          × Run   npm run lint                  exit 1
          ◐ Run   npm run build                    41s",
        ),
        (
            32,
            "working 12m",
            "
        21:02  ◐ working 12m      Ctrl+T
          ✻ Think I will check how the…
          × Run   npm run lint    exit 1
          ◐ Run   npm run build      41s",
        ),
    ] {
        let drawn = drawing(drawn);
        let state = sent(cols, 20);
        assert_eq!(drawn_from(&state, words, drawn.len()), drawn, "{cols}");
    }
}

/// In a window with room a run at work reads as in Pi: the thought whole and without a title, then a
/// box for each tool with the lines around an edit and the end of what a command printed.
#[test]
fn a_run_at_work_equals_the_drawing() {
    for (cols, rows, drawn) in [
        (
            120,
            40,
            "
        21:02  ◐ working 12m · 5 steps                                                                              Ctrl+T Steps


               ✓ Run    git status


               ✻ Reading the form

                 The lookup can time out. I will check how the lookup client reports a timeout before I change the form.


               ✓ Edit   src/checkout/address-form.tsx                                                                      +3 -1
                 - 1 a
                 + 1 b
                 + 2 c
                 + 3 d



               × Run    npm run lint                                                                                      exit 1
                 ▸ 20 lines above
                 line 21
                 line 22
                 line 23
                 line 24
                 line 25
                 Took 1.1s



               ◐ Run    npm run build                                                                                running 41s",
        ),
        (
            80,
            24,
            "
        21:02  ◐ working 12m · 5 steps                                      Ctrl+T Steps
               ▸ 2 steps not shown
               ✻ Reading the form

                 The lookup can time out. I will check how the lookup client reports a
                 timeout before I change the form.

               × Run    npm run lint                                              exit 1
                 ▸ 20 lines above
                 line 21
                 line 22
                 line 23
                 line 24
                 line 25
                 Took 1.1s

               ◐ Run    npm run build                                        running 41s",
        ),
        (
            80,
            32,
            "
        21:02  ◐ working 12m · 5 steps                                      Ctrl+T Steps

               ✓ Run    git status

               ✻ Reading the form

                 The lookup can time out. I will check how the lookup client reports a
                 timeout before I change the form.

               ✓ Edit   src/checkout/address-form.tsx                              +3 -1
                 - 1 a
                 + 1 b
                 + 2 c
                 + 3 d

               × Run    npm run lint                                              exit 1
                 ▸ 20 lines above
                 line 21
                 line 22
                 line 23
                 line 24
                 line 25
                 Took 1.1s

               ◐ Run    npm run build                                        running 41s",
        ),
        (
            46,
            32,
            "
        21:02  ◐ working 12m              Ctrl+T Steps
          ✓ Run   git status

          ✻ Reading the form

            The lookup can time out. I will check how
            the lookup client reports a timeout before
            I change the form.

          ✓ Edit  address-form.tsx               +3 -1
            - 1 a
            + 1 b
            + 2 c
            + 3 d

          × Run   npm run lint                  exit 1
            ▸ 20 lines above
            line 21
            line 22
            line 23
            line 24
            line 25
            Took 1.1s

          ◐ Run   npm run build                    41s",
        ),
        (
            32,
            32,
            "
        21:02  ◐ working 12m      Ctrl+T
          ▸ 1 step not shown
          ✻ Reading the form

            The lookup can time out. I
            will check how the lookup
            client reports a timeout
            before I change the form.

          ✓ Edit  address-form.t…  +3 -1
            - 1 a
            + 1 b
            + 2 c
            + 3 d

          × Run   npm run lint    exit 1
            ▸ 20 lines above
            line 21
            line 22
            line 23
            line 24
            line 25
            Took 1.1s

          ◐ Run   npm run build      41s",
        ),
    ] {
        let drawn = drawing(drawn);
        let mut state = sent(cols, rows);
        land_records(&mut state, &[printed()]);
        assert_eq!(
            drawn_from(&state, "working 12m", drawn.len()),
            drawn,
            "{cols} {rows}"
        );
    }
}

/// The run at work after one thought with these words and a command that runs.
fn thinking(cols: u16, rows: u16, words: &str) -> State {
    let mut state = watched(cols, rows);
    state.steps = bots_tui::state::StepStore::default();
    land_run(&mut state, run_at_work("working"));
    let thought = serde_json::json!({"type": "thinking", "id": "b", "form": "full", "text": words});
    let begun = serde_json::json!({"type": "run", "runId": RUN, "at": "2026-11-25T21:02:04.000Z"});
    let build = command("d", "npm run build", "running");
    land_records(&mut state, &[begun, thought, build]);
    state
}

/// Every paragraph of a thought stands in the chat, with the blanks between them, while the window
/// has the rows.
#[test]
fn a_thought_stands_whole_in_the_chat() {
    let words = "**Reading the form**\n\nIt has no error state.\n\nThree things can fail:\n\n\
        - the server\n- the wait\n\nI will start with the wait.";
    for cols in [120, 80, 46] {
        let state = thinking(cols, 36, words);
        let wanted = [
            "✻ Reading the form",
            "",
            "  It has no error state.",
            "",
            "  Three things can fail:",
            "",
            "  • the server",
            "  • the wait",
            "",
            "  I will start with the wait.",
        ];
        assert_eq!(drawn_from(&state, "Reading the form", 10), wanted, "{cols}");
    }
}

/// A thought longer than the window keeps its end, under the count of exactly the rows above it.
#[test]
fn a_thought_too_long_for_the_chat_keeps_its_end() {
    let words: Vec<String> = (1..=60).map(|n| format!("thought {n}")).collect();
    let state = thinking(80, 24, &words.join("\n\n"));
    let rows = page_rows(&state);
    let count = rows
        .iter()
        .position(|row| row.contains("lines above") && row.contains('▸'));
    let count = count.unwrap_or_else(|| panic!("no count: {rows:#?}"));
    let hidden: usize = rows[count]
        .split_whitespace()
        .find_map(|word| word.parse().ok())
        .expect("a number");
    let shown: Vec<&String> = rows.iter().filter(|row| row.contains("thought ")).collect();
    assert_eq!(shown.last().map(|row| row.as_str()), Some("thought 60"));
    assert!(shown.len() > 3, "{rows:#?}");
    // Each thought but the last has a blank row under it. A blank right under the count is left out.
    let first = 60 - shown.len() + 1;
    assert_eq!(*shown[0], format!("thought {first}"));
    assert_eq!(hidden, (first - 1) * 2, "{rows:#?}");
    assert!(rows.iter().any(|row| row.contains("npm run build")));
}

/// Speech between a thought and the newest command keeps its first line where there is no room for
/// all of it, so its mark never stands alone, and the steps that found no room are counted.
#[test]
fn speech_without_room_keeps_its_first_line() {
    let mut test = command("t", "npm test", "ok");
    test["output"] = "one\ntwo\nthree\nfour\nfive".into();
    test["ms"] = 900.into();
    let records = [
        five_steps().remove(0),
        serde_json::json!({"type": "thinking", "id": "b", "form": "summary",
            "text": "I will read the form first."}),
        serde_json::json!({"type": "say", "id": "s",
            "text": "I found the cause.\n\nThe form drops it.\n\nI add a retry state."}),
        test,
    ];
    let mut spoke = 0;
    for rows in 24..=40 {
        for cols in [120, 80, 46] {
            let mut state = watched(cols, rows);
            state.steps = bots_tui::state::StepStore::default();
            land_run(&mut state, run_at_work("working"));
            land_records(&mut state, &records);
            let drawn = page_rows(&state);
            assert!(drawn.iter().all(|row| row.trim() != "●"), "{drawn:#?}");
            let speech = drawn.iter().any(|row| row.contains("● I found the cause."));
            let count = drawn.iter().any(|row| row.contains("1 step not shown"));
            assert!(speech != count, "{cols}x{rows}: {drawn:#?}");
            spoke += usize::from(speech);
        }
    }
    assert!(spoke > 20, "{spoke}");
}

/// A window without room for every step counts the ones it leaves out and says how many of them
/// failed. A click on that row leads to the newest of them.
#[test]
fn steps_without_room_are_counted() {
    // At 46 columns the thought wraps to two rows a paragraph, so the failed command is one of
    // the steps the window leaves out; at 80 it fits and nothing is counted.
    let mut state = watched(46, 24);
    state.mouse = true;
    let mut records = five_steps();
    let words = ["The lint rule is right, so I remove the name and build again."; 6].join("\n\n");
    let thought = serde_json::json!({"type": "thinking", "id": "n", "form": "summary",
        "text": words});
    records.insert(7, thought);
    state.steps = bots_tui::state::StepStore::default();
    land_run(&mut state, run_at_work("working"));
    land_records(&mut state, &records);
    let drawn = page_rows(&state);
    let count = "4 steps not shown, 1 failed";
    assert!(drawn.iter().any(|row| row.contains(count)), "{drawn:#?}");
    assert!(!drawn.iter().any(|row| row.contains("npm run lint")));
    let (column, row) = cell_of(&state, count);
    update(&mut state, Msg::Click { column, row });
    assert!(state.live.is_some(), "the steps view opens");
    let picked = draw_frame(&state, 46, 24, Options::default());
    assert!(
        picked.iter().any(|row| row.contains("npm run lint")),
        "{picked:#?}"
    );
}

/// In the smallest window with boxes the newest finished tool keeps every row of its box, so the
/// reason of a failure is read, and the thought before it ends in the rows that are left.
#[test]
fn a_finished_box_goes_before_an_older_thought() {
    let words: Vec<String> = (1..=14).map(|n| format!("thought {n}")).collect();
    // At 28 rows with a running step after the box the whole thought fits and nothing folds, so
    // the second window is 26 rows, where the box still keeps every row and a fold still stands.
    for (rows, running) in [(24, false), (26, true)] {
        let mut state = thinking(80, rows, &words.join("\n\n"));
        state.steps = bots_tui::state::StepStore::default();
        land_run(&mut state, run_at_work("working"));
        let thought =
            serde_json::json!({"type": "thinking", "id": "b", "text": words.join("\n\n")});
        let mut records = vec![five_steps().remove(0), thought, printed()];
        if running {
            records.push(command("d", "npm run build", "running"));
        }
        land_records(&mut state, &records);
        let drawn = page_rows(&state);
        let at = drawn.iter().position(|row| row.contains("npm run lint"));
        let at = at.unwrap_or_else(|| panic!("no box: {drawn:#?}"));
        assert_eq!(drawn[at + 1], "▸ 20 lines above", "{drawn:#?}");
        assert_eq!(drawn[at + 6], "line 25", "{drawn:#?}");
        assert_eq!(drawn[at + 7], "Took 1.1s", "{drawn:#?}");
        assert!(drawn[at - 1].contains("thought 14"), "{drawn:#?}");
        assert!(drawn
            .iter()
            .any(|row| row.starts_with("▸ ") && row != "▸ 20 lines above"));
    }
}

/// Whatever a longer draft leaves of the smallest window with boxes, a finished box that fits keeps
/// all its rows, also where it takes every one of them. A thought that then has no room for a line
/// goes, and is counted where a row is free.
#[test]
fn a_finished_box_that_fits_is_never_cut() {
    let thought = serde_json::json!({"type": "thinking", "id": "b", "form": "summary",
        "text": "thought 1\n\nthought 2\n\nthought 3"});
    // The head, the count, five lines and the time.
    let whole = 8;
    let mut rooms = Vec::new();
    for listed in [false, true] {
        for lines in 1..=6 {
            let mut state = watched(80, 24);
            state.steps = bots_tui::state::StepStore::default();
            land_run(&mut state, run_at_work("working"));
            let records = [five_steps().remove(0), thought.clone(), printed()];
            land_records(&mut state, &records);
            state.chat_view.draft = vec!["word"; lines].join("\n");
            state.chat_view.caret = state.chat_view.draft.chars().count();
            if listed {
                // The composer stops growing at its share of the terminal, so the draft alone no longer squeezes
                // the window to the box's own rows; an open file list and a search take the rows
                // above the composer that the draft cannot take any more.
                let files = vec!["file-1.ts".to_string(), "file-2.ts".to_string()];
                state.file_list = Some(FileList {
                    files: Some(files),
                    ..FileList::default()
                });
                state.transcript_search = Some(TranscriptSearch::default());
            }
            // The head of the run and the two rows of a cut window go off.
            let room = chat_window_rows(&state) - 3;
            if room < whole {
                continue;
            }
            rooms.push(room);
            let drawn = page_rows(&state);
            let has = |words: &str| drawn.iter().any(|row| row.contains(words));
            assert!(has("▸ 20 lines above"), "{room}: {drawn:#?}");
            assert!(has("line 25") && has("Took 1.1s"), "{room}: {drawn:#?}");
            let free = room - whole;
            assert_eq!(has("thought 3"), free >= 3, "{room}: {drawn:#?}");
            let not_shown = bots_tui::text::words::not_shown(1);
            assert_eq!(has(&not_shown), (1..3).contains(&free), "{room}");
        }
    }
    assert!(rooms.contains(&whole), "{rooms:?}");
}

/// The run at work never takes more rows than its window has, however few a long draft, an open
/// file list, a search, a notice, a held composer and a queued line leave it.
#[test]
fn the_block_never_outgrows_its_window() {
    let say = serde_json::json!({"type": "say", "id": "s", "text": "one\n\ntwo"});
    let thought = serde_json::json!({"type": "thinking", "id": "b", "text": "why\n\nso"});
    let mut rooms = std::collections::BTreeSet::new();
    for extras in [false, true] {
        for last in [
            say.clone(),
            printed(),
            command("d", "npm run build", "running"),
        ] {
            for (lines, listed) in (1..=6).flat_map(|lines| [(lines, false), (lines, true)]) {
                let mut state = watched(80, 24);
                state.steps = bots_tui::state::StepStore::default();
                land_run(&mut state, run_at_work("working"));
                let records = [five_steps().remove(0), thought.clone(), last.clone()];
                land_records(&mut state, &records);
                state.chat_view.draft = vec!["word"; lines].join("\n");
                if listed {
                    let files = (1..=5).map(|n| format!("file-{n}.ts")).collect();
                    state.file_list = Some(FileList {
                        files: Some(files),
                        ..FileList::default()
                    });
                    state.transcript_search = Some(TranscriptSearch::default());
                }
                if extras {
                    // A notice, a held composer and a queued line each dock a row above the
                    // composer, so with them the window shrinks to its fewest rows.
                    state.last_error = Some(StatusLine {
                        source: Source::Read(Surface::Chat),
                        text: "bots: chat --transcript exited 1: index locked".to_string(),
                    });
                    state.chat.error = Some(
                        "bots: chat refused {\"reason\":\"bot-unknown\",\"detail\":\"hello\"}"
                            .to_string(),
                    );
                    state.chat_view.queued = Some(ChatQueued {
                        bot: BotId("hello".to_string()),
                        conversation: None,
                        text: "queued words".to_string(),
                        removed: 0,
                    });
                }
                // The head of the run and the two rows of a cut window go off.
                let room = chat_window_rows(&state).saturating_sub(3).max(1);
                let rows = block_rows(&state, chat_width(&state)).len();
                assert!(rows <= room, "{extras} {lines} {listed}: {rows} of {room}");
                rooms.insert(room);
            }
        }
    }
    assert!(rooms.contains(&1) && rooms.len() > 6, "{rooms:?}");
}

/// An item of a plan without words keeps its own mark, so no later item takes it and an open one
/// never reads as done. That holds on a narrow page too, where the page sets the rows in.
#[test]
fn a_plan_item_without_words_keeps_its_mark() {
    let plan = serde_json::json!({"type": "plan", "id": "p", "items": [
        {"text": "first", "state": "done"},
        {"text": "", "state": "done"},
        {"text": "third", "state": "now"},
        {"text": "fourth", "state": "open"},
    ]});
    for (cols, rows) in [(120, 40), (80, 30), (80, 24), (46, 30)] {
        let mut state = watched(cols, rows);
        state.steps = bots_tui::state::StepStore::default();
        land_run(&mut state, run_at_work("working"));
        land_records(&mut state, &[five_steps().remove(0), plan.clone()]);
        let drawn = page_rows(&state);
        let at = drawn.iter().position(|row| row.contains("first"));
        let at = at.unwrap_or_else(|| panic!("no plan: {drawn:#?}"));
        assert_eq!(drawn[at..at + 4], ["✓ first", "✓", "◐ third", "◌ fourth"]);
        let screen = draw_frame(&state, cols, rows, Options::default());
        let column = |words: &str| {
            let row = screen
                .iter()
                .find_map(|row| row.find(words).map(|at| &row[..at]));
            row.map(|before| before.chars().count())
        };
        let empty = screen
            .iter()
            .position(|row| row.contains("✓ first"))
            .expect("the plan")
            + 1;
        let mark = screen[empty]
            .rfind('✓')
            .map(|at| screen[empty][..at].chars().count());
        assert_eq!(mark, column("◐ third"), "{cols}: {screen:#?}");
    }
}

/// Speech and a thought that show nothing draw no row, so no mark stands alone. A rule and the
/// words inside a block of code show.
#[test]
fn words_that_show_nothing_draw_no_mark() {
    let marks = |kind: &str, text: &str| {
        let mut state = watched(80, 30);
        state.steps = bots_tui::state::StepStore::default();
        land_run(&mut state, run_at_work("working"));
        let step = serde_json::json!({"type": kind, "id": "s", "text": text});
        let build = command("d", "npm run build", "running");
        land_records(&mut state, &[five_steps().remove(0), step, build]);
        let rows = page_rows(&state);
        rows.iter()
            .filter(|row| row.starts_with(['●', '✻']))
            .count()
    };
    for kind in ["say", "thinking"] {
        let fences = vec!["```"; 90].join("\n");
        for text in [
            "```\n```",
            "```rust\n```",
            " \n ",
            "\u{200b}",
            "#",
            "##\n``",
            &fences,
        ] {
            assert_eq!(marks(kind, text), 0, "{kind} {text:?}");
        }
        for text in [
            "---",
            "```\ncode\n```",
            "...",
            "Words",
            "**",
            ">",
            "```\n\u{200b}\n```\n!",
        ] {
            assert_eq!(marks(kind, text), 1, "{kind} {text:?}");
        }
    }
}

/// The count of the steps not shown takes in the ones the store let go.
#[test]
fn dropped_steps_count_as_not_shown() {
    let mut state = watched(80, 24);
    let count = |state: &State| {
        let rows = page_rows(state);
        let row = rows.iter().find(|row| row.contains("not shown"));
        let row = row.unwrap_or_else(|| panic!("no count: {rows:#?}"));
        let words = row.split_whitespace();
        let number = words.filter_map(|word| word.parse::<usize>().ok()).next();
        number.expect("a number")
    };
    land_records(&mut state, &[printed()]);
    let before = count(&state);
    state.steps.dropped_counted = 40;
    assert_eq!(count(&state), before + 40);
}

/// The cell of the window these words start at.
fn cell_of(state: &State, words: &str) -> (u16, u16) {
    let rows = draw_frame(state, state.size.cols, state.size.rows, Options::default());
    let found = rows.iter().enumerate().find_map(|(row, text)| {
        let at = text.find(words)?;
        Some((text[..at].chars().count(), row))
    });
    let (column, row) = found.unwrap_or_else(|| panic!("no row says {words:?}: {rows:#?}"));
    let fits = |n| u16::try_from(n).expect("a small frame");
    (fits(column), fits(row))
}

/// A click on any row of a thought folds it to one line, and a click on that line opens it again as
/// it was. A small window has no whole thought to fold, so a click there leads to the steps.
#[test]
fn a_click_folds_a_thought_and_opens_it_again() {
    for (cols, rows) in [(120, 40), (80, 24), (46, 30)] {
        let mut state = sent(cols, rows);
        state.mouse = true;
        let before = draw_frame(&state, cols, rows, Options::default());
        for words in ["Reading the form", "The lookup can"] {
            let (column, row) = cell_of(&state, words);
            assert_eq!(update(&mut state, Msg::Click { column, row }), []);
            let folded = page_rows(&state);
            assert!(folded.contains(&"✻ Thinking...".to_string()), "{folded:#?}");
            assert!(!folded.concat().contains("The lookup can"), "{folded:#?}");
            assert!(state.live.is_none());
            let (column, row) = cell_of(&state, "Thinking...");
            update(&mut state, Msg::Click { column, row });
            let after = draw_frame(&state, cols, rows, Options::default());
            assert_eq!(after, before, "{cols} {rows}");
        }
    }
    let mut state = sent(80, 20);
    state.mouse = true;
    let (column, row) = cell_of(&state, "Think");
    update(&mut state, Msg::Click { column, row });
    assert!(state.live.is_some());
}

/// The ground of a box reaches over the indent to the end of the text column at every width.
#[test]
fn a_box_in_the_chat_has_one_ground_from_edge_to_edge() {
    for (cols, rows) in [(120, 40), (80, 32), (46, 32), (32, 32)] {
        let mut state = sent(cols, rows);
        land_records(&mut state, &[printed()]);
        let opts = Options {
            tier: bots_tui::style::look::Tier::Rgb,
            ..Options::default()
        };
        let backend = ratatui::backend::TestBackend::new(cols, rows);
        let mut terminal = ratatui::Terminal::new(backend).expect("the test terminal opens");
        terminal
            .draw(|frame| bots_tui::screens::draw(frame, &state, &opts))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        let (_, head) = cell_of(&state, "◐ working 12m");
        let mut spans = Vec::new();
        for words in [
            "npm run lint",
            "▸ 20 lines above",
            "line 25",
            "Took 1.1s",
            "npm run build",
        ] {
            let (column, row) = cell_of(&state, words);
            assert!(row > head);
            let ground = buffer[(column, row)].bg;
            let filled: Vec<u16> = (0..cols)
                .filter(|x| buffer[(*x, row)].bg == ground)
                .collect();
            let (first, last) = (filled[0], filled[filled.len() - 1]);
            assert_eq!(
                usize::from(last - first) + 1,
                filled.len(),
                "{cols} {words}"
            );
            spans.push((first, last, ground));
        }
        assert!(spans
            .windows(2)
            .all(|two| (two[0].0, two[0].1) == (two[1].0, two[1].1)));
        assert!(
            usize::from(spans[0].1 - spans[0].0) + 1 >= chat_width(&state),
            "{cols}: {spans:?}"
        );
        assert_eq!(spans[0].2, spans[3].2, "one box, one ground");
        assert_ne!(
            spans[0].2, spans[4].2,
            "a failed one and a running one differ"
        );
    }
}

/// No thought, output or path in the chat steers the terminal or draws past the window.
#[test]
fn the_steps_of_a_run_hold_hostile_text() {
    let texts: [String; 3] = [
        serde_json::from_str(r#""a\u001b[31mred\u001b[0m\u202etxt.exe\u200f\n\u001b]0;t\u0007b""#)
            .expect("a text"),
        serde_json::from_str::<String>(r#""e\u0301\u2764\ufe0f""#)
            .expect("a text")
            .repeat(60),
        "字".repeat(200),
    ];
    for text in &texts {
        for (cols, rows) in [(120, 40), (80, 24), (46, 30), (32, 24), (80, 20)] {
            let mut state = thinking(cols, rows, text);
            let mut lint = command("c", text, "failed");
            lint["output"] = text.as_str().into();
            let edit = serde_json::json!({"type": "tool", "id": "e", "kind": "edit", "state": "ok",
                "title": text, "files": [{"path": text, "change": text,
                    "patch": format!("@@ -1 +1 @@\n-{text}\n+x{text}")}]});
            let say = serde_json::json!({"type": "say", "id": "s", "text": text});
            land_records(&mut state, &[lint, edit, say]);
            for row in draw_frame(&state, cols, rows, Options::default()) {
                assert!(!row.contains("[31m") && !row.contains("]0;"), "{row:?}");
                let hidden = |c: char| {
                    c.is_control() || matches!(c, '\u{202a}'..='\u{202e}' | '\u{200e}' | '\u{200f}')
                };
                assert!(!row.contains(hidden), "{row:?}");
            }
        }
    }
}

/// The failed command of the run with what it printed and how long it took.
fn printed() -> serde_json::Value {
    let mut lint = command("c", "npm run lint", "failed");
    lint["exit"] = 1.into();
    lint["ms"] = 1_100.into();
    let lines: Vec<String> = (1..=25).map(|n| format!("line {n}")).collect();
    lint["output"] = lines.join("\n").into();
    lint
}

/// A finished run with its reply, at the three widths of the drawing.
#[test]
fn a_finished_run_equals_the_drawing() {
    let reply = "The form now shows a retry state when the lookup times out. 32 tests pass.";
    for (cols, drawn) in [
        (
            80,
            "
        21:02  ✓ done in 12m · 5 steps                                      Ctrl+T Steps

        21:14  hello
               The form now shows a retry state when the lookup times out. 32 tests
               pass.",
        ),
        (
            46,
            "
        21:02  ✓ done in 12m              Ctrl+T Steps

        21:14  hello
          The form now shows a retry state when the
          lookup times out. 32 tests pass.",
        ),
        (
            32,
            "
        21:02  ✓ done in 12m      Ctrl+T

        21:14  hello
          The form now shows a retry
          state when the lookup times
          out. 32 tests pass.",
        ),
    ] {
        let mut state = watched(cols, 24);
        land_run(&mut state, run_at_work("done"));
        let end = serde_json::json!({
            "type": "end", "outcome": "completed", "at": "2026-11-25T21:14:04.000Z"
        });
        land_records(&mut state, &[end]);
        land(&mut state, Payload::Chat(talk(1, Some(reply))));
        let drawn = drawing(drawn);
        assert_eq!(drawn_from(&state, "✓ done", drawn.len()), drawn, "{cols}");
    }
}

/// An approval of `hello` that was answered, with what the answer said.
fn answered(id: &str, at: &str, answer: serde_json::Value) -> TimelineEntry {
    let mut item = serde_json::json!({
        "at": "2026-11-25T01:00:00.000Z", "kind": "item", "itemKind": null, "id": id, "state": "answered",
        "question": "Delete last year's build folders?",
        "asks": "approval", "asked": "Delete last year's build folders?",
        "args": {"command": "rm -r dist/2025-*"},
        "expiresAt": "2026-11-26T01:00:00.000Z", "answer": answer
    });
    item["answer"]["answeredAt"] = at.into();
    serde_json::from_value(item).expect("an answered item")
}

/// What the screen keeps once a yes to this question of `hello` was sent and landed: the question
/// opened with the key, its yes chosen and sent.
fn just_answered(id: &str) -> OverlayView {
    let mut state = base(80, 24);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    let item = serde_json::json!({
        "id": id, "botId": "hello", "state": "open", "at": "2026-11-25T21:12:04.000Z",
        "question": "Delete the folders?", "asked": "Delete the folders?", "asks": "approval",
        "args": {"command": "rm -r dist"}, "masked": false, "commandKinds": ["delete"],
        "kindShown": "delete", "expiresAt": "2026-11-26T01:14:04.000Z",
        "where": {"kind": "checkout", "path": "~/code/shop", "branch": null}
    });
    state.inbox.last_ok_at = Some(state.now);
    state.inbox.rows = vec![serde_json::from_value(item).expect("an open question")];
    let mut call = None;
    for key in [Key::Ctrl('n'), Key::Char('1'), Key::Enter] {
        let stack = bots_tui::state::context_stack(&state);
        let action = bots_tui::keys::resolve(&stack, &key, &bots_tui::state::cond(&state));
        let effects = match action {
            Some(action @ bots_tui::keys::Action::CardEnter) => {
                bots_tui::update::overlay::on_overlay_action(&mut state, action)
            }
            _ => update(&mut state, Msg::Key(key)),
        };
        // The run behind the question changed nothing, and a yes waits until that is known.
        for effect in &effects {
            if let Effect::FetchRun { run_id } = effect {
                let shown = Msg::RunShown {
                    run_id: run_id.clone(),
                    outcome: Ok(Read {
                        payload: Payload::Run(Box::default()),
                        warning: None,
                    }),
                };
                update(&mut state, shown);
            }
        }
        call = effects.into_iter().find_map(|effect| match effect {
            Effect::SendAnswer(call) => Some(call),
            _ => None,
        });
        card_drawn(&mut state);
    }
    let card = state.card.as_ref().map(|card| format!("{card:#?}"));
    let call = call.unwrap_or_else(|| panic!("the yes is not sent: {card:?}"));
    let answered = Msg::Answered {
        id: call.id,
        text: call.text,
        scope: call.scope.unwrap_or(Scope::Once),
        outcome: Ok(AnswerOk { warning: None }),
    };
    update(&mut state, answered);
    assert!(state.overlay_view.given.is_some(), "the yes landed");
    state.overlay_view
}

/// The page of the drawing: a yes a permission gave at night, an answer of another person, a no
/// with words that has not started and a yes a moment ago.
fn four_answers(cols: u16) -> State {
    let you = |text: &str, scope: &str| serde_json::json!({"text": text, "by": "sam", "scope": scope, "surface": "terminal"});
    let entries = vec![
        answered(
            "a",
            "2026-11-25T02:00:00.000Z",
            serde_json::json!({"text": "approve", "by": "sam", "scope": "once", "grantId": "g1"}),
        ),
        answered(
            "b",
            "2026-11-25T21:10:00.000Z",
            serde_json::json!({"text": "approve", "by": "anna", "scope": "once",
                "surface": "channel:telegram"}),
        ),
        answered(
            "c",
            "2026-11-25T21:12:00.000Z",
            you(
                "Move them to archive/ first. Delete them when the size matches.",
                "deny",
            ),
        ),
        answered("d", "2026-11-25T21:14:04.000Z", you("approve", "once")),
    ];
    let mut state = page_with(cols, 60, entries);
    land(&mut state, Payload::Chat(talk(0, None)));
    state.timelines.operator = Some("sam".to_string());
    state.grants.rows = vec![StandingGrant {
        grant_id: "g1".to_string(),
        bot_id: "hello".to_string(),
        granted_by: "sam".to_string(),
        granted_at: "2026-11-24T21:14:00.000Z".to_string(),
        expires_at: "2026-11-25T21:14:00.000Z".to_string(),
        ..StandingGrant::default()
    }];
    let row = state.status.rows.rows.iter_mut();
    for row in row.filter(|row| row.bot_id == "hello") {
        row.resume_pending = true;
    }
    state.overlay_view = just_answered("d");
    state
}

#[test]
fn the_answers_equal_the_drawing() {
    for (cols, drawn) in [
        (
            80,
            "
        02:00  ✓ Yes by your permission of yesterday 21:14 · runs next
               Delete last year's build folders?
               rm -r dist/2025-*

        21:10  ✓ anna said yes, by Telegram · runs next
               Delete last year's build folders?
               rm -r dist/2025-*

        21:12  ⊘ You said no · runs next                                       Take back
               Delete last year's build folders?
               rm -r dist/2025-*
               “Move them to archive/ first. Delete them when the size matches.”

        21:14  ✓ You said yes                                       Ctrl+X Take back 10s
               Delete last year's build folders?
               rm -r dist/2025-*",
        ),
        (
            46,
            "
        02:00  ✓ Yes by permission, yesterday 21:14
          Delete last year's build folders?
          rm -r dist/2025-*

        21:10  ✓ anna said yes, by Telegram
          Delete last year's build folders?
          rm -r dist/2025-*

        21:12  ⊘ You said no · runs next     Take back
          Delete last year's build folders?
          rm -r dist/2025-*
          “Move them to archive/ first. Delete them
          when the size matches.”

        21:14  ✓ You said yes     Ctrl+X Take back 10s
          Delete last year's build folders?
          rm -r dist/2025-*",
        ),
        (
            32,
            "
        02:00  ✓ Yes by permission
          Delete last year's build
          folders?
          rm -r dist/2025-*
          Given yesterday 21:14

        21:10  ✓ anna said yes
          Delete last year's build
          folders?
          rm -r dist/2025-*
          By Telegram

        21:12  ⊘ You said no · runs next
          Delete last year's build
          folders?
          rm -r dist/2025-*
          “Move them to archive/ first.
          Delete them when the size
          matches.”
          Take back

        21:14  ✓ You said yes
          Delete last year's build
          folders?
          rm -r dist/2025-*
          Ctrl+X Take back 10s",
        ),
    ] {
        let state = four_answers(cols);
        let drawn = drawing(drawn);
        assert_eq!(drawn_from(&state, "02:00  ✓", drawn.len()), drawn, "{cols}");
    }
}

/// The key stands only while it acts: typed text takes it and leaves the words, after the ten
/// seconds it loses its count, and once a run began there is nothing to take back.
#[test]
fn the_way_back_stands_only_while_it_acts() {
    let last = |state: &State| drawn_from(state, "21:14  ✓ You said yes", 1).remove(0);
    let mut state = four_answers(80);
    state.chat_view.draft = "wait".to_string();
    let row = last(&state);
    assert!(
        row.ends_with("  Take back") && !row.contains("Ctrl+X"),
        "{row:?}"
    );
    state.chat_view.draft.clear();
    state.now += 11_000;
    let row = last(&state);
    assert_eq!(
        row,
        "21:14  ✓ You said yes · runs next                               Ctrl+X Take back"
    );
    let shown = state.timelines.by_bot.get_mut("hello").expect("a read");
    let payload = shown.payload.as_mut().expect("a payload");
    payload.entries.push(TimelineEntry::Run(RunEntry {
        at: "2026-11-25T21:14:14.000Z".to_string(),
        ..run_at_work("working")
    }));
    for row in &mut state.status.rows.rows {
        row.resume_pending = false;
    }
    assert_eq!(last(&state), "21:14  ✓ You said yes");
}

/// A permission given with a yes says until when it stands, and says so when it was not kept.
#[test]
fn a_permission_given_with_a_yes_says_until_when() {
    let mut state = four_answers(80);
    let given = state.overlay_view.given.as_mut().expect("the answer");
    given.permission_until = Some(state.now + 24 * 3_600_000);
    assert_eq!(
        drawn_from(&state, "21:14  ✓", 4)[3..],
        drawing(
            "
               Not asked again until tomorrow 21:14. End it with / permissions."
        )
    );
    state.grants.generation += 1;
    state.grants.in_flight = false;
    assert_eq!(
        drawn_from(&state, "21:14  ✓", 4)[3..],
        drawing(
            "
               The permission was not kept. hello asks again next time."
        )
    );
}

/// The words sent with a no stand in the talk at once, before a read names the answer.
#[test]
fn a_no_with_words_stands_in_the_talk_at_once() {
    let mut state = four_answers(80);
    let shown = state.timelines.by_bot.get_mut("hello").expect("a read");
    let payload = shown.payload.as_mut().expect("a payload");
    let TimelineEntry::Item(item) = &mut payload.entries[3] else {
        unreachable!()
    };
    item.state = ItemState::Open;
    item.answer = None;
    let id = item.id.clone();
    let text = "Keep them this time.".to_string();
    let call = bots_tui::state::AnswerCall {
        id: id.clone(),
        text: text.clone(),
        scope: Some(Scope::Deny),
        hold: Some(10),
        target: None,
        shown: None,
    };
    state.note_sent(&call, "hello".to_string());
    let answered = Msg::Answered {
        id,
        text,
        scope: Scope::Deny,
        outcome: Ok(AnswerOk { warning: None }),
    };
    update(&mut state, answered);
    let rows = drawn_from(&state, "21:14  ⊘", 4);
    assert!(rows[0].starts_with("21:14  ⊘ You said no"), "{rows:#?}");
    assert_eq!(rows[3], "       “Keep them this time.”");
}

/// What the take back did stands in place of the answer it took.
#[test]
fn a_take_back_says_what_it_did() {
    let mut state = four_answers(80);
    for (fate, words, gone) in [
        (
            TakeBack::Reopened,
            "⊘ Taken back. The question is open again.",
            true,
        ),
        (
            TakeBack::Expired,
            "⊘ Taken back. The question had expired, no",
            true,
        ),
        (
            TakeBack::AlreadyStarted,
            "hello is already at work on it.",
            false,
        ),
    ] {
        state.overlay_view.given.as_mut().expect("the answer").fate = Some(fate);
        let page = page_rows(&state).join("\n");
        assert!(page.contains(words), "{page}");
        assert_eq!(page.contains("You said yes"), !gone, "{page}");
        let row = page.lines().find(|row| row.contains(words));
        let row = row.expect("the row is drawn").trim_start();
        assert!(row.starts_with("21:14  "), "{row}");
    }
}

/// An answer to a plain question is no approval, whatever its word is, and one that was given with
/// more than one line says how much it was.
#[test]
fn an_answer_says_what_it_was_for() {
    let mut state = four_answers(80);
    let shown = state.timelines.by_bot.get_mut("hello").expect("a read");
    let payload = shown.payload.as_mut().expect("a payload");
    let TimelineEntry::Item(item) = &mut payload.entries[3] else {
        unreachable!()
    };
    item.facts.args = Some(serde_json::json!({"command": "a\nb\nc"}));
    assert_eq!(
        drawn_from(&state, "21:14  ✓", 3)[2],
        "       Command  3 lines"
    );
    let shown = state.timelines.by_bot.get_mut("hello").expect("a read");
    let payload = shown.payload.as_mut().expect("a payload");
    let TimelineEntry::Item(item) = &mut payload.entries[3] else {
        unreachable!()
    };
    item.facts.args = None;
    assert_eq!(
        drawn_from(&state, "21:14  ✓", 3)[2],
        "       Nothing was shown."
    );
    let shown = state.timelines.by_bot.get_mut("hello").expect("a read");
    let payload = shown.payload.as_mut().expect("a payload");
    let TimelineEntry::Item(item) = &mut payload.entries[3] else {
        unreachable!()
    };
    item.facts.asks = Some("answer".to_string());
    item.answer.as_mut().expect("an answer").text = "yes".to_string();
    let rows = drawn_from(&state, "21:14  ✓", 3);
    assert!(rows[0].starts_with("21:14  ✓ You answered"), "{rows:#?}");
    assert_eq!(rows[2], "       “yes”");
}

/// A question at rest says who wants what and until when, and never its answers.
#[test]
fn a_question_at_rest_equals_the_drawing() {
    let item = serde_json::json!({
        "at": "2026-11-25T21:10:00.000Z", "kind": "item", "itemKind": null, "id": "q", "state": "open",
        "question": "Delete last year's build folders?", "options": ["Yes", "No"],
        "asks": "approval", "asked": "Delete last year's build folders?", "kindShown": "delete",
        "args": {"command": "rm -r dist/2025-*"}, "expiresAt": "2026-11-26T01:14:04.000Z"
    });
    let entry = serde_json::from_value(item).expect("an open item");
    let state = page_with(80, 40, vec![entry]);
    let rows = drawn_from(&state, "? hello wants to delete", 4);
    assert!(rows[0].ends_with("Expires in 4h"), "{rows:#?}");
    // The head row fills the terminal's width, its key hint right-aligned at the last column.
    assert_eq!(rows[0].chars().count(), 80, "{rows:#?}");
    assert_eq!(rows[1], "  Delete last year's build folders?");
    assert_eq!(rows[2], "  rm -r dist/2025-*");
    assert_eq!(rows[3], "");
    let asked = drawn_from(&state, "asked you a question", 1).remove(0);
    assert_eq!(
        asked,
        "21:10  ? asked you a question                                       Ctrl+T Steps"
    );
}
