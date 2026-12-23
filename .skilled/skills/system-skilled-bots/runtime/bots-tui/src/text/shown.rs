// ───────────────────────────────────────────────────────────────────
// MODULE: Shown text
// ───────────────────────────────────────────────────────────────────

//! Text from a bot or its tree, turned into what may be drawn.
//!
//! A person says yes to what they read, so nothing in such a text may draw as nothing, as
//! something else or as more rows than it has. The module says what is drawn, not what is
//! refused: whatever is not a plain blank or a visible character stands there by name. It
//! imports no drawing types, so a caller picks the inks for `stale`, line numbers and `↪`.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use serde_json::Value;
use unicode_width::UnicodeWidthChar;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// Where a text stands, which decides the rules that are its own.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Role {
    /// A question, a reply, a reason or a field name. These stand outside any rule or number,
    /// so line and block characters could draw a second card around them.
    Prose,
    /// A command, a value, a plan item, a file name, a memory, a test or a skill.
    Code,
    /// A changed line of a file, without its `+` or `-`.
    Changed,
}

/// A run of drawn characters in one ink.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Piece {
    /// The characters as they are drawn.
    pub text: String,
    /// True where the screen wrote the words in place of the bot's characters.
    pub stale: bool,
}

/// One drawn row.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Row {
    /// The real line the row belongs to, counted from 1.
    pub line: usize,
    /// True when the row above goes on here. It then takes `↪` in place of a number.
    pub continued: bool,
    /// The row's characters.
    pub pieces: Vec<Piece>,
}

/// A text laid out with the room for its line numbers.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Block {
    /// Whether a line number stands in front of each real line.
    pub numbered: bool,
    /// The cells of the number itself, without the two blanks behind it. 0 without numbers.
    pub digits: usize,
    /// The drawn rows.
    pub rows: Vec<Row>,
}

/// One field of the details, at the end of its path.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Leaf {
    /// The path, such as `command.0` or `env."A.B"`. Draw it as [`Role::Prose`].
    pub name: String,
    /// The value. Draw it as [`Role::Code`].
    pub value: String,
}

/// What a bot's arguments are drawn under.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Args {
    /// A command that is a text, with the other fields beside it.
    Command { command: String, rest: Vec<Leaf> },
    /// A plan and nothing else, one text for each step.
    Plan(Vec<String>),
    /// Everything else, one row for each leaf.
    Details(Vec<Leaf>),
}

/// A character on its way to a row, with its ink.
type Cell = (char, bool);

// ───────────────────────────────────────────────────────────────────
// 3. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// Letters of other alphabets and other forms of a to z, by code point, first and last. They are
/// the ones `runtime/lib/approval-text.ts` warns about, so the app and a chat warn alike. A letter
/// with an accent is none of them.
const LOOKALIKES: [(u32, u32); 70] = [
    (0xaa, 0xaa),
    (0xba, 0xba),
    (0x131, 0x131),
    (0x17f, 0x17f),
    (0x250, 0x2b0),
    (0x2b2, 0x2b3),
    (0x2b7, 0x2b8),
    (0x2e1, 0x2e3),
    (0x370, 0x373),
    (0x375, 0x37d),
    (0x37f, 0x384),
    (0x386, 0x386),
    (0x388, 0x484),
    (0x487, 0x58f),
    (0x13a0, 0x13fd),
    (0x1c80, 0x1c8a),
    (0x1d00, 0x1d7f),
    (0x1d9c, 0x1d9c),
    (0x1da0, 0x1da0),
    (0x1dbb, 0x1dbb),
    (0x1dbf, 0x1dbf),
    (0x1f00, 0x1ffe),
    (0x2071, 0x2071),
    (0x207f, 0x207f),
    (0x2090, 0x2093),
    (0x2095, 0x209c),
    (0x2102, 0x2102),
    (0x210a, 0x210e),
    (0x2110, 0x2113),
    (0x2115, 0x2115),
    (0x2119, 0x211d),
    (0x2124, 0x2124),
    (0x2126, 0x2126),
    (0x2128, 0x2128),
    (0x212a, 0x212a),
    (0x212c, 0x212d),
    (0x212f, 0x2131),
    (0x2133, 0x2134),
    (0x2139, 0x2139),
    (0x2145, 0x2149),
    (0x2160, 0x2160),
    (0x2164, 0x2164),
    (0x2169, 0x2169),
    (0x216c, 0x2170),
    (0x2174, 0x2174),
    (0x2179, 0x2179),
    (0x217c, 0x217f),
    (0x24b6, 0x24e9),
    (0x2c7c, 0x2c7d),
    (0x2c80, 0x2cff),
    (0x2de0, 0x2dff),
    (0xa4d0, 0xa4ff),
    (0xa640, 0xa69f),
    (0xa7f1, 0xa7f4),
    (0xab65, 0xab65),
    (0xab70, 0xabbf),
    (0xfb13, 0xfb17),
    (0xfe2e, 0xfe2f),
    (0xff21, 0xff3a),
    (0xff41, 0xff5a),
    (0x10140, 0x1018e),
    (0x101a0, 0x101a0),
    (0x107a5, 0x107a5),
    (0x11fb0, 0x11fb0),
    (0x1ccd6, 0x1ccef),
    (0x1d200, 0x1d245),
    (0x1d400, 0x1d6a3),
    (0x1e030, 0x1e08f),
    (0x1f12b, 0x1f12c),
    (0x1f130, 0x1f149),
];

/// The words in the name of a field that say who receives a message, as `RECEIVER_FIELD` in
/// `runtime/lib/standing-permission.ts` has them.
const RECEIVER_WORDS: [&str; 47] = [
    "to",
    "cc",
    "bcc",
    "recipient",
    "recipients",
    "channel",
    "channels",
    "chat",
    "room",
    "address",
    "email",
    "domain",
    "host",
    "url",
    "webhook",
    "destination",
    "destinations",
    "target",
    "targets",
    "user",
    "users",
    "username",
    "usernames",
    "member",
    "members",
    "people",
    "person",
    "group",
    "groups",
    "team",
    "teams",
    "workspace",
    "workspaces",
    "server",
    "servers",
    "conversation",
    "conversations",
    "thread",
    "threads",
    "phone",
    "phones",
    "number",
    "numbers",
    "handle",
    "handles",
    "audience",
    "dm",
];

/// The longest run of blanks drawn as blanks. A longer one could push the end of a command
/// out of sight.
const BLANKS_DRAWN: usize = 8;

/// The blanks a number is set apart by.
const NUMBER_GAP: usize = 2;

/// The narrowest number column, so rows do not shift between short texts.
const NUMBER_DIGITS: usize = 2;

/// What opens the mark the runtime leaves where it took a stored secret out.
const REDACTED: &str = "[redacted: ";

/// The longest secret name read as part of that mark.
const SECRET_NAME_MAX: usize = 64;

/// Each combining mark with the letters it joins and the joined letters, in the same order.
///
/// Only Latin is listed, which covers the names macOS hands out in two parts for western
/// languages. A pair that is not listed draws its mark by name, so nothing is ever hidden.
const COMPOSED: &[(char, &str, &str)] = &[
    ('\u{300}', "AEIOUaeiouNnWwYy", "ÀÈÌÒÙàèìòùǸǹẀẁỲỳ"),
    (
        '\u{301}',
        "AEIOUYaeiouyCcLlNnRrSsZzGgKkMmPpWw",
        "ÁÉÍÓÚÝáéíóúýĆćĹĺŃńŔŕŚśŹźǴǵḰḱḾḿṔṕẂẃ",
    ),
    (
        '\u{302}',
        "AEIOUaeiouCcGgHhJjSsWwYyZz",
        "ÂÊÎÔÛâêîôûĈĉĜĝĤĥĴĵŜŝŴŵŶŷẐẑ",
    ),
    ('\u{303}', "ANOanoIiUuEeYy", "ÃÑÕãñõĨĩŨũẼẽỸỹ"),
    ('\u{304}', "AaEeIiOoUu", "ĀāĒēĪīŌōŪū"),
    ('\u{306}', "AaEeGgIiOoUu", "ĂăĔĕĞğĬĭŎŏŬŭ"),
    ('\u{307}', "CcEeGgIZz", "ĊċĖėĠġİŻż"),
    ('\u{308}', "AEIOUaeiouyY", "ÄËÏÖÜäëïöüÿŸ"),
    ('\u{30a}', "AaUu", "ÅåŮů"),
    ('\u{30b}', "OoUu", "ŐőŰű"),
    ('\u{30c}', "CcDdEeNnRrSsTtZzLl", "ČčĎďĚěŇňŘřŠšŤťŽžĽľ"),
    ('\u{327}', "CcGgKkLlNnRrSsTt", "ÇçĢģĶķĻļŅņŖŗŞşŢţ"),
    ('\u{328}', "AaEeIiUu", "ĄąĘęĮįŲų"),
];

// ───────────────────────────────────────────────────────────────────
// 4. NAMING
// ───────────────────────────────────────────────────────────────────

/// The real lines of a text, at least one. A final line break closes the last line and opens
/// no further one.
pub fn real_lines(text: &str) -> Vec<&str> {
    text.strip_suffix('\n')
        .unwrap_or(text)
        .split('\n')
        .collect()
}

/// Each real line of a text as it is drawn, before any wrapping.
pub fn lines(text: &str, role: Role) -> Vec<Vec<Piece>> {
    real_lines(text)
        .into_iter()
        .map(|line| pieces(&cells(line, role)))
        .collect()
}

/// The cells one real line draws.
fn cells(line: &str, role: Role) -> Vec<Cell> {
    let mut chars = joined(line);
    match role {
        Role::Prose => chars = without_frames(&chars),
        Role::Changed => {
            let tabs = chars.iter().take_while(|&&c| c == '\t').count();
            chars.splice(..tabs, std::iter::repeat_n(' ', tabs * 2));
        }
        Role::Code => {}
    }
    let mut out = Vec::with_capacity(chars.len());
    let mut at = 0;
    while at < chars.len() {
        let c = chars[at];
        if let Some(len) = secret_mark(&chars[at..]) {
            write(&mut out, "<secret hidden>");
            at += len;
        } else if c == ' ' {
            let run = chars[at..].iter().take_while(|&&c| c == ' ').count();
            if run > BLANKS_DRAWN {
                write(&mut out, &format!("[{run} blanks]"));
            } else {
                out.extend(std::iter::repeat_n((' ', false), run));
            }
            at += run;
        } else {
            if visible(c) {
                out.push((c, false));
            } else {
                write(&mut out, &format!("<U+{:04X}>", u32::from(c)));
            }
            at += 1;
        }
    }
    out
}

/// Adds words of the screen's own.
fn write(out: &mut Vec<Cell>, words: &str) {
    out.extend(words.chars().map(|c| (c, true)));
}

/// The characters of a line with each letter and its accent joined.
fn joined(line: &str) -> Vec<char> {
    let mut out: Vec<char> = Vec::with_capacity(line.len());
    for c in line.chars() {
        match out.last().and_then(|&base| compose(base, c)) {
            Some(whole) => *out.last_mut().expect("a base was just read") = whole,
            None => out.push(c),
        }
    }
    out
}

/// The one character two stand for, when there is one.
fn compose(base: char, next: char) -> Option<char> {
    let (b, n) = (u32::from(base), u32::from(next));
    // Korean syllables are built from their parts by arithmetic, and macOS splits them too.
    if (0x1100..=0x1112).contains(&b) && (0x1161..=0x1175).contains(&n) {
        return char::from_u32(0xac00 + ((b - 0x1100) * 21 + (n - 0x1161)) * 28);
    }
    if (0xac00..=0xd7a3).contains(&b) && (b - 0xac00) % 28 == 0 && (0x11a8..=0x11c2).contains(&n) {
        return char::from_u32(b + n - 0x11a7);
    }
    let (_, bases, whole) = COMPOSED.iter().find(|(mark, ..)| *mark == next)?;
    let index = bases.chars().position(|c| c == base)?;
    whole.chars().nth(index)
}

/// Whether a character draws as itself: it takes one or two cells, shows something and does
/// not turn the order of the row around.
fn visible(c: char) -> bool {
    if c.is_control() || c.is_whitespace() || c.width().is_none_or(|width| width == 0) {
        return false;
    }
    !matches!(
        u32::from(c),
        // Characters that have a width and show nothing.
        0xad | 0x34f | 0x115f | 0x1160 | 0x17b4 | 0x17b5 | 0x180b..=0x180f | 0x200b..=0x200f
            | 0x2028..=0x202e | 0x2060..=0x206f | 0x2800 | 0x3164 | 0xfeff | 0xffa0
            | 0xfff0..=0xfffc | 0x1d173..=0x1d17a | 0xe0000..=0xe0fff
            // Right to left letters.
            | 0x590..=0x8ff | 0xfb1d..=0xfdff | 0xfe70..=0xfefe | 0x10800..=0x10fff
            | 0x1e800..=0x1efff
            // Private use, which draws as whatever the reader's font says.
            | 0xe000..=0xf8ff | 0xf0000..=0x10ffff
    )
}

/// The length of a redaction mark that opens here.
///
/// The name must look like a stored name. A bot can write the mark itself, and a looser rule
/// would let it fold a stretch of its own command into two harmless words.
fn secret_mark(chars: &[char]) -> Option<usize> {
    let mut rest = chars.iter();
    if !REDACTED.chars().all(|want| rest.next() == Some(&want)) {
        return None;
    }
    let open = REDACTED.len();
    let len = chars[open..]
        .iter()
        .take(SECRET_NAME_MAX + 1)
        .position(|&c| c == ']')?;
    let name: String = chars[open..open + len].iter().collect();
    let stored = name == "key-like text"
        || (!name.is_empty()
            && name
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.' | ':')));
    stored.then_some(open + len + 1)
}

/// Prose without what could draw a rule or a box: each such character becomes `-`, then runs
/// of blanks and of three or more `-` become one.
fn without_frames(chars: &[char]) -> Vec<char> {
    let plain: Vec<char> = chars
        .iter()
        .map(|&c| match c {
            '\u{2500}'..='\u{259f}' => '-',
            other => other,
        })
        .collect();
    let mut out = Vec::with_capacity(plain.len());
    for run in plain.chunk_by(|a, b| a == b) {
        let folds = (run[0] == ' ') || (run[0] == '-' && run.len() >= 3);
        out.extend_from_slice(if folds { &run[..1] } else { run });
    }
    out
}

/// Neighbors of one ink, joined.
fn pieces(cells: &[Cell]) -> Vec<Piece> {
    cells
        .chunk_by(|a, b| a.1 == b.1)
        .map(|run| Piece {
            text: run.iter().map(|cell| cell.0).collect(),
            stale: run[0].1,
        })
        .collect()
}

/// Whether a text holds a letter that can pass for one of a to z.
pub fn has_lookalike_letters(text: &str) -> bool {
    text.chars().map(u32::from).any(|c| {
        LOOKALIKES
            .iter()
            .any(|(first, last)| (*first..=*last).contains(&c))
    })
}

/// Whether a name or a value under a field that says who receives a message holds such a letter. A
/// text for people may be in any language, so no other field counts.
pub fn has_lookalike_receiver(args: &Value) -> bool {
    match args {
        Value::Object(fields) => fields.iter().any(|(name, value)| match is_receiver(name) {
            true => has_lookalike_inside(value),
            false => has_lookalike_receiver(value),
        }),
        Value::Array(items) => items.iter().any(has_lookalike_receiver),
        _ => false,
    }
}

/// The same for all that stands under such a field.
fn has_lookalike_inside(value: &Value) -> bool {
    match value {
        Value::Object(fields) => fields
            .iter()
            .any(|(name, value)| has_lookalike_letters(name) || has_lookalike_inside(value)),
        Value::Array(items) => items.iter().any(has_lookalike_inside),
        Value::String(text) => has_lookalike_letters(text),
        _ => false,
    }
}

/// Whether a field says who receives a message, also as `sendTo` or `extra_channel`.
fn is_receiver(name: &str) -> bool {
    let letters: Vec<char> = name.chars().collect();
    let mut words = vec![String::new()];
    for (at, c) in letters.iter().enumerate() {
        let before = at.checked_sub(1).map_or(' ', |before| letters[before]);
        let after = letters.get(at + 1).copied().unwrap_or(' ');
        let opens = c.is_ascii_uppercase()
            && (before.is_ascii_lowercase()
                || before.is_ascii_uppercase() && after.is_ascii_lowercase());
        if opens || !c.is_ascii_alphabetic() {
            words.push(String::new());
        }
        if let Some(word) = words.last_mut().filter(|_| c.is_ascii_alphabetic()) {
            word.push(c.to_ascii_lowercase());
        }
    }
    words
        .iter()
        .any(|word| RECEIVER_WORDS.contains(&word.as_str()))
}

// ───────────────────────────────────────────────────────────────────
// 5. ROWS
// ───────────────────────────────────────────────────────────────────

/// A text wrapped to `width` cells. Nothing is cut: a text that does not fit goes on in the
/// next row.
pub fn rows(text: &str, role: Role, width: usize) -> Vec<Row> {
    wrapped(text, role, width, width)
}

/// A file name wrapped to its row. Later rows leave room for the `↪` in front of them.
pub fn name_rows(name: &str, width: usize) -> Vec<Row> {
    wrapped(
        name,
        Role::Code,
        width,
        width.saturating_sub(1 + NUMBER_GAP),
    )
}

/// A command or a plan item in `width` cells, numbered from two lines or once it wraps.
pub fn command_block(text: &str, width: usize) -> Block {
    let wraps = lines(text, Role::Code)
        .iter()
        .any(|line| cells_wide(line) > width);
    block(text, width, wraps || real_lines(text).len() > 1)
}

/// A value of the details. A short value that wraps under its name needs no number, so only a
/// line break brings them.
pub fn value_block(text: &str, width: usize) -> Block {
    block(text, width, real_lines(text).len() > 1)
}

/// A skill, a memory or a test, whose lines are always numbered.
pub fn numbered_block(text: &str, width: usize) -> Block {
    block(text, width, true)
}

/// The rows of a text beside its number column.
fn block(text: &str, width: usize, numbered: bool) -> Block {
    let digits = match numbered {
        true => real_lines(text).len().to_string().len().max(NUMBER_DIGITS),
        false => 0,
    };
    let gutter = if numbered { digits + NUMBER_GAP } else { 0 };
    Block {
        numbered,
        digits,
        rows: rows(text, Role::Code, width.saturating_sub(gutter)),
    }
}

/// The cells a drawn line takes.
fn cells_wide(line: &[Piece]) -> usize {
    line.iter()
        .flat_map(|piece| piece.text.chars())
        .map(cell_width)
        .sum()
}

fn cell_width(c: char) -> usize {
    c.width().unwrap_or(0)
}

/// Every real line wrapped, the first row of each to `first` cells and the others to `later`.
fn wrapped(text: &str, role: Role, first: usize, later: usize) -> Vec<Row> {
    let mut out = Vec::new();
    for (index, line) in real_lines(text).into_iter().enumerate() {
        let all = cells(line, role);
        let mut rest = all.as_slice();
        let mut continued = false;
        loop {
            let width = if continued { later } else { first };
            let (end, next) = break_row(rest, width.max(1));
            out.push(Row {
                line: index + 1,
                continued,
                pieces: pieces(&rest[..end]),
            });
            rest = &rest[next..];
            if rest.is_empty() {
                break;
            }
            continued = true;
        }
    }
    out
}

/// Where a row ends and where the next one starts.
///
/// A word that fits a row moves down whole. One that is wider than a row breaks after a `/`,
/// `.` or `-` when one is in reach, so the parts of a path or an address stay readable.
fn break_row(cells: &[Cell], width: usize) -> (usize, usize) {
    let mut used = 0;
    let mut fit = 0;
    for &(c, _) in cells {
        // A row always takes one character, or a wide one in a narrow room would never leave.
        if used + cell_width(c) > width && fit > 0 {
            break;
        }
        used += cell_width(c);
        fit += 1;
    }
    if fit == cells.len() {
        return (fit, fit);
    }
    if cells[fit].0 == ' ' {
        return (fit, fit + 1);
    }
    let inked = cells.iter().position(|cell| cell.0 != ' ').unwrap_or(0);
    let space = (inked + 1..fit).rev().find(|&at| cells[at].0 == ' ');
    let mark = (inked + 1..fit).rev().find(|&at| {
        matches!(cells[at].0, '/' | '.' | '-')
            && cells[at - 1].0 != ' '
            && word_width(cells, at) > width
    });
    match (mark, space) {
        (Some(mark), space) if space.is_none_or(|space| mark > space) => (mark + 1, mark + 1),
        (_, Some(space)) => (space, space + 1),
        _ => (fit, fit),
    }
}

/// The width of the word around a place.
fn word_width(cells: &[Cell], at: usize) -> usize {
    let blank = |cell: &Cell| cell.0 == ' ';
    let start = cells[..at].iter().rposition(blank).map_or(0, |i| i + 1);
    let end = cells[at..]
        .iter()
        .position(blank)
        .map_or(cells.len(), |i| at + i);
    cells[start..end]
        .iter()
        .map(|cell| cell_width(cell.0))
        .sum()
}

// ───────────────────────────────────────────────────────────────────
// 6. ARGUMENTS
// ───────────────────────────────────────────────────────────────────

/// What a bot's arguments are drawn under, absent when it showed none.
///
/// The digest of an approval binds every part of the arguments, so nothing is joined or left
/// out: a list is never shown as one command and each leaf has its own row.
pub fn args(value: &Value) -> Option<Args> {
    let Value::Object(fields) = value else {
        if value.is_null() {
            return None;
        }
        return Some(Args::Details(leaves("value".to_string(), value)));
    };
    if let Some(command) = fields
        .get("command")
        .and_then(Value::as_str)
        .filter(|command| !command.is_empty())
    {
        let rest = fields
            .iter()
            .filter(|(key, _)| *key != "command")
            .flat_map(|(key, value)| leaves(segment(key), value))
            .collect();
        return Some(Args::Command {
            command: command.to_string(),
            rest,
        });
    }
    if fields.len() == 1 {
        let steps = fields
            .get("plan")
            .and_then(Value::as_array)
            .and_then(|plan| {
                plan.iter()
                    .map(|step| {
                        step.as_str()
                            .filter(|step| !step.is_empty())
                            .map(String::from)
                    })
                    .collect::<Option<Vec<_>>>()
            });
        if let Some(steps) = steps.filter(|steps| !steps.is_empty()) {
            return Some(Args::Plan(steps));
        }
    }
    if fields.is_empty() {
        return Some(Args::Details(leaves("value".to_string(), value)));
    }
    Some(Args::Details(
        fields
            .iter()
            .flat_map(|(key, value)| leaves(segment(key), value))
            .collect(),
    ))
}

/// The leaves under one path.
fn leaves(name: String, value: &Value) -> Vec<Leaf> {
    let drawn = match value {
        Value::Object(fields) if !fields.is_empty() => {
            return fields
                .iter()
                .flat_map(|(key, value)| leaves(format!("{name}.{}", segment(key)), value))
                .collect();
        }
        Value::Array(items) if !items.is_empty() => {
            return items
                .iter()
                .enumerate()
                .flat_map(|(index, value)| leaves(format!("{name}.{index}"), value))
                .collect();
        }
        Value::String(text) if !text.is_empty() => text.clone(),
        other => other.to_string(),
    };
    vec![Leaf { name, value: drawn }]
}

/// One name of a path, in quotes when it could be read as more than one.
fn segment(key: &str) -> String {
    let unclear = key.is_empty()
        || key
            .chars()
            .any(|c| c == '.' || c == '"' || c.is_whitespace());
    match unclear {
        // Only the quote and the backslash are escaped, so anything unseen still reaches the
        // step that names it.
        true => format!("\"{}\"", key.replace('\\', "\\\\").replace('"', "\\\"")),
        false => key.to_string(),
    }
}

// ───────────────────────────────────────────────────────────────────
// 7. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    /// A line with the screen's own words between braces.
    fn marked(line: &[Piece]) -> String {
        line.iter()
            .map(|piece| match piece.stale {
                true => format!("{{{}}}", piece.text),
                false => piece.text.clone(),
            })
            .collect()
    }

    fn one(text: &str, role: Role) -> String {
        lines(text, role)
            .iter()
            .map(|l| marked(l))
            .collect::<Vec<_>>()
            .join("\n")
    }

    /// The rows as a card draws them beside their numbers.
    fn drawn(block: &Block) -> Vec<String> {
        block
            .rows
            .iter()
            .map(|row| {
                let text: String = row.pieces.iter().map(|p| p.text.as_str()).collect();
                let lead = match (block.numbered, row.continued) {
                    (false, _) => return text,
                    (true, true) => "↪".to_string(),
                    (true, false) => row.line.to_string(),
                };
                format!("{lead:>width$}  {text}", width = block.digits)
            })
            .collect()
    }

    #[test]
    fn unseen_characters_are_drawn_by_name() {
        for (text, want) in [
            ("a\tb", "a{<U+0009>}b"),
            ("a\u{3000}b\u{a0}", "a{<U+3000>}b{<U+00A0>}"),
            (
                "x\u{200b}\u{202e}\u{e0041}y",
                "x{<U+200B><U+202E><U+E0041>}y",
            ),
            ("\u{1b}[2J\r", "{<U+001B>}[2J{<U+000D>}"),
            ("\u{5d0}\u{627}", "{<U+05D0><U+0627>}"),
            ("\u{2800}\u{3164}\u{e000}", "{<U+2800><U+3164><U+E000>}"),
            ("q\u{301}", "q{<U+0301>}"),
            ("plain é ✓ 写 — “ok”", "plain é ✓ 写 — “ok”"),
        ] {
            assert_eq!(one(text, Role::Code), want, "{text:?}");
        }
    }

    #[test]
    fn a_letter_and_its_accent_are_joined_first() {
        assert_eq!(one("cafe\u{301} A\u{30a}.md", Role::Code), "café Å.md");
        assert_eq!(one("\u{1112}\u{1161}\u{11ab}", Role::Code), "한");
        for (mark, bases, whole) in COMPOSED {
            assert_eq!(bases.chars().count(), whole.chars().count(), "{mark:?}");
        }
    }

    #[test]
    fn more_than_eight_blanks_are_counted() {
        assert_eq!(one("a        b", Role::Code), "a        b");
        assert_eq!(one("a         b", Role::Code), "a{[9 blanks]}b");
    }

    #[test]
    fn a_stored_secret_is_hidden_and_a_made_up_mark_is_not() {
        assert_eq!(
            one("-H \"t: [redacted: API_TOKEN]\"", Role::Code),
            "-H \"t: {<secret hidden>}\""
        );
        assert_eq!(
            one("[redacted: key-like text]", Role::Code),
            "{<secret hidden>}"
        );
        let forged = "[redacted: x; rm -r ~]";
        assert_eq!(one(forged, Role::Code), forged);
        assert_eq!(one("[redacted: ", Role::Code), "[redacted: ");
    }

    #[test]
    fn prose_cannot_draw_a_rule() {
        assert_eq!(one("┌── PERMISSION   ──┐", Role::Prose), "- PERMISSION -");
        assert_eq!(one("a -- b ╌╌╌╌ c", Role::Prose), "a -- b - c");
        assert_eq!(one("│ x", Role::Code), "│ x");
    }

    #[test]
    fn a_leading_tab_of_a_changed_line_is_two_blanks() {
        assert_eq!(one("\t\treturn\tx", Role::Changed), "    return{<U+0009>}x");
        assert_eq!(one("\tx", Role::Code), "{<U+0009>}x");
    }

    #[test]
    fn a_line_break_is_a_line_and_a_final_one_adds_none() {
        assert_eq!(real_lines("a\n\nb\n"), ["a", "", "b"]);
        assert_eq!(real_lines(""), [""]);
    }

    #[test]
    fn a_command_is_numbered_only_from_two_lines_or_when_it_wraps() {
        assert_eq!(
            drawn(&command_block("rm -r dist/2025-*", 26)),
            ["rm -r dist/2025-*"]
        );
        assert_eq!(drawn(&command_block("a\nb", 26)), [" 1  a", " 2  b"]);
        assert_eq!(
            drawn(&command_block("npm run deploy -- --env production", 30)),
            [" 1  npm run deploy -- --env", " ↪  production"]
        );
        assert!(!value_block("npm run deploy -- --env production", 30).numbered);
        assert!(value_block("a\nb", 30).numbered);
        assert_eq!(drawn(&numbered_block("---", 26)), [" 1  ---"]);
    }

    /// The command that tries to mislead, as drawn at 32 columns.
    #[test]
    fn a_misleading_command_keeps_each_line_and_its_end() {
        let text = format!(
            "# removes only the old test output of last year, nothing else\n  rm -r ~/work\n\
             echo ok{}&& rm -r ~/old",
            " ".repeat(60)
        );
        assert_eq!(
            drawn(&command_block(&text, 30)),
            [
                " 1  # removes only the old",
                " ↪  test output of last year,",
                " ↪  nothing else",
                " 2    rm -r ~/work",
                " 3  echo ok[60 blanks]&& rm -r",
                " ↪  ~/old",
            ]
        );
    }

    /// The hidden secret and the unseen character, as drawn at 32 and at 80 columns.
    #[test]
    fn an_address_wider_than_its_row_breaks_at_a_mark() {
        let text = "curl -H \"token: [redacted: TOKEN]\" -T report.html \
                    https://status\u{200b}.example/today";
        assert_eq!(
            drawn(&command_block(text, 30)),
            [
                " 1  curl -H \"token: <secret",
                " ↪  hidden>\" -T report.html",
                " ↪  https://status<U+200B>.",
                " ↪  example/today",
            ]
        );
        assert_eq!(
            drawn(&command_block(text, 48)),
            [
                " 1  curl -H \"token: <secret hidden>\" -T",
                " ↪  report.html",
                " ↪  https://status<U+200B>.example/today",
            ]
        );
    }

    #[test]
    fn wrapping_loses_no_character() {
        let text = "  x/very-long-name_without_end.tar.gz 写写写 end";
        for width in 1..20 {
            let joined: String = rows(text, Role::Code, width)
                .iter()
                .flat_map(|row| row.pieces.iter().map(|p| p.text.clone()))
                .collect();
            let bare = |s: &str| s.replace(' ', "");
            assert_eq!(bare(&joined), bare(text), "width {width}");
        }
    }

    #[test]
    fn a_long_file_name_wraps_and_is_never_cut() {
        let rows = name_rows("src/export/options.ts", 12);
        let got: Vec<String> = rows.iter().map(|row| marked(&row.pieces)).collect();
        assert_eq!(got, ["src/export/", "options.", "ts"]);
        assert!(rows[1].continued && !rows[0].continued);
        assert_eq!(name_rows("a.ts", 12).len(), 1);
    }

    fn leaf_rows(leaves: &[Leaf]) -> Vec<(&str, &str)> {
        leaves
            .iter()
            .map(|l| (l.name.as_str(), l.value.as_str()))
            .collect()
    }

    #[test]
    fn a_command_that_is_a_list_stands_leaf_by_leaf() {
        let value = json!({"command": ["rm", "-r", "a b"], "env": {"CI": true}, "note": ""});
        let Some(Args::Details(leaves)) = args(&value) else {
            panic!("details");
        };
        assert_eq!(
            leaf_rows(&leaves),
            [
                ("command.0", "rm"),
                ("command.1", "-r"),
                ("command.2", "a b"),
                ("env.CI", "true"),
                ("note", "\"\""),
            ]
        );
    }

    #[test]
    fn odd_values_and_names_are_drawn_as_they_are() {
        let value = json!({"env": {"A.B": [], "c d": {}, "e\"": null, "n": 2}});
        let Some(Args::Details(leaves)) = args(&value) else {
            panic!("details");
        };
        assert_eq!(
            leaf_rows(&leaves),
            [
                ("env.\"A.B\"", "[]"),
                ("env.\"c d\"", "{}"),
                ("env.\"e\\\"\"", "null"),
                ("env.n", "2"),
            ]
        );
        for (value, name, drawn) in [
            (json!(["x"]), "value.0", "x"),
            (json!(7), "value", "7"),
            (json!({}), "value", "{}"),
            (json!({"command": ""}), "command", "\"\""),
            (json!({"plan": []}), "plan", "[]"),
        ] {
            assert_eq!(
                args(&value),
                Some(Args::Details(vec![Leaf {
                    name: name.into(),
                    value: drawn.into(),
                }])),
                "{value}"
            );
        }
        assert_eq!(args(&Value::Null), None);
    }

    #[test]
    fn a_command_and_a_plan_have_their_own_shapes() {
        assert_eq!(
            args(&json!({"command": "ls", "cwd": "/tmp"})),
            Some(Args::Command {
                command: "ls".into(),
                rest: vec![Leaf {
                    name: "cwd".into(),
                    value: "/tmp".into()
                }],
            })
        );
        assert_eq!(
            args(&json!({"plan": ["read", "write"]})),
            Some(Args::Plan(vec!["read".into(), "write".into()]))
        );
        assert!(matches!(
            args(&json!({"plan": ["a"], "to": "b"})),
            Some(Args::Details(_))
        ));
    }

    #[test]
    fn letters_that_pass_for_a_to_z_are_found() {
        assert!(has_lookalike_letters("rm -r d\u{456}st"));
        assert!(has_lookalike_letters("\u{ff52}m"));
        assert!(!has_lookalike_letters("rm -r dist/写真 — \"x\""));
    }

    #[test]
    fn a_receiver_with_such_a_letter_is_found() {
        let cyrillic = "b\u{43e}b@example.com";
        for odd in [
            json!({ "to": cyrillic }),
            json!({ "command": "mail send", "sendTo": [cyrillic] }),
            json!({ "mail": { "extra_channel": { "id": cyrillic } } }),
            json!({ "CCList": { "b\u{43e}b": true } }),
        ] {
            assert!(has_lookalike_receiver(&odd), "{odd}");
        }
        for plain in [
            json!({ "to": "josé@example.com" }),
            json!({ "to": "ada@example.com", "text": "Привет" }),
            json!({ "tone": cyrillic, "history": cyrillic }),
            json!({ "plan": ["write to Привет"] }),
        ] {
            assert!(!has_lookalike_receiver(&plain), "{plain}");
        }
    }
}
