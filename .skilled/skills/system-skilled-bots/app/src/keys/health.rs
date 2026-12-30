// ───────────────────────────────────────────────────────────────────
// MODULE: Health Rows
// ───────────────────────────────────────────────────────────────────

//! The bindings of the health page.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use super::{Action, Context, ExitKey, FooterLine, Key, KeyMatch, Row, When};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The rows of the health list, the settings list and a run's page, which share one context: the
/// pick and what it opens or changes, the search of the settings, the ways out and the keys every
/// context keeps. No key writes to a bot. A character typed on a run's page is not a key of this
/// table: it goes to the bot's message box.
pub const HEALTH_ROWS: &[Row] = &[
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Up),
        when: &[],
        action: Action::PickUp,
        label: "↑↓ Move",
        description: "Move the pick one row, or scroll a run's page",
        line: FooterLine::One,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Down),
        when: &[],
        action: Action::PickDown,
        label: "↑↓ Move",
        description: "Move the pick one row, or scroll a run's page",
        line: FooterLine::One,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Enter),
        when: &[],
        action: Action::OpenPick,
        label: "Enter open",
        description: "Open the picked bot's page, or change the picked setting",
        line: FooterLine::One,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Char(' ')),
        when: &[],
        action: Action::ChangeSetting,
        label: "Space Change",
        description: "Change the picked setting",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Backspace),
        when: &[],
        action: Action::SearchDelete,
        label: "Bksp Delete",
        description: "Delete the last character of the settings search",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Char('i')),
        when: &[],
        action: Action::ShowIds,
        label: "i Show ids",
        description: "Name the item that holds a bot and the jobs it lost, or leave them out again",
        line: FooterLine::One,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::PageUp),
        when: &[],
        action: Action::HelpPageUp,
        label: "PgUp/PgDn Page",
        description: "Move up or down one page of a run",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::PageDown),
        when: &[],
        action: Action::HelpPageDown,
        label: "PgUp/PgDn Page",
        description: "Move up or down one page of a run",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Esc),
        when: &[],
        action: Action::Close,
        label: "Esc Back",
        description: "Clear the search, else close the health or settings list",
        line: FooterLine::One,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Alt('e')),
        when: &[],
        action: Action::Close,
        label: "Esc Back",
        description: "Close the health or settings page",
        line: FooterLine::One,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Ctrl('c')),
        when: &[],
        action: Action::Close,
        label: "Ctrl+C Close",
        description: "Close the open panel or prompt",
        line: FooterLine::Two,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Ctrl('l')),
        when: &[],
        action: Action::Redraw,
        label: "Ctrl+L Redraw",
        description: "Clear the terminal and draw the whole screen again",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Ctrl('z')),
        when: &[],
        action: Action::Suspend,
        label: "Ctrl+Z Suspend",
        description: "Suspend the screen to the shell, fg brings it back",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Ctrl('d')),
        when: &[],
        action: Action::Exit(ExitKey::CtrlD),
        label: "Ctrl+D Exit",
        description: "Press twice to leave the screen, the second press quits",
        line: FooterLine::Two,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Ctrl('p')),
        when: &[],
        action: Action::OpenPalette,
        label: "Ctrl+P Commands",
        description: "Close this and open the command menu for the page",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Ctrl('t')),
        when: &[When::RunOpen],
        action: Action::OpenLive,
        label: "Ctrl+T Steps",
        description: "Read each step of this run",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Ctrl('n')),
        when: &[],
        action: Action::NextNeedsYou,
        label: "Ctrl+N Next question",
        description: "Open the next question waiting on you",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Alt('n')),
        when: &[],
        action: Action::NextNeedsYou,
        label: "Ctrl+N Next question",
        description: "Open the next question waiting on you",
        line: FooterLine::Help,
    },
    // After every letter named above, so those keep their meaning.
    Row {
        context: Context::Health,
        key: KeyMatch::Printable,
        when: &[],
        action: Action::SearchType(' '),
        label: "Type to search",
        description: "Type to narrow the settings by name",
        line: FooterLine::Help,
    },
];
