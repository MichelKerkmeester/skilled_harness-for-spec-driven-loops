// ───────────────────────────────────────────────────────────────────
// MODULE: List Gallery Entries
// ───────────────────────────────────────────────────────────────────

//! The list parts: `group_heading`, `status_mark`, `routine_row` and `detail_block`.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::{Line, Span};
use ratatui::widgets::Paragraph;
use ratatui::Frame;

use bots_tui::components::detail_block::{
    activity_detail, chat_detail, inbox_detail, routines_detail,
};
use bots_tui::components::group_heading;
use bots_tui::components::routine_row::routine_line;
use bots_tui::components::status_mark::{marker, state_color};
use bots_tui::ids::BotId;
use bots_tui::model::{ActivityGroup, ActivityRow, Grant, InboxItem, ItemState, Routine, RunState};
use bots_tui::state::{PaneState, State};
use bots_tui::style::look::Look;
use bots_tui::style::metrics::{DETAIL_WIDTH, ROUTINE_LINES};

use crate::chat_support;
use crate::pane_support;
use crate::Entry;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The columns a list row draws in, the body width of the mockup's narrow frame.
const ROW_COLS: u16 = 80;

/// The columns a detail line is cut to, the width the pane frame gives the detail column.
const DETAIL_COLS: u16 = DETAIL_WIDTH as u16;

/// The rows one routine takes, the four display lines the routines pane gives it.
const ROUTINE_ROWS: u16 = ROUTINE_LINES as u16;

/// The rows each detail shape takes: its heading, a blank row and then one row per field, note
/// or hint it draws.
const ACTIVITY_DETAIL_ROWS: u16 = 8;
const INBOX_DETAIL_ROWS: u16 = 11;
const INBOX_GRANT_DETAIL_ROWS: u16 = 12;
const ROUTINE_DETAIL_ROWS: u16 = 14;
const CHAT_DETAIL_ROWS: u16 = 8;
const NO_DETAIL_ROWS: u16 = 2;

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Every state of the rows and lines this file owns, one entry per state of each component.
pub fn entries() -> Vec<Entry> {
    let mut entries = group_headings();
    entries.extend(status_marks());
    entries.extend(routine_rows());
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

/// A state whose only field is the fixture instant, which is all a row line reads from it.
fn fixed_clock() -> State {
    State {
        now: pane_support::now(),
        ..State::default()
    }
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

/// The fixture group that holds one row of the given state word, so a row entry draws the row the
/// activity pane would draw for that state.
fn activity_group(raw: &str) -> ActivityGroup {
    let state = RunState::from_raw(raw);
    for mut group in pane_support::activity_fixture() {
        if let Some(index) = group.rows.iter().position(|row| row.state == state) {
            let row = group.rows.remove(index);
            group.rows = vec![row];
            return group;
        }
    }
    // The fixture draws every known state, so only a state word this build does not know needs a
    // row of its own.
    ActivityGroup {
        id: "unknown".to_string(),
        title: "Unknown".to_string(),
        rows: vec![ActivityRow {
            bot_id: "hello".to_string(),
            identity: "skilled-scratch/hello".to_string(),
            state,
            at: pane_support::NOW.to_string(),
            ..ActivityRow::default()
        }],
    }
}

/// A routine's four display lines, in the rows the routines pane gives one routine.
fn routine_lines(
    routine: &Routine,
    selected: Option<&BotId>,
    width: usize,
    look: &Look,
) -> Vec<Line<'static>> {
    let state = fixed_clock();
    (0..ROUTINE_LINES)
        .map(|offset| -> Line<'static> {
            routine_line(
                look,
                routine,
                offset,
                selected,
                width,
                state.now,
                state.local_offset,
            )
        })
        .collect()
}

/// The first fixture routine, drawn idle and drawn as the selected one.
fn routine_rows() -> Vec<Entry> {
    let routine = pane_support::routines_fixture().remove(0);
    let idle = routine.clone();
    vec![
        paragraph_entry(
            "routine_row",
            "idle",
            ROW_COLS,
            ROUTINE_ROWS,
            move |width, look| Paragraph::new(routine_lines(&idle, None, width, look)),
        ),
        paragraph_entry(
            "routine_row",
            "selected",
            ROW_COLS,
            ROUTINE_ROWS,
            move |width, look| {
                Paragraph::new(routine_lines(&routine, Some(&routine.bot_id), width, look))
            },
        ),
    ]
}

/// The detail column of each kind of selected row and the column while no row is selected.
fn detail_blocks() -> Vec<Entry> {
    let group = activity_group("needs_you");
    let row = group.rows[0].clone();
    let open = pane_support::inbox_fixture()
        .into_iter()
        .find(|item| item.state == ItemState::Open)
        .expect("the inbox fixture holds an open item");
    let granted = InboxItem {
        grants: Some(Grant {
            kind: "send".to_string(),
            rung: "kind".to_string(),
        }),
        ..open.clone()
    };
    let routine = pane_support::routines_fixture().remove(0);
    let chat = chat_support::frame_state("Chat, loaded", ROW_COLS, 24);
    let bot = chat.chat_view.bot.clone();
    vec![
        paragraph_entry(
            "detail_block",
            "activity",
            DETAIL_COLS,
            ACTIVITY_DETAIL_ROWS,
            move |width, look| {
                detail_paragraph(activity_detail(&fixed_clock(), &row, width, look), look)
            },
        ),
        paragraph_entry(
            "detail_block",
            "inbox",
            DETAIL_COLS,
            INBOX_DETAIL_ROWS,
            move |width, look| {
                detail_paragraph(inbox_detail(&fixed_clock(), &open, width, look), look)
            },
        ),
        paragraph_entry(
            "detail_block",
            "inbox with a grant",
            DETAIL_COLS,
            INBOX_GRANT_DETAIL_ROWS,
            move |width, look| {
                detail_paragraph(inbox_detail(&fixed_clock(), &granted, width, look), look)
            },
        ),
        paragraph_entry(
            "detail_block",
            "routine",
            DETAIL_COLS,
            ROUTINE_DETAIL_ROWS,
            move |width, look| {
                detail_paragraph(routines_detail(&fixed_clock(), &routine, width, look), look)
            },
        ),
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
