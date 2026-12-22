// ───────────────────────────────────────────────────────────────────
// MODULE: Timeline Records
// ───────────────────────────────────────────────────────────────────

//! A run's detail opened from the page's runs, the health and settings sheets over the page, and
//! the page's expired questions folded into one group, each drawn whole at the sizes the layout
//! must hold.

use bots_tui::ids::{BotId, ItemId};
use bots_tui::keys::Key;
use bots_tui::model::{
    ItemEntry, ItemState, KeptTree, RunDelivery, RunDetail, RunEntry, RunExit, SinceApproval,
    StatusLastRun, StatusRow, TimelineEntry, TimelinePayload, Transcript,
};
use bots_tui::state::{Effect, Msg, Payload, Read, State};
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
                "FAILED",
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
                "FAILED",
                "Ran out of time",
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
    let whole = "failed, git push rejected by the remote";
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
        // The page beside the column holds the whole hint line from 70 columns; one size
        // narrower it gives the hint up.
        if cols >= 70 {
            assert!(
                group.contains("Ctrl+P expired"),
                "{cols}x{rows}: group hint missing: {group:?}"
            );
        } else {
            assert!(
                !group.contains("Ctrl+P expired"),
                "{cols}x{rows}: group hint draws without room: {group:?}"
            );
        }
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
/// line draws `RUN DETAIL` first, then the `× FAILED` row, then the `WHAT HAPPENED`,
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
    let diagnosis = flat.find("FAILED").expect("the diagnosis draws FAILED");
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
    press(&mut state, Key::Alt('s'));
    assert!(state.health.is_some(), "Alt+S opened no sheet");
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
