// ───────────────────────────────────────────────────────────────────
// MODULE: Palette Layout
// ───────────────────────────────────────────────────────────────────

//! Where the command menu, the help panel and the health page sit in the main pane: the rows each
//! of them draws, the entry and key windows they page through and the rows the pane above them
//! keeps. The menu and the help panel dock to the bottom under their rule; the health sheet covers
//! the whole pane.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use unicode_width::UnicodeWidthStr;

use crate::ids::BotId;
use crate::layout::frame::body_rect;
use crate::layout::overlay::{dock, rule_rows};
use crate::model::StandingGrant;
use crate::state::{Command, FieldInk, HealthRow, State, Verb};
use crate::style::metrics::{PANEL_MARGIN, RULED_SIDEBAR_FROM};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The rows the command menu's head takes above its entries: the title line, the blank row under
/// it, the filter line and the blank row under that.
const MENU_HEAD_ROWS: usize = 4;

/// The rows the menu leaves blank between its entries and its confirm line.
const CONFIRM_GAP: usize = 1;

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// The health page at one main pane: the rectangle it draws in, its rows wrapped to the panel's
/// width, and the rows the sheet has under its title.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HealthPage {
    /// The panel's own rectangle, its rule on the first row and its title on the next.
    pub panel: Rect,
    /// Every row under the title, in draw order, each one cell row tall.
    pub rows: Vec<HealthRow>,
    /// The rows the sheet has under its title, which its rows scroll through.
    pub room: usize,
}

/// The command menu at one main pane: the rectangle it draws in, the entries it reaches and
/// whether its confirm line stands under them.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Menu {
    /// The panel's own rectangle, its rule on the first row and its text from the first column.
    pub panel: Rect,
    /// The first entry and the one past the last entry the panel draws.
    pub window: (usize, usize),
    /// Whether the confirm line is drawn whole under the entries.
    pub confirm: bool,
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
/// whole must not send, and a line the pane cannot hold is left out rather than cut.
pub fn menu(state: &State, main: Rect) -> Menu {
    let Some(palette) = state.palette.as_ref() else {
        return Menu {
            panel: Rect::new(main.x, main.bottom(), 0, 0),
            window: (0, 0),
            confirm: false,
            command: false,
        };
    };
    let entries = crate::state::palette_listed(state);
    // A filter that matches nothing says so on a row of its own, so the head is one row longer.
    let note = usize::from(entries.is_empty() && !palette.filter.is_empty());
    let room = under_rule(main);
    let width = usize::from(main.width.saturating_sub(PANEL_MARGIN));
    let wanted = match confirm_line(state, true) {
        Some(line) => CONFIRM_GAP.saturating_add(crate::text::wrap(&line, width.max(1)).len()),
        None => 0,
    };
    let confirm = match MENU_HEAD_ROWS.saturating_add(note).saturating_add(wanted) <= room {
        true => wanted,
        false => 0,
    };
    let spare = room.saturating_sub(MENU_HEAD_ROWS.saturating_add(note).saturating_add(confirm));
    // The row is kept for a whole list that sends any command, so the menu holds its height while
    // the selection moves. A confirm line names the command itself, and one entry outranks it.
    let command = confirm == 0
        && spare > 1
        && entries.iter().any(|entry| {
            matches!(
                entry.command,
                Command::Verb(_) | Command::Revoke(_) | Command::RunDetail(_)
            )
        });
    let capacity = spare.saturating_sub(usize::from(command));
    let window = palette_window(palette.selected, palette.scroll, capacity, entries.len());
    let content = MENU_HEAD_ROWS
        .saturating_add(note)
        .saturating_add(window.1.saturating_sub(window.0))
        .saturating_add(confirm)
        .saturating_add(usize::from(command));
    Menu {
        panel: dock(main, u16::try_from(content).unwrap_or(u16::MAX)).1,
        window,
        confirm: confirm > 0,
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

/// The health page at one main pane.
///
/// The sheet covers the whole of the main pane, so nothing of the page under it shows below a
/// short sheet: its rule on the first row, its title under that and its rows under the title,
/// the rows left over blank on the raised surface. A sheet with more rows than fit pages through
/// the state's own health scroll, its title kept.
pub fn health(state: &State, main: Rect) -> HealthPage {
    let rows = health_page_rows(state, usize::from(main.width.saturating_sub(PANEL_MARGIN)));
    // A panel asking for the pane's own rows keeps none above it, so the sheet stands one column
    // in from each side and covers the pane from its first row to its last.
    let (_, panel) = dock(main, main.height);
    let room = if state.run_sheet() {
        // The run detail sheet holds its title above a rule and leaves its foot for the bottom rule.
        let edges = 1usize + 2 * usize::from(rule_rows(main));
        usize::from(main.height).saturating_sub(edges)
    } else {
        under_rule(main).saturating_sub(1)
    };
    HealthPage { panel, rows, room }
}

/// A string with control characters replaced as the sheet prints them.
fn printable_text(text: &str) -> String {
    crate::text::printable(text)
}

/// One value's rows at one width, so no value is cut: a value too long for its row goes on under
/// its own column. Where `stacked`, the label stands on a row of its own and the value under it,
/// because a narrow sheet has no room for two columns.
fn field_rows(
    label: &str,
    value: &str,
    ink: FieldInk,
    width: usize,
    stacked: bool,
) -> Vec<HealthRow> {
    let field = |label: String, value: String| HealthRow::Field { label, value, ink };
    // A field draws two columns in, and a stacked value three further.
    let under = " ".repeat(3);
    let (mut rows, indent) = if stacked {
        let name = label.trim_end();
        let head = (!name.is_empty()).then(|| field(name.to_string(), String::new()));
        (head.into_iter().collect::<Vec<_>>(), under)
    } else {
        (Vec::new(), " ".repeat(UnicodeWidthStr::width(label)))
    };
    let room = width.saturating_sub(2 + indent.len()).max(1);
    for (at, line) in crate::text::wrap(value, room).into_iter().enumerate() {
        let label = if at == 0 && !stacked {
            label.to_string()
        } else {
            indent.clone()
        };
        rows.push(field(label, line));
    }
    rows
}

/// The health page's rows at one width, each detail indented under its bot and each one wrapped
/// to a cell row, so the scroll counts the rows the panel draws and no value is cut.
pub fn health_page_rows(state: &State, width: usize) -> Vec<HealthRow> {
    let width = width.max(1);
    let mut rows: Vec<HealthRow> = Vec::new();
    let wrapped = |text: &str, indent: usize| -> Vec<String> {
        let pad = " ".repeat(indent);
        crate::text::wrap(text, width.saturating_sub(indent).max(1))
            .into_iter()
            .map(|line| format!("{pad}{line}"))
            .collect()
    };
    let source = match state.health.as_ref() {
        Some(crate::state::Health {
            run: Some(read), ..
        }) => crate::state::run_rows(state, read),
        Some(open) if open.settings => crate::state::settings_rows(state),
        _ => crate::state::health_rows(state),
    };
    let stacked = state.size.cols < RULED_SIDEBAR_FROM;
    for row in source {
        match row {
            // A bot drawn without a state word reads as its name alone, so a wrapped heading
            // keeps the heading's weight on each row.
            HealthRow::Bot { name, state } => {
                let full = format!("{name} \u{b7} {state}");
                if state.is_empty() || UnicodeWidthStr::width(full.as_str()) <= width {
                    rows.push(HealthRow::Bot { name, state });
                } else {
                    rows.extend(crate::text::wrap(&full, width).into_iter().map(|line| {
                        HealthRow::Bot {
                            name: line,
                            state: String::new(),
                        }
                    }));
                }
            }
            HealthRow::Field { label, value, ink } => {
                rows.extend(field_rows(&label, &value, ink, width, stacked));
            }
            HealthRow::Consequence(text) => rows.extend(
                crate::text::wrap(&text, width.saturating_sub(2).max(1))
                    .into_iter()
                    .map(HealthRow::Consequence),
            ),
            HealthRow::Step { ok, text } => {
                // The words start five columns in, after the glyph.
                let mut lines =
                    crate::text::wrap(&text, width.saturating_sub(5).max(1)).into_iter();
                if let Some(text) = lines.next() {
                    rows.push(HealthRow::Step { ok, text });
                }
                let ink = if ok {
                    FieldInk::Primary
                } else {
                    FieldInk::Failed
                };
                rows.extend(lines.map(|value| HealthRow::Field {
                    label: " ".repeat(3),
                    value,
                    ink,
                }));
            }
            HealthRow::Diagnosis { ok, reason } => {
                // The reason starts after the glyph, the outcome word and four spaces.
                let chip = if ok { 10 } else { 12 };
                let mut lines =
                    crate::text::wrap(&reason, width.saturating_sub(chip).max(1)).into_iter();
                if let Some(reason) = lines.next() {
                    rows.push(HealthRow::Diagnosis { ok, reason });
                }
                rows.extend(lines.map(|value| HealthRow::Field {
                    label: " ".repeat(chip - 2),
                    value,
                    ink: FieldInk::Primary,
                }));
            }
            HealthRow::Detail(text) => {
                rows.extend(wrapped(&text, 2).into_iter().map(HealthRow::Detail));
            }
            // The command sits deeper than the details, so it reads as the thing to copy.
            HealthRow::Fix(text) => rows.extend(wrapped(&text, 4).into_iter().map(HealthRow::Fix)),
            HealthRow::Listener(text) => {
                rows.extend(wrapped(&text, 0).into_iter().map(HealthRow::Listener));
            }
            HealthRow::Note(text) => {
                rows.extend(wrapped(&text, 0).into_iter().map(HealthRow::Note))
            }
            HealthRow::Setting { name, value } => {
                let full = format!("{name} \u{b7} {value}");
                if UnicodeWidthStr::width(full.as_str()) <= width {
                    rows.push(HealthRow::Setting { name, value });
                } else {
                    rows.extend(
                        crate::text::wrap(&printable_text(&full), width)
                            .into_iter()
                            .map(HealthRow::Detail),
                    );
                }
            }
            // The facts share a row while they fit and go on to the next one, and a stacked
            // sheet gives each one its label and value rows.
            HealthRow::Facts(pairs) => {
                let fits = |kept: &[(String, String)]| -> bool {
                    let text: String = kept
                        .iter()
                        .map(|(label, value)| format!("{label}   {value}"))
                        .collect::<Vec<_>>()
                        .join("       ");
                    UnicodeWidthStr::width(format!("  {text}").as_str()) <= width
                };
                let mut kept: Vec<(String, String)> = Vec::new();
                for pair in pairs {
                    if !stacked {
                        kept.push(pair.clone());
                        if fits(&kept) {
                            continue;
                        }
                        kept.pop();
                        if !kept.is_empty() {
                            rows.push(HealthRow::Facts(std::mem::take(&mut kept)));
                        }
                        if fits(std::slice::from_ref(&pair)) {
                            kept.push(pair);
                            continue;
                        }
                    }
                    let (label, value) = pair;
                    let label = format!("{label}   ");
                    rows.extend(field_rows(
                        &label,
                        &value,
                        FieldInk::Primary,
                        width,
                        stacked,
                    ));
                }
                if !kept.is_empty() {
                    rows.push(HealthRow::Facts(kept));
                }
            }
            other => rows.push(other),
        }
    }
    rows
}

/// Whether the Chat pane draws its input, so a panel that would cover it docks above it instead.
pub fn chat_input_drawn(state: &State) -> bool {
    state.chat_view.bot.is_some() && !state.list_shown()
}

/// The rectangle the command menu, help and the health page dock into at one main pane.
///
/// On the page a body too short to keep the input under the menu or the help panel gives them the
/// rows above the input instead, so they take only the rows left, page their content there and
/// never cover the input. The health sheet covers the whole of this rectangle, the input's rows
/// included, so it never gives the input its rows back. Elsewhere, and on a body that keeps the
/// input, they dock to the whole pane.
pub fn panels_main(state: &State, main: Rect) -> Rect {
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

/// The command menu entry drawn at one screen cell, so a click picks the entry under it. The
/// menu's head, its confirm line and the cells beside the panel name none.
pub fn menu_entry_at(state: &State, column: u16, row: u16) -> Option<usize> {
    let palette = state.palette.as_ref()?;
    let main = panels_main(state, body_rect(state));
    let placed = menu(state, main);
    let panel = placed.panel;
    if column < panel.x || column >= panel.right() || row < panel.y || row >= panel.bottom() {
        return None;
    }
    let entries = crate::state::palette_listed(state);
    let note = usize::from(entries.is_empty() && !palette.filter.is_empty());
    let first = usize::from(panel.y)
        .saturating_add(usize::from(rule_rows(main)))
        .saturating_add(MENU_HEAD_ROWS)
        .saturating_add(note);
    let at = placed
        .window
        .0
        .checked_add(usize::from(row).checked_sub(first)?)?;
    (at < placed.window.1).then_some(at)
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
    if state.health.is_some() {
        kept = kept.min(health(state, main).panel.y.saturating_sub(main.y));
    }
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
            rows.push(HelpRow::Section(heading));
        }
        // One key per row, its description beside it, so each key reads with what it does.
        for label in labels {
            rows.extend(
                crate::state::help_key_rows(state, label, width)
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

/// The confirm line's text, with the menu's label when the menu draws it. `name` is the bot as the
/// screen names it: a bot with an alias reads `to <alias> (<id>)`, so the write names both, and a
/// bot without one reads as the command it sends, `-- <id>`.
pub fn confirm_text(verb: Verb, bot: &BotId, name: &str, labelled: bool) -> String {
    let line = if name == bot.0 {
        format!(
            "Send bots {} -- {}? Nothing is sent before Enter or y.",
            verb.word(),
            crate::text::printable(&bot.0)
        )
    } else {
        format!(
            "Send bots {} to {}? Nothing is sent before Enter or y.",
            verb.word(),
            crate::text::printable(name)
        )
    };
    if labelled {
        format!("confirm  {line}")
    } else {
        line
    }
}

/// The revoke confirm line's text, with the menu's label when the menu draws it. `name` is the
/// grant's bot as the screen names it.
pub fn revoke_text(grant: &StandingGrant, name: &str, labelled: bool) -> String {
    let line = crate::text::printable(&format!(
        "Revoke grant {}, which lets {name} {} without asking? Nothing is revoked before Enter or y.",
        grant.grant_id, grant.kind
    ));
    if labelled {
        format!("confirm  {line}")
    } else {
        line
    }
}

/// The confirm line the open menu waits on, a verb's or a revoke's, absent while the list holds
/// the keys.
pub fn confirm_line(state: &State, labelled: bool) -> Option<String> {
    let palette = state.palette.as_ref()?;
    if let Some(grant) = palette.revoke.as_ref() {
        let name = crate::state::bot_name_with_id(state, &grant.bot_id);
        return Some(revoke_text(grant, &name, labelled));
    }
    let (verb, bot) = palette.confirm.as_ref()?;
    let name = crate::state::bot_name_with_id(state, &bot.0);
    Some(confirm_text(*verb, bot, &name, labelled))
}

/// The view the lone confirm line draws into: the body and the two rows under it.
pub fn confirm_view(body: Rect) -> Rect {
    Rect::new(body.x, body.y, body.width, body.height.saturating_add(2))
}

/// Whether the frame shows the confirm line whole, so the next key may send the verb it names.
///
/// A line the operator cannot read whole must not send, so the key handler asks this first.
pub fn palette_confirm_shown(state: &State) -> bool {
    state
        .palette
        .as_ref()
        .is_some_and(crate::state::Palette::confirming)
        && menu(state, panels_main(state, body_rect(state))).confirm
}

/// The entry rows the palette panel draws at the state's size: the body less the two borders, the filter line and the blank row under it.
pub fn palette_visible(state: &State) -> usize {
    state.body_rows().saturating_sub(4)
}

/// The text rows the help panel draws at the state's size, the body less its two borders.
pub fn help_visible(state: &State) -> usize {
    state.body_rows().saturating_sub(2)
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{KeptTree, RunDetail, RunExit, SinceApproval};
    use crate::state::{Health, Help as HelpState, Palette, RunRead, Size};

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
        // The head is four rows and the menu names six commands with no bot shown: health,
        // settings, the three filters and the ask. A 19-row pane spares no blank row under them.
        assert_eq!(placed.panel, Rect::new(1, 10, 78, 11));
        assert_eq!(placed.window, (0, 6));
        assert!(!placed.confirm);
        assert_eq!(pane(&state, main(80, 19)), Rect::new(0, 2, 80, 8));
    }

    /// A pane of twenty rows or more also spares the blank row under the menu's content, so the
    /// rule and the words never sit against the pane's own last rows.
    #[test]
    fn menu_takes_the_blank_row_a_tall_pane_spares() {
        let placed = menu(&menu_state(""), main(80, 35));
        assert_eq!(placed.panel, Rect::new(1, 25, 78, 12));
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
        assert_eq!(placed.window, (0, 14));
        // A five-row pane holds the head and its rule alone, so the line is left out and the keys
        // read that as nothing to send.
        let floor = menu(&state, main(80, 5));
        assert!(!floor.confirm);
        assert_eq!(floor.window, (0, 1));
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
        let placed = help(&state, main(80, 100));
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
        assert!(placed.panel.y > main(80, 100).y);
        assert_eq!(pane(&state, main(80, 100)).bottom(), placed.panel.y);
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

    /// Every value of the run sheet and the health page reads whole at a narrow and a wide
    /// width: no row is wider than the sheet and no character of a value is lost.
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
                let (used, words) = match row {
                    HealthRow::Field { label, value, .. } => {
                        (2 + label.len() + value.len(), value.clone())
                    }
                    HealthRow::Step { text, .. } => (5 + text.len(), text.clone()),
                    HealthRow::Consequence(text) => (2 + text.len(), text.clone()),
                    HealthRow::Diagnosis { ok, reason } => {
                        let chip = if *ok { 10 } else { 12 };
                        (chip + reason.len(), reason.clone())
                    }
                    HealthRow::Facts(pairs) => {
                        let text: Vec<String> = pairs
                            .iter()
                            .map(|(label, value)| format!("{label}   {value}"))
                            .collect();
                        (2 + text.join("       ").len(), text.join(" "))
                    }
                    _ => (0, String::new()),
                };
                assert!(used <= width, "{cols}: {row:?} takes {used} of {width}");
                said.push_str(&squeeze(&words));
            }
            for value in [
                answer,
                branch,
                folder,
                "a-reason-code-nobody-has-written-words-for-yet(environment)",
                "2 files changed, 14 insertions(+), 3 deletions(-)",
                "the remote branch moved while the run worked on it",
                "30.0 min",
                "$0.0123",
                "2 of 3 runs done",
            ] {
                assert!(
                    said.contains(&squeeze(value)),
                    "{cols}: lost {value:?} in {rows:#?}"
                );
            }
            let label_alone = rows.iter().any(|row| {
                matches!(row, HealthRow::Field { label, value, .. } if label == "Evidence" && value.is_empty())
            });
            assert_eq!(label_alone, cols < 60, "{cols}: {rows:#?}");
        }
    }
}
