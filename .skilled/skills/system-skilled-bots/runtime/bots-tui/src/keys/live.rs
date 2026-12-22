// ───────────────────────────────────────────────────────────────────
// MODULE: Live Rows
// ───────────────────────────────────────────────────────────────────

//! The bindings of the live view.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use super::{Action, Context, ExitKey, FooterLine, Key, KeyMatch, Row};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The live view's rows. The view stands over the page, so its context stands alone and each key the
/// page keeps has a row of its own here.
pub const LIVE_ROWS: &[Row] = &[
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Up),
        when: &[],
        action: Action::MoveUp,
        label: "Up/Down Pick",
        description: "Pick the step above or below",
        line: FooterLine::One,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Down),
        when: &[],
        action: Action::MoveDown,
        label: "Up/Down Pick",
        description: "Pick the step above or below",
        line: FooterLine::One,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Enter),
        when: &[],
        action: Action::LiveFold,
        label: "Enter Open",
        description: "Open the picked step, or fold it",
        line: FooterLine::One,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::PageUp),
        when: &[],
        action: Action::PageUp,
        label: "PgUp/PgDn page",
        description: "Move up or down one page",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::PageDown),
        when: &[],
        action: Action::PageDown,
        label: "PgUp/PgDn page",
        description: "Move up or down one page",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Home),
        when: &[],
        action: Action::LiveTop,
        label: "Home first step",
        description: "Go to the first step",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::End),
        when: &[],
        action: Action::LiveNewest,
        label: "End newest step",
        description: "Go to the newest step and follow it",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Alt('n')),
        when: &[],
        action: Action::NextNeedsYou,
        label: "Alt+N next waiting",
        description: "Open the next question waiting on you",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Alt('j')),
        when: &[],
        action: Action::NextBot,
        label: "Alt+J/K bots",
        description: "Show the next or the previous bot in the column",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Alt('k')),
        when: &[],
        action: Action::PrevBot,
        label: "Alt+J/K bots",
        description: "Show the next or the previous bot in the column",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Char('i')),
        when: &[],
        action: Action::OpenRun,
        label: "i run detail",
        description: "Open the detail of this run",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Char('r')),
        when: &[],
        action: Action::Refresh,
        label: "r refresh",
        description: "Read the bots and the page again now",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Char('?')),
        when: &[],
        action: Action::OpenHelp,
        label: "? help",
        description: "Open this list of keys for what you are on",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Ctrl('l')),
        when: &[],
        action: Action::Redraw,
        label: "Ctrl+L redraw",
        description: "Clear the terminal and draw the whole screen again",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Ctrl('z')),
        when: &[],
        action: Action::Suspend,
        label: "Ctrl+Z suspend",
        description: "Suspend the screen to the shell, fg brings it back",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Ctrl('d')),
        when: &[],
        action: Action::Exit(ExitKey::CtrlD),
        label: "Ctrl+D exit",
        description: "Press twice to leave the screen, the second press quits",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Esc),
        when: &[],
        action: Action::Close,
        label: "Esc Back",
        description: "Close the live view and go back to what was under it",
        line: FooterLine::One,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Ctrl('t')),
        when: &[],
        action: Action::Close,
        label: "Ctrl+T close",
        description: "Close the live view and go back to what was under it",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Live,
        key: KeyMatch::Exact(Key::Ctrl('c')),
        when: &[],
        action: Action::Close,
        label: "Ctrl+C close",
        description: "Close the open panel or prompt",
        line: FooterLine::Help,
    },
];
