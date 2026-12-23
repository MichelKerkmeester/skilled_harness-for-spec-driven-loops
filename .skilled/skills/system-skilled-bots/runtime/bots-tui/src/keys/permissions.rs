// ───────────────────────────────────────────────────────────────────
// MODULE: Permissions Rows
// ───────────────────────────────────────────────────────────────────

//! The bindings of the permissions page and of the page of another repository.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use super::{Action, Context, ExitKey, FooterLine, Key, KeyMatch, Row};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The rows of both pages.
///
/// While the permissions page asks whether to take one back, `Enter` and `Esc` answer that
/// question. The reducer knows that it asks and turns the two actions into the answer, so a key
/// never does what it did before the question stood there.
pub const PERMISSIONS_ROWS: &[Row] = &[
    Row {
        context: Context::Permissions,
        key: KeyMatch::Exact(Key::Char('x')),
        when: &[],
        action: Action::AskTakeBack,
        label: "x Take back",
        description: "Take the picked permission back, after one question",
        line: FooterLine::One,
    },
    Row {
        context: Context::Permissions,
        key: KeyMatch::Exact(Key::Enter),
        when: &[],
        action: Action::OpenLastUse,
        label: "Enter Last use",
        description: "Open the steps of the run that used it last, or the question it came from",
        line: FooterLine::One,
    },
    Row {
        context: Context::Permissions,
        key: KeyMatch::Exact(Key::Up),
        when: &[],
        action: Action::MoveUp,
        label: "↑↓ Move",
        description: "Pick the permission above or below",
        line: FooterLine::One,
    },
    Row {
        context: Context::Permissions,
        key: KeyMatch::Exact(Key::Down),
        when: &[],
        action: Action::MoveDown,
        label: "↑↓ Move",
        description: "Pick the permission above or below",
        line: FooterLine::One,
    },
    back(Context::Permissions, Key::Esc, "Esc Back", FooterLine::One),
    back(
        Context::Permissions,
        Key::Ctrl('c'),
        "Ctrl+C Back",
        FooterLine::Help,
    ),
    next(Context::Permissions, Key::Ctrl('n')),
    next(Context::Permissions, Key::Alt('n')),
    commands_row(Context::Permissions),
    redraw(Context::Permissions),
    suspend(Context::Permissions),
    leave(Context::Permissions),
    Row {
        context: Context::Elsewhere,
        key: KeyMatch::Exact(Key::Char('c')),
        when: &[],
        action: Action::CopyCommands,
        label: "c Copy",
        description: "Copy the commands that open the other repository",
        line: FooterLine::One,
    },
    back(Context::Elsewhere, Key::Esc, "Esc Bots", FooterLine::One),
    back(
        Context::Elsewhere,
        Key::Ctrl('c'),
        "Ctrl+C Back",
        FooterLine::Help,
    ),
    next(Context::Elsewhere, Key::Ctrl('n')),
    next(Context::Elsewhere, Key::Alt('n')),
    commands_row(Context::Elsewhere),
    redraw(Context::Elsewhere),
    suspend(Context::Elsewhere),
    leave(Context::Elsewhere),
];

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

const fn back(context: Context, key: Key, label: &'static str, line: FooterLine) -> Row {
    Row {
        context,
        key: KeyMatch::Exact(key),
        when: &[],
        action: Action::Close,
        label,
        description: "Close this page",
        line,
    }
}

const fn next(context: Context, key: Key) -> Row {
    Row {
        context,
        key: KeyMatch::Exact(key),
        when: &[],
        action: Action::NextNeedsYou,
        label: "Ctrl+N Next question",
        description: "Open the next question that waits",
        line: FooterLine::Help,
    }
}

const fn commands_row(context: Context) -> Row {
    Row {
        context,
        key: KeyMatch::Exact(Key::Ctrl('p')),
        when: &[],
        action: Action::OpenPalette,
        label: "Ctrl+P Commands",
        description: "Close this and open the menu",
        line: FooterLine::Help,
    }
}

const fn redraw(context: Context) -> Row {
    Row {
        context,
        key: KeyMatch::Exact(Key::Ctrl('l')),
        when: &[],
        action: Action::Redraw,
        label: "Ctrl+L Redraw",
        description: "Clear the terminal and draw the whole screen again",
        line: FooterLine::Help,
    }
}

const fn suspend(context: Context) -> Row {
    Row {
        context,
        key: KeyMatch::Exact(Key::Ctrl('z')),
        when: &[],
        action: Action::Suspend,
        label: "Ctrl+Z Suspend",
        description: "Suspend the screen to the shell, fg brings it back",
        line: FooterLine::Help,
    }
}

const fn leave(context: Context) -> Row {
    Row {
        context,
        key: KeyMatch::Exact(Key::Ctrl('d')),
        when: &[],
        action: Action::Exit(ExitKey::CtrlD),
        label: "Ctrl+D Leave",
        description: "Press twice to leave the screen, the second press quits",
        line: FooterLine::Help,
    }
}
