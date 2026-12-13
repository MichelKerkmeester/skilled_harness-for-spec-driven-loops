// ───────────────────────────────────────────────────────────────────
// MODULE: State Gallery Entries
// ───────────────────────────────────────────────────────────────────

//! The notes the page draws while it holds nothing to show, `empty_state`, and the page a checkout
//! with no bot draws, `first_run`.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::Line;
use ratatui::widgets::Paragraph;

use bots_tui::components::empty_state::{chat_empty_lines, note_line, CHAT_NO_BOT, CHAT_NO_BOTS};
use bots_tui::components::first_run::first_run_body;
use bots_tui::components::pane_frame::{paint, Body};
use bots_tui::model::StatusPayload;
use bots_tui::state::{Payload, Size, State};
use bots_tui::style::look::Look;

use crate::pane_support;
use crate::Entry;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The instant the status index was built at, the same one the status fixture names.
const BUILT_AT: &str = "2026-11-25T21:13:52.000Z";

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// Builds one pane body from the look and the area it draws in, the way a screen builds it.
type Build = Box<dyn Fn(&Look, Rect) -> Body>;

/// Builds the lines an empty pane writes from the look and the width it draws in, the way the
/// screen builds them.
type LinesBuild = Box<dyn Fn(&Look, usize) -> Vec<Line<'static>>>;

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Every state of the bodies this file owns, one entry per state of each component.
pub fn entries() -> Vec<Entry> {
    vec![
        lines_entry(
            "empty_state",
            "no bot",
            80,
            1,
            Box::new(|look, width| vec![note_line(look, CHAT_NO_BOT, width)]),
        ),
        lines_entry(
            "empty_state",
            "no bots",
            80,
            1,
            Box::new(|look, width| vec![note_line(look, CHAT_NO_BOTS, width)]),
        ),
        lines_entry(
            "empty_state",
            "no messages",
            80,
            2,
            Box::new(|look, width| chat_empty_lines(look, "reviewer", width)),
        ),
        body_entry(
            "first_run",
            "index built",
            80,
            9,
            Box::new(|look, area| first_run_body(&first_run_state(Some(BUILT_AT)), look, area)),
        ),
        body_entry(
            "first_run",
            "index missing",
            80,
            9,
            Box::new(|look, area| first_run_body(&first_run_state(None), look, area)),
        ),
    ]
}

/// One entry whose state is a pane body, painted the way a screen paints it, with no composer and
/// no caret over it.
fn body_entry(
    component: &'static str,
    state: &'static str,
    cols: u16,
    rows: u16,
    build: Build,
) -> Entry {
    Entry {
        component,
        state,
        cols,
        rows,
        draw: Box::new(move |frame, area, look| {
            paint(frame, area, look, build(look, area), None, false, true);
        }),
    }
}

/// One entry whose state is a run of lines a pane writes in place of a row, built from the look
/// and the width it draws in.
fn lines_entry(
    component: &'static str,
    state: &'static str,
    cols: u16,
    rows: u16,
    build: LinesBuild,
) -> Entry {
    Entry {
        component,
        state,
        cols,
        rows,
        draw: Box::new(move |frame, area, look| {
            frame.render_widget(Paragraph::new(build(look, usize::from(area.width))), area);
        }),
    }
}

/// A state whose status read landed and names no bot, the one case the first-run page draws, with
/// or without the instant its index was built.
fn first_run_state(built_at: Option<&str>) -> State {
    let mut state = State {
        size: Size { cols: 80, rows: 9 },
        now: pane_support::now(),
        ..State::default()
    };
    pane_support::land(
        &mut state,
        Payload::Status(StatusPayload {
            built_at: built_at.map(str::to_string),
            ..StatusPayload::default()
        }),
    );
    state
}
