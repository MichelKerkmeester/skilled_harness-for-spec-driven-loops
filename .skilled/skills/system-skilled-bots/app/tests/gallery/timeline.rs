// ───────────────────────────────────────────────────────────────────
// MODULE: Timeline Gallery Entries
// ───────────────────────────────────────────────────────────────────

//! The bot page's timeline parts: `schedule_line`, `timeline_event`, `question_card` and the looks
//! of a button, `button_look`.
//! Every entry draws against the fixture clock, so an age reads the same on every run.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::Line;
use ratatui::widgets::Paragraph;

use bots_tui::components::button_look::{button_cells, Shows};
use bots_tui::components::question_card::open_line;
use bots_tui::components::schedule_line::{schedule_line, unread_line};
use bots_tui::components::timeline_event::{day_line, event_line};
use bots_tui::ids::{BotId, ItemId};
use bots_tui::layout::overlay::card::card_view;
use bots_tui::model::{InboxItem, RunEntry, ScheduleEntry, StandingGrant};
use bots_tui::state::card::{Card, Opening};
use bots_tui::state::{local_day, Overlay, Phase, Size, State, Unread};

use crate::chat_support::now;
use crate::Entry;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The columns a timeline line draws in, wide enough for its words and its age at the right.
const LINE_COLS: u16 = 72;

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The state every part reads its clock from.
fn clock() -> State {
    State {
        now: now(),
        ..State::default()
    }
}

/// One entry of the given rows that draws the lines a part returns at the top of its area.
fn entry(
    component: &'static str,
    state: &'static str,
    rows: u16,
    draw: impl Fn(&State, &bots_tui::style::look::Look, usize) -> Vec<Line<'static>> + 'static,
) -> Entry {
    Entry {
        component,
        state,
        cols: LINE_COLS,
        rows,
        draw: Box::new(move |frame, area, look| {
            let drawn = draw(&clock(), look, usize::from(area.width));
            frame.render_widget(Paragraph::new(drawn), area);
        }),
    }
}

/// One run ten minutes before the fixture clock, in the given state.
fn run(word: &str, reason: Option<&str>) -> RunEntry {
    RunEntry {
        at: "2026-11-25T21:04:04.000Z".to_string(),
        run_id: Some("20261125T210404Z-0a1b2c3d".to_string()),
        state: word.to_string(),
        reason: reason.map(str::to_string),
        ..RunEntry::default()
    }
}

/// The open card of a question with two answers, as the page draws its rows.
fn card_entry() -> Entry {
    entry("question_card", "open", 12, |state, look, width| {
        let item = InboxItem {
            id: ItemId("20261125T211204Z-7c1e9a40".to_string()),
            bot_id: "hello".to_string(),
            question: "Ship the release?".to_string(),
            options: vec!["email".to_string(), "chat".to_string()],
            expires_at: "2026-11-25T21:54:04.000Z".to_string(),
            ..InboxItem::default()
        };
        let mut state = state.clone();
        state.size = Size { cols: 80, rows: 24 };
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.card = Some(Card::open(state.card_facts(&item), Opening::Asked));
        state.overlay = Some(Overlay {
            item_id: item.id.clone(),
            options: item.options.clone(),
            item,
            phase: Phase::Idle,
            buffer: String::new(),
            caret: 0,
            rerun: None,
        });
        state.overlay_view.on_card = true;
        let open = card_view(&state).expect("the card is open");
        (0..open.lines.len())
            .map(|row| open_line(look, &open, row, width))
            .collect()
    })
}

/// The words of an answer drawn as a button in one of its looks.
fn button_entry(name: &'static str, shows: Shows) -> Entry {
    entry("button_look", name, 1, move |_, look, _| {
        vec![button_cells(look, Line::from("  1  Yes  "), 1..10, shows)]
    })
}

/// One run's head row in the given state.
fn event_entry(name: &'static str, word: &'static str, reason: Option<&'static str>) -> Entry {
    entry("timeline_event", name, 1, move |state, look, width| {
        vec![event_line(state, look, &run(word, reason), 0, width)]
    })
}

// ───────────────────────────────────────────────────────────────────
// 4. ENTRIES
// ───────────────────────────────────────────────────────────────────

/// Every state of the timeline parts this file owns, one entry per state of each component.
pub fn entries() -> Vec<Entry> {
    let rest = Shows {
        stands_out: true,
        ..Shows::default()
    };
    let over = Shows { over: true, ..rest };
    let chosen = Shows {
        chosen: true,
        ..rest
    };
    let pressed = Shows {
        pressed: true,
        ..over
    };
    vec![
        button_entry("rest", rest),
        button_entry("under the pointer", over),
        button_entry("chosen", chosen),
        button_entry("pressed", pressed),
        // A word of the footer shows no button until the pointer stands on it.
        button_entry(
            "a word under the pointer",
            Shows {
                over: true,
                ..Shows::default()
            },
        ),
        entry("schedule_line", "scheduled", 1, |state, look, width| {
            let schedule = ScheduleEntry {
                summary: Some("every day at 09:00".to_string()),
                next_fire_at: Some("2026-11-26T09:00:00.000Z".to_string()),
            };
            vec![schedule_line(state, look, &schedule, false, width)]
        }),
        entry(
            "schedule_line",
            "no schedule, stale",
            1,
            |state, look, width| {
                vec![schedule_line(
                    state,
                    look,
                    &ScheduleEntry::default(),
                    true,
                    width,
                )]
            },
        ),
        // A live bypass stands at the right of the schedule, with its end in the reader's zone.
        entry("schedule_line", "a live bypass", 1, |state, look, width| {
            let mut state = state.clone();
            state.chat_view.bot = Some(bots_tui::ids::BotId("hello".to_string()));
            state.grants.rows = vec![StandingGrant {
                grant_id: "hello.bypass".to_string(),
                bot_id: "hello".to_string(),
                kind: "bypass".to_string(),
                granted_by: "ada".to_string(),
                granted_at: "2026-11-25T21:12:04.000Z".to_string(),
                expires_at: "2026-11-26T01:12:04.000Z".to_string(),
                covers: Default::default(),
                action: Default::default(),
                target: Default::default(),
                item_id: Default::default(),
                question: Default::default(),
                uses: Default::default(),
                max_uses: Default::default(),
                last_used_at: Default::default(),
                last_run_id: Default::default(),
                state: Default::default(),
                ended_because: Default::default(),
            }];
            let schedule = ScheduleEntry {
                summary: Some("every day at 09:00".to_string()),
                next_fire_at: Some("2026-11-26T09:00:00.000Z".to_string()),
            };
            vec![schedule_line(&state, look, &schedule, false, width)]
        }),
        entry("schedule_line", "runs unavailable", 1, |_, look, width| {
            vec![unread_line(look, Unread::Runs, None, width)]
        }),
        event_entry("working", "working", None),
        event_entry("done", "done", None),
        event_entry("failed", "failed", Some("git push rejected")),
        event_entry("stopped", "stopped", Some("stopped by ada")),
        entry("timeline_event", "day line", 1, |state, look, width| {
            vec![day_line(state, look, local_day(state, state.now), width)]
        }),
        card_entry(),
    ]
}
