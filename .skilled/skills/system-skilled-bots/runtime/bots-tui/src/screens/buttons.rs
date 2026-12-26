// ───────────────────────────────────────────────────────────────────
// MODULE: Buttons On The Screen
// ───────────────────────────────────────────────────────────────────

//! Which words on the screen work as buttons now, and the cells of each. A press, the light under
//! the pointer and the time a button has stood in its place all read this one list, so they never
//! disagree about where a button is.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::{Position, Rect};

use crate::components::footer_keys::footer_buttons;
use crate::components::pane_frame::body_lines_rect;
use crate::layout::chat::{
    chat_composer_taken, chat_top_rows, chat_window, chat_window_rows, question_rect,
};
use crate::layout::overlay::card::{card_view, CardAct, CardView};
use crate::layout::pane::geometry;
use crate::screens::bot_page::{open_card_rows, take_back_cells};
use crate::state::{page_items, Button, State};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Every button a click can press now, with its cells. Empty without the mouse. A button that does
/// nothing, such as a yes before the command was read, is not among them.
pub fn buttons(state: &State) -> Vec<(Button, Rect)> {
    if !state.mouse || state.too_small() {
        return Vec::new();
    }
    // The open list holds the pointer as it holds the keys, so no button of the page around it,
    // footer hints included, takes a press.
    if state.list_shown() {
        return Vec::new();
    }
    let mut found = footer_buttons(state);
    if page_covered(state) {
        return found;
    }
    if state.overlay.is_some() {
        found.extend(card_buttons(state));
    } else {
        found.extend(take_back_buttons(state));
    }
    found
}

/// The button under one cell.
pub fn button_at(state: &State, column: u16, row: u16) -> Option<Button> {
    buttons(state)
        .into_iter()
        .find(|(_, cells)| cells.contains(Position::new(column, row)))
        .map(|(button, _)| button)
}

/// Whether a view, a menu or a list hides the page and the card on it.
fn page_covered(state: &State) -> bool {
    state.live.is_some()
        || state.permissions.is_some()
        || state.elsewhere.is_some()
        || state.viewer.is_some()
        || state.palette.is_some()
        || state.help.is_some()
        || state.health.is_some()
        || state.rename.is_some()
        || state.chat_detail
        || state.list_shown()
}

/// The live buttons of the open card.
fn card_buttons(state: &State) -> Vec<(Button, Rect)> {
    let (Some(open), Some(overlay)) = (card_view(state), state.overlay.as_ref()) else {
        return Vec::new();
    };
    let id = &overlay.item_id;
    let place = card_rows(state, &open);
    let mut found = Vec::new();
    for button in open.buttons.iter().filter(|button| button.live) {
        let named = match button.act {
            CardAct::Answer(number) => Button::Answer(id.clone(), number),
            CardAct::Tab(tab) => Button::Tab(id.clone(), tab),
            CardAct::Send => Button::Send(id.clone()),
            CardAct::Change => Button::Change(id.clone()),
        };
        // An answer is as wide as its card, so no click on it lands beside the button and past the
        // guards of one.
        let (from, to) = match button.act {
            CardAct::Answer(_) => (0, open.width),
            _ => button.cells,
        };
        for row in button.rows.0..button.rows.1 {
            let Some((x, y)) = place.iter().find(|(at, ..)| *at == row).map(|p| (p.1, p.2)) else {
                continue;
            };
            let width = to.saturating_sub(from);
            found.push((
                named.clone(),
                Rect::new(cells(x, from), y, cells(0, width), 1),
            ));
        }
    }
    found
}

/// The rows of the open card that stand on the screen: the row of the card, then its first cell.
fn card_rows(state: &State, open: &CardView) -> Vec<(usize, u16, u16)> {
    if open.boxed {
        return open_card_rows(state, crate::layout::frame::body_rect(state));
    }
    let area = question_rect(state);
    (0..open.lines.len().min(usize::from(area.height)))
        .map(|row| (row, area.x, cells(area.y, row)))
        .collect()
}

/// The ways back from an answer that stand in the talk.
fn take_back_buttons(state: &State) -> Vec<(Button, Rect)> {
    if state.chat_view.bot.is_none() {
        return Vec::new();
    }
    let area = crate::layout::frame::body_rect(state);
    let under = u16::try_from(chat_composer_taken(state, usize::from(area.height)));
    let list = body_lines_rect(
        area,
        state.title_row(),
        state.conversation(),
        under.unwrap_or(u16::MAX),
    );
    let width = geometry(area, state.title_row()).width;
    let items = page_items(state);
    let top = chat_top_rows(state);
    chat_window(state, width, chat_window_rows(state))
        .iter()
        .enumerate()
        .filter_map(|(at, line)| {
            let (id, from, to) = take_back_cells(state, &items, line, width)?;
            let y = cells(list.y, top + at);
            let x = cells(list.x, from);
            (y < list.bottom()).then(|| {
                (
                    Button::TakeBack(id),
                    Rect::new(x, y, cells(0, to.saturating_sub(from)), 1),
                )
            })
        })
        .collect()
}

/// A cell `by` cells after `from`.
fn cells(from: u16, by: usize) -> u16 {
    from.saturating_add(u16::try_from(by).unwrap_or(u16::MAX))
}
