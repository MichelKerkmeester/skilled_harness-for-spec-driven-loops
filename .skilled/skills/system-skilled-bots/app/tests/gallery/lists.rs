// ───────────────────────────────────────────────────────────────────
// MODULE: List Gallery Entries
// ───────────────────────────────────────────────────────────────────

//! The docked fields and the state marks: `status_mark` and `detail_block`.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::{Line, Span};
use ratatui::widgets::Paragraph;
use ratatui::Frame;

use bots_tui::components::detail_block::chat_detail;
use bots_tui::components::status_mark::{marker, standing_mark, state_color};
use bots_tui::model::{ConversationSummary, RunState};
use bots_tui::state::{PaneState, RunStanding, State};
use bots_tui::style::look::Look;

use crate::{chat_support, Entry};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The columns a list row draws in, the body width of the mockup's narrow frame.
const ROW_COLS: u16 = 80;

/// The columns the docked fields are cut to.
const DETAIL_COLS: u16 = 47;

/// The rows each detail shape takes: its heading, a blank row and then one row per field.
const CHAT_DETAIL_ROWS: u16 = 8;
const NO_DETAIL_ROWS: u16 = 2;

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Every state of the rows and lines this file owns, one entry per state of each component.
pub fn entries() -> Vec<Entry> {
    let mut entries = status_marks();
    entries.extend(detail_blocks());
    entries
}

/// One entry that paints the paragraph a component's own functions return, at the area's width.
fn paragraph_entry(
    component: &'static str,
    state: &'static str,
    cols: u16,
    rows: u16,
    paragraph: impl Fn(usize, &Look) -> Paragraph<'static> + 'static,
) -> Entry {
    Entry {
        component,
        state,
        cols,
        rows,
        draw: Box::new(move |frame: &mut Frame, area: Rect, look: &Look| {
            let width = usize::from(area.width);
            frame.render_widget(paragraph(width, look), area);
        }),
    }
}

/// The detail column's paragraph, painted in the detail role as the pane frame paints it.
fn detail_paragraph(lines: Vec<Line<'static>>, look: &Look) -> Paragraph<'static> {
    Paragraph::new(lines).style(look.role(|roles| roles.detail))
}

/// The eight run states, each drawn as the marker glyph and the mark role its state names.
fn status_marks() -> Vec<Entry> {
    let states = [
        ("needs you", RunState::NeedsYou),
        ("working", RunState::Working),
        ("scheduled", RunState::Scheduled),
        ("done", RunState::Done),
        ("stopped", RunState::Stopped),
        ("failed", RunState::Failed),
        ("recurring", RunState::Recurring),
        ("unknown", RunState::Unknown("some-new-state".to_string())),
    ];
    let mut entries: Vec<Entry> = states
        .into_iter()
        .map(|(state, run)| {
            paragraph_entry("status_mark", state, 1, 1, move |_width, look| {
                let mark = Span::styled(marker(&run, look), state_color(look, &run));
                Paragraph::new(Line::from(mark))
            })
        })
        .collect();
    // A settled question keeps its sign in the quiet ink, so the mark reads unasked.
    entries.push(paragraph_entry(
        "status_mark",
        "settled needs you",
        1,
        1,
        |_width, look| {
            let standing = RunStanding {
                state: RunState::NeedsYou,
                words: String::new(),
                took: None,
                reason: None,
                settled: true,
            };
            Paragraph::new(Line::from(standing_mark(&standing, look)))
        },
    ));
    entries
}

/// The conversation's docked fields, and the fields while no bot is chosen.
fn detail_blocks() -> Vec<Entry> {
    let chat = chat_support::frame_state("Chat, loaded", ROW_COLS, 24);
    let bot = chat.chat_view.bot.clone();
    vec![
        paragraph_entry(
            "detail_block",
            "chat",
            DETAIL_COLS,
            CHAT_DETAIL_ROWS,
            move |width, look| {
                let pane = chat.chat.pane_state();
                detail_paragraph(chat_detail(&chat, bot.as_ref(), pane, width, look), look)
            },
        ),
        paragraph_entry(
            "detail_block",
            "none",
            DETAIL_COLS,
            NO_DETAIL_ROWS,
            |width, look| {
                // Only the chat detail draws with no row selected, so it stands for every pane
                // whose selection names no row the payload still holds.
                let state = State::default();
                detail_paragraph(
                    chat_detail(&state, None, PaneState::Rows, width, look),
                    look,
                )
            },
        ),
        detail_entry(
            chat_support::frame_state("Chat, parked with its item id", ROW_COLS, 24),
            "needs you",
            9,
        ),
        detail_entry(
            chat_support::frame_state("Chat, failed with its reason", ROW_COLS, 24),
            "failed",
            8,
        ),
        detail_entry(
            chat_support::frame_state("Chat, sending", ROW_COLS, 24),
            "sending",
            7,
        ),
        detail_entry(
            chat_support::frame_state("Chat, unanswered message", ROW_COLS, 24),
            "unanswered",
            7,
        ),
        detail_entry(
            chat_support::frame_state("Chat, load error with no rows", ROW_COLS, 24),
            "read failed",
            5,
        ),
        detail_entry(titled_state(), "with a title", 9),
    ]
}

/// One entry of the docked fields, drawn from the state that reaches it.
fn detail_entry(state: State, name: &'static str, rows: u16) -> Entry {
    let bot = state.chat_view.bot.clone();
    paragraph_entry(
        "detail_block",
        name,
        DETAIL_COLS,
        rows,
        move |width, look| {
            let pane = state.chat.pane_state();
            detail_paragraph(chat_detail(&state, bot.as_ref(), pane, width, look), look)
        },
    )
}

/// The loaded chat with its conversation titled, as the list read gives it.
fn titled_state() -> State {
    let mut state = chat_support::frame_state("Chat, loaded", ROW_COLS, 24);
    state.chat_view.conversations_for = state.chat_view.bot.clone();
    state.chat_view.conversations = vec![ConversationSummary {
        conversation_id: "hello".to_string(),
        title: Some("Release week".to_string()),
        ..ConversationSummary::default()
    }];
    state
}
