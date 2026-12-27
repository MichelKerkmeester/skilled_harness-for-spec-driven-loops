// ───────────────────────────────────────────────────────────────────
// MODULE: Design Document Tests
// ───────────────────────────────────────────────────────────────────

//! The dark sheet and its written design agree.
//!
//! `design-system/DESIGN.md` carries a token table with one row per dark ink: its field name, its hex,
//! its 256-colour index and its 16-colour word. This test reads that table and the dark sheet's
//! `Inks` block in `src/style/sheet.rs` as text and fails, naming the drifting ink, when the two
//! disagree. An ink added to or dropped from one side alone fails too, so neither the code nor the
//! document can change without the other.
//!
//! A second test exports the sheet as tokens: every ink, role, glyph, spacing and metric with
//! the meaning its doc comment gives it. A plain run fails naming the first differing line when
//! the exported file and the sheet disagree, and `BOTS_TOKENS_WRITE=1` rewrites the file.

// ───────────────────────────────────────────────────────────────────
// 1. MODULES
// ───────────────────────────────────────────────────────────────────

mod common;

// ───────────────────────────────────────────────────────────────────
// 2. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

use ratatui::style::{Color, Modifier};

use bots_tui::style::look::{Colour, Ink as InkName, Role};

use crate::common::sheet_lines::{every_glyph, every_ink, every_role, every_spacing};

// ───────────────────────────────────────────────────────────────────
// 3. THE TWO READERS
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
// 4. TOKEN EXPORT
// ───────────────────────────────────────────────────────────────────

/// The variable that turns the comparison into a rewrite of the token file.
const TOKENS_WRITE: &str = "BOTS_TOKENS_WRITE";

/// The doc meaning above one field, joined into one line where the comment wraps.
fn joined(pending: &[String]) -> String {
    pending
        .join(" ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

/// The meaning of every field of one struct in `look.rs`, read from its doc comments as text.
fn struct_meanings(source: &str, owner: &str) -> BTreeMap<String, String> {
    let opening = format!("pub struct {owner} {{");
    let start = source
        .find(&opening)
        .unwrap_or_else(|| panic!("look.rs defines the struct {owner}"));
    let mut meanings = BTreeMap::new();
    let mut pending: Vec<String> = Vec::new();
    for line in source[start..].lines().skip(1) {
        let trimmed = line.trim();
        if trimmed == "}" {
            break;
        }
        if let Some(text) = trimmed.strip_prefix("///") {
            pending.push(text.trim().to_string());
            continue;
        }
        if let Some(field) = trimmed.strip_prefix("pub ") {
            if let Some((name, _)) = field.split_once(':') {
                let name = name.trim();
                assert!(
                    meanings
                        .insert(name.to_string(), joined(&pending))
                        .is_none(),
                    "look.rs names the {owner} field {name} twice"
                );
            }
        }
        pending.clear();
    }
    meanings
}

/// The meaning of one named line, absent with a line that names the line no doc comment stands above.
fn meaning_of(meanings: &BTreeMap<String, String>, owner: &str, name: &str) -> String {
    meanings
        .get(name)
        .filter(|text| !text.is_empty())
        .cloned()
        .unwrap_or_else(|| panic!("look.rs gives no doc comment meaning to the {owner} {name}"))
}

/// Every metric constant of `metrics.rs` with its meaning, read from the source as text.
///
/// A constant is a line `pub const NAME: TYPE = VALUE` under its doc comment, so a constant
/// the file gains joins the export and the token comparison fails until the file is rewritten.
fn metrics(source: &str) -> Vec<(String, String, u64)> {
    let mut found = Vec::new();
    let mut pending: Vec<String> = Vec::new();
    for line in source.lines() {
        let trimmed = line.trim();
        if let Some(text) = trimmed.strip_prefix("///") {
            pending.push(text.trim().to_string());
            continue;
        }
        if let Some(rest) = trimmed.strip_prefix("pub const ") {
            let (head, value) = rest
                .split_once('=')
                .unwrap_or_else(|| panic!("metrics.rs constant {trimmed} holds no value"));
            let name = head
                .split(':')
                .next()
                .unwrap_or_default()
                .trim()
                .to_string();
            let value = value.trim().trim_end_matches(';').trim();
            let number: u64 = value.parse().unwrap_or_else(|_| {
                panic!("metrics.rs constant {name} has no whole number value: {value}")
            });
            let text = joined(&pending);
            assert!(
                !text.is_empty(),
                "metrics.rs gives no doc comment meaning to the constant {name}"
            );
            found.push((name, text, number));
        }
        pending.clear();
    }
    found
}

/// One string as JSON text.
fn quoted(text: &str) -> String {
    serde_json::to_string(text).expect("one string always writes as JSON text")
}

/// One optional string as JSON text.
fn quoted_or_null(text: Option<&str>) -> String {
    text.map_or_else(|| "null".to_string(), quoted)
}

/// The word the 16-colour tier draws an ink in: the terminal word of the colour, named as the
/// design document names it, where the terminal's own colour reads `DEFAULT`.
///
/// A colour at an indexed or truecolour value holds no word, so it fails naming the ink rather
/// than exporting a word no terminal word stands for.
fn word16(name: &str, colour: Colour) -> String {
    let word = match colour.c16 {
        Color::Reset => "DEFAULT",
        Color::Black => "BLACK",
        Color::Red => "RED",
        Color::Green => "GREEN",
        Color::Yellow => "YELLOW",
        Color::Blue => "BLUE",
        Color::Magenta => "MAGENTA",
        Color::Cyan => "CYAN",
        Color::Gray => "GRAY",
        Color::DarkGray => "DARK_GRAY",
        Color::LightRed => "LIGHT_RED",
        Color::LightGreen => "LIGHT_GREEN",
        Color::LightYellow => "LIGHT_YELLOW",
        Color::LightBlue => "LIGHT_BLUE",
        Color::LightMagenta => "LIGHT_MAGENTA",
        Color::LightCyan => "LIGHT_CYAN",
        Color::White => "WHITE",
        other => panic!("the ink {name} holds no 16-colour word: {other:?}"),
    };
    word.to_string()
}

/// The truecolour text of one ink, or null where the terminal keeps its own colour.
fn hex_rgb(name: &str, colour: Colour) -> Option<String> {
    match colour.rgb {
        Color::Rgb(red, green, blue) => Some(format!("#{red:02x}{green:02x}{blue:02x}")),
        Color::Reset => None,
        other => panic!("the ink {name} holds no truecolour hex value: {other:?}"),
    }
}

/// The 256-colour index of one ink, or null where the terminal keeps its own colour.
fn index256(name: &str, colour: Colour) -> Option<u8> {
    match colour.c256 {
        Color::Indexed(index) => Some(index),
        Color::Reset => None,
        other => panic!("the ink {name} holds no 256-colour index: {other:?}"),
    }
}

/// The field name one ink answers to, so a role names its ink as the sheet names the field.
///
/// The match names every ink, so an ink the sheet gains fails to compile here until it is named.
fn ink_name(ink: InkName) -> &'static str {
    match ink {
        InkName::Text => "text",
        InkName::Dim => "dim",
        InkName::Accent => "accent",
        InkName::Stale => "stale",
        InkName::Error => "error",
        InkName::NeedsYou => "needs_you",
        InkName::Working => "working",
        InkName::Scheduled => "scheduled",
        InkName::Done => "done",
        InkName::Stopped => "stopped",
        InkName::Recurring => "recurring",
        InkName::Unknown => "unknown",
        InkName::Code => "code",
        InkName::Keyword => "keyword",
        InkName::Literal => "literal",
        InkName::Added => "added",
        InkName::Rule => "rule",
        InkName::Dash => "dash",
        InkName::Band => "band",
        InkName::Faint => "faint",
        InkName::FailedDot => "failed_dot",
        InkName::Hover => "hover",
        InkName::QuestionBand => "question_band",
        InkName::CardSurface => "card_surface",
        InkName::ErrorSurface => "error_surface",
        InkName::Button => "button",
        InkName::ButtonLit => "button_lit",
        InkName::Thought => "thought",
        InkName::BoxText => "box_text",
        InkName::BoxError => "box_error",
        InkName::BoxRunning => "box_running",
        InkName::BoxDone => "box_done",
        InkName::BoxFailed => "box_failed",
        InkName::AddRow => "add_row",
        InkName::AddGutter => "add_gutter",
        InkName::AddWord => "add_word",
        InkName::DelRow => "del_row",
        InkName::DelGutter => "del_gutter",
        InkName::DelWord => "del_word",
    }
}

/// The weights a role adds, each by its word, or nothing where it adds none.
///
/// A weight that draws only at 16 colours and in mono says so, because it stands in for a colour
/// there and draws at no other tier.
fn weight_words(role: Role) -> Option<String> {
    let mut words: Vec<String> = Vec::new();
    for (weight, word) in [
        (Modifier::BOLD, "bold"),
        (Modifier::ITALIC, "italic"),
        (Modifier::DIM, "dim"),
        (Modifier::UNDERLINED, "underlined"),
        (Modifier::REVERSED, "reversed"),
    ] {
        if role.weights.contains(weight) {
            words.push(word.to_string());
        } else if role.weights16.contains(weight) {
            words.push(format!("{word} at 16 colours and in mono"));
        }
    }
    (!words.is_empty()).then(|| words.join(", "))
}

/// One token object as pretty JSON lines, each field on its own line under the array indent.
fn token_object(fields: &[String]) -> String {
    let mut text = String::from("    {\n");
    for (index, field) in fields.iter().enumerate() {
        text.push_str("      ");
        text.push_str(field);
        if index + 1 < fields.len() {
            text.push(',');
        }
        text.push('\n');
    }
    text.push_str("    }");
    text
}

/// The tokens of the sheet as one JSON text: every ink, role, glyph and spacing the shared
/// sheet lines name, then every metric constant of `metrics.rs`, each with its doc meaning.
fn tokens_text() -> String {
    let look = crate_file("src/style/look.rs");
    let ink_meanings = struct_meanings(&look, "Inks");
    let role_meanings = struct_meanings(&look, "Roles");
    let glyph_meanings = struct_meanings(&look, "Glyphs");
    let spacing_meanings = struct_meanings(&look, "Spacing");

    let mut inks: Vec<String> = Vec::new();
    for (name, colour, _) in every_ink() {
        let rgb = quoted_or_null(hex_rgb(name, colour).as_deref());
        let index =
            index256(name, colour).map_or_else(|| "null".to_string(), |index| index.to_string());
        inks.push(token_object(&[
            format!("\"name\": {}", quoted(name)),
            format!(
                "\"meaning\": {}",
                quoted(&meaning_of(&ink_meanings, "ink", name))
            ),
            format!("\"rgb\": {rgb}"),
            format!("\"c256\": {index}"),
            format!("\"c16\": {}", quoted(&word16(name, colour))),
        ]));
    }

    let mut roles: Vec<String> = Vec::new();
    for (name, role, _) in every_role() {
        let ink = role.ink.map(ink_name);
        roles.push(token_object(&[
            format!("\"name\": {}", quoted(name)),
            format!(
                "\"meaning\": {}",
                quoted(&meaning_of(&role_meanings, "role", name))
            ),
            format!("\"ink\": {}", quoted_or_null(ink)),
            format!(
                "\"weight\": {}",
                quoted_or_null(weight_words(role).as_deref())
            ),
        ]));
    }

    let mut glyphs: Vec<String> = Vec::new();
    for (name, glyph, _) in every_glyph() {
        glyphs.push(token_object(&[
            format!("\"name\": {}", quoted(name)),
            format!(
                "\"meaning\": {}",
                quoted(&meaning_of(&glyph_meanings, "glyph", name))
            ),
            format!("\"sign\": {}", quoted(glyph.glyph)),
            format!("\"ascii\": {}", quoted(glyph.stand_in)),
            format!("\"nerd\": {}", quoted_or_null(glyph.icon)),
        ]));
    }

    let mut spacing: Vec<String> = Vec::new();
    for (name, value, _) in every_spacing() {
        spacing.push(token_object(&[
            format!("\"name\": {}", quoted(name)),
            format!(
                "\"meaning\": {}",
                quoted(&meaning_of(&spacing_meanings, "spacing", name))
            ),
            format!("\"value\": {value}"),
        ]));
    }

    let mut metric_tokens: Vec<String> = Vec::new();
    for (name, meaning, value) in metrics(&crate_file("src/style/metrics.rs")) {
        metric_tokens.push(token_object(&[
            format!("\"name\": {}", quoted(&name)),
            format!("\"meaning\": {}", quoted(&meaning)),
            format!("\"value\": {value}"),
        ]));
    }

    let array = |objects: &[String]| -> String {
        if objects.is_empty() {
            "[]".to_string()
        } else {
            format!("[\n{}\n  ]", objects.join(",\n"))
        }
    };
    let mut text = String::from("{\n");
    text.push_str("  \"description\": ");
    text.push_str(&quoted(
        "The tokens of the bots terminal app exported from the style sheet.",
    ));
    text.push_str(",\n");
    text.push_str(&format!("  \"inks\": {},\n", array(&inks)));
    text.push_str(&format!("  \"roles\": {},\n", array(&roles)));
    text.push_str(&format!("  \"glyphs\": {},\n", array(&glyphs)));
    text.push_str(&format!("  \"spacing\": {},\n", array(&spacing)));
    text.push_str(&format!("  \"metrics\": {}\n", array(&metric_tokens)));
    text.push_str("}\n");
    text
}

/// The export of the sheet against `tokens.json`: the same text passes, one differing line
/// fails naming that line, and `BOTS_TOKENS_WRITE=1` rewrites the file from the sheet.
#[test]
fn tokens_export_matches_the_token_file() {
    let expected = tokens_text();
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("design-system/tokens/tokens.json");
    if matches!(std::env::var(TOKENS_WRITE).as_deref(), Ok("1")) {
        if let Some(folder) = path.parent() {
            fs::create_dir_all(folder).expect("the tokens folder is writable");
        }
        fs::write(&path, &expected).expect("the token file is writable");
        return;
    }
    let written = match fs::read_to_string(&path) {
        Ok(written) => written,
        Err(error) => panic!(
            "{} did not read: {error}\nrun with {TOKENS_WRITE}=1 to write it from the sheet",
            path.display()
        ),
    };
    if written != expected {
        let mut index = 0usize;
        let mut written_lines = written.lines();
        let mut expected_lines = expected.lines();
        loop {
            match (written_lines.next(), expected_lines.next()) {
                (Some(left), Some(right)) if left == right => index += 1,
                (left, right) => panic!(
                    "{} line {} differs\n  file:  {:?}\n  sheet: {:?}\nrun with {TOKENS_WRITE}=1 \
                     only when a token change is intended",
                    path.display(),
                    index + 1,
                    left.unwrap_or_default(),
                    right.unwrap_or_default()
                ),
            }
        }
    }
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

/// Every dark ink in the sheet matches its row in the design document on hex, index and word, and
/// neither side holds an ink the other lacks.
#[test]
fn every_dark_ink_matches_the_design_document() {
    let sheet = sheet_inks(&crate_file("src/style/sheet.rs"));
    let document = document_inks(&crate_file("design-system/DESIGN.md"));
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

/// The width below which the screen draws its narrow forms, read from the metrics constants.
fn narrow_below() -> String {
    let metrics = crate_file("src/style/metrics.rs");
    let line = metrics
        .lines()
        .find(|line| line.contains("pub const NARROW_BELOW: u16 ="))
        .expect("metrics.rs names the narrow-forms width");
    line.split('=')
        .nth(1)
        .map(|value| value.trim().trim_end_matches(';').to_string())
        .expect("the narrow-forms width has a value")
}

/// Section 5 describes the built one screen: the narrow-forms width, the grouped panel, the
/// open-bot tabs, the bot page with its pinned question card, the calm header line and the
/// stacked fallback. It also names none of the removed tabbed screen's surfaces.
#[test]
fn the_structure_section_matches_the_one_screen_as_built() {
    let document = crate_file("design-system/DESIGN.md");
    let section = design_section_five(&document);
    let lower = section.to_lowercase();
    let narrow = narrow_below();
    assert!(
        lower.contains(&format!("{narrow} columns")),
        "DESIGN.md section 5 does not name the {narrow}-column width"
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
    let document = crate_file("design-system/DESIGN.md");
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
    let document = document_inks(&crate_file("design-system/DESIGN.md"));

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
