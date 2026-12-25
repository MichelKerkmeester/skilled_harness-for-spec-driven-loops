// ───────────────────────────────────────────────────────────────────
// MODULE: Help
// ───────────────────────────────────────────────────────────────────

//! The help panel's data, groups and lines.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use unicode_width::UnicodeWidthStr;

use crate::keys::{self, Action, Cond, Context, FooterLine, Key, KeyMatch};
use crate::style::metrics::{
    HELP_CELL, HELP_DESCRIPTION_MIN, PANEL_MARGIN, PANEL_MAX_COLS, PANEL_PADDING,
};
use crate::text::wrap;

use super::{cond_with, help_stack, State};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// The help panel's scroll, the first text row it draws.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Help {
    /// The first text row the panel draws.
    pub scroll: usize,
}

// ───────────────────────────────────────────────────────────────────
// 3. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The keys a person needs first, each with plain words. They head the panel ahead of the whole
/// list, so no one has to read the list to work the app.
const BASICS: [(&str, &str); 9] = [
    ("\u{2191}\u{2193}  Enter", "Pick a bot and open it"),
    ("Enter", "Send your message"),
    ("Ctrl+N", "Go to the next question"),
    ("Ctrl+T", "Read each step of this bot"),
    ("Tab", "Go between the bots and the page"),
    ("Ctrl+C", "Stop this bot. Enter says yes"),
    ("Ctrl+D", "Twice: leave the app, every run goes on"),
    ("/", "Everything else, by name"),
    ("Esc", "Go back one step"),
];

/// The columns a basic key takes before its words.
const BASIC_CELL: usize = 13;

/// Below this many columns a basic key stands above its words.
const BASICS_STACK_BELOW: u16 = 46;

/// The group of the keys that act where the panel was opened.
const HERE: &str = "All keys here";
/// The group of the bots list, drawn while another zone holds the keys.
const LIST: &str = "The bots list";
/// The group of the page, drawn while another zone holds the keys.
const PAGE: &str = "The page";
/// The group of the message box.
const TYPING: &str = "Typing a message";
/// The group of an open question.
const ANSWERING: &str = "Answering a question card";
/// The group of the mouse, which holds no key row.
const MOUSE: &str = "Mouse";
/// The group of the command menu.
const MENU: &str = "Command menu";

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The contexts and the facts one group reads its keys from. The listing and the descriptions both
/// read them, since one label can name keys that do different things: `↑↓ Move` picks a bot in the
/// list and an answer on a card.
fn group_scope(state: &State, heading: &str) -> (Vec<Context>, Vec<Cond>) {
    let here = cond_with(state, false);
    match heading {
        LIST => (vec![Context::Panel], vec![here]),
        PAGE => (vec![Context::Page], vec![here]),
        // The backslash before Enter is one way to type a line feed, so the group names it
        // wherever the caret stands.
        TYPING => {
            let typing = Cond {
                typing: true,
                after_backslash: true,
                ..Cond::default()
            };
            (vec![Context::Composer], vec![typing])
        }
        ANSWERING => (vec![Context::Card, Context::Overlay], vec![Cond::default()]),
        MENU => {
            let confirming = Cond {
                confirming: true,
                ..Cond::default()
            };
            (vec![Context::Palette], vec![Cond::default(), confirming])
        }
        _ => (help_stack(state), vec![here]),
    }
}

/// What a key does in the group it stands in.
fn group_description(state: &State, heading: &str, label: &str) -> &'static str {
    let (stack, facts) = group_scope(state, heading);
    let bound = facts
        .iter()
        .find(|cond| help_labels(&stack, &[**cond]).contains(&label))
        .or(facts.first());
    bound.map_or("", |cond| keys::description_in(label, &stack, cond))
}

/// The labels one help group lists: the rows a stack and a set of facts bind, one footer line at a time, each label once.
pub(super) fn help_labels(stack: &[Context], facts: &[Cond]) -> Vec<&'static str> {
    let mut labels: Vec<&'static str> = Vec::new();
    for line in [FooterLine::One, FooterLine::Two, FooterLine::Help] {
        for cond in facts {
            for row in keys::rows() {
                if row.line != line || !stack.contains(&row.context) || !keys::row_holds(row, cond)
                {
                    continue;
                }
                // A letter that is text here runs nothing, whatever a later row binds it to.
                let text = match &row.key {
                    KeyMatch::Exact(key @ Key::Char(_)) => {
                        matches!(keys::resolve(stack, key, cond), Some(Action::TypeChar(_)))
                    }
                    _ => false,
                };
                if text || labels.contains(&row.label) {
                    continue;
                }
                labels.push(row.label);
            }
        }
    }
    labels
}

/// The groups the help panel lists, the context it was opened from first and then the modes that context draws beside it.
pub fn help_groups(state: &State) -> Vec<(String, Vec<&'static str>)> {
    let stack = help_stack(state);
    let listed = |heading: &str| {
        let (contexts, facts) = group_scope(state, heading);
        help_labels(&contexts, &facts)
    };
    let mut groups: Vec<(String, Vec<&'static str>)> = vec![
        ("Help".to_string(), BASICS.map(|(key, _)| key).to_vec()),
        (HERE.to_string(), listed(HERE)),
    ];
    // The ways out of the screen are named once, in the first group, so the groups below leave them out.
    let exits = [
        "Ctrl+D Exit",
        "Ctrl+D Leave",
        "Ctrl+L Redraw",
        "Ctrl+Z Suspend",
    ];
    let without_exits = |heading: &str| -> (String, Vec<&'static str>) {
        let labels = listed(heading)
            .into_iter()
            .filter(|label| !exits.contains(label))
            .collect();
        (heading.to_string(), labels)
    };
    // The zone that does not hold the keys gets a group of its own, so help names the keys Tab
    // reaches as well as the ones that act here.
    for (heading, zone) in [(LIST, Context::Panel), (PAGE, Context::Page)] {
        if !stack.contains(&zone) {
            groups.push(without_exits(heading));
        }
    }
    if !stack.contains(&Context::Composer) {
        groups.push(without_exits(TYPING));
    }
    // A question card answers in place on the page, so its keys are named while one waits.
    if !stack.contains(&Context::Card) && !crate::state::waiting_items(state).is_empty() {
        groups.push(without_exits(ANSWERING));
    }
    // The wheel and the click bind only while the mouse is captured, so help names them only
    // then, with the key that still selects text past the capture.
    if state.mouse {
        let mut labels = keys::MOUSE_LABELS.to_vec();
        labels.push(keys::OPEN_LINK_LABEL);
        labels.push(state.select.label());
        groups.push((MOUSE.to_string(), labels));
    }
    groups.push(without_exits(MENU));
    // `/` and `Ctrl+P` open the same menu, so a group that has both names it once.
    for (_, labels) in &mut groups {
        if labels.contains(&"/ Commands") {
            labels.retain(|label| *label != "Ctrl+P Commands");
        }
    }
    groups
}

/// The help panel's text rows at its inner width, a heading row before the keys each group lists and
/// one row or more per key with its description.
pub fn help_lines(state: &State) -> Vec<String> {
    // The panel is the command menu's rectangle, less its two borders and its one padding column on each side.
    let width = usize::from(state.size.cols)
        .saturating_sub(usize::from(PANEL_MARGIN))
        .min(usize::from(PANEL_MAX_COLS))
        .saturating_sub(2 + 2 * usize::from(PANEL_PADDING));
    let mut rows: Vec<String> = Vec::new();
    for (heading, labels) in help_groups(state) {
        if !heading.is_empty() {
            rows.push(heading.clone());
        }
        for label in labels {
            rows.extend(
                help_key_rows(state, &heading, label, width.saturating_sub(2))
                    .into_iter()
                    .map(|row| format!("  {row}")),
            );
        }
    }
    rows
}

/// One key's help rows at a width: the key in a cell of `HELP_CELL` columns, then its description,
/// which wraps under the description's own column. A width too narrow to hold the cell and some
/// words beside it puts the description on the rows under the key instead, so no word is cut. The
/// heading is the group the key stands in, which decides what the key does there.
pub fn help_key_rows(state: &State, heading: &str, label: &str, width: usize) -> Vec<String> {
    if let Some((_, words)) = BASICS.iter().find(|(key, _)| *key == label) {
        return basic_rows(state, label, words, width);
    }
    let description = group_description(state, heading, label);
    let room = width.saturating_sub(HELP_CELL);
    if description.is_empty() {
        return vec![label.to_string()];
    }
    if room < HELP_DESCRIPTION_MIN {
        let mut rows = vec![label.to_string()];
        for line in wrap(description, width.saturating_sub(2).max(1)) {
            rows.push(format!("  {line}"));
        }
        return rows;
    }
    let pad = " ".repeat(HELP_CELL.saturating_sub(UnicodeWidthStr::width(label)));
    wrap(description, room)
        .into_iter()
        .enumerate()
        .map(|(at, line)| {
            if at == 0 {
                format!("{label}{pad}{line}")
            } else {
                format!("{}{line}", " ".repeat(HELP_CELL))
            }
        })
        .collect()
}

/// One basic key's rows: the key and its words side by side, or the words under the key on a
/// window too narrow for both.
fn basic_rows(state: &State, key: &str, words: &str, width: usize) -> Vec<String> {
    let room = width.saturating_sub(BASIC_CELL);
    if state.size.cols < BASICS_STACK_BELOW || room < HELP_DESCRIPTION_MIN {
        let mut rows = vec![key.to_string()];
        let under = wrap(words, width.saturating_sub(2).max(1));
        rows.extend(under.into_iter().map(|line| format!("  {line}")));
        return rows;
    }
    let pad = " ".repeat(BASIC_CELL.saturating_sub(UnicodeWidthStr::width(key)));
    wrap(words, room)
        .into_iter()
        .enumerate()
        .map(|(at, line)| match at {
            0 => format!("{key}{pad}{line}"),
            _ => format!("{}{line}", " ".repeat(BASIC_CELL)),
        })
        .collect()
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::state::Size;

    fn state(cols: u16) -> State {
        State {
            size: Size { cols, rows: 24 },
            ..State::default()
        }
    }

    /// The panel opens on the keys a person needs first, then the whole list, and names the menu
    /// once.
    #[test]
    fn help_opens_on_the_basic_keys() {
        let groups = help_groups(&state(80));
        assert_eq!(groups[0].0, "Help");
        assert_eq!(groups[1].0, "All keys here");
        assert_eq!(
            help_key_rows(&state(80), "Help", groups[0].1[3], 78),
            vec!["Ctrl+T       Read each step of this bot".to_string()]
        );
        for (_, labels) in &groups {
            assert!(
                !(labels.contains(&"/ Commands") && labels.contains(&"Ctrl+P Commands")),
                "{labels:?}"
            );
        }
    }

    /// A window too narrow for two columns stands each basic key above its words.
    #[test]
    fn help_stacks_the_basic_keys_on_a_narrow_window() {
        assert_eq!(
            help_key_rows(&state(40), "Help", "Esc", 36),
            vec!["Esc".to_string(), "  Go back one step".to_string()]
        );
    }

    /// One label names different keys in different groups, so each group says what its own does.
    #[test]
    fn a_key_is_described_as_the_group_it_stands_in_binds_it() {
        let row =
            |heading: &str, label: &str| help_key_rows(&state(200), heading, label, 190).join(" ");
        assert!(
            row(LIST, "↑↓ Move").contains("in the list"),
            "{}",
            row(LIST, "↑↓ Move")
        );
        assert!(
            row(ANSWERING, "↑↓ Move").contains("over the answers"),
            "{}",
            row(ANSWERING, "↑↓ Move")
        );
        assert!(
            !row(ANSWERING, "Enter Send").contains("draft"),
            "{}",
            row(ANSWERING, "Enter Send")
        );
        assert!(
            !row(MENU, "↑↓ Move").contains("bot above"),
            "{}",
            row(MENU, "↑↓ Move")
        );
    }
}
