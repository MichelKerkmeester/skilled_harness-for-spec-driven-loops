// ───────────────────────────────────────────────────────────────────
// MODULE: Timeline Gallery Entries
// ───────────────────────────────────────────────────────────────────

//! The bot page's timeline parts: `schedule_line`, `timeline_event` and `question_card`.
//! Every entry draws against the fixture clock, so an age reads the same on every run.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::Line;
use ratatui::widgets::Paragraph;

use bots_tui::components::question_card::card_line;
use bots_tui::components::schedule_line::{schedule_line, unread_line};
use bots_tui::components::timeline_event::{day_line, event_line};
use bots_tui::ids::ItemId;
use bots_tui::layout::chat::card_rows;
use bots_tui::model::{
    Grant, InboxItem, ItemEntry, ItemState, RunEntry, ScheduleEntry, StandingGrant,
};
use bots_tui::state::{local_day, Overlay, OverlayView, Phase, State, Unread};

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

/// One open question asked two minutes before the fixture clock.
fn card(options: &[&str]) -> ItemEntry {
    ItemEntry {
        id: ItemId("20261125T211204Z-7c1e9a40".to_string()),
        at: "2026-11-25T21:12:04.000Z".to_string(),
        question: "Ship the release?".to_string(),
        state: ItemState::Open,
        options: options.iter().map(|option| option.to_string()).collect(),
        expires_at: "2026-11-25T21:54:04.000Z".to_string(),
        ..ItemEntry::default()
    }
}

/// A card's whole set of lines for the hello bot.
fn card_entry(name: &'static str, options: &'static [&'static str]) -> Entry {
    entry(
        "question_card",
        name,
        u16::try_from(card_rows(&State::default(), &card(options), 80))
            .expect("a card fits the gallery's area"),
        move |state, look, width| {
            let item = card(options);
            (0..card_rows(state, &item, width))
                .map(|row| card_line(state, look, "hello", &item, row, width))
                .collect()
        },
    )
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
    vec![
        entry("schedule_line", "scheduled", 1, |state, look, width| {
            let schedule = ScheduleEntry {
                summary: Some("every day at 09:00".to_string()),
                next_fire_at: Some("2026-11-26T09:00:00.000Z".to_string()),
            };
            vec![schedule_line(
                state,
                look,
                &schedule,
                false,
                Some("pause"),
                width,
            )]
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
                    Some("resume"),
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
            }];
            let schedule = ScheduleEntry {
                summary: Some("every day at 09:00".to_string()),
                next_fire_at: Some("2026-11-26T09:00:00.000Z".to_string()),
            };
            vec![schedule_line(
                &state,
                look,
                &schedule,
                false,
                Some("pause"),
                width,
            )]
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
        card_entry("decision", &[]),
        card_entry("choice", &["email", "chat"]),
        // The card in front of the reader: its replies take the answer flow's lines and the
        // cursor's mark stands on the first reply.
        entry(
            "question_card",
            "the cursor on a reply",
            8,
            |state, look, width| {
                let item = card(&["email", "chat"]);
                let mut state = state.clone();
                state.overlay = Some(Overlay {
                    item_id: item.id.clone(),
                    options: item.options.clone(),
                    item: InboxItem {
                        id: item.id.clone(),
                        bot_id: "hello".to_string(),
                        question: item.question.clone(),
                        options: item.options.clone(),
                        ..InboxItem::default()
                    },
                    phase: Phase::Idle,
                    buffer: String::new(),
                    caret: 0,
                    rerun: None,
                });
                state.overlay_view = OverlayView {
                    on_card: true,
                    cursor: Some(0),
                    ..OverlayView::default()
                };
                (0..8)
                    .map(|row| card_line(&state, look, "hello", &item, row, width))
                    .collect()
            },
        ),
        // A decision whose kind a bypass reaches offers the bypass row under the approve row.
        entry(
            "question_card",
            "a bypass on offer",
            10,
            |state, look, width| {
                let item = card(&[]);
                let mut state = state.clone();
                state.overlay = Some(Overlay {
                    item_id: item.id.clone(),
                    options: Vec::new(),
                    item: InboxItem {
                        id: item.id.clone(),
                        bot_id: "hello".to_string(),
                        question: item.question.clone(),
                        grants: Some(Grant {
                            kind: "write".to_string(),
                            rung: "ask".to_string(),
                        }),
                        ..InboxItem::default()
                    },
                    phase: Phase::Idle,
                    buffer: String::new(),
                    caret: 0,
                    rerun: None,
                });
                state.overlay_view = OverlayView {
                    on_card: true,
                    cursor: Some(2),
                    ..OverlayView::default()
                };
                (0..10)
                    .map(|row| card_line(&state, look, "hello", &item, row, width))
                    .collect()
            },
        ),
    ]
}
