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

/// The structure section of DESIGN.md, between its heading and the next top-level section.
fn design_section_five(document: &str) -> &str {
    let start = document
        .find("## 5. STRUCTURE")
        .expect("DESIGN.md holds the structure section");
    let rest = &document[start..];
    let end = rest
        .find("\n## 6.")
        .expect("DESIGN.md closes the structure section");
    &rest[..end]
}

/// The sidebar breakpoint the crate draws with, read from the metrics constants.
fn sidebar_breakpoint() -> String {
    let metrics = crate_file("src/style/metrics.rs");
    let line = metrics
        .lines()
        .find(|line| line.contains("pub const RULED_SIDEBAR_FROM: u16 ="))
        .expect("metrics.rs names the sidebar breakpoint");
    line.split('=')
        .nth(1)
        .map(|value| value.trim().trim_end_matches(';').to_string())
        .expect("the sidebar breakpoint has a value")
}

/// Section 5 describes the built one screen: the breakpoint, the grouped panel, the open-bot tabs,
/// the bot page with its pinned question card, the calm header line and the stacked fallback. It
/// also names none of the removed tabbed screen's surfaces.
#[test]
fn the_structure_section_matches_the_one_screen_as_built() {
    let document = crate_file("design/DESIGN.md");
    let section = design_section_five(&document);
    let lower = section.to_lowercase();
    let breakpoint = sidebar_breakpoint();
    assert!(
        lower.contains(&format!("{breakpoint} columns")),
        "DESIGN.md section 5 does not name the {breakpoint}-column breakpoint"
    );
    assert!(
        lower.contains("stack"),
        "the stacked narrow layout is not described"
    );
    for phrase in [
        "bots panel",
        "needs you",
        "failed",
        "working",
        "scheduled",
        "done",
        "idle",
        "open-bot tabs",
        "bot page",
        "schedule line",
        "question card",
        "composer",
        "header line",
        "read age",
        "picked row",
    ] {
        assert!(
            lower.contains(phrase),
            "DESIGN.md section 5 does not describe {phrase:?}"
        );
    }
    for removed in ["list over detail", "? n need you", "tab strip", "alt+1"] {
        assert!(
            !lower.contains(removed),
            "DESIGN.md section 5 still names the removed surface {removed:?}"
        );
    }
}

/// The whole document, not one section, records the surfaces the crate draws: the header line names
/// its brand, the read age and its two flags and repeats no count, and the bots panel lists the
/// shown bot on one line until the page is expanded over it.
#[test]
fn no_removed_surface_survives_anywhere_in_the_design() {
    let document = crate_file("design/DESIGN.md");
    let lower = document.to_lowercase();
    for removed in [
        "header counts",
        "? n need you",
        "◐ n working",
        "× n failed",
        "list over detail",
        "detail_from",
        "stacked panel the shown bot keeps its two lines",
    ] {
        assert!(
            !lower.contains(removed),
            "DESIGN.md still names the removed surface {removed:?}"
        );
    }
    // The header line's parts are the ones the crate draws: the brand, the read age and the flags.
    for role in ["app_title", "row_meta", "flag_failed", "flag_stale"] {
        assert!(
            lower.contains(role),
            "DESIGN.md does not record the header line's role {role:?}"
        );
    }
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
