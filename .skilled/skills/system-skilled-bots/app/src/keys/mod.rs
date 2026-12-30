// ───────────────────────────────────────────────────────────────────
// MODULE: Key Table
// ───────────────────────────────────────────────────────────────────

//! The key table, its contexts and the label each row draws.

/// The chat pane's rows.
mod chat;
/// The health page's rows.
mod health;
/// The live view's rows.
mod live;
/// The prompt's rows.
mod overlay;
/// The rows of the permissions page and of the page of another repository.
mod permissions;
/// The shell's rows.
mod shell;

pub use chat::CHAT_ROWS;
pub use health::HEALTH_ROWS;
pub use live::LIVE_ROWS;
pub use overlay::OVERLAY_ROWS;
pub use permissions::PERMISSIONS_ROWS;
pub use shell::{SHELL_ROWS, STACK_BACK_ROWS};

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use shell::SHELL_SPLIT;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The mouse's labels while the screen captures it, which help lists in a group of their own
/// after the label of the key that selects text past the capture.
pub const MOUSE_LABELS: [&str; 6] = [
    "wheel scroll",
    "click select",
    "drag select + copy",
    "double-click word",
    "triple-click line",
    "Ctrl+Shift+C copy",
];

/// The label of the click that opens a web link: Cmd-click on macOS, Ctrl-click elsewhere.
pub const OPEN_LINK_LABEL: &str = if cfg!(target_os = "macos") {
    "Cmd-click open link"
} else {
    "Ctrl-click open link"
};

/// The native selection's description: the terminal's own selection past the capture, and the
/// flag that gives the terminal back its copy-on-select.
const NATIVE_SELECT: &str =
    "Use the terminal's own selection while the screen holds the mouse; start with --no-mouse to get the terminal's copy-on-select back";

/// What the wheel, the clicks, the in-app selection and the selection keys do, written out for
/// the help panel.
const MOUSE_HELP: [(&str, &str); 11] = [
    (
        "wheel scroll",
        "Scroll the open panel, the list or the transcript one step",
    ),
    (
        "click select",
        "Show the bot or give the keys to the zone under the pointer",
    ),
    (
        "drag select + copy",
        "Select text in the transcript or a panel; it is copied when you let go",
    ),
    (
        "double-click word",
        "Select the word, file path or link under the pointer and copy it",
    ),
    ("triple-click line", "Select the whole line and copy it"),
    ("Ctrl+Shift+C copy", "Copy the current selection again"),
    (
        "Cmd-click open link",
        "Open the http or https link under the pointer in the browser",
    ),
    (
        "Ctrl-click open link",
        "Open the http or https link under the pointer in the browser",
    ),
    ("Fn-drag native select", NATIVE_SELECT),
    ("Option-drag native select", NATIVE_SELECT),
    ("Shift-drag native select", NATIVE_SELECT),
];

/// The key a terminal takes to select text while a program captures the mouse.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum SelectKey {
    /// macOS Terminal: hold Fn while dragging.
    Fn,
    /// iTerm2: hold Option while dragging.
    Option,
    /// VS Code and most other terminals: hold Shift while dragging.
    #[default]
    Shift,
}

impl SelectKey {
    /// The help label that names the key.
    pub fn label(self) -> &'static str {
        match self {
            SelectKey::Fn => "Fn-drag native select",
            SelectKey::Option => "Option-drag native select",
            SelectKey::Shift => "Shift-drag native select",
        }
    }
}

/// The name the keyboard in front of the operator gives the modifier the key rows call Alt.
///
/// The state carries it and only the running app asks the system, so a frame drawn from a plain
/// state reads the same on every machine.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum AltKey {
    /// A Mac keyboard, which is the one the approved frames are drawn for.
    #[default]
    Option,
    /// Every other keyboard.
    Alt,
}

impl AltKey {
    /// The name on the keyboards of the system this program was built for.
    pub fn of_this_system() -> AltKey {
        if cfg!(target_os = "macos") {
            AltKey::Option
        } else {
            AltKey::Alt
        }
    }

    /// A chord of this modifier and a key, as a cue names it.
    pub fn chord(self, key: &str) -> String {
        let name = match self {
            AltKey::Option => "Option",
            AltKey::Alt => "Alt",
        };
        format!("{name}+{key}")
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// Where a key row binds.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Context {
    /// The one screen at rest, whichever of the panel and the page holds the keys.
    Main,
    /// The bots panel, holding the keys.
    Panel,
    /// The shown bot's page, holding the keys at rest.
    Page,
    /// The question card on the page, holding the keys while it answers.
    Card,
    /// The decision or choice prompt.
    Overlay,
    /// The command menu.
    Palette,
    /// The too-small screen.
    TooSmall,
    /// The message box, holding the keys while typing.
    Composer,
    /// The help panel, open.
    Help,
    /// The shown conversation's fields, docked under the page.
    Detail,
    /// The health page, open.
    Health,
    /// The live view of a run's steps, open.
    Live,
    /// The page of standing permissions, open.
    Permissions,
    /// The page of a question that waits in another repository, open.
    Elsewhere,
}

/// A key after the event source maps it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Key {
    /// A plain character.
    Char(char),
    /// A character with Alt held.
    Alt(char),
    /// A character with Ctrl held.
    Ctrl(char),
    /// The Enter key.
    Enter,
    /// The Tab key, which moves the keys to the other zone.
    Tab,
    /// Tab with Shift held. A row for `Tab` takes it too, unless a row of its own came first.
    ShiftTab,
    /// Enter with Shift held, which only a terminal that sends disambiguated keys reports.
    ShiftEnter,
    /// Enter with Alt held, which a terminal sends as Esc then a carriage return.
    AltEnter,
    /// The Esc key.
    Esc,
    /// The Backspace key.
    Backspace,
    /// The Up arrow.
    Up,
    /// The Down arrow.
    Down,
    /// The Left arrow.
    Left,
    /// The Right arrow.
    Right,
    /// The Left arrow with Ctrl held, which steps to the tab before the shown one.
    CtrlLeft,
    /// The Right arrow with Ctrl held, which steps to the tab after the shown one.
    CtrlRight,
    /// The Up arrow with Alt held, which a plain terminal sends as `CSI 1;3A` and the event
    /// source reads as Up with Alt held.
    AltUp,
    /// The Home key.
    Home,
    /// The End key.
    End,
    /// The Page Up key.
    PageUp,
    /// The Page Down key.
    PageDown,
    /// Ctrl+Shift+C, which copies the in-app selection, on a terminal that tells it from Ctrl+C.
    CopySelection,
    /// Any key the screen does not bind.
    Other,
}

/// What a row matches.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum KeyMatch {
    /// Exactly this key.
    Exact(Key),
    /// One of the digits 1 to 9.
    Digit,
    /// Any printable character.
    Printable,
}

/// One condition a row needs beyond its context.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum When {
    /// The overlay is not typing.
    NotTyping,
    /// The overlay is typing.
    Typing,
    /// No answer is out.
    NotSending,
    /// The character before the chat draft's caret is a backslash.
    AfterBackslash,
    /// The menu's confirm line is drawn.
    Confirming,
    /// No confirm line is drawn.
    NotConfirming,
    /// The chat draft holds no text.
    EmptyDraft,
    /// The chat composer is not held by a refusal no typed line can fix.
    NotHeld,
    /// A chat send is out.
    Sending,
    /// No chat line is queued behind the send that is out.
    NotQueued,
    /// A chat line is queued behind the send that is out.
    Queued,
    /// The chat draft's caret stands at a word start: the draft's start or after whitespace.
    WordStart,
    /// The shown bot's last run failed, so a line asking what went wrong is in reach.
    FailedRun,
    /// The page shows a bot, which the keys that act on one need.
    BotShown,
    /// Two or more bots are open as tabs, so a tab key has another tab to step to.
    TabsMany,
    /// A bot is open as a tab, so the close key has a tab to close.
    TabOpen,
    /// The health page shows one run's detail.
    RunOpen,
    /// The bot on screen has a run at work, which `Ctrl+C` may ask to stop.
    AtWork,
    /// The open card asks several questions at once.
    Batch,
}

/// The footer line a label lands on.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FooterLine {
    /// The first footer line.
    One,
    /// The second footer line.
    Two,
    /// Listed in help only, never drawn on a footer line.
    Help,
}

/// One row of the key map.
#[derive(Clone, Debug, PartialEq)]
pub struct Row {
    /// Where the row binds.
    pub context: Context,
    /// What it matches.
    pub key: KeyMatch,
    /// Every condition here must hold.
    pub when: &'static [When],
    /// What it does.
    pub action: Action,
    /// What the frame draws.
    pub label: &'static str,
    /// What the key does, written out for the help panel.
    pub description: &'static str,
    /// Where the footer draws it.
    pub line: FooterLine,
}

/// The two keys that leave the screen, the ones the exit hint names.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ExitKey {
    /// Ctrl+C, the exit key of the main and inbox contexts.
    CtrlC,
    /// Ctrl+D, the exit key of every context but the too-small screen.
    CtrlD,
}

impl ExitKey {
    /// The key's name as the hint writes it.
    pub fn name(self) -> &'static str {
        match self {
            ExitKey::CtrlC => "Ctrl+C",
            ExitKey::CtrlD => "Ctrl+D",
        }
    }
}

/// What a key row does.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Action {
    /// Give the keys to the other zone: the panel from the page, the page from the panel. The
    /// panel is the bots list, so this opens the list over the page or closes it, through the same
    /// two functions `ToggleBotsList` uses.
    ToggleFocus,
    /// Open the bots list as a layer over the page, or close it when it is open. Opening gives
    /// the list the keys, closing gives them back to the page.
    ToggleBotsList,
    /// Give the keys to the shown bot's page.
    FocusPage,
    /// Give the keys back to the bots panel.
    FocusPanel,
    /// Move the selection up one row.
    MoveUp,
    /// Move the selection down one row.
    MoveDown,
    /// Move the selection up one page.
    PageUp,
    /// Move the selection down one page.
    PageDown,
    /// Show the next bot that waits on an answer, on its question's card.
    NextNeedsYou,
    /// Put an unsent line asking what went wrong in the shown bot's message box.
    AskFailed,
    /// Open the shown bot's `BOT.md` in the operator's editor.
    EditBot,
    /// Show the bot in the tab after the shown one, wrapping.
    NextTab,
    /// Show the bot in the tab before the shown one, wrapping.
    PrevTab,
    /// Close the shown bot's tab.
    CloseTab,
    /// Show the next bot in the bots column's order.
    NextBot,
    /// Show the previous bot in the bots column's order.
    PrevBot,
    /// Read every surface again now.
    Refresh,
    /// Clear the terminal and draw the whole frame again, changing no state.
    Redraw,
    /// Turn the colouring of a reply's code blocks off or back on.
    ToggleHighlight,
    /// Suspend the screen to the shell.
    Suspend,
    /// Open the shown conversation's fields under the page.
    OpenDetail,
    /// Close the conversation's fields.
    CloseDetail,
    /// Open the command menu.
    OpenPalette,
    /// Open the help panel.
    OpenHelp,
    /// Open the health page.
    OpenHealth,
    /// Add a character to the typed search of the bots or the settings list.
    SearchType(char),
    /// Delete the last character of the typed search.
    SearchDelete,
    /// Move the list pick up one row.
    PickUp,
    /// Move it down one row.
    PickDown,
    /// Open what the pick of the health list stands on.
    OpenPick,
    /// Move the picked setting on to its next value.
    ChangeSetting,
    /// Open the live view of the shown bot's run, or of the run whose detail is open.
    OpenLive,
    /// Open the picked step of the live view, or fold it.
    LiveFold,
    /// Go to the first step of the live view.
    LiveTop,
    /// Go to the newest step of the live view and follow it.
    LiveNewest,
    /// Open the detail of the run the live view shows.
    OpenRun,
    /// Open the find in the live view's steps.
    LiveFind,
    /// Go to the next older match of the live view's find.
    LiveOlder,
    /// Go to the next newer match of the live view's find.
    LiveNewer,
    /// Copy the picked step of the live view.
    LiveCopy,
    /// Scroll the open help panel or health page up one row.
    HelpUp,
    /// Scroll the open help panel or health page down one row.
    HelpDown,
    /// Scroll the open help panel or health page up one page.
    HelpPageUp,
    /// Scroll the open help panel or health page down one page.
    HelpPageDown,
    /// Move the palette selection up one entry.
    PaletteUp,
    /// Move the palette selection down one entry.
    PaletteDown,
    /// Append a character to the palette filter.
    PaletteType(char),
    /// Delete the last character of the palette filter.
    PaletteDelete,
    /// Run the selected palette entry.
    PaletteRun,
    /// Send the command the menu's confirm line names.
    PaletteConfirm,
    /// Leave the menu's confirm line for the list, sending nothing.
    PaletteBack,
    /// Close the overlay or the palette.
    Close,
    /// Start typing a line in the overlay.
    EnterText,
    /// Pick the option at this position.
    Pick(u8),
    /// Append a character to the typed line.
    TypeChar(char),
    /// Delete the last character of the typed line.
    DeleteChar,
    /// Move the typing caret one character left.
    CaretLeft,
    /// Move the typing caret one character right.
    CaretRight,
    /// Move the typing caret to the start of its line.
    CaretHome,
    /// Move the typing caret to the end of its line.
    CaretEnd,
    /// Jump the transcript to its newest line, which follows new messages again.
    JumpToBottom,
    /// Jump the transcript to its first message.
    JumpToTop,
    /// Open the whole transcript full screen, read-only.
    OpenViewer,
    /// Open the reverse search over the chat history.
    HistorySearch,
    /// Open the search over the Chat transcript.
    TranscriptSearch,
    /// Set the chat draft aside, bring the set-aside draft back, or swap the two.
    ChatStash,
    /// Replace the backslash before the chat caret with a line feed.
    BackslashNewLine,
    /// Move the typing caret to the start of the word before it.
    WordLeft,
    /// Move the typing caret to the end of the word after it.
    WordRight,
    /// Delete the word before the typing caret and keep it for the put back.
    DeleteWordBefore,
    /// Delete the word after the typing caret.
    DeleteWordAfter,
    /// Delete from the typing caret to the end of its line and keep it for the put back.
    DeleteToEnd,
    /// Insert the text the last kept delete removed at the typing caret.
    PutBack,
    /// Send the typed line.
    SendText,
    /// Hold the typed line until the send that is out returns, then send it.
    QueueText,
    /// Put the queued line back in front of the draft, sending nothing.
    TakeBackQueued,
    /// Stop the chat send that is out, ending its run.
    StopSend,
    /// Open the chat draft in the operator's editor.
    OpenEditor,
    /// Type `@` and open the file list that narrows as the operator types.
    OpenFileList,
    /// Open the prompt that renames the conversation on screen.
    RenameConversation,
    /// Put the previous sent line in the chat draft.
    ChatHistoryUp,
    /// Put the next sent line, or the kept draft, in the chat draft.
    ChatHistoryDown,
    /// Empty the chat draft, keeping a non-blank one as the newest history line.
    ChatClear,
    /// Show the next question tab of the open batch card, wrapping from the review.
    NextQuestionTab,
    /// Show the question tab before this one of the open batch card, wrapping to the review.
    PrevQuestionTab,
    /// Open or close the note editor of the shown tab of a batch card.
    ToggleNote,
    /// Do what the card's `Enter` says at this moment: choose, send or read on.
    CardEnter,
    /// Take the card one step back, sending nothing.
    CardEsc,
    /// Fold the open card away, or bring the question it answered back with the same key. The
    /// fold keeps the words typed into the card, and the key binds on the open card in the
    /// table and on the page beside it where no card holds the keys.
    FoldCard,
    /// Fold the open card away, exactly as `FoldCard` folds it, and open the bots list over the
    /// page. Closing the list with Esc or Alt+S on the same bot brings the question back through
    /// `FoldCard`'s way back, with nothing chosen.
    FoldToList,
    /// Open everything folded here, or fold it again.
    OpenAll,
    /// Open the output of every group and command on the page, or fold them all.
    ToggleToolOutput,
    /// Take back the newest answer whose run has not started.
    TakeBack,
    /// Open the page of standing permissions.
    OpenPermissions,
    /// Ask in the picked row whether its permission must be taken back.
    AskTakeBack,
    /// Take back the permission the picked row asks about.
    ConfirmTakeBack,
    /// Keep the permission the picked row asks about.
    KeepPermission,
    /// Open the last use of the picked permission.
    OpenLastUse,
    /// Copy the commands that answer a question in another repository.
    CopyCommands,
    /// Ask whether the run at work must stop.
    AskStop,
    /// Stop the run the question names.
    StopRun,
    /// Leave the run at work and close the question.
    KeepRun,
    /// Name the ids on the health page, or leave them out again.
    ShowIds,
    /// Press an exit key: the first press draws the hint, a second one quits.
    Exit(ExitKey),
    /// Leave the screen.
    Quit,
}

/// The facts a row's conditions read.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Cond {
    /// The overlay is typing.
    pub typing: bool,
    /// An answer is out.
    pub sending: bool,
    /// The menu's confirm line is drawn.
    pub confirming: bool,
    /// The chat draft is being typed and the character before its caret is a backslash.
    pub after_backslash: bool,
    /// The chat draft holds no text.
    pub empty_draft: bool,
    /// The chat composer is held by a refusal no typed line can fix.
    pub held: bool,
    /// A chat line is queued behind the send that is out.
    pub queued: bool,
    /// The chat draft's caret stands at a word start.
    pub word_start: bool,
    /// A failed run of a chat bot is in reach.
    pub failed_run: bool,
    /// The page shows a bot.
    pub bot_shown: bool,
    /// Two or more bots are open as tabs.
    pub tabs_many: bool,
    /// A bot is open as a tab.
    pub tab_open: bool,
    /// The health page shows one run's detail.
    pub run_open: bool,
    /// The bot on screen has a run at work.
    pub at_work: bool,
    /// The open card asks several questions at once, so the tab keys move its tabs.
    pub batch: bool,
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Every row of the key map, in owner order.
pub fn rows() -> impl Iterator<Item = &'static Row> {
    SHELL_ROWS[..SHELL_SPLIT]
        .iter()
        .chain(CHAT_ROWS)
        .chain(SHELL_ROWS[SHELL_SPLIT..].iter())
        .chain(STACK_BACK_ROWS)
        .chain(OVERLAY_ROWS)
        .chain(HEALTH_ROWS)
        .chain(LIVE_ROWS)
        .chain(PERMISSIONS_ROWS)
}

/// The label of the key that goes to the next bot that needs you, read from the key table.
pub fn next_waiting_key() -> String {
    main_key(Action::NextNeedsYou)
}

/// The label of the first main-context key bound to one action.
fn main_key(action: Action) -> String {
    for row in rows() {
        if row.context != Context::Main || row.action != action {
            continue;
        }
        return match row.key {
            KeyMatch::Exact(Key::Alt(c)) => format!("Alt+{}", c.to_uppercase()),
            KeyMatch::Exact(Key::Ctrl(c)) => format!("Ctrl+{}", c.to_uppercase()),
            KeyMatch::Exact(Key::Char(c)) => format!("{c}"),
            _ => "?".to_string(),
        };
    }
    "?".to_string()
}

/// The first row whose context, key and conditions match.
pub fn resolve_in<'a>(
    rows: impl Iterator<Item = &'a Row>,
    stack: &[Context],
    key: &Key,
    cond: &Cond,
) -> Option<Action> {
    let table: Vec<&Row> = rows.collect();
    for context in stack {
        for row in &table {
            if row.context != *context {
                continue;
            }
            if !key_matches(row.key, key) {
                continue;
            }
            if !row.when.iter().all(|when| when_holds(*when, cond)) {
                continue;
            }
            return Some(action_for(row, key));
        }
    }
    None
}

/// The first row of the whole table whose context, key and conditions match.
pub fn resolve(stack: &[Context], key: &Key, cond: &Cond) -> Option<Action> {
    resolve_in(rows(), stack, key, cond)
}

/// The row a press of one exact key runs, found the way `resolve` finds its action: the nearest
/// context first, then table order. A footer draws a row only when it is this row, so a label
/// never names a key some nearer row takes.
pub fn resolving_row(stack: &[Context], key: &Key, cond: &Cond) -> Option<&'static Row> {
    for context in stack {
        for row in rows() {
            if row.context == *context && key_matches(row.key, key) && row_holds(row, cond) {
                return Some(row);
            }
        }
    }
    None
}

/// The rows the palette lists, one per distinct label.
pub fn palette_entries_in<'a>(rows: impl Iterator<Item = &'a Row>) -> Vec<&'a Row> {
    let mut labels: Vec<&'static str> = Vec::new();
    let mut entries: Vec<&'a Row> = Vec::new();
    for row in rows {
        if !matches!(row.context, Context::Main | Context::Panel | Context::Page) {
            continue;
        }
        if labels.contains(&row.label) {
            continue;
        }
        labels.push(row.label);
        entries.push(row);
    }
    entries
}

/// The palette's entries, one per distinct label.
pub fn palette_entries() -> Vec<&'static Row> {
    palette_entries_in(SHELL_ROWS.iter())
}

/// Whether every condition a row carries holds, so the footer draws only the rows whose conditions hold.
pub fn row_holds(row: &Row, cond: &Cond) -> bool {
    row.when.iter().all(|when| when_holds(*when, cond))
}

/// Whether a row is the focused zone's own `Enter`, which a footer line draws first: the panel's,
/// the page's, or the question card's, whose `Enter` arms or sends the answer.
pub fn leads(row: &Row) -> bool {
    matches!(
        row.context,
        Context::Panel | Context::Page | Context::Card | Context::Overlay
    ) && row.key == KeyMatch::Exact(Key::Enter)
}

/// The lowest rank `label_priority` gives, the plain keys a narrow footer drops first.
pub const LOWEST_PRIORITY: u8 = 5;

/// The order a footer line keeps a label in: the exit key first, the help key and the selected
/// row's own action next, the other ways out, then Tab, then the rest.
pub fn label_priority(row: &Row) -> u8 {
    if leads(row) {
        return 2;
    }
    match row.label {
        "Ctrl+D Exit" => 1,
        "? Help" => 2,
        // Every surface Ctrl+C closes also closes on Esc, at most one Esc further away, so it is a
        // second way out that ranks with Tab rather than ahead of it.
        "Ctrl+C Close" => 4,
        _ => match row.action {
            Action::OpenHelp | Action::SendText => 2,
            Action::PaletteBack
            | Action::FocusPanel
            | Action::StopSend
            | Action::Close
            | Action::Quit
            | Action::Exit(_) => 3,
            // Tab leaves a typed answer or draft in place, so it ranks above the plain keys and
            // below every way out, which a narrow bar must never drop for it.
            Action::ToggleFocus | Action::ToggleBotsList => 4,
            _ => LOWEST_PRIORITY,
        },
    }
}

/// The palette's entries whose label contains the filter, in table order so typing narrows the list without reordering it.
pub fn palette_filtered_in<'a>(rows: impl Iterator<Item = &'a Row>, filter: &str) -> Vec<&'a Row> {
    let needle = filter.to_lowercase();
    palette_entries_in(rows)
        .into_iter()
        .filter(|row| row.label.to_lowercase().contains(&needle))
        .collect()
}

/// The palette's entries whose label contains the filter, in table order.
pub fn palette_filtered(filter: &str) -> Vec<&'static Row> {
    palette_filtered_in(SHELL_ROWS.iter(), filter)
}

/// The action of the first row with this label that is bound where the palette was opened, because one label can cover several rows.
pub fn palette_action_in<'a>(
    mut rows: impl Iterator<Item = &'a Row>,
    label: &str,
    stack: &[Context],
    cond: &Cond,
) -> Option<Action> {
    rows.find(|row| row.label == label && stack.contains(&row.context) && row_holds(row, cond))
        .map(|row| row.action)
}

/// The description of the first row with this label, which the help panel draws beside it. The
/// mouse labels hold no key row, so their descriptions are read from their own list.
pub fn description_of(label: &str) -> &'static str {
    description_with(label, None)
}

/// The description of a label as it binds in one stack: the first row with the label that is
/// bound there, else the first row with the label anywhere.
///
/// One label can name two keys that do different things where each binds, as `d detail` does in a
/// list and on the page, so a panel that lists the keys of one stack describes that stack's key.
pub fn description_in(label: &str, stack: &[Context], cond: &Cond) -> &'static str {
    description_with(label, Some((stack, cond)))
}

/// The description of a label, read from the first row bound in the stack when one is given.
fn description_with(label: &str, bound: Option<(&[Context], &Cond)>) -> &'static str {
    if let Some((stack, cond)) = bound {
        let here = rows()
            .find(|row| row.label == label && stack.contains(&row.context) && row_holds(row, cond));
        if let Some(row) = here {
            return row.description;
        }
    }
    rows()
        .find(|row| row.label == label)
        .map(|row| row.description)
        .or_else(|| {
            MOUSE_HELP
                .iter()
                .find(|(listed, _)| *listed == label)
                .map(|(_, description)| *description)
        })
        .unwrap_or("")
}

/// The action of the first row with this label that is bound where the palette was opened.
pub fn palette_action(label: &str, stack: &[Context], cond: &Cond) -> Option<Action> {
    palette_action_in(rows(), label, stack, cond)
}

/// Whether a row's match covers the pressed key.
fn key_matches(key_match: KeyMatch, key: &Key) -> bool {
    match key_match {
        KeyMatch::Exact(bound) => *key == bound || (bound == Key::Tab && *key == Key::ShiftTab),
        KeyMatch::Digit => matches!(key, Key::Char(c) if c.is_ascii_digit() && *c != '0'),
        KeyMatch::Printable => matches!(key, Key::Char(c) if !c.is_control()),
    }
}

/// Whether one condition holds for the given facts.
fn when_holds(when: When, cond: &Cond) -> bool {
    match when {
        When::NotTyping => !cond.typing,
        When::Typing => cond.typing,
        When::NotSending => !cond.sending,
        When::AfterBackslash => cond.after_backslash,
        When::Confirming => cond.confirming,
        When::NotConfirming => !cond.confirming,
        When::EmptyDraft => cond.empty_draft,
        When::NotHeld => !cond.held,
        When::Sending => cond.sending,
        When::NotQueued => !cond.queued,
        When::Queued => cond.queued,
        When::WordStart => cond.word_start,
        When::FailedRun => cond.failed_run,
        When::BotShown => cond.bot_shown,
        When::TabsMany => cond.tabs_many,
        When::TabOpen => cond.tab_open,
        When::RunOpen => cond.run_open,
        When::AtWork => cond.at_work,
        When::Batch => cond.batch,
    }
}

/// Whether a plain terminal sends the key, so a hint may name only these. Two keys stay out:
/// Shift+Enter, which only a terminal that sends disambiguated keys reports, and Ctrl+Shift+C,
/// which only a terminal that tells it from Ctrl+C reports. Alt+Up is in: plain terminals send
/// it as `CSI 1;3A`, which the event source reads as Up with Alt held.
pub fn plain_key(key: &Key) -> bool {
    !matches!(key, Key::ShiftEnter | Key::CopySelection)
}

/// The action a matched row yields, with the pressed key filled into its payload slot.
fn action_for(row: &Row, key: &Key) -> Action {
    let Key::Char(pressed) = *key else {
        return row.action;
    };
    match (row.key, row.action) {
        (KeyMatch::Digit, Action::Pick(_)) if pressed.is_ascii_digit() && pressed != '0' => {
            Action::Pick(pressed as u8 - b'0')
        }
        (KeyMatch::Printable, Action::PaletteType(_)) => Action::PaletteType(pressed),
        (KeyMatch::Printable, Action::TypeChar(_)) => Action::TypeChar(pressed),
        (KeyMatch::Printable, Action::SearchType(_)) => Action::SearchType(pressed),
        _ => row.action,
    }
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests;
