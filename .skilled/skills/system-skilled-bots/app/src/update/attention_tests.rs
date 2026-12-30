// ───────────────────────────────────────────────────────────────────
// MODULE: Attention Tests
// ───────────────────────────────────────────────────────────────────

//! The keys and clicks that take the operator to what needs them: the next waiting item, the
//! answer that moves on, the bots list's order, its click and its keys, the unseen count and the
//! footer that leads with the selected row's action.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::{BotId, ItemId};
use crate::keys::Key;
use crate::model::{
    parse_utc, ActivityRow, InboxItem, ItemState, RunDetail, RunExit, RunState, StatusLastRun,
    StatusPayload, StatusRow,
};
use crate::state::{
    AnswerError, AnswerOk, ChatMode, Command, FailKind, Health, Msg, Phase, Remote, RunRead, Scope,
    Size, State,
};
use crate::update::update;

// ───────────────────────────────────────────────────────────────────
// 2. FIXTURES
// ───────────────────────────────────────────────────────────────────

/// An open item of one bot, asked at one instant.
fn open(id: &str, bot: &str, at: &str) -> InboxItem {
    InboxItem {
        id: ItemId(id.to_string()),
        bot_id: bot.to_string(),
        question: format!("Question {id}?"),
        state: ItemState::Open,
        at: at.to_string(),
        ..InboxItem::default()
    }
}

/// A bot row with a last run that ended, under the given run id.
fn bot(id: &str, run: &str) -> StatusRow {
    StatusRow {
        kind: "bot".to_string(),
        bot_id: id.to_string(),
        state: "ok".to_string(),
        last_run: Some(StatusLastRun {
            run_id: Some(run.to_string()),
            dispatched_at: Some("2026-12-01T00:00:00.000Z".to_string()),
            exit_reason: Some("done".to_string()),
            ..StatusLastRun::default()
        }),
        ..StatusRow::default()
    }
}

/// A desktop-wide state on the page with three bots, two items waiting and a first status read
/// landed, so the bots list draws.
fn desk() -> State {
    let mut state = State {
        size: Size {
            cols: 140,
            rows: 40,
        },
        status: Remote {
            rows: StatusPayload {
                rows: vec![bot("alpha", "r1"), bot("beta", "r1"), bot("gamma", "r1")],
                ..StatusPayload::default()
            },
            last_ok_at: Some(1),
            ..Remote::default()
        },
        inbox: Remote {
            rows: vec![
                open("i1", "gamma", "2026-12-01T00:01:00.000Z"),
                open("i2", "beta", "2026-12-01T00:02:00.000Z"),
            ],
            last_ok_at: Some(1),
            ..Remote::default()
        },
        mouse: true,
        ..State::default()
    };
    state.chat_view.bot = Some(BotId("alpha".to_string()));
    crate::state::baseline_seen(&mut state);
    state
}

/// The rows of one whole frame of the screen.
fn bots_frame(state: &State) -> Vec<String> {
    bots_frame_with(state, &crate::Options::default())
}

/// The same frame, drawn with these options.
fn bots_frame_with(state: &State, options: &crate::Options) -> Vec<String> {
    let backend = ratatui::backend::TestBackend::new(state.size.cols, state.size.rows);
    let mut terminal = ratatui::Terminal::new(backend).expect("the test terminal opens");
    terminal
        .draw(|frame| crate::screens::draw(frame, state, options))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer();
    (0..state.size.rows)
        .map(|y| {
            (0..state.size.cols)
                .map(|x| buffer[(x, y)].symbol())
                .collect()
        })
        .collect()
}

/// Presses one key.
fn press(state: &mut State, key: Key) {
    update(state, Msg::Key(key));
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

/// The item the open prompt answers and whether it answers on the bot page's card.
fn landed(state: &State) -> Option<(String, bool)> {
    state
        .overlay
        .as_ref()
        .map(|open| (open.item_id.0.clone(), state.overlay_view.on_card))
}

/// One key goes to the next bot that needs you in the list's order, shows its page and puts the
/// cursor on its question's card with nothing armed; the same key on a card moves to the next one.
#[test]
fn alt_n_lands_on_the_next_waiting_bots_card() {
    let mut state = desk();
    press(&mut state, Key::Alt('n'));
    assert_eq!(state.chat_view.bot, Some(BotId("gamma".to_string())));
    assert_eq!(landed(&state), Some(("i1".to_string(), true)));
    press(&mut state, Key::Alt('n'));
    assert_eq!(state.chat_view.bot, Some(BotId("beta".to_string())));
    assert_eq!(landed(&state), Some(("i2".to_string(), true)));
    press(&mut state, Key::Alt('n'));
    assert_eq!(
        landed(&state),
        Some(("i1".to_string(), true)),
        "the walk wraps"
    );

    // A shown bot that waits gets the cursor on its own card first.
    let mut waiting = desk();
    waiting.chat_view.bot = Some(BotId("gamma".to_string()));
    press(&mut waiting, Key::Alt('n'));
    assert_eq!(landed(&waiting), Some(("i1".to_string(), true)));

    // The key also reaches a composer that is being typed in; the words typed on the page left
    // behind stay with that tab and the called-up bot's page starts with its own empty draft.
    let mut typing = desk();
    typing.chat_view.mode = ChatMode::Typing;
    typing.chat_view.draft = "half a line".to_string();
    press(&mut typing, Key::Alt('n'));
    assert!(typing.overlay.is_some());
    assert_eq!(typing.chat_view.bot, Some(BotId("gamma".to_string())));
    assert!(typing.chat_view.draft.is_empty());
    crate::update::tabs::open_or_focus(&mut typing, "alpha");
    assert_eq!(typing.chat_view.draft, "half a line");

    // With nothing waiting the key says so and moves nothing.
    let mut quiet = desk();
    quiet.inbox.rows.clear();
    press(&mut quiet, Key::Alt('n'));
    assert!(quiet.overlay.is_none());
    assert_eq!(quiet.chat_view.bot, Some(BotId("alpha".to_string())));
}

/// An answer that lands on a card leaves a receipt and keeps the answered
/// bot shown, so the selection follows it.
#[test]
fn a_landed_card_answer_leaves_a_receipt_and_keeps_the_bot() {
    let mut state = desk();
    // The walk goes longest-waiting first, so the key reaches beta's card on the second press.
    press(&mut state, Key::Alt('n'));
    press(&mut state, Key::Alt('n'));
    assert_eq!(
        state.overlay.as_ref().map(|open| open.item_id.0.as_str()),
        Some("i2")
    );
    if let Some(open) = state.overlay.as_mut() {
        open.phase = Phase::Sending;
    }
    state.pending_answers.push(ItemId("i2".to_string()));
    update(
        &mut state,
        Msg::Answered {
            id: ItemId("i2".to_string()),
            text: "approve".to_string(),
            scope: Scope::Once,
            outcome: Ok(AnswerOk { warning: None }),
        },
    );
    assert!(state.overlay.is_none());
    let receipt = state.receipt.as_ref().expect("a receipt");
    assert_eq!(receipt.words, "You said yes");
    assert_eq!(receipt.bot, "beta");
    assert_eq!(state.chat_view.bot, Some(BotId("beta".to_string())));
    // The answered bot no longer waits, so the list moves it below the bot that does,
    // and the shown bot is still the one answered.
    let order: Vec<&str> = crate::state::bots_by_attention(&state)
        .into_iter()
        .map(|row| row.bot_id.as_str())
        .collect();
    assert_eq!(order.first(), Some(&"gamma"));
    assert_eq!(crate::state::shown_bot(&state), Some("beta"));
    // The list draws the answered bot under its new group, never as one that waits.
    let group = crate::state::bots_by_attention(&state)
        .into_iter()
        .find(|row| row.bot_id == "beta")
        .map(|row| crate::state::group_of(&state, row))
        .expect("beta has a status row");
    assert_ne!(group, crate::state::Group::NeedsYou);
    let entries = crate::screens::bot_panel::list_window(&state, 200);
    assert!(
        entries.contains(&crate::screens::bot_panel::ListEntry::Bot(
            "beta".to_string()
        )),
        "{entries:?}"
    );
}

/// The bots list puts the bots with a waiting item first, the longest-waiting question first,
/// ahead of the rest.
#[test]
fn the_bots_list_sorts_by_attention() {
    let state = desk();
    let order: Vec<&str> = crate::state::bots_by_attention(&state)
        .into_iter()
        .map(|row| row.bot_id.as_str())
        .collect();
    assert_eq!(order, ["gamma", "beta", "alpha"]);
    let look = crate::style::look::Look::new(
        &crate::style::sheet::SHEET,
        crate::style::look::Tier::C16,
        false,
        true,
    );
    let lines: Vec<String> = crate::screens::bot_panel::list_lines(&state, &look, 140, 40)
        .iter()
        .map(|line| {
            line.spans
                .iter()
                .map(|span| span.content.as_ref())
                .collect()
        })
        .collect();
    let first = |name: &str| lines.iter().position(|line| line.contains(name));
    assert!(
        first("gamma") < first("beta") && first("beta") < first("alpha"),
        "{lines:#?}"
    );
}

/// A click on a bot's line in the list layer switches the page to that bot and closes the list,
/// and Alt+J and Alt+K step through the bots in the list's order.
#[test]
fn a_click_or_alt_j_k_selects_a_bot() {
    let mut state = desk();
    // The list opens as a layer over the whole terminal; a click on a bot's row shows that bot.
    press(&mut state, Key::Alt('s'));
    assert!(state.list_open, "Alt+S opens the list");
    let frame = bots_frame(&state);
    let beta_row = frame
        .iter()
        .position(|row| row.contains("beta"))
        .expect("beta is drawn in the list") as u16;
    let click = Msg::Click {
        column: 6,
        row: beta_row,
    };
    update(&mut state, click.clone());
    assert!(state.list_open, "the first click only picks");
    update(&mut state, click);
    assert_eq!(state.chat_view.bot, Some(BotId("beta".to_string())));
    assert!(!state.list_open, "the list closes over the picked bot");
    press(&mut state, Key::Alt('j'));
    assert_eq!(state.chat_view.bot, Some(BotId("alpha".to_string())));
    press(&mut state, Key::Alt('j'));
    assert_eq!(
        state.chat_view.bot,
        Some(BotId("gamma".to_string())),
        "wraps"
    );
    press(&mut state, Key::Alt('k'));
    assert_eq!(state.chat_view.bot, Some(BotId("alpha".to_string())));
}

/// Alt+S over an open question card folds the card away, as the fold key does, and opens the bots
/// list; closing the list with Esc on the same bot brings the question back with nothing chosen,
/// and no key on either way sends an answer.
#[test]
fn alt_s_over_a_card_folds_it_for_the_list_and_esc_brings_it_back() {
    let mut state = desk();
    // Alt+N opens gamma's waiting question on its card.
    press(&mut state, Key::Alt('n'));
    assert_eq!(landed(&state), Some(("i1".to_string(), true)));
    let effects = update(&mut state, Msg::Key(Key::Alt('s')));
    assert!(state.list_open, "Alt+S opens the list over the open card");
    assert!(state.overlay.is_none(), "the card is folded away");
    assert!(state.card.is_none(), "no card stands under the list");
    assert_eq!(
        state.closed_questions,
        vec![ItemId("i1".to_string())],
        "the question waits folded"
    );
    assert!(
        !effects
            .iter()
            .any(|effect| matches!(effect, crate::state::Effect::SendAnswer(_))),
        "Alt+S sent an answer: {effects:?}"
    );
    let effects = update(&mut state, Msg::Key(Key::Esc));
    assert!(!state.list_open, "Esc closes the list");
    assert_eq!(
        landed(&state),
        Some(("i1".to_string(), true)),
        "the question comes back on the same bot"
    );
    assert!(
        state.closed_questions.is_empty(),
        "the question rests no more"
    );
    assert!(
        !effects
            .iter()
            .any(|effect| matches!(effect, crate::state::Effect::SendAnswer(_))),
        "Esc sent an answer: {effects:?}"
    );
    // Choosing another bot in the list leaves the question folded and waiting.
    let mut state = desk();
    press(&mut state, Key::Alt('n'));
    press(&mut state, Key::Alt('s'));
    assert!(state.list_open);
    let frame = bots_frame(&state);
    let beta_row = frame
        .iter()
        .position(|row| row.contains("beta"))
        .expect("beta is drawn in the list") as u16;
    let click = Msg::Click {
        column: 6,
        row: beta_row,
    };
    update(&mut state, click.clone());
    let effects = update(&mut state, click);
    assert_eq!(state.chat_view.bot, Some(BotId("beta".to_string())));
    assert!(!state.list_open, "the list closes over the picked bot");
    assert_eq!(
        state.closed_questions,
        vec![ItemId("i1".to_string())],
        "gamma's question stays folded and waiting"
    );
    assert!(
        !effects
            .iter()
            .any(|effect| matches!(effect, crate::state::Effect::SendAnswer(_))),
        "the click sent an answer: {effects:?}"
    );
}

/// A run that ends while another bot is shown counts as unseen, and showing the bot clears it.
#[test]
fn an_unseen_run_counts_on_the_activity_tab_until_its_bot_is_shown() {
    let mut state = desk();
    state.status.rows.rows[1] = bot("beta", "r2");
    update(
        &mut state,
        Msg::Resize {
            cols: 140,
            rows: 40,
        },
    );
    assert_eq!(crate::state::unseen_count(&state), 1);

    state.chat_view.bot = Some(BotId("beta".to_string()));
    update(
        &mut state,
        Msg::Resize {
            cols: 140,
            rows: 40,
        },
    );
    assert_eq!(crate::state::unseen_count(&state), 0);
    // A bot a later status read names for the first time brings its finished run in as news.
    state.status.rows.rows.push(bot("delta", "r1"));
    crate::state::baseline_seen(&mut state);
    assert_eq!(crate::state::unseen_count(&state), 1);
}

/// On a question card that takes the whole window the footer leads with the key that answers it.
/// A card boxed on a wide conversation names its keys inside its own box instead, so the footer
/// is read where the question takes the window.
#[test]
fn the_footer_leads_with_the_cards_action() {
    let footer = |state: &State| {
        let frame = bots_frame(state);
        frame.last().cloned().unwrap_or_default()
    };
    let mut state = desk();
    state.size = Size { cols: 59, rows: 24 };
    // A question long enough that the screen cannot hold its whole head with every option row,
    // so the card really takes the window at this size, with its keys on the footer row.
    state.inbox.rows[0].question = "Should the nightly report keep its seven small tables or move every number into one very wide chart that readers can sort by team, week and region, given that prints lose colour, phones cut long rows and Ada asked twice for fewer pages before Friday 9 January? The report goes to every team lead each Monday, and the wide chart was asked for twice already, once by Ada and once by the prints that lose their colour on the second page, so the question is whether the tables stay or every number moves into the one chart readers can sort by team, week and region before the next report goes out on Monday morning and the month is closed.".to_string();
    press(&mut state, Key::Alt('n'));
    assert!(
        crate::layout::chat::question_page(&state),
        "the question takes the window"
    );
    let fresh = footer(&state);
    assert!(fresh.starts_with(" ANSWER    3 No"), "{fresh}");
    press(&mut state, Key::Char('3'));
    let chosen = footer(&state);
    assert!(chosen.starts_with(" ANSWER    Enter Send No"), "{chosen}");
}
/// A send that ends on the page names its bot and `done` on the status row, and a background
/// run that ends while the page is shown names its bot too, because every page reads Activity.
#[test]
fn the_finish_line_draws_on_the_chat_tab() {
    let look = crate::style::look::Look::new(
        &crate::style::sheet::SHEET,
        crate::style::look::Tier::C16,
        false,
        true,
    );
    let mut state = desk();
    state.now = 10_000;
    update(
        &mut state,
        Msg::ChatSent {
            bot: BotId("alpha".to_string()),
            conversation: None,
            text: "hello".to_string(),
            outcome: Ok(crate::state::ChatOk {
                code: 0,
                warning: None,
            }),
        },
    );
    let text = crate::components::status_line::status_text(&state, &look);
    assert!(text.contains("alpha done"), "{text:?}");

    // The poll on the page reads Activity, so a run seen working and then done is named.
    let mut state = desk();
    state.checkout = Some("/r/desk".to_string());
    let effects = crate::update::reads::refresh(&mut state);
    let reads_activity = effects.iter().any(|effect| match effect {
        crate::state::Effect::FetchRefresh { reads, .. } => reads
            .iter()
            .any(|(surface, _)| *surface == crate::ids::Surface::Activity),
        crate::state::Effect::Fetch { surface, .. } => *surface == crate::ids::Surface::Activity,
        _ => false,
    });
    assert!(reads_activity, "{effects:?}");
}

/// A send that ends names its bot once, and the Activity read that later sees the same run go from
/// working to done does not stand the line again, so it holds its five seconds.
#[test]
fn a_finished_send_holds_its_window_once() {
    use crate::model::ActivityGroup;
    let mut state = desk();
    state.now = 10_000;
    let row = |state: RunState| ActivityRow {
        bot_id: "alpha".to_string(),
        state,
        run_id: Some("r9".to_string()),
        at: "2026-12-01T00:03:00.000Z".to_string(),
        ..ActivityRow::default()
    };
    let group = |state: RunState| ActivityGroup {
        id: "today".to_string(),
        title: "Today".to_string(),
        rows: vec![row(state)],
    };
    state.activity.rows = vec![group(RunState::Working)];
    update(
        &mut state,
        Msg::ChatSent {
            bot: BotId("alpha".to_string()),
            conversation: None,
            text: "hello".to_string(),
            outcome: Ok(crate::state::ChatOk {
                code: 0,
                warning: None,
            }),
        },
    );
    let until = state.finished.as_ref().map(|finished| finished.until);
    assert_eq!(until, Some(10_000 + crate::state::FINISHED_MS));

    state.now = 13_000;
    let generation = state.activity.generation;
    update(
        &mut state,
        Msg::Fetched {
            surface: crate::ids::Surface::Activity,
            generation,
            outcome: Ok(crate::state::Read {
                payload: crate::state::Payload::Activity(vec![group(RunState::Done)]),
                warning: None,
            }),
        },
    );
    assert_eq!(
        state.finished.as_ref().map(|finished| finished.until),
        until,
        "the read re-armed the line"
    );
}

/// A chat send names its run once, and the Activity read that later sees the same run finish
/// stays quiet whether it lands inside the line's window or after it has closed.
#[test]
fn a_finished_send_is_named_once_when_the_read_lands_late() {
    use crate::model::ActivityGroup;
    for read_at in [13_000, 16_000] {
        let mut state = desk();
        state.now = 10_000;
        let row = |state: RunState| ActivityRow {
            bot_id: "alpha".to_string(),
            state,
            run_id: Some("r9".to_string()),
            at: "2026-12-01T00:03:00.000Z".to_string(),
            ..ActivityRow::default()
        };
        let group = |state: RunState| ActivityGroup {
            id: "today".to_string(),
            title: "Today".to_string(),
            rows: vec![row(state)],
        };
        state.activity.rows = vec![group(RunState::Working)];
        update(
            &mut state,
            Msg::ChatSent {
                bot: BotId("alpha".to_string()),
                conversation: None,
                text: "hello".to_string(),
                outcome: Ok(crate::state::ChatOk {
                    code: 0,
                    warning: None,
                }),
            },
        );
        let until = state.finished.as_ref().map(|finished| finished.until);
        state.now = read_at;
        let generation = state.activity.generation;
        update(
            &mut state,
            Msg::Fetched {
                surface: crate::ids::Surface::Activity,
                generation,
                outcome: Ok(crate::state::Read {
                    payload: crate::state::Payload::Activity(vec![group(RunState::Done)]),
                    warning: None,
                }),
            },
        );
        assert_eq!(
            state.finished.as_ref().map(|finished| finished.until),
            until,
            "the read at {read_at} named the run again"
        );
    }
}

/// A send names only its own run: another run of the same bot that was at work when the send
/// returned still draws its own finish when a later read sees it end.
#[test]
fn a_send_leaves_another_run_of_its_bot_to_finish_on_its_own() {
    use crate::model::{parse_utc, ActivityGroup};
    let mut state = desk();
    state.now = 10_000;
    let row = |run: &str, state: RunState, at: &str| ActivityRow {
        bot_id: "alpha".to_string(),
        state,
        run_id: Some(run.to_string()),
        at: at.to_string(),
        ..ActivityRow::default()
    };
    let group = |rows: Vec<ActivityRow>| {
        vec![ActivityGroup {
            id: "today".to_string(),
            title: "Today".to_string(),
            rows,
        }]
    };
    let scheduled = "2026-12-01T00:01:00.000Z";
    let sent = "2026-12-01T00:05:00.000Z";
    state.activity.rows = group(vec![row("s1", RunState::Working, scheduled)]);
    state.chat_view.sending = Some(crate::state::ChatSending {
        bot: BotId("alpha".to_string()),
        text: "hello".to_string(),
        removed: 0,
        started_at: parse_utc(sent).expect("the time parses"),
    });
    update(
        &mut state,
        Msg::ChatSent {
            bot: BotId("alpha".to_string()),
            conversation: None,
            text: "hello".to_string(),
            outcome: Ok(crate::state::ChatOk {
                code: 0,
                warning: None,
            }),
        },
    );
    let read = |state: &mut State, rows: Vec<ActivityGroup>| {
        let generation = state.activity.generation;
        update(
            state,
            Msg::Fetched {
                surface: crate::ids::Surface::Activity,
                generation,
                outcome: Ok(crate::state::Read {
                    payload: crate::state::Payload::Activity(rows),
                    warning: None,
                }),
            },
        );
    };
    state.now = 13_000;
    read(
        &mut state,
        group(vec![
            row("r9", RunState::Done, "2026-12-01T00:05:30.000Z"),
            row("s1", RunState::Working, scheduled),
        ]),
    );
    state.now = 73_000;
    read(
        &mut state,
        group(vec![
            row("r9", RunState::Done, "2026-12-01T00:05:30.000Z"),
            row("s1", RunState::Done, scheduled),
        ]),
    );
    assert_eq!(
        state.finished.as_ref().map(|finished| finished.until),
        Some(73_000 + crate::state::FINISHED_MS),
        "the scheduled run's finish was taken for the send's"
    );
}

/// The walk keeps its order across a status read that lands between two steps, so a failed bot
/// shown on the way still holds its place until the walk ends.
#[test]
fn alt_j_keeps_its_order_across_a_status_read() {
    let mut state = desk();
    state.inbox.rows = vec![open("i1", "w", "2026-12-01T00:01:00.000Z")];
    let failed = |id: &str, run: &str| {
        let mut row = bot(id, run);
        if let Some(last) = row.last_run.as_mut() {
            last.exit_reason = Some("failed".to_string());
            last.exit_class = Some("author".to_string());
        }
        row
    };
    state.status.rows.rows = vec![
        bot("w", "r1"),
        bot("x", "r1"),
        bot("y", "r1"),
        failed("f", "r1"),
    ];
    state.seen_runs.clear();
    crate::state::baseline_seen(&mut state);
    state.status.rows.rows[3] = failed("f", "r2");
    state.chat_view.bot = Some(BotId("w".to_string()));
    let shown = |state: &State| {
        state
            .chat_view
            .bot
            .as_ref()
            .map(|bot| bot.0.clone())
            .unwrap_or_default()
    };
    let mut walk = vec![shown(&state)];
    for step in 0..4 {
        press(&mut state, Key::Alt('j'));
        walk.push(shown(&state));
        if step == 0 {
            let rows = state.status.rows.clone();
            let generation = state.status.generation;
            update(
                &mut state,
                Msg::Fetched {
                    surface: crate::ids::Surface::Status,
                    generation,
                    outcome: Ok(crate::state::Read {
                        payload: crate::state::Payload::Status(rows),
                        warning: None,
                    }),
                },
            );
        }
    }
    assert_eq!(walk, ["w", "f", "x", "y", "w"]);

    // Any other key ends the walk, and the failed bot it showed keeps the Failed group, which a
    // seen run does not leave, right after the bot whose item waits.
    press(&mut state, Key::Down);
    let order: Vec<String> = crate::state::bots_by_attention(&state)
        .into_iter()
        .map(|row| row.bot_id.clone())
        .collect();
    assert_eq!(order.get(1).map(String::as_str), Some("f"), "{order:?}");
}

/// Alt+J walks the list in the order it stood before each step, so a failed bot that stops
/// being news once it is shown does not drop to the bottom and make the walk skip the bots after
/// it.
#[test]
fn alt_j_walks_past_an_unseen_bot_without_skipping() {
    let mut state = desk();
    state.inbox.rows = vec![open("i1", "w", "2026-12-01T00:01:00.000Z")];
    let failed = |id: &str, run: &str| {
        let mut row = bot(id, run);
        if let Some(last) = row.last_run.as_mut() {
            last.exit_reason = Some("failed".to_string());
            last.exit_class = Some("author".to_string());
        }
        row
    };
    state.status.rows.rows = vec![
        bot("w", "r1"),
        bot("x", "r1"),
        bot("y", "r1"),
        failed("f", "r1"),
    ];
    state.seen_runs.clear();
    crate::state::baseline_seen(&mut state);
    state.status.rows.rows[3] = failed("f", "r2");
    state.chat_view.bot = Some(BotId("w".to_string()));
    let order: Vec<String> = crate::state::bots_by_attention(&state)
        .into_iter()
        .map(|row| row.bot_id.clone())
        .collect();
    assert_eq!(order, ["w", "f", "x", "y"]);
    let mut walk = vec!["w".to_string()];
    for _ in 0..4 {
        press(&mut state, Key::Alt('j'));
        walk.push(
            state
                .chat_view
                .bot
                .as_ref()
                .map(|bot| bot.0.clone())
                .unwrap_or_default(),
        );
    }
    assert_eq!(walk, ["w", "f", "x", "y", "w"]);
}

/// A half-typed answer left behind by the next-waiting key comes back when its prompt opens again.
#[test]
fn alt_n_keeps_a_half_typed_answer() {
    let mut state = desk();
    press(&mut state, Key::Alt('n'));
    press(&mut state, Key::Char('o'));
    press(&mut state, Key::Char('k'));
    assert_eq!(state.card.as_ref().map(|card| card.words()), Some("ok"));
    press(&mut state, Key::Alt('n'));
    assert_eq!(
        state.overlay.as_ref().map(|open| open.item_id.0.as_str()),
        Some("i2")
    );
    press(&mut state, Key::Alt('n'));
    let open = state.overlay.as_ref().expect("the prompt is open");
    assert_eq!(open.item_id.0, "i1");
    let card = state.card.as_ref().expect("the card is open");
    assert_eq!(card.words(), "ok", "the typed answer came back");
    assert_eq!(card.caret(), 2);
}

/// Whether any effect writes: an answer, a verb or a chat send, the effects nothing here may ask
/// for before the operator presses Enter.
fn writes(effects: &[crate::state::Effect]) -> bool {
    use crate::state::Effect;
    effects.iter().any(|effect| {
        matches!(
            effect,
            Effect::Answer { .. }
                | Effect::Verb { .. }
                | Effect::ChatSend { .. }
                | Effect::ChatSendTo { .. }
        )
    })
}

/// The command menu lists each waiting question as an `answer` entry, oldest first, after the
/// commands and before the keys, with its text made printable; with nothing waiting it lists none.
#[test]
fn the_menu_lists_each_waiting_item_oldest_first() {
    let mut state = desk();
    state.inbox.rows[1].question = "Merge\u{1b}[31m now?".to_string();
    press(&mut state, Key::Ctrl('p'));
    let listed = crate::state::palette_listed(&state);
    let answers: Vec<(usize, &str)> = listed
        .iter()
        .enumerate()
        .filter(|(_, entry)| matches!(entry.command, Command::Answer(_)))
        .map(|(at, entry)| (at, entry.detail.as_str()))
        .collect();
    assert_eq!(
        answers
            .iter()
            .map(|(_, detail)| *detail)
            .collect::<Vec<_>>(),
        ["gamma: Question i1?", "beta: Merge?[31m now?"],
        "{listed:?}"
    );
    let bot = listed
        .iter()
        .position(|entry| entry.command == Command::Health)
        .expect("the health command is listed");
    let first_key = listed
        .iter()
        .position(|entry| matches!(entry.command, Command::Key(_)))
        .expect("the keys are listed");
    assert!(answers.iter().all(|(at, _)| *at > bot && *at < first_key));

    // A question the payload left empty still lists its item, named by its bot, so it stays
    // reachable from the menu.
    let mut blank = desk();
    blank.inbox.rows[0].question = String::new();
    press(&mut blank, Key::Ctrl('p'));
    assert!(crate::state::palette_listed(&blank).iter().any(|entry| {
        entry.command == Command::Answer(ItemId("i1".to_string())) && entry.detail == "gamma: "
    }));

    let mut quiet = desk();
    quiet.inbox.rows.clear();
    press(&mut quiet, Key::Ctrl('p'));
    assert!(!crate::state::palette_listed(&quiet)
        .iter()
        .any(|entry| matches!(entry.command, Command::Answer(_))));
}

/// Choosing an `answer` entry lands where the next-waiting key would: that bot's page with the
/// cursor on its question's card, with the menu closed and nothing sent or armed. A typed bot name
/// narrows the list to its question first.
#[test]
fn a_menu_answer_lands_where_alt_n_would() {
    let mut walked = desk();
    press(&mut walked, Key::Alt('n'));

    let mut state = desk();
    press(&mut state, Key::Ctrl('p'));
    for c in "gamma".chars() {
        press(&mut state, Key::Char(c));
    }
    let listed = crate::state::palette_listed(&state);
    assert_eq!(
        listed.first().map(|entry| entry.command.clone()),
        Some(Command::Answer(ItemId("i1".to_string()))),
        "{listed:?}"
    );
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(!writes(&effects), "{effects:?}");
    assert!(state.palette.is_none());
    assert_eq!(state.chat_view.bot, walked.chat_view.bot);
    assert_eq!(landed(&state), landed(&walked));
    assert_eq!(
        state.overlay.as_ref().map(|open| open.item_id.0.as_str()),
        Some("i1")
    );
}

/// A question whose word opens with the typed letters never outranks the key those letters name,
/// nor arms Enter: `ref` runs `refresh` with the answer listed below it, and a needle only the
/// question holds lists the answer with no row armed, so Enter opens nothing.
#[test]
fn a_question_word_never_arms_its_answer() {
    let mut state = desk();
    state.inbox.rows[0].question = "refresh the docs?".to_string();
    press(&mut state, Key::Ctrl('p'));
    for c in "ref".chars() {
        press(&mut state, Key::Char(c));
    }
    let listed = crate::state::palette_listed(&state);
    assert_eq!(
        listed.first().map(|entry| entry.command.clone()),
        Some(Command::Key("refresh")),
        "{listed:?}"
    );
    assert!(
        listed
            .iter()
            .any(|entry| entry.command == Command::Answer(ItemId("i1".to_string()))),
        "the question still lists its answer: {listed:?}"
    );
    assert!(crate::state::palette_armed(&state));
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(state.palette.is_none());
    assert!(state.overlay.is_none(), "no prompt opened");
    assert!(
        effects
            .iter()
            .any(|effect| matches!(effect, crate::state::Effect::FetchRefresh { .. })),
        "{effects:?}"
    );

    let mut state = desk();
    state.inbox.rows[0].question = "refresh the docs?".to_string();
    press(&mut state, Key::Ctrl('p'));
    for c in "docs".chars() {
        press(&mut state, Key::Char(c));
    }
    let listed = crate::state::palette_listed(&state);
    assert_eq!(
        listed.first().map(|entry| entry.command.clone()),
        Some(Command::Answer(ItemId("i1".to_string()))),
        "{listed:?}"
    );
    assert!(!crate::state::palette_armed(&state));
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(!writes(&effects), "{effects:?}");
    assert!(state.overlay.is_none(), "an unarmed Enter opens no prompt");
}

/// A desk whose shown bot, beta, ended its last run `r9` as failed, with the reason the status
/// read gives it.
fn failed_on_activity(reason: Option<&str>, detail: Option<&str>) -> State {
    let mut state = desk();
    state.zone = crate::state::Zone::Panel;
    state.chat_view.bot = Some(BotId("beta".to_string()));
    if let Some(row) = state
        .status
        .rows
        .rows
        .iter_mut()
        .find(|row| row.bot_id == "beta")
    {
        row.last_run = Some(StatusLastRun {
            run_id: Some("r9".to_string()),
            dispatched_at: Some("2026-12-01T00:03:00.000Z".to_string()),
            exit_reason: reason.map(str::to_string),
            exit_class: Some(detail.unwrap_or("author").to_string()),
        });
    }
    state
}

/// Asks why through the menu the list opens for its picked bot.
fn ask_why_in_list(state: &mut State) -> Vec<crate::state::Effect> {
    let mut effects = update(state, Msg::Key(Key::Char('/')));
    for c in "why".chars() {
        effects.extend(update(state, Msg::Key(Key::Char(c))));
    }
    // The menu draws before its Enter counts.
    state.footer_unseen = false;
    effects.extend(update(state, Msg::Key(Key::Enter)));
    effects
}

/// In the list on a bot whose last run failed, the ask key puts an unsent line naming the run and its
/// reason in the message box, ready to send with Enter.
#[test]
fn a_failed_row_becomes_an_unsent_chat_draft() {
    let mut state = failed_on_activity(Some("timeout"), Some("budget"));
    let effects = ask_why_in_list(&mut state);
    assert!(!writes(&effects), "{effects:?}");
    assert_eq!(state.chat_view.bot, Some(BotId("beta".to_string())));
    assert_eq!(
        state.chat_view.draft,
        "Run r9 failed: timeout (budget). What went wrong?"
    );
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
    assert_eq!(state.chat_view.caret, state.chat_view.draft.chars().count());

    // A bot the page cannot reach has no conversation to ask in, so the key does nothing.
    let mut stranger = failed_on_activity(Some("timeout"), None);
    stranger.chat_view.bot = Some(BotId("zeta".to_string()));
    ask_why_in_list(&mut stranger);
    assert!(stranger.chat_view.draft.is_empty());
}

/// In the list the key asks about the shown bot's last run, the one the list marks, and the
/// menu names it there.
#[test]
fn the_shown_bots_failed_run_becomes_a_draft_from_another_tab() {
    let mut state = desk();
    state.zone = crate::state::Zone::Panel;
    if let Some(run) = state.status.rows.rows[0].last_run.as_mut() {
        run.exit_reason = Some("hub-down".to_string());
        run.exit_class = Some("hub".to_string());
    }
    let effects = ask_why_in_list(&mut state);
    assert!(!writes(&effects), "{effects:?}");
    assert_eq!(state.chat_view.bot, Some(BotId("alpha".to_string())));
    assert_eq!(
        state.chat_view.draft,
        "Run r1 failed: hub-down (hub). What went wrong?"
    );

    // A last run that ended well offers nothing.
    let mut calm = desk();
    calm.zone = crate::state::Zone::Panel;
    ask_why_in_list(&mut calm);
    assert!(calm.chat_view.draft.is_empty());
}

/// A draft already in the composer is set aside as Ctrl+S would set it aside, never overwritten,
/// and with a set-aside draft already held the composer is left as it stands.
#[test]
fn the_failure_draft_sets_a_typed_draft_aside() {
    let mut state = failed_on_activity(Some("timeout"), None);
    state.chat_view.draft = "half a line".to_string();
    ask_why_in_list(&mut state);
    assert_eq!(
        state.chat_view.draft,
        "Run r9 failed: timeout (author). What went wrong?"
    );
    assert_eq!(state.chat_view.stash, "half a line");
    let notice = state.toast.as_ref().map(|toast| toast.text.as_str());
    assert!(
        notice.is_some_and(|text| text.contains("Ctrl+S")),
        "{notice:?}"
    );

    // A second press finds its own line in the composer and sets nothing more aside.
    state.chat_view.mode = ChatMode::Main;
    state.zone = crate::state::Zone::Panel;
    ask_why_in_list(&mut state);
    assert_eq!(state.chat_view.stash, "half a line");

    let mut full = failed_on_activity(Some("timeout"), None);
    full.chat_view.draft = "mine".to_string();
    full.chat_view.stash = "older".to_string();
    ask_why_in_list(&mut full);
    assert_eq!(full.chat_view.draft, "mine");
    assert_eq!(full.chat_view.stash, "older");
    let notice = full.toast.as_ref().map(|toast| toast.text.as_str());
    assert!(
        notice.is_some_and(|text| text.contains("not written")),
        "{notice:?}"
    );
}

/// Gives one bot of the desk a new last run, as a status read that lands would.
fn new_run(state: &mut State, bot_id: &str, run: &str) {
    if let Some(row) = state
        .status
        .rows
        .rows
        .iter_mut()
        .find(|row| row.bot_id == bot_id)
    {
        *row = bot(bot_id, run);
    }
}

/// Whether one bot of the desk reads as unseen.
fn reads_unseen(state: &State, bot_id: &str) -> bool {
    state
        .status
        .rows
        .rows
        .iter()
        .find(|row| row.bot_id == bot_id)
        .is_some_and(|row| crate::state::unseen(state, row))
}

/// While the terminal has lost focus the shown bot's new run stays unseen, and the report that
/// brings focus back marks it seen. A bot the pane stopped showing meanwhile stays unseen.
#[test]
fn focus_a_run_that_lands_unfocused_stays_unseen_until_focus_returns() {
    let mut state = desk();
    update(&mut state, Msg::Focus { focused: false });
    assert_eq!(state.focus, crate::state::Focus::Unfocused);
    new_run(&mut state, "alpha", "r2");
    update(&mut state, Msg::Branch { name: None });
    assert!(reads_unseen(&state, "alpha"), "marked seen while unfocused");
    update(&mut state, Msg::Focus { focused: true });
    assert_eq!(state.focus, crate::state::Focus::Focused);
    assert!(!reads_unseen(&state, "alpha"), "focus came back unseen");

    // A run that lands unfocused on a bot the pane no longer shows when focus returns stays news.
    let mut state = desk();
    update(&mut state, Msg::Focus { focused: false });
    new_run(&mut state, "alpha", "r2");
    update(&mut state, Msg::Branch { name: None });
    state.chat_view.bot = Some(BotId("beta".to_string()));
    update(&mut state, Msg::Focus { focused: true });
    assert!(
        reads_unseen(&state, "alpha"),
        "a bot not shown was marked seen"
    );
}

/// A terminal that never reported focus marks the shown run seen at once, as the screen always
/// did, and so does a focused one.
#[test]
fn focus_unknown_and_focused_mark_the_shown_run_at_once() {
    let mut state = desk();
    assert_eq!(state.focus, crate::state::Focus::Unknown);
    new_run(&mut state, "alpha", "r2");
    update(&mut state, Msg::Branch { name: None });
    assert!(
        !reads_unseen(&state, "alpha"),
        "unknown focus left the run unseen"
    );

    let mut state = desk();
    update(&mut state, Msg::Focus { focused: true });
    new_run(&mut state, "alpha", "r2");
    update(&mut state, Msg::Branch { name: None });
    assert!(
        !reads_unseen(&state, "alpha"),
        "focused left the run unseen"
    );
    // A bot the pane does not show stays news whatever the focus.
    new_run(&mut state, "beta", "r2");
    update(&mut state, Msg::Branch { name: None });
    assert!(reads_unseen(&state, "beta"));
}

/// A bot with an old question and a newer one ranks by the old one, so the waiting group lists
/// the question that has waited longest first even when that bot also asked something since, and
/// the next-waiting walk reaches that question first.
#[test]
fn a_bot_with_two_questions_ranks_by_its_oldest() {
    let mut state = desk();
    state.inbox.rows = vec![
        open("a-new", "a", "2026-12-01T00:15:00.000Z"),
        open("a-old", "a", "2026-12-01T00:01:00.000Z"),
        open("b-mid", "b", "2026-12-01T00:08:00.000Z"),
    ];
    state.status.rows.rows = vec![bot("b", "r1"), bot("a", "r1")];
    let order: Vec<String> = crate::state::bots_by_attention(&state)
        .into_iter()
        .map(|row| row.bot_id.clone())
        .collect();
    assert_eq!(order, ["a", "b"]);
    let first = crate::state::waiting_walk(&state)
        .first()
        .map(|item| item.bot_id.clone());
    assert_eq!(first.as_deref(), Some("a"));
}

/// Answers the open card with a plain yes that lands.
fn land_yes(state: &mut State, id: &str) {
    if let Some(open) = state.overlay.as_mut() {
        open.phase = Phase::Sending;
    }
    state.pending_answers.push(ItemId(id.to_string()));
    update(
        state,
        Msg::Answered {
            id: ItemId(id.to_string()),
            text: "approve".to_string(),
            scope: Scope::Once,
            outcome: Ok(AnswerOk { warning: None }),
        },
    );
}

/// After an answer the other question of the same bot stays at rest, so a key pressed next never
/// lands on it. The key for the next question opens it, what was answered stays known, and a
/// question that arrives later still opens by itself.
#[test]
fn after_an_answer_the_bots_next_question_waits_to_be_asked_for() {
    let mut state = desk();
    state.inbox.rows = vec![
        open("i2", "beta", "2026-12-01T00:02:00.000Z"),
        open("i3", "beta", "2026-12-01T00:03:00.000Z"),
    ];
    press(&mut state, Key::Ctrl('n'));
    assert_eq!(landed(&state), Some(("i2".to_string(), true)));
    land_yes(&mut state, "i2");
    assert_eq!(landed(&state), None, "the next question opened by itself");
    update(&mut state, Msg::Branch { name: None });
    assert_eq!(landed(&state), None, "it opened with a later message");

    let mut asked = state.clone();
    press(&mut asked, Key::Ctrl('n'));
    assert_eq!(landed(&asked), Some(("i3".to_string(), true)));
    let words = asked.receipt.as_ref().map(|receipt| receipt.words.as_str());
    assert_eq!(words, Some("You said yes"));

    let later = open("i4", "beta", "2026-12-01T00:09:00.000Z");
    state.inbox.rows.push(later);
    update(&mut state, Msg::Branch { name: None });
    assert_eq!(landed(&state), Some(("i4".to_string(), true)));
}

/// A card left while its answer is on its way brings up no other question of the bot, neither then
/// nor once the answer lands, and the page still says what was answered.
#[test]
fn a_card_left_while_its_answer_is_out_brings_up_no_other_question() {
    let two = || {
        let mut state = desk();
        state.inbox.rows = vec![
            open("i2", "beta", "2026-12-01T00:02:00.000Z"),
            open("i3", "beta", "2026-12-01T00:03:00.000Z"),
        ];
        for item in &mut state.inbox.rows {
            item.facts.asks = Some("answer".to_string());
            item.options = vec!["Now".to_string(), "Later".to_string()];
        }
        // On a small window the whole question stands on the screen, so its answer can leave.
        state.size = Size { cols: 46, rows: 24 };
        state
    };
    let mut state = two();
    press(&mut state, Key::Ctrl('n'));
    for key in [Key::Char('1'), Key::Enter] {
        crate::layout::chat::card_drawn(&mut state);
        press(&mut state, key);
    }
    assert_eq!(state.pending_answers, [ItemId("i2".to_string())]);
    press(&mut state, Key::Esc);
    assert_eq!(landed(&state), None, "the card did not close alone");
    land_yes(&mut state, "i2");
    assert_eq!(landed(&state), None, "a question opened with the answer");
    let words = state.receipt.as_ref().map(|receipt| receipt.words.as_str());
    assert_eq!(words, Some("You said yes"));

    // The pass answers from the menu, with no card open at all.
    let mut passed = two();
    passed.chat_view.bot = Some(BotId("beta".to_string()));
    super::overlay::send_pass(&mut passed, ItemId("i2".to_string()), 1);
    update(&mut passed, Msg::Branch { name: None });
    assert_eq!(landed(&passed), None, "a question opened after the pass");
}

/// The detail of one run of alpha, ended for the reason and the class given.
fn run_sheet(state: &mut State, reason: &str, class: Option<&str>) {
    state.health = Some(Health {
        run: Some(RunRead {
            run_id: "r7".to_string(),
            detail: Some(RunDetail {
                run_id: "r7".to_string(),
                bot_id: "alpha".to_string(),
                exit: RunExit {
                    reason: reason.to_string(),
                    class: class.map(str::to_string),
                    ..RunExit::default()
                },
                ..RunDetail::default()
            }),
            ..RunRead::default()
        }),
        ..Health::default()
    });
}

/// Types `/ask why` and takes it, as an operator on a run's page does.
fn ask_why(state: &mut State) -> Vec<crate::state::Effect> {
    let mut effects = Vec::new();
    for c in "/ask why".chars() {
        effects.extend(update(state, Msg::Key(Key::Char(c))));
    }
    // The menu draws before its Enter counts.
    state.footer_unseen = false;
    effects.extend(update(state, Msg::Key(Key::Enter)));
    effects
}

/// Clicks the `/ask why` words on a run's page, the way to ask with a draft already in the box.
fn click_ask_why(state: &mut State) {
    let frame = bots_frame(state);
    let (row, at) = frame
        .iter()
        .enumerate()
        .find_map(|(row, line)| line.find("/ask why").map(|at| (row, at)))
        .expect("the page names the command");
    let column = frame[row][..at].chars().count() as u16 + 1;
    update(
        state,
        Msg::Click {
            column,
            row: row as u16,
        },
    );
}

/// On the detail of a failed run the typed command writes the question about that run and leads to its page.
/// A run that ended well, the health page and the settings neither name the key nor take it.
#[test]
fn a_failed_runs_detail_asks_why_that_run_failed() {
    let footer = |state: &State| bots_frame(state).join("\n");
    let mut state = desk();
    run_sheet(&mut state, "timeout", Some("budget"));
    let named = footer(&state);
    assert!(named.contains("/ask why for the reason"), "{named}");
    let effects = ask_why(&mut state);
    assert!(!writes(&effects), "{effects:?}");
    assert_eq!(
        state.chat_view.draft,
        "Run r7 failed: timeout (budget). What went wrong?"
    );
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
    assert!(state.health.is_none(), "the detail still covers the page");

    // The bot's newest run failed, which says nothing about the run on screen.
    let failed_last = || {
        let mut state = desk();
        if let Some(run) = state.status.rows.rows[0].last_run.as_mut() {
            run.exit_reason = Some("timeout".to_string());
            run.exit_class = Some("budget".to_string());
        }
        state
    };
    let mut well = failed_last();
    run_sheet(&mut well, "converged", None);
    let mut health = failed_last();
    health.health = Some(Health::default());
    let mut settings = failed_last();
    settings.health = Some(Health {
        settings: true,
        ..Health::default()
    });
    for mut calm in [well, health, settings] {
        let line = footer(&calm);
        assert!(
            !line.contains("ask why") && !line.contains("Ask why"),
            "{line}"
        );
        press(&mut calm, Key::Char('a'));
        // A letter on a run's page is text for the message box. The other sheets take none.
        let on_run = calm.health.is_none();
        assert_eq!(calm.chat_view.draft, if on_run { "a" } else { "" });
    }
}

/// The line about a failed run answers no question that rests on the page, so `Enter` opens the
/// question with nothing chosen and the line stays in the message box.
#[test]
fn the_line_about_a_failed_run_never_answers_a_resting_question() {
    let mut state = desk();
    state.inbox.rows = vec![open("i9", "alpha", "2026-12-01T00:01:00.000Z")];
    state.closed_questions = vec![ItemId("i9".to_string())];
    run_sheet(&mut state, "timeout", Some("budget"));
    ask_why(&mut state);
    let line = state.chat_view.draft.clone();
    assert!(line.starts_with("Run r7 failed"), "{line}");
    // The page stands on the screen again before the operator reads the line and presses Enter.
    state.footer_unseen = false;
    press(&mut state, Key::Enter);
    assert_eq!(landed(&state), Some(("i9".to_string(), true)));
    let card = state.card.as_ref().expect("the question is open");
    assert_eq!((card.words(), card.chosen()), ("", None));
    assert_eq!(state.chat_view.draft, line);

    // Words begun as the question's answer go aside for the line, which is still none.
    let mut begun = desk();
    begun.inbox.rows = vec![open("i9", "alpha", "2026-12-01T00:01:00.000Z")];
    begun.closed_questions = vec![ItemId("i9".to_string())];
    press(&mut begun, Key::Char('w'));
    assert_eq!(
        begun.chat_view.draft_answers,
        Some(ItemId("i9".to_string()))
    );
    run_sheet(&mut begun, "timeout", Some("budget"));
    click_ask_why(&mut begun);
    assert_eq!(
        (
            begun.chat_view.draft.as_str(),
            begun.chat_view.stash.as_str()
        ),
        (line.as_str(), "w")
    );
    assert_eq!(begun.chat_view.draft_answers, None);
}

/// The page of a failed run of a bot whose question rests under it, closed by the operator.
fn run_page_over_a_question() -> State {
    let mut state = desk();
    state.inbox.rows = vec![open("i9", "alpha", "2026-12-01T00:01:00.000Z")];
    state.closed_questions = vec![ItemId("i9".to_string())];
    run_sheet(&mut state, "timeout", Some("budget"));
    state
}

/// Presses `Enter` twice on the drawn page and asserts that neither press answers the question: the
/// first may open it, with nothing chosen and the words left in the message box.
fn enters_never_answer(state: &mut State, words: &str) {
    for _ in 0..2 {
        bots_frame(state);
        state.footer_unseen = false;
        let effects = update(state, Msg::Key(Key::Enter));
        assert!(
            !effects.iter().any(|effect| matches!(
                effect,
                crate::state::Effect::Answer { .. } | crate::state::Effect::Verb { .. }
            )),
            "{effects:?}"
        );
        if let Some(card) = state.card.as_ref() {
            assert_eq!((card.words(), card.chosen()), ("", None));
        }
        assert_eq!(state.chat_view.draft_answers, None);
        assert_eq!(state.chat_view.draft, words);
    }
}

/// Words begun on a run's page, where no question stood on the screen, answer none, however they
/// got there and however many more are typed on the bot's page.
#[test]
fn words_begun_on_a_run_page_never_answer_a_resting_question() {
    let mut typed = run_page_over_a_question();
    press(&mut typed, Key::Char('o'));
    press(&mut typed, Key::Char('k'));
    assert!(!typed.run_sheet());
    let page = bots_frame(&typed).join("\n");
    assert!(
        page.contains("typing does not answer the question"),
        "{page}"
    );
    enters_never_answer(&mut typed, "ok");

    let mut pasted = run_page_over_a_question();
    update(&mut pasted, Msg::Paste("yes".to_string()));
    enters_never_answer(&mut pasted, "yes");

    let mut asked = run_page_over_a_question();
    ask_why(&mut asked);
    let line = asked.chat_view.draft.clone();
    assert!(line.starts_with("Run r7 failed"), "{line}");
    enters_never_answer(&mut asked, &line);
}

/// A failed run's page opened after words were begun as the answer to a resting question and
/// taken back again, so the emptied box still remembers that question.
fn run_page_after_an_answer_taken_back() -> State {
    let mut state = desk();
    state.inbox.rows = vec![open("i9", "alpha", "2026-12-01T00:01:00.000Z")];
    state.closed_questions = vec![ItemId("i9".to_string())];
    press(&mut state, Key::Char('w'));
    press(&mut state, Key::Backspace);
    assert_eq!(state.chat_view.draft, "");
    assert_eq!(
        state.chat_view.draft_answers,
        Some(ItemId("i9".to_string()))
    );
    run_sheet(&mut state, "timeout", Some("budget"));
    state
}

#[test]
fn a_letter_typed_on_a_run_page_never_answers_a_resting_question() {
    let mut state = run_page_after_an_answer_taken_back();
    press(&mut state, Key::Char('y'));
    enters_never_answer(&mut state, "y");
}

#[test]
fn a_paste_on_a_run_page_never_answers_a_resting_question() {
    let mut state = run_page_after_an_answer_taken_back();
    update(&mut state, Msg::Paste("yes".to_string()));
    enters_never_answer(&mut state, "yes");
}

#[test]
fn ask_why_typed_on_a_run_page_never_answers_a_resting_question() {
    let mut state = run_page_after_an_answer_taken_back();
    ask_why(&mut state);
    let line = state.chat_view.draft.clone();
    assert!(line.starts_with("Run r7 failed"), "{line}");
    enters_never_answer(&mut state, &line);
}

/// An answer already begun stays one through a run's page, and once it is emptied the words typed
/// on the bot's page answer the question as they always do.
#[test]
fn a_run_page_keeps_an_answer_begun_and_an_emptied_box_starts_over() {
    let question = Some(ItemId("i9".to_string()));
    let mut begun = desk();
    begun.inbox.rows = vec![open("i9", "alpha", "2026-12-01T00:01:00.000Z")];
    begun.closed_questions = vec![ItemId("i9".to_string())];
    press(&mut begun, Key::Char('w'));
    run_sheet(&mut begun, "timeout", Some("budget"));
    press(&mut begun, Key::Char('x'));
    assert_eq!(begun.chat_view.draft, "wx");
    assert_eq!(begun.chat_view.draft_answers, question);

    let mut emptied = run_page_over_a_question();
    press(&mut emptied, Key::Char('n'));
    assert_eq!(emptied.chat_view.draft_answers, None);
    press(&mut emptied, Key::Backspace);
    press(&mut emptied, Key::Char('y'));
    assert_eq!(emptied.chat_view.draft, "y");
    assert_eq!(emptied.chat_view.draft_answers, question);
}

/// An answer that failed after its card was left for another bot brings its own card back with the
/// bot's page, and no other question in its place.
#[test]
fn a_failed_answer_comes_back_with_its_bot() {
    // Steps through the bots list until this bot's page is shown.
    let show = |state: &mut State, bot: &str| {
        for _ in 0..3 {
            if state
                .chat_view
                .bot
                .as_ref()
                .is_none_or(|shown| shown.0 != bot)
            {
                press(state, Key::Alt('j'));
            }
        }
        let shown = state.chat_view.bot.as_ref().map(|shown| shown.0.as_str());
        assert_eq!(shown, Some(bot));
    };
    let mut state = desk();
    state.inbox.rows = vec![
        open("i2", "beta", "2026-12-01T00:02:00.000Z"),
        open("i3", "beta", "2026-12-01T00:03:00.000Z"),
    ];
    for item in &mut state.inbox.rows {
        item.facts.asks = Some("answer".to_string());
        item.options = vec!["Now".to_string(), "Later".to_string()];
    }
    state.size = Size { cols: 46, rows: 24 };
    press(&mut state, Key::Ctrl('n'));
    for key in [Key::Char('1'), Key::Enter] {
        crate::layout::chat::card_drawn(&mut state);
        press(&mut state, key);
    }
    let sent = ItemId("i2".to_string());
    assert_eq!(state.pending_answers, std::slice::from_ref(&sent));
    show(&mut state, "alpha");
    update(
        &mut state,
        Msg::Answered {
            id: sent,
            text: "Now".to_string(),
            scope: Scope::Once,
            outcome: Err(AnswerError {
                kind: FailKind::Exit(1),
                refusal: None,
                rerun: None,
                line: "the answer could not be written".to_string(),
            }),
        },
    );
    assert_eq!(landed(&state), None, "it took the other bot's page");
    show(&mut state, "beta");
    assert_eq!(landed(&state), Some(("i2".to_string(), true)));
}

/// The run's page names who waits and the key to them under its hints, the run's own bot among
/// them, since no question shows there.
#[test]
fn a_run_page_names_who_waits_at_its_foot() {
    let foot = |cols: u16| {
        let mut state = desk();
        state.size.cols = cols;
        run_sheet(&mut state, "timeout", Some("budget"));
        let rows = bots_frame(&state);
        let row = rows.into_iter().find(|row| row.contains("you"));
        row.expect("the cue is drawn").trim_end().to_string()
    };
    for cols in [80, 140] {
        let row = foot(cols);
        assert!(row.ends_with("needs you \u{b7} Ctrl+N"), "{cols}: {row}");
    }
    assert!(
        foot(32).ends_with("? 2 need you \u{b7} Ctrl+N"),
        "{}",
        foot(32)
    );
}

/// The key for the next question works over every sheet: it opens the question and leaves nothing
/// over it. With nothing waiting the sheet stays and the key says so.
#[test]
fn the_next_question_opens_from_every_sheet() {
    type Open = fn(&mut State);
    let sheets: [(&str, Open); 6] = [
        ("health", |state| state.health = Some(Health::default())),
        ("settings", |state| {
            state.health = Some(Health {
                settings: true,
                ..Health::default()
            });
        }),
        ("run detail", |state| run_sheet(state, "converged", None)),
        ("help", |state| state.help = Some(Default::default())),
        ("menu", |state| state.palette = Some(Default::default())),
        ("fields", |state| state.chat_detail = true),
    ];
    let bare = |state: &State| {
        state.health.is_none()
            && state.help.is_none()
            && state.palette.is_none()
            && !state.chat_detail
    };
    for (name, open_sheet) in sheets {
        for key in [Key::Ctrl('n'), Key::Alt('n')] {
            let mut state = desk();
            open_sheet(&mut state);
            press(&mut state, key);
            assert_eq!(landed(&state), Some(("i1".to_string(), true)), "{name}");
            assert!(bare(&state), "{name} stays over the question");

            let mut quiet = desk();
            quiet.inbox.rows.clear();
            open_sheet(&mut quiet);
            press(&mut quiet, key);
            assert!(!bare(&quiet), "{name} closed with nothing to open");
            let said = quiet.toast.as_ref().map(|toast| toast.text.as_str());
            assert_eq!(said, Some("nothing waits on you"), "{name}");
        }
    }
}

/// Health names the bots the list shows under `Needs you` and `Failed`, in the list's own order,
/// and another bot only for a fault of its setup.
#[test]
fn health_and_the_list_name_the_same_bots_in_the_same_order() {
    use crate::screens::bot_panel::ListEntry;
    use crate::state::{Group, HealthRow};

    let mut state = desk();
    let failed = |id: &str, at: &str| {
        let mut row = bot(id, "r1");
        if let Some(run) = row.last_run.as_mut() {
            run.dispatched_at = Some(at.to_string());
            run.exit_reason = Some("timeout".to_string());
            run.exit_class = Some("budget".to_string());
        }
        row
    };
    // The payload's own order is neither the list's nor the alphabet's.
    let rows = &mut state.status.rows.rows;
    rows.insert(0, failed("delta", "2026-12-01T00:00:00.000Z"));
    rows.push(failed("epsilon", "2026-12-01T00:05:00.000Z"));
    let mut unloaded = bot("zeta", "r1");
    unloaded.state = "unloaded".to_string();
    rows.push(unloaded);

    let mut listed = Vec::new();
    for entry in crate::screens::bot_panel::list_window(&state, 200) {
        let ListEntry::Bot(id) = entry else {
            continue;
        };
        let group = state
            .status
            .rows
            .rows
            .iter()
            .find(|row| row.bot_id == id)
            .map(|row| crate::state::group_of(&state, row));
        if matches!(group, Some(Group::NeedsYou | Group::Failed)) {
            listed.push(id);
        }
    }
    assert_eq!(listed.len(), 4, "{listed:?}");
    let named: Vec<String> = crate::state::health_rows(&state)
        .into_iter()
        .filter_map(|row| match row {
            HealthRow::Bot { name, .. } => Some(name),
            _ => None,
        })
        .collect();
    let (same, other) = named.split_at(listed.len().min(named.len()));
    assert_eq!(same, listed);
    assert_eq!(other, ["zeta"]);
}

/// One bot has one mark: the list layer and Health draw it alike for a bot that asks, one that
/// failed, one the operator stopped, one at work and a calm one, in both sets of signs. The list
/// is a layer over the whole terminal and Health is a view of its own, so each is drawn in its
/// own frame and the marks are compared across the two.
#[test]
fn health_and_the_list_draw_the_same_mark_for_a_bot() {
    use crate::model::ActivityGroup;

    let mut state = desk();
    state.inbox.rows.truncate(1);
    state.now = parse_utc("2026-12-01T00:05:00.000Z").expect("a fixed clock");
    let ended = |id: &str, reason: &str, class: &str| {
        let mut row = bot(id, "r1");
        if let Some(run) = row.last_run.as_mut() {
            run.exit_reason = Some(reason.to_string());
            run.exit_class = Some(class.to_string());
        }
        row
    };
    let faulty = |id: &str| StatusRow {
        state: "unloaded".to_string(),
        ..bot(id, "r1")
    };
    let mut idle = faulty("idle");
    idle.last_run = None;
    state.status.rows.rows = vec![
        bot("gamma", "r1"),
        ended("broken", "timeout", "budget"),
        ended("halted", "stopped-by-operator", "operator"),
        faulty("busy"),
        idle,
    ];
    state.activity = Remote {
        rows: vec![ActivityGroup {
            id: "working".to_string(),
            title: "Working".to_string(),
            rows: vec![ActivityRow {
                bot_id: "busy".to_string(),
                state: RunState::Working,
                at: "2026-12-01T00:01:00.000Z".to_string(),
                ..ActivityRow::default()
            }],
        }],
        last_ok_at: Some(state.now),
        ..Remote::default()
    };
    state.status.last_ok_at = Some(state.now);
    state.inbox.last_ok_at = Some(state.now);
    state.chat_view.bot = Some(BotId("gamma".to_string()));

    // The mark drawn before a bot's name in one frame: the word before the name on its row.
    let mark_in = |frame: &[String], name: &str| {
        frame.iter().find_map(|row| {
            let words: Vec<&str> = row.split_whitespace().collect();
            let at = words.iter().position(|word| *word == name)?;
            Some(words.get(at.checked_sub(1)?)?.to_string())
        })
    };

    for (ascii, marks) in [
        (false, ["?", "×", "⊘", "●", "○"]),
        (true, ["!", "x", "-", "=", "."]),
    ] {
        let options = crate::Options {
            ascii,
            ..crate::Options::default()
        };
        // The list layer drawn over the whole terminal.
        let mut list_state = state.clone();
        list_state.health = None;
        press(&mut list_state, Key::Alt('s'));
        assert!(list_state.list_open, "Alt+S opens the list");
        let list_frame = bots_frame_with(&list_state, &options);
        // The health view drawn in its own frame.
        let mut health_state = state.clone();
        health_state.health = Some(Health::default());
        let health_frame = bots_frame_with(&health_state, &options);
        for (name, wanted) in ["gamma", "broken", "halted", "busy", "idle"]
            .into_iter()
            .zip(marks)
        {
            let list = mark_in(&list_frame, name);
            let health = mark_in(&health_frame, name);
            assert_eq!(
                list.as_deref(),
                Some(wanted),
                "list, {name}: {list_frame:#?}"
            );
            assert_eq!(health, list, "Health, {name}: {health_frame:#?}");
        }
    }
}
