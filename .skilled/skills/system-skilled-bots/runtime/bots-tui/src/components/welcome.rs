// ───────────────────────────────────────────────────────────────────
// MODULE: Welcome
// ───────────────────────────────────────────────────────────────────

//! The block the Chat pane centres in the transcript's space while the conversation holds no turn:
//! what the pane is waiting on, then the main keys, each key line a click target. A chosen bot's
//! block shows what its last run did instead of the keys, which the footer already lists.
//!
//! The block stands on the raised surface where the look draws one, and it is plain text with no
//! border, so it reads the same on every tier that draws no surface, and it never covers a turn
//! because the pane draws it only while the conversation is empty.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::status_mark::{marker, state_color};
use crate::model::{RunState, StatusRow};
use crate::state::{bot_name, chat_bots, State};
use crate::style::look::Look;
use crate::text::age::age;
use crate::text::{clip, printable};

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
    /// The transcript landed and holds no turn.
    Ready(String),
}

/// What a click on one cell of a key line does.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Target {
    /// Focus the composer, as `Enter` at rest does.
    Focus,
    /// Give the keys to the bots panel, as `Tab` does.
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

/// The block's rows, centred in `width` columns and `rows` rows, except that a chosen bot with no
/// run keeps its two lines on the first rows of the page. Lines drop from the bottom when
/// the rows run out; below three rows, or where a key line does not fit the width, the block folds
/// to the one line `? help`.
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
    let block = keys
        .iter()
        .map(|(key, words, _)| KEY_COLUMN + UnicodeWidthStr::width(words.as_str()).max(key.len()))
        .max()
        .unwrap_or(0);
    if rows < 3 || block > width {
        let folded = centred(look, &[(FOLDED.to_string(), Kind::Key)], width);
        let mut out = vec![(Line::default(), Vec::new()); (rows - 1) / 2];
        out.push((folded, vec![(0, width, Target::Help)]));
        return out;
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
    // The block stands on the page inside the pane's rule, as the transcript it waits for does.
    // A bot that never ran has only its name to show, and two lines halfway down an empty page
    // read as lost, so they open the page instead.
    let above = if never_ran(state, form) {
        0
    } else {
        (rows - built.len()) / 2
    };
    let mut out = vec![(Line::default(), Vec::new()); above];
    out.extend(built);
    out
}

/// Whether the block speaks for a chosen bot that has no conversation and no run. A bot the status
/// read has not named yet may still have run, so only a landed row says so.
fn never_ran(state: &State, form: &Form) -> bool {
    matches!(form, Form::Ready(bot) if bot_row(state, bot).is_some_and(|row| row.last_run.is_none()))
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

/// The kind of ink one part of a heading takes.
#[derive(Clone, Copy)]
enum Kind {
    Strong,
    Quiet,
    Key,
    Mark(RunStateMark),
}

/// The two run states the last-run line marks.
#[derive(Clone, Copy)]
enum RunStateMark {
    Done,
    Failed,
}

/// The key lines, each with its key, its words and where its click lands. A chosen bot's block
/// says what its last run did instead of listing keys, so the ready and loading forms draw none:
/// the footer already lists the keys. The click line needs the mouse.
fn key_lines(state: &State, form: &Form) -> Vec<(String, String, KeyTarget)> {
    if matches!(form, Form::Ready(_) | Form::Loading(_)) {
        return Vec::new();
    }
    let mut lines = vec![
        (
            "Tab".to_string(),
            "bots panel".to_string(),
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

/// The heading lines of each form, each a list of parts with their ink.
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
        Form::Ready(bot) => {
            let mut lines = vec![
                vec![
                    (printable(&bot_name(state, bot)), Kind::Strong),
                    (count, Kind::Quiet),
                ],
                last_run(state, bot),
            ];
            // What the run produced stands under the last-run line, two cells in so it reads
            // under that line's words past its mark.
            if let Some(summary) = run_summary(state, look, bot) {
                lines.push(vec![(format!("  {summary}"), Kind::Quiet)]);
            }
            lines
        }
    }
}

/// The bot's row in the status read, which the last-run line and its summary both read.
fn bot_row<'a>(state: &'a State, bot: &str) -> Option<&'a StatusRow> {
    state
        .status
        .rows
        .rows
        .iter()
        .find(|row| row.kind == "bot" && row.bot_id == bot)
}

/// The bot's last run, with its mark and age, or that it has not run.
fn last_run(state: &State, bot: &str) -> Vec<(String, Kind)> {
    let run = bot_row(state, bot).and_then(|row| row.last_run.as_ref());
    let Some(run) = run else {
        return vec![("No run yet".to_string(), Kind::Quiet)];
    };
    let ago = age(state.now, run.dispatched_at.as_deref().unwrap_or_default());
    let failed = match run.exit_class.as_deref() {
        Some("author" | "environment" | "hub" | "budget") => true,
        Some("operator") => run.exit_reason.as_deref() != Some("awaiting-decision"),
        _ => false,
    };
    if failed {
        vec![
            (String::new(), Kind::Mark(RunStateMark::Failed)),
            (format!(" Last run failed {ago}"), Kind::Quiet),
        ]
    } else {
        vec![
            (String::new(), Kind::Mark(RunStateMark::Done)),
            (format!(" Last run ended {ago}"), Kind::Quiet),
        ]
    }
}

/// What the bot's last run produced: the words the bots panel draws on the bot's second line
/// past its group word, absent where the bot has no run or that line says nothing past its
/// group word.
fn run_summary(state: &State, look: &Look, bot: &str) -> Option<String> {
    let row = bot_row(state, bot)?;
    row.last_run.as_ref()?;
    crate::components::sidebar::panel_news_text(state, look, row)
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
            Kind::Mark(mark) => {
                let state = match mark {
                    RunStateMark::Done => RunState::Done,
                    RunStateMark::Failed => RunState::Failed,
                };
                (marker(&state, look).to_string(), state_color(look, &state))
            }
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
    use crate::model::{parse_utc, StatusLastRun};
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

    /// A ready block names the bot, then its last run and what the run produced, and draws no
    /// key lines: the footer already lists the keys. A bot with no run keeps `No run yet` and
    /// draws no line under it.
    #[test]
    fn a_ready_block_lines_its_keys_up() {
        let mut state = State {
            mouse: true,
            ..State::default()
        };
        state.size = crate::state::Size { cols: 80, rows: 24 };
        state.now = parse_utc("2026-11-25T21:14:04.000Z").expect("the instant parses");
        state.status.rows.rows = vec![StatusRow {
            kind: "bot".to_string(),
            bot_id: "hello".to_string(),
            last_run: Some(StatusLastRun {
                dispatched_at: Some("2026-11-25T20:14:04.000Z".to_string()),
                exit_reason: Some("Upload timed out".to_string()),
                exit_class: Some("environment".to_string()),
                ..StatusLastRun::default()
            }),
            ..StatusRow::default()
        }];
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let rows = welcome_rows(&state, &look, &Form::Ready("hello".to_string()), 60, 12);
        let text: Vec<String> = rows.iter().map(|(line, _)| words(line)).collect();
        let drawn: Vec<&String> = text.iter().filter(|row| !row.trim().is_empty()).collect();
        assert_eq!(drawn.len(), 3, "{text:?}");
        assert!(drawn[0].contains("hello"), "{text:?}");
        assert!(drawn[1].contains("Last run failed 1h ago"), "{text:?}");
        assert!(drawn[2].contains("Upload timed out"), "{text:?}");
        for key in [
            "type + Enter",
            "bots panel",
            "every key",
            "/ Ctrl+P",
            "click",
        ] {
            assert!(
                !text.iter().any(|row| row.contains(key)),
                "{key} drew on a ready block: {text:?}"
            );
        }
        assert!(!text.iter().any(|row| row.contains("Activity")), "{text:?}");

        // A reason code reads in plain words here too, with space around it or without.
        for code in ["timeout", " timeout "] {
            let run = state.status.rows.rows[0].last_run.as_mut();
            run.expect("the row has a run").exit_reason = Some(code.to_string());
            let rows = welcome_rows(&state, &look, &Form::Ready("hello".to_string()), 60, 12);
            let text: Vec<String> = rows.iter().map(|(line, _)| words(line)).collect();
            assert!(
                text.iter().any(|row| row.contains("Ran out of time")),
                "{code:?}: {text:?}"
            );
        }

        // A bot with no run keeps `No run yet` and draws no summary line under it.
        state.status.rows.rows[0].last_run = None;
        let rows = welcome_rows(&state, &look, &Form::Ready("hello".to_string()), 60, 12);
        let text: Vec<String> = rows.iter().map(|(line, _)| words(line)).collect();
        let drawn: Vec<&String> = text.iter().filter(|row| !row.trim().is_empty()).collect();
        assert_eq!(drawn.len(), 2, "{text:?}");
        assert!(drawn[1].contains("No run yet"), "{text:?}");
        // Those two lines open the page, while a bot the status read has not named keeps the
        // block's centred place.
        assert!(text[0].contains("hello"), "{text:?}");
        state.status.rows.rows.clear();
        let rows = welcome_rows(&state, &look, &Form::Ready("hello".to_string()), 60, 12);
        assert_eq!(words(&rows[0].0).trim(), "");
    }

    /// The empty chat's heading opens on the bot's name alone, with the Nerd Font and without it.
    #[test]
    fn the_heading_opens_on_the_bot_name_under_the_nerd_font() {
        let state = State::default();
        let plain = Look::new(&SHEET, Tier::C256, false, false);
        let heading = |look: &Look| {
            welcome_rows(&state, look, &Form::Ready("hello".to_string()), 60, 12)
                .iter()
                .map(|(line, _)| words(line).trim().to_string())
                .find(|row| row.contains("hello"))
                .expect("the heading names the bot")
        };
        assert!(
            heading(&plain).starts_with("hello · "),
            "{}",
            heading(&plain)
        );
        let font = heading(&plain.with_nerd_font(true));
        assert!(font.starts_with("hello · "), "{font}");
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
