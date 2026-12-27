// ───────────────────────────────────────────────────────────────────
// MODULE: List Gallery Entries
// ───────────────────────────────────────────────────────────────────

//! The panel's parts and the docked fields: `group_heading`, `status_mark` and `detail_block`.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::{Line, Span};
use ratatui::widgets::Paragraph;
use ratatui::Frame;

use bots_tui::components::detail_block::chat_detail;
use bots_tui::components::group_heading;
use bots_tui::components::status_mark::{marker, standing_mark, state_color};
use bots_tui::ids::Surface;
use bots_tui::model::{ConversationSummary, RunState};
use bots_tui::state::{Group, PaneState, Payload, RunStanding, State};
use bots_tui::style::look::Look;

use crate::{chat_support, pane_support, Entry};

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
    let mut entries = group_headings();
    entries.extend(status_marks());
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

/// The heading above a group of activity rows, one title that fits and one cut to the width, and
/// the bots list form in the ink of its group, drawn by the list that holds it.
fn group_headings() -> Vec<Entry> {
    let panel = panel_state();
    let working = working_state();
    let unread = unread_state();
    let mut folded = panel_state();
    folded.panel_folded = vec![Group::Idle];
    vec![
        paragraph_entry("group_heading", "plain", 24, 1, |width, look| {
            Paragraph::new(group_heading::line("Needs you", 2, width, look))
        }),
        paragraph_entry("group_heading", "clipped", 24, 1, |width, look| {
            Paragraph::new(group_heading::line(
                "Scheduled for the next 24 hours",
                2,
                width,
                look,
            ))
        }),
        // A quiet group draws folded to its heading, open while the selection is in it, and on
        // the selection band with the focus mark while the heading itself is selected.
        paragraph_entry("group_heading", "folded", 24, 1, |width, look| {
            Paragraph::new(group_heading::fold_line(
                "Done",
                4,
                group_heading::Fold::Closed,
                width,
                look,
            ))
        }),
        paragraph_entry("group_heading", "open", 24, 1, |width, look| {
            Paragraph::new(group_heading::fold_line(
                "Done",
                4,
                group_heading::Fold::Open,
                width,
                look,
            ))
        }),
        paragraph_entry("group_heading", "selected", 24, 1, |width, look| {
            Paragraph::new(group_heading::fold_line(
                "Done",
                4,
                group_heading::Fold::Selected,
                width,
                look,
            ))
        }),
        panel_entry(panel, "panel needs you", ROW_COLS, "Needs you"),
        panel_entry(panel_state(), "panel failed", ROW_COLS, "Failed"),
        panel_entry(working, "panel working", ROW_COLS, "Working"),
        panel_entry(unread, "may need you", ROW_COLS, "May need you"),
        panel_entry(folded, "panel folded", ROW_COLS, "Idle"),
        panel_entry(panel_state(), "panel narrow", 24, "Needs you"),
    ]
}

/// One heading of the bots list, taken from the lines the list draws for the state.
fn panel_entry(state: State, name: &'static str, cols: u16, title: &'static str) -> Entry {
    paragraph_entry("group_heading", name, cols, 1, move |width, look| {
        Paragraph::new(panel_heading(&state, look, width, title))
    })
}

/// The heading line the bots list draws over one group, found among the lines it draws.
fn panel_heading(state: &State, look: &Look, width: usize, title: &str) -> Line<'static> {
    bots_tui::screens::bot_panel::list_lines(state, look, width, 40)
        .into_iter()
        .find(|line| {
            let text = line.to_string();
            let text = text
                .trim_start()
                .trim_start_matches('\u{25b8}')
                .trim_start_matches("[+]")
                .trim_start();
            text.starts_with(title)
        })
        .expect("the list draws the heading")
}

/// A state whose status and inbox reads landed, so the list holds its groups.
fn panel_state() -> State {
    let mut state = pane_support::base(140, 40);
    pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
    state
}

/// The same state with a working run read, so its bot stands in the working group.
fn working_state() -> State {
    let mut state = panel_state();
    pane_support::land(
        &mut state,
        Payload::Activity(pane_support::activity_fixture()),
    );
    if let Some(row) = state
        .status
        .rows
        .rows
        .iter_mut()
        .find(|row| row.kind == "bot" && row.bot_id == "nightly-report")
    {
        row.last_run = None;
    }
    state
}

/// A state whose first questions read failed, so the heading warns instead of counting.
fn unread_state() -> State {
    let mut state = pane_support::base(140, 40);
    pane_support::fail(&mut state, Surface::Inbox);
    state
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
