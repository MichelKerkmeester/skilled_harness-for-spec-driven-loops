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
use bots_tui::components::schedule_line::{permissions_line, schedule_line, unread_line};
use bots_tui::components::timeline_event::{
    day_line, day_line_marked, event_line, expired_line, talk_line,
};
use bots_tui::ids::{BotId, ItemId};
use bots_tui::layout::chat::talk::{TalkKind, TalkRow};
use bots_tui::layout::overlay::card::{card_view, saw};
use bots_tui::model::{
    InboxItem, PayloadOption, PayloadQuestion, Proposal, QuestionFacts, RunEntry, ScheduleEntry,
    StandingGrant, TimelineEntry, TimelinePayload,
};
use bots_tui::state::card::{Card, Opening};
use bots_tui::state::{local_day, Overlay, Phase, Shown, Size, State, Unread};
use bots_tui::text::shown::Piece;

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
    entry_at(component, state, LINE_COLS, rows, draw)
}

/// One entry of the given columns and rows that draws the lines a part returns at the top of its
/// area.
fn entry_at(
    component: &'static str,
    state: &'static str,
    cols: u16,
    rows: u16,
    draw: impl Fn(&State, &bots_tui::style::look::Look, usize) -> Vec<Line<'static>> + 'static,
) -> Entry {
    Entry {
        component,
        state,
        cols,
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
    entry_at("question_card", "open", 80, 12, |state, look, width| {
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

/// The clock of a bot with a live bypass that ends at the given time.
fn bypass_state(until: &str) -> State {
    let mut state = clock();
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.grants.rows = vec![StandingGrant {
        grant_id: "hello.bypass".to_string(),
        bot_id: "hello".to_string(),
        kind: "bypass".to_string(),
        granted_by: "ada".to_string(),
        granted_at: "2026-11-25T21:12:04.000Z".to_string(),
        expires_at: until.to_string(),
        ..StandingGrant::default()
    }];
    state
}

/// One row of a question in the talk, in the given kind and words.
fn talk_entry(name: &'static str, kind: TalkKind, column: usize, words: &'static str) -> Entry {
    entry("timeline_event", name, 1, move |_, look, width| {
        let row = TalkRow {
            kind: kind.clone(),
            column,
            pieces: vec![Piece {
                text: words.to_string(),
                stale: false,
            }],
            back: None,
        };
        vec![talk_line(look, &row, width)]
    })
}

/// One question the page holds open, at the given window width.
fn card_state(item: InboxItem, cols: u16) -> State {
    let mut state = State {
        now: now(),
        ..State::default()
    };
    state.size = Size { cols, rows: 24 };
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
    state
}

/// One open question of the shown bot, as the page holds it.
fn demo_item() -> InboxItem {
    let mut item = InboxItem {
        id: ItemId("20261125T211204Z-7c1e9a40".to_string()),
        bot_id: "hello".to_string(),
        question: "Ship the release?".to_string(),
        options: vec!["email".to_string(), "chat".to_string()],
        expires_at: "2026-11-25T21:54:04.000Z".to_string(),
        ..InboxItem::default()
    };
    // The runtime names what it asks for. Without it the card warns of an older bots command.
    item.facts.asks = Some("approval".to_string());
    item
}

/// One memory the shown bot wants kept.
fn memory_item() -> InboxItem {
    let mut item = demo_item();
    item.kind = Some("memory-proposal".to_string());
    item.question = "Remember this?".to_string();
    item.facts.proposal = Some(Proposal {
        bot: "hello".to_string(),
        fact: Some("Deploys run on Fridays after 15:00.".to_string()),
        ..Proposal::default()
    });
    item
}

/// One batch of two questions, as the runtime sends it.
fn batch_item() -> InboxItem {
    let mut item = demo_item();
    item.question = "Which channel should hold the notes?".to_string();
    item.facts.asks = Some("answer".to_string());
    item.facts.asked = Some("Which channel should hold the notes?".to_string());
    item.facts.yes_no = Some(false);
    let option = |label: &str, description: Option<&str>| PayloadOption {
        label: label.to_string(),
        description: description.map(str::to_string),
    };
    let facts = |asked: &str, yes_no: bool| {
        Some(QuestionFacts {
            asks: Some("answer".to_string()),
            asked: Some(asked.to_string()),
            yes_no: Some(yes_no),
            ..QuestionFacts::default()
        })
    };
    item.questions = vec![
        PayloadQuestion {
            id: "q1".to_string(),
            text: "Which channel should hold the notes?".to_string(),
            required: true,
            options: Some(vec![
                option("email", Some("One message a day, easy to search later.")),
                option("chat", None),
            ]),
            asks: Some("answer".to_string()),
            facts: facts("Which channel should hold the notes?", false),
        },
        PayloadQuestion {
            id: "q2".to_string(),
            text: "Should the old build folders be deleted?".to_string(),
            required: true,
            options: Some(vec![
                option("keep them", None),
                option("delete them", Some("Frees the checkout at once.")),
            ]),
            asks: Some("answer".to_string()),
            facts: facts("Should the old build folders be deleted?", true),
        },
    ];
    item
}

/// Marks the open card as seen, as a drawn frame does.
fn saw_card(state: &mut State) {
    let open = card_view(state).expect("the card is open");
    saw(state.card.as_mut().expect("the card is open"), open);
}

/// One entry that draws a ready card with all its rows.
fn ready_card_entry(name: &'static str, state: State) -> Entry {
    let rows = card_view(&state).expect("the card is open").lines.len() as u16;
    // The card lays its rows out for the window, so it draws in the same width.
    let cols = state.size.cols;
    entry_at("question_card", name, cols, rows, move |_, look, width| {
        let open = card_view(&state).expect("the card is open");
        (0..open.lines.len())
            .map(|row| open_line(look, &open, row, width))
            .collect()
    })
}

/// The batch card with its second question shown.
fn batch_tab_state() -> State {
    let mut state = card_state(batch_item(), 80);
    saw_card(&mut state);
    assert!(
        state.card.as_mut().expect("the card is open").next_tab(),
        "the next tab opens"
    );
    state
}

/// The batch card on its review, with both answers given.
fn batch_review_state() -> State {
    let mut state = card_state(batch_item(), 80);
    saw_card(&mut state);
    assert!(
        state.card.as_mut().expect("the card is open").choose(1),
        "the first answer chooses"
    );
    assert!(
        state.card.as_mut().expect("the card is open").next_tab(),
        "the next tab opens"
    );
    saw_card(&mut state);
    assert!(
        state.card.as_mut().expect("the card is open").choose(1),
        "the next answer chooses"
    );
    assert!(
        state.card.as_mut().expect("the card is open").next_tab(),
        "the review opens"
    );
    state
}

/// The open card with words typed in its words line.
fn typed_words_state() -> State {
    let mut state = card_state(demo_item(), 80);
    let card = state.card.as_mut().expect("the card is open");
    assert!(card.choose(3), "the words answer chooses");
    card.set_words("on Friday morning".to_string(), 2);
    state
}

/// The card on the whole window with its first answer chosen.
fn chosen_answer_state() -> State {
    let mut state = card_state(memory_item(), 72);
    state.size.rows = 16;
    state.mouse = true;
    saw_card(&mut state);
    assert!(
        state.card.as_mut().expect("the card is open").choose(1),
        "the first answer chooses"
    );
    state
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
        // A resting answer on the question screen and the Change button stand as plain words.
        button_entry("quiet word at rest", Shows::default()),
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
        // A standing permission widens the schedule label and takes the line under it.
        entry(
            "schedule_line",
            "permissions stand",
            2,
            |state, look, width| {
                let mut state = state.clone();
                state.chat_view.bot = Some(BotId("hello".to_string()));
                state.grants.rows = vec![StandingGrant {
                    bot_id: "hello".to_string(),
                    covers: Some("action".to_string()),
                    expires_at: "2026-11-26T21:14:04.000Z".to_string(),
                    ..StandingGrant::default()
                }];
                let schedule = ScheduleEntry {
                    summary: Some("every day at 09:00".to_string()),
                    next_fire_at: Some("2026-11-26T09:00:00.000Z".to_string()),
                };
                vec![
                    schedule_line(&state, look, &schedule, false, width),
                    permissions_line(look, 1, width),
                ]
            },
        ),
        entry(
            "schedule_line",
            "timeline unavailable",
            1,
            |_, look, width| {
                vec![unread_line(
                    look,
                    Unread::Timeline,
                    Some("bots-ui: show timed out after 10s"),
                    width,
                )]
            },
        ),
        // A stale page can still show a live bypass, with the stale word after it.
        entry(
            "schedule_line",
            "a live bypass, stale",
            1,
            |_, look, width| {
                let schedule = ScheduleEntry {
                    summary: Some("every day at 09:00".to_string()),
                    next_fire_at: Some("2026-11-26T09:00:00.000Z".to_string()),
                };
                vec![schedule_line(
                    &bypass_state("2026-11-25T23:12:04.000Z"),
                    look,
                    &schedule,
                    true,
                    width,
                )]
            },
        ),
        // At a narrow width the next fire gives way and the bypass flag stays.
        entry_at(
            "schedule_line",
            "narrow, no next time",
            60,
            1,
            |_, look, width| {
                let schedule = ScheduleEntry {
                    summary: Some("every day at 09:00".to_string()),
                    next_fire_at: Some("2026-11-26T09:00:00.000Z".to_string()),
                };
                vec![schedule_line(
                    &bypass_state("2026-11-25T23:12:04.000Z"),
                    look,
                    &schedule,
                    false,
                    width,
                )]
            },
        ),
        event_entry("working", "working", None),
        event_entry("done", "done", None),
        event_entry("failed", "failed", Some("git push rejected")),
        event_entry("stopped", "stopped", Some("stopped by ada")),
        entry("timeline_event", "day line", 1, |state, look, width| {
            vec![day_line(state, look, local_day(state, state.now), width)]
        }),
        // The stop question stands in the head row while a working run is asked to stop.
        entry(
            "timeline_event",
            "stop question",
            1,
            |state, look, width| {
                let mut state = state.clone();
                state.chat_view.bot = Some(BotId("hello".to_string()));
                state.timelines.stop_asks = Some("hello".to_string());
                vec![event_line(&state, look, &run("working", None), 0, width)]
            },
        ),
        talk_entry(
            "a waiting question",
            TalkKind::Asks {
                until: Some("Expires in 40m".to_string()),
                last_hour: true,
                waits: true,
            },
            2,
            "hello asks",
        ),
        talk_entry(
            "an answered question",
            TalkKind::Said {
                clock: "21:14".to_string(),
                refused: false,
                next: true,
            },
            9,
            "You said yes",
        ),
        entry(
            "timeline_event",
            "an expired fold line",
            1,
            |_, look, width| vec![expired_line(look, 2, 1, false, false, width)],
        ),
        entry(
            "timeline_event",
            "a marked day line",
            1,
            |state, look, width| {
                vec![day_line_marked(
                    state,
                    look,
                    local_day(state, state.now),
                    43,
                    width,
                )]
            },
        ),
        // The newest run names its step count and the key that opens its steps.
        entry(
            "timeline_event",
            "done with its steps key",
            1,
            |state, look, width| {
                let mut state = state.clone();
                state.size = Size { cols: 80, rows: 24 };
                state.chat_view.bot = Some(BotId("hello".to_string()));
                let done = run("done", None);
                state.timelines.by_bot.insert(
                    "hello".to_string(),
                    Shown {
                        payload: Some(TimelinePayload {
                            entries: vec![TimelineEntry::Run(done.clone())],
                            ..TimelinePayload::default()
                        }),
                        error: None,
                    },
                );
                state.steps.run_id = done.run_id.clone();
                state.steps.end = Some(Default::default());
                state.steps.dropped_counted = 12;
                vec![event_line(&state, look, &done, 0, width)]
            },
        ),
        card_entry(),
        // A memory card stands in a box on a wide page.
        ready_card_entry("boxed card", card_state(memory_item(), 80)),
        // Below the box width the same card takes the whole window.
        ready_card_entry("whole window", {
            let mut state = card_state(memory_item(), 72);
            state.size.rows = 16;
            state
        }),
        ready_card_entry("batch tab row", batch_tab_state()),
        ready_card_entry("batch review", batch_review_state()),
        ready_card_entry("typed words", typed_words_state()),
        ready_card_entry("chosen answer", chosen_answer_state()),
    ]
}
