// ───────────────────────────────────────────────────────────────────
// MODULE: Drawn Page Tests
// ───────────────────────────────────────────────────────────────────

//! Whole screens beside their drawings: Health at each drawn width, the first screen and the help.

use super::support::*;
use bots_tui::ids::{BotId, Surface};
use bots_tui::keys::Key;
use bots_tui::model::{
    ActivityGroup, ActivityRow, BoardRow, CheckoutScope, RunProgress, RunState, RunStep,
    ScheduleEntry, StatusRow, TimelineEntry, TimelinePayload,
};
use bots_tui::state::{Msg, Payload, Read, State};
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

#[track_caller]
fn same(drawing: &str, state: &State) {
    let wanted = drawing.trim_matches('\n').lines().map(str::to_string);
    let drawn = without_tail(drawn(state));
    assert_eq!(
        drawn,
        without_tail(wanted.collect()),
        "\n{}",
        drawn.join("\n")
    );
}

/// The height each of these drawings has room in, with every pane under a title row of its own.
const ROWS: u16 = 26;

#[test]
fn health_reads_as_drawn_at_each_width() {
    for (cols, drawing) in [
        (80, HEALTH_80),
        (60, HEALTH_60),
        (46, HEALTH_46),
        (32, HEALTH_32),
    ] {
        let mut state = five_bots(cols, ROWS);
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.tabs.open_tab(&BotId("hello".to_string()));
        state.health = Some(Default::default());
        same(drawing, &state);
    }
}

/// With no bot remembered the list has the keys, and the page shows the bot that needs the operator
/// most.
#[test]
fn the_first_screen_reads_as_drawn() {
    same(FIRST_80, &first_screen(80, ROWS));
}

/// The help names the few keys that lead everywhere, in the page beside the list.
#[test]
fn the_help_reads_as_drawn() {
    let mut state = five_bots(80, ROWS);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    press(&mut state, Key::Char('?'));
    let rows = drawn(&state);
    let page: Vec<&str> = rows
        .iter()
        .filter_map(|row| row.split_once(['│', '┼']))
        .map(|(_, page)| page.strip_prefix(' ').unwrap_or(page))
        .skip_while(|page| page.trim() != "Help")
        .collect();
    let (help, footer) = HELP
        .trim_matches('\n')
        .rsplit_once("\n\n")
        .expect("the help and its keys");
    let wanted: Vec<&str> = help.lines().collect();
    assert_eq!(page[..wanted.len()], wanted, "{rows:#?}");
    assert_eq!(rows.last().map(String::as_str), Some(footer));
}

// ── The drawings ───────────────────────────────────────────────────

/// Health at 80 columns.
const HEALTH_80: &str = r#"
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  5                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │ Health                             4 bots to look at
  ? digest               │
     9m  Which channel?  │ ? digest
❯ ? hello                │   Waits for your answer, 9m
     2m  Delete last ye… │
                         │ ? hello
 FAILED  1               │   Waits for your answer, 2m
  × nightly-report       │
     4m  Postcheck fail… │ × nightly-report
                         │   Failed 4m ago: the postcheck failed
 WORKING  1              │   Next run tomorrow 02:00
  ◐ builder              │
     12m  Run npm run b… │ ○ archive
                         │   Schedule is not loaded
 IDLE  1                 │
  ○ archive              │
     disabled            │
                         │
────────────────────────────────────────────────────────────────────────────────
 HEALTH    ↑↓ Scroll    i Show ids    Esc Back
"#;

/// Health at 60 columns.
const HEALTH_60: &str = r#"
 BOTS    2 need you  1 failed          Ctrl+N Next question
────────────────────────────────────────────────────────────
 BOTS  5                 │  ? hello ×
─────────────────────────┼──────────────────────────────────
 NEEDS YOU  2            │ Health         4 bots to look at
  ? digest               │
     9m  Which channel?  │ ? digest
❯ ? hello                │   Waits for your answer, 9m
     2m  Delete last ye… │
                         │ ? hello
 FAILED  1               │   Waits for your answer, 2m
  × nightly-report       │
     4m  Postcheck fail… │ × nightly-report
                         │   Failed 4m ago: the postcheck
 WORKING  1              │   failed
  ◐ builder              │   Next run tomorrow 02:00
     12m  Run npm run b… │
                         │ ○ archive
 IDLE  1                 │   Schedule is not loaded
  ○ archive              │
     disabled            │
────────────────────────────────────────────────────────────
 HEALTH    ↑↓ Scroll    i Show ids    Esc Back
"#;

/// Health at 46 columns.
const HEALTH_46: &str = r#"
 BOTS  2 need you  1 failed       Ctrl+N Next
──────────────────────────────────────────────
 Health                     4 bots to look at

 ? digest
   Waits for your answer, 9m

 ? hello
   Waits for your answer, 2m

 × nightly-report
   Failed 4m ago: the postcheck failed
   Next run tomorrow 02:00

 ○ archive
   Schedule is not loaded


──────────────────────────────────────────────
 HEALTH    ↑↓ Scroll    i Show ids    Esc Back
"#;

/// Health at 32 columns.
const HEALTH_32: &str = r#"
 2 need you         Ctrl+N Next
────────────────────────────────
 Health       4 bots to look at

 ? digest
   Waits for your answer, 9m

 ? hello
   Waits for your answer, 2m

 × nightly-report
   Failed 4m ago: the postcheck
   failed
   Next run tomorrow 02:00

 ○ archive
   Schedule is not loaded

────────────────────────────────
 HEALTH  i Show ids  Esc Back
"#;

/// The first screen.
const FIRST_80: &str = r#"
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  5                 │
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │ digest
❯ ? digest               │ Schedule   every day at 07:00
     9m  Which channel?  │
  ? hello                │ Today
     2m  Delete last ye… │
                         │ 21:05  ? asked you a question           Ctrl+T Steps
 FAILED  1               │
  × nightly-report       │ ? digest asks                         Expires in 23h
     4m  Postcheck fail… │   Which channel?
                         │
 WORKING  1              │
  ◐ builder              │
     12m  Run npm run b… │
                         │
 IDLE  1                 │
  ○ archive              │
     disabled            │
                         │
────────────────────────────────────────────────────────────────────────────────
 BOTS    Enter Open    ↑↓ Move    Tab Page    e Edit    p Pause    ? Help
"#;

/// The help in the page and the keys under it.
const HELP: &str = r#"
 Help
 ↑↓  Enter    Pick a bot and open it
 Enter        Send your message
 Ctrl+N       Go to the next question
 Ctrl+T       Read each step of this bot
 Tab          Go between the bots and the page
 Ctrl+C       Stop this bot. Enter says yes
 Ctrl+D       Twice: leave the app, every run goes
              on
 /            Everything else, by name
 Esc          Go back one step

 All keys here
 Tab Bots                Give the keys to the bots
                         panel
 ↑↓ Scroll               Scroll the text one row up
                         or down
   ↓ 179 more lines

 HELP    ↑↓ Scroll    Esc Back
"#;
