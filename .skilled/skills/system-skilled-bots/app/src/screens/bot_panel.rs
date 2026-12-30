// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Panel
// ───────────────────────────────────────────────────────────────────

//! The bots list: a title, the keys, a search line and one row per bot in attention order, with
//! the other repositories where questions wait among them. It stands in the place of the input,
//! and a list taller than its room keeps the pick in view.
//!
//! The layout is worked out once as a list of entries that name what each row holds, so the draw
//! and the click read the same rows.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::{Line, Span};

use crate::components::clip_spans;
use crate::components::health_page::more_rows;
use crate::components::sidebar;
use crate::layout::palette::{list_band, name_column, pick_window};
use crate::state::{
    bot_name, bots_by_attention, group_of, health_rows, listed_bots, picked_bot, Group, HealthRow,
    PaneState, State,
};
use crate::style::look::{Look, Surface};
use crate::text::printable;
use unicode_width::UnicodeWidthStr;

pub use crate::layout::palette::ListPlace;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// What a click on one row of the panel reaches.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Hit {
    /// A bot's line, which shows that bot.
    Bot(String),
    /// Another repository's rows, by its identity, which open the page that leads there.
    Elsewhere(String),
}

/// What one row of the bots list holds.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ListEntry {
    /// The title row: how many bots there are and how many wait.
    Title,
    /// The keys of the list.
    Keys,
    /// The typed search.
    Search,
    /// A blank row.
    Blank,
    /// A bot's row.
    Bot(String),
    /// Another repository where questions wait, by its identity.
    Elsewhere(String),
    /// The line that stands where no row can: a search no bot matches, or a read that has not
    /// landed or failed.
    Note(String),
    /// How many rows stand above the window.
    Above(usize),
    /// How many rows stand below the window.
    Below(usize),
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The other repositories where a question waits, with how many. A search lists bots, so none
/// stands in a searched list.
fn elsewhere(state: &State) -> Vec<(&str, u64)> {
    if !state.bots_search.is_empty() {
        return Vec::new();
    }
    let Some(checkout) = state.status.rows.checkout.as_ref() else {
        return Vec::new();
    };
    checkout
        .waiting_elsewhere
        .iter()
        .filter(|other| other.waiting > 0)
        .map(|other| (other.identity.as_str(), other.waiting))
        .collect()
}

/// The rows the pick of the list can stand on, in the order the list draws them: the bots in
/// attention order, the other repositories after those that wait.
pub fn stops(state: &State) -> Vec<Hit> {
    let bots = listed_bots(state);
    let at = bots.partition_point(|row| group_of(state, row) < Group::Elsewhere);
    let mut stops: Vec<Hit> = bots
        .iter()
        .map(|row| Hit::Bot(row.bot_id.clone()))
        .collect();
    let others = elsewhere(state)
        .into_iter()
        .map(|(identity, _)| Hit::Elsewhere(identity.to_string()));
    stops.splice(at..at, others);
    stops
}

/// The line of a list that holds no row: what the read says while it has not landed or failed,
/// and that the search matches nothing.
fn note(state: &State) -> Option<String> {
    if matches!(
        state.status.pane_state(),
        PaneState::Loading | PaneState::Error
    ) {
        return health_rows(state).into_iter().find_map(|row| match row {
            HealthRow::Note(words) => Some(words),
            _ => None,
        });
    }
    (!state.bots_search.is_empty())
        .then(|| format!("Nothing matches {}.", printable(&state.bots_search)))
}

/// The rows over the bots, the bots themselves and the rows under them.
fn list_parts(state: &State) -> (Vec<ListEntry>, Vec<ListEntry>, Vec<ListEntry>) {
    let head = vec![
        ListEntry::Title,
        ListEntry::Keys,
        ListEntry::Blank,
        ListEntry::Search,
        ListEntry::Blank,
    ];
    let mut body: Vec<ListEntry> = stops(state)
        .into_iter()
        .map(|stop| match stop {
            Hit::Bot(id) => ListEntry::Bot(id),
            Hit::Elsewhere(identity) => ListEntry::Elsewhere(identity),
        })
        .collect();
    if body.is_empty() {
        body.extend(note(state).map(ListEntry::Note));
    }
    // With no row and nothing to say, one blank row already parts the search from the rule.
    let tail = match body.is_empty() {
        true => Vec::new(),
        false => vec![ListEntry::Blank],
    };
    (head, body, tail)
}

/// The place of the open list on a terminal of the state's size.
pub fn list_place(state: &State) -> ListPlace {
    let (head, body, tail) = list_parts(state);
    let screen = Rect::new(0, 0, state.size.cols, state.size.rows);
    list_band(screen, head.len() + body.len() + tail.len())
}

/// What a click on the terminal row `row` reaches while the list is open: the entry drawn there,
/// and nothing on a rule, on the page above the list or on the footer under it. While the list is
/// closed nothing of it is under the pointer.
pub fn hit_at(state: &State, row: u16) -> Option<Hit> {
    if !state.list_open {
        return None;
    }
    let place = list_place(state).rows;
    let index = row
        .checked_sub(place.y)
        .filter(|index| *index < place.height)?;
    list_hit_at(state, usize::from(place.height), usize::from(index))
}

/// The rows the list draws in a region `rows` tall: every entry while they fit, else the head and
/// a window of the bots that keeps the pick in view, with a count of the rows above and below. A
/// region too short for the head drops its blank rows and then its keys.
pub fn list_window(state: &State, rows: usize) -> Vec<ListEntry> {
    let (mut head, body, tail) = list_parts(state);
    if head.len() + body.len() + tail.len() <= rows {
        head.extend(body);
        head.extend(tail);
        return head;
    }
    if head.len() + body.len() <= rows {
        head.extend(body);
        return head;
    }
    if rows < head.len() + 3 {
        head.retain(|entry| *entry != ListEntry::Blank);
    }
    if rows < head.len() + 3 {
        head.retain(|entry| *entry != ListEntry::Keys);
    }
    let away = state.picked_elsewhere().map(|page| page.identity.as_str());
    let picked = picked_bot(state);
    let at = body
        .iter()
        .position(|entry| match entry {
            ListEntry::Elsewhere(id) => away == Some(id.as_str()),
            ListEntry::Bot(id) => picked == Some(id.as_str()),
            _ => false,
        })
        .unwrap_or(0);
    let len = body.len();
    let (start, end) = pick_window(len, at..at + 1, rows.saturating_sub(head.len()));
    if start > 0 {
        head.push(ListEntry::Above(start));
    }
    head.extend(body.into_iter().take(end).skip(start));
    if end < len {
        head.push(ListEntry::Below(len - end));
    }
    head.truncate(rows);
    head
}

/// What a click on the row at `index` of the list reaches.
pub fn list_hit_at(state: &State, rows: usize, index: usize) -> Option<Hit> {
    match list_window(state, rows).into_iter().nth(index)? {
        ListEntry::Bot(id) => Some(Hit::Bot(id)),
        ListEntry::Elsewhere(id) => Some(Hit::Elsewhere(id)),
        _ => None,
    }
}

/// The columns the list's rows share, read over every listed bot so they hold while it scrolls.
pub(crate) fn columns(state: &State, width: usize) -> sidebar::ListColumns {
    let bots = listed_bots(state);
    let names = bots
        .iter()
        .map(|row| printable(&bot_name(state, &row.bot_id)).width());
    sidebar::ListColumns {
        name: name_column(names, width),
        time: sidebar::time_column(state, bots.iter().map(|row| row.bot_id.as_str())),
    }
}

/// The list's lines for a region `width` wide and `rows` tall.
pub fn list_lines(state: &State, look: &Look, width: usize, rows: usize) -> Vec<Line<'static>> {
    let away = state.picked_elsewhere().map(|page| page.identity.as_str());
    let picked_row = picked_bot(state);
    let banded = look.on(Surface::Selection);
    let meta = look.role(|roles| roles.row_meta);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let bots = bots_by_attention(state);
    let columns = columns(state, width);
    list_window(state, rows)
        .into_iter()
        .map(|entry| match entry {
            ListEntry::Title => sidebar::list_title_line(state, look, width),
            ListEntry::Keys => sidebar::list_keys_line(state, look, width),
            ListEntry::Search => sidebar::search_line(look, &state.bots_search, width).0,
            ListEntry::Blank => Line::default(),
            ListEntry::Bot(id) => match bots.iter().find(|row| row.bot_id == id) {
                Some(row) => {
                    let picked = picked_row == Some(id.as_str());
                    let row_look = if picked { &banded } else { look };
                    sidebar::bot_line(state, row_look, row, picked, columns, width)
                }
                None => Line::default(),
            },
            ListEntry::Elsewhere(identity) => {
                let picked = away == Some(identity.as_str());
                let look = if picked { &banded } else { look };
                let waiting = elsewhere(state)
                    .into_iter()
                    .find(|(other, _)| *other == identity)
                    .map_or(0, |(_, waiting)| waiting);
                let (glyph, ink) = sidebar::group_mark(look, Group::Elsewhere);
                let (pick, pick_style) = sidebar::pick_mark(look, picked);
                let name = match picked {
                    true => pick_style,
                    false => look.role(|roles| roles.row),
                };
                let noun = if waiting == 1 {
                    "question"
                } else {
                    "questions"
                };
                clip_spans(
                    vec![
                        Span::styled(pick, pick_style),
                        Span::raw(" "),
                        Span::styled(glyph, ink),
                        Span::raw(" "),
                        Span::styled(printable(&identity), name),
                        Span::styled(format!("  {waiting} {noun}"), look.role(|roles| roles.tile)),
                    ],
                    width,
                    ellipsis,
                )
            }
            ListEntry::Note(words) => clip_spans(
                vec![Span::raw("  "), Span::styled(words, meta)],
                width,
                ellipsis,
            ),
            ListEntry::Above(count) => more_rows(count, true, look),
            ListEntry::Below(count) => more_rows(count, false, look),
        })
        .collect()
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::{StatusPayload, StatusRow};
    use crate::state::{Remote, Size};

    /// A state of one size whose status read lists these many bots, the list open.
    fn listing(count: usize, cols: u16, rows: u16) -> State {
        let bots = (0..count)
            .map(|at| StatusRow {
                kind: "bot".to_string(),
                bot_id: format!("bot{at:02}"),
                state: "idle".to_string(),
                ..StatusRow::default()
            })
            .collect();
        State {
            size: Size { cols, rows },
            list_open: true,
            status: Remote {
                rows: StatusPayload {
                    rows: bots,
                    ..StatusPayload::default()
                },
                last_ok_at: Some(1),
                ..Remote::default()
            },
            ..State::default()
        }
    }

    fn clicked(state: &State) -> Vec<Hit> {
        (0..state.size.rows)
            .filter_map(|row| hit_at(state, row))
            .collect()
    }

    /// Every drawn row of a bot takes a click and no other row does.
    #[test]
    fn a_click_reads_the_rows_the_draw_lays_out() {
        let state = listing(3, 80, 24);
        let place = list_place(&state);
        assert_eq!(place.outer.bottom(), 22);
        let bot = |id: &str| Hit::Bot(id.to_string());
        assert_eq!(clicked(&state), [bot("bot00"), bot("bot01"), bot("bot02")]);
    }

    /// A list taller than its room keeps the pick in view, leaves transcript rows above and
    /// counts the bots it holds back.
    #[test]
    fn the_picked_row_stays_in_view_in_a_long_list() {
        let mut state = listing(40, 80, 24);
        state.bots_pick = Some("bot30".to_string());
        let place = list_place(&state);
        assert_eq!(place.outer.y, 3);
        let window = list_window(&state, usize::from(place.rows.height));
        assert!(window.contains(&ListEntry::Bot("bot30".to_string())));
        let above = window.iter().find_map(|entry| match entry {
            ListEntry::Above(count) => Some(*count),
            _ => None,
        });
        let below = window.iter().find_map(|entry| match entry {
            ListEntry::Below(count) => Some(*count),
            _ => None,
        });
        let drawn = window
            .iter()
            .filter(|entry| matches!(entry, ListEntry::Bot(_)))
            .count();
        assert_eq!(above.unwrap_or(0) + drawn + below.unwrap_or(0), 40);
    }

    /// A search no bot matches says so and leaves nothing to click.
    #[test]
    fn a_search_without_a_match_says_so() {
        let mut state = listing(3, 80, 24);
        state.bots_search = "zz".to_string();
        let window = list_window(&state, 20);
        assert!(window.contains(&ListEntry::Note("Nothing matches zz.".to_string())));
        assert_eq!(clicked(&state), []);
    }
}
