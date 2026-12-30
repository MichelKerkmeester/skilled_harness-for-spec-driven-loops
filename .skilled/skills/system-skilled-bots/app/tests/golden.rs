// ───────────────────────────────────────────────────────────────────
// MODULE: Whole-Cell Golden Test
// ───────────────────────────────────────────────────────────────────

//! Records every drawn cell and the cursor of a fixed list of frames in text files and compares
//! against them, so a later move of code proves nothing drawn moved with it.
//! Later work appends entries to the four lists below rather than changing the recording.

// ───────────────────────────────────────────────────────────────────
// 1. MODULES
// ───────────────────────────────────────────────────────────────────

// The pane and chat tests each own a support module that builds their states. Both reach the
// shared helpers through `super`, so this file loads them as its own modules and sits beside
// `common` as their crate root.
#[path = "chat/support.rs"]
mod chat_support;
mod common;
#[path = "panes/support.rs"]
mod pane_support;

// The page pictures draw their entries at the sizes `pages.json` names and hold the pictures
// to those frames. Their four page entries record in no golden file.
#[path = "golden/pictures.rs"]
mod pictures;

// ───────────────────────────────────────────────────────────────────
// 2. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::io::ErrorKind;
use std::path::Path;

use ratatui::backend::TestBackend;
use ratatui::buffer::{Buffer, Cell};
use ratatui::style::{Color, Modifier};
use ratatui::Terminal;

use bots_tui::ids::{BotId, ItemId, Surface};
use bots_tui::keys::Key;
use bots_tui::model::{
    parse_utc, ActivityGroup, ActivityRow, ConversationSummary, InboxItem, ItemEntry, ItemState,
    KeptTree, ListenerRow, Message, MessageEntry, QuestionFacts, Role, Routine, RunDelivery,
    RunDetail, RunEntry, RunExit, RunState, ScheduleEntry, SinceApproval, StandingGrant,
    StatusLastRun, StatusPayload, StatusRow, TimelineEntry, TimelinePayload, Transcript,
    Whereabouts,
};
use bots_tui::screens;
use bots_tui::state::card::{Answer, Card, Ended, Enter, Found, Opening};
use bots_tui::state::{
    AnswerError, AnsweredRow, ChatError, ChatMode, ChatSending, FailKind, Group, Health, Msg,
    Outcome, Overlay, Palette, Payload, Phase, Read, ReadError, Remote, RunRead, Scope, Shown,
    Size, Source, State, StatusLine, Zone,
};
use bots_tui::style::look::{Colour, Surface as Plane, Tier};
use bots_tui::style::sheet::SHEET;
use bots_tui::style::Theme;
use bots_tui::update::answers::on_answered;
use bots_tui::update::reads::on_fetched;
use bots_tui::update::update;
use bots_tui::Options;

use common::live;

// ───────────────────────────────────────────────────────────────────
// 3. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The line every golden file starts with, so no reader edits one by hand.
const PREAMBLE: &str =
    "# Whole-cell golden of bots-ui. Rewrite it with BOTS_GOLDEN_WRITE=1, never by hand.";

/// The variable that turns the comparison into a rewrite of the golden files.
const WRITE: &str = "BOTS_GOLDEN_WRITE";

/// The hint every golden failure ends with, because a golden file only moves on purpose.
const REWRITE_HINT: &str = "run with BOTS_GOLDEN_WRITE=1 only when a drawn change is intended";

/// The folder the golden files sit in, beside the target that reads them.
const FOLDER: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/golden/");

/// The style fields of a cell no draw has touched, so a run of these carries no style line.
const DEFAULT_FIELDS: Fields = (Color::Reset, Color::Reset, Modifier::empty());

/// The one mockup-size shot most list states are recorded at.
const NARROW: &[(u16, u16, Mode)] = &[(80, 24, Mode::Color)];

/// The five sizes between the size floor and the mockup size, so no frame part hides at any of them.
const FIVE: &[(u16, u16, Mode)] = &[
    (24, 8, Mode::Color),
    (30, 10, Mode::Color),
    (40, 12, Mode::Color),
    (60, 16, Mode::Color),
    (80, 24, Mode::Color),
];

/// The windows a long question is recorded in: the question page at a narrow, a short and two usual
/// heights, and the card at a short and the usual one.
const QUESTION: &[(u16, u16, Mode)] = &[
    (24, 24, Mode::Color),
    (40, 12, Mode::Color),
    (40, 24, Mode::Color),
    (60, 24, Mode::Color),
    (80, 12, Mode::Color),
    (80, 24, Mode::Color),
];

/// The narrow windows the key hints and the top line are recorded in.
const HINTS: &[(u16, u16, Mode)] = &[
    (24, 24, Mode::Color),
    (40, 24, Mode::Color),
    (60, 24, Mode::Color),
];

/// The widths a failed read is named at, and the short window its cause still has a row in.
const FAILED_READ: &[(u16, u16, Mode)] = &[
    (24, 24, Mode::Color),
    (40, 24, Mode::Color),
    (60, 24, Mode::Color),
    (40, 11, Mode::Color),
];

/// The windows with room for one view: the two narrowest usual heights, a short one and the widest.
const ONE_VIEW: &[(u16, u16, Mode)] = &[
    (24, 24, Mode::Color),
    (40, 14, Mode::Color),
    (40, 24, Mode::Color),
    (59, 24, Mode::Color),
];

/// The live view at every width it changes shape at, on the shortest screen, and in the two plain
/// modes.
const LIVE_SHOTS: &[(u16, u16, Mode)] = &[
    (24, 24, Mode::Color),
    (32, 24, Mode::Color),
    (40, 24, Mode::Color),
    (60, 24, Mode::Color),
    (80, 32, Mode::Color),
    (100, 30, Mode::Color),
    (120, 36, Mode::Color),
    (160, 40, Mode::Color),
    (24, 8, Mode::Color),
    (80, 32, Mode::Ascii),
    (80, 32, Mode::Mono),
];

/// The size the design draws each other state of the live view at.
const LIVE_STATE: &[(u16, u16, Mode)] = &[(72, 14, Mode::Color)];

/// The narrow windows a card is drawn in, at the two widths its rows take a shorter form.
const SMALL_CARD: &[(u16, u16, Mode)] = &[(46, 24, Mode::Color), (32, 24, Mode::Color)];

/// The two sizes the ascii sweep draws every whole frame at.
const SWEPT: &[(u16, u16, Mode)] = &[(80, 24, Mode::Ascii), (24, 8, Mode::Ascii)];

/// The seven band sizes, each in both glyph sets, so a band is proven at every size the view's
/// own tests name rather than at the one size a shell happens to be recorded at.
const BANDS: &[(u16, u16, Mode)] = &[
    (80, 24, Mode::Color),
    (80, 24, Mode::Ascii),
    (120, 40, Mode::Color),
    (120, 40, Mode::Ascii),
    (23, 8, Mode::Color),
    (23, 8, Mode::Ascii),
    (24, 7, Mode::Color),
    (24, 7, Mode::Ascii),
    (30, 7, Mode::Color),
    (30, 7, Mode::Ascii),
    (5, 3, Mode::Color),
    (5, 3, Mode::Ascii),
    (1, 1, Mode::Color),
    (1, 1, Mode::Ascii),
];

/// The two shots the theme test draws: the colour frame and the mono frame over one state, which
/// must hold the same symbols.
const SYSTEM_AND_MONO: &[(u16, u16, Mode)] = &[(80, 24, Mode::Color), (80, 24, Mode::Mono)];

/// The four composer sizes, each in both glyph sets, so the rules and the bare row both land.
const COMPOSER: &[(u16, u16, Mode)] = &[
    (80, 24, Mode::Color),
    (80, 24, Mode::Ascii),
    (24, 8, Mode::Color),
    (24, 8, Mode::Ascii),
    (80, 12, Mode::Color),
    (80, 12, Mode::Ascii),
    (80, 13, Mode::Color),
    (80, 13, Mode::Ascii),
];

/// The four heights the flow tests draw the transcript fixture at, so the window the pane gives it
/// is proven at each height those tests name.
const CHAT_HEIGHTS: &[(u16, u16, Mode)] = &[
    (80, 24, Mode::Color),
    (80, 15, Mode::Color),
    (80, 16, Mode::Color),
    (80, 17, Mode::Color),
];

/// The sizes the bot page's timeline is drawn at: the mockup's main size, the common terminal and
/// that terminal's ASCII and mono frames, so the glyphs' stand-ins and the inkless page are seen.
const BOT_PAGE: &[(u16, u16, Mode)] = &[
    (120, 36, Mode::Color),
    (80, 24, Mode::Color),
    (80, 24, Mode::Ascii),
    (80, 24, Mode::Mono),
];

/// The instant the answer panel's own tests draw against, 2026-11-25T21:14:04Z.
const PANEL_NOW: i64 = 1_795_641_244_000;

/// The five shots every answer panel state is recorded at: the two mockup sizes, the shortest body
/// and the mockup size in the other two glyph modes.
const PANEL_SHOTS: &[(u16, u16, Mode)] = &[
    (80, 24, Mode::Color),
    (120, 40, Mode::Color),
    (80, 12, Mode::Color),
    (80, 24, Mode::Mono),
    (80, 24, Mode::Ascii),
];

/// The phone in one colour tier.
const PHONE: &[(u16, u16, Mode)] = &[(46, 24, Mode::Color)];

/// The low windows where the last line has to win its row.
const SHORT: &[(u16, u16, Mode)] = &[(80, 12, Mode::Color), (32, 12, Mode::Color)];

/// The panel's own shots and the narrow low window, for a card that waits for no choice.
const CLOSED_SHOTS: &[(u16, u16, Mode)] = &[
    (80, 24, Mode::Color),
    (120, 40, Mode::Color),
    (80, 12, Mode::Color),
    (32, 12, Mode::Color),
    (80, 24, Mode::Mono),
    (80, 24, Mode::Ascii),
];

/// The three shots the answer flow's panel is recorded at: the mockup size in each glyph mode.
const FLOW_SHOTS: &[(u16, u16, Mode)] = &[
    (80, 24, Mode::Color),
    (80, 24, Mode::Mono),
    (80, 24, Mode::Ascii),
];

/// The four shots a narrow answer is recorded at: the mockup size, the 60x14 the flow resizes to
/// and the mockup size in the other two glyph modes.
const NARROW_SHOTS: &[(u16, u16, Mode)] = &[
    (80, 24, Mode::Color),
    (60, 14, Mode::Color),
    (80, 24, Mode::Mono),
    (80, 24, Mode::Ascii),
];

/// The eleven shots the command menu is recorded at: five sizes in colour and in ascii plus the
/// mockup size in mono, so the panel is proven at every shape its own test names.
const MENU_SHOTS: &[(u16, u16, Mode)] = &[
    (80, 24, Mode::Color),
    (120, 40, Mode::Color),
    (30, 7, Mode::Color),
    (24, 7, Mode::Color),
    (23, 8, Mode::Color),
    (80, 24, Mode::Ascii),
    (120, 40, Mode::Ascii),
    (30, 7, Mode::Ascii),
    (24, 7, Mode::Ascii),
    (23, 8, Mode::Ascii),
    (80, 24, Mode::Mono),
];

/// The six sizes a tier state is recorded at, each at the 256-colour and the truecolor tier, so a
/// background fill that the 16-colour golden cannot show is pinned at every shape a terminal takes.
const TIER_SIZES: &[(u16, u16, Mode)] = &[
    (80, 24, Mode::C256),
    (120, 40, Mode::C256),
    (140, 40, Mode::C256),
    (46, 36, Mode::C256),
    (92, 12, Mode::C256),
    (24, 8, Mode::C256),
    (80, 24, Mode::Rgb),
    (120, 40, Mode::Rgb),
    (140, 40, Mode::Rgb),
    (46, 36, Mode::Rgb),
    (92, 12, Mode::Rgb),
    (24, 8, Mode::Rgb),
];

/// The two mockup sizes a tier state is recorded at, each in both colour tiers, so the fill and the
/// draw around it are pinned at the shapes most shells open at.
const TIER_PAIR: &[(u16, u16, Mode)] = &[
    (80, 24, Mode::C256),
    (120, 40, Mode::C256),
    (80, 24, Mode::Rgb),
    (120, 40, Mode::Rgb),
];

/// The sizes a long value is read at: a phone held upright, a narrow split and the mockup size.
const VALUE_SHOTS: &[(u16, u16, Mode)] = &[
    (24, 24, Mode::Color),
    (40, 24, Mode::Color),
    (80, 24, Mode::Color),
];

// ───────────────────────────────────────────────────────────────────
// 4. TYPES
// ───────────────────────────────────────────────────────────────────

/// The three style fields one run of cells holds equal.
type Fields = (Color, Color, Modifier);

/// One drawing mode a frame is recorded in.
#[derive(Clone, Copy, Debug)]
enum Mode {
    /// Colour, the mode the screen draws in unless a flag says otherwise.
    Color,
    /// No colour, so every styled run lands on the one foreground.
    Mono,
    /// ASCII glyphs only, so no drawn byte reaches 0x80.
    Ascii,
    /// The 256-colour tier, so a background fill the 16-colour tier cannot show is drawn and pinned.
    C256,
    /// The truecolor tier, so a 24-bit background fill is drawn and pinned.
    Rgb,
}

/// One named state and the sizes and modes it is recorded at.
struct Entry {
    /// The name the block header carries.
    name: String,
    /// The state one shot draws, built at that shot's size so the layout fits it.
    build: Box<dyn Fn(u16, u16) -> State>,
    /// Every size and mode this state is recorded at.
    shots: Vec<(u16, u16, Mode)>,
}

// ───────────────────────────────────────────────────────────────────
// 5. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

impl Mode {
    /// The word the block header carries for this mode.
    fn word(self) -> &'static str {
        match self {
            Mode::Color => "color",
            Mode::Mono => "mono",
            Mode::Ascii => "ascii",
            Mode::C256 => "c256",
            Mode::Rgb => "rgb",
        }
    }

    /// The drawing flags this mode draws with.
    fn options(self) -> Options {
        match self {
            Mode::Color => Options::default(),
            Mode::Mono => Options {
                mono: true,
                ..Options::default()
            },
            Mode::Ascii => Options {
                ascii: true,
                ..Options::default()
            },
            Mode::C256 => Options {
                tier: Tier::C256,
                ..Options::default()
            },
            Mode::Rgb => Options {
                tier: Tier::Rgb,
                ..Options::default()
            },
        }
    }
}

/// The shots every entry of this part is recorded at, so one state is proven at each size and
/// each mode a runtime flag can ask for.
fn shots() -> Vec<(u16, u16, Mode)> {
    vec![
        (80, 24, Mode::Color),
        (120, 40, Mode::Color),
        (24, 8, Mode::Color),
        (80, 24, Mode::Mono),
        (80, 24, Mode::Ascii),
        (120, 40, Mode::Mono),
        (120, 40, Mode::Ascii),
    ]
}

/// Every size from one cell to the largest the too-small test sweeps, so the resize line and the
/// floor are pinned at every shape an operator can shrink the terminal to.
fn small_sizes() -> Vec<(u16, u16, Mode)> {
    (1..=40u16)
        .flat_map(|cols| (1..=10u16).map(move |rows| (cols, rows, Mode::Color)))
        .collect()
}

/// One pane entry, its state built at each shot's size so the frames follow the size they draw at.
fn pane_entry(heading: &'static str) -> Entry {
    Entry {
        name: heading.to_string(),
        build: Box::new(move |cols, rows| pane_support::frame_state(heading, cols, rows)),
        shots: shots(),
    }
}

/// One chat entry, its state built at each shot's size so the frames follow the size they draw at.
fn chat_entry(heading: &'static str) -> Entry {
    Entry {
        name: heading.to_string(),
        build: Box::new(move |cols, rows| chat_support::frame_state(heading, cols, rows)),
        shots: shots(),
    }
}

/// The pane entries: every mockup heading the pane tests draw, then the palette over them, then
/// the list states the pane tests build inline.
fn lists_entries() -> Vec<Entry> {
    let mut headings = pane_support::PANE_FRAMES.to_vec();
    headings.push("Palette and help, filtered");
    let mut entries: Vec<Entry> = headings.into_iter().map(pane_entry).collect();
    entries.extend(state_entries());
    entries
}

/// The chat entries: every mockup heading the chat tests draw, then the states the chat tests build
/// inline.
fn chat_entries() -> Vec<Entry> {
    let mut entries: Vec<Entry> = chat_support::CHAT_FRAMES
        .to_vec()
        .into_iter()
        .map(chat_entry)
        .collect();
    entries.extend(chat_state_entries());
    entries
}

/// The recorded text of every entry: the preamble, then one block per shot.
fn golden_text(entries: &[Entry]) -> String {
    let mut text = String::from(PREAMBLE);
    text.push('\n');
    for entry in entries {
        for &(cols, rows, mode) in &entry.shots {
            record(&mut text, entry, cols, rows, mode);
        }
    }
    text
}

/// The recorded text of the key table: the preamble, then one line per row in the order the screen
/// reads the rows, so a row that moves or reorders fails even when its own fields stay the same.
fn key_table_text() -> String {
    let mut text = String::new();
    push(&mut text, PREAMBLE);
    for (index, row) in bots_tui::keys::rows().enumerate() {
        push(
            &mut text,
            &format!(
                "{index}\t{:?}\t{:?}\t{:?}\t{:?}\t{:?}\t{:?}\t{:?}",
                row.context, row.key, row.when, row.action, row.label, row.line, row.description
            ),
        );
    }
    text
}

/// Appends one shot's block: its header, its rows, its styled runs and its cursor.
///
/// A block keeps every row to its drawn width and then names each run of styled cells, so a
/// change in colour or in a modifier fails even when the symbols stay the same.
fn record(text: &mut String, entry: &Entry, cols: u16, rows: u16, mode: Mode) {
    let state = (entry.build)(cols, rows);
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the golden terminal opens");
    terminal
        .draw(|frame| screens::draw(frame, &state, &mode.options()))
        .expect("the golden frame draws");
    let backend = terminal.backend();
    let buffer = backend.buffer();

    push(
        text,
        &format!("=== {} {cols}x{rows} {}", entry.name, mode.word()),
    );
    for y in 0..rows {
        let row: String = (0..cols).map(|x| buffer[(x, y)].symbol()).collect();
        push(text, row.trim_end_matches(' '));
    }
    for y in 0..rows {
        runs(text, buffer, y, cols);
    }
    if backend.cursor_visible() {
        let cursor = backend.cursor_position();
        push(text, &format!("cursor {},{}", cursor.x, cursor.y));
    }
    text.push('\n');
}

/// Appends one line and the newline that ends it.
fn push(text: &mut String, line: &str) {
    text.push_str(line);
    text.push('\n');
}

/// The style fields of one cell.
fn fields(cell: &Cell) -> Fields {
    (cell.fg, cell.bg, cell.modifier)
}

/// Appends one line per run of cells in a row whose style is not the default.
///
/// A run is the longest stretch of neighbouring cells that shares one foreground, background and
/// modifier, so the number of runs follows the drawing rather than the number of cells.
fn runs(text: &mut String, buffer: &Buffer, y: u16, cols: u16) {
    let mut x = 0u16;
    while x < cols {
        let start = x;
        let first = fields(&buffer[(x, y)]);
        while x < cols && fields(&buffer[(x, y)]) == first {
            x += 1;
        }
        if first != DEFAULT_FIELDS {
            push(
                text,
                &format!(
                    "style {y}:{start}-{} fg={:?} bg={:?} mod={:?}",
                    x - 1,
                    first.0,
                    first.1,
                    first.2
                ),
            );
        }
    }
}

/// The line two texts first differ at, counting from zero.
fn first_difference(left: &str, right: &str) -> Option<usize> {
    let mut left_lines = left.lines();
    let mut right_lines = right.lines();
    let mut index = 0usize;
    loop {
        match (left_lines.next(), right_lines.next()) {
            (None, None) => return None,
            (Some(left), Some(right)) if left == right => index += 1,
            _ => return Some(index),
        }
    }
}

/// One line of a text, counting from zero, or the empty line past its end.
fn line_at(text: &str, index: usize) -> &str {
    text.lines().nth(index).unwrap_or_default()
}

/// The last block header at or above a line, so a failure names the frame that moved.
fn header_at(text: &str, index: usize) -> Option<&str> {
    let mut found = None;
    for (at, line) in text.lines().enumerate() {
        if at > index {
            break;
        }
        if line.starts_with("=== ") {
            found = Some(line);
        }
    }
    found
}

/// The state names a golden file records: every block header without its size and drawing mode.
fn recorded_states(text: &str) -> Vec<String> {
    let mut names: Vec<String> = Vec::new();
    for line in text.lines() {
        let Some(header) = line.strip_prefix("=== ") else {
            continue;
        };
        // A header ends in the size and the mode, so the name is everything before the last two words.
        let Some(name) = header.rsplitn(3, ' ').nth(2) else {
            continue;
        };
        if !names.iter().any(|seen| seen == name) {
            names.push(name.to_string());
        }
    }
    names
}

/// One line that no longer matches its golden file, named with the block it sits under.
fn difference(path: &Path, golden: &str, drawn: &str, index: usize) -> String {
    let header = header_at(drawn, index)
        .or_else(|| header_at(golden, index))
        .unwrap_or("the file head");
    format!(
        "{} line {}, under {header}\n  golden: {:?}\n  drawn:  {:?}\n{REWRITE_HINT}",
        path.display(),
        index + 1,
        line_at(golden, index),
        line_at(drawn, index),
    )
}

/// Compares one golden file against every entry's drawn frames, or rewrites it in write mode.
///
/// The text is recorded twice first, because a frame that cannot draw the same way twice would
/// otherwise be pinned to whichever run wrote the file.
fn check(file_name: &str, entries: &[Entry]) {
    let drawn = golden_text(entries);
    let again = golden_text(entries);
    if let Some(index) = first_difference(&drawn, &again) {
        panic!(
            "{file_name} line {} draws differently on a second recording, so the state is not fixed\n  first:  {:?}\n  second: {:?}",
            index + 1,
            line_at(&drawn, index),
            line_at(&again, index),
        );
    }

    compare_or_write(file_name, &drawn);
}

/// Compares one recorded text against its golden file, or rewrites that file in write mode.
fn compare_or_write(file_name: &str, drawn: &str) {
    let path = Path::new(FOLDER).join(file_name);
    if matches!(std::env::var(WRITE).as_deref(), Ok("1")) {
        if let Some(folder) = path.parent() {
            std::fs::create_dir_all(folder).expect("the golden folder is writable");
        }
        std::fs::write(&path, drawn).expect("the golden file is writable");
        return;
    }

    let golden = match std::fs::read_to_string(&path) {
        Ok(golden) => golden,
        Err(error) if error.kind() == ErrorKind::NotFound => {
            panic!("{} is missing\n{REWRITE_HINT}", path.display())
        }
        Err(error) => panic!("{} did not read: {error}", path.display()),
    };
    if let Some(index) = first_difference(&golden, drawn) {
        panic!("{}", difference(&path, &golden, drawn, index));
    }
}

// ───────────────────────────────────────────────────────────────────
// 6. STATE BUILDERS
// ───────────────────────────────────────────────────────────────────

// The pane tests build most of their list states inline. Each builder here copies the state's own
// lines from the test that draws it, so the golden records the state the test asserts over.

/// The chat tab with the transcript fixture landed for the bot the pane chose.
fn chat_transcript(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
    state.chat_view.bot = Some(BotId("hello".to_string()));
    pane_support::land(&mut state, Payload::Chat(pane_support::chat_fixture()));
    state
}

/// A state on one tab whose status read landed and names no bot.
fn first_run_state(cols: u16, rows: u16) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: pane_support::now(),
        ..State::default()
    };
    pane_support::land(&mut state, Payload::Status(StatusPayload::default()));
    state
}

/// The activity tab with a bot listed, so the check page never draws.
fn repository_with_a_bot(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::land(
        &mut state,
        Payload::Activity(pane_support::activity_fixture()),
    );
    state
}

/// The check page over a repository whose index names the time it was built.
fn index_built(cols: u16, rows: u16) -> State {
    let mut state = first_run_state(cols, rows);
    pane_support::land(
        &mut state,
        Payload::Status(StatusPayload {
            built_at: Some("2026-11-25T21:13:52.000Z".to_string()),
            ..StatusPayload::default()
        }),
    );
    state
}

/// The activity tab before any status read has landed, where no check page draws.
fn no_status_read(cols: u16, rows: u16) -> State {
    State {
        size: Size { cols, rows },
        now: pane_support::now(),
        ..State::default()
    }
}

/// The chat tab showing a message that is not ascii, the bytes a payload may always carry.
fn sweep_chat(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
    state.chat_view.bot = Some(BotId("hello".to_string()));
    pane_support::land(&mut state, Payload::Chat(pane_support::chat_fixture()));
    state.chat.rows.messages[0].text = "caf\u{e9} \u{1f680}".to_string();
    state
}

/// The same transcript with a draft of the same bytes in the composer.
fn sweep_chat_typing(cols: u16, rows: u16) -> State {
    let mut state = sweep_chat(cols, rows);
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = "caf\u{e9} \u{1f680}".to_string();
    state
}

/// The activity tab with the command menu open over its rows.
fn sweep_palette(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
    pane_support::land(
        &mut state,
        Payload::Activity(pane_support::activity_fixture()),
    );
    state.palette = Some(Palette::default());
    state
}

/// The inbox tab with the approval prompt open on its first item.
fn sweep_prompt(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
    let item = pane_support::inbox_fixture()
        .into_iter()
        .next()
        .expect("the inbox fixture holds an item");
    state.overlay = Some(Overlay {
        item_id: item.id.clone(),
        options: item.options.clone(),
        item,
        phase: Phase::Idle,
        buffer: String::new(),
        caret: 0,
        rerun: None,
    });
    open_card_on(&mut state);
    state
}

/// The activity tab with its status read failed, so the header row carries the flag.
fn failed_status(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::fail(&mut state, Surface::Status);
    state
}

/// The bots list when the first read of the questions failed, so only the status read says who
/// was asked.
fn failed_questions(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::fail(&mut state, Surface::Inbox);
    state.zone = Zone::Panel;
    state
}

/// The chat state the composer draws: a chosen bot, its transcript and a typed line.
fn composer_state(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
    state.chat_view.bot = Some(BotId("hello".to_string()));
    pane_support::land(&mut state, Payload::Chat(pane_support::chat_fixture()));
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = "zq7".to_string();
    state
}

/// The chat tab before any typing, on a body of one row the composer fills alone.
fn one_row_chat(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
    state.chat_view.bot = Some(BotId("hello".to_string()));
    pane_support::land(&mut state, Payload::Chat(pane_support::chat_fixture()));
    state
}

/// The same one-row body after the conversation read failed, so the composer row names an age.
fn one_row_chat_stale(cols: u16, rows: u16) -> State {
    let mut state = one_row_chat(cols, rows);
    pane_support::land_stale(&mut state, Payload::Chat(pane_support::chat_fixture()));
    state
}

// The chat tests build their states inline as well. The helpers and builders below copy those
// lines, so each frame records the state the test asserts over, including the key presses the test
// reduces through `update` to reach it.

/// A status payload listing one bot row per id, in the order given.
fn status_listing(bots: &[&str]) -> StatusPayload {
    StatusPayload {
        rows: bots
            .iter()
            .map(|bot_id| StatusRow {
                kind: "bot".to_string(),
                bot_id: (*bot_id).to_string(),
                ..StatusRow::default()
            })
            .collect(),
        ..StatusPayload::default()
    }
}

/// A state on the page with three bots listed and none chosen, so the page asks for one.
fn chat_three_bots(cols: u16, rows: u16) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: chat_support::now(),
        ..State::default()
    };
    chat_support::land(
        &mut state,
        Surface::Status,
        Payload::Status(status_listing(&["alpha", "charlie", "delta"])),
    );
    state
}

/// The chat tab with the transcript fixture landed and an empty draft being typed.
fn chat_empty_draft(cols: u16, rows: u16) -> State {
    let mut state = chat_support::base(cols, rows);
    chat_support::land_chat(&mut state, "chat-transcript.json");
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = String::new();
    state
}

/// The same empty draft after one typed character, which takes the hint away.
fn chat_one_character(cols: u16, rows: u16) -> State {
    let mut state = chat_empty_draft(cols, rows);
    update(&mut state, Msg::Key(Key::Char('x')));
    state
}

/// The same transcript with an empty draft and a send in flight, so the hint stays away.
fn chat_sending_empty_draft(cols: u16, rows: u16) -> State {
    let mut state = chat_empty_draft(cols, rows);
    state.chat_view.sending = Some(ChatSending {
        bot: chat_support::hello(),
        text: "is the release ready?".to_string(),
        removed: 0,
        started_at: chat_support::now(),
    });
    state
}

/// The transcript fixture with zq7 in the composer, so the caret sits after it.
fn chat_typing_zq7(cols: u16, rows: u16) -> State {
    let mut state = chat_support::base(cols, rows);
    chat_support::land_chat(&mut state, "chat-transcript.json");
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = "zq7".to_string();
    state.chat_view.caret = state.chat_view.draft.chars().count();
    state
}

/// The transcript fixture with hi in the composer, which is where the cursor test starts.
fn chat_typing_hi(cols: u16, rows: u16) -> State {
    let mut state = chat_support::base(cols, rows);
    chat_support::land_chat(&mut state, "chat-transcript.json");
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = "hi".to_string();
    state.chat_view.caret = state.chat_view.draft.chars().count();
    state
}

/// The same draft after Esc, which leaves typing and keeps the line.
fn chat_typing_left(cols: u16, rows: u16) -> State {
    let mut state = chat_typing_hi(cols, rows);
    update(&mut state, Msg::Key(Key::Esc));
    state
}

/// The same draft being typed under an open palette, where the cursor is hidden.
fn chat_typing_under_palette(cols: u16, rows: u16) -> State {
    let mut state = chat_typing_left(cols, rows);
    state.chat_view.mode = ChatMode::Typing;
    state.palette = Some(Palette::default());
    state
}

/// The same draft being typed on the activity tab, where the chat composer is not drawn.
fn chat_typing_on_another_tab(cols: u16, rows: u16) -> State {
    let mut state = chat_typing_left(cols, rows);
    state.chat_view.mode = ChatMode::Typing;
    state
}

/// A chat tab state whose status lists the bots digest and hello, with no bot chosen.
fn two_bot_state(cols: u16, rows: u16) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: chat_support::now(),
        ..State::default()
    };
    chat_support::land(
        &mut state,
        Surface::Status,
        Payload::Status(status_listing(&["digest", "hello"])),
    );
    state
}

/// One conversation of the last list read, with its name and the time it was last written to.
fn conversation(name: &str, at: &str) -> ConversationSummary {
    ConversationSummary {
        conversation_id: name.to_string(),
        last_message_at: at.to_string(),
        ..ConversationSummary::default()
    }
}

/// Lands one bot's conversation list as that bot's newest good read, as the worker's reply does.
fn land_conversations(state: &mut State, bot: &BotId, conversations: Vec<ConversationSummary>) {
    update(
        state,
        Msg::ConversationsListed {
            bot: bot.clone(),
            outcome: Ok(Read {
                payload: Payload::Conversations(conversations),
                warning: None,
            }),
        },
    );
}

/// The command menu on the hello bot's page while a named conversation is shown, filtered to the
/// conversation entries: the bot's own conversation first, then the named ones the page does not
/// show, each by its title or its id.
fn chat_menu_lists_conversations(cols: u16, rows: u16) -> State {
    let mut state = two_bot_state(cols, rows);
    state.chat_view.bot = Some(chat_support::hello());
    state.chat_view.conversation = Some("standup".to_string());
    update(&mut state, Msg::Key(Key::Ctrl('p')));
    land_conversations(
        &mut state,
        &chat_support::hello(),
        vec![
            conversation("standup", "2026-11-25T21:10:00.000Z"),
            conversation("retro", "2026-11-25T21:08:00.000Z"),
            conversation("hello", "2026-11-25T21:04:00.000Z"),
        ],
    );
    for c in "conv".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    state
}

/// A state at one size on the chat tab with the transcript fixture landed.
fn chat_state(cols: u16, rows: u16) -> State {
    let mut state = chat_support::base(cols, rows);
    chat_support::land_chat(&mut state, "chat-transcript.json");
    state
}

/// The hello bot's page as one timeline: the transcript fixture with its timeline landed, so the
/// schedule line, a day line, the runs and the open question's card draw among the turns.
fn bot_page_timeline(cols: u16, rows: u16) -> State {
    let mut state = chat_state(cols, rows);
    chat_support::land_show(&mut state, Ok(chat_support::timeline("show-hello.json")));
    state
}

/// The bots list a narrow terminal goes to from the hello bot's page.
fn bots_list(cols: u16, rows: u16) -> State {
    let mut state = bot_page_timeline(cols, rows);
    update(&mut state, Msg::Key(Key::Tab));
    state
}

/// The hello bot's page while a bypass for it is live: the mark on its panel row and at the right of
/// its schedule line.
fn bot_page_bypass(cols: u16, rows: u16) -> State {
    let mut state = bot_page_timeline(cols, rows);
    state.grants.rows = vec![StandingGrant {
        grant_id: "hello.bypass".to_string(),
        bot_id: "hello".to_string(),
        kind: "bypass".to_string(),
        granted_by: "ada".to_string(),
        granted_at: "2026-11-25T21:12:04.000Z".to_string(),
        expires_at: "2026-11-26T01:14:04.000Z".to_string(),
        covers: Default::default(),
        action: Default::default(),
        target: Default::default(),
        item_id: Default::default(),
        question: Default::default(),
        uses: Default::default(),
        max_uses: Default::default(),
        last_used_at: Default::default(),
        last_run_id: Default::default(),
        state: Default::default(),
        ended_because: Default::default(),
    }];
    state
}

/// The bots panel over names that share a long start, with the keys: two that wait, one that
/// failed under a live bypass, one at work and one that finished.
fn long_bot_names(cols: u16, rows: u16) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: chat_support::now(),
        zone: Zone::Panel,
        ..State::default()
    };
    let bot = |id: &str, failure: Option<&str>| StatusRow {
        kind: "bot".to_string(),
        bot_id: id.to_string(),
        state: "idle".to_string(),
        last_run: Some(StatusLastRun {
            dispatched_at: Some("2026-11-25T20:14:04.000Z".to_string()),
            exit_class: failure.map(|_| "environment".to_string()),
            exit_reason: failure.map(str::to_string),
            ..StatusLastRun::default()
        }),
        ..StatusRow::default()
    };
    chat_support::land(
        &mut state,
        Surface::Status,
        Payload::Status(StatusPayload {
            rows: vec![
                bot("spec-factory-builder-checkout", None),
                bot("spec-factory-builder-payments", None),
                bot("nightly-dependency-audit", Some("push rejected")),
                bot("spec-factory-reviewer", None),
                bot("spec-factory-planner", None),
            ],
            ..StatusPayload::default()
        }),
    );
    let item = |id: &str, bot: &str, question: &str| InboxItem {
        id: ItemId(id.to_string()),
        bot_id: bot.to_string(),
        question: question.to_string(),
        state: ItemState::Open,
        at: "2026-11-25T21:08:04.000Z".to_string(),
        facts: approval_of(question, None),
        ..InboxItem::default()
    };
    state.inbox.rows = vec![
        item(
            "20261125T210804Z-10a9b8c7",
            "spec-factory-builder-checkout",
            "The plan reaches past the approved scope. Should I widen the scope to include it?",
        ),
        item(
            "20261125T210804Z-20a9b8c7",
            "spec-factory-builder-payments",
            "Choose a retry limit.",
        ),
    ];
    state.grants.rows = vec![StandingGrant {
        grant_id: "nightly.bypass".to_string(),
        bot_id: "nightly-dependency-audit".to_string(),
        kind: "bypass".to_string(),
        granted_by: "ada".to_string(),
        granted_at: "2026-11-25T21:12:04.000Z".to_string(),
        expires_at: "2026-11-26T01:14:04.000Z".to_string(),
        covers: Default::default(),
        action: Default::default(),
        target: Default::default(),
        item_id: Default::default(),
        question: Default::default(),
        uses: Default::default(),
        max_uses: Default::default(),
        last_used_at: Default::default(),
        last_run_id: Default::default(),
        state: Default::default(),
        ended_because: Default::default(),
    }];
    state.activity = Remote {
        rows: vec![ActivityGroup {
            id: "working".to_string(),
            title: "Working".to_string(),
            rows: vec![ActivityRow {
                bot_id: "spec-factory-reviewer".to_string(),
                state: RunState::Working,
                at: "2026-11-25T21:00:04.000Z".to_string(),
                ..ActivityRow::default()
            }],
        }],
        last_ok_at: Some(state.now),
        ..Remote::default()
    };
    state
}

/// The hello bot's page after its runs did not read: the muted line under the schedule and the
/// turns kept.
fn bot_page_runs_unavailable(cols: u16, rows: u16) -> State {
    let mut state = chat_state(cols, rows);
    let mut shown = chat_support::timeline("show-hello.json");
    shown.runs = "error".to_string();
    shown
        .entries
        .retain(|entry| !matches!(entry, bots_tui::model::TimelineEntry::Run(_)));
    chat_support::land_show(&mut state, Ok(shown));
    state
}

/// The hello page with its question and a second bot's waiting, after the next-waiting key opened
/// hello's card and an arrow chose `Yes`, so the next Enter sends it.
fn bot_page_card_armed(cols: u16, rows: u16) -> State {
    let mut state = bot_page_timeline(cols, rows);
    let ask = |id: &str, bot: &str, question: &str, at: &str, options: &[&str]| InboxItem {
        id: ItemId(id.to_string()),
        bot_id: bot.to_string(),
        question: question.to_string(),
        state: ItemState::Open,
        at: at.to_string(),
        options: options.iter().map(|option| option.to_string()).collect(),
        expires_at: "2026-11-26T21:12:04.000Z".to_string(),
        facts: answer_of(question),
        ..InboxItem::default()
    };
    state.inbox.rows = vec![
        InboxItem {
            facts: approval_of("Ship the release?", Some("git push --tags")),
            ..ask(
                "20261125T211204Z-7c1e9a40",
                "hello",
                "Ship the release?",
                "2026-11-25T21:12:04.000Z",
                &[],
            )
        },
        ask(
            "20261125T210504Z-3f9d2b11",
            "digest",
            "Which channel?",
            "2026-11-25T21:05:04.000Z",
            &["email", "chat"],
        ),
    ];
    for key in [Key::Ctrl('n'), Key::Down, Key::Enter] {
        press_and_show(&mut state, key);
    }
    assert_eq!(chosen(&state), Some(Answer::Yes), "no Yes was chosen");
    state
}

/// The answer the open card has chosen.
fn chosen(state: &State) -> Option<Answer> {
    state.card.as_ref().and_then(|card| card.chosen())
}

/// Reduces one key and notes what the frame drawn after it shows of the open question, as the loop
/// does, because an answer leaves only after such a frame.
fn press_and_show(state: &mut State, key: Key) {
    update(state, Msg::Key(key));
    land_change(state);
    bots_tui::layout::chat::card_drawn(state);
    state.footer_unseen = false;
}

/// Lands the read of the run behind the open question, which changed nothing. A yes waits for it.
fn land_change(state: &mut State) {
    let Some(open) = state.overlay.as_ref() else {
        return;
    };
    let run_id = open.item_id.0.clone();
    let read = state.overlay_view.run.as_ref();
    if read.is_some_and(|read| read.run_id == run_id && read.detail.is_some()) {
        return;
    }
    let detail = RunDetail {
        run_id: run_id.clone(),
        ..RunDetail::default()
    };
    state.overlay_view.run = Some(RunRead {
        run_id,
        detail: Some(detail),
        error: None,
    });
    let item = open.item.clone();
    let facts = state.card_facts(&item);
    if let Some(card) = state.card.as_mut() {
        card.update(facts);
    }
}

/// The hello page with one long question open that no small window holds beside its answers: 260
/// characters and three answers, the first of which wraps in a narrow window.
fn question_unread(cols: u16, rows: u16) -> State {
    let mut state = bot_page_timeline(cols, rows);
    let id = ItemId("20261125T211304Z-10a9b8c7".to_string());
    state.inbox.rows = vec![InboxItem {
        id: id.clone(),
        bot_id: "hello".to_string(),
        question: "The live view plan covers one screen, but the review found that small windows \
                   and narrow boards break the same way. Should this run widen the scope of 014 to \
                   fix both, or keep the plan as written and hand the small windows to a new spec \
                   that starts later?"
            .to_string(),
        state: ItemState::Open,
        at: "2026-11-25T21:12:04.000Z".to_string(),
        options: vec![
            "Widen the scope of 014 and keep building".to_string(),
            "Split it into a new spec".to_string(),
            "Stop the run".to_string(),
        ],
        expires_at: "2026-11-26T01:14:04.000Z".to_string(),
        facts: answer_of(
            "The live view plan covers one screen, but the review found that small windows and \
             narrow boards break the same way. Should this run widen the scope of 014 to fix \
             both, or keep the plan as written and hand the small windows to a new spec that \
             starts later?",
        ),
        ..InboxItem::default()
    }];
    press_and_show(&mut state, Key::Ctrl('n'));
    assert!(state.overlay_view.on_card, "Ctrl+N opened no question");
    state
}

/// The same question after `Enter` read on to the last line and the first answer was chosen.
fn question_read(cols: u16, rows: u16) -> State {
    let mut state = question_unread(cols, rows);
    read_to_the_end(&mut state);
    press_and_show(&mut state, Key::Char('1'));
    state
}

/// The same question read to its end with an answer of the operator's own, up for review.
fn question_typed(cols: u16, rows: u16) -> State {
    let mut state = question_unread(cols, rows);
    read_to_the_end(&mut state);
    for c in "widen it, but keep the phone sizes".chars() {
        press_and_show(&mut state, Key::Char(c));
    }
    state
}

/// Presses `Enter` for as long as it reads on, so the frame shows the last line.
fn read_to_the_end(state: &mut State) {
    for _ in 0..40 {
        if state
            .card
            .as_ref()
            .is_some_and(|card| card.unread().is_none())
        {
            return;
        }
        press_and_show(state, Key::Enter);
    }
    panic!(
        "the question never came to its end at {:?}: top {} card {:?}",
        state.size, state.overlay_view.top, state.card
    );
}

/// The same page after Enter sent the approval and it landed: the receipt names the
/// next bot that waits, and the page keeps showing hello.
fn bot_page_receipt(cols: u16, rows: u16) -> State {
    let mut state = bot_page_card_armed(cols, rows);
    press_and_show(&mut state, Key::Enter);
    on_answered(
        &mut state,
        ItemId("20261125T211204Z-7c1e9a40".to_string()),
        "approve".to_string(),
        Scope::Once,
        Ok(bots_tui::state::AnswerOk { warning: None }),
    );
    state
}

/// The chat the mockups draw at their main size: a send at work under the transcript, the next
/// line typed in the input and the checkout on `main`, so the frame shows every part the chat
/// draws at once.
fn mockup_main_chat(cols: u16, rows: u16) -> State {
    let mut state = chat_support::frame_state("Chat, sending", cols, rows);
    state.chat_view.draft = "and which of those threads block the release?".to_string();
    state.chat_view.caret = state.chat_view.draft.chars().count();
    state.branch = Some("main".to_string());
    state
}

/// The chat the mockups draw for a refused send: the operator typed a line and sent it, the CLI
/// refused it, and the text came back into the input while its failed turn stands at the foot of
/// the transcript. The state is reached through the reducer, as the operator would reach it.
fn mockup_refused_send(cols: u16, rows: u16) -> State {
    let mut state = chat_support::frame_state("Chat, loaded", cols, rows);
    state.branch = Some("main".to_string());
    let text = "@digest summarize the open review threads";
    update(&mut state, Msg::Key(Key::Enter));
    for c in text.chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    update(&mut state, Msg::Key(Key::Enter));
    update(
        &mut state,
        Msg::ChatSent {
            bot: BotId("hello".to_string()),
            conversation: None,
            text: text.to_string(),
            outcome: Err(ChatError {
                kind: FailKind::Exit(4),
                line: "Not sent: the bots listener is not running".to_string(),
            }),
        },
    );
    state
}

/// The transcript fixture read in the full-screen viewer its slash command opens.
fn chat_viewer(cols: u16, rows: u16) -> State {
    let mut state = chat_state(cols, rows);
    pane_support::press(&mut state, Key::Ctrl('p'));
    for c in "transcript".chars() {
        pane_support::press(&mut state, Key::Char(c));
    }
    pane_support::press(&mut state, Key::Enter);
    assert!(state.viewer.is_some(), "the slash command opened no viewer");
    state
}

/// A reply drawn as markdown: a heading, a list with bold and italic, a highlighted rust block,
/// a diff block and inline code.
fn chat_rendered_reply(cols: u16, rows: u16) -> State {
    let mut state = chat_support::base(cols, rows);
    chat_support::land(
        &mut state,
        Surface::Chat,
        Payload::Chat(transcript_of(&[
            (Role::Human, "what is the **plan**?"),
            (
                Role::Bot,
                "# The plan\n- **first** step\n- second *step*\n```rust\nfn main() {\n    let s = \"hi\"; // greet\n}\n```\n```diff\n-old\n+new\n```\nDone with `ci.yml`.",
            ),
        ])),
    );
    state
}

/// The transcript fixture with this line typed at the composer, so the caret ends past it.
fn typing_state(cols: u16, rows: u16, text: &str) -> State {
    let mut state = chat_state(cols, rows);
    state.chat_view.mode = ChatMode::Typing;
    for c in text.chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    state
}

/// The transcript fixture after a short line was sent and three ticks counted under it. The bot's
/// question comes in after the send, because a line sent under a question answers it instead.
fn chat_after_a_send(cols: u16, rows: u16) -> State {
    let mut state = chat_state(cols, rows);
    let started = state.now;
    state.chat_view.mode = ChatMode::Typing;
    for c in "ping".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    let questions = std::mem::take(&mut state.inbox.rows);
    update(&mut state, Msg::Key(Key::Enter));
    state.inbox.rows = questions;
    for step in 1..=3 {
        update(
            &mut state,
            Msg::Tick {
                now: started + step * 1_000,
            },
        );
    }
    state
}

/// A transcript of ten messages, alternating human and bot, each with its own short text.
fn ten_messages() -> Transcript {
    let messages = (1..=10)
        .map(|index| Message {
            id: format!("m{index}"),
            bot_id: chat_support::HELLO.to_string(),
            role: if index % 2 == 1 {
                Role::Human
            } else {
                Role::Bot
            },
            text: format!("msg-{index:02}"),
            at: chat_support::NOW.to_string(),
            run_id: None,
            by: if index % 2 == 1 {
                "ada".to_string()
            } else {
                "bot".to_string()
            },
        })
        .collect();
    Transcript {
        version: 1,
        conversation_id: chat_support::HELLO.to_string(),
        messages,
    }
}

/// A conversation of the given messages, in file order, so a test reads the history it sets.
fn transcript_of(messages: &[(Role, &str)]) -> Transcript {
    Transcript {
        version: 1,
        conversation_id: chat_support::HELLO.to_string(),
        messages: messages
            .iter()
            .enumerate()
            .map(|(index, (role, text))| Message {
                id: format!("m{index}"),
                bot_id: chat_support::HELLO.to_string(),
                role: role.clone(),
                text: (*text).to_string(),
                at: chat_support::NOW.to_string(),
                run_id: None,
                by: if *role == Role::Human {
                    "ada".to_string()
                } else {
                    "bot".to_string()
                },
            })
            .collect(),
    }
}

/// The chat tab with ten numbered messages landed, alternating human and bot.
fn ten_message_chat(cols: u16, rows: u16) -> State {
    let mut state = chat_support::base(cols, rows);
    chat_support::land(&mut state, Surface::Chat, Payload::Chat(ten_messages()));
    state
}

/// The chat tab with the three-message conversation a fresh history is filled from.
fn three_line_chat(cols: u16, rows: u16) -> State {
    let mut state = chat_support::base(cols, rows);
    chat_support::land(
        &mut state,
        Surface::Chat,
        Payload::Chat(transcript_of(&[
            (Role::Human, "first line"),
            (Role::Bot, "reply"),
            (Role::Human, "second line"),
        ])),
    );
    state
}

/// The same conversation after a fourth human line landed.
fn four_line_chat(cols: u16, rows: u16) -> State {
    let mut state = chat_support::base(cols, rows);
    chat_support::land(
        &mut state,
        Surface::Chat,
        Payload::Chat(transcript_of(&[
            (Role::Human, "first line"),
            (Role::Bot, "reply"),
            (Role::Human, "second line"),
            (Role::Human, "third line"),
        ])),
    );
    state
}

/// A four-message conversation that fits its window whole, so no row counts what is above it.
fn fitting_chat(cols: u16, rows: u16) -> State {
    let mut state = chat_support::base(cols, rows);
    chat_support::land(
        &mut state,
        Surface::Chat,
        Payload::Chat(transcript_of(&[
            (Role::Human, "first line"),
            (Role::Bot, "reply"),
            (Role::Human, "second line"),
            (Role::Bot, "second reply"),
        ])),
    );
    state
}

/// A draft of exactly `len` characters: `first`, numbered words and `last`, one space between.
fn draft_of(len: usize, first: &str, last: &str) -> String {
    let mut words: Vec<String> = vec![first.to_string()];
    let mut index = 0;
    loop {
        let mut candidate = words.clone();
        candidate.push(format!("w{index:04}"));
        candidate.push(last.to_string());
        let width: usize = candidate.iter().map(String::len).sum::<usize>() + candidate.len() - 1;
        if width > len {
            break;
        }
        words.push(format!("w{index:04}"));
        index += 1;
        if width == len {
            break;
        }
    }
    words.push(last.to_string());
    let mut draft = words.join(" ");
    if draft.len() < len {
        // The numbered words leave a remainder, so the last of them grows to the exact length.
        let grow = len - draft.len();
        let at = words.len().saturating_sub(2);
        words[at].push_str(&"z".repeat(grow));
        draft = words.join(" ");
    }
    assert_eq!(draft.len(), len, "{draft:?}");
    draft
}

/// The alternate human and bot messages the window sweep builds, numbered from one.
fn numbered_messages(count: usize) -> Vec<(Role, String)> {
    (1..=count)
        .map(|index| {
            let role = if index % 2 == 1 {
                Role::Human
            } else {
                Role::Bot
            };
            (role, format!("msg-{index:02}"))
        })
        .collect()
}

/// The chat tab with this many numbered messages landed.
fn numbered_chat(cols: u16, rows: u16, count: usize) -> State {
    let messages = numbered_messages(count);
    let pairs: Vec<(Role, &str)> = messages
        .iter()
        .map(|(role, text)| (role.clone(), text.as_str()))
        .collect();
    let mut state = chat_support::base(cols, rows);
    chat_support::land(
        &mut state,
        Surface::Chat,
        Payload::Chat(transcript_of(&pairs)),
    );
    state
}

/// The chat tab with three messages, the middle one long enough to wrap over the window.
fn long_message_chat(cols: u16, rows: u16) -> State {
    let long = draft_of(200, "alphaword", "omegaword");
    let mut state = chat_support::base(cols, rows);
    chat_support::land(
        &mut state,
        Surface::Chat,
        Payload::Chat(transcript_of(&[
            (Role::Human, "msg-01"),
            (Role::Bot, long.as_str()),
            (Role::Human, "msg-03"),
        ])),
    );
    state
}

// The shell render tests and the view's own unit tests build their states inline as well. The
// helpers and builders below copy those lines, so each frame records the state its test asserts
// over. A test that draws one part alone is recorded here as the whole frame of that state, which
// is how the tab bar and the banner row land in a file the shell draws.

/// The instant a test names, parsed so a bad literal fails loudly.
fn at(text: &str) -> i64 {
    parse_utc(text).expect("the instant parses")
}

/// A status payload with this many bot rows and one needs-you row.
fn bots(n: usize) -> StatusPayload {
    let mut rows: Vec<StatusRow> = (0..n)
        .map(|_| StatusRow {
            kind: "bot".to_string(),
            ..StatusRow::default()
        })
        .collect();
    rows.push(StatusRow {
        kind: "needs-you".to_string(),
        ..StatusRow::default()
    });
    StatusPayload {
        updated_at: Some("2026-11-25T21:13:52.000Z".to_string()),
        stale: false,
        rows,
        ..StatusPayload::default()
    }
}

/// A state that has seen one resize, with a status read that landed twelve seconds ago.
fn shell(cols: u16, rows: u16) -> State {
    let now = at("2026-11-25T21:14:04.000Z");
    State {
        size: Size { cols, rows },
        now,
        status: Remote {
            rows: bots(4),
            last_ok_at: Some(now),
            ..Remote::default()
        },
        inbox: Remote {
            last_ok_at: Some(now),
            ..Remote::default()
        },
        ..State::default()
    }
}

/// The shell on the Chat tab with no bot chosen, so the pane draws its own empty form.
fn shell_on_chat(cols: u16, rows: u16) -> State {
    State {
        ..shell(cols, rows)
    }
}

/// The Chat tab with the `hello` bot chosen, which both footer lines name.
fn chat_with_bot(cols: u16, rows: u16) -> State {
    let mut state = shell_on_chat(cols, rows);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state
}

/// The same tab in typing mode, where the footer trades the tab keys for the draft keys.
fn chat_typing(cols: u16, rows: u16) -> State {
    let mut state = chat_with_bot(cols, rows);
    state.chat_view.mode = ChatMode::Typing;
    state
}

/// A send in flight fourteen seconds in, whose run reached the tool step, so the working line names
/// the step beside the seconds and the stop key.
fn chat_sending_at_a_step(cols: u16, rows: u16) -> State {
    let mut state = chat_sending_empty_draft(cols, rows);
    if let Some(sending) = state.chat_view.sending.as_mut() {
        sending.started_at = state.now - 14_000;
    }
    state.chat_view.send_step = Some("using a tool".to_string());
    state
}

/// The transcript with its last reply the one a run the operator stopped appends, which draws as
/// stopped by you behind the stopped mark rather than as a failure.
fn chat_stopped_by_you(cols: u16, rows: u16) -> State {
    let mut state = chat_empty_draft(cols, rows);
    if let Some(last) = state
        .chat
        .rows
        .messages
        .iter_mut()
        .rfind(|message| message.role == Role::Bot)
    {
        last.text = "failed: stopped-by-operator".to_string();
    }
    state
}

/// The same tab with a line in flight, where the footer drops the send key until the send lands.
fn chat_sending(cols: u16, rows: u16) -> State {
    let mut state = chat_typing(cols, rows);
    state.chat_view.sending = Some(ChatSending {
        bot: BotId("hello".to_string()),
        text: "hi".to_string(),
        removed: 0,
        started_at: state.now,
    });
    state
}

/// The shell with the approval prompt open on an item whose choices and phase the caller names.
fn prompt_state(cols: u16, rows: u16, options: Vec<String>, phase: Phase) -> State {
    let mut state = State {
        ..shell(cols, rows)
    };
    // The answer only ever opens as the card on its bot's page, so the record draws it there.
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.overlay_view.on_card = true;
    state.overlay = Some(Overlay {
        item_id: ItemId("x".to_string()),
        options,
        // The item carries the overlay's own id, as every prompt the screen opens does, so the
        // page finds the card it draws.
        item: InboxItem {
            id: ItemId("x".to_string()),
            bot_id: "hello".to_string(),
            ..InboxItem::default()
        },
        phase,
        buffer: String::new(),
        caret: 0,
        rerun: None,
    });
    open_card_on(&mut state);
    state
}

/// The shell at a size below the floor, where the resize line is the only row the frame draws.
fn below_the_floor(cols: u16, rows: u16) -> State {
    let mut state = shell(80, 24);
    state.size = Size { cols, rows };
    state
}

/// The shell with three bots landed, so the header counts the bot rows and not the needs-you row.
fn header_three_bots(cols: u16, rows: u16) -> State {
    let mut state = shell(cols, rows);
    state.status.rows = bots(3);
    state
}

/// The shell with three bots behind a stale index, so the header draws the age twice.
fn header_stale_index(cols: u16, rows: u16) -> State {
    let mut state = shell(cols, rows);
    state.status.rows = bots(3);
    state.status.rows.stale = true;
    state.now = at("2026-11-25T21:15:52.000Z");
    state
}

/// The shell with one listener up and three down, so the header names each channel that is down.
fn header_listener_down(cols: u16, rows: u16) -> State {
    let mut state = shell(cols, rows);
    state.status.rows.listeners = vec![
        ListenerRow {
            identity: "skilled-scratch/hello".to_string(),
            channel: "telegram".to_string(),
            state: "up".to_string(),
            since: Some("2026-11-25T08:00:00.000Z".to_string()),
        },
        ListenerRow {
            identity: "skilled-scratch/hello".to_string(),
            channel: "slack".to_string(),
            state: "down".to_string(),
            since: None,
        },
        ListenerRow {
            identity: "skilled-scratch/hello".to_string(),
            channel: "signal".to_string(),
            state: "down".to_string(),
            since: None,
        },
        ListenerRow {
            identity: "skilled-scratch/other".to_string(),
            channel: "telegram".to_string(),
            state: "down".to_string(),
            since: None,
        },
    ];
    state
}

/// The shell with a stale index over one down listener, where the stale label wins the row.
fn header_stale_over_a_listener(cols: u16, rows: u16) -> State {
    let mut state = shell(cols, rows);
    state.status.rows.listeners = vec![ListenerRow {
        identity: "skilled-scratch/hello".to_string(),
        channel: "slack".to_string(),
        state: "down".to_string(),
        since: None,
    }];
    state.status.rows.stale = true;
    state.now = at("2026-11-25T21:15:52.000Z");
    state
}

/// The shell with a landed count behind a failed status read, so the row keeps the count and flags
/// the failure beside it.
fn header_failed_status(cols: u16, rows: u16) -> State {
    let mut state = shell(cols, rows);
    state.status = Remote {
        generation: 1,
        ..Remote::default()
    };
    on_fetched(
        &mut state,
        Surface::Status,
        1,
        Ok(Read {
            payload: Payload::Status(bots(3)),
            warning: None,
        }),
    );
    state.status.generation = 2;
    on_fetched(
        &mut state,
        Surface::Status,
        2,
        Err(ReadError {
            kind: FailKind::Exit(1),
            line: "bots: index locked".to_string(),
        }),
    );
    state
}

/// The shell with a two-line failure recorded, so the status row has to keep the first line alone.
fn status_row_first_line(cols: u16, rows: u16) -> State {
    let mut state = shell(cols, rows);
    state.last_error = Some(StatusLine {
        source: Source::Read(Surface::Inbox),
        text: "bots: index locked\nsecond line".to_string(),
    });
    state
}

/// The shell with a failure carrying an escape sequence, which the status row has to replace.
fn status_row_controls(cols: u16, rows: u16) -> State {
    let mut state = shell(cols, rows);
    state.last_error = Some(StatusLine {
        source: Source::Read(Surface::Inbox),
        text: "bots: bad\u{1b}[2Jvalue".to_string(),
    });
    state
}

/// The shell with two working rows behind a read thirty-eight seconds old, so the status row
/// counts them and names the age of the read it came from. Each working row carries the dispatch
/// instant the runtime sends, so the rows draw how long their runs have worked.
fn status_row_working(cols: u16, rows: u16) -> State {
    let read_at = at("2026-11-25T21:14:04.000Z");
    let mut state = shell(cols, rows);
    state.now = read_at + 38_000;
    state.activity = Remote {
        rows: vec![ActivityGroup {
            id: "today".to_string(),
            title: "Today".to_string(),
            rows: vec![
                ActivityRow {
                    bot_id: "hello".to_string(),
                    state: RunState::Working,
                    at: "2026-11-25T21:11:04.000Z".to_string(),
                    ..ActivityRow::default()
                },
                ActivityRow {
                    bot_id: "digest".to_string(),
                    state: RunState::Working,
                    at: "2026-11-25T21:14:00.000Z".to_string(),
                    ..ActivityRow::default()
                },
                ActivityRow {
                    bot_id: "archive".to_string(),
                    state: RunState::Done,
                    ..ActivityRow::default()
                },
            ],
        }],
        last_ok_at: Some(read_at),
        ..Remote::default()
    };
    state
}

/// The same working count under a failed activity read, where the failure line takes the row.
fn status_row_failure_over_working(cols: u16, rows: u16) -> State {
    let mut state = status_row_working(cols, rows);
    state.last_error = Some(StatusLine {
        source: Source::Read(Surface::Activity),
        text: "bots: activity failed".to_string(),
    });
    state
}

/// One inbox item in the given state, for the banner's count.
fn banner_item(id: &str, state: ItemState) -> InboxItem {
    InboxItem {
        id: ItemId(id.to_string()),
        state,
        ..InboxItem::default()
    }
}

/// A state whose inbox read landed these items at the epoch, which is the banner test's fixture.
fn banner_state(cols: u16, rows: u16, items: Vec<InboxItem>) -> State {
    State {
        size: Size { cols, rows },
        inbox: Remote {
            rows: items,
            last_ok_at: Some(0),
            ..Remote::default()
        },
        ..State::default()
    }
}

/// One open item, so the banner counts one pending approval.
fn banner_one_open(cols: u16, rows: u16) -> State {
    banner_state(cols, rows, vec![banner_item("a", ItemState::Open)])
}

/// Two open items beside an expired one the count leaves out.
fn banner_two_open(cols: u16, rows: u16) -> State {
    banner_state(
        cols,
        rows,
        vec![
            banner_item("a", ItemState::Open),
            banner_item("b", ItemState::Open),
            banner_item("c", ItemState::Expired),
        ],
    )
}

/// The two open items with the first marked answered, so the count drops back to one.
fn banner_answered(cols: u16, rows: u16) -> State {
    State {
        answered: vec![AnsweredRow {
            id: ItemId("a".to_string()),
            outcome: Outcome::Approved,
            inbox_generation: 0,
        }],
        ..banner_two_open(cols, rows)
    }
}

/// A state that has seen one resize and landed no read, so every band draws its empty form.
fn sized(cols: u16, rows: u16) -> State {
    State {
        size: Size { cols, rows },
        ..State::default()
    }
}

/// The state the theme test draws: a stale two-bot index and one failed status line, so every band
/// the shell owns is drawn and mono has something to strip.
fn stale_index_state(cols: u16, rows: u16) -> State {
    State {
        size: Size { cols, rows },
        status: Remote {
            rows: StatusPayload {
                updated_at: Some("2026-11-25T21:13:52.000Z".to_string()),
                stale: true,
                rows: vec![
                    StatusRow {
                        kind: "bot".to_string(),
                        ..StatusRow::default()
                    },
                    StatusRow {
                        kind: "bot".to_string(),
                        ..StatusRow::default()
                    },
                ],
                ..StatusPayload::default()
            },
            ..Remote::default()
        },
        now: at("2026-11-25T21:15:52.000Z"),
        last_error: Some(StatusLine {
            source: Source::Read(Surface::Status),
            text: "bots: index locked".to_string(),
        }),
        ..State::default()
    }
}

// The answer panel, the command menu and the help panel draw over the body. The builders below copy
// the state lines of the tests that draw them, so each frame records the state its test asserts over.

/// What the runtime says of an approval: the question, the command it asks to run and that no
/// secret was taken out of it. Without these the card reads as one from an older command, and a
/// command without the folder it runs in takes no yes.
fn approval_of(question: &str, command: Option<&str>) -> QuestionFacts {
    QuestionFacts {
        asks: Some("approval".to_string()),
        asked: Some(question.to_string()),
        args: command.map(|command| serde_json::json!({ "command": command })),
        masked: Some(false),
        runs_in: command.map(|_| Whereabouts {
            kind: "checkout".to_string(),
            path: "~/code/shop".to_string(),
            branch: Some("main".to_string()),
        }),
        ..QuestionFacts::default()
    }
}

/// What the runtime says of a plain question, which takes words and runs nothing.
fn answer_of(question: &str) -> QuestionFacts {
    QuestionFacts {
        asks: Some("answer".to_string()),
        asked: Some(question.to_string()),
        masked: Some(false),
        ..QuestionFacts::default()
    }
}

/// The decision item the answer panel's tests open: one question and no options.
fn hello_item() -> InboxItem {
    InboxItem {
        id: ItemId("20261125T211204Z-7c1e9a40".to_string()),
        bot_id: "hello".to_string(),
        question: "Ship the release?".to_string(),
        state: ItemState::Open,
        at: "2026-11-25T21:12:04.000Z".to_string(),
        expires_at: "2026-11-26T21:12:04.000Z".to_string(),
        options: Vec::new(),
        facts: approval_of("Ship the release?", Some("git push --tags")),
        ..InboxItem::default()
    }
}

/// The choice item the answer panel's tests open: one question and two options.
fn digest_item() -> InboxItem {
    InboxItem {
        id: ItemId("20261125T210504Z-3f9d2b11".to_string()),
        bot_id: "digest".to_string(),
        question: "Which channel?".to_string(),
        state: ItemState::Open,
        at: "2026-11-25T21:05:04.000Z".to_string(),
        expires_at: "2026-11-26T21:05:04.000Z".to_string(),
        options: vec!["email".to_string(), "chat".to_string()],
        facts: answer_of("Which channel?"),
        ..InboxItem::default()
    }
}

/// The decision item the runtime offers a permission on, its second answer row.
fn granted_hello_item() -> InboxItem {
    let mut item = hello_item();
    item.facts.standing = Some(
        serde_json::from_value(serde_json::json!({
            "offer": true, "kind": "write", "covers": "action", "maxHours": 24
        }))
        .expect("the offer parses"),
    );
    item
}

/// Opens the card of the question the state holds and draws it, as the reducer does, because a
/// question without its card draws nothing to answer.
fn open_card_on(state: &mut State) {
    let Some(open) = state.overlay.as_ref() else {
        return;
    };
    let (item, phase, words) = (open.item.clone(), open.phase.clone(), open.buffer.clone());
    let opening = match words.is_empty() {
        true => Opening::Asked,
        false => Opening::Words(words),
    };
    land_change(state);
    let mut card = Card::open(state.card_facts(&item), opening);
    if item.state == ItemState::Withdrawn {
        card.end(Ended::Withdrawn(item.withdrawn_cause.clone()));
    } else if item.state == ItemState::Expired || phase == Phase::Gone {
        card.end(Ended::Expired);
    }
    state.card = Some(card);
    state.overlay_view.on_card = true;
    bots_tui::layout::chat::card_drawn(state);
}

/// Chooses the first answer of the open card and sends it, so the card waits on its reply.
fn send_first_answer(state: &mut State) {
    bots_tui::layout::chat::card_drawn(state);
    let card = state.card.as_mut().expect("the card is open");
    assert!(card.choose(1), "the first answer can be chosen");
    bots_tui::layout::chat::card_drawn(state);
    let card = state.card.as_mut().expect("the card is open");
    assert!(
        matches!(card.press_enter(), Enter::Send(_)),
        "Enter did not send the chosen answer"
    );
}

/// A state at the shot's size with this item open in this phase, the panel tests' own builder.
fn panel_state(item: InboxItem, phase: Phase, buffer: &str, cols: u16, rows: u16) -> State {
    // The answer only ever opens as the card on its bot's page, so the record draws it there.
    let sending = phase == Phase::Sending;
    let mut state = State {
        size: Size { cols, rows },
        now: PANEL_NOW,
        chat_view: bots_tui::state::ChatView {
            bot: Some(BotId(item.bot_id.clone())),
            ..Default::default()
        },
        overlay_view: bots_tui::state::OverlayView {
            on_card: true,
            ..Default::default()
        },
        overlay: Some(Overlay {
            item_id: item.id.clone(),
            options: item.options.clone(),
            item,
            phase,
            buffer: buffer.to_string(),
            caret: buffer.chars().count(),
            rerun: None,
        }),
        ..State::default()
    };
    open_card_on(&mut state);
    if sending {
        send_first_answer(&mut state);
    }
    state
}

/// The same overlay on the shell the answer flow draws, with its status read landed.
fn flow_state(item: InboxItem, phase: Phase, buffer: &str, cols: u16, rows: u16) -> State {
    let mut state = State {
        ..shell(cols, rows)
    };
    // The answer only ever opens as the card on its bot's page, so the record draws it there.
    state.chat_view.bot = Some(BotId(item.bot_id.clone()));
    let sending = phase == Phase::Sending;
    state.overlay = Some(Overlay {
        item_id: item.id.clone(),
        options: item.options.clone(),
        item,
        phase,
        buffer: buffer.to_string(),
        caret: buffer.chars().count(),
        rerun: None,
    });
    open_card_on(&mut state);
    if sending {
        send_first_answer(&mut state);
    }
    state
}

/// The answer panel on a decision item, its shortcuts live.
fn panel_decision(cols: u16, rows: u16) -> State {
    panel_state(hello_item(), Phase::Idle, "", cols, rows)
}

/// The answer panel on a choice item, its options numbered.
fn panel_choice(cols: u16, rows: u16) -> State {
    panel_state(digest_item(), Phase::Idle, "", cols, rows)
}

/// The answer panel on a typed line, the caret after the whole of it.
fn panel_typing(cols: u16, rows: u16) -> State {
    panel_state(
        hello_item(),
        Phase::Typing,
        "ship it after the freeze",
        cols,
        rows,
    )
}

/// The answer panel after nobody replied to a send and the question could not be read again.
fn panel_unknown(cols: u16, rows: u16) -> State {
    let mut state = panel_sending(cols, rows);
    let card = state.card.as_mut().expect("the card is open");
    card.timed_out();
    card.found(Found::Unreadable);
    bots_tui::layout::chat::card_drawn(&mut state);
    state
}

/// The answer panel while a send is in flight, every shortcut but close locked.
fn panel_sending(cols: u16, rows: u16) -> State {
    panel_state(hello_item(), Phase::Sending, "", cols, rows)
}

/// Sends the first answer and lands a refusal of it.
fn refuse(state: &mut State) {
    send_first_answer(state);
    let id = state
        .overlay
        .as_ref()
        .expect("the question is open")
        .item_id
        .clone();
    on_answered(
        state,
        id,
        "approve".to_string(),
        Scope::Once,
        Err(AnswerError {
            kind: FailKind::Exit(4),
            refusal: Some("answer-not-approver".to_string()),
            rerun: None,
            line: "bots: answer-not-approver".to_string(),
        }),
    );
}

/// The answer panel after a refusal, the stderr line drawn under the panel.
fn panel_refused(cols: u16, rows: u16) -> State {
    let mut state = panel_state(hello_item(), Phase::Idle, "", cols, rows);
    refuse(&mut state);
    state
}

/// The answer panel on an item that is no longer open.
fn panel_gone(cols: u16, rows: u16) -> State {
    let mut item = hello_item();
    item.expires_at = "2026-11-25T20:14:04.000Z".to_string();
    panel_state(item, Phase::Gone, "", cols, rows)
}

/// The answer panel on a decision item that carries a standing grant.
fn panel_grant(cols: u16, rows: u16) -> State {
    panel_state(granted_hello_item(), Phase::Idle, "", cols, rows)
}

/// The same card with the permission chosen.
fn panel_grant_confirm(cols: u16, rows: u16) -> State {
    let mut state = panel_grant(cols, rows);
    let card = state.card.as_mut().expect("the card is open");
    assert!(card.choose(2), "the permission can be chosen");
    bots_tui::layout::chat::card_drawn(&mut state);
    state
}

/// The answer panel on a question long enough to scroll, after one page down.
fn panel_scrolled(cols: u16, rows: u16) -> State {
    let words: Vec<String> = (0..58).map(|index| format!("word{index:02}")).collect();
    let mut item = hello_item();
    item.question = words.join(" ");
    item.options = (1..=12).map(|index| format!("option {index}")).collect();
    let mut state = panel_state(item, Phase::Idle, "", cols, rows);
    update(&mut state, Msg::Key(Key::PageDown));
    state
}

/// The answer panel the flow opens on a decision item.
fn flow_decision(cols: u16, rows: u16) -> State {
    flow_state(hello_item(), Phase::Idle, "", cols, rows)
}

/// The answer panel the flow opens on a choice item.
fn flow_choice(cols: u16, rows: u16) -> State {
    flow_state(digest_item(), Phase::Idle, "", cols, rows)
}

/// The answer panel after the flow typed three characters.
fn flow_typing(cols: u16, rows: u16) -> State {
    flow_state(hello_item(), Phase::Typing, "abc", cols, rows)
}

/// The answer panel while the flow's send is in flight.
fn flow_sending(cols: u16, rows: u16) -> State {
    flow_state(hello_item(), Phase::Sending, "", cols, rows)
}

/// The answer panel after the flow's write was refused.
fn flow_refused(cols: u16, rows: u16) -> State {
    let mut state = flow_state(hello_item(), Phase::Idle, "", cols, rows);
    refuse(&mut state);
    state
}

/// The answer panel the flow opens on an expired item, which draws gone.
fn flow_expired(cols: u16, rows: u16) -> State {
    let item = InboxItem {
        id: ItemId("20261124T201404Z-c8f3a6e2".to_string()),
        bot_id: "archive".to_string(),
        question: "Delete the old runs?".to_string(),
        state: ItemState::Expired,
        at: "2026-11-24T20:14:04.000Z".to_string(),
        expires_at: "2026-11-25T20:14:04.000Z".to_string(),
        facts: approval_of("Delete the old runs?", Some("rm -r runs/old")),
        ..InboxItem::default()
    };
    flow_state(item, Phase::Gone, "", cols, rows)
}

/// The answer panel the flow draws with the standing grant on its second row.
fn flow_grant(cols: u16, rows: u16) -> State {
    flow_state(granted_hello_item(), Phase::Idle, "", cols, rows)
}

/// The same card with the permission chosen.
fn flow_grant_confirm(cols: u16, rows: u16) -> State {
    let mut state = flow_grant(cols, rows);
    let card = state.card.as_mut().expect("the card is open");
    assert!(card.choose(2), "the permission can be chosen");
    bots_tui::layout::chat::card_drawn(&mut state);
    state
}

/// The answer panel on a write that timed out, with the command that re-runs it.
fn timed_out_state(cols: u16, rows: u16) -> State {
    let repo = "/Users/ada/code/the-long-checkout-path-x";
    let id = "20261124T090000Z-0badf00d";
    let command = format!("bots answer --scope once --repo {repo} -- {id} approve");
    let item = InboxItem {
        id: ItemId(id.to_string()),
        bot_id: "hello".to_string(),
        question: "Ship the release?".to_string(),
        state: ItemState::Open,
        at: "2026-11-24T09:00:00.000Z".to_string(),
        expires_at: "2026-11-25T09:00:00.000Z".to_string(),
        facts: approval_of("Ship the release?", Some("git push --tags")),
        ..InboxItem::default()
    };
    let mut state = State {
        size: Size { cols, rows },
        ..State::default()
    };
    state.inbox.rows = vec![item.clone()];
    state.overlay = Some(Overlay {
        item_id: item.id.clone(),
        options: Vec::new(),
        item,
        phase: Phase::Idle,
        buffer: String::new(),
        caret: 0,
        rerun: None,
    });
    open_card_on(&mut state);
    send_first_answer(&mut state);
    on_answered(
        &mut state,
        ItemId(id.to_string()),
        "approve".to_string(),
        Scope::Once,
        Err(AnswerError {
            kind: FailKind::Timeout,
            refusal: None,
            rerun: Some(command),
            line: "bots-ui: answer timed out after 1s, it may have landed".to_string(),
        }),
    );
    state
}

/// The same panel after a typed line was added under the re-run command.
fn timed_out_typing(cols: u16, rows: u16) -> State {
    let mut state = timed_out_state(cols, rows);
    update(&mut state, Msg::Key(Key::Ctrl('p')));
    for c in "rename".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    update(&mut state, Msg::Key(Key::Enter));
    for c in "hold".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    state
}

/// The routines tab with one landed routine selected, so the menu names its bot.
fn palette_routines_state(cols: u16, rows: u16) -> State {
    let mut state = State {
        ..shell(cols, rows)
    };
    state.routines.rows = vec![Routine {
        bot_id: BotId("digest".to_string()),
        ..Routine::default()
    }];
    state.routines.last_ok_at = Some(state.now);
    state.chat_view.bot = Some(BotId("digest".to_string()));
    state
}

/// The same routines state with the status bot row the menu's bot command reads.
fn palette_with_bot_row(cols: u16, rows: u16) -> State {
    let mut state = palette_routines_state(cols, rows);
    state.status.rows.rows.push(StatusRow {
        kind: "bot".to_string(),
        bot_id: "digest".to_string(),
        ..StatusRow::default()
    });
    state
}

/// The command menu open over the routines tab, every command that runs there listed.
fn palette_menu(cols: u16, rows: u16) -> State {
    let mut state = palette_with_bot_row(cols, rows);
    update(&mut state, Msg::Key(Key::Ctrl('p')));
    state
}

/// The same menu narrowed by a filter that matches no command.
fn palette_no_match(cols: u16, rows: u16) -> State {
    let mut state = palette_menu(cols, rows);
    for c in ['z', 'z', 'z'] {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    state
}

/// The menu the view's own test draws: a filter that keeps three commands on the routines tab.
fn palette_filtered(cols: u16, rows: u16) -> State {
    let mut state = State {
        size: Size { cols, rows },
        ..State::default()
    };
    state.routines.rows = vec![Routine {
        bot_id: BotId("digest".to_string()),
        ..Routine::default()
    }];
    state.chat_view.bot = Some(BotId("digest".to_string()));
    state.palette = Some(Palette {
        filter: "r".to_string(),
        ..Palette::default()
    });
    state
}

/// The inbox tab with one item landed and the menu open, so the body beside the panel draws blank.
fn palette_over_inbox(cols: u16, rows: u16) -> State {
    let mut state = State {
        ..shell(cols, rows)
    };
    on_fetched(
        &mut state,
        Surface::Inbox,
        0,
        Ok(Read {
            payload: Payload::Inbox(vec![InboxItem {
                id: ItemId("hello".to_string()),
                bot_id: "hello".to_string(),
                question: "Ship the release?".to_string(),
                state: ItemState::Open,
                ..InboxItem::default()
            }]),
            warning: None,
        }),
    );
    update(&mut state, Msg::Key(Key::Ctrl('p')));
    state
}

/// Opens the menu with the pause verb typed, then arms its confirm line with Enter.
fn confirm_pause(state: &mut State) {
    update(state, Msg::Key(Key::Char('/')));
    for c in "pause".chars() {
        update(state, Msg::Key(Key::Char(c)));
    }
    update(state, Msg::Key(Key::Enter));
}

/// The routines menu with the pause verb's confirm line armed.
fn palette_confirm(cols: u16, rows: u16) -> State {
    let mut state = palette_routines_state(cols, rows);
    confirm_pause(&mut state);
    state
}

/// The same confirm line over a bot id too long for the panel to hold on one row.
fn palette_long_confirm(cols: u16, rows: u16) -> State {
    let mut state = palette_routines_state(cols, rows);
    let bot = BotId("a".repeat(60));
    state.routines.rows = vec![Routine {
        bot_id: bot.clone(),
        ..Routine::default()
    }];
    state.chat_view.bot = Some(bot);
    confirm_pause(&mut state);
    state
}

/// The help panel the shell opens on the chat tab.
fn help_on_chat(cols: u16, rows: u16) -> State {
    let mut state = State {
        ..shell(cols, rows)
    };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    update(&mut state, Msg::Key(Key::Char('?')));
    state
}

/// The Chat tab with `hello` chosen and its empty transcript read, then the keys pressed.
fn chat_with(cols: u16, rows: u16, keys: &[Key]) -> State {
    let mut state = State {
        ..shell(cols, rows)
    };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.chat.last_ok_at = Some(state.now);
    for key in keys {
        update(&mut state, Msg::Key(*key));
    }
    state
}

/// The Chat tab's fields panel open: docked under the input on a tall body and above it on a
/// short one.
fn chat_fields_open(cols: u16, rows: u16) -> State {
    chat_with(cols, rows, &[Key::Char('d')])
}

/// The command menu on the Chat tab, docked above the input where it would cover it.
fn chat_menu_open(cols: u16, rows: u16) -> State {
    chat_with(cols, rows, &[Key::Char('/')])
}

/// Help on the Chat tab, docked above the input where it would cover it.
fn chat_help_open(cols: u16, rows: u16) -> State {
    chat_with(cols, rows, &[Key::Char('?')])
}

/// The help panel the shell opens on the activity tab.
fn help_on_activity(cols: u16, rows: u16) -> State {
    let mut state = shell(cols, rows);
    update(&mut state, Msg::Key(Key::Char('?')));
    state
}

/// The help panel on the inbox tab at a body too short to hold every row.
fn help_on_short_inbox(cols: u16, rows: u16) -> State {
    let mut state = State {
        ..shell(cols, rows)
    };
    update(&mut state, Msg::Key(Key::Char('?')));
    state
}

/// The run sheet with values far longer than a row: a two-line reply, a deep tree path and a
/// long branch name.
fn long_run_detail(cols: u16, rows: u16) -> State {
    let mut state = mockup_run_detail(cols, rows);
    let detail = state
        .health
        .as_mut()
        .and_then(|open| open.run.as_mut())
        .and_then(|read| read.detail.as_mut())
        .expect("the run sheet holds its detail");
    detail.answer = Some(
        "Drafted the release notes and committed them.\nThe push was rejected because main \
         moved; the tree is kept for a retry."
            .to_string(),
    );
    detail.run_folder =
        "/Users/ada/state/system-skilled-bots/runs/github.com_2facme_2fweb-platform/\
                         hello/20261124T205000Z-aa11bb22"
            .to_string();
    detail.worktree = Some(KeptTree {
        path: "/Users/ada/code/web-platform/.worktrees/bots/hello-release-notes-aa11bb22"
            .to_string(),
        branch: Some("bots/hello-release-notes-for-the-next-version-aa11bb22".to_string()),
        kept_reason: Some("for inspection".to_string()),
        diff_stat: Some("2 files changed, 14 insertions(+), 3 deletions(-)".to_string()),
    });
    state
}

/// The command menu over a bot's page that holds runs of every ending.
fn command_menu_with_runs(cols: u16, rows: u16) -> State {
    let mut state = mockup_run_detail(cols, rows);
    state.health = None;
    let runs = [
        ("2026-11-25T18:10:00.000Z", "aa000001", "done", None),
        (
            "2026-11-25T19:10:00.000Z",
            "aa000002",
            "failed",
            Some("postcheck-failed"),
        ),
        ("2026-11-25T20:15:00.000Z", "aa000003", "done", None),
        (
            "2026-11-25T21:08:00.000Z",
            "aa000004",
            "stopped",
            Some("awaiting-decision"),
        ),
    ];
    let entries = runs
        .into_iter()
        .map(|(at, id, state, reason)| {
            TimelineEntry::Run(RunEntry {
                at: at.to_string(),
                run_id: Some(format!("20261125T000000Z-{id}")),
                state: state.to_string(),
                reason: reason.map(str::to_string),
                ..RunEntry::default()
            })
        })
        .collect();
    land_mockup_show(&mut state, "hello", entries);
    update(&mut state, Msg::Key(Key::Ctrl('p')));
    state
}

// ───────────────────────────────────────────────────────────────────
// 7. LIST STATE ENTRIES
// ───────────────────────────────────────────────────────────────────

/// One named state entry, recorded at every shot its list names.
fn state_entry(
    name: &str,
    shots: &[(u16, u16, Mode)],
    build: impl Fn(u16, u16) -> State + 'static,
) -> Entry {
    Entry {
        name: name.to_string(),
        build: Box::new(build),
        shots: shots.to_vec(),
    }
}

/// The list states the pane tests build inline, appended after the mockup frames in test order.
fn state_entries() -> Vec<Entry> {
    vec![
        state_entry(
            "chat: the transcript's first message",
            &[(80, 24, Mode::Color), (120, 40, Mode::Color)],
            chat_transcript,
        ),
        state_entry(
            "first run: the page",
            &[(80, 24, Mode::Color), (80, 24, Mode::Ascii)],
            first_run_state,
        ),
        state_entry(
            "first run: a repository with a bot",
            NARROW,
            repository_with_a_bot,
        ),
        state_entry("first run: the index line says built", NARROW, index_built),
        state_entry("first run: no status read yet", NARROW, no_status_read),
        state_entry("sweep: chat with a non-ascii message", SWEPT, sweep_chat),
        state_entry(
            "sweep: chat typing a non-ascii draft",
            SWEPT,
            sweep_chat_typing,
        ),
        state_entry("sweep: the palette over the page", SWEPT, sweep_palette),
        state_entry("sweep: the approval prompt", SWEPT, sweep_prompt),
        state_entry(
            "sweep: a frame one column under the floor",
            &[(23, 8, Mode::Ascii)],
            pane_support::base,
        ),
        state_entry("sizes: the page", FIVE, |cols, rows| {
            pane_support::base(cols, rows)
        }),
        state_entry("sizes: a failed status read", FIVE, failed_status),
        state_entry("sizes: the chat composer", FIVE, composer_state),
        state_entry(
            "composer: the rules at the six-row threshold",
            COMPOSER,
            composer_state,
        ),
        state_entry(
            "one row body: the pane title gives way",
            &[(24, 8, Mode::Color)],
            one_row_chat,
        ),
        state_entry(
            "one row body: a stale chat keeps its age",
            &[(80, 8, Mode::Color)],
            one_row_chat_stale,
        ),
        // The shell, the header, the footer, the banner, the status row and the too-small screen, as
        // the shell render tests and the view's own unit tests build them. One state the tests build
        // twice in different files lands once here, because a frame pinned twice proves nothing.
        state_entry("keys: the shell on the page", NARROW, shell),
        state_entry(
            "keys: the shell with a bot shown",
            &[(80, 24, Mode::Color), (120, 40, Mode::Color)],
            shell_on_chat,
        ),
        state_entry("keys: the chat tab with a bot", NARROW, chat_with_bot),
        state_entry("keys: the chat footer in typing", NARROW, chat_typing),
        state_entry(
            "keys: the chat footer with a send in flight",
            NARROW,
            chat_sending,
        ),
        state_entry("keys: the prompt with no choice", NARROW, |cols, rows| {
            prompt_state(cols, rows, Vec::new(), Phase::Idle)
        }),
        state_entry("keys: the prompt with choices", NARROW, |cols, rows| {
            prompt_state(
                cols,
                rows,
                vec!["a".to_string(), "b".to_string()],
                Phase::Idle,
            )
        }),
        state_entry("keys: the prompt typing an answer", NARROW, |cols, rows| {
            prompt_state(cols, rows, Vec::new(), Phase::Typing)
        }),
        state_entry(
            "keys: the prompt typing over choices",
            NARROW,
            |cols, rows| {
                prompt_state(
                    cols,
                    rows,
                    vec!["a".to_string(), "b".to_string()],
                    Phase::Typing,
                )
            },
        ),
        state_entry("keys: header bot count", NARROW, header_three_bots),
        state_entry("keys: header stale age", NARROW, header_stale_index),
        state_entry("keys: header listener down", NARROW, header_listener_down),
        state_entry(
            "keys: header stale over a listener down",
            NARROW,
            header_stale_over_a_listener,
        ),
        state_entry(
            "keys: header on a failed status read",
            NARROW,
            header_failed_status,
        ),
        state_entry("keys: status row first line", NARROW, status_row_first_line),
        state_entry(
            "keys: status row control characters",
            NARROW,
            status_row_controls,
        ),
        state_entry("keys: status row working count", NARROW, status_row_working),
        state_entry(
            "keys: status row failure over the working count",
            NARROW,
            status_row_failure_over_working,
        ),
        state_entry(
            "keys: every size from 1x1 to 40x10",
            &small_sizes(),
            below_the_floor,
        ),
        state_entry("banner: one pending approval", NARROW, banner_one_open),
        state_entry("banner: two pending approvals", NARROW, banner_two_open),
        state_entry(
            "banner: the answered item left out",
            NARROW,
            banner_answered,
        ),
        state_entry("bands: every size with no read landed", BANDS, sized),
        state_entry(
            "theme: the mono frame draws the same symbols",
            SYSTEM_AND_MONO,
            stale_index_state,
        ),
        state_entry("app: no resize draws an empty frame", NARROW, |_, _| {
            State::default()
        }),
    ]
}

/// The chat states the chat tests build inline, appended after the mockup frames in test order.
fn chat_state_entries() -> Vec<Entry> {
    vec![
        state_entry(
            "chat: three bots and no bot chosen",
            NARROW,
            chat_three_bots,
        ),
        state_entry("chat: the empty draft hint", NARROW, chat_empty_draft),
        state_entry(
            "chat: the draft after one character",
            NARROW,
            chat_one_character,
        ),
        state_entry(
            "chat: a send in flight with no draft",
            NARROW,
            chat_sending_empty_draft,
        ),
        state_entry(
            "chat: a send at the tool step",
            NARROW,
            chat_sending_at_a_step,
        ),
        state_entry("chat: a run stopped by you", NARROW, chat_stopped_by_you),
        state_entry("chat: typing zq7", NARROW, chat_typing_zq7),
        state_entry("chat: typing hi", NARROW, chat_typing_hi),
        state_entry("chat: typing left with hi kept", NARROW, chat_typing_left),
        state_entry(
            "chat: typing under the palette",
            NARROW,
            chat_typing_under_palette,
        ),
        state_entry(
            "chat: typing on another tab",
            NARROW,
            chat_typing_on_another_tab,
        ),
        state_entry(
            "chat: the menu lists conversations",
            NARROW,
            chat_menu_lists_conversations,
        ),
        state_entry("chat: the transcript fixture", CHAT_HEIGHTS, chat_state),
        state_entry("bot page: the timeline", BOT_PAGE, bot_page_timeline),
        state_entry("bot page: a live bypass", BOT_PAGE, bot_page_bypass),
        state_entry(
            "long bot names",
            &[
                (40, 24, Mode::Color),
                (60, 24, Mode::Color),
                (80, 24, Mode::Color),
            ],
            long_bot_names,
        ),
        state_entry(
            "bot page: runs unavailable",
            BOT_PAGE,
            bot_page_runs_unavailable,
        ),
        state_entry("bot page: the card armed", BOT_PAGE, bot_page_card_armed),
        state_entry("bot page: the receipt", BOT_PAGE, bot_page_receipt),
        state_entry(
            "chat: the transcript viewer",
            &[
                (80, 24, Mode::Color),
                (120, 40, Mode::Color),
                (24, 8, Mode::Color),
                (80, 24, Mode::Mono),
                (80, 24, Mode::Ascii),
            ],
            chat_viewer,
        ),
        state_entry(
            "chat: a rendered reply with a highlighted block",
            SYSTEM_AND_MONO,
            chat_rendered_reply,
        ),
        state_entry("chat: typing an empty draft", NARROW, |cols, rows| {
            typing_state(cols, rows, "")
        }),
        state_entry("chat: typing ac", NARROW, |cols, rows| {
            typing_state(cols, rows, "ac")
        }),
        state_entry("chat: typing abc", NARROW, |cols, rows| {
            typing_state(cols, rows, "abc")
        }),
        state_entry("chat: typing hello", NARROW, |cols, rows| {
            typing_state(cols, rows, "hello")
        }),
        state_entry(
            "chat: the working line three seconds in",
            &[(80, 24, Mode::Ascii)],
            chat_after_a_send,
        ),
        state_entry(
            "chat: the main chat at the mockup size",
            &[
                (132, 30, Mode::Color),
                (80, 24, Mode::Color),
                (132, 30, Mode::Ascii),
            ],
            mockup_main_chat,
        ),
        state_entry(
            "chat: a refused send at the mockup size",
            &[
                (132, 30, Mode::Color),
                (80, 24, Mode::Color),
                (132, 30, Mode::Ascii),
            ],
            mockup_refused_send,
        ),
        state_entry("chat: ten messages", NARROW, ten_message_chat),
        state_entry("chat: a three line transcript", NARROW, three_line_chat),
        state_entry(
            "chat: a transcript with a fourth line",
            NARROW,
            four_line_chat,
        ),
        state_entry(
            "chat: a four line transcript that fits",
            NARROW,
            fitting_chat,
        ),
        state_entry("chat: one numbered message", NARROW, |cols, rows| {
            numbered_chat(cols, rows, 1)
        }),
        state_entry("chat: two numbered messages", NARROW, |cols, rows| {
            numbered_chat(cols, rows, 2)
        }),
        state_entry("chat: three numbered messages", NARROW, |cols, rows| {
            numbered_chat(cols, rows, 3)
        }),
        state_entry("chat: four numbered messages", NARROW, |cols, rows| {
            numbered_chat(cols, rows, 4)
        }),
        state_entry("chat: five numbered messages", NARROW, |cols, rows| {
            numbered_chat(cols, rows, 5)
        }),
        state_entry("chat: six numbered messages", NARROW, |cols, rows| {
            numbered_chat(cols, rows, 6)
        }),
        state_entry(
            "chat: a long message among three",
            NARROW,
            long_message_chat,
        ),
    ]
}

/// The panel entries: the answer panel at every state its own tests and the answer flow draw, then
/// the command menu and the help panel the shell draws over the body.
fn panels_entries() -> Vec<Entry> {
    vec![
        state_entry("panel: the decision prompt", PANEL_SHOTS, panel_decision),
        state_entry("panel: the choice prompt", PANEL_SHOTS, panel_choice),
        state_entry("panel: the typed answer", PANEL_SHOTS, panel_typing),
        state_entry("panel: a sending answer", CLOSED_SHOTS, panel_sending),
        state_entry("panel: a refused answer", CLOSED_SHOTS, panel_refused),
        state_entry("panel: an answer nobody knows of", SHORT, panel_unknown),
        state_entry("panel: a gone answer", PANEL_SHOTS, panel_gone),
        state_entry("phone: the decision prompt", PHONE, panel_decision),
        state_entry("phone: the choice prompt", PHONE, panel_choice),
        state_entry("phone: the steps of a finished run", PHONE, live::done),
        state_entry("panel: a permission on offer", PANEL_SHOTS, panel_grant),
        state_entry(
            "panel: the permission chosen",
            PANEL_SHOTS,
            panel_grant_confirm,
        ),
        state_entry(
            "panel: a long question scrolled",
            PANEL_SHOTS,
            panel_scrolled,
        ),
        // The view of a run at work at each width it changes shape at, on the shortest screen and in
        // the two plain modes, then each state of its own at the width the design draws them at.
        state_entry("live: working", LIVE_SHOTS, live::working),
        state_entry("live: finished", LIVE_STATE, live::done),
        state_entry("live: a question waits", LIVE_STATE, live::asking),
        state_entry("live: thinking not shared", LIVE_STATE, live::unshared),
        state_entry("live: quiet", LIVE_STATE, live::quiet),
        state_entry("live: nothing kept", LIVE_STATE, live::nothing_kept),
        state_entry("live: find", LIVE_STATE, live::finding),
        state_entry(
            "live: working in a narrow window",
            &[(46, 24, Mode::Color)],
            live::working,
        ),
        state_entry(
            "chat: a thought while a run works",
            &[
                (120, 36, Mode::Color),
                (80, 24, Mode::Color),
                (46, 24, Mode::Color),
                (32, 24, Mode::Color),
            ],
            live::thinking_in_chat,
        ),
        state_entry(
            "bot page: the card in a small window",
            SMALL_CARD,
            bot_page_card_armed,
        ),
        state_entry("failed questions read", FAILED_READ, failed_questions),
        state_entry("run detail keys", HINTS, mockup_run_detail),
        state_entry("narrow: list", ONE_VIEW, bots_list),
        state_entry("narrow: page", ONE_VIEW, bot_page_timeline),
        state_entry("question: unread", QUESTION, question_unread),
        state_entry("question: read to the end", QUESTION, question_read),
        state_entry("question: typed answer", QUESTION, question_typed),
        state_entry("answer: the decision prompt", FLOW_SHOTS, flow_decision),
        state_entry("answer: the choice prompt", FLOW_SHOTS, flow_choice),
        state_entry("answer: the typed line", FLOW_SHOTS, flow_typing),
        state_entry("answer: a send in flight", FLOW_SHOTS, flow_sending),
        state_entry("answer: a refusal keeps the item", FLOW_SHOTS, flow_refused),
        state_entry("answer: an expired item", FLOW_SHOTS, flow_expired),
        state_entry("answer: a permission on offer", FLOW_SHOTS, flow_grant),
        state_entry(
            "answer: the permission chosen",
            FLOW_SHOTS,
            flow_grant_confirm,
        ),
        state_entry(
            "answer: the command to re-run",
            PANEL_SHOTS,
            timed_out_state,
        ),
        state_entry(
            "answer: the typed line under a re-run",
            NARROW_SHOTS,
            timed_out_typing,
        ),
        state_entry("palette: the filtered menu", MENU_SHOTS, palette_filtered),
        state_entry("help: the keys on chat", FLOW_SHOTS, help_on_chat),
        state_entry("help: the keys on activity", FLOW_SHOTS, help_on_activity),
        state_entry(
            "chat: the fields panel leaves the input its rows",
            &[
                (80, 24, Mode::Color),
                (92, 12, Mode::Color),
                (80, 10, Mode::Color),
                (80, 24, Mode::Ascii),
            ],
            chat_fields_open,
        ),
        state_entry(
            "chat: the menu docks above the input on a short body",
            &[(92, 12, Mode::Color), (80, 10, Mode::Color)],
            chat_menu_open,
        ),
        state_entry(
            "chat: help docks above the input on a short body",
            &[(92, 12, Mode::Color), (80, 10, Mode::Color)],
            chat_help_open,
        ),
        state_entry(
            "help: the keys on a short inbox",
            &[
                (80, 12, Mode::Color),
                (80, 24, Mode::Mono),
                (80, 24, Mode::Ascii),
            ],
            help_on_short_inbox,
        ),
        state_entry("palette: the routines menu", FLOW_SHOTS, palette_menu),
        state_entry(
            "palette: a filter that matches nothing",
            FLOW_SHOTS,
            palette_no_match,
        ),
        state_entry(
            "palette: the body draws blank beside it",
            FLOW_SHOTS,
            palette_over_inbox,
        ),
        state_entry(
            "palette: the confirm line waits",
            FLOW_SHOTS,
            palette_confirm,
        ),
        state_entry(
            "palette: a short panel gives the confirm line the view",
            &[
                (24, 8, Mode::Color),
                (80, 24, Mode::Mono),
                (80, 24, Mode::Ascii),
            ],
            palette_confirm,
        ),
        state_entry(
            "palette: a long bot id wraps in the confirm line",
            FLOW_SHOTS,
            palette_long_confirm,
        ),
        state_entry(
            "palette: a confirm line the view cannot hold",
            &[
                (24, 8, Mode::Color),
                (80, 24, Mode::Mono),
                (80, 24, Mode::Ascii),
            ],
            palette_long_confirm,
        ),
        state_entry("run detail: long values", VALUE_SHOTS, long_run_detail),
        state_entry("help: more below", VALUE_SHOTS, help_on_chat),
        state_entry("command menu", VALUE_SHOTS, command_menu_with_runs),
    ]
}

/// The three sizes every withdrawn state is recorded at, in the dark colour tiers and in mono.
fn withdrawn_shots() -> Vec<(u16, u16, Mode)> {
    let mut shots = Vec::new();
    for (cols, rows) in [(80u16, 24u16), (70, 16), (60, 14)] {
        for mode in [Mode::Color, Mode::C256, Mode::Rgb, Mode::Mono] {
            shots.push((cols, rows, mode));
        }
    }
    shots
}

/// A shell with one short bot listed and an empty transcript, so the page draws no clipped sidebar
/// or scroll marker beside the withdrawn state under review.
fn withdrawn_base(cols: u16, rows: u16) -> State {
    let mut status = chat_support::status_fixture();
    status.rows = vec![StatusRow {
        kind: "bot".to_string(),
        identity: "skilled-scratch/hello".to_string(),
        bot_id: "hello".to_string(),
        state: "ok".to_string(),
        flags: vec!["ok".to_string()],
        ..StatusRow::default()
    }];
    let mut state = State {
        size: Size { cols, rows },
        now: chat_support::now(),
        ..State::default()
    };
    state.status = Remote {
        rows: status,
        last_ok_at: Some(state.now),
        ..Remote::default()
    };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.chat.last_ok_at = Some(state.now);
    state.chat.rows = Transcript {
        version: 1,
        conversation_id: "hello".to_string(),
        messages: Vec::new(),
    };
    state
}

/// A page showing a folded group of two expired and one withdrawn question.
fn withdrawn_fold(cols: u16, rows: u16) -> State {
    let mut state = withdrawn_base(cols, rows);
    let mut payload = chat_support::timeline("show-hello-expired.json");
    payload.entries.clear();
    payload
        .entries
        .push(TimelineEntry::Schedule(bots_tui::model::ScheduleEntry {
            summary: Some("daily".to_string()),
            next_fire_at: None,
        }));
    for (at, id, state_kind, cause) in [
        (1u8, "expired-1", ItemState::Expired, None),
        (2, "expired-2", ItemState::Expired, None),
        (
            3,
            "withdrawn-1",
            ItemState::Withdrawn,
            Some("approval-changed"),
        ),
    ] {
        payload.entries.push(TimelineEntry::Item(ItemEntry {
            id: ItemId(id.to_string()),
            at: format!("2026-11-25T21:05:0{at}.000Z"),
            question: format!("Question {id}?"),
            state: state_kind,
            expires_at: "2026-11-25T21:10:00.000Z".to_string(),
            withdrawn_cause: cause.map(str::to_string),
            ..ItemEntry::default()
        }));
    }
    chat_support::land_show(&mut state, Ok(payload));
    state
}

/// A withdrawn question card on the page, drawing its state word, cause and Esc-only hint.
fn withdrawn_card(cols: u16, rows: u16) -> State {
    let item = InboxItem {
        id: ItemId("20261125T211204Z-7c1e9a40".to_string()),
        bot_id: "hello".to_string(),
        question: "Ship the withdrawn release?".to_string(),
        facts: approval_of("Ship the withdrawn release?", Some("git push --tags")),
        state: ItemState::Withdrawn,
        withdrawn_cause: Some("approval-changed".to_string()),
        at: "2026-11-25T21:12:04.000Z".to_string(),
        expires_at: "2026-11-26T21:12:04.000Z".to_string(),
        ..InboxItem::default()
    };
    let mut state = withdrawn_base(cols, rows);
    state.overlay_view.on_card = true;
    state.overlay = Some(Overlay {
        item_id: item.id.clone(),
        options: item.options.clone(),
        item,
        phase: Phase::Gone,
        buffer: String::new(),
        caret: 0,
        rerun: None,
    });
    open_card_on(&mut state);
    state
}

/// The run detail sheet of a failed run with the since-approval success line.
fn withdrawn_success_sheet(cols: u16, rows: u16) -> State {
    let mut state = withdrawn_base(cols, rows);
    let detail = RunDetail {
        run_id: "20261125T210404Z-e7d1c0a5".to_string(),
        bot_id: "hello".to_string(),
        source: "schedule".to_string(),
        dispatched_at: "2026-11-25T21:04:04.000Z".to_string(),
        exit: RunExit {
            reason: "timeout".to_string(),
            class: Some("budget".to_string()),
            detail: Some("ran past 30 minutes".to_string()),
            refusal: None,
        },
        duration_minutes: Some(30.0),
        cost_usd: Some(0.0123),
        delivery: vec![bots_tui::model::RunDelivery {
            channel: "telegram".to_string(),
            target: "ops".to_string(),
            state: "delivered".to_string(),
            evidence: None,
        }],
        run_folder: "/state/runs/20261125T210404Z-e7d1c0a5".to_string(),
        worktree: None,
        answer: Some("Partial notes before the timeout.".to_string()),
        since_approval: Some(SinceApproval {
            approved_at: "2026-11-25T20:00:00.000Z".to_string(),
            done: 2,
            failed: 0,
        }),
        ..RunDetail::default()
    };
    state.health = Some(Health {
        scroll: 0,
        settings: false,
        ids: false,
        run: Some(RunRead {
            run_id: "20261125T210404Z-e7d1c0a5".to_string(),
            detail: Some(detail),
            error: None,
        }),
    });
    state
}

/// The withdrawn states: the fold, the card and the sheet with a success line.
fn withdrawn_entries() -> Vec<Entry> {
    let shots = withdrawn_shots();
    vec![
        state_entry("withdrawn: the folded group", &shots, withdrawn_fold),
        state_entry("withdrawn: the card", &shots, withdrawn_card),
        state_entry(
            "withdrawn: the run detail success line",
            &shots,
            withdrawn_success_sheet,
        ),
    ]
}

// The four mockup frames draw from fixture data built inline here. Each frame fixes its own
// clock and zone offset and carries its own bots, questions, runs and times, so its ages and
// clock times draw as its target frame draws them.

/// One instant of a mockup frame, parsed so a bad literal fails loudly.
fn mockup_at(text: &str) -> i64 {
    parse_utc(text).expect("the mockup instant parses")
}

/// The zone offset the mockup frames draw their clock times in: UTC.
fn mockup_utc(_: i64) -> i64 {
    0
}

/// The zone offset the run detail frame draws its clock times in: one hour ahead of UTC.
fn mockup_plus_hour(_: i64) -> i64 {
    3_600
}

/// One bot row of a mockup world, with its last run when it has one.
fn mockup_bot(id: &str, state: &str, run: Option<StatusLastRun>) -> StatusRow {
    StatusRow {
        kind: "bot".to_string(),
        bot_id: id.to_string(),
        state: state.to_string(),
        last_run: run,
        ..StatusRow::default()
    }
}

/// One last run of a mockup bot.
fn mockup_last_run(id: &str, at: &str, reason: &str, class: Option<&str>) -> StatusLastRun {
    StatusLastRun {
        run_id: Some(id.to_string()),
        dispatched_at: Some(at.to_string()),
        exit_reason: Some(reason.to_string()),
        exit_class: class.map(str::to_string),
    }
}

/// One waiting question of a mockup world.
fn mockup_ask(
    id: &str,
    bot: &str,
    question: &str,
    at: &str,
    expires: &str,
    options: &[&str],
) -> InboxItem {
    InboxItem {
        id: ItemId(id.to_string()),
        bot_id: bot.to_string(),
        question: question.to_string(),
        state: ItemState::Open,
        at: at.to_string(),
        expires_at: expires.to_string(),
        options: options.iter().map(|option| option.to_string()).collect(),
        facts: match options.is_empty() {
            true => approval_of(question, None),
            false => answer_of(question),
        },
        ..InboxItem::default()
    }
}

/// One turn of a mockup conversation.
fn mockup_message(role: Role, bot: &str, by: &str, text: &str, at: &str) -> Message {
    Message {
        id: format!("m-{at}"),
        bot_id: bot.to_string(),
        role,
        text: text.to_string(),
        at: at.to_string(),
        run_id: None,
        by: by.to_string(),
    }
}

/// A state at one size with the clock and the zone offset fixed and the status and inbox reads
/// landed from the rows given.
fn mockup_base(
    cols: u16,
    rows: u16,
    now: i64,
    offset: fn(i64) -> i64,
    bots: Vec<StatusRow>,
    asks: Vec<InboxItem>,
) -> State {
    State {
        size: Size { cols, rows },
        now,
        local_offset: offset,
        status: Remote {
            rows: StatusPayload {
                rows: bots,
                ..StatusPayload::default()
            },
            last_ok_at: Some(now),
            ..Remote::default()
        },
        inbox: Remote {
            rows: asks,
            last_ok_at: Some(now),
            ..Remote::default()
        },
        ..State::default()
    }
}

/// Lands the conversation read of a mockup world: its turns, read four seconds before the
/// frame's clock, so the header draws the read's age as the frame draws it.
fn land_mockup_chat(state: &mut State, bot: &str, messages: Vec<Message>) {
    state.chat = Remote {
        rows: Transcript {
            version: 1,
            conversation_id: bot.to_string(),
            messages,
        },
        last_ok_at: Some(state.now - 4_000),
        ..Remote::default()
    };
}

/// Lands one bot's `show` read as the timeline the page and the panel's preview draw from.
fn land_mockup_show(state: &mut State, bot: &str, entries: Vec<TimelineEntry>) {
    state.timelines.by_bot.insert(
        bot.to_string(),
        Shown {
            payload: Some(TimelinePayload {
                version: 1,
                bot_id: bot.to_string(),
                transcript: "ok".to_string(),
                runs: "ok".to_string(),
                items: "ok".to_string(),
                truncated: false,
                entries,
            }),
            error: None,
        },
    );
}

/// The main screen frame: the page holds the keys on archive's conversation, with its schedule
/// line, the day's run and turns, and a draft in the composer, beside the panel that groups the
/// four bots with the done group opened.
fn mockup_main_screen(cols: u16, rows: u16) -> State {
    let now = mockup_at("2026-11-25T09:15:04.000Z");
    let mut state = mockup_base(
        cols,
        rows,
        now,
        mockup_utc,
        vec![
            mockup_bot(
                "archive",
                "ok",
                Some(mockup_last_run(
                    "20261125T081504Z-9d2c7e15",
                    "2026-11-25T08:15:04.000Z",
                    "completed",
                    None,
                )),
            ),
            mockup_bot(
                "hello",
                "held",
                Some(mockup_last_run(
                    "20261125T090704Z-7c1e9a40",
                    "2026-11-25T09:07:04.000Z",
                    "awaiting-decision",
                    Some("operator"),
                )),
            ),
            mockup_bot(
                "digest",
                "held",
                Some(mockup_last_run(
                    "20261125T091204Z-3f9d2b11",
                    "2026-11-25T09:12:04.000Z",
                    "awaiting-decision",
                    Some("operator"),
                )),
            ),
            mockup_bot(
                "nightly-report",
                "ok",
                Some(mockup_last_run(
                    "20261125T090304Z-5e1a8b39",
                    "2026-11-25T09:03:04.000Z",
                    "Upload timed out",
                    Some("environment"),
                )),
            ),
        ],
        vec![
            mockup_ask(
                "20261125T090704Z-7c1e9a40",
                "hello",
                "Ship the release?",
                "2026-11-25T09:07:04.000Z",
                "2026-11-26T09:07:04.000Z",
                &[],
            ),
            mockup_ask(
                "20261125T091204Z-3f9d2b11",
                "digest",
                "Which channel?",
                "2026-11-25T09:12:04.000Z",
                "2026-11-26T09:12:04.000Z",
                &["email", "chat"],
            ),
        ],
    );
    state.chat_view.bot = Some(BotId("archive".to_string()));
    state.tabs.open = vec![
        BotId("archive".to_string()),
        BotId("hello".to_string()),
        BotId("digest".to_string()),
    ];
    state.panel_open.push(Group::Done);
    land_mockup_chat(
        &mut state,
        "archive",
        vec![
            mockup_message(
                Role::Human,
                "archive",
                "ada",
                "How did queue latency compare last week?",
                "2026-11-25T09:14:00.000Z",
            ),
            mockup_message(
                Role::Bot,
                "archive",
                "bot",
                "Shadow traffic was faster at all three percentiles.\n\nPercentile      Legacy      Queue v2\np50             120 ms         96 ms\np95             410 ms        350 ms\np99             980 ms        890 ms\n\nWait for the canary results before calling this a win.",
                "2026-11-25T09:15:00.000Z",
            ),
        ],
    );
    land_mockup_show(
        &mut state,
        "archive",
        vec![
            TimelineEntry::Schedule(ScheduleEntry {
                summary: Some("Weekdays 09:00 UTC".to_string()),
                next_fire_at: Some("2026-11-30T09:00:00.000Z".to_string()),
            }),
            TimelineEntry::Run(RunEntry {
                // The event and the status read's dispatch are separate payloads, so the frame
                // draws the event at 09:00 while the panel's age reads the 08:15:04 dispatch.
                at: "2026-11-25T09:00:00.000Z".to_string(),
                run_id: Some("20261125T081504Z-9d2c7e15".to_string()),
                state: "done".to_string(),
                trigger: Some("schedule".to_string()),
                duration_ms: Some(12_000),
                actor: Some("schedule".to_string()),
                reason: None,
                detail: Some("Archived 18 files. No files skipped.".to_string()),
                progress: None,
            }),
            // The run's final message, which the panel's news line reads for a done bot.
            TimelineEntry::Message(MessageEntry {
                at: "2026-11-25T09:00:12.000Z".to_string(),
                run_id: Some("20261125T081504Z-9d2c7e15".to_string()),
                role: Role::Bot,
                text: "18 files archived".to_string(),
                ..MessageEntry::default()
            }),
        ],
    );
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = "Summarize the canary results when ready.".to_string();
    state.chat_view.caret = state.chat_view.draft.chars().count();
    state
}

/// The pinned question frame: the page holds hello's conversation with its decision card open at
/// the foot, the first reply picked and armed for review, and the draft kept aside named on the
/// composer's row.
fn mockup_pinned_question(cols: u16, rows: u16) -> State {
    let now = mockup_at("2026-11-25T09:14:04.000Z");
    let mut state = mockup_base(
        cols,
        rows,
        now,
        mockup_utc,
        vec![
            mockup_bot(
                "archive",
                "ok",
                Some(mockup_last_run(
                    "20261125T081404Z-9d2c7e15",
                    "2026-11-25T08:14:04.000Z",
                    "completed",
                    None,
                )),
            ),
            mockup_bot(
                "hello",
                "held",
                Some(mockup_last_run(
                    "20261125T090604Z-7c1e9a40",
                    "2026-11-25T09:06:04.000Z",
                    "awaiting-decision",
                    Some("operator"),
                )),
            ),
            mockup_bot(
                "digest",
                "held",
                Some(mockup_last_run(
                    "20261125T091104Z-3f9d2b11",
                    "2026-11-25T09:11:04.000Z",
                    "awaiting-decision",
                    Some("operator"),
                )),
            ),
            mockup_bot(
                "nightly-report",
                "ok",
                Some(mockup_last_run(
                    "20261125T090204Z-5e1a8b39",
                    "2026-11-25T09:02:04.000Z",
                    "Upload timed out",
                    Some("environment"),
                )),
            ),
        ],
        vec![
            mockup_ask(
                "20261125T090604Z-7c1e9a40",
                "hello",
                "Ship the release?",
                "2026-11-25T09:06:04.000Z",
                "2026-11-25T09:26:04.000Z",
                &[],
            ),
            mockup_ask(
                "20261125T091104Z-3f9d2b11",
                "digest",
                "Which channel?",
                "2026-11-25T09:11:04.000Z",
                "2026-11-26T09:11:04.000Z",
                &["email", "chat"],
            ),
        ],
    );
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.tabs.open = vec![
        BotId("archive".to_string()),
        BotId("hello".to_string()),
        BotId("digest".to_string()),
    ];
    state.panel_open.push(Group::Done);
    land_mockup_chat(
        &mut state,
        "hello",
        vec![
            mockup_message(
                Role::Human,
                "hello",
                "ada",
                "What changed on main since yesterday?",
                "2026-11-25T09:12:00.000Z",
            ),
            mockup_message(
                Role::Bot,
                "hello",
                "bot",
                "Three merges: lint fix, changelog and CI cache update.",
                "2026-11-25T09:13:00.000Z",
            ),
        ],
    );
    land_mockup_show(
        &mut state,
        "hello",
        vec![TimelineEntry::Schedule(ScheduleEntry {
            summary: None,
            next_fire_at: None,
        })],
    );
    let item = state
        .inbox
        .rows
        .iter()
        .find(|item| item.bot_id == "hello")
        .expect("hello waits on its question")
        .clone();
    state.overlay = Some(Overlay {
        item_id: item.id.clone(),
        options: item.options.clone(),
        item,
        phase: Phase::Idle,
        buffer: String::new(),
        caret: 0,
        rerun: None,
    });
    open_card_on(&mut state);
    state.chat_view.draft = "Summarize the canary results when ready.".to_string();
    state
}

/// The bots panel preview frame: the panel holds the keys on the failed nightly-report bot, so
/// the page leads with the preview of its outcome, schedule and last run's steps.
fn mockup_bots_panel_preview(cols: u16, rows: u16) -> State {
    let now = mockup_at("2026-11-25T02:14:04.000Z");
    let run_id = "20261125T020204Z-5e1a8b39";
    let mut state = mockup_base(
        cols,
        rows,
        now,
        mockup_utc,
        vec![
            mockup_bot(
                "archive",
                "ok",
                Some(mockup_last_run(
                    "20261125T011404Z-9d2c7e15",
                    "2026-11-25T01:14:04.000Z",
                    "completed",
                    None,
                )),
            ),
            mockup_bot(
                "hello",
                "held",
                Some(mockup_last_run(
                    "20261125T020604Z-7c1e9a40",
                    "2026-11-25T02:06:04.000Z",
                    "awaiting-decision",
                    Some("operator"),
                )),
            ),
            mockup_bot(
                "digest",
                "held",
                Some(mockup_last_run(
                    "20261125T021104Z-3f9d2b11",
                    "2026-11-25T02:11:04.000Z",
                    "awaiting-decision",
                    Some("operator"),
                )),
            ),
            mockup_bot(
                "nightly-report",
                "ok",
                Some(mockup_last_run(
                    run_id,
                    "2026-11-25T02:02:04.000Z",
                    "Upload timed out",
                    Some("environment"),
                )),
            ),
        ],
        vec![
            mockup_ask(
                "20261125T020604Z-7c1e9a40",
                "hello",
                "Ship the release?",
                "2026-11-25T02:06:04.000Z",
                "2026-11-26T02:06:04.000Z",
                &[],
            ),
            mockup_ask(
                "20261125T021104Z-3f9d2b11",
                "digest",
                "Which channel?",
                "2026-11-25T02:11:04.000Z",
                "2026-11-26T02:11:04.000Z",
                &["email", "chat"],
            ),
        ],
    );
    state.chat_view.bot = Some(BotId("nightly-report".to_string()));
    state.zone = Zone::Panel;
    state.tabs.open = vec![
        BotId("archive".to_string()),
        BotId("hello".to_string()),
        BotId("digest".to_string()),
    ];
    state.panel_open.push(Group::Done);
    land_mockup_chat(&mut state, "nightly-report", Vec::new());
    // Archive's own read, which the panel's news line reads for a done bot.
    land_mockup_show(
        &mut state,
        "archive",
        vec![
            TimelineEntry::Schedule(ScheduleEntry {
                summary: Some("Weekdays 09:00 UTC".to_string()),
                next_fire_at: Some("2026-11-25T09:00:00.000Z".to_string()),
            }),
            TimelineEntry::Run(RunEntry {
                at: "2026-11-25T01:14:04.000Z".to_string(),
                run_id: Some("20261125T011404Z-9d2c7e15".to_string()),
                state: "done".to_string(),
                trigger: None,
                duration_ms: None,
                actor: Some("schedule".to_string()),
                reason: None,
                detail: Some("Archived 18 files. No files skipped.".to_string()),
                progress: None,
            }),
            TimelineEntry::Message(MessageEntry {
                at: "2026-11-25T01:14:20.000Z".to_string(),
                run_id: Some("20261125T011404Z-9d2c7e15".to_string()),
                role: Role::Bot,
                text: "18 files archived".to_string(),
                ..MessageEntry::default()
            }),
        ],
    );
    land_mockup_show(
        &mut state,
        "nightly-report",
        vec![
            TimelineEntry::Schedule(ScheduleEntry {
                summary: Some("Daily 02:00 UTC".to_string()),
                next_fire_at: Some("2026-11-26T02:00:00.000Z".to_string()),
            }),
            TimelineEntry::Message(MessageEntry {
                at: "2026-11-25T02:00:00.000Z".to_string(),
                run_id: Some(run_id.to_string()),
                role: Role::Bot,
                text: "Started on schedule".to_string(),
                ..MessageEntry::default()
            }),
            TimelineEntry::Message(MessageEntry {
                at: "2026-11-25T02:01:00.000Z".to_string(),
                run_id: Some(run_id.to_string()),
                role: Role::Bot,
                text: "Generated report".to_string(),
                ..MessageEntry::default()
            }),
            TimelineEntry::Run(RunEntry {
                at: "2026-11-25T02:02:00.000Z".to_string(),
                run_id: Some(run_id.to_string()),
                state: "failed".to_string(),
                reason: Some("Upload timed out after 60s".to_string()),
                ..RunEntry::default()
            }),
        ],
    );
    // The preview's own read of the last run, kept while the panel holds the keys: the run
    // produced its report, and the delivery was not confirmed.
    state.preview_run = Some(RunRead {
        run_id: run_id.to_string(),
        detail: Some(RunDetail {
            run_id: run_id.to_string(),
            bot_id: "nightly-report".to_string(),
            delivery: vec![RunDelivery {
                channel: "telegram".to_string(),
                target: "ops".to_string(),
                state: "failed".to_string(),
                evidence: None,
            }],
            answer: Some("Report generated.".to_string()),
            ..RunDetail::default()
        }),
        error: None,
    });
    state
}

/// The run detail frame: the sheet open on hello's failed run, leading with its diagnosis, then
/// what happened, where to look and the run record.
fn mockup_run_detail(cols: u16, rows: u16) -> State {
    let now = mockup_at("2026-11-25T21:14:04.000Z");
    let run_id = "20261124T205000Z-aa11bb22";
    let mut state = mockup_base(
        cols,
        rows,
        now,
        mockup_plus_hour,
        vec![
            mockup_bot(
                "archive",
                "ok",
                Some(mockup_last_run(
                    "20261124T181404Z-9d2c7e15",
                    "2026-11-24T18:14:04.000Z",
                    "completed",
                    None,
                )),
            ),
            mockup_bot(
                "digest",
                "ok",
                Some(mockup_last_run(
                    "20261124T191404Z-3f9d2b11",
                    "2026-11-24T19:14:04.000Z",
                    "completed",
                    None,
                )),
            ),
            mockup_bot(
                "hello",
                "ok",
                Some(mockup_last_run(
                    run_id,
                    "2026-11-24T20:50:00.000Z",
                    "postcheck-failed",
                    Some("environment"),
                )),
            ),
            mockup_bot(
                "nightly-report",
                "ok",
                Some(mockup_last_run(
                    "20261124T200404Z-5e1a8b39",
                    "2026-11-24T20:04:04.000Z",
                    "completed",
                    None,
                )),
            ),
        ],
        Vec::new(),
    );
    state.chat_view.bot = Some(BotId("hello".to_string()));
    land_mockup_chat(&mut state, "hello", Vec::new());
    state.health = Some(Health {
        scroll: 0,
        settings: false,
        ids: false,
        run: Some(RunRead {
            run_id: run_id.to_string(),
            detail: Some(RunDetail {
                run_id: run_id.to_string(),
                bot_id: "hello".to_string(),
                source: "schedule".to_string(),
                dispatched_at: "2026-11-24T20:50:00.000Z".to_string(),
                exit: RunExit {
                    reason: "postcheck-failed".to_string(),
                    class: Some("environment".to_string()),
                    detail: Some(
                        "The remote branch changed while this run was working.".to_string(),
                    ),
                    refusal: None,
                },
                duration_minutes: Some(4.2),
                cost_usd: Some(0.0123),
                no_update: false,
                delivery: vec![RunDelivery {
                    channel: "telegram".to_string(),
                    target: "ops".to_string(),
                    state: "delivered".to_string(),
                    evidence: Some("message 4411".to_string()),
                }],
                run_folder: String::new(),
                worktree: Some(KeptTree {
                    path: "/trees/hello-aa11bb22".to_string(),
                    branch: Some("bots/hello-aa11bb22".to_string()),
                    kept_reason: Some("for inspection".to_string()),
                    diff_stat: Some("2 files changed, 14 insertions".to_string()),
                }),
                answer: None,
                since_approval: Some(SinceApproval {
                    approved_at: "2026-11-24T20:00:00.000Z".to_string(),
                    done: 2,
                    failed: 1,
                }),
                injection_warnings: Vec::new(),
                change: Default::default(),
            }),
            error: None,
        }),
    });
    state
}

/// The four mockup frames, each recorded once at its own size in colour, so each block
/// can be diffed against its target frame.
fn mockup_entries() -> Vec<Entry> {
    vec![
        state_entry(
            "Mockup 1 Main screen",
            &[(100, 28, Mode::Color)],
            mockup_main_screen,
        ),
        state_entry(
            "Mockup 2 Pinned question",
            &[(100, 28, Mode::Color)],
            mockup_pinned_question,
        ),
        state_entry(
            "Mockup 3 Bots panel preview",
            &[(100, 26, Mode::Color)],
            mockup_bots_panel_preview,
        ),
        state_entry(
            "Mockup 4 Run detail",
            &[(100, 27, Mode::Color)],
            mockup_run_detail,
        ),
    ]
}

/// The tier entries: the states a background fill would reach, drawn at the 256-colour and the
/// truecolor tier because every other golden file draws at 16 colours where a fill is invisible.
fn tiers_entries() -> Vec<Entry> {
    vec![
        state_entry("tiers: the page", TIER_SIZES, |cols, rows| {
            pane_support::frame_state("Page, every read landed", cols, rows)
        }),
        state_entry("tiers: chat", TIER_SIZES, |cols, rows| {
            chat_support::frame_state("Chat, loaded", cols, rows)
        }),
        state_entry("tiers: chat composing", TIER_PAIR, |cols, rows| {
            chat_support::frame_state("Chat, composing", cols, rows)
        }),
        state_entry("tiers: answer panel", TIER_PAIR, panel_decision),
        state_entry("tiers: command menu", TIER_PAIR, palette_filtered),
        state_entry("tiers: help", TIER_PAIR, help_on_activity),
        state_entry("tiers: transcript viewer", TIER_PAIR, chat_viewer),
        state_entry("tiers: composer", TIER_PAIR, composer_state),
    ]
}

/// The golden files, each with the entries that record it.
fn golden_files() -> Vec<(&'static str, Vec<Entry>)> {
    vec![
        ("lists.txt", lists_entries()),
        ("chat.txt", chat_entries()),
        ("panels.txt", panels_entries()),
        ("tiers.txt", tiers_entries()),
        ("withdrawn.txt", withdrawn_entries()),
        ("mockups.txt", mockup_entries()),
    ]
}

// ───────────────────────────────────────────────────────────────────
// 8. TESTS
// ───────────────────────────────────────────────────────────────────

/// Every pane frame draws cell for cell as the golden file records it.
#[test]
fn golden_lists() {
    check("lists.txt", &lists_entries());
}

/// Every chat frame draws cell for cell as the golden file records it.
#[test]
fn golden_chat() {
    check("chat.txt", &chat_entries());
}

/// Every answer panel, command menu and help panel draws cell for cell as the golden file records it.
#[test]
fn golden_panels() {
    check("panels.txt", &panels_entries());
}

/// Every frame at the 256-colour and truecolor tiers draws as recorded, because the other golden
/// files draw only at 16 colours and would not show a background fill.
#[test]
fn golden_tiers() {
    check("tiers.txt", &tiers_entries());
}

/// Every withdrawn frame draws cell for cell as the golden file records it.
#[test]
fn golden_withdrawn_states() {
    check("withdrawn.txt", &withdrawn_entries());
}

/// Each mockup frame draws cell for cell as the golden file records it, so the frame can
/// be diffed against its target.
#[test]
fn golden_mockups() {
    check("mockups.txt", &mockup_entries());
}

/// A run's page stands on the page with no ground of its own. A dot takes the ink of how its step
/// went and the line that closes a failed run is red whole, so only they carry the outcome.
#[test]
fn run_detail_failure_inks() {
    let mut state = mockup_run_detail(100, 27);
    let rgb = Mode::Rgb.options();
    let done = Color::Rgb(0xb4, 0xfa, 0x72);
    let failed = Color::Rgb(0xff, 0x82, 0x72);
    let text = |frame: &Buffer, y: u16| -> String {
        let row: String = (0..100).map(|x| frame[(x, y)].symbol()).collect();
        row.trim_end().to_string()
    };
    let at = |frame: &Buffer, words: &str| -> u16 {
        (0..27)
            .find(|y| text(frame, *y) == words)
            .unwrap_or_else(|| panic!("no row says {words:?}"))
    };
    let check = " \u{25cf} Check after the run";
    let send = " \u{25cf} Send Telegram / ops";
    let closing =
        " \u{273b} Run failed after 4m 12s (24 Nov 21:50 \u{b7} 2 of 3 runs done since approval)";
    for mode in [Mode::Rgb, Mode::Ascii, Mode::Mono] {
        let opts = Options {
            tier: Tier::Rgb,
            ..mode.options()
        };
        let frame = drawn_frame(&state, 100, 27, &opts);
        assert!(frame.content.iter().all(|cell| cell.bg == Color::Reset));
    }
    let frame = drawn_frame(&state, 100, 27, &rgb);
    assert_eq!(frame[(1, at(&frame, send))].fg, done);
    assert_eq!(frame[(1, at(&frame, check))].fg, failed);
    assert_eq!(frame[(1, at(&frame, closing))].fg, failed);

    let run = state
        .health
        .as_mut()
        .and_then(|health| health.run.as_mut())
        .and_then(|read| read.detail.as_mut())
        .expect("mockup has a run");
    run.exit.class = None;
    run.delivery[0].state = "queued".to_string();
    let frame = drawn_frame(&state, 100, 27, &rgb);
    // A delivery still waiting is neither sent nor failed, so its dot takes the ink of the unknown.
    assert_eq!(frame[(1, at(&frame, send))].fg, Color::Reset);
    at(
        &frame,
        "   \u{2514} Delivery waiting to be sent \u{b7} message 4411",
    );
    // With no failure class the run no longer failed, so its closing line says only how long it took.
    let took = closing.replace("failed after", "took");
    assert_ne!(frame[(1, at(&frame, &took))].fg, failed);
}

/// Whatever a later change puts on a surface, the text over it must stay readable and no glyph may
/// move, so every state a golden file records is drawn under each tier that fills a surface and
/// compared cell for cell against the same state drawn with no surface at all. A word on a fill
/// draws only an ink the surface holds or the sheet's own art ink, since an ink picked for the page
/// is the one colour nothing measured against that fill. No cell left on the page may draw an ink
/// the pairs chose against a fill, because nothing on the page picked it.
#[test]
fn dl_sweep_every_recorded_state_keeps_its_cells() {
    let plain_opts = Mode::Color.options();
    assert!(
        Theme::new(&plain_opts)
            .look()
            .fill(Plane::Selection)
            .is_none(),
        "the 16 colour draw bands a row, so no frame of the sweep is the surface-free one"
    );

    let mut entries: Vec<Entry> = lists_entries();
    entries.extend(panels_entries());
    entries.extend(chat_entries());

    for entry in &entries {
        // A shot's mode names the flags one golden block draws with, so a state recorded at one size
        // in several modes is swept once at that size.
        let mut sizes: Vec<(u16, u16)> = Vec::new();
        for &(cols, rows, _) in &entry.shots {
            if sizes.contains(&(cols, rows)) {
                continue;
            }
            sizes.push((cols, rows));
            let state = (entry.build)(cols, rows);
            let plain = drawn_frame(&state, cols, rows, &plain_opts);
            for (set, opts) in option_sets() {
                let look = Theme::new(&opts).look();
                let fills: Vec<Color> =
                    [Plane::Chrome, Plane::Raised, Plane::Selection, Plane::Ask]
                        .into_iter()
                        .filter_map(|plane| look.fill(plane))
                        .collect();
                let pair_only = pair_only_inks(opts.tier);
                let surface = surface_inks(opts.tier);
                let drawn = drawn_frame(&state, cols, rows, &opts);
                check_frame(
                    &entry.name,
                    set,
                    &fills,
                    &pair_only,
                    &surface,
                    &drawn,
                    &plain,
                );
            }
        }
    }
}

/// The two option sets the sweep draws under: a truecolor terminal and the fixed 256-colour table,
/// the two tiers that band a picked row.
///
/// A surface is a fill and the inks chosen against it, so each set names one background a reader can
/// meet. The 16 colour drawing every golden file records draws no fill, so it is the surface-free
/// frame the sweep reads every glyph against.
fn option_sets() -> [(&'static str, Options); 2] {
    [
        (
            "dark",
            Options {
                tier: Tier::Rgb,
                ..Options::default()
            },
        ),
        (
            "c256",
            Options {
                tier: Tier::C256,
                ..Options::default()
            },
        ),
    ]
}

/// One state drawn at one size under one option set, through the terminal and the draw call the
/// golden recording makes, so the sweep reads exactly the cells a golden file holds.
fn drawn_frame(state: &State, cols: u16, rows: u16, opts: &Options) -> Buffer {
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the sweep terminal opens");
    terminal
        .draw(|frame| screens::draw(frame, state, opts))
        .expect("the sweep frame draws");
    terminal.backend().buffer().clone()
}

/// The two debts a drawn cell owes a fill it sits on: an ink the surface chose and the glyph the
/// surface-free draw put in the same cell.
///
/// A fill may paint the cells under a glyph and may never move one, and a word on a fill may draw only
/// an ink the pair holds or the art ink the sheet keeps whatever lies under it. The terminal's own
/// ink and the inks a page role picked against the page are neither, which on a graded plane makes
/// them the colours nothing chose against that fill. A space over a fill is the fill itself, so it
/// owes no ink.
fn check_frame(
    name: &str,
    set: &str,
    fills: &[Color],
    pair_only: &[Color],
    surface: &[Color],
    drawn: &Buffer,
    plain: &Buffer,
) {
    // The drawn frame carries its own size, so the cells are read off it.
    let (cols, rows) = (drawn.area.width, drawn.area.height);
    for y in 0..rows {
        for x in 0..cols {
            let cell = &drawn[(x, y)];
            // The ruled page's band is its own fixed grey, which every page ink clears as it
            // stands, so a word on it keeps its page ink rather than a pair's.
            let on_band = ruled_bands().contains(&cell.bg);
            if fills.contains(&cell.bg)
                && !on_band
                && cell.symbol() != " "
                && !surface.contains(&cell.fg)
            {
                panic!(
                    "{name} {cols}x{rows} {set} ({x}, {y}) draws {:?} in {:?} on a fill, and no ink a surface chose is that colour",
                    cell.symbol(),
                    cell.fg
                );
            }
            if cell.bg == Color::Reset && cell.symbol() != " " && pair_only.contains(&cell.fg) {
                panic!(
                    "{name} {cols}x{rows} {set} ({x}, {y}) draws {:?} in a pair ink on the page",
                    cell.symbol()
                );
            }
            let want = plain[(x, y)].symbol();
            if cell.symbol() != want && !band_glyph(cell, want) {
                panic!(
                    "{name} {cols}x{rows} {set} ({x}, {y}) draws {:?} where the surface-free draw has {want:?}",
                    cell.symbol()
                );
            }
        }
    }
}

/// Whether a drawn cell differs from the surface-free draw only the way a band changes it.
///
/// A tier that holds a band draws a bot's letter with air at each side where the 16 colour draw
/// brackets it, and the band names the picked row, so the mark the 16 colour draw puts in front of
/// that row gives way to a blank wherever the band draws.
fn band_glyph(cell: &ratatui::buffer::Cell, want: &str) -> bool {
    cell.symbol() == " " && cell.bg != Color::Reset && matches!(want, "[" | "]" | "\u{276f}")
}

/// The fixed grey the ruled page bands its picked row with, at the two tiers that draw it.
fn ruled_bands() -> [Color; 2] {
    let fill = SHEET.surfaces.selection.fill;
    [fill.c256, fill.rgb]
}

/// The colours the surface pairs hold that no page role uses, at one tier.
///
/// A pair ink was chosen against its fill, so on the terminal's own background it is a colour whose
/// contrast nothing measured, which is why a page cell may not draw one.
fn pair_only_inks(tier: Tier) -> Vec<Color> {
    let inks = SHEET.colors;
    let page: Vec<Color> = [
        inks.text,
        inks.dim,
        inks.accent,
        inks.stale,
        inks.error,
        inks.needs_you,
        inks.working,
        inks.scheduled,
        inks.done,
        inks.stopped,
        inks.recurring,
        inks.unknown,
        inks.code,
        inks.keyword,
        inks.literal,
        inks.added,
        inks.rule,
        inks.dash,
        inks.band,
        inks.faint,
        inks.failed_dot,
        inks.hover,
    ]
    .into_iter()
    .map(|colour| ink_at(tier, colour))
    .collect();
    let mut pair_only: Vec<Color> = Vec::new();
    let set = SHEET.surfaces;
    for pair in [set.chrome, set.raised, set.selection] {
        for colour in [
            pair.text,
            pair.muted,
            pair.question,
            pair.working,
            pair.failed,
        ] {
            let colour = ink_at(tier, colour);
            if !page.contains(&colour) && !pair_only.contains(&colour) {
                pair_only.push(colour);
            }
        }
    }
    pair_only
}

/// The inks a role may draw on a fill at one tier.
///
/// A role takes its ink on a surface either from the pair that surface holds, so a state keeps its
/// contrast on any fill, or from the sheet's own art inks, which keep their colour wherever they
/// land. A page ink the pairs replace is in neither, so a cell on a fill may draw one of these and
/// nothing else.
fn surface_inks(tier: Tier) -> Vec<Color> {
    let inks = SHEET.colors;
    let mut surface: Vec<Color> = [
        inks.code,
        inks.keyword,
        inks.literal,
        inks.added,
        inks.accent,
    ]
    .into_iter()
    .map(|colour| ink_at(tier, colour))
    .collect();
    let set = SHEET.surfaces;
    for pair in [set.chrome, set.raised, set.selection] {
        for colour in [
            pair.text,
            pair.muted,
            pair.question,
            pair.working,
            pair.failed,
        ] {
            let colour = ink_at(tier, colour);
            if !surface.contains(&colour) {
                surface.push(colour);
            }
        }
    }
    surface
}

/// The value a tier takes out of a colour, which the sheet's own resolver keeps private.
fn ink_at(tier: Tier, colour: Colour) -> Color {
    match tier {
        Tier::C16 => colour.c16,
        Tier::C256 => colour.c256,
        Tier::Rgb => colour.rgb,
    }
}

/// The key table's rows in the one order the screen reads them, which is the order that decides
/// which key wins and where a label lands on a footer line, so the dump keeps that order.
#[test]
fn golden_key_table() {
    compare_or_write("keys.txt", &key_table_text());
}

/// Every state an entry list names is recorded in its golden file and every recorded state is named
/// by its list, so a state can never drop out of the table unnoticed. No two lists share a name.
#[test]
fn state_table_is_complete() {
    // The write pass replaces the files under the other tests' feet, so the comparison waits it out.
    if matches!(std::env::var(WRITE).as_deref(), Ok("1")) {
        return;
    }
    let mut listed: Vec<String> = Vec::new();
    for (file_name, entries) in golden_files() {
        for entry in &entries {
            if listed.contains(&entry.name) {
                panic!(
                    "{file_name} lists the state {:?} twice, so one name would carry two frames",
                    entry.name
                );
            }
            listed.push(entry.name.clone());
        }
        let path = Path::new(FOLDER).join(file_name);
        let text = match std::fs::read_to_string(&path) {
            Ok(text) => text,
            Err(error) => panic!("{} did not read: {error}", path.display()),
        };
        let recorded = recorded_states(&text);
        for entry in &entries {
            if !recorded.iter().any(|state| state == &entry.name) {
                panic!(
                    "{file_name} records no block for {:?}\n{REWRITE_HINT}",
                    entry.name
                );
            }
        }
        for state in &recorded {
            if !entries.iter().any(|entry| &entry.name == state) {
                panic!("{file_name} records {state:?}, which no entry builds\n{REWRITE_HINT}");
            }
        }
    }
}

/// A mono frame holds the same symbols as the colour frame of the same state and size, because
/// mono may drop the colour and nothing else.
#[test]
fn mono_draws_the_same_symbols() {
    // The recorded block opens with its header and then holds one line per row, so the symbol rows
    // are the line per row that follows the header and sits above the styled runs.
    let symbols = |entry: &Entry, cols: u16, rows: u16, mode: Mode| {
        let mut text = String::new();
        record(&mut text, entry, cols, rows, mode);
        text.lines()
            .skip(1)
            .take(usize::from(rows))
            .collect::<Vec<&str>>()
            .join("\n")
    };

    let mut entries: Vec<Entry> = lists_entries();
    entries.extend(chat_entries());
    entries.extend(panels_entries());
    let mut compared = 0usize;
    for entry in &entries {
        for &(cols, rows, mode) in &entry.shots {
            if !matches!(mode, Mode::Mono) {
                continue;
            }
            let colour = entry
                .shots
                .iter()
                .any(|&(c, r, m)| c == cols && r == rows && matches!(m, Mode::Color));
            if !colour {
                continue;
            }
            let mono = symbols(entry, cols, rows, Mode::Mono);
            let drawn = symbols(entry, cols, rows, Mode::Color);
            if let Some(row) = first_difference(&mono, &drawn) {
                panic!(
                    "{} draws row {row} differently at {cols}x{rows} under mono\n  mono:   {:?}\n  colour: {:?}",
                    entry.name,
                    line_at(&mono, row),
                    line_at(&drawn, row)
                );
            }
            compared += 1;
        }
    }
    assert!(
        compared > 0,
        "no state is recorded at one size in both mono and colour, so nothing was compared"
    );
}

/// Writes the four mockup frames as one truecolor HTML page, so a reader can set the screen as it
/// draws beside the approved mockup pictures and compare surfaces, bands and colours, which the
/// text frames in `mockups.txt` cannot show. Run with `BOTS_MOCKUP_HTML=<file>` and `--ignored`.
#[test]
#[ignore = "writes a picture page on request, compares nothing"]
fn mockup_pictures() {
    let Ok(out) = std::env::var("BOTS_MOCKUP_HTML") else {
        return;
    };
    let opts = Options {
        tier: Tier::Rgb,
        ..Options::default()
    };
    let hex = |colour: Color, fallback: &str| match colour {
        Color::Rgb(r, g, b) => format!("#{r:02x}{g:02x}{b:02x}"),
        _ => fallback.to_string(),
    };
    let mut page = String::from(
        "<!doctype html><meta charset=utf-8><title>Bots screen mockup frames</title><style>\
         body{background:#0b0b0c;color:#f0f0f0;font-family:system-ui;margin:24px}\
         h2{font-size:15px;font-weight:600}\
         .term{display:inline-block;background:#1f1f1f;border:1px solid #3f3f46;border-radius:8px;\
         padding:12px 16px;font:13px/19px 'JetBrains Mono',ui-monospace,monospace;white-space:pre}\
         .term div{min-height:19px}.term span{display:inline-block;height:19px;vertical-align:top}</style>",
    );
    for entry in mockup_entries() {
        for &(cols, rows, _) in &entry.shots {
            let state = (entry.build)(cols, rows);
            let buffer = drawn_frame(&state, cols, rows, &opts);
            page.push_str(&format!(
                "<section id=\"{}\"><h2>{}</h2><div class=term>",
                entry.name, entry.name
            ));
            for y in 0..rows {
                page.push_str("<div>");
                for x in 0..cols {
                    let cell = &buffer[(x, y)];
                    let (mut fg, mut bg) = (hex(cell.fg, "#f0f0f0"), hex(cell.bg, "#1f1f1f"));
                    if cell.modifier.contains(Modifier::REVERSED) {
                        std::mem::swap(&mut fg, &mut bg);
                    }
                    let mut style = format!("color:{fg};background:{bg}");
                    if cell.modifier.contains(Modifier::BOLD) {
                        style.push_str(";font-weight:700");
                    }
                    if cell.modifier.contains(Modifier::UNDERLINED) {
                        style.push_str(";text-decoration:underline");
                    }
                    let symbol = cell
                        .symbol()
                        .replace('&', "&amp;")
                        .replace('<', "&lt;")
                        .replace('>', "&gt;");
                    page.push_str(&format!("<span style=\"{style}\">{symbol}</span>"));
                }
                page.push_str("</div>");
            }
            page.push_str("</div></section>");
        }
    }
    std::fs::write(&out, page).expect("the picture page writes");
}
