// ───────────────────────────────────────────────────────────────────
// MODULE: Palette Layout
// ───────────────────────────────────────────────────────────────────

//! Where the command menu, the help panel and the lists sit on the screen: the rows each of them
//! draws, the windows they page through and the rows the page above them keeps. The menu and the
//! help panel dock to the bottom under their rule. The bots, health and settings lists stand in
//! the place of the input between two rules, and a run's page covers the pane.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::ops::Range;

use ratatui::layout::{Position, Rect};
use unicode_width::UnicodeWidthStr;

use crate::ids::BotId;
use crate::layout::frame::body_rect;
use crate::layout::overlay::{dock, rule_rows};
use crate::layout::pane::inset;
use crate::state::{
    health_rows, health_target, picked_health, picked_setting, settings_rows, Command, ConfirmLine,
    HealthPick, HealthRow, PageInk, PageLead, Setting, SettingRow, Source, State, Verb, PASS_HOURS,
};
use crate::style::metrics::PANEL_MARGIN;
use crate::text::markdown::Join;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The rows the command menu's head takes above its entries: the title line, the blank row under
/// it, the filter line and the blank row under that.
const MENU_HEAD_ROWS: usize = 4;

/// The rows of that head while a confirm line needs its room: the title line and the filter line
/// without their blank rows, and then the title line alone.
const TIGHT_HEADS: [usize; 2] = [2, 1];

/// What stands in the place of a confirm line the pane cannot hold whole.
pub const TALLER: &str = "Make the window taller.";

/// The rows the menu leaves blank between its entries and its confirm line.
const CONFIRM_GAP: usize = 1;

/// The rows the two quiet footer lines take under a list.
const LIST_FOOTER_ROWS: u16 = 2;

/// The rows of the rule above a list and the one under it.
const LIST_RULE_ROWS: u16 = 2;

/// The transcript rows a long list leaves above itself.
const LIST_PAGE_ROWS_KEPT: u16 = 3;

/// The fewest rows a long list takes before it gives up the transcript above it.
const LIST_ROWS_LEAST: u16 = 9;

/// The widest screen that draws a list in its narrow form.
pub const NARROW_LIST_COLS: usize = 80;

/// The column a setting's value starts on, where the width has room for it.
const SETTING_VALUE_COLUMN: usize = 36;

/// The cells in front of the words of a failure in the settings list.
pub const SETTING_FAILED_INDENT: usize = 4;

/// The cells in front of a row's name in a list: the pick mark, a blank, the state mark, a blank.
pub const LIST_NAME_COLUMN: usize = 4;

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// Where an open list draws. The draw and the click both read it, so a click lands on the row the
/// eye sees.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ListPlace {
    /// Every row the list takes above the footer, its two rules included.
    pub outer: Rect,
    /// The rows that hold the list's own lines.
    pub rows: Rect,
}

/// One drawn row of the health list.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum HealthLine {
    Title,
    Hint,
    Blank,
    /// A row of the page, by its place in `HealthList::rows`.
    Row(usize),
    /// How many rows stand above the window.
    Above(usize),
    /// How many rows stand below the window.
    Below(usize),
}

/// The health list on one screen.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HealthList {
    pub place: ListPlace,
    /// Every row of the list, wrapped to the width.
    pub rows: Vec<HealthRow>,
    /// The rows that carry on the words of the row above, as `HealthPage::joins` holds them.
    pub joins: Vec<(usize, Join)>,
    /// The column a bot's words and the lines under it start on.
    pub indent: usize,
    /// The drawn rows, top to bottom.
    pub lines: Vec<HealthLine>,
    /// How many lines of a picked block taller than the room stand above the window.
    pub inner: usize,
    /// The most of them it takes to reach the block's last line, none while the block fits.
    pub inner_most: usize,
}

/// One drawn row of the settings list.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum SettingLine {
    /// The typed search.
    Search,
    Blank,
    Row(SettingRow),
    /// The search leaves no setting.
    Nothing,
    /// One wrapped row of what the picked setting means.
    Explain(String),
    /// One wrapped row of the failure a change ran into, and whether it is its first.
    Failed(String, bool),
    Hint,
    Above(usize),
    Below(usize),
}

/// The settings list on one screen.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SettingList {
    pub place: ListPlace,
    /// The column the values start on.
    pub value_column: usize,
    /// The setting that wears the pick.
    pub picked: Option<Setting>,
    pub lines: Vec<SettingLine>,
}

/// The health page at one main pane: the rectangle it draws in, its rows wrapped to the panel's
/// width, and the rows the sheet has under its title.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HealthPage {
    /// The panel's own rectangle, its rule on the first row and its title on the next.
    pub panel: Rect,
    /// Every row under the title, in draw order, each one cell row tall.
    pub rows: Vec<HealthRow>,
    /// The rows that carry on the words of the row above, by place in `rows`, and how each joins
    /// it, so a copy can undo the wrap.
    pub joins: Vec<(usize, Join)>,
    /// The rows the sheet has under its title, which its rows scroll through.
    pub room: usize,
}

/// The command menu at one main pane: the rectangle it draws in, the entries it reaches and
/// whether its confirm line stands under them.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Menu {
    /// The panel's own rectangle, its rule on the first row and its text from the first column.
    pub panel: Rect,
    /// The rows of the head over the entries: all four, or fewer where a confirm line needs them.
    pub head: usize,
    /// The first entry and the one past the last entry the panel draws.
    pub window: (usize, usize),
    /// Whether the confirm line is drawn whole under the entries.
    pub confirm: bool,
    /// Whether a confirm line waits that the pane cannot hold, so the panel asks for more rows.
    pub taller: bool,
    /// Whether the panel's last row is kept for the command the chosen entry sends.
    pub command: bool,
}

/// One row of the help panel's key list, before any role is picked for it.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum HelpRow {
    /// The blank row between two sections.
    Gap,
    /// The name of a section of keys.
    Section(String),
    /// One key in a cell of `HELP_CELL` columns and its description, or a row the description
    /// wrapped onto.
    Keys(String),
}

/// The help panel at one main pane: the rectangle it draws in, its rows and the rows it shows at
/// once.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Help {
    /// The panel's own rectangle, its rule on the first row and its text from the first column.
    pub panel: Rect,
    /// Every row of the key list, in draw order.
    pub rows: Vec<HelpRow>,
    /// The rows of that list the panel shows at once.
    pub room: usize,
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The rows a docked panel can spend under its rule at this main pane, the blank row a tall pane
/// leaves below its content aside.
fn under_rule(main: Rect) -> usize {
    usize::from(main.height.saturating_sub(rule_rows(main)))
}

/// The command menu at one main pane.
///
/// The menu is as tall as its own content, so the panel takes its head, the entries the pane can
/// hold and the confirm line under them, and never more than the pane has. A menu whose entries do
/// not fit pages through `palette_window`, which moves only as far as keeps the selection in view.
/// The confirm line takes its rows before the entries do, because a line the operator cannot read
/// whole must not send. In a low pane the entries give way to it first and the rows of the head
/// after them. A line the pane still cannot hold is left out rather than cut, and the panel says
/// what would help.
pub fn menu(state: &State, main: Rect) -> Menu {
    let Some(palette) = state.palette.as_ref() else {
        return Menu {
            panel: Rect::new(main.x, main.bottom(), 0, 0),
            head: 0,
            window: (0, 0),
            confirm: false,
            taller: false,
            command: false,
        };
    };
    let entries = crate::state::palette_listed(state);
    // A filter that matches nothing says so on a row of its own, so the head is one row longer.
    let note = usize::from(entries.is_empty() && !palette.filter.is_empty());
    let room = under_rule(main);
    let width = usize::from(main.width.saturating_sub(PANEL_MARGIN));
    let rows_of = |text: &str| -> usize {
        text.split('\n')
            .map(|part| crate::text::wrap(part, width.max(1)).len())
            .sum()
    };
    let wanted = confirm_line(state).map_or(0, |line| rows_of(&line));
    let holds = |head: usize, rows: usize| rows <= room.saturating_sub(head.saturating_add(note));
    let taller = wanted > 0 && !TIGHT_HEADS.iter().any(|head| holds(*head, wanted));
    let wanted = if taller { rows_of(TALLER) } else { wanted };
    let head = std::iter::once(MENU_HEAD_ROWS)
        .chain(TIGHT_HEADS)
        .find(|head| wanted == 0 || holds(*head, wanted))
        .unwrap_or(1);
    // The head keeps its place in the smallest pane, so the words that ask for rows may be cut.
    let wanted = wanted.min(room.saturating_sub(head.saturating_add(note)));
    // The blank row over the line parts it from the entries. With no entry above it the head's own
    // blank row does.
    let left = room.saturating_sub(head.saturating_add(note));
    let confirm = match wanted {
        0 => 0,
        rows if rows + CONFIRM_GAP < left => rows + CONFIRM_GAP,
        rows if rows <= left => rows,
        _ => 0,
    };
    let spare = match taller || head < MENU_HEAD_ROWS {
        // An entry under a head without its blank rows would read as a part of the question.
        true => 0,
        false => room.saturating_sub(head.saturating_add(note).saturating_add(confirm)),
    };
    // The row is kept for a whole list that sends any command, so the menu holds its height while
    // the selection moves. A confirm line names the command itself, and one entry outranks it.
    let command = confirm == 0
        && spare > 1
        && entries
            .iter()
            .any(|entry| matches!(entry.command, Command::Verb(_) | Command::RunDetail(_)));
    let capacity = spare.saturating_sub(usize::from(command));
    let window = palette_window(palette.selected, palette.scroll, capacity, entries.len());
    let content = head
        .saturating_add(note)
        .saturating_add(window.1.saturating_sub(window.0))
        .saturating_add(confirm)
        .saturating_add(usize::from(command));
    Menu {
        panel: dock(main, u16::try_from(content).unwrap_or(u16::MAX)).1,
        head,
        window,
        confirm: confirm > 0 && !taller,
        taller,
        command,
    }
}

/// The help panel at one main pane.
///
/// The panel is as tall as its key list, so a list the pane holds whole takes no row the pane above
/// needs, and a list it does not hold pages through the state's own help scroll.
pub fn help(state: &State, main: Rect) -> Help {
    let rows = help_rows(state, usize::from(main.width.saturating_sub(PANEL_MARGIN)));
    let content = u16::try_from(rows.len()).unwrap_or(u16::MAX);
    let (_, panel) = dock(main, content);
    let room = rows.len().min(under_rule(main));
    Help { panel, rows, room }
}

/// The rectangle a page in the place of the shown bot's one takes at one main pane: on a titled
/// frame it starts right under the frame's rule, since no tabs stand over the page there, and on a
/// shorter frame it takes the pane's inset.
pub fn sheet_rect(state: &State, main: Rect) -> Rect {
    if state.title_row() {
        // No tabs stand over the page here, so it starts right under the frame's rule.
        return Rect {
            height: main.height.saturating_sub(1),
            ..main
        };
    }
    inset(main, false)
}

/// The rows a run's page keeps under its words: the key hints, the input between its two rules
/// and the two footer rows.
const RUN_FOOT: u16 = 6;

/// The fewest rows of a run that must stay above the hints. A shorter page gives up the hint row.
const RUN_ROWS_BESIDE_HINT: u16 = 3;

/// The rows under a run's words on a page of this height.
pub fn run_foot(height: u16) -> u16 {
    if height >= RUN_FOOT + RUN_ROWS_BESIDE_HINT {
        RUN_FOOT
    } else {
        RUN_FOOT - 1
    }
}

/// Whether a run's page of this height has the row for its key hints.
pub fn run_hint_stands(height: u16) -> bool {
    run_foot(height) == RUN_FOOT
}

/// The health page at one main pane.
///
/// A run's page covers the whole pane from its first row down to the hints and the footer, and
/// pages through the state's own health scroll. The health and settings lists stand at the foot
/// of the screen whatever pane is asked about, so their panel is the list's own rows.
pub fn health(state: &State, main: Rect) -> HealthPage {
    if state.run_sheet() {
        let (rows, joins) = page_layout(state, usize::from(main.width));
        return HealthPage {
            panel: main,
            rows,
            joins,
            room: usize::from(main.height.saturating_sub(run_foot(main.height))),
        };
    }
    let screen = match (state.size.cols, state.size.rows) {
        (0, _) | (_, 0) => main,
        (cols, rows) => Rect::new(0, 0, cols, rows),
    };
    let (panel, rows, joins) = match state.health.as_ref() {
        Some(open) if open.settings => (
            setting_list(state, screen).place.rows,
            Vec::new(),
            Vec::new(),
        ),
        _ => {
            let list = health_list(state, screen);
            (list.place.rows, list.rows, list.joins)
        }
    };
    HealthPage {
        room: usize::from(panel.height),
        panel,
        rows,
        joins,
    }
}

/// Where a list of `content` rows stands on a screen: at its foot, above the two footer rows,
/// between two rules and as tall as its content. A list taller than that leaves a few transcript
/// rows above it, and on a screen too short for both it takes every row but the rules and footer.
pub fn list_band(screen: Rect, content: usize) -> ListPlace {
    let room = screen
        .height
        .saturating_sub(LIST_FOOTER_ROWS + LIST_RULE_ROWS);
    let most = if room >= LIST_PAGE_ROWS_KEPT + LIST_ROWS_LEAST {
        room - LIST_PAGE_ROWS_KEPT
    } else {
        room
    };
    let held = u16::try_from(content).unwrap_or(u16::MAX).min(most);
    let height = held.saturating_add(LIST_RULE_ROWS).min(screen.height);
    let outer = Rect {
        y: screen
            .bottom()
            .saturating_sub(height.saturating_add(LIST_FOOTER_ROWS))
            .max(screen.y),
        height,
        ..screen
    };
    ListPlace {
        outer,
        rows: Rect {
            y: outer.y.saturating_add(1),
            height: held,
            ..outer
        },
    }
}

/// The part of a list longer than its room that is drawn, as the first item and the one past the
/// last. A row of the room goes to each count of what stands above or below, and the window moves
/// only as far as keeps the picked items in view, their first one before their last.
pub fn pick_window(len: usize, pick: Range<usize>, room: usize) -> (usize, usize) {
    if len <= room {
        return (0, len);
    }
    let mut start = 0;
    loop {
        let left = room.saturating_sub(usize::from(start > 0));
        let below = len - start > left;
        let held = left.saturating_sub(usize::from(below)).max(1);
        if pick.end <= start + held || start >= pick.start {
            return (start, (start + held).min(len));
        }
        start += 1;
    }
}

/// The width of the name column of a list: the longest name, held to a third of the row so the
/// words after it keep their room.
pub fn name_column(names: impl Iterator<Item = usize>, width: usize) -> usize {
    names.max().unwrap_or(0).min((width / 3).max(8))
}

/// The health list on one screen: its title and hint, then its rows, windowed so the picked bot
/// and the lines under it stay in view. A picked block taller than the room is read through the
/// state's health scroll.
pub fn health_list(state: &State, screen: Rect) -> HealthList {
    let width = usize::from(screen.width);
    let source = health_rows(state);
    let names = source.iter().filter_map(|row| match row {
        HealthRow::Bot { name, .. } => Some(UnicodeWidthStr::width(name.as_str())),
        _ => None,
    });
    let indent = LIST_NAME_COLUMN + name_column(names, width) + 2;
    let (rows, joins) = list_rows(source, width, indent);
    // A narrow screen keeps the first problem in view rather than the blank row over it.
    let skip = usize::from(width <= NARROW_LIST_COLS && rows.first() == Some(&HealthRow::Gap));
    let head = [HealthLine::Title, HealthLine::Hint];
    let body = rows.len() - skip;
    let place = list_band(screen, head.len() + body + 1);
    let height = usize::from(place.rows.height);
    let mut lines = head.to_vec();
    let (mut inner, mut inner_most) = (0, 0);
    if head.len() + body <= height {
        lines.extend((skip..rows.len()).map(HealthLine::Row));
        lines.push(HealthLine::Blank);
    } else {
        // A screen too short for the hint beside a few rows keeps the rows.
        if height < head.len() + 3 {
            lines.truncate(1);
        }
        let picked = picked_health(state);
        let held = |at: usize| health_target(&rows, at) == picked && picked.is_some();
        let first = (skip..rows.len()).find(|at| held(*at)).unwrap_or(skip);
        let past = (first..rows.len()).take_while(|at| held(*at)).count();
        let pick = first - skip..first - skip + past;
        // The picked block and the counts it stands between. The hint and then the title give way
        // where that lets the whole of it show.
        let need = past + usize::from(pick.start > 0) + usize::from(pick.end < body);
        let whole = (0..=lines.len())
            .rev()
            .find(|kept| height.saturating_sub(*kept) >= need);
        // A block no head makes room for keeps the title only beside a line and both counts.
        lines.truncate(whole.unwrap_or(usize::from(height > 3)));
        let room = height.saturating_sub(lines.len());
        let window = |start: usize| {
            let left = room.saturating_sub(usize::from(start > 0));
            let below = body - start > left;
            let shown = left.saturating_sub(usize::from(below)).max(1);
            (start, (start + shown).min(body))
        };
        let (start, end) = if whole.is_some() {
            // The window starts on a row of its own, never under another bot's name.
            let opens = |at: usize| {
                let row = health_target(&rows, at + skip);
                at == 0 || row.is_none() || row != health_target(&rows, at + skip - 1)
            };
            (0..pick.start)
                .filter(|at| opens(*at))
                .map(window)
                .find(|(_, end)| *end >= pick.end)
                .unwrap_or_else(|| window(pick.start))
        } else {
            // A block taller than the room is read a line at a time, as far as its last line.
            inner_most = (0..past)
                .find(|down| window(pick.start + down).1 >= pick.end)
                .unwrap_or(past.saturating_sub(1));
            inner = state
                .health
                .as_ref()
                .map_or(0, |open| open.scroll)
                .min(inner_most);
            window(pick.start + inner)
        };
        if start > 0 {
            lines.push(HealthLine::Above(start));
        }
        lines.extend((start + skip..end + skip).map(HealthLine::Row));
        if end < body {
            lines.push(HealthLine::Below(body - end));
        }
    }
    lines.truncate(height);
    HealthList {
        place,
        rows,
        joins,
        indent,
        lines,
        inner,
        inner_most,
    }
}

/// The settings list on one screen: the search, the settings it leaves, what the picked one means
/// and the keys.
pub fn setting_list(state: &State, screen: Rect) -> SettingList {
    let width = usize::from(screen.width);
    let rows = settings_rows(state);
    let picked = picked_setting(state);
    let at = rows
        .iter()
        .position(|row| Some(row.setting) == picked)
        .unwrap_or(0);
    let explain: Vec<SettingLine> = rows
        .get(at)
        .map(|row| crate::text::wrap(&row.explain, width.saturating_sub(2).max(1)))
        .unwrap_or_default()
        .into_iter()
        .map(SettingLine::Explain)
        .collect();
    let mut under = vec![SettingLine::Blank];
    if !explain.is_empty() {
        under.extend(explain);
        under.push(SettingLine::Blank);
    }
    // The footer has one row for a failure, which would cut the file's path and the reason.
    if let Some(error) = shell_failure(state) {
        let words = crate::text::wrap(
            error,
            width.saturating_sub(SETTING_FAILED_INDENT + 1).max(1),
        );
        under.extend(
            words
                .into_iter()
                .enumerate()
                .map(|(line, words)| SettingLine::Failed(words, line == 0)),
        );
        under.push(SettingLine::Blank);
    }
    under.push(SettingLine::Hint);
    let listed: Vec<SettingLine> = match rows.is_empty() {
        true => vec![SettingLine::Nothing],
        false => rows.into_iter().map(SettingLine::Row).collect(),
    };
    let mut head = vec![SettingLine::Search, SettingLine::Blank];
    let content = head.len() + listed.len() + under.len();
    let place = list_band(screen, content);
    let height = usize::from(place.rows.height);
    // A short screen gives up the blank rows first.
    if content > height {
        head.retain(|line| *line != SettingLine::Blank);
        under.retain(|line| *line != SettingLine::Blank);
    }
    // While the rows under the list do not fit beside the search line and the picked row,
    // they give way in a fixed order: the keys first, then what the picked setting means.
    // A failure message outranks both, and one longer than the rows left keeps its last
    // rows, where the reason stands.
    if head.len() + 1 + under.len() > height {
        let mut keys: Vec<SettingLine> = under
            .iter()
            .filter(|line| matches!(line, SettingLine::Hint))
            .cloned()
            .collect();
        let mut meaning: Vec<SettingLine> = under
            .iter()
            .filter(|line| matches!(line, SettingLine::Explain(_)))
            .cloned()
            .collect();
        let mut failure: Vec<SettingLine> = under
            .iter()
            .filter(|line| matches!(line, SettingLine::Failed(..)))
            .cloned()
            .collect();
        let budget = height.saturating_sub(head.len() + 1);
        if failure.len() > budget {
            failure = failure.split_off(failure.len() - budget);
            if let Some(SettingLine::Failed(_, first)) = failure.first_mut() {
                *first = true;
            }
        }
        let left = budget.saturating_sub(failure.len());
        let meaning_keep = meaning.len().min(left);
        let keys_keep = keys.len().min(left - meaning_keep);
        under = meaning
            .drain(..meaning_keep)
            .chain(failure)
            .chain(keys.drain(..keys_keep))
            .collect();
    }
    let room = height.saturating_sub(head.len() + under.len());
    let (start, end) = pick_window(listed.len(), at..at + 1, room);
    let below = listed.len() - end;
    let mut lines = head;
    if start > 0 {
        lines.push(SettingLine::Above(start));
    }
    lines.extend(listed.into_iter().take(end).skip(start));
    if below > 0 {
        lines.push(SettingLine::Below(below));
    }
    lines.extend(under);
    // A count row can still overflow a window with no room to spare: the counts give way
    // before the rows under the list.
    while lines.len() > height {
        let Some(at) = lines
            .iter()
            .position(|line| matches!(line, SettingLine::Above(_) | SettingLine::Below(_)))
        else {
            break;
        };
        lines.remove(at);
    }
    lines.truncate(height);
    SettingList {
        place,
        value_column: SETTING_VALUE_COLUMN.min(width / 2),
        picked,
        lines,
    }
}

/// The failure of something the screen itself did, such as saving a setting, which the settings
/// list says whole in its own rows.
pub fn shell_failure(state: &State) -> Option<&str> {
    state
        .last_error
        .as_ref()
        .filter(|line| line.source == Source::Shell)
        .map(|line| line.text.as_str())
}

/// What a click on one terminal row of the health list reaches: a row and every line under it
/// mean the same bot, and a blank row, a note or anything outside the list means nothing.
pub fn health_hit_at(state: &State, row: u16) -> Option<HealthPick> {
    if state.health.as_ref().is_none_or(|open| open.settings) || state.run_sheet() {
        return None;
    }
    let list = health_list(state, Rect::new(0, 0, state.size.cols, state.size.rows));
    let at = usize::from(row.checked_sub(list.place.rows.y)?);
    match list.lines.get(at)? {
        HealthLine::Row(index) => health_target(&list.rows, *index),
        _ => None,
    }
}

/// The setting a click on one terminal row of the settings list reaches, if it reaches one.
pub fn setting_hit_at(state: &State, row: u16) -> Option<Setting> {
    if state.health.as_ref().is_none_or(|open| !open.settings) || state.run_sheet() {
        return None;
    }
    let list = setting_list(state, Rect::new(0, 0, state.size.cols, state.size.rows));
    let at = usize::from(row.checked_sub(list.place.rows.y)?);
    match list.lines.get(at)? {
        SettingLine::Row(setting) => Some(setting.setting),
        _ => None,
    }
}

/// The health list's rows wrapped to the width. A bot's row never wraps, since the draw cuts it,
/// and everything a bot needs stands under its words.
fn list_rows(
    source: Vec<HealthRow>,
    width: usize,
    indent: usize,
) -> (Vec<HealthRow>, Vec<(usize, Join)>) {
    let mut rows: Vec<HealthRow> = Vec::new();
    let mut joins = Vec::new();
    let under = width.saturating_sub(indent + 1).max(1);
    for row in source {
        let at = rows.len();
        match row {
            HealthRow::Bot {
                bot_id,
                name,
                mark,
                said,
            } => {
                let mut said = said
                    .map(|said| wrap_marked(&said, under, at, &mut joins))
                    .unwrap_or_default()
                    .into_iter();
                rows.push(HealthRow::Bot {
                    bot_id,
                    name,
                    mark,
                    said: said.next(),
                });
                rows.extend(said.map(HealthRow::Detail));
            }
            HealthRow::Detail(text) => {
                let lines = wrap_marked(&text, under, at, &mut joins);
                rows.extend(lines.into_iter().map(HealthRow::Detail));
            }
            HealthRow::Fix(text) => {
                let lines = wrap_marked(&text, under, at, &mut joins);
                rows.extend(lines.into_iter().map(HealthRow::Fix));
            }
            HealthRow::Listener { text, nth } => {
                let room = width.saturating_sub(LIST_NAME_COLUMN + 1).max(1);
                let lines = wrap_marked(&text, room, at, &mut joins);
                rows.extend(
                    lines
                        .into_iter()
                        .map(|text| HealthRow::Listener { text, nth }),
                );
            }
            HealthRow::Note(text) => {
                let room = width.saturating_sub(3).max(1);
                let lines = wrap_marked(&text, room, at, &mut joins);
                rows.extend(lines.into_iter().map(HealthRow::Note));
            }
            other => rows.push(other),
        }
    }
    (rows, joins)
}

/// Wraps one value and records in `joins` each line after its first, `at` being the row the first
/// line takes.
fn wrap_marked(text: &str, room: usize, at: usize, joins: &mut Vec<(usize, Join)>) -> Vec<String> {
    crate::text::wrap_joined(text, room)
        .into_iter()
        .enumerate()
        .map(|(line, (words, join))| {
            if line > 0 {
                joins.push((at + line, join));
            }
            words
        })
        .collect()
}

/// A run's page rows at one width, each one wrapped to a cell row, so the scroll counts the rows
/// the panel draws and no value is cut.
pub fn health_page_rows(state: &State, width: usize) -> Vec<HealthRow> {
    page_layout(state, width).0
}

/// One row of a run's page wrapped to the width, one cell kept free at the edge. Every part keeps
/// its ink across the break and a line that goes on stands under the words it carries on.
fn page_row(
    lead: PageLead,
    parts: &[(String, PageInk)],
    width: usize,
    at: usize,
    joins: &mut Vec<(usize, Join)>,
) -> Vec<HealthRow> {
    let column = lead.column();
    let full: String = parts.iter().map(|(text, _)| text.as_str()).collect();
    let room = width.saturating_sub(column + 1).max(1);
    let mut from = 0;
    let mut rows = Vec::new();
    for (line, words) in wrap_marked(&full, room, at, joins).into_iter().enumerate() {
        // Each line is a run of the whole words, so its place says which parts it holds.
        let start = full[from..].find(&words).map_or(from, |found| from + found);
        let end = start + words.len();
        from = end;
        let mut held = Vec::new();
        let mut part_start = 0;
        for (text, ink) in parts {
            let part_end = part_start + text.len();
            let (low, high) = (start.max(part_start), end.min(part_end));
            if low < high {
                held.push((full[low..high].to_string(), *ink));
            }
            part_start = part_end;
        }
        let lead = match line {
            0 => lead.clone(),
            _ => PageLead::Under(column),
        };
        rows.push(HealthRow::Page { lead, parts: held });
    }
    rows
}

/// A run's page rows with the places where the wrap broke a value, as `HealthPage::joins` holds
/// them.
fn page_layout(state: &State, width: usize) -> (Vec<HealthRow>, Vec<(usize, Join)>) {
    let width = width.max(1);
    let mut rows: Vec<HealthRow> = Vec::new();
    let mut joins = Vec::new();
    let Some(read) = state.health.as_ref().and_then(|open| open.run.as_ref()) else {
        return (rows, joins);
    };
    for row in crate::state::run_rows(state, read) {
        let at = rows.len();
        match row {
            HealthRow::Page { lead, parts } => {
                rows.extend(page_row(lead, &parts, width, at, &mut joins));
            }
            other => rows.push(other),
        }
    }
    (rows, joins)
}

/// Whether the Chat pane draws its input, so a panel that would cover it docks above it instead.
pub fn chat_input_drawn(state: &State) -> bool {
    state.chat_view.bot.is_some() && !state.list_shown()
}

/// The rectangle the command menu, help and the health page dock into at one main pane.
///
/// On the page a body too short to keep the input under the menu or the help panel gives them the
/// rows above the input instead, so they take only the rows left, page their content there and
/// never cover the input. The health sheet covers the input's rows too, so it never gives them back. Elsewhere, and on a body that keeps the
/// input, they dock to the whole pane.
pub fn panels_main(state: &State, main: Rect) -> Rect {
    // Help over the live view docks to the bottom of the view's own region, over its steps, and
    // leaves the status line, which may name a question that waits.
    if state.live.is_some() && state.help.is_some() {
        let view = crate::layout::live::areas(state);
        return Rect {
            height: view.steps.bottom().saturating_sub(view.title.y),
            ..view.title
        };
    }
    let open = state.palette.is_some() || state.help.is_some() || state.health.is_some();
    if !(chat_input_drawn(state) && open) {
        return main;
    }
    let mut kept = main.height;
    if state.palette.is_some() {
        kept = kept.min(menu(state, main).panel.y.saturating_sub(main.y));
    }
    if state.help.is_some() {
        kept = kept.min(help(state, main).panel.y.saturating_sub(main.y));
    }
    if state.health.is_some() || kept > 0 {
        return main;
    }
    above_input(state, main)
}

/// The rows of a main pane above the Chat input: its row, where the body holds it the rounded frame
/// around it, and the pane's own bottom row under all of it.
pub fn above_input(state: &State, main: Rect) -> Rect {
    let composer = if crate::layout::chat::chat_composer_framed(state) {
        3
    } else {
        1
    };
    let edge = u16::from(main.height >= crate::layout::pane::RULED_FROM_ROWS);
    let input = composer + edge;
    Rect::new(
        main.x,
        main.y,
        main.width,
        main.height.saturating_sub(input),
    )
}

/// The command menu's layout at the state's size: the rectangle it docks into and its placed
/// panel, read from the same rectangles the frame draws, so a click and the drawn menu never
/// disagree about where the panel stands.
fn placed_menu(state: &State) -> Option<(Rect, Menu)> {
    state.palette.as_ref()?;
    let main = panels_main(state, body_rect(state));
    Some((main, menu(state, main)))
}

/// The command menu entry drawn at one screen cell, so a click picks the entry under it. The
/// menu's head, its confirm line and the cells beside the panel name none.
pub fn menu_entry_at(state: &State, column: u16, row: u16) -> Option<usize> {
    let palette = state.palette.as_ref()?;
    // On a conversation the menu rides in the list under the input, so a click reads the list's
    // own rows rather than the docked panel's.
    if let Some(list) = list_panel(state) {
        if !list.contains(Position::new(column, row)) {
            return None;
        }
        return crate::layout::slash_list::entry_at(state, usize::from(row - list.y));
    }
    let (main, placed) = placed_menu(state)?;
    let panel = placed.panel;
    if column < panel.x || column >= panel.right() || row < panel.y || row >= panel.bottom() {
        return None;
    }
    let entries = crate::state::palette_listed(state);
    let note = usize::from(entries.is_empty() && !palette.filter.is_empty());
    let first = usize::from(panel.y)
        .saturating_add(usize::from(rule_rows(main)))
        .saturating_add(placed.head)
        .saturating_add(note);
    let at = placed
        .window
        .0
        .checked_add(usize::from(row).checked_sub(first)?)?;
    (at < placed.window.1).then_some(at)
}

/// The command menu's panel at the state's size, so a click can tell the menu's own rows from the
/// page outside it.
pub fn menu_panel(state: &State) -> Option<Rect> {
    // On a conversation the menu rides in the list under the input, so the list's rows are the
    // panel a click reads; every other screen keeps the docked panel.
    if crate::layout::slash_list::rides_under_input(state) {
        return list_panel(state);
    }
    placed_menu(state).map(|(_, placed)| placed.panel)
}

/// The rectangle the command list draws under the conversation input while the menu rides there:
/// the rows between the input's lower rule and the page's two footer rows, in the body's whole
/// width, which is the width the composer draws the list in. A window too short draws no list, and
/// the empty rectangle leaves every click outside the menu, as a click beside the docked panel is.
fn list_panel(state: &State) -> Option<Rect> {
    if !crate::layout::slash_list::rides_under_input(state) {
        return None;
    }
    /// The page footer keeps its two rows at the foot, under the list.
    const FOOTER_ROWS: u16 = 2;
    let body = body_rect(state);
    let height = u16::try_from(crate::layout::slash_list::list_rows(state)).unwrap_or(u16::MAX);
    Some(Rect::new(
        body.x,
        body.bottom()
            .saturating_sub(FOOTER_ROWS)
            .saturating_sub(height),
        body.width,
        height,
    ))
}

/// Whether a screen cell stands outside the command menu's panel. A click there closes the menu
/// as Esc does, and a click inside the panel on no entry row does nothing, so the panel's edge is
/// read from the same layout `menu_entry_at` reads.
pub fn outside_menu(state: &State, column: u16, row: u16) -> bool {
    let Some(panel) = menu_panel(state) else {
        return false;
    };
    !panel.contains(Position::new(column, row))
}

/// The rows of the main pane the pane above keeps while a panel is open.
///
/// The answer panel is already taken off the rectangle the caller passes. The command menu and the
/// help panel dock to the bottom of what is left, and the help panel draws over the menu, so the
/// one that starts higher decides where the pane's own rows end. The health sheet covers the whole
/// rectangle, so the pane keeps no row while it is open.
pub fn pane(state: &State, main: Rect) -> Rect {
    // A panel docked above the Chat input leaves the pane every row, because it draws over the
    // transcript and the input keeps the bottom row.
    if panels_main(state, main) != main {
        return main;
    }
    let mut kept = main.height;
    if state.palette.is_some() {
        kept = kept.min(menu(state, main).panel.y.saturating_sub(main.y));
    }
    if state.help.is_some() {
        kept = kept.min(help(state, main).panel.y.saturating_sub(main.y));
    }
    // Health and the settings cover the page and leave its tabs, so the page keeps its rows.
    Rect::new(main.x, main.y, main.width, kept)
}

/// The help panel's rows at one width, a section name before the keys it heads and a blank row
/// between two sections.
pub fn help_rows(state: &State, width: usize) -> Vec<HelpRow> {
    let mut rows: Vec<HelpRow> = Vec::new();
    for (heading, labels) in crate::state::help_groups(state) {
        // A group the mode does not name still lists its keys, so an empty heading takes no row.
        if !heading.is_empty() {
            if !rows.is_empty() {
                rows.push(HelpRow::Gap);
            }
            rows.push(HelpRow::Section(heading.clone()));
        }
        // One key per row, its description beside it, so each key reads with what it does.
        for label in labels {
            rows.extend(
                crate::state::help_key_rows(state, &heading, label, width)
                    .into_iter()
                    .map(HelpRow::Keys),
            );
        }
    }
    rows
}

/// The entry rows the panel draws: the first one and the one past the last.
pub fn palette_window(
    selected: usize,
    scroll: usize,
    visible: usize,
    len: usize,
) -> (usize, usize) {
    let start = window_start(selected, scroll, visible).min(len);
    (start, start.saturating_add(visible).min(len))
}

/// The first entry the panel draws, moved only as far as keeps the selection in view.
pub fn window_start(selected: usize, scroll: usize, visible: usize) -> usize {
    if visible == 0 {
        return 0;
    }
    if selected < scroll {
        selected
    } else if selected >= scroll.saturating_add(visible) {
        selected.saturating_add(1).saturating_sub(visible)
    } else {
        scroll
    }
}

/// The confirm line's text: the question with what the verb does, and on a line of its own the
/// command that is sent. `name` is the bot as the screen names it, so a bot with an alias is asked
/// about by both names while its command names the id.
pub fn confirm_text(verb: Verb, bot: &BotId, name: &str) -> String {
    let (word, effect) = match verb {
        Verb::Run => ("Run", "It starts one run now"),
        Verb::Stop => ("Stop", "Its run at work ends"),
        Verb::Pause => ("Pause", "Its schedule stops until you resume it"),
        Verb::Resume => ("Resume", "Its schedule starts again"),
        Verb::Enable => ("Enable", "It may run again"),
        Verb::Disable => ("Disable", "It cannot run until you enable it"),
    };
    format!(
        "{word} {}?  {effect}\n  bots {} -- {}",
        crate::text::printable(name),
        verb.word(),
        crate::text::printable(&bot.0)
    )
}

/// The confirm line of the pass, which names how long it lasts and how often it can answer. The
/// question that gets the yes stands over it, cut to a row of `width` cells.
pub fn pass_confirm_text(name: &str, question: &str, width: usize) -> String {
    let question = crate::text::printable(question);
    let question = question.split_whitespace().collect::<Vec<_>>().join(" ");
    format!(
        "{}\nYes to this one and no questions from {} for {PASS_HOURS} h?  20 times at most",
        crate::text::clip_words(&question, width, "\u{2026}"),
        crate::text::printable(name)
    )
}

/// The confirm line the open menu waits on, a verb's or the pass's, absent while the list holds
/// the keys.
pub fn confirm_line(state: &State) -> Option<String> {
    let palette = state.palette.as_ref()?;
    if let Some(id) = palette.pass.as_ref() {
        let item = state.inbox.rows.iter().find(|item| &item.id == id)?;
        let name = crate::state::bot_name_with_id(state, &item.bot_id);
        let question = item.facts.asked.as_deref().unwrap_or(&item.question);
        // The panel's place asks for this line, so its width comes from the body it docks to.
        let width = usize::from(body_rect(state).width.saturating_sub(PANEL_MARGIN));
        return Some(pass_confirm_text(&name, question, width));
    }
    let (verb, bot) = palette.confirm.as_ref()?;
    let name = crate::state::bot_name_with_id(state, &bot.0);
    Some(confirm_text(*verb, bot, &name))
}

/// Whether the frame shows the confirm line whole, so the next key may send the verb it names.
///
/// A line the operator cannot read whole must not send, so the key handler asks this first.
pub fn palette_confirm_shown(state: &State) -> bool {
    // On a conversation the confirm question rides in the list under the input, so the guard
    // reads the list's own rows; every other screen keeps the docked panel's measure.
    if crate::layout::slash_list::rides_under_input(state) {
        return crate::layout::slash_list::confirm_shown(state);
    }
    state
        .palette
        .as_ref()
        .is_some_and(crate::state::Palette::confirming)
        && menu(state, panels_main(state, body_rect(state))).confirm
}

/// The confirm line a frame of this state draws whole, absent where it draws none. A window too
/// small for the screen draws only the words that ask for a larger one.
pub fn confirm_frame(state: &State) -> Option<ConfirmLine> {
    if state.too_small() || !palette_confirm_shown(state) {
        return None;
    }
    let palette = state.palette.as_ref()?;
    Some(ConfirmLine {
        pass: palette.pass.clone(),
        verb: palette.confirm.clone(),
        words: confirm_line(state)?,
    })
}

/// Whether the last frame drew the very line that stands now, so a yes to it may go.
pub fn confirm_was_drawn(state: &State) -> bool {
    let drawn = state.palette.as_ref().and_then(|menu| menu.drawn.as_ref());
    drawn.is_some_and(|line| confirm_frame(state).as_ref() == Some(line))
}

/// The entry rows the palette panel draws at the state's size: the body less the two borders, the filter line and the blank row under it.
pub fn palette_visible(state: &State) -> usize {
    state.body_rows().saturating_sub(4)
}

/// The text rows the help panel draws at the state's size, the body less its two borders.
pub fn help_visible(state: &State) -> usize {
    if state.live.is_some() {
        return under_rule(panels_main(state, body_rect(state)));
    }
    state.body_rows().saturating_sub(2)
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{InboxItem, KeptTree, RunDetail, RunExit, SinceApproval};
    use crate::state::{pass_offer, Health, Help as HelpState, Palette, RunRead, Size};

    /// The bot every landed case names, so the menu lists the verbs that act on it.
    const BOT: &str = "digest";

    /// The rectangle a frame's body band occupies, two rows under the frame's own top.
    fn main(width: u16, height: u16) -> Rect {
        Rect::new(0, 2, width, height)
    }

    /// A state with the command menu open on the given filter.
    fn menu_state(filter: &str) -> State {
        State {
            palette: Some(Palette {
                filter: filter.to_string(),
                ..Palette::default()
            }),
            ..State::default()
        }
    }

    /// A state whose page shows one bot, so the menu lists every verb that acts on it.
    fn landed_state(filter: &str, selected: usize) -> State {
        let mut state = menu_state(filter);
        state.chat_view.bot = Some(BotId(BOT.to_string()));
        if let Some(palette) = state.palette.as_mut() {
            palette.selected = selected;
        }
        state
    }

    /// The words of one help row, so a case reads as the panel's own text.
    fn text(row: &HelpRow) -> String {
        match row {
            HelpRow::Gap => String::new(),
            HelpRow::Section(name) | HelpRow::Keys(name) => name.clone(),
        }
    }

    /// The menu docks to the bottom of the pane under one rule and takes the rows its head and its
    /// one entry ask for, so the pane above it keeps the rest.
    #[test]
    fn menu_docks_under_one_rule_as_tall_as_its_content() {
        let state = menu_state("");
        let placed = menu(&state, main(80, 19));
        // The head is four rows and the menu names seven commands with no bot shown: bots, health,
        // help, permissions, settings, refresh and the ask. A 19-row pane spares
        // no blank row under them.
        assert_eq!(placed.panel, Rect::new(1, 9, 78, 12));
        assert_eq!(placed.window, (0, 7));
        assert!(!placed.confirm);
        assert_eq!(pane(&state, main(80, 19)), Rect::new(0, 2, 80, 7));
    }

    /// A pane of twenty rows or more also spares the blank row under the menu's content, so the
    /// rule and the words never sit against the pane's own last rows.
    #[test]
    fn menu_takes_the_blank_row_a_tall_pane_spares() {
        let placed = menu(&menu_state(""), main(80, 35));
        assert_eq!(placed.panel, Rect::new(1, 24, 78, 13));
    }

    /// The menu pages its entries with the window the selection keeps, and it is never taller than
    /// the pane it docks to.
    #[test]
    fn menu_pages_its_entries_when_they_do_not_fit() {
        let state = landed_state("", 4);
        let placed = menu(&state, main(80, 8));
        // The last row is the chosen entry's command, so two entries stand above it.
        assert!(placed.command);
        assert_eq!(placed.window, (3, 5));
        assert_eq!(placed.panel, Rect::new(1, 2, 78, 8));
        let top = landed_state("", 0);
        assert_eq!(menu(&top, main(80, 8)).window, (0, 2));
    }

    /// The confirm line takes its rows before the entries, and a pane that cannot hold it whole
    /// leaves it out rather than cut it.
    #[test]
    fn menu_keeps_the_rows_its_confirm_line_asks_for() {
        let mut state = landed_state("", 0);
        if let Some(palette) = state.palette.as_mut() {
            palette.confirm = Some((Verb::Run, BotId(BOT.to_string())));
        }
        let placed = menu(&state, main(80, 35));
        assert!(placed.confirm);
        assert_eq!(placed.window, (0, 19));
        // In a low pane the entries go first, then the blank rows of the head and then the filter.
        for (rows, head) in [(7, 4), (4, 2), (3, 1)] {
            let low = menu(&state, main(80, rows));
            assert!(low.confirm && !low.taller, "{rows}: {low:?}");
            assert_eq!((low.head, low.window), (head, (0, 0)), "{rows}");
        }
        // Without room for the line the panel asks for more, and the keys read that as nothing to
        // send.
        let floor = menu(&state, main(80, 2));
        assert!(!floor.confirm && floor.taller);
        assert_eq!(floor.window, (0, 0));
    }

    /// A menu with no palette open takes no row, so a caller that draws anyway draws nothing.
    #[test]
    fn menu_keeps_no_row_while_it_is_closed() {
        let placed = menu(&State::default(), main(80, 19));
        assert_eq!(placed.panel.width, 0);
        assert_eq!(pane(&State::default(), main(80, 19)).height, 19);
    }

    /// The help panel docks under one rule, names each section and leaves one blank row between
    /// two of them.
    #[test]
    fn help_docks_under_one_rule_and_spaces_its_sections() {
        let state = State {
            help: Some(HelpState::default()),
            ..State::default()
        };
        let placed = help(&state, main(80, 120));
        let names: Vec<String> = placed
            .rows
            .iter()
            .filter(|row| matches!(row, HelpRow::Section(_)))
            .map(text)
            .collect();
        assert_eq!(names.last().map(String::as_str), Some("Command menu"));
        let at = placed
            .rows
            .iter()
            .rposition(|row| matches!(row, HelpRow::Section(_)))
            .expect("the key list names a section");
        assert_eq!(placed.rows.get(at - 1), Some(&HelpRow::Gap));
        assert_eq!(placed.room, placed.rows.len());
        assert!(placed.panel.y > main(80, 120).y);
        assert_eq!(pane(&state, main(80, 120)).bottom(), placed.panel.y);
    }

    /// The window moves only when the selection would leave it.
    #[test]
    fn window_start_keeps_the_selection_visible() {
        assert_eq!(window_start(0, 0, 4), 0);
        assert_eq!(window_start(5, 0, 4), 2);
        assert_eq!(window_start(1, 3, 4), 1);
        assert_eq!(window_start(3, 0, 4), 0);
        assert_eq!(window_start(7, 1, 0), 0);
    }

    /// A window never starts past the list it draws, so a scrolled list still shows its last
    /// entries rather than an empty panel.
    #[test]
    fn palette_window_clamps_its_start_to_the_list() {
        assert_eq!(palette_window(9, 9, 3, 5), (5, 5));
        assert_eq!(palette_window(4, 0, 3, 5), (2, 5));
    }

    /// Every value of the run page reads whole at a narrow and a wide
    /// width: no row is wider than the page and no character of a value is lost.
    #[test]
    fn no_value_is_cut() {
        let folder = "/Users/ada/state/system-skilled-bots/runs/github.com_2facme_2fweb-platform/nightly-dependency-audit/20261222T020004Z-5e1a8b39";
        let answer = "Drafted the release notes and committed them. The push was rejected because main moved.";
        let branch = "bots/nightly-dependency-audit-5e1a8b39-release-notes-for-the-next-version";
        let detail = RunDetail {
            run_id: "20261222T020004Z-5e1a8b39".to_string(),
            source: "schedule".to_string(),
            exit: RunExit {
                reason: "a-reason-code-nobody-has-written-words-for-yet".to_string(),
                class: Some("environment".to_string()),
                detail: Some("the remote branch moved while the run worked on it".to_string()),
                refusal: None,
            },
            answer: Some(answer.to_string()),
            worktree: Some(KeptTree {
                path: "/Users/ada/code/web-platform/.worktrees/bots/nightly".to_string(),
                branch: Some(branch.to_string()),
                kept_reason: None,
                diff_stat: Some("2 files changed, 14 insertions(+), 3 deletions(-)".to_string()),
            }),
            run_folder: folder.to_string(),
            duration_minutes: Some(30.0),
            cost_usd: Some(0.0123),
            since_approval: Some(SinceApproval {
                approved_at: "2026-11-25T20:00:00.000Z".to_string(),
                done: 2,
                failed: 1,
            }),
            ..RunDetail::default()
        };
        let squeeze = |text: &str| text.split_whitespace().collect::<String>();
        for cols in [40u16, 80] {
            let state = State {
                size: Size { cols, rows: 24 },
                health: Some(Health {
                    run: Some(RunRead {
                        run_id: detail.run_id.clone(),
                        detail: Some(detail.clone()),
                        error: None,
                    }),
                    ..Health::default()
                }),
                ..State::default()
            };
            let width = usize::from(cols) - 2;
            let rows = health_page_rows(&state, width);
            let mut said = String::new();
            for row in &rows {
                let HealthRow::Page { lead, parts } = row else {
                    continue;
                };
                let words: String = parts.iter().map(|(text, _)| text.as_str()).collect();
                let used = lead.column() + UnicodeWidthStr::width(words.as_str());
                assert!(used <= width, "{cols}: {row:?} takes {used} of {width}");
                said.push_str(&squeeze(&words));
            }
            for value in [
                answer,
                branch,
                folder,
                "a-reason-code-nobody-has-written-words-for-yet",
                "environment",
                "2 files changed, 14 lines added, 3 lines removed",
                "the remote branch moved while the run worked on it",
                "30m",
                "2 of 3 runs done since approval",
            ] {
                assert!(
                    said.contains(&squeeze(value)),
                    "{cols}: lost {value:?} in {rows:#?}"
                );
            }
        }
    }

    /// The pass is offered on an open yes or no question and never on one of a kind that always
    /// asks, and its confirm line says how often it can answer.
    #[test]
    fn the_pass_is_offered_only_where_a_yes_could_be_given() {
        let item = InboxItem {
            id: crate::ids::ItemId("q1".to_string()),
            bot_id: "digest".to_string(),
            state: crate::model::ItemState::Open,
            facts: crate::model::QuestionFacts {
                asks: Some("approval".to_string()),
                ..crate::model::QuestionFacts::default()
            },
            ..InboxItem::default()
        };
        let mut state = State::default();
        state.chat_view.bot = Some(BotId("digest".to_string()));
        state.inbox.rows = vec![item];
        let offered = |state: &State| pass_offer(state).map(|item| item.id.0.clone());
        assert_eq!(offered(&state), None, "nobody read it yet");
        let read = |state: &mut State| {
            let facts = state.card_facts(&state.inbox.rows[0]);
            state.overlay_view.read_whole = vec![facts];
        };
        read(&mut state);
        assert_eq!(offered(&state), Some("q1".to_string()));
        state.inbox.rows[0].facts.asked = Some("Something else?".to_string());
        assert_eq!(offered(&state), None, "another text was never read");
        state.inbox.rows[0].facts.clash = Some(crate::model::Clash::default());
        read(&mut state);
        assert_eq!(offered(&state), None, "the command is not what was asked");
        state.inbox.rows[0].facts.clash = None;
        state.inbox.rows[0].facts.command_kinds = Some(vec!["deploy".to_string()]);
        read(&mut state);
        assert_eq!(offered(&state), None);
        let line = pass_confirm_text("digest", "Delete every old\nbuild folder?", 20);
        assert!(line.starts_with("Delete every\u{2026}\n"), "{line}");
        assert!(line.ends_with("for 1 h?  20 times at most"));
    }
}
