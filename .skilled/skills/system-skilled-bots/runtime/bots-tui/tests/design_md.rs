// ───────────────────────────────────────────────────────────────────
// MODULE: Design Document Tests
// ───────────────────────────────────────────────────────────────────

//! The dark sheet and its written design agree.
//!
//! `design/DESIGN.md` carries a token table with one row per dark ink: its field name, its hex,
//! its 256-colour index and its 16-colour word. This test reads that table and the dark sheet's
//! `Inks` block in `src/style/sheet.rs` as text and fails, naming the drifting ink, when the two
//! disagree. An ink added to or dropped from one side alone fails too, so neither the code nor the
//! document can change without the other.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

// ───────────────────────────────────────────────────────────────────
// 2. THE TWO READERS
// ───────────────────────────────────────────────────────────────────

/// One ink as either side spells it: the 16-colour word, the 256 index and the hex. The terminal's
/// own colour reads as `default` in the two richer places.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Ink {
    word: String,
    index: String,
    hex: String,
}

/// The crate root, where both files are read from.
fn crate_file(path: &str) -> String {
    let full = Path::new(env!("CARGO_MANIFEST_DIR")).join(path);
    fs::read_to_string(&full).unwrap_or_else(|error| panic!("{}: {error}", full.display()))
}

/// The dark sheet's inks, read from the `colors: Inks { ... }` block of `pub const SHEET`.
///
/// A line `name: tiers(WORD, idx(N), hex("#rrggbb")),` gives all three values, and a line
/// `name: DEFAULT,` is the terminal's own colour at every tier.
fn sheet_inks(source: &str) -> BTreeMap<String, Ink> {
    let sheet = source
        .find("pub const SHEET: Sheet")
        .expect("sheet.rs defines the dark sheet");
    let rest = &source[sheet..];
    let open = rest
        .find("colors: Inks {")
        .expect("the dark sheet opens its inks");
    let body = &rest[open + "colors: Inks {".len()..];
    let close = body
        .find("\n    },")
        .expect("the dark sheet closes its inks");
    let mut inks = BTreeMap::new();
    for line in body[..close].lines() {
        let line = line.trim();
        if line.starts_with("//") || line.is_empty() {
            continue;
        }
        let Some((name, value)) = line.split_once(':') else {
            continue;
        };
        let value = value.trim().trim_end_matches(',');
        let ink = parse_sheet_value(value)
            .unwrap_or_else(|| panic!("sheet.rs ink {name} reads as no tier: {value}"));
        inks.insert(name.trim().to_string(), ink);
    }
    inks
}

/// One sheet value as an ink, absent where the text is neither a tier triple nor `DEFAULT`.
fn parse_sheet_value(value: &str) -> Option<Ink> {
    if value == "DEFAULT" {
        return Some(Ink {
            word: "DEFAULT".to_string(),
            index: "default".to_string(),
            hex: "default".to_string(),
        });
    }
    let inner = value.strip_prefix("tiers(")?.strip_suffix(')')?;
    let mut parts = inner.splitn(3, ',').map(str::trim);
    let word = parts.next()?.to_string();
    let index = parts
        .next()?
        .strip_prefix("idx(")?
        .strip_suffix(')')?
        .to_string();
    let hex = parts
        .next()?
        .strip_prefix("hex(\"")?
        .strip_suffix("\")")?
        .to_lowercase();
    Some(Ink { word, index, hex })
}

/// The token table's rows, keyed by the ink's field name.
///
/// The table is the one whose header row reads `| Name | Ink | Hex | 256 | 16 | Role |`. A cell
/// may wrap its value in backticks, which are dropped.
fn document_inks(document: &str) -> BTreeMap<String, Ink> {
    let header = "| Name | Ink | Hex | 256 | 16 | Role |";
    let start = document
        .find(header)
        .expect("DESIGN.md holds the token table");
    let mut inks = BTreeMap::new();
    for line in document[start..].lines().skip(2) {
        if !line.starts_with('|') {
            break;
        }
        let cells: Vec<String> = line
            .trim_matches('|')
            .split('|')
            .map(|cell| cell.trim().trim_matches('`').to_string())
            .collect();
        assert!(cells.len() >= 6, "a token row holds too few cells: {line}");
        let ink = Ink {
            word: cells[4].clone(),
            index: cells[3].clone(),
            hex: cells[2].to_lowercase(),
        };
        let name = cells[1].clone();
        assert!(
            inks.insert(name.clone(), ink).is_none(),
            "DESIGN.md lists the ink {name} twice"
        );
    }
    inks
}

/// Every disagreement between the two sides, one line per drifting ink, empty when they agree.
fn drift(sheet: &BTreeMap<String, Ink>, document: &BTreeMap<String, Ink>) -> Vec<String> {
    let mut found = Vec::new();
    for (name, ink) in sheet {
        match document.get(name) {
            None => found.push(format!("{name}: in sheet.rs but not in DESIGN.md")),
            Some(written) if written != ink => found.push(format!(
                "{name}: sheet.rs has {} {} {}, DESIGN.md has {} {} {}",
                ink.hex, ink.index, ink.word, written.hex, written.index, written.word
            )),
            Some(_) => {}
        }
    }
    for name in document.keys().filter(|name| !sheet.contains_key(*name)) {
        found.push(format!("{name}: in DESIGN.md but not in sheet.rs"));
    }
    found
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

/// Every dark ink in the sheet matches its row in the design document on hex, index and word, and
/// neither side holds an ink the other lacks.
#[test]
fn every_dark_ink_matches_the_design_document() {
    let sheet = sheet_inks(&crate_file("src/style/sheet.rs"));
    let document = document_inks(&crate_file("design/DESIGN.md"));
    assert!(
        sheet.len() >= 20,
        "the sheet reader found only {} inks",
        sheet.len()
    );
    let found = drift(&sheet, &document);
    assert!(
        found.is_empty(),
        "DESIGN.md and the dark sheet drift:\n{}",
        found.join("\n")
    );
}

/// A hex changed on either side alone is caught and named, and so is an ink only one side holds.
#[test]
fn a_one_sided_change_names_the_drifting_ink() {
    let sheet = sheet_inks(&crate_file("src/style/sheet.rs"));
    let document = document_inks(&crate_file("design/DESIGN.md"));

    let mut edited = sheet.clone();
    if let Some(ink) = edited.get_mut("working") {
        ink.hex = "#d77758".to_string();
    }
    let found = drift(&edited, &document);
    assert_eq!(found.len(), 1, "{found:?}");
    assert!(found[0].starts_with("working: "), "{found:?}");

    let mut written = document.clone();
    if let Some(ink) = written.get_mut("rule") {
        ink.index = "244".to_string();
    }
    let found = drift(&sheet, &written);
    assert_eq!(found.len(), 1, "{found:?}");
    assert!(found[0].starts_with("rule: "), "{found:?}");

    let mut short = document;
    short.remove("band");
    assert_eq!(
        drift(&sheet, &short),
        vec!["band: in sheet.rs but not in DESIGN.md".to_string()]
    );
}
