// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Panel
// ───────────────────────────────────────────────────────────────────

//! The bots list: every bot once, under the heading of the group its most urgent state puts it
//! in. The groups that ask for a look stand open and the quiet ones fold to their heading, and a
//! list taller than its rows scrolls so the shown bot stays in view. While `list_open` holds, the
//! list draws over the lower part of the page, or over all of it where the page would keep too few
//! rows to read.
//!
//! The layout is worked out once as a list of entries that name what each row holds, so the draw
//! and the click read the same rows.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::clip_spans;
use crate::components::group_heading;
use crate::components::sidebar;
use crate::model::StatusRow;
use crate::state::{
    bots_by_attention, group_of, panel_bots, questions_unread, shown_bot, Group, State,
};
use crate::style::look::{Look, Surface};
use crate::text::printable;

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
    /// A quiet group's heading, which folds the group while it draws open and opens it otherwise.
    Group(Group, bool),
}

/// What one row of the full-width bots list holds. The list is a layer over the conversation:
/// one main row per bot with its mark, name, status in whole words and age, the rows under a bot
/// — a waiting bot's question, or the news behind its status word where that does not fit the
/// main row — and a last row that names the keys.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ListEntry {
    /// The title row: how many bots and how many wait.
    Title,
    /// A group's heading with how many bots stand in it, and whether a quiet group's rows show.
    Heading {
        /// The group the heading names.
        group: Group,
        /// How many bots stand in the group.
        count: usize,
        /// Whether the group's rows draw under it.
        open: bool,
    },
    /// A bot's main row: its mark, name, status words and age.
    Bot(String),
    /// One wrapped row under a bot — of its question or of its news: the bot's id and the wrap
    /// row's index, so every row under the bot belongs to the same bot for the draw and the click.
    Under(String, usize),
    /// The last visible row under a bot that the window cuts short: the bot's id and the wrap
    /// row's index, drawn ended by the ellipsis because more rows stand below the window.
    UnderCut(String, usize),
    /// Another repository where questions wait, by its identity.
    Elsewhere(String),
    /// How many questions wait in that repository.
    ElsewhereCount(String),
    /// The blank between two groups.
    Blank,
    /// The key legend row: the keys that move, open and close.
    Keys,
    /// How many bots stand above the window, on its first row.
    Above(usize),
    /// How many bots stand below the window, on its last row.
    Below(usize),
    /// The line a filter draws when no bot passes it.
    Note(&'static str),
}

// ───────────────────────────────────────────────────────────────────
// 3. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The rule above the list and the one under it.
const LIST_RULES: usize = 2;

/// The fewest page rows worth keeping above the list. With fewer, the list takes the whole terminal.
const PAGE_ROWS_KEPT: usize = 3;

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The bots of each group in attention order, the empty groups left out, keeping only the bots
/// the panel's filter passes while one is on.
pub fn groups(state: &State) -> Vec<(Group, Vec<&StatusRow>)> {
    let mut out: Vec<(Group, Vec<&StatusRow>)> = Vec::new();
    for row in panel_bots(state) {
        let group = group_of(state, row);
        match out.iter_mut().find(|(known, _)| *known == group) {
            Some((_, rows)) => rows.push(row),
            None => out.push((group, vec![row])),
        }
    }
    out.sort_by_key(|(group, _)| *group);
    out
}

/// The other repositories where a question waits, with how many. A filter lists bots, so none
/// stands in a filtered list.
fn elsewhere(state: &State) -> Vec<(&str, u64)> {
    if state.panel_filter.is_some() {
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

/// The rows the pick of the list can stand on, in the order the list draws them.
pub fn stops(state: &State) -> Vec<Hit> {
    let bots = panel_bots(state);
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

/// Whether a group's rows draw: a group that asks for a look always, and a quiet one while a
/// filter is on or the shown bot stands in it, so the shown bot is never hidden and a filtered
/// list is one list. Otherwise the operator's last fold or open of it holds, and with neither a
/// quiet group stands open while the whole panel fits its rows open and folded when it does not.
fn open(state: &State, group: Group, rows: &[&StatusRow], roomy: bool) -> bool {
    if !group.quiet() || state.panel_filter.is_some() {
        return true;
    }
    let shown = shown_bot(state);
    if rows.iter().any(|row| Some(row.bot_id.as_str()) == shown) {
        return true;
    }
    if state.panel_folded.contains(&group) {
        return false;
    }
    roomy || state.panel_open.contains(&group)
}

/// Folds a quiet group the panel draws open, or opens one it draws folded, and keeps the
/// operator's choice whatever room the panel later has.
pub fn fold_or_open(state: &mut State, group: Group, open: bool) {
    let (from, to) = if open {
        (&mut state.panel_open, &mut state.panel_folded)
    } else {
        (&mut state.panel_folded, &mut state.panel_open)
    };
    from.retain(|kept| *kept != group);
    if !to.contains(&group) {
        to.push(group);
    }
}

/// Where the open list draws. The draw and the click both read it, so a click lands on the row the
/// eye sees.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ListPlace {
    /// Every row the list takes from the page, its two rules included.
    pub outer: Rect,
    /// The rows that hold the list's own lines.
    pub rows: Rect,
}

/// The place of the open list on a terminal of the state's size.
///
/// On a conversation the list stands directly above the page's footer, between two rules and as
/// tall as its content, so the page stays in view above it. Where that would leave the page fewer
/// than `PAGE_ROWS_KEPT` rows, and on every screen that is no conversation, the list takes the
/// whole terminal without rules, so a long list keeps every row it can get.
pub fn list_place(state: &State) -> ListPlace {
    let whole = Rect::new(0, 0, state.size.cols, state.size.rows);
    let covering = ListPlace {
        outer: whole,
        rows: whole,
    };
    let footer = crate::layout::chat::chat_footer_rows(state);
    if footer == 0 {
        return covering;
    }
    let content = all_list_entries(state, usize::from(whole.width)).len();
    let taken = content + LIST_RULES + footer;
    if usize::from(whole.height) < taken + PAGE_ROWS_KEPT {
        return covering;
    }
    // Both counts are below the terminal's own height here, so neither is cut.
    let rows_of = |count: usize| u16::try_from(count).unwrap_or(whole.height);
    let outer = Rect {
        y: whole.height - rows_of(taken),
        height: rows_of(content + LIST_RULES),
        ..whole
    };
    ListPlace {
        outer,
        rows: Rect {
            y: outer.y + 1,
            height: rows_of(content),
            ..outer
        },
    }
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
    list_hit_at(
        state,
        usize::from(place.width),
        usize::from(place.height),
        usize::from(index),
    )
}

// ───────────────────────────────────────────────────────────────────
// LIST LAYER
// ───────────────────────────────────────────────────────────────────

/// How many rows to open a run of list entries holds: the bots it names, those a folded heading
/// counts and the other repositories.
fn bots_in_list(entries: &[ListEntry]) -> usize {
    entries
        .iter()
        .map(|entry| match entry {
            ListEntry::Bot(_) | ListEntry::Elsewhere(_) => 1,
            ListEntry::Heading {
                count, open: false, ..
            } => *count,
            _ => 0,
        })
        .sum()
}

/// Every row of the full-width list at `width` columns, before any window is cut. The rows under
/// a bot — its question, or its news where that does not fit the main row — each stand as an
/// entry of their own that names the same bot.
fn all_list_entries(state: &State, width: usize) -> Vec<ListEntry> {
    let mut entries = Vec::new();
    entries.push(ListEntry::Title);
    if let Some(filter) = state.panel_filter {
        if panel_bots(state).is_empty() {
            entries.push(ListEntry::Note(filter.empty_line()));
            entries.push(ListEntry::Blank);
            entries.push(ListEntry::Keys);
            return entries;
        }
    }
    let others = elsewhere(state);
    let mut groups = groups(state);
    if !others.is_empty() {
        let at = groups.partition_point(|(group, _)| *group < Group::Elsewhere);
        groups.insert(at, (Group::Elsewhere, Vec::new()));
    }
    // The list layer has the whole screen, so a quiet group stands open unless the operator folded
    // it; the fold and open keys stay as they are on the panel.
    for (at, (group, rows)) in groups.into_iter().enumerate() {
        if at > 0 {
            entries.push(ListEntry::Blank);
        }
        if group == Group::Elsewhere {
            entries.push(ListEntry::Heading {
                group,
                count: others.len(),
                open: true,
            });
            for (identity, _) in &others {
                entries.push(ListEntry::Elsewhere(identity.to_string()));
                entries.push(ListEntry::ElsewhereCount(identity.to_string()));
            }
            continue;
        }
        let open = open(state, group, &rows, true);
        entries.push(ListEntry::Heading {
            group,
            count: rows.len(),
            open,
        });
        if !open {
            continue;
        }
        for row in rows {
            entries.push(ListEntry::Bot(row.bot_id.clone()));
            let wrapped =
                sidebar::wrap_under_rows(state, row, group, width, sidebar::COUNT_SEPARATOR).len();
            for index in 0..wrapped {
                entries.push(ListEntry::Under(row.bot_id.clone(), index));
            }
        }
    }
    entries.push(ListEntry::Blank);
    entries.push(ListEntry::Keys);
    entries
}

/// The rows the full-width list draws in a region `rows` tall: every entry while they fit, else a
/// window that keeps the picked bot's main row in view, the rows under it following as far as they
/// fit with the last visible one marked to draw ended by the ellipsis when rows are left out, and
/// a count of the bots above it on its first row and of the bots below it on its last.
pub fn list_window(state: &State, width: usize, rows: usize) -> Vec<ListEntry> {
    let all = all_list_entries(state, width);
    if all.len() <= rows || rows < 3 {
        return all.into_iter().take(rows).collect();
    }
    let shown = shown_bot(state);
    let away = state.picked_elsewhere().map(|page| page.identity.as_str());
    let target = all
        .iter()
        .position(|entry| match (entry, away) {
            (ListEntry::Elsewhere(id), Some(page)) => id == page,
            (ListEntry::Bot(id), None) => Some(id.as_str()) == shown,
            _ => false,
        })
        .unwrap_or(0);
    // The picked bot's rows end at the last row under it, so a block that fits the window is
    // never cut in two.
    let mut target_end = target + 1;
    match &all[target] {
        ListEntry::Bot(id) => {
            while target_end < all.len() {
                match &all[target_end] {
                    ListEntry::Under(qid, _) if qid == id => target_end += 1,
                    _ => break,
                }
            }
        }
        ListEntry::Elsewhere(id) => {
            if target_end < all.len() {
                if let ListEntry::ElsewhereCount(qid) = &all[target_end] {
                    if qid == id {
                        target_end += 1;
                    }
                }
            }
        }
        _ => {}
    }
    let mut start = 0;
    loop {
        let top = usize::from(start > 0);
        let room = rows - top;
        let more_below = all.len() - start > room;
        let cap = room - usize::from(more_below);
        let fits = target < start + cap && target_end <= start + cap;
        let reaches_end = start + cap >= all.len();
        // The picked bot's main row never leaves the window: when its block is taller than the
        // window, the loop stops at the main row and cuts the rows under it that do not fit,
        // instead of scrolling on until their end fits without its bot.
        if fits || reaches_end || start == target {
            let cutting = !fits && !reaches_end;
            let mut end = (start + cap).min(all.len());
            if !cutting {
                // The window never ends inside a bot's block: a main row without the rows under
                // it, or a heading without a bot under it, moves whole below the cut.
                while end < all.len() && end > start + 1 {
                    match &all[end - 1] {
                        ListEntry::Bot(id) => {
                            if matches!(&all[end], ListEntry::Under(qid, _) if qid == id) {
                                end -= 1;
                                continue;
                            }
                        }
                        ListEntry::Elsewhere(id) => {
                            if matches!(&all[end], ListEntry::ElsewhereCount(qid) if qid == id) {
                                end -= 1;
                                continue;
                            }
                        }
                        ListEntry::Blank | ListEntry::Heading { open: true, .. } => {
                            end -= 1;
                            continue;
                        }
                        _ => {}
                    }
                    break;
                }
                // The window must still hold the picked bot's rows whole after the adjustment,
                // and never moves start past the main row to do it.
                if target_end > end && end < all.len() && start < target {
                    start += 1;
                    continue;
                }
            }
            let mut window: Vec<ListEntry> = all[start..end].to_vec();
            // A window that cuts the rows under the picked bot marks its last visible row, so
            // the draw ends that row with the ellipsis and the text reads as continuing below.
            if target_end > end {
                let last = end - start - 1;
                let marked = match &window[last] {
                    ListEntry::Under(id, index) => Some(ListEntry::UnderCut(id.clone(), *index)),
                    _ => None,
                };
                if let Some(marked) = marked {
                    window[last] = marked;
                }
            }
            let mut out = Vec::with_capacity(rows);
            if top == 1 {
                // With no bot above the window a count would say nothing, so the row keeps the
                // heading the first drawn bot stands under.
                let above = &all[..start];
                let heading = above
                    .iter()
                    .rfind(|entry| matches!(entry, ListEntry::Heading { .. }))
                    .filter(|_| bots_in_list(above) == 0);
                out.push(match heading {
                    Some(heading) => heading.clone(),
                    None => ListEntry::Above(bots_in_list(above)),
                });
            }
            out.extend(window);
            if more_below {
                while out.len() + 1 < rows {
                    out.push(ListEntry::Blank);
                }
                // With nothing to open left below, a count would say nothing, so the row keeps
                // the keys.
                out.push(match bots_in_list(&all[end..]) {
                    0 => ListEntry::Keys,
                    below => ListEntry::Below(below),
                });
            }
            return out;
        }
        start += 1;
    }
}

/// What a click on the row at `index` of the full-width list reaches. Every wrapped row under a
/// bot means the same bot as its main row.
pub fn list_hit_at(state: &State, width: usize, rows: usize, index: usize) -> Option<Hit> {
    match list_window(state, width, rows).into_iter().nth(index)? {
        ListEntry::Bot(id) | ListEntry::Under(id, _) | ListEntry::UnderCut(id, _) => {
            Some(Hit::Bot(id))
        }
        ListEntry::Heading { group, open, .. } if group.quiet() => Some(Hit::Group(group, open)),
        ListEntry::Elsewhere(id) | ListEntry::ElsewhereCount(id) => Some(Hit::Elsewhere(id)),
        _ => None,
    }
}

/// A row under a bot that the window cuts short: its own text ended by the ellipsis, cut to the
/// width so the ellipsis fits and says the text continues below the window.
fn cut_short(line: Line<'static>, width: usize, ellipsis: &str) -> Line<'static> {
    let room = width.saturating_sub(UnicodeWidthStr::width(ellipsis));
    let mut cut = clip_spans(line.spans, room, "");
    let style = cut.spans.last().map(|span| span.style).unwrap_or_default();
    cut.spans.push(Span::styled(ellipsis.to_string(), style));
    cut
}

/// The full-width list's lines for a region `width` wide and `rows` tall.
pub fn list_lines(state: &State, look: &Look, width: usize, rows: usize) -> Vec<Line<'static>> {
    let away = state.picked_elsewhere().map(|page| page.identity.as_str());
    let shown = shown_bot(state).filter(|_| away.is_none());
    let banded = look.on(Surface::Selection);
    let meta = look.role(|roles| roles.row_meta);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let bots = bots_by_attention(state);
    let row_of = |id: &str| bots.iter().copied().find(|row| row.bot_id == id);
    let window = list_window(state, width, rows);
    window
        .into_iter()
        .map(|entry| match entry {
            ListEntry::Title => sidebar::list_title_line(state, look, width),
            ListEntry::Heading { group, count, open } => match group {
                Group::NeedsYou if questions_unread(state) => group_heading::titled_panel_line(
                    "May need you",
                    group,
                    count,
                    open,
                    width,
                    look,
                ),
                _ => group_heading::panel_line(group, count, open, width, look),
            },
            ListEntry::Bot(id) => match row_of(&id) {
                Some(row) => {
                    let picked = shown == Some(id.as_str());
                    let row_look = if picked { &banded } else { look };
                    let group = group_of(state, row);
                    sidebar::list_bot_line(state, row_look, row, group, picked, width)
                }
                None => Line::default(),
            },
            // The entry holds its own wrap row's index, so a window that starts inside the rows
            // under a bot draws the rows it shows, not rows counted from the window's top.
            ListEntry::Under(id, row_index) => match row_of(&id) {
                Some(row) => {
                    let picked = shown == Some(id.as_str());
                    let row_look = if picked { &banded } else { look };
                    let group = group_of(state, row);
                    let lines = sidebar::list_under_lines(state, row_look, row, group, width);
                    lines.into_iter().nth(row_index).unwrap_or_default()
                }
                None => Line::default(),
            },
            // A row the window cuts short draws its own wrap row ended by the ellipsis, so the
            // text reads as continuing below the window.
            ListEntry::UnderCut(id, row_index) => match row_of(&id) {
                Some(row) => {
                    let picked = shown == Some(id.as_str());
                    let row_look = if picked { &banded } else { look };
                    let group = group_of(state, row);
                    let lines = sidebar::list_under_lines(state, row_look, row, group, width);
                    let line = lines.into_iter().nth(row_index).unwrap_or_default();
                    cut_short(line, width, ellipsis)
                }
                None => Line::default(),
            },
            ListEntry::Elsewhere(identity) => {
                let picked = away == Some(identity.as_str());
                let look = if picked { &banded } else { look };
                let (glyph, ink) = sidebar::group_mark(look, Group::Elsewhere);
                let plain = look.role(|roles| roles.row);
                let (mark, name) = match picked {
                    true => (
                        look.glyph(|glyphs| glyphs.focus_mark),
                        plain.patch(look.role(|roles| roles.row_picked)),
                    ),
                    false => (" ", plain),
                };
                clip_spans(
                    vec![
                        Span::raw(" ".repeat(sidebar::list_lead(width))),
                        Span::styled(mark, name),
                        Span::raw(" "),
                        Span::styled(glyph, ink),
                        Span::raw(" "),
                        Span::styled(printable(&identity), name),
                    ],
                    width,
                    ellipsis,
                )
            }
            ListEntry::ElsewhereCount(identity) => {
                let waiting = elsewhere(state)
                    .into_iter()
                    .find(|(other, _)| *other == identity)
                    .map_or(0, |(_, waiting)| waiting);
                let noun = if waiting == 1 {
                    "question"
                } else {
                    "questions"
                };
                let picked = away == Some(identity.as_str());
                let look = if picked { &banded } else { look };
                clip_spans(
                    vec![Span::styled(
                        format!(
                            "{}{waiting} {noun}",
                            " ".repeat(sidebar::list_lead(width) + sidebar::LIST_MARK_COLUMNS)
                        ),
                        look.role(|roles| roles.tile),
                    )],
                    width,
                    ellipsis,
                )
            }
            ListEntry::Note(note) => clip_spans(
                vec![Span::styled(format!(" {note}"), meta)],
                width,
                ellipsis,
            ),
            ListEntry::Blank => Line::default(),
            ListEntry::Keys => sidebar::list_keys_line(state, look, width),
            ListEntry::Above(count) => clip_spans(
                vec![Span::styled(
                    format!(" {} {count} more", look.glyph(|glyphs| glyphs.arrow_up)),
                    meta,
                )],
                width,
                ellipsis,
            ),
            ListEntry::Below(count) => clip_spans(
                vec![Span::styled(
                    format!(" {} {count} more", look.glyph(|glyphs| glyphs.arrow_down)),
                    meta,
                )],
                width,
                ellipsis,
            ),
        })
        .collect()
}

/// The panel's title: how many bots it lists, the filter and how many bots it hides while one is
/// on, marked stale while the board read failed, because its groups may then be out of date.
pub fn title(state: &State, look: &Look) -> Line<'static> {
    let mut line = sidebar::title(state, look);
    if let Some(filter) = state.panel_filter {
        let separator = look.glyph(|glyphs| glyphs.separator);
        let hidden = bots_by_attention(state).len() - panel_bots(state).len();
        let meta = look.role(|roles| roles.row_meta);
        line.spans
            .push(Span::styled(format!(" {separator} "), meta));
        line.spans.push(Span::styled(
            filter.word(),
            look.role(|roles| roles.footer_key),
        ));
        line.spans
            .push(Span::styled(format!(" {separator} {hidden} hidden"), meta));
    }
    if state.board.error.is_some() {
        let separator = look.glyph(|glyphs| glyphs.separator);
        line.spans.push(Span::styled(
            format!(" {separator} stale"),
            look.role(|roles| roles.flag_stale),
        ));
    }
    line
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::{parse_utc, StatusLastRun, StatusPayload};
    use crate::state::Remote;

    /// A status row for one bot, with a finished run when `ran` holds.
    fn bot(id: &str, ran: bool) -> StatusRow {
        StatusRow {
            kind: "bot".to_string(),
            bot_id: id.to_string(),
            last_run: ran.then(|| StatusLastRun {
                run_id: Some(format!("20261201T000000Z-{id}")),
                dispatched_at: Some("2026-12-01T00:00:00.000Z".to_string()),
                ..StatusLastRun::default()
            }),
            ..StatusRow::default()
        }
    }

    /// A state holding the given bots behind a landed status read.
    fn with_bots(rows: Vec<StatusRow>) -> State {
        State {
            status: Remote {
                rows: StatusPayload {
                    rows,
                    ..StatusPayload::default()
                },
                last_ok_at: Some(0),
                ..Remote::default()
            },
            ..State::default()
        }
    }

    /// A click on a quiet heading names its group, and a click on a bot's row names the bot, read
    /// from the same rows the list draws. The heading's click folds the group.
    #[test]
    fn a_click_reads_the_rows_the_draw_lays_out() {
        let mut state = list_state(vec![bot("ran", true), bot("never", false)], Vec::new());
        let window = list_window(&state, 80, 20);
        assert_eq!(
            window[1],
            ListEntry::Heading {
                group: Group::Done,
                count: 1,
                open: true
            }
        );
        assert_eq!(
            list_hit_at(&state, 80, 20, 1),
            Some(Hit::Group(Group::Done, true))
        );
        assert_eq!(
            list_hit_at(&state, 80, 20, 2),
            Some(Hit::Bot("ran".to_string()))
        );
        assert_eq!(list_hit_at(&state, 80, 20, 3), None);
        assert_eq!(
            list_hit_at(&state, 80, 20, 4),
            Some(Hit::Group(Group::Idle, true))
        );
        assert_eq!(
            list_hit_at(&state, 80, 20, 5),
            Some(Hit::Bot("never".to_string()))
        );
        fold_or_open(&mut state, Group::Done, true);
        let window = list_window(&state, 80, 20);
        assert_eq!(
            window[1],
            ListEntry::Heading {
                group: Group::Done,
                count: 1,
                open: false
            }
        );
        assert_eq!(
            list_hit_at(&state, 80, 20, 1),
            Some(Hit::Group(Group::Done, false))
        );
        assert_eq!(list_hit_at(&state, 80, 20, 2), None);
        assert_eq!(
            list_hit_at(&state, 80, 20, 3),
            Some(Hit::Group(Group::Idle, true))
        );
        assert_eq!(
            list_hit_at(&state, 80, 20, 4),
            Some(Hit::Bot("never".to_string()))
        );
    }

    /// A bot that only the status read says is asked stands under a heading that admits the doubt,
    /// and its row says the question's text was not read.
    #[test]
    fn an_unread_question_is_headed_may_need_you() {
        let mut state = with_bots(vec![bot("ran", true)]);
        state.status.rows.rows.push(StatusRow {
            kind: "needs-you".to_string(),
            bot_id: "ran".to_string(),
            state: "needs-you".to_string(),
            ..StatusRow::default()
        });
        state.inbox.error = Some("index locked".to_string());
        let look = list_look();
        let drawn: Vec<String> = list_lines(&state, &look, 80, 20)
            .iter()
            .map(ToString::to_string)
            .collect();
        assert!(
            drawn.iter().any(|row| row.starts_with(" May need you")),
            "{drawn:#?}"
        );
        assert!(
            drawn
                .iter()
                .any(|row| row.contains("Open question, text not read")),
            "{drawn:#?}"
        );
    }

    // ───────────────────────────────────────────────────────────────────
    // LIST LAYER TESTS
    // ───────────────────────────────────────────────────────────────────

    /// An open item of one bot, asked at one instant, with the question a case names.
    fn open_item(bot: &str, question: &str) -> crate::model::InboxItem {
        crate::model::InboxItem {
            id: crate::ids::ItemId(format!("item-{bot}")),
            bot_id: bot.to_string(),
            question: question.to_string(),
            state: crate::model::ItemState::Open,
            at: "2026-12-01T00:00:00.000Z".to_string(),
            ..crate::model::InboxItem::default()
        }
    }

    /// A state with the list layer open, the given bots and the given open items.
    fn list_state(rows: Vec<StatusRow>, items: Vec<crate::model::InboxItem>) -> State {
        let mut state = with_bots(rows);
        state.inbox = Remote {
            rows: items,
            last_ok_at: Some(0),
            ..Remote::default()
        };
        state.list_open = true;
        state
    }

    /// A look for reading the list layer's drawn rows.
    fn list_look() -> Look {
        Look::new(
            &crate::style::sheet::SHEET,
            crate::style::look::Tier::C16,
            false,
            true,
        )
    }

    /// A bot whose last run failed with the reason a case names.
    fn failed_bot(id: &str, reason: &str) -> StatusRow {
        let mut row = bot(id, true);
        if let Some(run) = row.last_run.as_mut() {
            run.exit_reason = Some(reason.to_string());
            run.exit_class = Some("environment".to_string());
        }
        row
    }

    /// A long question is whole at 80 columns: it wraps on the rows under the bot's own row and
    /// no row ends in an ellipsis.
    #[test]
    fn a_long_question_wraps_whole_at_eighty_columns() {
        let long = "Which channel should we use for the release announcements, and should the \
                    discount line come before the tax line in the receipt mail template?";
        let state = list_state(vec![bot("digest", true)], vec![open_item("digest", long)]);
        let look = list_look();
        let drawn = list_lines(&state, &look, 80, 24);
        let text: Vec<String> = drawn.iter().map(ToString::to_string).collect();
        // The question wraps to more than one row.
        let question_rows: Vec<&String> = text
            .iter()
            .filter(|row| {
                row.contains("channel") || row.contains("discount") || row.contains("receipt")
            })
            .collect();
        assert!(
            question_rows.len() > 1,
            "the long question wraps to several rows: {text:#?}"
        );
        // No row cuts the question with an ellipsis.
        for row in &text {
            assert!(
                !row.contains("..."),
                "no row cuts the question with an ellipsis: {row}"
            );
        }
        // Every word of the question appears somewhere in the drawn rows.
        let all: String = text.join(" ");
        for word in [
            "Which",
            "channel",
            "release",
            "announcements",
            "discount",
            "tax",
            "receipt",
        ] {
            assert!(all.contains(word), "the word {word} is drawn: {all}");
        }
    }

    /// A click on any wrapped row of a bot's question means the same bot as a click on its main
    /// row: every row of the bot belongs to that bot.
    #[test]
    fn a_click_on_a_wrapped_question_row_means_the_same_bot() {
        let long = "Which channel should we use for the release announcements, and should the \
                    discount line come before the tax line in the receipt mail template?";
        let state = list_state(vec![bot("digest", true)], vec![open_item("digest", long)]);
        let window = list_window(&state, 80, 24);
        // Find the bot's main row and its question rows.
        let bot_at = window
            .iter()
            .position(|entry| matches!(entry, ListEntry::Bot(id) if id == "digest"))
            .expect("the bot's main row is drawn");
        let question_rows: Vec<usize> = window
            .iter()
            .enumerate()
            .filter(|(_, entry)| matches!(entry, ListEntry::Under(id, _) if id == "digest"))
            .map(|(at, _)| at)
            .collect();
        assert!(
            !question_rows.is_empty(),
            "the question wraps to rows of its own: {window:#?}"
        );
        // The main row and every question row reach the same bot.
        let main_hit = list_hit_at(&state, 80, 24, bot_at);
        assert_eq!(main_hit, Some(Hit::Bot("digest".to_string())));
        for at in question_rows {
            let hit = list_hit_at(&state, 80, 24, at);
            assert_eq!(
                hit,
                Some(Hit::Bot("digest".to_string())),
                "the wrapped row at {at} means the same bot"
            );
        }
    }

    /// A failed bot whose reason is too long for its main row: the main row keeps the status
    /// word and the age, the whole reason wraps on the rows under the bot, and a click on any
    /// of those rows picks the bot, as a click on a question row does.
    #[test]
    fn a_click_on_a_wrapped_news_row_picks_its_bot() {
        let reason = "The run could not write the summary because the disk filled up while the \
                      report was rendering and every retry hit the same wall.";
        let mut state = list_state(vec![failed_bot("nightly", reason)], Vec::new());
        state.now = parse_utc("2026-12-01T00:05:00.000Z").expect("the instant parses");
        let width = 40;
        let rows = 24;
        let row = state
            .status
            .rows
            .rows
            .iter()
            .find(|row| row.bot_id == "nightly")
            .expect("the bot is listed");
        let group = group_of(&state, row);
        assert_eq!(group, Group::Failed);
        let wrapped = sidebar::wrap_under_rows(&state, row, group, width, sidebar::COUNT_SEPARATOR);
        assert!(
            wrapped.len() > 1,
            "the long reason wraps to several rows: {wrapped:?}"
        );

        let window = list_window(&state, width, rows);
        let main_at = window
            .iter()
            .position(|entry| matches!(entry, ListEntry::Bot(id) if id == "nightly"))
            .expect("the bot's main row is drawn");
        let under: Vec<usize> = window
            .iter()
            .enumerate()
            .filter(|(_, entry)| matches!(entry, ListEntry::Under(id, _) if id == "nightly"))
            .map(|(at, _)| at)
            .collect();
        assert_eq!(
            under.len(),
            wrapped.len(),
            "the window holds one row per wrapped row of the news: {window:#?}"
        );
        // The main row and every row under the bot reach the same bot.
        assert_eq!(
            list_hit_at(&state, width, rows, main_at),
            Some(Hit::Bot("nightly".to_string()))
        );
        for at in under {
            assert_eq!(
                list_hit_at(&state, width, rows, at),
                Some(Hit::Bot("nightly".to_string())),
                "the wrapped row at {at} means the same bot"
            );
        }
        // The main row carries no word of the reason, so the bot never shows its news twice.
        let look = list_look();
        let drawn = list_lines(&state, &look, width, rows);
        let main = drawn[main_at].to_string();
        assert!(main.contains("Run failed"), "{main}");
        assert!(main.contains("5m"), "{main}");
        assert!(
            !main.contains("disk"),
            "the news leaves the main row: {main}"
        );
        assert!(
            !main.contains('…') && !main.contains("..."),
            "no row cuts the news: {main}"
        );
        let under_text: String = drawn[main_at + 1..main_at + 1 + wrapped.len()]
            .iter()
            .map(ToString::to_string)
            .collect::<Vec<_>>()
            .join(" ");
        for word in ["could", "disk", "filled", "wall"] {
            assert!(
                under_text.contains(word),
                "the word {word} stands whole: {under_text}"
            );
        }
    }

    /// The window counts the rows under a bot the way the draw reads them: one entry per wrapped
    /// row of the news, in order, and a window too short for them keeps the picked bot's main
    /// row in view with the rows that fit following it, the last marked as cut.
    #[test]
    fn the_window_counts_the_news_rows() {
        let reason = "The run could not write the summary because the disk filled up while the \
                      report was rendering and every retry hit the same wall.";
        let mut state = list_state(vec![failed_bot("nightly", reason)], Vec::new());
        state.now = parse_utc("2026-12-01T00:05:00.000Z").expect("the instant parses");
        state.chat_view.bot = Some(crate::ids::BotId("nightly".to_string()));
        let row = state
            .status
            .rows
            .rows
            .iter()
            .find(|row| row.bot_id == "nightly")
            .expect("the bot is listed");
        let group = group_of(&state, row);

        for width in [40usize, 80] {
            let wrapped =
                sidebar::wrap_under_rows(&state, row, group, width, sidebar::COUNT_SEPARATOR).len();
            assert!(wrapped > 1, "the reason wraps at width {width}: {wrapped}");
            // A window with room for everything holds one entry per wrapped row, in order.
            let window = list_window(&state, width, 40);
            let indices: Vec<usize> = window
                .iter()
                .filter_map(|entry| match entry {
                    ListEntry::Under(id, index) if id == "nightly" => Some(*index),
                    _ => None,
                })
                .collect();
            assert_eq!(
                indices,
                (0..wrapped).collect::<Vec<_>>(),
                "one entry per wrapped row, in order, at width {width}: {window:#?}"
            );
        }

        // A window too short for the rows under the bot keeps its main row in view, the rows
        // that fit following it and the last visible one marked as cut.
        let width = 40;
        let window = list_window(&state, width, 6);
        let main_at = window
            .iter()
            .position(|entry| matches!(entry, ListEntry::Bot(id) if id == "nightly"))
            .expect("the picked bot's main row stays in view: {window:#?}");
        assert!(
            matches!(window.get(main_at + 1), Some(ListEntry::Under(id, 0)) if id == "nightly"),
            "the first wrapped row follows the main row: {window:#?}"
        );
        assert!(
            window
                .iter()
                .any(|entry| matches!(entry, ListEntry::UnderCut(id, _) if id == "nightly")),
            "the last visible row under the bot is marked as cut: {window:#?}"
        );
        for at in main_at..window.len() {
            if matches!(window[at], ListEntry::Below(_) | ListEntry::Keys) {
                break;
            }
            assert_eq!(
                list_hit_at(&state, width, 6, at),
                Some(Hit::Bot("nightly".to_string())),
                "the row at {at} under the picked bot means the bot: {window:#?}"
            );
        }
    }

    /// A list longer than the screen scrolls and keeps the picked bot's rows whole in view: its
    /// main row and every wrapped row of its question stay inside the window.
    #[test]
    fn the_picked_row_stays_whole_in_view_in_a_long_list() {
        // Thirty bots, each done, fold under one heading until it is opened.
        let rows: Vec<StatusRow> = (0..30).map(|n| bot(&format!("b{n:02}"), true)).collect();
        let mut state = list_state(rows, Vec::new());
        state.panel_open.push(Group::Done);
        // The picked bot stands near the end of the list.
        state.chat_view.bot = Some(crate::ids::BotId("b25".to_string()));
        let window = list_window(&state, 80, 10);
        assert_eq!(window.len(), 10, "the window fills the rows: {window:#?}");
        // The picked bot's main row stands in the window.
        assert!(
            window
                .iter()
                .any(|entry| matches!(entry, ListEntry::Bot(id) if id == "b25")),
            "the picked bot's row stays in view: {window:#?}"
        );
        // The window shows it scrolled: a count above or below.
        assert!(
            window
                .iter()
                .any(|entry| matches!(entry, ListEntry::Above(_) | ListEntry::Below(_))),
            "the window says it scrolled: {window:#?}"
        );
    }

    /// A window that starts inside a question draws the rows the question wraps to at the indices
    /// the entries hold, not rows counted afresh from the window's top.
    #[test]
    fn a_window_that_starts_inside_a_question_draws_its_own_rows() {
        // One bot waits on a question long enough to wrap past the window's top, and the picked
        // bot stands below it, so the window opens inside the question's rows.
        let long = "Which channel should we use for the release announcements, and should the \
                    discount line come before the tax line in the receipt mail template? The \
                    runbook names four channels and each reaches a different audience, so the \
                    choice decides who hears about the release first. Should the announcement go \
                    out before the notes are translated into every language we support, or after \
                    the translated notes have been reviewed? And who confirms that the receipt \
                    mail renders correctly in each client, with the discount line in its place?";
        let mut state = list_state(
            vec![bot("aaa", true), bot("zzz", true)],
            vec![open_item("aaa", long)],
        );
        state.chat_view.bot = Some(crate::ids::BotId("zzz".to_string()));
        let look = list_look();
        let width = 80;
        let rows = 10;
        let window = list_window(&state, width, rows);
        // The window starts inside the waiting bot's question: its first question row carries an
        // index above zero, and no earlier row of that question stands in the window.
        let (at, id, index) = window
            .iter()
            .enumerate()
            .find_map(|(at, entry)| match entry {
                ListEntry::Under(id, index) => Some((at, id.clone(), *index)),
                _ => None,
            })
            .expect("the window holds a row of the question");
        assert!(
            index > 0,
            "the window starts inside the question: {window:#?}"
        );
        assert!(
            !window[..at]
                .iter()
                .any(|entry| matches!(entry, ListEntry::Under(other, _) if *other == id)),
            "the question's earlier rows stand above the window: {window:#?}"
        );
        // The drawn row is the question's own wrap row at the index the entry holds.
        let row = state
            .status
            .rows
            .rows
            .iter()
            .find(|row| row.bot_id == id)
            .expect("the waiting bot is listed");
        let group = group_of(&state, row);
        let expected = sidebar::list_under_lines(&state, &look, row, group, width)
            .into_iter()
            .nth(index)
            .expect("the question wraps to that row");
        let drawn = list_lines(&state, &look, width, rows);
        assert_eq!(
            drawn[at].to_string(),
            expected.to_string(),
            "the row at {at} draws wrap row {index} of the question"
        );
    }

    // ───────────────────────────────────────────────────────────────────
    // WINDOW TESTS
    // ───────────────────────────────────────────────────────────────────

    /// Fills the open item of `bot` with a question that wraps to exactly `rows` rows at `width`
    /// columns in the list, built word by word so the count lands on the number the case names.
    fn question_wrapping_to(state: &mut State, bot: &str, width: usize, rows: usize) {
        const WORDS: [&str; 10] = [
            "alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india",
            "juliet",
        ];
        let mut question = String::new();
        let mut at = 0usize;
        loop {
            {
                let item = state
                    .inbox
                    .rows
                    .iter_mut()
                    .find(|item| item.bot_id == bot)
                    .expect("the bot waits on an open item");
                item.question = question.clone();
            }
            let count = {
                let row = state
                    .status
                    .rows
                    .rows
                    .iter()
                    .find(|row| row.bot_id == bot)
                    .expect("the bot is listed");
                let group = group_of(state, row);
                sidebar::wrap_under_rows(state, row, group, width, sidebar::COUNT_SEPARATOR).len()
            };
            if count == rows {
                return;
            }
            assert!(
                count < rows,
                "the question overshoots {rows} rows at width {width}: {count} rows after {at} words"
            );
            question.push_str(WORDS[at % WORDS.len()]);
            question.push(' ');
            at += 1;
        }
    }

    /// Three bots at `width` columns: `first` waits on a question two rows tall, `middle` on one
    /// forty rows tall and `last` on none, so a pick above, on and below the tall question can be
    /// checked at one size.
    fn tall_question_state(width: usize) -> State {
        let mut state = list_state(
            vec![bot("first", true), bot("middle", true), bot("last", true)],
            vec![open_item("first", ""), open_item("middle", "")],
        );
        question_wrapping_to(&mut state, "first", width, 2);
        question_wrapping_to(&mut state, "middle", width, 40);
        state
    }

    /// What a click on a drawn row should reach, read from the entry the window draws there: a
    /// bot's own rows mean the bot, a quiet group's heading means the fold, and the markers,
    /// blanks and other rows mean nothing.
    fn expected_hit(entry: &ListEntry) -> Option<Hit> {
        match entry {
            ListEntry::Bot(id) | ListEntry::Under(id, _) | ListEntry::UnderCut(id, _) => {
                Some(Hit::Bot(id.clone()))
            }
            ListEntry::Heading { group, open, .. } if group.quiet() => {
                Some(Hit::Group(*group, *open))
            }
            _ => None,
        }
    }

    /// Every drawn row of the window clicks to what it names, at one size.
    fn clicks_name_the_drawn_rows(state: &State, width: usize, rows: usize, window: &[ListEntry]) {
        for (index, entry) in window.iter().enumerate() {
            assert_eq!(
                list_hit_at(state, width, rows, index),
                expected_hit(entry),
                "the row at {index} clicks to what it draws at {width}x{rows}: {entry:?}"
            );
        }
    }

    /// A picked bot whose question is shorter than the window stands whole beside a taller one:
    /// its main row and every wrapped row of its question stay in view, and none is cut short.
    #[test]
    fn a_short_question_stands_whole_beside_a_tall_one() {
        for (width, rows) in [(24usize, 8usize), (40, 12), (80, 24)] {
            let mut state = tall_question_state(width);
            state.chat_view.bot = Some(crate::ids::BotId("first".to_string()));
            let row = state
                .status
                .rows
                .rows
                .iter()
                .find(|row| row.bot_id == "first")
                .expect("the bot is listed");
            let group = group_of(&state, row);
            let whole =
                sidebar::wrap_under_rows(&state, row, group, width, sidebar::COUNT_SEPARATOR).len();
            let window = list_window(&state, width, rows);
            let main_at = window
                .iter()
                .position(|entry| matches!(entry, ListEntry::Bot(id) if id == "first"))
                .unwrap_or_else(|| {
                    panic!("the picked bot's main row stays in view at {width}x{rows}: {window:#?}")
                });
            for offset in 1..=whole {
                assert!(
                    matches!(window.get(main_at + offset), Some(ListEntry::Under(id, _)) if id == "first"),
                    "the whole question follows the main row at {width}x{rows}: {window:#?}"
                );
            }
            let look = list_look();
            let drawn = list_lines(&state, &look, width, rows);
            for row in drawn.iter().skip(main_at + 1).take(whole) {
                assert!(
                    !row.to_string().ends_with("..."),
                    "no row of the short question is cut at {width}x{rows}: {:?}",
                    row.to_string()
                );
            }
            clicks_name_the_drawn_rows(&state, width, rows, &window);
        }
    }

    /// A picked bot whose question is taller than the window keeps its main row in view: the
    /// question rows follow as far as they fit, the last visible one ends in the ellipsis, and
    /// every drawn row still clicks to the bot it names.
    #[test]
    fn a_question_taller_than_the_window_keeps_its_bot_in_view() {
        for (width, rows) in [(24usize, 8usize), (40, 12), (80, 24)] {
            let mut state = tall_question_state(width);
            state.chat_view.bot = Some(crate::ids::BotId("middle".to_string()));
            let row = state
                .status
                .rows
                .rows
                .iter()
                .find(|row| row.bot_id == "middle")
                .expect("the bot is listed");
            let group = group_of(&state, row);
            let total =
                sidebar::wrap_under_rows(&state, row, group, width, sidebar::COUNT_SEPARATOR).len();
            assert_eq!(
                total, 40,
                "the question wraps to forty rows at width {width}"
            );
            let window = list_window(&state, width, rows);
            let main_at = window
                .iter()
                .position(|entry| matches!(entry, ListEntry::Bot(id) if id == "middle"))
                .unwrap_or_else(|| {
                    panic!("the picked bot's main row stays in view at {width}x{rows}: {window:#?}")
                });
            // The rows that name the picked bot are its main row and the question rows that fit:
            // contiguous from the main row down, filling the window but for the two markers.
            let clicks: Vec<usize> = (0..window.len())
                .filter(|&index| {
                    list_hit_at(&state, width, rows, index) == Some(Hit::Bot("middle".to_string()))
                })
                .collect();
            assert_eq!(
                clicks.len(),
                rows - 2,
                "the main row and the question rows that fit fill the window at {width}x{rows}: {window:#?}"
            );
            assert_eq!(
                clicks[0], main_at,
                "the question rows follow the main row at {width}x{rows}: {window:#?}"
            );
            assert!(
                clicks.windows(2).all(|pair| pair[1] == pair[0] + 1),
                "the picked bot's rows stand contiguous at {width}x{rows}: {clicks:?}"
            );
            assert!(
                clicks.len() - 1 < total,
                "rows of the question are left out below the window at {width}x{rows}"
            );
            // The last visible question row ends in the ellipsis that says the question continues.
            let look = list_look();
            let drawn = list_lines(&state, &look, width, rows);
            let last = clicks[clicks.len() - 1];
            assert!(
                drawn[last].to_string().ends_with("..."),
                "the last visible question row ends in the ellipsis at {width}x{rows}: {:?}",
                drawn[last].to_string()
            );
            clicks_name_the_drawn_rows(&state, width, rows, &window);
        }
    }

    /// A pick below a tall question keeps its own row in view, and the window opens inside the
    /// question's rows at the wrap indices their entries hold.
    #[test]
    fn a_pick_below_a_tall_question_keeps_its_row_in_view() {
        for (width, rows) in [(24usize, 8usize), (40, 12), (80, 24)] {
            let mut state = tall_question_state(width);
            state.chat_view.bot = Some(crate::ids::BotId("last".to_string()));
            let window = list_window(&state, width, rows);
            assert!(
                window
                    .iter()
                    .any(|entry| matches!(entry, ListEntry::Bot(id) if id == "last")),
                "the picked bot's main row stays in view at {width}x{rows}: {window:#?}"
            );
            assert!(
                matches!(window.get(1), Some(ListEntry::Under(id, index)) if id == "middle" && *index > 0),
                "the window opens inside the tall question at {width}x{rows}: {window:#?}"
            );
            clicks_name_the_drawn_rows(&state, width, rows, &window);
        }
    }

    /// A window with nothing left below but the blank row and the keys ends on the keys, at every
    /// height, and never on a count of nothing.
    #[test]
    fn a_window_never_counts_nothing_below() {
        let mut state = list_state(
            (0..8).map(|n| bot(&format!("b{n}"), true)).collect(),
            Vec::new(),
        );
        state.panel_open.push(Group::Done);
        let whole = list_window(&state, 40, 100).len();
        let mut keys = 0;
        for picked in 0..8 {
            state.chat_view.bot = Some(crate::ids::BotId(format!("b{picked}")));
            for rows in 3..whole {
                let window = list_window(&state, 40, rows);
                assert!(
                    !window.contains(&ListEntry::Below(0)),
                    "b{picked} at {rows} rows: {window:#?}"
                );
                let last_bot = ListEntry::Bot("b7".to_string());
                if window.contains(&last_bot) {
                    assert_eq!(window.last(), Some(&ListEntry::Keys), "{window:#?}");
                    keys += 1;
                }
            }
        }
        assert!(keys > 0, "some window reaches the last bot");
    }
}
