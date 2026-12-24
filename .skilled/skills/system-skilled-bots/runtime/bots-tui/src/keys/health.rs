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

/// The health page's rows: the scroll it shares with the help panel, its ways out, and the
/// keys every context keeps. No key on the page writes, because the page only reads: the one that
/// asks why a run failed leaves an unsent line in the message box.
pub const HEALTH_ROWS: &[Row] = &[
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Up),
        when: &[],
        action: Action::HelpUp,
        label: "↑↓ Scroll",
        description: "Scroll the text one row up or down",
        line: FooterLine::One,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Down),
        when: &[],
        action: Action::HelpDown,
        label: "↑↓ Scroll",
        description: "Scroll the text one row up or down",
        line: FooterLine::One,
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
        description: "Move up or down one page",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::PageDown),
        when: &[],
        action: Action::HelpPageDown,
        label: "PgUp/PgDn Page",
        description: "Move up or down one page",
        line: FooterLine::Help,
    },
    Row {
        context: Context::Health,
        key: KeyMatch::Exact(Key::Esc),
        when: &[],
        action: Action::Close,
        label: "Esc Back",
        description: "Close the health or settings page",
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
        key: KeyMatch::Exact(Key::Char('a')),
        when: &[When::RunOpen, When::FailedRun],
        action: Action::AskFailed,
        label: "a Ask why",
        description: "Write the bot a line asking why this run failed; Enter sends it",
        line: FooterLine::One,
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
];
