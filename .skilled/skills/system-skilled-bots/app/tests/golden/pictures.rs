// ───────────────────────────────────────────────────────────────────
// MODULE: Page Pictures
// ───────────────────────────────────────────────────────────────────

//! Holds the page pictures of the design-system folder to the golden entries.
//!
//! One test reads `pages.json`, draws each named entry at its size in truecolour and writes the
//! frame beside the other picture frames, so the picture script draws each page picture from
//! the frames of today and a picture older than the code is found by its sum.
//!
//! Four pages have no entry in the recorded lists because no other test builds their states.
//! Their entries stand here alone, built from the fixtures their own tests build them from, so
//! drawing them for a picture here records nothing in a golden file.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use ratatui::backend::TestBackend;
use ratatui::buffer::{Buffer, Cell};
use ratatui::style::{Color, Modifier};
use ratatui::Terminal;

use bots_tui::keys::Key;
use bots_tui::model::{parse_utc, GrantTarget, StandingGrant, StatusRow, WaitingElsewhere};
use bots_tui::screens;
use bots_tui::state::permissions::ElsewherePage;
use bots_tui::state::{Effect, Health, Msg, Payload, Read, Size, State};
use bots_tui::update::update;

use super::{Entry, Mode};

use crate::pane_support;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The sequence that ends a row, so no colour or weight runs past the row that set it.
const RESET: &str = "\u{1b}[0m";

/// The SGR code of each weight a printed row carries, in the order a terminal reads them.
const WEIGHTS: [(Modifier, &str); 5] = [
    (Modifier::BOLD, "1"),
    (Modifier::DIM, "2"),
    (Modifier::ITALIC, "3"),
    (Modifier::UNDERLINED, "4"),
    (Modifier::REVERSED, "7"),
];

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// One picture `pages.json` names: its page folder, its file and the entry that draws it.
struct Pic {
    /// The folder of the page under `design-system/pages`.
    folder: String,
    /// The picture file name in the page's `screenshots` folder.
    file: String,
    /// The entry name that draws the picture.
    entry: String,
    /// The columns the entry is drawn at.
    cols: u16,
    /// The rows the entry is drawn at.
    rows: u16,
}

impl Pic {
    /// The file name without `.png`, which the frame file takes.
    fn stem(&self) -> &str {
        self.file.strip_suffix(".png").unwrap_or(&self.file)
    }
}

// ───────────────────────────────────────────────────────────────────
// 4. PAGE STATES
// ───────────────────────────────────────────────────────────────────

/// A state at one size whose status read names the four bots the page tests draw.
fn listed_state(cols: u16, rows: u16) -> State {
    let mut state = State {
        now: parse_utc("2026-11-25T21:14:04.000Z").expect("the fixture instant parses"),
        size: Size { cols, rows },
        ..State::default()
    };
    state.status.rows.rows = ["hello", "digest", "builder", "archive"]
        .iter()
        .map(|bot| StatusRow {
            kind: "bot".to_string(),
            bot_id: (*bot).to_string(),
            ..StatusRow::default()
        })
        .collect();
    state
}

/// One permission of the drawing, with nobody having used it yet.
fn grant(bot: &str, kind: &str, expires: &str) -> StandingGrant {
    StandingGrant {
        grant_id: format!("{bot}.{kind}"),
        bot_id: bot.into(),
        kind: kind.into(),
        expires_at: expires.into(),
        uses: Some(0),
        max_uses: Some(20),
        state: Some("active".into()),
        ..StandingGrant::default()
    }
}

/// The four permissions the permissions page test draws with, in the order it lists them.
fn grants() -> Vec<StandingGrant> {
    let used = |grant: StandingGrant, uses: u32, at: &str, run: &str| StandingGrant {
        uses: Some(uses),
        last_used_at: Some(at.into()),
        last_run_id: Some(run.into()),
        ..grant
    };
    vec![
        StandingGrant {
            covers: Some("action".into()),
            action: Some(r#"{"command":"npm test"}"#.into()),
            state: Some("ended".into()),
            ended_because: Some("bot-changed".into()),
            ..grant("archive", "delete", "2026-11-26T01:00:00.000Z")
        },
        used(
            grant("builder", "bypass", "2026-11-25T22:10:00.000Z"),
            5,
            "2026-11-25T21:02:00.000Z",
            "20261125T210200Z-b",
        ),
        StandingGrant {
            covers: Some("place".into()),
            target: Some(GrantTarget {
                place: "channel".into(),
                value: "#releases".into(),
            }),
            item_id: Some("20261125T200000Z-d".into()),
            ..grant("digest", "post", "2026-11-25T23:40:00.000Z")
        },
        used(
            StandingGrant {
                covers: Some("action".into()),
                action: Some(r#"{"command":"rm -r tmp/cache"}"#.into()),
                ..grant("hello", "delete", "2026-11-26T21:14:00.000Z")
            },
            3,
            "2026-11-25T14:10:00.000Z",
            "20261125T141000Z-h",
        ),
    ]
}

/// The health page over the status fixture, with its first listener down, as the gallery draws it.
fn page_health(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    if let Some(listener) = state.status.rows.listeners.first_mut() {
        listener.state = "down".to_string();
    }
    state.health = Some(Health::default());
    state
}

/// The settings page the command menu opens: the menu state with the settings entry typed and run.
fn page_settings(cols: u16, rows: u16) -> State {
    let mut state = super::palette_menu(cols, rows);
    for c in "settings".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    update(&mut state, Msg::Key(Key::Enter));
    assert!(
        state.health.as_ref().is_some_and(|health| health.settings),
        "the settings entry of the command menu opened no settings page"
    );
    state
}

/// The page of permissions with its four permissions landed, as the permissions tests draw it.
fn page_permissions(cols: u16, rows: u16) -> State {
    let mut state = listed_state(cols, rows);
    let effects = bots_tui::update::permissions::open(&mut state);
    let generation = effects
        .iter()
        .find_map(|effect| match effect {
            Effect::FetchPermissions { generation } => Some(*generation),
            _ => None,
        })
        .expect("the list is read");
    bots_tui::update::permissions::on_listed(
        &mut state,
        generation,
        Ok(Read {
            payload: Payload::Permissions(grants()),
            warning: None,
        }),
    );
    state
}

/// The page of another repository with two questions waiting there, as the permissions tests draw it.
fn page_elsewhere(cols: u16, rows: u16) -> State {
    let mut state = listed_state(cols, rows);
    state.status.rows.checkout = Some(bots_tui::model::CheckoutScope {
        waiting_elsewhere: vec![WaitingElsewhere {
            identity: "acme/shop".into(),
            waiting: 2,
            checkout: Some("/Users/me/code/shop".into()),
        }],
        ..bots_tui::model::CheckoutScope::default()
    });
    state.elsewhere = Some(ElsewherePage {
        identity: "acme/shop".into(),
        home: Some("/Users/me".into()),
    });
    state
}

/// The four page entries that stand for this test alone, each recorded at no shot.
fn picture_entries() -> Vec<Entry> {
    vec![
        Entry {
            name: "page: health".to_string(),
            build: Box::new(page_health),
            shots: Vec::new(),
        },
        Entry {
            name: "page: settings".to_string(),
            build: Box::new(page_settings),
            shots: Vec::new(),
        },
        Entry {
            name: "page: permissions".to_string(),
            build: Box::new(page_permissions),
            shots: Vec::new(),
        },
        Entry {
            name: "page: elsewhere".to_string(),
            build: Box::new(page_elsewhere),
            shots: Vec::new(),
        },
    ]
}

// ───────────────────────────────────────────────────────────────────
// 5. FRAMES
// ───────────────────────────────────────────────────────────────────

/// The SGR code of one colour, as a foreground or a background.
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

/// The sequence that sets one cell's colours and weights whole.
fn sgr(cell: &Cell) -> String {
    let mut codes = vec![code(cell.fg, false), code(cell.bg, true)];
    for (weight, number) in WEIGHTS {
        if cell.modifier.contains(weight) {
            codes.push(number.to_string());
        }
    }
    format!("\u{1b}[{}m", codes.join(";"))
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

/// One picture as the gallery writes a part: its name, one state line and its rows in truecolour.
///
/// A sign two columns wide stands in two cells and a terminal needs the first alone, so the
/// second is left out here, as the gallery leaves it out.
fn frame_text(pic: &Pic, entry: &Entry) -> String {
    let state = (entry.build)(pic.cols, pic.rows);
    let mut terminal =
        Terminal::new(TestBackend::new(pic.cols, pic.rows)).expect("the picture terminal opens");
    terminal
        .draw(|frame| {
            screens::draw(frame, &state, &Mode::Rgb.options());
        })
        .expect("the picture frame draws");
    let mut buffer = terminal.backend().buffer().clone();
    for y in 0..pic.rows {
        for x in 1..pic.cols {
            if ratatui::text::Span::raw(buffer[(x - 1, y)].symbol()).width() == 2 {
                buffer[(x, y)].set_symbol("");
            }
        }
    }
    let mut lines = vec![pic.stem().to_string(), format!("  {}", entry.name)];
    lines.extend((0..pic.rows).map(|y| ansi_row(&buffer, y, pic.cols)));
    let mut text = lines.join("\n");
    text.push('\n');
    text
}

/// The 64-bit FNV-1a sum of the drawn text, which the picture script writes into the picture.
fn stamp(text: &str) -> String {
    let sum = text.bytes().fold(0xcbf2_9ce4_8422_2325_u64, |sum, byte| {
        (sum ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3)
    });
    format!("{sum:016x}")
}

// ───────────────────────────────────────────────────────────────────
// 6. PAGES.JSON
// ───────────────────────────────────────────────────────────────────

/// One string field of one entry, absent where the entry holds no string there.
fn field(entry: &serde_json::Value, key: &str) -> Option<String> {
    entry.get(key)?.as_str().map(str::to_string)
}

/// Every picture `pages.json` names, with one problem line per picture it cannot name.
fn pictures(ds: &Path, problems: &mut Vec<String>) -> Vec<Pic> {
    let path = ds.join("pages/pages.json");
    let text = match std::fs::read_to_string(&path) {
        Ok(text) => text,
        Err(error) => {
            problems.push(format!(
                "design-system/pages/pages.json did not read: {error}"
            ));
            return Vec::new();
        }
    };
    let root: serde_json::Value = match serde_json::from_str(&text) {
        Ok(root) => root,
        Err(error) => {
            problems.push(format!(
                "design-system/pages/pages.json did not parse: {error}"
            ));
            return Vec::new();
        }
    };
    let Some(pages) = root.get("pages").and_then(serde_json::Value::as_array) else {
        problems.push("design-system/pages/pages.json holds no pages array".to_string());
        return Vec::new();
    };
    let mut pics = Vec::new();
    for page in pages {
        let Some(folder) = field(page, "folder") else {
            problems.push("a page of pages.json names no folder".to_string());
            continue;
        };
        let Some(shots) = page
            .get("screenshots")
            .and_then(serde_json::Value::as_array)
        else {
            problems.push(format!(
                "the page {folder} of pages.json holds no screenshots"
            ));
            continue;
        };
        for shot in shots {
            let (Some(file), Some(entry), Some(cols), Some(rows)) = (
                field(shot, "file"),
                field(shot, "entry"),
                shot.get("cols").and_then(serde_json::Value::as_u64),
                shot.get("rows").and_then(serde_json::Value::as_u64),
            ) else {
                problems.push(format!(
                    "a picture of the page {folder} in pages.json lacks a file, an entry, a size"
                ));
                continue;
            };
            let (Ok(cols), Ok(rows)) = (u16::try_from(cols), u16::try_from(rows)) else {
                problems.push(format!(
                    "the picture {file} of the page {folder} names a size no frame takes"
                ));
                continue;
            };
            pics.push(Pic {
                folder: folder.clone(),
                file,
                entry,
                cols,
                rows,
            });
        }
    }
    pics
}

/// The picture files of one screenshots folder, absent where the folder is absent.
fn screenshot_files(shot_folder: &Path) -> Vec<String> {
    let Ok(entries) = std::fs::read_dir(shot_folder) else {
        return Vec::new();
    };
    let mut files: Vec<String> = entries
        .filter_map(Result::ok)
        .filter(|entry| entry.path().extension().is_some_and(|ext| ext == "png"))
        .filter_map(|entry| entry.file_name().into_string().ok())
        .collect();
    files.sort();
    files
}

// ───────────────────────────────────────────────────────────────────
// 7. TESTS
// ───────────────────────────────────────────────────────────────────

/// Every picture of `pages.json` is drawn by the entry it names, its picture was drawn from the
/// frames of today, no page folder stands unnamed and no picture stands unlisted.
#[test]
fn page_pictures_match_pages_json_and_their_frames() {
    let crate_root = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let ds = crate_root.join("design-system");
    let pages_folder = ds.join("pages");
    let mut problems: Vec<String> = Vec::new();
    let pics = pictures(&ds, &mut problems);

    let mut entries: Vec<Entry> = Vec::new();
    for (_, list) in super::golden_files() {
        entries.extend(list);
    }
    entries.extend(picture_entries());
    let mut by_name: BTreeMap<&str, usize> = BTreeMap::new();
    for (index, entry) in entries.iter().enumerate() {
        if by_name.insert(entry.name.as_str(), index).is_some() {
            problems.push(format!(
                "the entry {:?} is built twice for the page pictures",
                entry.name
            ));
        }
    }

    let frames_folder = Path::new(env!("CARGO_TARGET_TMPDIR")).join("golden/pictures");
    std::fs::create_dir_all(&frames_folder)
        .expect("the picture frame folder is made under the target tmpdir");

    let mut stems: Vec<&str> = Vec::new();
    for pic in &pics {
        let stem = pic.stem();
        if stems.contains(&stem) {
            problems.push(format!(
                "the picture stem {stem} is named twice in pages.json"
            ));
        }
        stems.push(stem);
        let Some(&index) = by_name.get(pic.entry.as_str()) else {
            problems.push(format!(
                "pages.json names the entry {:?} for {} and no golden entry builds it",
                pic.entry, pic.file
            ));
            continue;
        };
        let text = frame_text(pic, &entries[index]);
        let frame_path = frames_folder.join(format!("{stem}.ans"));
        std::fs::write(&frame_path, &text).expect("the picture frame writes");
        let picture = pages_folder
            .join(&pic.folder)
            .join("screenshots")
            .join(&pic.file);
        match std::fs::read(&picture) {
            Ok(bytes) => {
                let sum = stamp(&text);
                if !bytes.windows(sum.len()).any(|part| part == sum.as_bytes()) {
                    problems.push(format!(
                        "the picture {} of the page {} was not drawn from the frames of today",
                        pic.file, pic.folder
                    ));
                }
            }
            Err(_) => problems.push(format!(
                "design-system/pages/{}/screenshots/{} is missing",
                pic.folder, pic.file
            )),
        }
    }

    let mut listed: BTreeMap<&str, Vec<&str>> = BTreeMap::new();
    for pic in &pics {
        listed
            .entry(pic.folder.as_str())
            .or_default()
            .push(pic.file.as_str());
    }
    if let Ok(entries) = std::fs::read_dir(&pages_folder) {
        for entry in entries.filter_map(Result::ok) {
            if !entry.path().is_dir() {
                continue;
            }
            let Ok(folder) = entry.file_name().into_string() else {
                continue;
            };
            let Some(files) = listed.get(folder.as_str()) else {
                problems.push(format!(
                    "design-system/pages/{folder} is not named in pages.json"
                ));
                continue;
            };
            for file in screenshot_files(&entry.path().join("screenshots")) {
                if !files.contains(&file.as_str()) {
                    problems.push(format!(
                        "design-system/pages/{folder}/screenshots/{file} is not listed in pages.json"
                    ));
                }
            }
        }
    }

    assert!(
        problems.is_empty(),
        "the page pictures:\n{}\nrun the gallery and golden tests, then run \
         component_pictures.py on the target tmp folder",
        problems.join("\n")
    );
}
