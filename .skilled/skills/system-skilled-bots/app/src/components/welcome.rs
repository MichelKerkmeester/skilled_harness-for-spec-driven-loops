// ───────────────────────────────────────────────────────────────────
// MODULE: Welcome
// ───────────────────────────────────────────────────────────────────

//! The block the Chat pane draws in the transcript's space while the conversation holds no turn.
//! A chosen bot with an empty conversation gets the start header at the top of the page: the
//! program's name, the keys that matter and a line saying how to begin. Every other form is
//! centred: what the pane is waiting on, then the main keys, each key line a click target.
//!
//! The block is plain text with no border and no fill, so it reads the same on every tier, and it
//! never covers a turn because the pane draws it only while the conversation is empty.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::state::{bot_name, chat_bots, State};
use crate::style::look::Look;
use crate::text::{clip, printable, wrap_words};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// Which empty state the block speaks for.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Form {
    /// The checkout defines no bot.
    NoBots,
    /// Bots are defined and none is chosen.
    NoBotChosen,
    /// The transcript read is out.
    Loading(String),
    /// The last transcript read failed, with the lines that say why and what to do.
    Refused(Vec<String>),
    /// The last transcript read failed: the bot it could not load and the cause it came back with.
    ReadFailed { bot: String, cause: String },
    /// The transcript landed and holds no turn: the chosen bot, which gets the start header.
    Ready(String),
}

/// What a click on one cell of a key line does.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Target {
    /// Focus the composer, as `Enter` at rest does.
    Focus,
    /// Open the bots list, as `Tab` does.
    Panel,
    /// Open help, as `?` does.
    Help,
    /// Open the command menu, as `/` does at rest.
    Menu,
}

/// One drawn row of the block and the click targets it holds, as column ranges from the row's
/// first cell.
pub type WelcomeRow = (Line<'static>, Vec<(usize, usize, Target)>);

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The single line the block folds to where its key lines do not fit.
pub const FOLDED: &str = "? help";

/// The width the gap between a key and its words takes, so every key line's words start in one
/// column.
const KEY_COLUMN: usize = 15;

/// The same column in the start header, whose keys are shorter.
const START_KEY_COLUMN: usize = 12;

/// The cell the start header leaves at the left, so it stands where the transcript's marks do.
const START_INDENT: &str = " ";

/// The block's rows in `width` columns and `rows` rows: the start header from the top for a chosen
/// bot, every other form centred. Lines drop from the bottom of a centred block when the rows run
/// out; below three rows, or where a key line does not fit the width, the block folds to the one
/// line `? help`.
pub fn welcome_rows(
    state: &State,
    look: &Look,
    form: &Form,
    width: usize,
    rows: usize,
) -> Vec<WelcomeRow> {
    if rows == 0 || width == 0 {
        return Vec::new();
    }
    let keys = key_lines(state, form);
    let start = match form {
        Form::Ready(_) => start_keys(state),
        _ => Vec::new(),
    };
    let block = keys
        .iter()
        .map(|(key, words, _)| KEY_COLUMN + UnicodeWidthStr::width(words.as_str()).max(key.len()))
        .chain(start.iter().map(|(_, words)| {
            START_INDENT.len() + START_KEY_COLUMN + UnicodeWidthStr::width(words.as_str())
        }))
        .max()
        .unwrap_or(0);
    if rows < 3 || block > width {
        let folded = centred(look, &[(FOLDED.to_string(), Kind::Key)], width);
        let mut out = vec![(Line::default(), Vec::new()); (rows - 1) / 2];
        out.push((folded, vec![(0, width, Target::Help)]));
        return out;
    }
    if let Form::Ready(bot) = form {
        return start_rows(state, look, bot, &start, width, rows);
    }
    let mut built: Vec<WelcomeRow> = heading(state, look, form)
        .into_iter()
        .map(|parts| (centred(look, &parts, width), Vec::new()))
        .collect();
    built.push((Line::default(), Vec::new()));
    let left = (width - block) / 2;
    for (key, words, target) in keys {
        let spans = vec![
            Span::raw(" ".repeat(left)),
            Span::styled(format!("{key:<KEY_COLUMN$}"), look.role(|roles| roles.row)),
            Span::styled(words.clone(), look.role(|roles| roles.row_meta)),
        ];
        let end = left + KEY_COLUMN + UnicodeWidthStr::width(words.as_str());
        let targets = match target {
            KeyTarget::One(one) => vec![(left, end, one)],
        };
        built.push((Line::from(spans), targets));
    }
    built.truncate(rows);
    while built.last().is_some_and(|(line, _)| line.spans.is_empty()) {
        built.pop();
    }
    let mut out = vec![(Line::default(), Vec::new()); (rows - built.len()) / 2];
    out.extend(built);
    out
}

/// The form the pane is in, for the state it holds.
pub fn form_for_no_bot(state: &State) -> Form {
    if chat_bots(state).is_empty() {
        match state.status.error.as_deref() {
            Some(error) => {
                Form::Refused(vec![error.lines().next().unwrap_or_default().to_string()])
            }
            None => Form::NoBots,
        }
    } else {
        Form::NoBotChosen
    }
}

/// How a key line's click lands: one target over the whole line.
enum KeyTarget {
    One(Target),
}

/// The keys the start header names, each with what it does. Every one of them works on the chat
/// page on every keyboard, so none takes the Option or Alt name. An unread status names no bot,
/// and then the line says no count.
fn start_keys(state: &State) -> Vec<(&'static str, String)> {
    let see = match chat_bots(state).len() {
        0 => "to see the bots".to_string(),
        1 => "to see 1 bot".to_string(),
        count => format!("to see all {count} bots"),
    };
    vec![
        ("/", "for commands".to_string()),
        ("/bots", see),
        ("Ctrl+N", "to open the next bot that needs you".to_string()),
        ("Ctrl+T", "to read each step".to_string()),
        ("Ctrl+D", "twice to leave".to_string()),
    ]
}

/// The start header: a blank row, the program's name, the key rows and the line saying how to
/// begin, with a blank row between the groups. A page too short for all of it gives up key rows
/// from the bottom so the closing line stays, and then the blank rows.
fn start_rows(
    state: &State,
    look: &Look,
    bot: &str,
    keys: &[(&str, String)],
    width: usize,
    rows: usize,
) -> Vec<WelcomeRow> {
    let quiet = look.role(|roles| roles.row_meta);
    let title = look.role(|roles| roles.panel_rule);
    let words = format!(
        "{} has no conversation yet. Write a message to start one.",
        printable(&bot_name(state, bot))
    );
    let notice = wrap_words(&words, width.saturating_sub(START_INDENT.len()));
    // Three blank rows and the name stand beside the keys and the notice.
    let room = rows.saturating_sub(4 + notice.len());
    let mut lines = vec![
        Line::default(),
        Line::from(vec![Span::raw(START_INDENT), Span::styled("bots", title)]),
        Line::default(),
    ];
    lines.extend(keys.iter().take(room).map(|(key, words)| {
        Line::from(vec![
            Span::raw(START_INDENT),
            Span::styled(
                format!("{key:<START_KEY_COLUMN$}"),
                look.role(|roles| roles.row),
            ),
            Span::styled(words.clone(), quiet),
        ])
    }));
    if room > 0 {
        lines.push(Line::default());
    }
    lines.extend(
        notice
            .into_iter()
            .map(|row| Line::from(vec![Span::raw(START_INDENT), Span::styled(row, quiet)])),
    );
    if lines.len() > rows {
        lines.retain(|line| !line.spans.is_empty());
        lines.truncate(rows);
    }
    lines.into_iter().map(|line| (line, Vec::new())).collect()
}

/// The kind of ink one part of a heading takes.
#[derive(Clone, Copy)]
enum Kind {
    Strong,
    Quiet,
    Key,
}

/// The key lines of a centred block, each with its key, its words and where its click lands. The
/// ready form names its keys in the start header and the loading form draws none. The click line
/// needs the mouse.
fn key_lines(state: &State, form: &Form) -> Vec<(String, String, KeyTarget)> {
    if matches!(form, Form::Ready(_) | Form::Loading(_)) {
        return Vec::new();
    }
    let mut lines = vec![
        (
            "Tab".to_string(),
            "bots list".to_string(),
            KeyTarget::One(Target::Panel),
        ),
        (
            "?".to_string(),
            "every key".to_string(),
            KeyTarget::One(Target::Help),
        ),
        (
            "/ Ctrl+P".to_string(),
            "commands".to_string(),
            KeyTarget::One(Target::Menu),
        ),
    ];
    // The click line names what a click does everywhere, so a click on it focuses the composer,
    // the one thing the block is waiting for.
    if state.mouse {
        lines.push((
            "click".to_string(),
            "any bot, row, button".to_string(),
            KeyTarget::One(Target::Focus),
        ));
    }
    lines
}

/// The heading lines of each centred form, each a list of parts with their ink.
fn heading(state: &State, look: &Look, form: &Form) -> Vec<Vec<(String, Kind)>> {
    let ready = chat_bots(state).len();
    let separator = look.glyph(|glyphs| glyphs.separator);
    let count = format!(
        " {separator} {ready} {} ready",
        if ready == 1 { "bot" } else { "bots" }
    );
    match form {
        Form::NoBots => vec![
            vec![("No bots in this repository yet.".to_string(), Kind::Strong)],
            vec![("Create one with /bots:create.".to_string(), Kind::Quiet)],
        ],
        Form::NoBotChosen => vec![
            vec![("No bot chosen.".to_string(), Kind::Strong)],
            vec![(
                "Press Tab and pick one in the bots list.".to_string(),
                Kind::Quiet,
            )],
        ],
        Form::Loading(bot) => vec![
            vec![
                (printable(&bot_name(state, bot)), Kind::Strong),
                (count, Kind::Quiet),
            ],
            vec![("Loading the conversation.".to_string(), Kind::Quiet)],
        ],
        Form::Refused(lines) => {
            let mut out: Vec<Vec<(String, Kind)>> = Vec::new();
            for line in lines {
                out.push(vec![(line.trim().to_string(), Kind::Quiet)]);
            }
            out
        }
        Form::ReadFailed { bot, cause } => vec![
            vec![(
                format!("Could not load {}", printable(&bot_name(state, bot))),
                Kind::Strong,
            )],
            vec![(printable(cause), Kind::Quiet)],
            vec![(
                match crate::state::letters_are_text(state) {
                    true => format!("Ctrl+P refresh {separator} Ctrl+P fields"),
                    false => format!("r Retry {separator} d Technical details"),
                },
                Kind::Quiet,
            )],
        ],
        Form::Ready(_) => Vec::new(),
    }
}

/// One heading line, its parts in their ink, clipped to the width and centred in it.
fn centred(look: &Look, parts: &[(String, Kind)], width: usize) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let mut spans: Vec<Span<'static>> = Vec::new();
    let mut used = 0;
    for (text, kind) in parts {
        let (text, style) = match kind {
            // The selected weight names no ink of its own, so on a surface fill the heading takes
            // the row's ink chosen against that fill and never lands there in the page's ink. It
            // takes the band's weight, which is the selected weight without its reverse video:
            // reverse video marks the one selection at sixteen colours and in mono, and a heading
            // is not a selection.
            Kind::Strong => {
                let strong = look.role(|roles| roles.row_band);
                let style = if strong.bg.is_some() {
                    look.role(|roles| roles.row).patch(strong)
                } else {
                    strong
                };
                (text.clone(), style)
            }
            Kind::Quiet => (text.clone(), look.role(|roles| roles.row_meta)),
            Kind::Key => (text.clone(), look.role(|roles| roles.row)),
        };
        let room = width.saturating_sub(used);
        let text = clip(&text, room, ellipsis);
        used += UnicodeWidthStr::width(text.as_str());
        spans.push(Span::styled(text, style));
    }
    let left = width.saturating_sub(used) / 2;
    spans.insert(0, Span::raw(" ".repeat(left)));
    Line::from(spans)
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::StatusRow;
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    /// A failed status read is shown in the welcome block instead of suggesting an empty checkout.
    #[test]
    fn a_failed_status_read_names_its_first_line() {
        let mut state = State {
            checkout: Some("/own".to_string()),
            ..State::default()
        };
        state.status.generation = 1;
        crate::update::update(
            &mut state,
            crate::state::Msg::Fetched {
                surface: crate::ids::Surface::Status,
                generation: 1,
                outcome: Err(crate::state::ReadError {
                    kind: crate::state::FailKind::Exit(1),
                    line: "bots: status --json exited 1: index locked\nsecond detail".to_string(),
                }),
            },
        );

        let form = form_for_no_bot(&state);
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let rows = welcome_rows(&state, &look, &form, 60, 12);
        let text = rows
            .iter()
            .map(|(line, _)| words(line))
            .collect::<Vec<_>>()
            .join("\n");
        assert!(
            text.contains("bots: status --json exited 1: index locked"),
            "{text}"
        );
        assert!(!text.contains("second detail"), "{text}");
        assert!(!text.contains("/bots:create"), "{text}");
    }

    fn words(line: &Line<'static>) -> String {
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    fn text_of(rows: &[WelcomeRow]) -> Vec<String> {
        rows.iter().map(|(line, _)| words(line)).collect()
    }

    fn with_bots(names: &[&str]) -> State {
        let mut state = State::default();
        state.status.rows.rows = names
            .iter()
            .map(|name| StatusRow {
                kind: "bot".to_string(),
                bot_id: (*name).to_string(),
                ..StatusRow::default()
            })
            .collect();
        state
    }

    fn ready(state: &State, bot: &str, width: usize, rows: usize) -> Vec<String> {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        text_of(&welcome_rows(
            state,
            &look,
            &Form::Ready(bot.to_string()),
            width,
            rows,
        ))
    }

    /// The start header opens the page at the top with the name, five keys and how to begin.
    #[test]
    fn a_ready_block_is_the_start_header() {
        let drawn = ready(&with_bots(&["a", "b", "c"]), "a", 80, 20);
        assert_eq!(
            drawn,
            [
                "",
                " bots",
                "",
                " /           for commands",
                " /bots       to see all 3 bots",
                " Ctrl+N      to open the next bot that needs you",
                " Ctrl+T      to read each step",
                " Ctrl+D      twice to leave",
                "",
                " a has no conversation yet. Write a message to start one.",
            ]
        );
    }

    /// The count follows the number of bots, and an unread status claims none.
    #[test]
    fn the_bots_row_counts_what_it_knows() {
        let row = |state: &State| ready(state, "a", 80, 20)[4].clone();
        assert_eq!(row(&with_bots(&["a"])), " /bots       to see 1 bot");
        assert_eq!(row(&State::default()), " /bots       to see the bots");
    }

    /// A short page gives up key rows from the bottom and keeps the closing line.
    #[test]
    fn a_short_page_keeps_the_closing_line() {
        let drawn = ready(&with_bots(&["a"]), "a", 80, 8);
        assert_eq!(drawn.len(), 8, "{drawn:?}");
        assert!(drawn[4].contains("/bots"), "{drawn:?}");
        assert!(drawn[7].contains("no conversation yet"), "{drawn:?}");
        let drawn = ready(&with_bots(&["a"]), "a", 80, 3);
        assert_eq!(drawn[0], " bots", "{drawn:?}");
        assert!(drawn[1].contains("no conversation yet"), "{drawn:?}");
    }

    /// A long or wide name wraps the closing line between words and inside the width.
    #[test]
    fn a_long_name_wraps_inside_the_width() {
        for name in ["release-notes-for-the-whole-storefront-team", "\u{5546}\u{5e97}\u{52a9}\u{624b}\u{5546}\u{5e97}\u{52a9}\u{624b}\u{5546}\u{5e97}\u{52a9}\u{624b}"] {
            let drawn = ready(&with_bots(&[name]), name, 60, 20);
            assert!(drawn.iter().all(|row| row.width() <= 60), "{drawn:?}");
            let notice = drawn[9..].iter().map(|row| row.trim()).collect::<Vec<_>>();
            assert!(notice.join(" ").ends_with("to start one."), "{drawn:?}");
        }
    }

    /// Two rows fold the block to one line, `? help`, which opens help.
    #[test]
    fn a_short_space_folds_to_one_line() {
        let state = State::default();
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let rows = welcome_rows(&state, &look, &Form::Ready("hello".to_string()), 60, 2);
        assert_eq!(rows.len(), 1);
        assert_eq!(words(&rows[0].0).trim(), FOLDED);
        assert_eq!(rows[0].1, vec![(0, 60, Target::Help)]);
    }

    /// No line of the block, folded or whole, stands on the raised fill, so the block keeps the
    /// page inside the pane's rule as the transcript does.
    #[test]
    fn the_block_stands_on_the_page() {
        let state = State::default();
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        for rows in [12, 2] {
            let drawn = welcome_rows(&state, &look, &Form::Ready("hello".to_string()), 80, rows);
            for (line, _) in &drawn {
                assert!(
                    !look.stands_on(line, crate::style::look::Surface::Raised),
                    "{}",
                    words(line)
                );
            }
        }
    }
}
