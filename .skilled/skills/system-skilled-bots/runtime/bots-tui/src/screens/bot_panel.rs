// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Panel
// ───────────────────────────────────────────────────────────────────

//! The bots panel: every bot once, under the heading of the group its most urgent state puts it
//! in. The groups that ask for a look stand open and the quiet ones fold to their heading, and a
//! panel taller than its rows scrolls so the shown bot stays in view.
//!
//! The layout is worked out once as a list of entries that name what each row holds, so the draw
//! and the click read the same rows.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::{Line, Span};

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

/// What one row of the panel holds.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Entry {
    /// A group's heading with how many bots stand in it, and whether a quiet group's rows show.
    Heading {
        /// The group the heading names.
        group: Group,
        /// How many bots stand in the group.
        count: usize,
        /// Whether the group's rows draw under it.
        open: bool,
    },
    /// A bot's first line: its tile, name, mark and age.
    Name(String),
    /// A bot's second line: what it asks for now.
    News(String),
    /// Another repository where questions wait, by its identity.
    Elsewhere(String),
    /// How many questions wait in that repository.
    ElsewhereCount(String),
    /// The blank between two groups.
    Blank,
    /// How many bots stand above the window, on its first row.
    Above(usize),
    /// How many bots stand below the window, on its last row.
    Below(usize),
    /// The line a filter draws when no bot passes it.
    Note(&'static str),
}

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

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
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

/// Every row of the whole panel, before any window is cut from it, for a panel `rows` tall.
fn all_entries(state: &State, rows: usize) -> Vec<Entry> {
    let roomy = entries_with(state, &|_, _| true).len() <= rows;
    entries_with(state, &|group, members| open(state, group, members, roomy))
}

/// Every row of the whole panel, each group opened as `open` decides.
fn entries_with(state: &State, open: &dyn Fn(Group, &[&StatusRow]) -> bool) -> Vec<Entry> {
    let mut entries = Vec::new();
    if let Some(filter) = state.panel_filter {
        if panel_bots(state).is_empty() {
            return vec![Entry::Note(filter.empty_line())];
        }
    }
    let others = elsewhere(state);
    let mut groups = groups(state);
    if !others.is_empty() {
        let at = groups.partition_point(|(group, _)| *group < Group::Elsewhere);
        groups.insert(at, (Group::Elsewhere, Vec::new()));
    }
    for (at, (group, rows)) in groups.into_iter().enumerate() {
        if at > 0 {
            entries.push(Entry::Blank);
        }
        if group == Group::Elsewhere {
            entries.push(Entry::Heading {
                group,
                count: others.len(),
                open: true,
            });
            for (identity, _) in &others {
                entries.push(Entry::Elsewhere(identity.to_string()));
                entries.push(Entry::ElsewhereCount(identity.to_string()));
            }
            continue;
        }
        let open = open(group, &rows);
        entries.push(Entry::Heading {
            group,
            count: rows.len(),
            open,
        });
        if !open {
            continue;
        }
        for row in rows {
            entries.push(Entry::Name(row.bot_id.clone()));
            if sidebar::has_news_line(state, row, group) {
                entries.push(Entry::News(row.bot_id.clone()));
            }
        }
    }
    entries
}

/// How many bots a run of entries holds: the bots it names and those a folded heading counts.
fn bots_in(entries: &[Entry]) -> usize {
    entries
        .iter()
        .map(|entry| match entry {
            Entry::Name(_) => 1,
            Entry::Heading {
                count, open: false, ..
            } => *count,
            _ => 0,
        })
        .sum()
}

/// The rows the panel draws in a region `rows` tall: every entry while they fit, else a window
/// that keeps the shown bot's line in view, with a count of the bots above it on its first
/// row and of the bots below it on its last.
pub fn entries(state: &State, rows: usize) -> Vec<Entry> {
    let all = all_entries(state, rows);
    if all.len() <= rows || rows < 3 {
        return all.into_iter().take(rows).collect();
    }
    let shown = shown_bot(state);
    let target = all
        .iter()
        .position(|entry| match (entry, state.picked_elsewhere()) {
            (Entry::Elsewhere(id), Some(page)) => *id == page.identity,
            (Entry::Name(id), None) => Some(id.as_str()) == shown,
            _ => false,
        })
        .unwrap_or(0);
    // The window is the rows left once a count line stands at each end it cuts, and it starts as
    // low as it must for the shown bot's second line to stay inside it.
    let mut start = 0;
    loop {
        let top = usize::from(start > 0);
        let room = rows - top;
        let more_below = all.len() - start > room;
        let cap = room - usize::from(more_below);
        if target + 1 < start + cap || start + cap >= all.len() {
            // A bot's first line never stands at the window's foot without its second, nor a
            // group's heading without a bot under it, so what the window cuts counts below it
            // whole.
            let mut end = (start + cap).min(all.len());
            while end < all.len()
                && end > start + 1
                && match &all[end - 1] {
                    Entry::Name(id) => all[end] == Entry::News(id.clone()),
                    Entry::Elsewhere(id) => all[end] == Entry::ElsewhereCount(id.clone()),
                    Entry::Blank | Entry::Heading { open: true, .. } => true,
                    _ => false,
                }
            {
                end -= 1;
            }
            let window = &all[start..end];
            let mut out = Vec::with_capacity(rows);
            if top == 1 {
                out.push(Entry::Above(bots_in(&all[..start])));
            }
            out.extend(window.iter().cloned());
            if more_below {
                // The count keeps the window's last row however many rows the cut gave back.
                while out.len() + 1 < rows {
                    out.push(Entry::Blank);
                }
                out.push(Entry::Below(bots_in(&all[end..])));
            }
            return out;
        }
        start += 1;
    }
}

/// Drawing and hit testing share the rows below the panel title and its rule.
pub fn list_rect(pane: Rect, titled: bool) -> Rect {
    let mut inset = crate::layout::pane::inset(pane, titled);
    // The selection mark stands in the page margin one column left of the pane, so the list
    // reaches that column and stops one short of the divider, which keeps the age column where
    // the pane's own width puts it.
    inset.x = inset.x.saturating_sub(1);
    inset.width = inset.width.saturating_sub(1);
    inset
}

/// Where the list stands while it is the one view drawn into `pane`, after the row its title takes.
///
/// The header line already names the screen and counts the bots, so a title row is drawn only while
/// the title says more: a filter, or a read that failed. `titled` is a frame whose rule stands
/// above the pane and not on its first row.
pub fn view_rects(state: &State, pane: Rect, titled: bool) -> (Option<Rect>, Rect) {
    let ruled = pane.height >= crate::layout::pane::RULED_FROM_ROWS;
    let named = ruled && (state.panel_filter.is_some() || state.board.error.is_some());
    let mut list = crate::layout::pane::inset(pane, false);
    if titled && ruled && !named {
        list.y -= 1;
        list.height += 1;
    }
    // The selection mark stands in the page margin one column left of the pane.
    list.x = list.x.saturating_sub(1);
    list.width = pane.right() - list.x;
    // The rows that say why a read failed stand under the list.
    let failure = crate::layout::frame::questions_failure(state).len();
    list.height = list.height.saturating_sub(failure as u16);
    let title = Rect::new(pane.x, pane.y, pane.width, 1);
    (named.then_some(title), list)
}

/// What a click on the row at `index` of a region `rows` tall reaches.
pub fn hit_at(state: &State, rows: usize, index: usize) -> Option<Hit> {
    match entries(state, rows).into_iter().nth(index)? {
        Entry::Name(id) | Entry::News(id) => Some(Hit::Bot(id)),
        Entry::Heading { group, open, .. } if group.quiet() => Some(Hit::Group(group, open)),
        Entry::Elsewhere(id) | Entry::ElsewhereCount(id) => Some(Hit::Elsewhere(id)),
        _ => None,
    }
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

fn indented(mut line: Line<'static>) -> Line<'static> {
    line.spans.insert(0, Span::raw(" "));
    line
}

/// The panel's lines for a region `width` wide and `rows` tall. The shown bot stays selected
/// while the page holds the keys.
pub fn lines(state: &State, look: &Look, width: usize, rows: usize) -> Vec<Line<'static>> {
    // One row of the list is picked, so no bot is marked while another repository is.
    let away = state.picked_elsewhere().map(|page| page.identity.as_str());
    let shown = shown_bot(state).filter(|_| away.is_none());
    let banded = look.on(Surface::Selection);
    let meta = look.role(|roles| roles.row_meta);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let bots = bots_by_attention(state);
    let row_of = |id: &str| bots.iter().copied().find(|row| row.bot_id == id);
    let width = width.saturating_sub(1);
    let draw = |entry| match entry {
        Entry::Heading { group, count, open } => match group {
            // With no list of the questions, the status read alone says who was asked.
            Group::NeedsYou if questions_unread(state) => {
                group_heading::titled_panel_line("May need you", group, count, open, width, look)
            }
            _ => group_heading::panel_line(group, count, open, width, look),
        },
        Entry::Name(id) => match row_of(&id) {
            Some(row) => {
                let marked = shown == Some(id.as_str());
                let row_look = if marked { &banded } else { look };
                let group = group_of(state, row);
                sidebar::panel_name_line(state, row_look, row, group, marked, width + 1)
            }
            None => Line::default(),
        },
        Entry::News(id) => match row_of(&id) {
            Some(row) => {
                let marked = shown == Some(id.as_str());
                let row_look = if marked { &banded } else { look };
                let group = group_of(state, row);
                // An answered filter is the answered list, so each bot's second line says
                // what was answered rather than what it asks now.
                match state.panel_filter.filter(|filter| filter.answered()) {
                    Some(filter) => {
                        sidebar::panel_answered_line(state, row_look, row, filter, width)
                    }
                    None => sidebar::panel_news_line(state, row_look, row, group, width),
                }
            }
            None => Line::default(),
        },
        Entry::Elsewhere(identity) => {
            let marked = away == Some(identity.as_str());
            let look = if marked { &banded } else { look };
            let (glyph, ink) = sidebar::group_mark(look, Group::Elsewhere);
            let plain = look.role(|roles| roles.row);
            let (mark, name) = match marked {
                true => (
                    look.glyph(|glyphs| glyphs.focus_mark),
                    plain.patch(look.role(|roles| roles.row_picked)),
                ),
                false => (" ", plain),
            };
            clip_spans(
                vec![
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
        Entry::ElsewhereCount(identity) => {
            let waiting = elsewhere(state)
                .into_iter()
                .find(|(other, _)| *other == identity)
                .map_or(0, |(_, waiting)| waiting);
            let noun = if waiting == 1 {
                "question"
            } else {
                "questions"
            };
            let marked = away == Some(identity.as_str());
            let look = if marked { &banded } else { look };
            clip_spans(
                vec![Span::styled(
                    format!("    {waiting} {noun}"),
                    look.role(|roles| roles.tile),
                )],
                width,
                ellipsis,
            )
        }
        Entry::Note(note) => clip_spans(
            vec![Span::styled(format!(" {note}"), meta)],
            width,
            ellipsis,
        ),
        Entry::Blank => Line::default(),
        Entry::Above(count) => clip_spans(
            vec![Span::styled(
                format!(" {} {count} more", look.glyph(|glyphs| glyphs.arrow_up)),
                meta,
            )],
            width,
            ellipsis,
        ),
        Entry::Below(count) => clip_spans(
            vec![Span::styled(
                format!(" {} {count} more", look.glyph(|glyphs| glyphs.arrow_down)),
                meta,
            )],
            width,
            ellipsis,
        ),
    };
    entries(state, rows)
        .into_iter()
        .map(|entry| match entry {
            Entry::Name(_) | Entry::Elsewhere(_) => draw(entry),
            _ => indented(draw(entry)),
        })
        .collect()
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::{StatusLastRun, StatusPayload};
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

    /// Sixty bots that have run fold into one Done heading, and opening it scrolls the window to
    /// keep the shown bot in view between the two count lines.
    #[test]
    fn sixty_bots_scroll_with_counts_and_keep_the_shown_bot() {
        let rows: Vec<StatusRow> = (0..60).map(|n| bot(&format!("b{n:02}"), true)).collect();
        let mut state = with_bots(rows);
        assert_eq!(
            entries(&state, 20),
            vec![Entry::Heading {
                group: Group::Done,
                count: 60,
                open: false
            }]
        );
        state.panel_open.push(Group::Done);
        state.chat_view.bot = Some(crate::ids::BotId("b40".to_string()));
        let window = entries(&state, 20);
        assert_eq!(window.len(), 20);
        assert!(matches!(window.first(), Some(Entry::Above(n)) if *n > 0));
        assert!(matches!(window.last(), Some(Entry::Below(n)) if *n > 0));
        assert!(window.contains(&Entry::Name("b40".to_string())));
        assert!(
            window.contains(&Entry::News("b40".to_string())),
            "the shown bot's row keeps its subtitle"
        );
        assert!(
            window
                .iter()
                .any(|entry| matches!(entry, Entry::News(id) if id != "b40")),
            "background rows keep their subtitles"
        );
    }

    /// A click on a quiet heading names its group, and a click on a bot's line names the bot. A
    /// panel that fits every row opens its quiet groups, and the heading's click folds one.
    #[test]
    fn a_click_reads_the_rows_the_draw_lays_out() {
        let state = with_bots(vec![bot("ran", true), bot("never", false)]);
        let laid = entries(&state, 20);
        assert_eq!(
            laid[0],
            Entry::Heading {
                group: Group::Done,
                count: 1,
                open: true
            }
        );
        assert_eq!(hit_at(&state, 20, 0), Some(Hit::Group(Group::Done, true)));
        assert_eq!(hit_at(&state, 20, 1), Some(Hit::Bot("ran".to_string())));
        assert_eq!(hit_at(&state, 20, 3), None);
        assert_eq!(hit_at(&state, 20, 4), Some(Hit::Group(Group::Idle, true)));
        assert_eq!(hit_at(&state, 20, 5), Some(Hit::Bot("never".to_string())));
        let mut state = state;
        fold_or_open(&mut state, Group::Done, true);
        assert_eq!(
            entries(&state, 20)[0],
            Entry::Heading {
                group: Group::Done,
                count: 1,
                open: false
            }
        );
        assert_eq!(hit_at(&state, 20, 1), None);
        assert_eq!(hit_at(&state, 20, 2), Some(Hit::Group(Group::Idle, true)));
        assert_eq!(hit_at(&state, 20, 3), Some(Hit::Bot("never".to_string())));
    }

    /// A bot that only the status read says is asked stands under a heading that admits the doubt.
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
        let look = Look::new(
            &crate::style::sheet::SHEET,
            crate::style::look::Tier::C16,
            false,
            false,
        );
        let drawn: Vec<String> = lines(&state, &look, 40, 20)
            .iter()
            .map(ToString::to_string)
            .collect();
        assert_eq!(drawn[0].trim_end(), " MAY NEED YOU  1", "{drawn:#?}");
        assert!(
            drawn[2].contains("Open question, text not read"),
            "{drawn:#?}"
        );
    }

    /// A panel too short to show every group open folds its quiet groups, as a crowded panel
    /// always has, while one that fits them shows them open, as the approved mockups draw Done.
    #[test]
    fn quiet_groups_open_only_while_the_whole_panel_fits() {
        let state = with_bots(vec![bot("ran", true), bot("never", false)]);
        let heading = |rows| entries(&state, rows)[0].clone();
        // The bot that never ran has no news, so the whole panel is six rows.
        assert!(matches!(heading(6), Entry::Heading { open: true, .. }));
        assert!(matches!(heading(5), Entry::Heading { open: false, .. }));
    }

    /// A bot that is done with neither a result nor a time to show takes one row.
    #[test]
    fn a_done_bot_without_news_takes_one_row() {
        let mut quiet = bot("quiet", true);
        if let Some(run) = quiet.last_run.as_mut() {
            run.dispatched_at = None;
        }
        let state = with_bots(vec![quiet]);
        assert_eq!(entries(&state, 20).len(), 2, "{:?}", entries(&state, 20));
    }
}
