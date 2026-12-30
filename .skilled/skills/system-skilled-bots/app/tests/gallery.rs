// ───────────────────────────────────────────────────────────────────
// MODULE: Component Gallery
// ───────────────────────────────────────────────────────────────────

//! Draws every component of the library in every state from a fixture, so one run with
//! `-- --nocapture` shows the whole library in a real terminal.
//! A test proves no component, no state and no sheet key goes unread, and the same output lands
//! under the target folder, so two runs can be compared.

// ───────────────────────────────────────────────────────────────────
// 1. MODULES
// ───────────────────────────────────────────────────────────────────

// The pane and chat tests each own a support module that builds their states, and the gallery
// entries read the same fixtures. Both reach the shared helpers through `super`, so this file
// loads them as its own modules and sits beside `common` as their crate root.
#[path = "chat/support.rs"]
mod chat_support;
mod common;
#[path = "panes/support.rs"]
mod pane_support;

// One module per group of components, each returning the entries it owns.
#[path = "gallery/chat.rs"]
mod chat;
#[path = "gallery/frame.rs"]
mod frame;
#[path = "gallery/lists.rs"]
mod lists;
#[path = "gallery/pages.rs"]
mod pages;
#[path = "gallery/panels.rs"]
mod panels;
#[path = "gallery/states.rs"]
mod states;
#[path = "gallery/timeline.rs"]
mod timeline;

// ───────────────────────────────────────────────────────────────────
// 2. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::path::Path;

use ratatui::backend::TestBackend;
use ratatui::buffer::{Buffer, Cell};
use ratatui::layout::Rect;
use ratatui::style::{Color, Modifier};
use ratatui::Frame;
use ratatui::Terminal;

use bots_tui::style::look::{idx, BorderKind, Borders, Look, Sheet, Tier};
use bots_tui::style::sheet::SHEET;

use crate::common::sheet_lines::{every_glyph, every_ink, every_role, every_spacing};

// ───────────────────────────────────────────────────────────────────
// 3. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The state count of each component, alphabetical, so a component cannot lose a state unnoticed.
///
/// A component is a file under `src/components`, named without its `.rs`, and its count is the
/// number of gallery entries it holds. The counts add up to the library's 270 states.
const STATES: [(&str, usize); 35] = [
    ("activity_row", 0),
    ("button_look", 6),
    ("composer", 13),
    ("detail_block", 8),
    ("elsewhere_page", 3),
    ("empty_state", 3),
    ("first_run", 4),
    ("footer_keys", 17),
    ("group_heading", 11),
    ("header", 12),
    ("health_page", 6),
    ("help_panel", 4),
    ("highlight", 2),
    // The rule that fits a footer draws nothing itself, its rows are drawn by `footer_keys`.
    ("key_fit", 0),
    ("markdown", 6),
    ("palette_confirm", 3),
    ("palette_panel", 9),
    ("panel", 5),
    ("pane_frame", 10),
    ("permissions_page", 8),
    ("question_card", 7),
    ("rule", 6),
    ("schedule_line", 8),
    ("scroll_marker", 11),
    ("selection_mark", 1),
    ("sidebar", 11),
    ("slash_list", 8),
    ("status_line", 13),
    ("status_mark", 9),
    ("step_row", 20),
    ("timeline_event", 10),
    ("too_small", 3),
    ("turn", 14),
    ("welcome", 10),
    ("working_line", 8),
];

/// What a failure of the page test tells the reader to do.
const PAGES_HINT: &str = "run the gallery and golden tests, then from the repository root run\n\
    python3 .skilled/skills/system-skilled-bots/app/scripts/component_pictures.py <target>/tmp\n\
    and bring the part under design-system/components in line";

/// The columns and rows a draw gets beyond its own area, a margin in which a draw that escapes the
/// area lands in a cell a test can see.
const MARGIN: u16 = 2;

/// The variable that turns the Nerd Font icons on in the shown gallery. The font is never
/// detected, so a run that renders the frames in a Nerd Font face asks for the icons by name.
const NERD_FONT: &str = "BOTS_GALLERY_NERD_FONT";

/// The sequence that ends a row, so no colour or weight runs past the row that set it.
const RESET: &str = "\u{1b}[0m";

/// The SGR code of each weight the gallery prints, in the order a terminal reads them.
const WEIGHTS: [(Modifier, &str); 5] = [
    (Modifier::BOLD, "1"),
    (Modifier::DIM, "2"),
    (Modifier::ITALIC, "3"),
    (Modifier::UNDERLINED, "4"),
    (Modifier::REVERSED, "7"),
];

// ───────────────────────────────────────────────────────────────────
// 4. TYPES
// ───────────────────────────────────────────────────────────────────

/// Draws one state of one component into an area with a look, from a fixture and a fixed clock.
type Draw = Box<dyn Fn(&mut Frame, Rect, &Look)>;

/// One state of one component, with the fixture behind it and the area it draws in.
pub struct Entry {
    /// The component's file name without `.rs`, so an entry and a module cannot drift apart.
    pub component: &'static str,
    /// The state this entry draws, unique within its component.
    pub state: &'static str,
    /// The columns the component draws in.
    pub cols: u16,
    /// The rows the component draws in.
    pub rows: u16,
    /// Draws this state into the given area with the given look, from a fixture and a fixed clock.
    pub draw: Draw,
}

/// One sheet key with a copy of the sheet that moves it alone.
struct Key {
    /// The name a failure reads, made of the sheet struct's name and the line's own.
    name: String,
    /// The sheet whose one line differs from the sheet the gallery draws with.
    sheet: Sheet,
    /// Draw the copy with the ASCII stand-ins, because the line this key moves is a stand-in.
    ascii: bool,
}

// ───────────────────────────────────────────────────────────────────
// 5. ENTRIES AND DRAWS
// ───────────────────────────────────────────────────────────────────

/// Every gallery entry, in the order the five files list their components.
fn all() -> Vec<Entry> {
    frame::entries()
        .into_iter()
        .chain(lists::entries())
        .chain(chat::entries())
        .chain(states::entries())
        .chain(panels::entries())
        .chain(timeline::entries())
        .collect()
}

/// The three colour tiers a frame is drawn at, so no value is proved unread by the one tier a
/// terminal without richer colour takes.
const TIERS: [Tier; 3] = [Tier::C16, Tier::C256, Tier::Rgb];

/// One look over the sheet at a tier, with the ASCII stand-ins on when a stand-in has a cell to
/// reach.
fn look_at(tier: Tier, ascii: bool) -> Look {
    Look::new(&SHEET, tier, false, ascii)
}

/// The look the gallery draws with: the sheet, the 16-colour tier and neither flag set.
fn default_look() -> Look {
    look_at(Tier::C16, false)
}

/// The look the shown gallery draws with: the default look, with the Nerd Font icons on when the
/// run sets `BOTS_GALLERY_NERD_FONT` to `1`. A picture rendered in a Nerd Font face then shows the
/// icons the screen draws under `--nerd-font`, and a plain run prints the frames it always did.
fn shown_look(nerd_font: Option<&str>) -> Look {
    default_look().with_nerd_font(matches!(nerd_font, Some("1")))
}

/// The component file names under `src/components`, less `mod.rs`, so a new file cannot go unseen.
fn component_files() -> Vec<String> {
    let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("src/components");
    let entries = std::fs::read_dir(&folder).expect("the component folder reads");
    let mut files: Vec<String> = Vec::new();
    for entry in entries {
        let path = entry.expect("the component folder entry reads").path();
        let Some(name) = path.file_name().and_then(|name| name.to_str()) else {
            continue;
        };
        let Some(component) = name.strip_suffix(".rs") else {
            continue;
        };
        if component == "mod" {
            continue;
        }
        files.push(component.to_string());
    }
    files.sort();
    files
}

/// One entry drawn into a test terminal a margin larger than its area, so a draw that reaches past
/// its area lands in a cell the caller can see.
fn draw_entry(entry: &Entry, look: &Look) -> Buffer {
    let cols = entry.cols + MARGIN;
    let rows = entry.rows + MARGIN;
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    let area = Rect::new(0, 0, entry.cols, entry.rows);
    terminal
        .draw(|frame| (entry.draw)(frame, area, look))
        .expect("the gallery frame draws");
    terminal.backend().buffer().clone()
}

/// Every entry drawn with one look, in the order the gallery lists them.
fn draw_all(entries: &[Entry], look: &Look) -> Vec<Buffer> {
    entries
        .iter()
        .map(|entry| draw_entry(entry, look))
        .collect()
}

/// Every cell one entry gets wrong: an area that stays blank, or a draw that lands outside it.
fn draw_problems(entry: &Entry, look: &Look) -> Vec<String> {
    let buffer = draw_entry(entry, look);
    let mut problems: Vec<String> = Vec::new();
    let mut drawn: usize = 0;
    for y in 0..buffer.area.height {
        for x in 0..buffer.area.width {
            let blank = buffer[(x, y)] == Cell::EMPTY;
            let inside = x < entry.cols && y < entry.rows;
            if inside && !blank {
                drawn += 1;
            }
            if !inside && !blank {
                problems.push(format!(
                    "{} {}: the cell ({x}, {y}) lies outside the {}x{} area",
                    entry.component, entry.state, entry.cols, entry.rows
                ));
            }
        }
    }
    if drawn == 0 {
        problems.push(format!(
            "{} {}: no cell of the {}x{} area draws",
            entry.component, entry.state, entry.cols, entry.rows
        ));
    }
    problems
}

// ───────────────────────────────────────────────────────────────────
// 6. SHEET KEYS
// ───────────────────────────────────────────────────────────────────

/// Every key of the sheet with a copy of `base` that a drawn frame can show, one copy per key.
///
/// A copy moves one line only, so a cell that moves with it is a cell that reads that line.
fn every_key(base: Sheet) -> Vec<Key> {
    let mut keys: Vec<Key> = Vec::new();

    for (name, _, pick) in every_ink() {
        let mut sheet = base;
        *pick(&mut sheet.colors) = idx(201);
        keys.push(Key {
            name: format!("ink {name}"),
            sheet,
            ascii: false,
        });
    }

    for (name, _, pick) in every_role() {
        let mut sheet = base;
        let role = pick(&mut sheet.roles);
        // A role that is already italic would not move under italic, so it takes reverse video.
        role.weights |= if role.weights.contains(Modifier::ITALIC) {
            Modifier::REVERSED
        } else {
            Modifier::ITALIC
        };
        keys.push(Key {
            name: format!("role {name}"),
            sheet,
            ascii: false,
        });
    }

    for (name, _, pick) in every_glyph() {
        let mut glyph_sheet = base;
        pick(&mut glyph_sheet.glyphs).glyph = "Z";
        keys.push(Key {
            name: format!("glyph {name}"),
            sheet: glyph_sheet,
            ascii: false,
        });

        // The ellipsis stands for cut text, so its stand-in is the three dots `clip` measures.
        let stand_in = if name == "ellipsis" { "ZZZ" } else { "Z" };
        let mut stand_in_sheet = base;
        pick(&mut stand_in_sheet.glyphs).stand_in = stand_in;
        keys.push(Key {
            name: format!("stand-in {name}"),
            sheet: stand_in_sheet,
            ascii: true,
        });
    }

    for (name, _, pick) in every_spacing() {
        let mut sheet = base;
        *pick(&mut sheet.spacing) += 3;
        keys.push(Key {
            name: format!("spacing {name}"),
            sheet,
            ascii: false,
        });
    }

    // One border kind exists, so no copy can differ. The match names every kind, so a second
    // kind does not compile until it adds its copy here.
    let Borders { panel } = SHEET.borders;
    match panel {
        BorderKind::Plain => {}
    }

    keys
}

// ───────────────────────────────────────────────────────────────────
// 7. TERMINAL OUTPUT
// ───────────────────────────────────────────────────────────────────

/// The sequence that sets one cell's colours and weights whole, so no earlier cell's style runs
/// into it and a cell with no style still resets both colours.
fn sgr(cell: &Cell) -> String {
    let mut codes = vec![code(cell.fg, false), code(cell.bg, true)];
    for (weight, number) in WEIGHTS {
        if cell.modifier.contains(weight) {
            codes.push(number.to_string());
        }
    }
    format!("\u{1b}[{}m", codes.join(";"))
}

/// The SGR code of one colour, as a foreground or a background, so a printed frame reads the way
/// the sheet drew it.
fn code(colour: Color, background: bool) -> String {
    let base: i32 = match colour {
        Color::Reset => 39,
        Color::Black => 30,
        Color::Red => 31,
        Color::Green => 32,
        Color::Yellow => 33,
        Color::Blue => 34,
        Color::Magenta => 35,
        Color::Cyan => 36,
        Color::Gray => 37,
        Color::DarkGray => 90,
        Color::LightRed => 91,
        Color::LightGreen => 92,
        Color::LightYellow => 93,
        Color::LightBlue => 94,
        Color::LightMagenta => 95,
        Color::LightCyan => 96,
        Color::White => 97,
        Color::Indexed(index) => return format!("{};5;{index}", if background { 48 } else { 38 }),
        Color::Rgb(red, green, blue) => {
            return format!(
                "{};2;{red};{green};{blue}",
                if background { 48 } else { 38 }
            );
        }
    };
    (base + if background { 10 } else { 0 }).to_string()
}

/// One row of cells as ANSI, each change of style written once and a reset at the row's end.
fn ansi_row(buffer: &Buffer, y: u16, cols: u16) -> String {
    let mut row = String::new();
    let mut held = String::new();
    for x in 0..cols {
        let cell = &buffer[(x, y)];
        let style = sgr(cell);
        if style != held {
            row.push_str(&style);
            held = style;
        }
        row.push_str(cell.symbol());
    }
    row.push_str(RESET);
    row
}

/// One row of cells as the symbols they draw, with the trailing blanks taken off.
fn plain_row(buffer: &Buffer, y: u16, cols: u16) -> String {
    let mut row = String::new();
    for x in 0..cols {
        row.push_str(buffer[(x, y)].symbol());
    }
    row.trim_end().to_string()
}

/// The rows of one entry with full colour, as the pictures of the design folder show them.
///
/// A sign two columns wide stands in two cells and a terminal needs the first alone, so the
/// second is left out here.
fn drawn_rows(entry: &Entry, look: &Look) -> Vec<String> {
    let mut buffer = draw_entry(entry, look);
    for y in 0..entry.rows {
        for x in 1..entry.cols {
            if ratatui::text::Span::raw(buffer[(x - 1, y)].symbol()).width() == 2 {
                buffer[(x, y)].set_symbol("");
            }
        }
    }
    (0..entry.rows)
        .map(|y| ansi_row(&buffer, y, entry.cols))
        .collect()
}

/// Every state of one part with full colour, as the pictures of the design folder show it.
fn picture_text(component: &str, entries: &[Entry]) -> String {
    let look = look_at(Tier::Rgb, false);
    let mut lines = vec![component.to_string()];
    for entry in entries.iter().filter(|entry| entry.component == component) {
        lines.push(format!("  {}", entry.state));
        lines.extend(drawn_rows(entry, &look));
    }
    body(&lines)
}

/// The text of the frame of one state alone, as its state picture is drawn from it.
fn state_picture_text(component: &str, entry: &Entry) -> String {
    let look = look_at(Tier::Rgb, false);
    let mut lines = vec![component.to_string(), format!("  {}", entry.state)];
    lines.extend(drawn_rows(entry, &look));
    body(&lines)
}

/// The lines as one file body, so a written gallery reads like the printed one.
fn body(lines: &[String]) -> String {
    let mut text = lines.join("\n");
    text.push('\n');
    text
}

// ───────────────────────────────────────────────────────────────────
// 8. TESTS
// ───────────────────────────────────────────────────────────────────

/// Every component file has a row of state counts, every row names a file, every component holds
/// the number of entries its row names and no two entries draw the same state.
#[test]
fn every_component_has_every_state() {
    let entries = all();
    let files = component_files();
    let mut problems: Vec<String> = Vec::new();

    for file in &files {
        match STATES.iter().find(|row| row.0 == file.as_str()) {
            None => problems.push(format!("src/components/{file}.rs has no row in STATES")),
            Some((_, states)) => {
                let drawn = entries
                    .iter()
                    .filter(|entry| entry.component == file.as_str())
                    .count();
                if drawn != *states {
                    problems.push(format!(
                        "{file} draws {drawn} states, and STATES names {states}"
                    ));
                }
            }
        }
    }

    for (component, _) in STATES {
        if !files.iter().any(|file| file == component) {
            problems.push(format!(
                "STATES names {component}, which no file under src/components holds"
            ));
        }
    }

    for (index, entry) in entries.iter().enumerate() {
        if !STATES
            .iter()
            .any(|(component, _)| *component == entry.component)
        {
            problems.push(format!(
                "{} {} has no row in STATES",
                entry.component, entry.state
            ));
        }
        let seen = entries[..index]
            .iter()
            .any(|seen| seen.component == entry.component && seen.state == entry.state);
        if seen {
            problems.push(format!(
                "{} draws the state {:?} twice",
                entry.component, entry.state
            ));
        }
    }

    assert!(
        problems.is_empty(),
        "the gallery's state table:\n{}",
        problems.join("\n")
    );
}

/// Every entry draws a cell inside its area and none outside it, so a blank state and a draw that
/// escapes its area both fail.
#[test]
fn every_state_draws() {
    let look = default_look();
    let mut problems: Vec<String> = Vec::new();
    for entry in all() {
        problems.extend(draw_problems(&entry, &look));
    }
    assert!(
        problems.is_empty(),
        "the gallery's drawn states:\n{}",
        problems.join("\n")
    );
}

/// Every key of the sheet moves a cell of some drawn state at some tier the app draws at, so a
/// key no component reads fails and the failure names that key.
///
/// The three tiers are swept because a value can be resolved at one and hidden at another: the
/// 16-colour tier leaves the tile's band to the terminal and draws the stand-in beside it, so a
/// role that only the richer tiers resolve would read as a key nothing draws.
#[test]
fn every_key_reaches_a_cell() {
    let entries = all();
    let mut reached: Vec<String> = Vec::new();
    let mut names: Vec<String> = Vec::new();
    let base = &SHEET;
    let plain: Vec<Vec<Buffer>> = TIERS
        .iter()
        .map(|tier| draw_all(&entries, &Look::new(base, *tier, false, false)))
        .collect();
    let ascii: Vec<Vec<Buffer>> = TIERS
        .iter()
        .map(|tier| draw_all(&entries, &Look::new(base, *tier, false, true)))
        .collect();
    for key in every_key(*base) {
        if !names.contains(&key.name) {
            names.push(key.name.clone());
        }
        if reached.contains(&key.name) {
            continue;
        }
        let moved = TIERS.iter().enumerate().any(|(at, tier)| {
            let look = Look::new(Box::leak(Box::new(key.sheet)), *tier, false, key.ascii);
            let before = if key.ascii { &ascii[at] } else { &plain[at] };
            entries
                .iter()
                .enumerate()
                .any(|(index, entry)| draw_entry(entry, &look) != before[index])
        });
        if moved {
            reached.push(key.name);
        }
    }
    let missing: Vec<String> = names
        .into_iter()
        .filter(|name| !reached.contains(name))
        .collect();

    assert!(
        missing.is_empty(),
        "these keys reach no cell of any drawn state:\n{}",
        missing.join("\n")
    );
}

/// Every component and every state of it printed as ANSI, so `-- --nocapture` shows the library in
/// the terminal, and the same frames written under the target folder for a later comparison. Each
/// file takes the component's name in kebab case, because a picture rendered from it keeps the
/// stem and the repository's names are kebab case. `BOTS_GALLERY_NERD_FONT=1` draws them with
/// the Nerd Font icons on.
#[test]
fn gallery_shows_every_component() {
    let entries = all();
    let look = shown_look(std::env::var(NERD_FONT).ok().as_deref());
    let folder = Path::new(env!("CARGO_TARGET_TMPDIR")).join("gallery");
    std::fs::create_dir_all(&folder).expect("the gallery folder is made under the target tmpdir");

    for (component, _) in STATES {
        let mut ansi: Vec<String> = vec![component.to_string()];
        let mut plain: Vec<String> = vec![component.to_string()];
        for entry in entries.iter().filter(|entry| entry.component == component) {
            let buffer = draw_entry(entry, &look);
            ansi.push(format!("  {}", entry.state));
            plain.push(format!("  {}", entry.state));
            for y in 0..entry.rows {
                ansi.push(ansi_row(&buffer, y, entry.cols));
                plain.push(plain_row(&buffer, y, entry.cols));
            }
        }
        for line in &ansi {
            println!("{line}");
        }
        let stem = component.replace('_', "-");
        let ansi_path = folder.join(format!("{stem}.ans"));
        std::fs::write(&ansi_path, body(&ansi)).expect("the gallery ansi file writes");
        let plain_path = folder.join(format!("{stem}.txt"));
        std::fs::write(&plain_path, body(&plain)).expect("the gallery text file writes");
    }
}

/// Every part has a page under `design-system/components` that names each of its states, a link to
/// its source and a picture drawn from the frames of today. A part with states also has one
/// picture for each state under its `states` folder. Each such picture is drawn from the frame
/// of its state alone. The frames are written first, because the picture script reads them when
/// this test asks for new pictures.
#[test]
fn every_component_has_its_page_and_picture() {
    let entries = all();
    let folder = Path::new(env!("CARGO_TARGET_TMPDIR")).join("gallery/pictures");
    std::fs::create_dir_all(&folder).expect("the picture folder is made under the target tmpdir");

    let parts: Vec<(&str, Vec<&str>, String, Vec<String>)> = STATES
        .iter()
        .map(|(component, _)| {
            let states = entries
                .iter()
                .filter(|entry| entry.component == *component)
                .map(|entry| entry.state)
                .collect();
            let state_texts = entries
                .iter()
                .filter(|entry| entry.component == *component)
                .map(|entry| state_picture_text(component, entry))
                .collect();
            let text = picture_text(component, &entries);
            let path = folder.join(format!("{}.ans", pages::stem(component)));
            std::fs::write(&path, &text).expect("the frames of the picture write");
            (*component, states, text, state_texts)
        })
        .collect();

    let problems = pages::problems(&parts);
    assert!(
        problems.is_empty(),
        "the design folder:\n{}\n{PAGES_HINT}",
        problems.join("\n")
    );
}

// ───────────────────────────────────────────────────────────────────
// 7. COMPOSER SURROUNDINGS
// ───────────────────────────────────────────────────────────────────

/// The sizes the composer's neighbours are checked at: a desktop, a phone held flat, a shorter
/// terminal still, a phone held tall and a wide window with the bots sidebar.
const SURROUNDING_SIZES: [(u16, u16); 5] = [(80, 24), (92, 12), (80, 10), (46, 36), (141, 40)];

/// One drawn Chat frame: its rows, the cell the cursor stands on and the row of the composer's
/// prompt.
struct Surroundings {
    rows: Vec<String>,
    cursor: Option<(u16, u16)>,
    prompt: usize,
}

/// Draws the whole screen and finds the composer's prompt row, the last row holding the prompt
/// glyph followed by `text`.
fn surroundings(
    state: &bots_tui::state::State,
    cols: u16,
    rows: u16,
    text: &str,
    case: &str,
) -> Surroundings {
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, &bots_tui::Options::default()))
        .expect("the frame draws");
    let backend = terminal.backend();
    let buffer = backend.buffer();
    let drawn: Vec<String> = (0..rows)
        .map(|y| (0..cols).map(|x| buffer[(x, y)].symbol()).collect())
        .collect();
    let needle = format!("\u{276f} {text}");
    let Some(prompt) = drawn.iter().rposition(|row| row.contains(&needle)) else {
        panic!(
            "{case} at {cols}x{rows} drew no composer:\n{}",
            drawn.join("\n")
        );
    };
    let cursor = backend
        .cursor_visible()
        .then(|| backend.cursor_position())
        .map(|at| (at.x, at.y));
    Surroundings {
        rows: drawn,
        cursor,
        prompt,
    }
}

/// The Chat tab with the bot chosen, in one read state, with an open ask and a send out where
/// the case names them.
fn surrounding_state(case: &str, cols: u16, rows: u16) -> bots_tui::state::State {
    use bots_tui::ids::Surface;
    use bots_tui::state::{ChatSending, Payload};
    let mut state = chat_support::base(cols, rows);
    state.chat_view.bot = Some(chat_support::hello());
    match case {
        "loading" => {}
        "failed" => chat_support::fail_chat(&mut state, chat_support::UNREADABLE),
        "empty" => chat_support::land(
            &mut state,
            Surface::Chat,
            Payload::Chat(chat_support::transcript("chat-empty.json")),
        ),
        _ => chat_support::land_chat(&mut state, "chat-transcript.json"),
    }
    if case == "notice" || case == "queued" {
        state.last_error = Some(bots_tui::state::StatusLine {
            source: bots_tui::state::Source::ChatSend,
            text: "bots-ui: chat refused".to_string(),
        });
    }
    if case == "queued" {
        state.chat_view.queued = Some(bots_tui::state::ChatQueued {
            bot: chat_support::hello(),
            conversation: None,
            text: "and the tests?".to_string(),
            removed: 0,
        });
    }
    if case == "working" || case == "queued" {
        state.chat_view.sending = Some(ChatSending {
            bot: chat_support::hello(),
            text: "is it done?".to_string(),
            removed: 0,
            started_at: chat_support::now() - 3_000,
        });
    }
    state
}

/// The first row at or above `at` that is neither the blank row of air over the composer, the
/// working line, the blank above it, nor the row that says what brings a folded question back. All of them keep
/// their place right above the composer.
fn above_standing_rows(rows: &[String], at: usize) -> usize {
    let working = |row: &String| row.contains("Working… (3s)");
    let standing = |row: &String| row.contains("Ctrl+]") || working(row);
    let air = |row: usize| rows[row].trim().is_empty() && (row == at || working(&rows[row + 1]));
    (0..=at)
        .rev()
        .find(|row| !standing(&rows[*row]) && !air(*row))
        .unwrap_or(0)
}

/// The composer stands with every neighbour it has today: the caption, the welcome block, the
/// folded ask, the notice row and the queued line above it, the transcript and the working line
/// above them, the
/// status row and the footer below it,
/// and the fields panel, the command menu and help docked under it. At four sizes
/// each neighbour keeps its order, none shares the composer's row, the prompt row is drawn and,
/// while typing, the cursor stands on it.
#[test]
fn composer_surroundings_keep_their_order_and_the_cursor_in_the_composer() {
    use bots_tui::keys::Key;
    use bots_tui::state::Msg;
    use bots_tui::update::update;
    for (cols, rows) in SURROUNDING_SIZES {
        let status_row = usize::from(rows) - 1;
        for case in [
            "loading",
            "failed",
            "empty",
            "rows",
            "working",
            "notice",
            "queued",
            "file list",
        ] {
            let mut state = surrounding_state(case, cols, rows);
            if case != "working" {
                update(&mut state, Msg::Key(Key::Enter));
                update(&mut state, Msg::Key(Key::Char('h')));
                update(&mut state, Msg::Key(Key::Char('i')));
            }
            if case == "file list" {
                update(&mut state, Msg::Key(Key::Char(' ')));
                update(&mut state, Msg::Key(Key::Char('@')));
                let id = state.file_list.as_ref().expect("the list opens").id;
                update(
                    &mut state,
                    Msg::FilesListed {
                        id,
                        files: vec!["src/lib.rs".to_string(), "src/app.rs".to_string()],
                    },
                );
            }
            let text = match case {
                "working" => "",
                "file list" => "hi @",
                _ => "hi",
            };
            let drawn = surroundings(&state, cols, rows, text, case);
            assert!(drawn.prompt < status_row, "{case} at {cols}x{rows}");
            if let Some(caption) = drawn
                .rows
                .iter()
                .position(|row| row.contains("hello \u{b7}"))
            {
                assert!(caption < drawn.prompt, "{case} at {cols}x{rows}: caption");
            }
            if let Some(ask) = drawn
                .rows
                .iter()
                .position(|row| row.contains("Ship the release?") && !row.contains('\u{258c}'))
            {
                assert!(ask < drawn.prompt, "{case} at {cols}x{rows}: ask");
            }
            // The welcome block of an empty, loading or failed conversation stands above the
            // composer and never on its row: its heading, its loading or failure line, or the
            // one line a short space folds it to.
            if let Some(welcome) = drawn.rows.iter().position(|row| {
                row.contains("bots ready")
                    || row.contains("Loading the conversation.")
                    || row.contains("Could not load")
                    || row.trim() == "? help"
            }) {
                assert!(welcome < drawn.prompt, "{case} at {cols}x{rows}: welcome");
            }
            // A chat failure stands on the notice row right above the composer's top rule, or on
            // the status row where the composer has no rules.
            // The file list's key row stands directly above the composer and its standing rows, its
            // files above that.
            if case == "file list" {
                let framed = drawn.prompt >= 3
                    && drawn.rows[drawn.prompt - 1].contains(&"\u{2500}".repeat(20));
                let under = if framed {
                    drawn.prompt - 2
                } else {
                    drawn.prompt - 1
                };
                let want = above_standing_rows(&drawn.rows, under);
                assert!(
                    drawn.rows[want].contains("Enter insert"),
                    "file list at {cols}x{rows}:\n{}",
                    drawn.rows.join("\n")
                );
                assert!(
                    drawn.rows[..want]
                        .iter()
                        .any(|row| row.contains("src/lib.rs")),
                    "file rows at {cols}x{rows}:\n{}",
                    drawn.rows.join("\n")
                );
            }
            // The queued line stands directly above the composer and its standing rows, over the top
            // rule or the bare prompt, and under the notice row.
            if case == "queued" {
                let framed = drawn.prompt >= 3
                    && drawn.rows[drawn.prompt - 1].contains(&"\u{2500}".repeat(20));
                let under = if framed {
                    drawn.prompt - 2
                } else {
                    drawn.prompt - 1
                };
                let want = above_standing_rows(&drawn.rows, under);
                assert!(
                    drawn.rows[want - 1].trim() == "Queued: and the tests?"
                        && drawn.rows[want].contains("takes it back"),
                    "queued at {cols}x{rows}:\n{}",
                    drawn.rows.join("\n")
                );
                if framed {
                    assert!(
                        drawn.rows[want - 2].contains("bots-ui: chat"),
                        "notice above the queued line at {cols}x{rows}:\n{}",
                        drawn.rows.join("\n")
                    );
                }
            }
            if case == "notice" {
                let at = drawn
                    .rows
                    .iter()
                    .position(|row| row.contains("bots-ui: chat"))
                    .unwrap_or_else(|| {
                        panic!("no notice at {cols}x{rows}:\n{}", drawn.rows.join("\n"))
                    });
                let framed = drawn.prompt >= 3
                    && drawn.rows[drawn.prompt - 1].contains(&"\u{2500}".repeat(20));
                let want = if framed {
                    above_standing_rows(&drawn.rows, drawn.prompt - 2)
                } else {
                    status_row
                };
                assert_eq!(
                    at,
                    want,
                    "notice at {cols}x{rows}:\n{}",
                    drawn.rows.join("\n")
                );
            }
            if case != "working" {
                let (_, y) = drawn.cursor.expect("typing shows the cursor");
                assert_eq!(
                    usize::from(y),
                    drawn.prompt,
                    "{case} at {cols}x{rows} cursor"
                );
            }
        }
        for (panel, keys) in [
            // A letter is text in the box, so the fields panel is reached through the menu.
            (
                "fields",
                [Key::Ctrl('p')]
                    .into_iter()
                    .chain("fields".chars().map(Key::Char))
                    .chain([Key::Enter])
                    .collect(),
            ),
            ("command menu", vec![Key::Char('/')]),
            ("help", vec![Key::Char('?')]),
        ] {
            let mut state = surrounding_state("rows", cols, rows);
            for key in keys {
                update(&mut state, Msg::Key(key));
            }
            let mut terminal =
                Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
            terminal
                .draw(|frame| bots_tui::screens::draw(frame, &state, &bots_tui::Options::default()))
                .expect("the frame draws");
            let buffer = terminal.backend().buffer();
            let frame_rows: Vec<String> = (0..rows)
                .map(|y| (0..cols).map(|x| buffer[(x, y)].symbol()).collect())
                .collect();
            // The input stands at the foot of the page, whatever opens over it.
            assert!(
                !frame_rows[0].contains('\u{276f}'),
                "the {panel} at {cols}x{rows} pushed the input to the first row:\n{}",
                frame_rows.join("\n")
            );
            // No panel covers the input: one that fits under it docks there, and one that would
            // fill the body docks above it and takes the rows left.
            // The menu is typed in the input itself, so its slash stands there. Help takes the page
            // from the conversation and keeps the hint; under the fields the input stands empty.
            let input = match panel {
                "command menu" => "/",
                "help" => "Message hello",
                _ => "",
            };
            let drawn = surroundings(&state, cols, rows, input, panel);
            if input.is_empty() {
                assert_eq!(
                    drawn.rows[drawn.prompt].trim(),
                    "\u{276f}",
                    "the {panel} at {cols}x{rows} covered the input:\n{}",
                    drawn.rows.join("\n")
                );
            }
            assert!(
                drawn.prompt < status_row,
                "the {panel} at {cols}x{rows} covered the input:\n{}",
                drawn.rows.join("\n")
            );
            // A rule is a run of rule glyphs as wide as a pane, so the sidebar's column beside it
            // does not hide it.
            let rule = |row: &String| {
                let run: String = "\u{2500}".repeat(20);
                let heavy: String = "\u{2501}".repeat(20);
                row.contains(&run) || row.contains(&heavy)
            };
            // A framed composer has its top rule inside the body, under the tab rule, and its
            // bottom rule right under the prompt, so the panel's rule is read below that.
            let framed = drawn.prompt >= 3 && rule(&drawn.rows[drawn.prompt - 1]);
            let from = if framed {
                drawn.prompt + 2
            } else {
                drawn.prompt + 1
            };
            let under = drawn.rows[from..status_row].iter().any(rule);
            let above = drawn.rows[1..drawn
                .prompt
                .saturating_sub(u16::from(framed) as usize)
                .max(1)]
                .iter()
                .any(|row| !row.trim().is_empty());
            assert!(
                under || above,
                "the {panel} at {cols}x{rows} is docked neither under nor above the input:\n{}",
                drawn.rows.join("\n")
            );
        }
    }
}
