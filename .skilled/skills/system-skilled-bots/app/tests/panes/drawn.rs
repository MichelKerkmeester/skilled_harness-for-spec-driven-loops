// ───────────────────────────────────────────────────────────────────
// MODULE: Drawn Page Tests
// ───────────────────────────────────────────────────────────────────

//! Whole screens beside their drawings: the health and the settings lists at each drawn width,
//! the first screen and the help.

use super::support::*;
use bots_tui::ids::{BotId, Surface};
use bots_tui::keys::Key;
use bots_tui::model::{
    ActivityGroup, ActivityRow, BoardRow, CheckoutScope, RunProgress, RunState, RunStep,
    ScheduleEntry, StatusRow, TimelineEntry, TimelinePayload,
};
use bots_tui::state::{Health, HealthPick, Msg, Payload, Read, State};
use bots_tui::update::update;
use bots_tui::Options;

/// The five bots of the drawings: two that ask, one that failed, one at work and one switched off.
fn five_bots(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows);
    let mut inbox = inbox_fixture();
    for item in &mut inbox {
        if item.bot_id == "hello" {
            item.question = "Delete last year's build folders?".to_string();
        }
    }
    land(&mut state, Payload::Inbox(inbox));
    let bots = &mut state.status.rows.rows;
    for bot in bots.iter_mut().filter(|bot| bot.bot_id == "nightly-report") {
        let run = bot.last_run.as_mut().expect("it ran");
        run.exit_reason = Some("postcheck-failed".to_string());
        bot.state = "ok".to_string();
    }
    let identity = bots[0].identity.clone();
    bots.push(StatusRow {
        kind: "bot".to_string(),
        identity: identity.clone(),
        bot_id: "builder".to_string(),
        state: "ok".to_string(),
        ..StatusRow::default()
    });
    let step = RunStep {
        kind: "command".to_string(),
        title: "npm run build".to_string(),
        since: "2026-11-25T21:14:00.000Z".to_string(),
        running: Some(true),
    };
    land(
        &mut state,
        Payload::Activity(vec![ActivityGroup {
            id: "working".to_string(),
            title: "Working".to_string(),
            rows: vec![ActivityRow {
                bot_id: "builder".to_string(),
                identity,
                state: RunState::Working,
                at: "2026-11-25T21:02:00.000Z".to_string(),
                progress: Some(RunProgress {
                    step: Some(step),
                    ..RunProgress::default()
                }),
                ..ActivityRow::default()
            }],
        }]),
    );
    state.board.rows = vec![BoardRow {
        id: "nightly-report".to_string(),
        next_fire_at: Some("2026-11-26T02:00:00.000Z".to_string()),
        ..BoardRow::default()
    }];
    state
}

/// The five bots with the faults the health drawings show: a failed run that names the command
/// that repairs it, a listener down, and no fault left on the switched-off bot, so the list
/// counts four problems as the drawing does.
fn health_bots(cols: u16, rows: u16) -> State {
    let mut state = five_bots(cols, rows);
    let bots = &mut state.status.rows.rows;
    for bot in bots.iter_mut().filter(|bot| bot.bot_id == "nightly-report") {
        bot.fix = Some("bots retry nightly-report".to_string());
    }
    for bot in bots.iter_mut().filter(|bot| bot.bot_id == "archive") {
        bot.launchd.clear();
    }
    state.status.rows.listeners[0].state = "down".to_string();
    state
}

fn drawn(state: &State) -> Vec<String> {
    let rows = draw_frame(state, state.size.cols, state.size.rows, Options::default());
    rows.iter().map(|row| row.trim_end().to_string()).collect()
}

/// The first screen of a checkout where no bot was chatted with yet.
fn first_screen(cols: u16, rows: u16) -> State {
    let from = five_bots(cols, rows);
    let mut state = State {
        size: from.size,
        now: from.now,
        start_on_chat: true,
        ..State::default()
    };
    land(&mut state, Payload::Inbox(from.inbox.rows));
    land(&mut state, Payload::Activity(from.activity.rows));
    let mut status = from.status.rows;
    let bots = status.rows.iter().map(|row| row.bot_id.clone()).collect();
    status.checkout = Some(CheckoutScope {
        identity: Some(status.rows[0].identity.clone()),
        bots,
        ..CheckoutScope::default()
    });
    let read = Read {
        payload: Payload::Status(status),
        warning: None,
    };
    let generation = state.status.generation;
    update(
        &mut state,
        Msg::Fetched {
            surface: Surface::Status,
            generation,
            outcome: Ok(read),
        },
    );
    let bot = state.chat_view.bot.clone().expect("a bot is picked");
    let generation = state.timelines.generation;
    let read = Read {
        payload: Payload::Timeline(TimelinePayload {
            bot_id: bot.0.clone(),
            entries: vec![TimelineEntry::Schedule(ScheduleEntry {
                summary: Some("every day at 07:00".to_string()),
                next_fire_at: None,
            })],
            ..TimelinePayload::default()
        }),
        warning: None,
    };
    let outcome = Ok(read);
    update(
        &mut state,
        Msg::Shown {
            bot,
            generation,
            outcome,
        },
    );
    land(&mut state, Payload::Chat(Default::default()));
    state
}

/// The rows without the blank ones over the last rule, which a taller window has more of.
fn without_tail(mut rows: Vec<String>) -> Vec<String> {
    let blank = |row: &String| row.chars().all(|c| c == ' ' || c == '│');
    let rule = rows.len().saturating_sub(2);
    let last = rows[..rule].iter().rposition(|row| !blank(row));
    rows.drain(last.map_or(0, |last| last + 1)..rule);
    rows
}

/// The rows a drawing names: one newline opens its raw string and one closes it, and the blank
/// rows over the last rule come off, as `without_tail` takes them off the drawn frame.
fn wanted(drawing: &str) -> Vec<String> {
    let drawing = drawing
        .strip_prefix('\n')
        .and_then(|rest| rest.strip_suffix('\n'))
        .unwrap_or(drawing);
    without_tail(drawing.lines().map(str::to_string).collect())
}

#[track_caller]
fn same(drawing: &str, state: &State) {
    let drawn = without_tail(drawn(state));
    assert_eq!(drawn, wanted(drawing), "\n{}", drawn.join("\n"));
}

/// The height each of these drawings has room in, with every pane under a title row of its own.
const ROWS: u16 = 26;

#[test]
fn health_reads_as_drawn_at_each_width() {
    let mut wrong = String::new();
    for (cols, drawing) in [(120, HEALTH_120), (80, HEALTH_80)] {
        let mut state = health_bots(cols, ROWS);
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.tabs.open_tab(&BotId("hello".to_string()));
        state.health = Some(Default::default());
        let actual = without_tail(drawn(&state));
        if actual != wanted(drawing) {
            wrong.push_str(&format!("== {cols} ==\n{}\n", actual.join("\n")));
        }
    }
    assert!(wrong.is_empty(), "{wrong}");
}

/// The settings list at each drawn width: its search line empty, the six settings under it with
/// the picked one's arrow, what the picked setting means, and the keys under all of it.
#[test]
fn settings_reads_as_drawn_at_each_width() {
    let mut wrong = String::new();
    for (cols, drawing) in [(120, SETTINGS_120), (80, SETTINGS_80)] {
        let mut state = five_bots(cols, ROWS);
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.tabs.open_tab(&BotId("hello".to_string()));
        state.health = Some(Health {
            settings: true,
            ..Default::default()
        });
        let actual = without_tail(drawn(&state));
        if actual != wanted(drawing) {
            wrong.push_str(&format!("== {cols} ==\n{}\n", actual.join("\n")));
        }
    }
    assert!(wrong.is_empty(), "{wrong}");
}

/// Enter on the health list opens the page of the bot the pick stands on and closes the list,
/// and Enter on a listener's row opens nothing, so a row that names no bot opens no page.
#[test]
fn enter_on_the_health_list_opens_the_picked_bot() {
    let mut state = health_bots(80, 24);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.tabs.open_tab(&BotId("hello".to_string()));
    state.health = Some(Default::default());
    let frame = drawn(&state);
    assert!(
        frame.iter().any(|row| row.contains("4 problems")),
        "the title counts the problems: {frame:#?}"
    );
    assert!(
        frame.iter().any(|row| row.contains("Enter open")),
        "the list names its keys: {frame:#?}"
    );
    // The pick starts on the first problem; two steps down stand on the failed bot, whose page
    // opens no question card, and Enter opens that page over the list.
    assert_eq!(
        bots_tui::state::picked_health(&state),
        Some(HealthPick::Bot("digest".to_string()))
    );
    for _ in 0..2 {
        press(&mut state, Key::Down);
    }
    assert_eq!(
        bots_tui::state::picked_health(&state),
        Some(HealthPick::Bot("nightly-report".to_string()))
    );
    state.footer_unseen = false;
    press(&mut state, Key::Enter);
    assert!(state.health.is_none(), "Enter left the health list open");
    assert_eq!(bots_tui::state::shown_bot(&state), Some("nightly-report"));
    // The list opens again with nothing above it in the key stack; three steps down stand on the
    // listener's row, and Enter there leaves the list and the page as they stand.
    state.health = Some(Default::default());
    for _ in 0..3 {
        press(&mut state, Key::Down);
    }
    let picked = bots_tui::state::picked_health(&state);
    assert!(
        picked == Some(HealthPick::Listener(0)),
        "the pick stands on {picked:?} instead: {}",
        drawn(&state).join("\n")
    );
    state.footer_unseen = false;
    press(&mut state, Key::Enter);
    assert!(
        state.health.is_some(),
        "Enter on a listener closed the list"
    );
    assert_eq!(bots_tui::state::shown_bot(&state), Some("nightly-report"));
}

/// A down listener and a stale read are still said on each list, where the old header bar said
/// them: the footer under every list carries the warning, the bots list names the stale read in
/// its title, and the health list stands a note and a listener row of its own.
#[test]
fn a_down_listener_and_a_stale_read_are_said_on_each_list() {
    // A down listener: the footer under each list names the channel, and the health list stands
    // the listener's own row.
    let mut state = base(80, 24);
    state.status.rows.listeners[0].state = "down".to_string();
    bots_tui::state::open_list(&mut state);
    let frame = drawn(&state);
    assert!(
        frame
            .iter()
            .any(|row| row.contains("listener down: telegram")),
        "the bots list says no down listener: {frame:#?}"
    );
    bots_tui::state::close_list(&mut state);
    state.health = Some(Default::default());
    let frame = drawn(&state);
    assert!(
        frame
            .iter()
            .any(|row| row.contains("listener down: telegram")),
        "the health list says no down listener: {frame:#?}"
    );
    state.health = Some(Health {
        settings: true,
        ..Default::default()
    });
    let frame = drawn(&state);
    assert!(
        frame
            .iter()
            .any(|row| row.contains("listener down: telegram")),
        "the settings list says no down listener: {frame:#?}"
    );
    // A stale read: the bots list names it in its title, the health list stands the note, and
    // the footer under each list says the read failed.
    let mut state = base(80, 24);
    fail(&mut state, Surface::Status);
    bots_tui::state::open_list(&mut state);
    let frame = drawn(&state);
    assert!(
        frame
            .iter()
            .any(|row| row.starts_with("Bots (") && row.contains("stale")),
        "the bots list names no stale read: {frame:#?}"
    );
    assert!(
        frame
            .iter()
            .any(|row| row.contains("status --json exited 1")),
        "the footer under the bots list says no failed read: {frame:#?}"
    );
    bots_tui::state::close_list(&mut state);
    state.health = Some(Default::default());
    let frame = drawn(&state);
    assert!(
        frame
            .iter()
            .any(|row| row.contains("The newest status read failed")),
        "the health list stands no stale note: {frame:#?}"
    );
    state.health = Some(Health {
        settings: true,
        ..Default::default()
    });
    let frame = drawn(&state);
    assert!(
        frame
            .iter()
            .any(|row| row.contains("status --json exited 1")),
        "the footer under the settings list says no failed read: {frame:#?}"
    );
}

/// With no bot remembered the list starts closed, and the page shows the bot that needs the
/// operator most, its waiting question standing as a screen in place of the input.
#[test]
fn the_first_screen_reads_as_drawn() {
    same(FIRST_80, &first_screen(80, ROWS));
}

/// The help names the few keys that lead everywhere, on the page's whole width.
#[test]
fn the_help_reads_as_drawn() {
    let mut state = five_bots(80, ROWS);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    press(&mut state, Key::Char('?'));
    same(HELP, &state);
}

// ── The drawings ───────────────────────────────────────────────────

/// Health at 120 columns.
const HEALTH_120: &str = r#"




                                                  hello · 5 bots ready
                                               Loading the conversation.





────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
Health                                                                                                       4 problems
↑↓ move · Enter open · i show ids · Esc close

› ? digest          Needs you · Which channel?                                                                   9m ago
  ? hello           Needs you · Delete last year's build folders?                                                2m ago
  × nightly-report  Run failed · Postcheck failed                                                                4m ago
                    to fix it, run:
                    bots retry nightly-report

  × listener down: telegram

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello


"#;

/// Health at 80 columns.
const HEALTH_80: &str = r#"




                              hello · 5 bots ready
                           Loading the conversation.






────────────────────────────────────────────────────────────────────────────────
Health                                                               4 problems
↑↓ move · Enter open · i show ids · Esc close
› ? digest          Needs you · Which channel?                           9m ago
  ? hello           Needs you · Delete last year's build folders?        2m ago
  × nightly-report  Run failed · Postcheck failed                        4m ago
                    to fix it, run:
                    bots retry nightly-report

  × listener down: telegram

────────────────────────────────────────────────────────────────────────────────
hello


"#;

/// The settings list at 120 columns.
const SETTINGS_120: &str = r#"



                                                  hello · 5 bots ready
                                               Loading the conversation.





────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
>

→ Theme                             dark
  Mouse                             off
  Notices                           off
  Motion                            on
  Glyphs                            unicode
  Editor                            none

  Colours of the screen: dark or mono

  Type to search · Enter/Space to change · Esc to close
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                                     ? digest +1 needs you · Ctrl+N


"#;

/// The settings list at 80 columns.
const SETTINGS_80: &str = r#"



                              hello · 5 bots ready
                           Loading the conversation.





────────────────────────────────────────────────────────────────────────────────
>

→ Theme                             dark
  Mouse                             off
  Notices                           off
  Motion                            on
  Glyphs                            unicode
  Editor                            none

  Colours of the screen: dark or mono

  Type to search · Enter/Space to change · Esc to close
────────────────────────────────────────────────────────────────────────────────
hello                                             ? digest +1 needs you · Ctrl+N


"#;

/// The first screen, with the waiting question standing as a screen in place of the input.
const FIRST_80: &str = r#"
 ● Ask 1 question

 ✻ Waiting for your answer (asked 21:05)












────────────────────────────────────────────────────────────────────────────────
 digest asks                                                     Expires in 23h
 Which channel?
   1. Yes is not possible: the bots command is older than this app
   2. Asks every time
   3. No, and tell digest what to do instead
────────────────────────────────────────────────────────────────────────────────
 Nothing is chosen yet · 3 or ↑/↓ to choose · Esc for later
digest                                     ? hello needs you · /bots or Option+N


"#;

/// The help in the page and the keys under it.
const HELP: &str = r#"
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
  ────────────────────────────────────────────────────────────────────────────
  Help
  ↑↓  Enter    Pick a bot and open it
  Enter        Send your message
  Ctrl+N       Go to the next question
  Ctrl+T       Read each step of this bot
  Tab          Go between the bots and the page
  Ctrl+C       Stop this bot. Enter says yes
  Ctrl+D       Twice: leave the app, every run goes on
  /            Everything else, by name
  Esc          Go back one step

  All keys here
  Tab Bots                Open the bots list
  ↑↓ Scroll               Scroll the text one row up or down
  Enter Type              Start typing a message to the bot
  Ctrl+W Close            Close the shown bot's tab
  / Commands              Open the command menu for what you are on
    ↓ 111 more lines

 ──────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
 HELP    ↑↓ Scroll    Esc Back
"#;
