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
use bots_tui::components::status_mark::{marker, state_color};
use bots_tui::model::RunState;
use bots_tui::state::{PaneState, State};
use bots_tui::style::look::Look;

use crate::chat_support;
use crate::Entry;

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

/// The heading above a group of activity rows, one title that fits and one cut to the width.
fn group_headings() -> Vec<Entry> {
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
    ]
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
    states
        .into_iter()
        .map(|(state, run)| {
            paragraph_entry("status_mark", state, 1, 1, move |_width, look| {
                let mark = Span::styled(marker(&run, look), state_color(look, &run));
                Paragraph::new(Line::from(mark))
            })
        })
        .collect()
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
    ]
}
