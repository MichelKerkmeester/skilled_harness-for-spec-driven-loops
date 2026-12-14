// ───────────────────────────────────────────────────────────────────
// MODULE: Panel Gallery Entries
// ───────────────────────────────────────────────────────────────────

//! The panels over the body: `panel`, `palette_panel`, `palette_confirm`, `help_panel` and
//! `health_page`.
//! The help panel measures their own rectangle from the state's size, so every
//! entry sizes its state for the frame its area comes from and draws into that frame's body band.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::widgets::Paragraph;
use ratatui::Frame;

use bots_tui::components::{health_page, help_panel, palette_confirm, palette_panel, panel};
use bots_tui::ids::BotId;
use bots_tui::state::Health;
use bots_tui::state::{palette_listed, Help, Palette, Payload, State, Verb};
use bots_tui::style::look::Look;
use bots_tui::style::metrics::CHROME_ROWS;

use crate::pane_support;
use crate::Entry;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The columns a panel part draws in, the mockup's narrow frame.
const PANEL_COLS: u16 = 80;

/// The body rows a panel part draws in, the rows the mockup's narrow frame leaves it.
const BODY_ROWS: u16 = 17;

/// The rows a state is sized for, the body plus the chrome rows the bands around it take.
const FRAME_ROWS: u16 = BODY_ROWS + CHROME_ROWS;

/// The columns of the box states, wide enough for a title and both counts on their own edges.
const BOX_COLS: u16 = 40;

/// The rows of the box states, the two borders and the rows the box holds.
const BOX_ROWS: u16 = 7;

/// The rows of the short body the scrolled command menu draws in.
const MENU_ROWS: u16 = 10;

/// The rows of the short body the scrolled help panel draws in.
const SHORT_ROWS: u16 = 8;

/// The columns a compact confirm line wraps at, narrow enough that the line takes two rows.
const COMPACT_COLS: u16 = 40;

/// The rows a compact confirm line draws in, the two its text wraps to inside a short body.
const COMPACT_ROWS: u16 = 4;

/// The first text row the scrolled help panel shows.
const SCROLLED_HELP: usize = 2;

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Every state of the panels this file owns, one entry per state of each component.
pub fn entries() -> Vec<Entry> {
    let mut entries = boxes();
    entries.extend(palettes());
    entries.extend(confirms());
    entries.extend(helps());
    entries.extend(health_pages());
    entries
}

/// The four box states: the plain frame and the frame naming the rows it hides above, below and on
/// both of its edges.
fn boxes() -> Vec<Entry> {
    vec![
        entry("panel", "plain", BOX_COLS, BOX_ROWS, |frame, area, look| {
            boxed(frame, area, look, 0, 0)
        }),
        entry("panel", "above", BOX_COLS, BOX_ROWS, |frame, area, look| {
            boxed(frame, area, look, 2, 0)
        }),
        entry("panel", "below", BOX_COLS, BOX_ROWS, |frame, area, look| {
            boxed(frame, area, look, 0, 3)
        }),
        entry("panel", "both", BOX_COLS, BOX_ROWS, |frame, area, look| {
            boxed(frame, area, look, 2, 3)
        }),
    ]
}

/// The five command menu states: every command, a narrowed list, a miss, a list no row arms and a
/// window scrolled to the row Enter would run.
fn palettes() -> Vec<Entry> {
    vec![
        menu_entry("all", |frame, area, look| {
            let state = menu_state("", PANEL_COLS, FRAME_ROWS);
            palette_panel::draw_palette(frame, area, &state, look)
        }),
        // A word-start match is the command the operator is typing, so the border names its
        // position in the narrowed list.
        menu_entry("filtered", |frame, area, look| {
            let state = menu_state("r", PANEL_COLS, FRAME_ROWS);
            palette_panel::draw_palette(frame, area, &state, look)
        }),
        // A filter that matches nothing says so, so an empty panel never reads as a slow one.
        menu_entry("no match", |frame, area, look| {
            let state = menu_state("zzz", PANEL_COLS, FRAME_ROWS);
            palette_panel::draw_palette(frame, area, &state, look)
        }),
        // A match inside a word arms no row, so Enter sends nothing until an arrow arms one.
        menu_entry("none armed", |frame, area, look| {
            let state = menu_state("able", PANEL_COLS, FRAME_ROWS);
            palette_panel::draw_palette(frame, area, &state, look)
        }),
        // The window follows the selection, so the last row keeps its own line at the bottom.
        entry(
            "palette_panel",
            "scrolled",
            PANEL_COLS,
            MENU_ROWS,
            |frame, area, look| {
                let state = inbox_menu_state(PANEL_COLS, MENU_ROWS + CHROME_ROWS);
                palette_panel::draw_palette(frame, area, &state, look)
            },
        ),
    ]
}

/// The two forms of the confirm line: under the menu that holds it and alone over the view a short
/// menu cannot.
fn confirms() -> Vec<Entry> {
    vec![
        // The form the menu draws is laid out by the menu itself, because this component owns only
        // the form a panel too short to hold the line needs.
        entry(
            "palette_confirm",
            "in the palette",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = menu_state("", PANEL_COLS, FRAME_ROWS);
                if let Some(palette) = state.palette.as_mut() {
                    palette.confirm = Some((Verb::Run, BotId("digest".to_string())));
                }
                palette_panel::draw_palette(frame, area, &state, look)
            },
        ),
        // With no frame and no label, the line must still be read whole before the next key sends.
        entry(
            "palette_confirm",
            "compact",
            COMPACT_COLS,
            COMPACT_ROWS,
            |frame, area, look| {
                let confirm = (Verb::Run, BotId("digest".to_string()));
                let style = look.role(|roles| roles.panel);
                palette_confirm::draw_confirm_line(frame, area, &confirm, "digest", style)
            },
        ),
    ]
}

/// The two help panel states: the whole list and a list scrolled by its own keys in a short body.
fn helps() -> Vec<Entry> {
    vec![
        entry(
            "help_panel",
            "whole",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = pane_support::base(PANEL_COLS, FRAME_ROWS);
                state.help = Some(Help::default());
                help_panel::draw_help(frame, area, &state, look)
            },
        ),
        // The inbox tab lists the prompt keys as well, so a short body shows part of the list and
        // the border counts the rows on both sides of the view.
        entry(
            "help_panel",
            "scrolled",
            PANEL_COLS,
            SHORT_ROWS,
            |frame, area, look| {
                let rows = SHORT_ROWS + CHROME_ROWS;
                let mut state = pane_support::base(PANEL_COLS, rows);
                state.help = Some(Help {
                    scroll: SCROLLED_HELP,
                });
                help_panel::draw_help(frame, area, &state, look)
            },
        ),
    ]
}

/// The two health page states: the fixture's bots, two of them held and one with a launchd job
/// not loaded, beside a listener that is down; and the calm line when nothing needs a look.
fn health_pages() -> Vec<Entry> {
    vec![
        entry(
            "health_page",
            "blocks",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = pane_support::base(PANEL_COLS, FRAME_ROWS);
                if let Some(listener) = state.status.rows.listeners.first_mut() {
                    listener.state = "down".to_string();
                }
                state.health = Some(Health::default());
                health_page::draw_health(frame, area, &state, look)
            },
        ),
        entry(
            "health_page",
            "calm",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = pane_support::base(PANEL_COLS, FRAME_ROWS);
                for row in &mut state.status.rows.rows {
                    row.state = "ok".to_string();
                    row.flags = vec!["ok".to_string()];
                    row.held_by = None;
                    row.launchd.clear();
                }
                state.health = Some(Health::default());
                health_page::draw_health(frame, area, &state, look)
            },
        ),
    ]
}

/// One entry: the component's file name, the state it draws, the area it draws in and its draw.
fn entry(
    component: &'static str,
    state: &'static str,
    cols: u16,
    rows: u16,
    draw: impl Fn(&mut Frame, Rect, &Look) + 'static,
) -> Entry {
    Entry {
        component,
        state,
        cols,
        rows,
        draw: Box::new(draw),
    }
}

/// One command menu entry, its state sized for the frame the menu is measured against.
fn menu_entry(state: &'static str, draw: impl Fn(&mut Frame, Rect, &Look) + 'static) -> Entry {
    entry("palette_panel", state, PANEL_COLS, BODY_ROWS, draw)
}

/// Draws the panel frame with a row of its own inside it, so the counts read against a box in use.
fn boxed(frame: &mut Frame, area: Rect, look: &Look, above: usize, below: usize) {
    let style = look.role(|roles| roles.panel);
    let block = panel::block(look, " Approval ", above, below, style);
    let inner = block.inner(area);
    frame.render_widget(block, area);
    frame.render_widget(Paragraph::new("status   ready").style(style), inner);
}

/// A state at the given frame size whose open menu sits over the routines list, narrowed by a
/// filter.
///
/// The routines tab names one bot on its selected row, so the menu lists the six verbs that bot
/// answers to beside the bot command and the filter.
fn menu_state(filter: &str, cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::land(
        &mut state,
        Payload::Routines(pane_support::routines_fixture()),
    );
    state.chat_view.bot = state
        .routines
        .rows
        .first()
        .map(|routine| routine.bot_id.clone());
    state.palette = Some(Palette {
        filter: filter.to_string(),
        ..Palette::default()
    });
    state
}

/// A state at a short frame whose open menu sits over the inbox list with its last row selected,
/// so the window shows the rows above the one Enter runs.
fn inbox_menu_state(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
    state.palette = Some(Palette::default());
    let last = palette_listed(&state).len().saturating_sub(1);
    if let Some(palette) = state.palette.as_mut() {
        palette.selected = last;
    }
    state
}
