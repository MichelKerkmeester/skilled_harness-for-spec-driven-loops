// ───────────────────────────────────────────────────────────────────
// MODULE: Card Layout
// ───────────────────────────────────────────────────────────────────

//! The card that asks the operator, as rows with their inks: what a frame draws, where each answer
//! stands and what the operator saw of the text once that frame is on the screen.
//!
//! Every text of a bot goes through `text::shown`, so nothing in it draws as nothing or as more
//! rows than it has. What was read is taken from the rows built here and from nowhere else, so a
//! yes can never count for a row that no frame drew.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::borrow::{Borrow, Cow};
use std::cell::RefCell;
use std::collections::BTreeSet;
use std::ops::Range;
use std::rc::Rc;

use serde_json::Value;
use unicode_width::{UnicodeWidthChar, UnicodeWidthStr};

use crate::layout::chat::{card_holds_keys, chat_width, chat_window_rows, page_holds_card};
use crate::layout::overlay::question_screen::draw_question_screen;
use crate::model::{ChangedFile, ChangedFolder, ChangedKey, Expected, RunChange};
use crate::state::card::{
    folded_names, view, Answer, Body, Card, Clock, Drawn, Enter, Esc, Frame, Gate, LastLine, Part,
    Plan, Room, Sort, View,
};
use crate::state::{Button, State};
use crate::style::metrics::QUESTION_PAGE_BELOW;
use crate::text::draft::{draft_caret, wrap_draft};
use crate::text::shown::{self, Args, Block, Leaf, Piece, Role};
use crate::text::wrap_words;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The widest a card's box grows on the page.
const CARD_MAX_WIDTH: usize = 64;

/// The cells for text from which a card names the branch. A pane under 46 cells takes the short
/// forms, and one blank stands at each side of the text.
const BRANCH_FROM: usize = 44;

/// The most file names a folded card shows at once.
const NAMES_SHOWN: usize = 5;

/// The changed lines that stand under the names.
const LINES_SHOWN: usize = 2;

/// The most names the one row of a folded change spells out.
const NAMES_FOLDED: usize = 3;

/// The fewest rows a command and the names under it can share.
const SPLIT_FROM: usize = 3;

/// The cells of a line number in a patch.
const PATCH_NUMBER: usize = 4;

/// The cells in front of a changed line: its number, a blank, its sign and a blank.
const PATCH_INDENT: usize = PATCH_NUMBER + 3;

/// The cells in front of an answer up to its number.
pub(super) const ANSWER_MARK: usize = 2;

/// The words the runtime writes where the description of a skill is still missing.
const PLACEHOLDER: &str = "Rewrite this line before the skill goes live.";

const ELLIPSIS: &str = "…";

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// The ink one run of a card row draws in.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Tone {
    /// The box, the title, the full rules and, on the question screen, the row of who asks.
    Border,
    /// Words to read.
    Text,
    /// The chosen answer and, on the question screen, the question, which both stand in bold.
    Strong,
    /// What stands beside the words: a label, the other answers, the last line.
    Quiet,
    /// The deadline, line numbers and what cannot be chosen.
    Faint,
    /// A danger or a hidden part.
    Stale,
    /// The dashed rules.
    Dash,
    /// A line that came.
    Added,
    /// A line that went.
    Removed,
    /// The words that say an answer did not land.
    Error,
    /// The sign that opens the line for the operator's words.
    WordsMark,
    /// The mark of a folded row.
    Fold,
    /// The rows of a command a permission would delete with, in the error ink and bold.
    Danger,
    /// The answer that is chosen, in the accent ink and bold.
    Picked,
    /// The tab that is shown, picked out as a picked row is.
    TabShown,
    /// The tab of a question that holds an answer.
    TabDone,
}

/// Some characters in one ink.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Run {
    /// The characters.
    pub text: String,
    /// Their ink.
    pub tone: Tone,
}

/// One row of a card.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Line {
    /// The runs in draw order.
    pub runs: Vec<Run>,
    /// Whether the whole row stands on the selection's band.
    pub band: bool,
}

/// What a press can hit in the drawn rows: the answers, whether they all fit, the other buttons
/// and the tabs.
type DrawnTargets = (
    Vec<(usize, usize, usize)>,
    bool,
    Vec<CardButton>,
    Vec<CardButton>,
);

impl Line {
    pub(super) fn one(text: impl Into<String>, tone: Tone) -> Self {
        Self::default().and(text, tone)
    }

    pub(super) fn and(mut self, text: impl Into<String>, tone: Tone) -> Self {
        self.push(text, tone);
        self
    }

    pub(super) fn push(&mut self, text: impl Into<String>, tone: Tone) {
        let text = text.into();
        if !text.is_empty() {
            self.runs.push(Run { text, tone });
        }
    }

    pub(super) fn pieces(mut self, pieces: &[Piece], tone: Tone) -> Self {
        for piece in pieces {
            let tone = if piece.stale { Tone::Stale } else { tone };
            self.push(piece.text.clone(), tone);
        }
        self
    }

    /// The row as plain text.
    pub fn text(&self) -> String {
        self.runs.iter().map(|run| run.text.as_str()).collect()
    }

    pub(super) fn width(&self) -> usize {
        self.runs.iter().map(|run| run.text.width()).sum()
    }

    /// The row with blanks up to `width`, cut with `…` when it is longer.
    pub(super) fn fit(self, width: usize) -> Self {
        let have = self.width();
        if have <= width {
            return self.and(" ".repeat(width - have), Tone::Text);
        }
        let mut left = width.saturating_sub(1);
        let mut cut = Self {
            band: self.band,
            ..Self::default()
        };
        'runs: for run in self.runs {
            let mut kept = String::new();
            for c in run.text.chars() {
                let cells = c.width().unwrap_or(0);
                if cells > left {
                    kept.push_str(ELLIPSIS);
                    cut.push(kept, run.tone);
                    break 'runs;
                }
                left -= cells;
                kept.push(c);
            }
            cut.push(kept, run.tone);
        }
        let have = cut.width();
        cut.and(" ".repeat(width.saturating_sub(have)), Tone::Text)
    }
}

/// What one question of a batch shows, as the runtime sent it.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct SubContent {
    /// The question as the bot asked it.
    pub question: String,
    /// The replies the bot offers, in its own characters.
    pub replies: Vec<String>,
    /// What each reply means, beside its reply.
    pub descriptions: Vec<Option<String>>,
}

/// What a card shows beside its answers, as the runtime sent it.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Content<'a> {
    /// The question, or the fact of a proposed memory.
    pub question: String,
    /// The replies the bot offers, in its own characters.
    pub replies: Vec<String>,
    /// What each reply of the shown question means, beside its reply.
    pub descriptions: Vec<Option<String>>,
    /// Every question of a batch in order. Empty on a card with one question.
    pub sub: Vec<SubContent>,
    /// What stands between the dashed rules.
    pub shown: Shown,
    /// The change the run left, once it was read.
    pub change: Option<&'a RunChange>,
    /// Whether only a part of the action arrived.
    pub cut: bool,
    /// The file whose description is still to be written.
    pub unwritten: Option<String>,
}

/// What stands between the dashed rules of a card.
#[derive(Clone, Debug, Default, PartialEq)]
pub enum Shown {
    /// Nothing.
    #[default]
    Nothing,
    /// The action of the bot.
    Action(Args),
    /// The text of a skill, absent when it could not be read.
    Skill {
        /// Its name.
        name: String,
        /// Its text.
        body: Option<String>,
    },
    /// The text of a test, absent when it could not be read.
    Test {
        /// Its name.
        name: String,
        /// Its text.
        body: Option<String>,
    },
    /// The settings a run changed.
    Settings(Vec<ChangedKey>),
}

/// The place of the text that scrolls.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Scroll {
    /// The rows drawn.
    pub view: View,
    /// The first row `Enter` reads on from, so that paging draws each row.
    pub next: usize,
    /// All rows of the text.
    pub of: usize,
    /// Whether the text is longer than its room.
    pub moves: bool,
}

impl Default for Scroll {
    fn default() -> Self {
        Self {
            view: view(0, 0, 0, false),
            next: 0,
            of: 0,
            moves: false,
        }
    }
}

/// What a click on a button of the card does.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CardAct {
    /// Chooses the answer with this number.
    Answer(usize),
    /// Opens the tab with this index and sends nothing.
    Tab(usize),
    /// Sends the chosen answer.
    Send,
    /// Lets go of the chosen answer.
    Change,
}

/// The ink of a button under the operator's words: bold where Enter does the same, quiet where it
/// only lets go, and faint while it does nothing.
pub(super) fn foot_tone(act: CardAct, live: bool) -> Tone {
    match (live, act) {
        (false, _) => Tone::Faint,
        (true, CardAct::Change) => Tone::Quiet,
        (true, _) => Tone::Strong,
    }
}

/// One button of the card, with the look it has in this frame.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct CardButton {
    /// What a click on it does.
    pub act: CardAct,
    /// Its rows in the card, the first and one past the last.
    pub rows: (usize, usize),
    /// Its cells in each row, the first and one past the last.
    pub cells: (usize, usize),
    /// Whether it does anything now.
    pub live: bool,
    /// Whether it is the chosen answer.
    pub chosen: bool,
    /// Whether the pointer stands on it.
    pub over: bool,
    /// Whether the mouse button is down on it.
    pub pressed: bool,
}

/// One drawn card.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CardView {
    /// Whether it is a box on the page rather than the whole window.
    pub boxed: bool,
    /// Whether the header of the window stands over it.
    pub header: bool,
    /// Its rows, borders and rules among them. The footer is not.
    pub lines: Vec<Line>,
    /// The cells of each row.
    pub width: usize,
    /// The cells its text wraps to.
    pub text: usize,
    /// The rows of each answer: its number, its first row and one past its last.
    pub answers: Vec<(usize, usize, usize)>,
    /// Its buttons, none while no mouse can press them.
    pub buttons: Vec<CardButton>,
    /// What scrolls.
    pub scroll: Scroll,
    /// The row of the text that brings the command back, while this frame does not show of it what
    /// a yes needs.
    pub command_at: Option<usize>,
    /// The row of the first file name, where the names stand under the command in one text.
    pub names_at: Option<usize>,
    /// The row and the cell of the terminal's caret in the operator's words.
    pub caret: Option<(usize, usize)>,
    /// What the operator saw once this stands on the screen.
    pub frame: Frame,
    /// Whether the answer with a permission has room. It goes to `Card::set_standing_fits`.
    pub standing_fits: bool,
    /// Whether what a yes rests on can be seen. It goes to `Card::set_yes_fits`.
    pub yes_fits: bool,
    /// Whether the yes chosen before this frame cannot be shown, so `Card::let_go_yes` takes it.
    pub lets_go: bool,
}

/// One row of the evidence with the piece of text it belongs to, so what is out of sight is
/// counted in lines and files and not in rows.
#[derive(Clone, Debug, Default)]
pub(super) struct Row {
    pub(super) line: Line,
    /// The line or the file the row counts for. Absent on a row that is a heading.
    pub(super) unit: Option<Unit>,
    /// The file name the row is part of.
    pub(super) name: Option<usize>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub(super) enum Unit {
    Action(usize),
    Name(usize),
    Patch(usize),
}

/// How the evidence shares its rows.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Mode {
    /// One text of its own.
    Plain,
    /// The action scrolls and the change stands under it in one row.
    Folded,
    /// The action stands and the names under it scroll.
    Split,
    /// All of it in one text. The patches stand in it once the evidence was opened.
    Flow,
}

/// The rows of a change at one width.
#[derive(Default)]
pub(super) struct ChangeRows {
    pub(super) names: Vec<Row>,
    /// The first changed lines under the names, their file in front.
    tail: Vec<Line>,
    patch_lines: usize,
    /// The names with their whole patches, which stand here once the evidence was opened.
    pub(super) patches: Vec<Row>,
}

/// What the rows of a change were laid out from: the change, the width and whether it was opened.
type ChangeKey = (RunChange, usize, bool);

/// Every part of a card at one width.
pub(super) struct Parts {
    pub(super) who: Vec<Line>,
    pub(super) question: Vec<Line>,
    pub(super) action_label: Option<Vec<String>>,
    pub(super) action: Vec<Row>,
    /// How many of those rows, from the first one, are the command itself and not a field beside it.
    /// All of them where there is no command.
    pub(super) command: usize,
    pub(super) change_label: Option<Vec<String>>,
    /// The rows that stand in place of the names.
    pub(super) fold: Vec<Line>,
    /// Whether those rows say why there are no names.
    pub(super) no_names: bool,
    /// Whether a batch tab row stands over the question.
    pub(super) tab_row: bool,
    pub(super) change: Rc<ChangeRows>,
    pub(super) notes: Vec<Line>,
    pub(super) warns: bool,
    pub(super) place: Vec<Line>,
}

// ───────────────────────────────────────────────────────────────────
// 4. FROM THE PAYLOAD
// ───────────────────────────────────────────────────────────────────

/// What the open card shows beside its answers, absent while no question is open.
pub fn card_content(state: &State) -> Option<Content<'_>> {
    let sort = &state.card.as_ref()?.facts().sort;
    let item = &state.overlay.as_ref()?.item;
    let facts = &item.facts;
    let proposal = facts.proposal.as_ref();
    let name = proposal
        .and_then(|proposal| proposal.name.clone())
        .unwrap_or_default();
    let body = proposal
        .and_then(|proposal| proposal.body.clone())
        .filter(|body| !body.is_empty());
    let shown = match sort {
        Sort::Skill { .. } => Shown::Skill { name, body },
        Sort::Test { .. } => Shown::Test {
            name,
            body: test_text(
                body,
                proposal.and_then(|proposal| proposal.expected.as_ref()),
            ),
        },
        Sort::Warning { .. } => match facts.changed_keys.clone().unwrap_or_default() {
            keys if keys.is_empty() => Shown::Nothing,
            keys => Shown::Settings(keys),
        },
        _ => facts
            .args
            .as_ref()
            .and_then(shown::args)
            .map_or(Shown::Nothing, Shown::Action),
    };
    // One sub-content per payload question, built from that question own options. The shown
    // question and replies at the top level are those of the tab the card shows now.
    let card = state.card.as_ref().expect("the card is open");
    let sub: Vec<SubContent> = if item.questions.is_empty() {
        Vec::new()
    } else {
        item.questions
            .iter()
            .map(|question| SubContent {
                question: question
                    .facts
                    .as_ref()
                    .and_then(|facts| facts.asked.clone())
                    .unwrap_or_else(|| question.text.clone()),
                replies: question
                    .options
                    .as_ref()
                    .map(|options| options.iter().map(|option| option.label.clone()).collect())
                    .unwrap_or_default(),
                descriptions: question
                    .options
                    .as_ref()
                    .map(|options| {
                        options
                            .iter()
                            .map(|option| {
                                option
                                    .description
                                    .as_deref()
                                    .filter(|description| !description.is_empty())
                                    .map(|description| plain(description, Role::Prose))
                            })
                            .collect()
                    })
                    .unwrap_or_default(),
            })
            .collect()
    };
    let shown_sub = if sub.is_empty() || card.on_review() {
        None
    } else {
        // Both lists stand in payload order, so the shown tab picks its sub-content by place.
        // A missing or repeated id in the payload then cannot show another question replies.
        sub.get(card.tab())
    };
    let question = match shown {
        // The question of a skill or a test only repeats its name, which stands on the rule.
        Shown::Skill { .. } | Shown::Test { .. } => String::new(),
        _ if card.on_review() => "Review your answers".to_string(),
        _ => match shown_sub {
            Some(sub) => sub.question.clone(),
            None => proposal
                .and_then(|proposal| proposal.fact.clone())
                .or_else(|| facts.asked.clone())
                .unwrap_or_else(|| item.question.clone()),
        },
    };
    let because = facts.standing.as_ref().and_then(|s| s.because.as_deref());
    Some(Content {
        question,
        replies: match shown_sub {
            Some(sub) => sub.replies.clone(),
            None if !sub.is_empty() => Vec::new(),
            None => item.options.clone(),
        },
        descriptions: shown_sub.map_or_else(Vec::new, |sub| sub.descriptions.clone()),
        sub,
        shown,
        change: state
            .overlay_view
            .run
            .as_ref()
            .filter(|read| read.run_id == item.id.0)
            .and_then(|read| read.detail.as_ref())
            .and_then(|detail| detail.change.as_ref())
            .filter(|change| change.state == "read" && change_files(change) > 0),
        cut: because == Some("cut"),
        unwritten: proposal
            .filter(|proposal| proposal.placeholder == Some(true))
            .and_then(|proposal| proposal.draft_path.clone()),
    })
}

/// A test as the two fields the card draws: what goes in, and what must come out.
fn test_text(prompt: Option<String>, expected: Option<&Expected>) -> Option<String> {
    let expected = expected.map(|expected| {
        std::iter::once(expected.outcome.clone())
            .chain(
                expected
                    .answer_contains
                    .iter()
                    .map(|text| format!("answer holds {text:?}")),
            )
            .collect::<Vec<_>>()
            .join(", ")
    });
    let mut fields = serde_json::Map::new();
    if let Some(prompt) = prompt {
        fields.insert("input".to_string(), Value::String(prompt));
    }
    if let Some(expected) = expected {
        fields.insert("expected".to_string(), Value::String(expected));
    }
    (!fields.is_empty()).then(|| Value::Object(fields).to_string())
}

fn change_files(change: &RunChange) -> usize {
    let counted: u64 = change
        .folders
        .iter()
        .map(|folder| folder.new + folder.changed + folder.deleted)
        .sum();
    change.files.len() + usize::try_from(counted).unwrap_or(usize::MAX - change.files.len())
}

/// A text of a bot in one row, with everything unseen named.
fn plain(text: &str, role: Role) -> String {
    shown::lines(text, role)
        .iter()
        .map(|line| line.iter().map(|p| p.text.as_str()).collect::<String>())
        .collect::<Vec<_>>()
        .join(" ")
}

// ───────────────────────────────────────────────────────────────────
// 5. THE EVIDENCE
// ───────────────────────────────────────────────────────────────────

/// The rows of a text with its line numbers.
fn block_rows(block: &Block) -> Vec<Row> {
    block
        .rows
        .iter()
        .map(|row| {
            let gutter = match (block.numbered, row.continued) {
                (false, _) => String::new(),
                (true, false) => format!("{:>1$}  ", row.line, block.digits),
                (true, true) => format!("{:>1$}  ", "↪", block.digits),
            };
            Row {
                line: Line::one(gutter, Tone::Faint).pieces(&row.pieces, Tone::Text),
                unit: Some(Unit::Action(row.line)),
                name: None,
            }
        })
        .collect()
}

/// Rows of the screen's own words among the evidence.
fn said(words: &str, width: usize, unit: usize) -> Vec<Row> {
    wrap_words(words, width.max(1))
        .into_iter()
        .map(|row| Row {
            line: Line::one(row, Tone::Text),
            unit: Some(Unit::Action(unit)),
            name: None,
        })
        .collect()
}

/// One row per field, name then value. Names too long for a column of their own stand above.
fn field_rows(fields: &[Leaf], width: usize) -> Vec<Row> {
    let names: Vec<String> = fields.iter().map(|f| plain(&f.name, Role::Prose)).collect();
    let column = names.iter().map(|name| name.width()).max().unwrap_or(0);
    let beside = column + 2 <= width / 2 + 2;
    let mut rows = Vec::new();
    for field in fields {
        let indent = if beside { column + 2 } else { 2 };
        let value = shown::value_block(&field.value, width.saturating_sub(indent).max(1));
        let name = shown::rows(&field.name, Role::Prose, width.max(1));
        let mut lines: Vec<Line> = Vec::new();
        if !beside {
            lines.extend(
                name.iter()
                    .map(|r| Line::default().pieces(&r.pieces, Tone::Quiet)),
            );
        }
        for (at, row) in block_rows(&value).into_iter().enumerate() {
            let mut line = match name.first().filter(|_| beside && at == 0) {
                Some(name) => {
                    let line = Line::default().pieces(&name.pieces, Tone::Quiet);
                    let pad = indent.saturating_sub(line.width());
                    line.and(" ".repeat(pad), Tone::Text)
                }
                None => Line::one(" ".repeat(indent), Tone::Text),
            };
            line.runs.extend(row.line.runs);
            lines.push(line);
        }
        let unit = rows.last().map_or(0, |row: &Row| match row.unit {
            Some(Unit::Action(unit)) => unit + 1,
            _ => 0,
        });
        rows.extend(lines.into_iter().map(|line| Row {
            line,
            unit: Some(Unit::Action(unit)),
            name: None,
        }));
    }
    rows
}

/// The rows between the dashed rules, with the label of the first one and how many of them are the
/// command itself.
fn action_rows(
    card: &Card,
    content: &Content,
    width: usize,
) -> (Option<Vec<String>>, Vec<Row>, usize) {
    let mut command_rows = None;
    let draft = |word: &str, name: &str, body: &Option<String>| {
        let mut label = vec![word.to_string(), plain(name, Role::Prose)];
        label.retain(|piece| !piece.is_empty());
        let rows = match body {
            Some(body) if word == "Test" => match serde_json::from_str::<Value>(body) {
                Ok(value) => match shown::args(&value) {
                    Some(Args::Details(mut fields)) => {
                        // The parser sorts the names, and what goes in reads before what is expected.
                        fields.sort_by_key(|field| !field.name.starts_with("input"));
                        field_rows(&fields, width)
                    }
                    _ => block_rows(&shown::numbered_block(body, width)),
                },
                Err(_) => block_rows(&shown::numbered_block(body, width)),
            },
            Some(body) => {
                let lines = shown::real_lines(body).len();
                label.push(counted(lines, "line", "lines"));
                block_rows(&shown::numbered_block(body, width))
            }
            None => said("The text could not be read.", width, 0),
        };
        (Some(label), rows)
    };
    let (label, mut rows) = match &content.shown {
        Shown::Nothing => return (None, Vec::new(), 0),
        Shown::Action(Args::Command { command, rest }) => {
            let mut rows = block_rows(&shown::command_block(command, width));
            command_rows = Some(rows.len());
            let from = shown::real_lines(command).len() + 1;
            rows.extend(field_rows(rest, width).into_iter().map(|mut row| {
                if let Some(Unit::Action(unit)) = &mut row.unit {
                    *unit += from;
                }
                row
            }));
            (card.label(), rows)
        }
        Shown::Action(Args::Plan(steps)) => {
            let mut rows = Vec::new();
            for (at, step) in steps.iter().enumerate() {
                let block = shown::value_block(step, width.saturating_sub(2).max(1));
                for (row, drawn) in block_rows(&block).into_iter().enumerate() {
                    let mark = if row == 0 { "◌ " } else { "  " };
                    let mut line = Line::one(mark, Tone::Quiet);
                    line.runs.extend(drawn.line.runs);
                    rows.push(Row {
                        line,
                        unit: Some(Unit::Action(at)),
                        name: None,
                    });
                }
            }
            (card.label(), rows)
        }
        Shown::Action(Args::Details(fields)) => (card.label(), field_rows(fields, width)),
        Shown::Skill { name, body } => draft("Skill", name, body),
        Shown::Test { name, body } => draft("Test", name, body),
        Shown::Settings(keys) => {
            let fields: Vec<Leaf> = keys
                .iter()
                .map(|key| Leaf {
                    name: key.key.clone(),
                    value: match &key.before {
                        Some(before) => format!("{before} → {}", key.after),
                        None => format!("now {}", key.after),
                    },
                })
                .collect();
            let label = vec!["Details".to_string(), counted(keys.len(), "key", "keys")];
            (Some(label), field_rows(&fields, width))
        }
    };
    let command = command_rows.unwrap_or(rows.len());
    if content.cut {
        rows.extend(said(
            "Only the first part of it is shown.",
            width,
            usize::MAX,
        ));
    }
    (label, rows, command)
}

fn counted(n: usize, one: &str, many: &str) -> String {
    format!("{} {}", grouped(n as u64), if n == 1 { one } else { many })
}

/// A number with a comma between the thousands.
fn grouped(n: u64) -> String {
    let digits = n.to_string();
    let mut out = String::with_capacity(digits.len() + digits.len() / 3);
    for (at, digit) in digits.chars().enumerate() {
        if at > 0 && (digits.len() - at).is_multiple_of(3) {
            out.push(',');
        }
        out.push(digit);
    }
    out
}

/// A name at the left and what happened to it at the right edge. A fact that does not fit beside
/// the name takes the next row, and a long name wraps, since nobody may miss how it ends.
fn named_rows(path: &str, facts: &[String], width: usize) -> Vec<Line> {
    let mut name = shown::name_rows(path, width.max(1));
    let one_row = name.len() == 1;
    let first = Line::default().pieces(&name.remove(0).pieces, Tone::Text);
    let used = first.width();
    let mut rows = vec![first];
    rows.extend(
        name.iter()
            .map(|row| Line::one("↪  ", Tone::Faint).pieces(&row.pieces, Tone::Text)),
    );
    let facts: Vec<&str> = facts
        .iter()
        .map(String::as_str)
        .filter(|f| !f.is_empty())
        .collect();
    if facts.is_empty() {
        return rows;
    }
    let (wide, tight) = (facts.join("  "), facts.join(" "));
    let fits = [(&wide, 2), (&tight, 1)]
        .into_iter()
        .find(|(fact, gap)| one_row && used + gap + fact.width() <= width);
    if let Some((fact, _)) = fits {
        let pad = " ".repeat(width - used - fact.width());
        let line = rows.remove(0);
        return vec![line.and(pad, Tone::Text).and(fact, Tone::Faint)];
    }
    for row in wrap_words(&tight, width.max(1)) {
        let pad = " ".repeat(width.saturating_sub(row.width()));
        rows.push(Line::one(pad, Tone::Text).and(row, Tone::Faint));
    }
    rows
}

fn file_facts(file: &ChangedFile) -> Vec<String> {
    let what = match file.status.as_str() {
        "new" => "new".to_string(),
        "deleted" => "deleted".to_string(),
        "mode" => "now executable".to_string(),
        "link" => match &file.link_to {
            Some(to) => format!("link to {}", plain(to, Role::Prose)),
            None => "now a link".to_string(),
        },
        _ => String::new(),
    };
    if file.status == "link" {
        return vec![what];
    }
    let number = |sign: &str, n: Option<u64>| match n {
        Some(n) if n > 0 => format!("{sign}{n}"),
        _ => String::new(),
    };
    let numbers = match (file.added, file.removed, &file.cut) {
        (None, None, Some(_)) => "too large to show".to_string(),
        (None, None, None) if file.status != "mode" => "binary".to_string(),
        (added, removed, _) => [number("+", added), number("-", removed)]
            .into_iter()
            .filter(|n| !n.is_empty())
            .collect::<Vec<_>>()
            .join(" "),
    };
    vec![what, numbers]
}

fn folder_facts(folder: &ChangedFolder) -> String {
    [
        (folder.new, "new"),
        (folder.changed, "changed"),
        (folder.deleted, "deleted"),
    ]
    .into_iter()
    .filter(|(n, _)| *n > 0)
    .map(|(n, word)| format!("{} {word}", grouped(n)))
    .collect::<Vec<_>>()
    .join(", ")
}

/// One row of a patch.
enum PatchRow<'a> {
    Hunk(String),
    Line {
        number: usize,
        sign: char,
        text: &'a str,
    },
}

/// The rows of a patch with the number each line has in its file: the old one for a line that
/// went, else the new one.
fn patch_rows(patch: &str) -> Vec<PatchRow<'_>> {
    let (mut old, mut new) = (0usize, 0usize);
    let mut open = false;
    let mut rows = Vec::new();
    for line in patch.strip_suffix('\n').unwrap_or(patch).split('\n') {
        if let Some((from, to)) = hunk(line) {
            let first = |range: &str| range.split(',').next().and_then(|n| n.parse().ok());
            (old, new) = (first(from).unwrap_or(1), first(to).unwrap_or(1));
            open = true;
            rows.push(PatchRow::Hunk(format!("@@ {from} → {to} @@")));
            continue;
        }
        // What stands before the first hunk names the file, which has a row of its own.
        if !open || line.starts_with('\\') {
            continue;
        }
        let mut chars = line.chars();
        let (number, sign) = match chars.next() {
            Some('+') => {
                new += 1;
                (new - 1, '+')
            }
            Some('-') => {
                old += 1;
                (old - 1, '-')
            }
            _ => {
                old += 1;
                new += 1;
                (new - 1, ' ')
            }
        };
        rows.push(PatchRow::Line {
            number,
            sign,
            text: chars.as_str(),
        });
    }
    rows
}

/// The two ranges of a hunk row, without their signs.
fn hunk(line: &str) -> Option<(&str, &str)> {
    let (ranges, _) = line.strip_prefix("@@ -")?.split_once(" @@")?;
    let (from, to) = ranges.split_once(" +")?;
    let is_range =
        |range: &str| !range.is_empty() && range.chars().all(|c| c.is_ascii_digit() || c == ',');
    (is_range(from) && is_range(to)).then_some((from, to))
}

fn line_tone(sign: char) -> Tone {
    match sign {
        '+' => Tone::Added,
        '-' => Tone::Removed,
        _ => Tone::Quiet,
    }
}

thread_local! {
    /// The changes laid out last, the newest at the end. One key lays the same card out many times,
    /// at the width of the box and at that of the window, and a change can be a megabyte long.
    static LAID_OUT: RefCell<Vec<(ChangeKey, Rc<ChangeRows>)>> = const { RefCell::new(Vec::new()) };
}

/// The widths one frame can ask for.
const LAID_OUT_KEPT: usize = 2;

/// The rows of a change, laid out once for the same change, width and fold.
fn change_rows(change: &RunChange, width: usize, opened: bool) -> Rc<ChangeRows> {
    LAID_OUT.with_borrow_mut(|kept| {
        let same = kept
            .iter()
            .find(|((of, at, open), _)| (*at, *open) == (width, opened) && of == change);
        if let Some((_, rows)) = same {
            return Rc::clone(rows);
        }
        let rows = Rc::new(ChangeRows::measure(change, width, opened));
        if kept.len() == LAID_OUT_KEPT {
            kept.remove(0);
        }
        kept.push(((change.clone(), width, opened), Rc::clone(&rows)));
        rows
    })
}

impl ChangeRows {
    fn measure(change: &RunChange, width: usize, opened: bool) -> Self {
        let mut names = Vec::new();
        let mut patches = Vec::new();
        let mut tail = Vec::new();
        let mut patch_lines = 0;
        for (at, file) in change.files.iter().enumerate() {
            let rows = named_rows(&file.path, &file_facts(file), width);
            patches.extend(rows.iter().map(|line| Row {
                line: line.clone(),
                unit: None,
                name: Some(at),
            }));
            names.extend(rows.into_iter().map(|line| Row {
                line,
                unit: Some(Unit::Name(at)),
                name: Some(at),
            }));
            let Some(patch) = &file.patch else {
                // A file whose lines were counted and left out says so where they would stand.
                if let (Some(_), Some(_)) = (&file.cut, file.added) {
                    let line = Line::one("too large to show", Tone::Faint);
                    patches.push(Row {
                        line,
                        ..Row::default()
                    });
                }
                continue;
            };
            let rows = patch_rows(patch);
            if tail.is_empty() {
                tail = first_lines(&file.path, &rows, width);
            }
            if !opened {
                let lines = rows
                    .iter()
                    .filter(|row| matches!(row, PatchRow::Line { .. }));
                patch_lines += lines.count();
                continue;
            }
            for row in rows {
                match row {
                    PatchRow::Hunk(ranges) => patches.push(Row {
                        line: Line::one(ranges, Tone::Faint),
                        ..Row::default()
                    }),
                    PatchRow::Line { number, sign, text } => {
                        let room = width.saturating_sub(PATCH_INDENT).max(1);
                        for row in shown::rows(text, Role::Changed, room) {
                            let gutter = if row.continued {
                                format!("{:>PATCH_NUMBER$}   ", "↪")
                            } else {
                                format!("{number:>PATCH_NUMBER$} ")
                            };
                            let mut line = Line::one(gutter, Tone::Faint);
                            if !row.continued {
                                line.push(format!("{sign} "), line_tone(sign));
                            }
                            patches.push(Row {
                                line: line.pieces(&row.pieces, line_tone(sign)),
                                unit: Some(Unit::Patch(patch_lines)),
                                name: None,
                            });
                        }
                        patch_lines += 1;
                    }
                }
            }
        }
        let files = change.files.len();
        for (at, folder) in change.folders.iter().enumerate() {
            for line in named_rows(&folder.path, &[folder_facts(folder)], width) {
                let row = Row {
                    line,
                    unit: Some(Unit::Name(files + at)),
                    name: Some(files + at),
                };
                names.push(row.clone());
                patches.push(row);
            }
        }
        Self {
            names,
            tail,
            patch_lines,
            patches,
        }
    }
}

impl Parts {
    /// Every part at the width its text wraps to. `screen` says the parts feed the question
    /// screen rather than the card's own painter, which changes only the lead of the place row.
    pub(super) fn measure(
        card: &Card,
        content: &Content,
        width: usize,
        clock: Clock,
        screen: bool,
    ) -> Self {
        let words = |text: &str, tone: Tone| -> Vec<Line> {
            wrap_words(text, width.max(1))
                .into_iter()
                .map(|row| Line::one(row, tone))
                .collect()
        };
        let role = match card.facts().sort {
            Sort::Memory => Role::Code,
            _ => Role::Prose,
        };
        let mut question: Vec<Line> = Vec::new();
        if !content.question.is_empty() {
            question.extend(
                shown::rows(&content.question, role, width.max(1))
                    .iter()
                    .map(|row| Line::default().pieces(&row.pieces, Tone::Text)),
            );
        }
        for row in [card.again_row(clock), card.nothing_shown_row()]
            .into_iter()
            .flatten()
        {
            question.extend(words(&row, Tone::Quiet));
        }
        let (action_label, action, command) = action_rows(card, content, width);

        let change = content.change;
        let no_names = change.is_none();
        let fold = match (card.change_row(), change) {
            (Some(row), _) => marked(&row, width),
            (None, Some(change)) => {
                let top: Vec<String> = change
                    .files
                    .iter()
                    .filter(|file| file.top)
                    .take(NAMES_FOLDED)
                    .map(|file| plain(&file.path, Role::Prose))
                    .collect();
                marked(&folded_names(&top, change_files(change)), width)
            }
            (None, None) => Vec::new(),
        };
        let mut notes = Vec::new();
        let mut warns = false;
        for note in card.notes() {
            warns |= note.warns;
            let tone = if note.warns { Tone::Stale } else { Tone::Quiet };
            notes.extend(words(&note.text, tone));
        }
        Self {
            who: words(&card.who(), Tone::Text),
            question,
            action_label,
            action,
            command,
            change_label: card.change_label(),
            tab_row: card.is_batch(),
            fold,
            no_names,
            change: change.map_or_else(Rc::default, |change| {
                change_rows(change, width, card.is_opened())
            }),
            notes,
            warns,
            place: place_rows(card, content, width, screen),
        }
    }

    pub(super) fn file_count(&self) -> usize {
        self.change
            .names
            .last()
            .and_then(|row| row.name)
            .map_or(0, |at| at + 1)
    }

    /// The rows of names a folded card shows at once.
    fn names_wanted(&self) -> usize {
        let shown = self
            .change
            .names
            .iter()
            .filter(|row| row.name.is_some_and(|name| name < NAMES_SHOWN))
            .count();
        if shown < self.change.names.len() {
            return shown + 1;
        }
        shown
            + if self.action.is_empty() {
                self.tail_rows()
            } else {
                0
            }
    }

    /// The first changed lines and the row that counts the others.
    fn tail_rows(&self) -> usize {
        self.change.tail.len() + usize::from(self.hidden_lines(true) > 0)
    }

    /// The changed lines that stay out of sight. One that is cut counts as such.
    fn hidden_lines(&self, with_tail: bool) -> usize {
        let whole = |line: &&Line| !line.text().trim_end().ends_with(ELLIPSIS);
        let drawn = self.change.tail.iter().skip(1).filter(whole).count();
        self.change.patch_lines
            - if with_tail {
                drawn.min(self.change.patch_lines)
            } else {
                0
            }
    }

    /// All of the evidence in one text.
    fn flow(&self, patches: bool, width: usize) -> Vec<Cow<'_, Row>> {
        let mut rows: Vec<Cow<Row>> = self.action.iter().map(Cow::Borrowed).collect();
        let change = if patches {
            &self.change.patches
        } else {
            &self.change.names
        };
        if let Some(label) = &self.change_label {
            if self.action_label.is_some() {
                rows.push(Cow::Owned(Row {
                    line: dashed(label, width),
                    ..Row::default()
                }));
            }
            if self.no_names {
                rows.extend(self.fold.iter().map(|line| {
                    Cow::Owned(Row {
                        line: line.clone(),
                        unit: None,
                        name: Some(0),
                    })
                }));
            }
        }
        rows.extend(change.iter().map(Cow::Borrowed));
        rows
    }

    fn body(&self, mode: Mode, flow: usize, deadline: Option<&str>, width: usize) -> Body {
        let labels = usize::from(self.action_label.is_some());
        let change = usize::from(self.change_label.is_some());
        let (labels, evidence) = match mode {
            Mode::Flow => ((labels + change).min(1), flow),
            Mode::Split => (labels + change, self.action.len() + self.names_wanted()),
            Mode::Folded => (labels + change + self.fold.len(), self.action.len()),
            Mode::Plain if self.change_label.is_some() && self.change.names.is_empty() => {
                (labels + change + self.fold.len(), self.action.len())
            }
            Mode::Plain if self.change_label.is_some() => (labels + change, self.names_wanted()),
            Mode::Plain => (labels, self.action.len()),
        };
        Body {
            deadline_apart: deadline.is_some_and(|deadline| !self.beside(deadline, width)),
            question: self.who.len() - 1 + self.question.len() + usize::from(self.tab_row),
            labels,
            evidence,
            under: self.notes.len() + self.place.len(),
        }
    }

    /// Whether the deadline has room in the row of who wants what.
    pub(super) fn beside(&self, deadline: &str, width: usize) -> bool {
        self.who.len() == 1 && self.who[0].width() + 2 + deadline.width() <= width
    }
}

/// A row that opens with a fold mark, or with none, its later rows under its words.
fn marked(row: &str, width: usize) -> Vec<Line> {
    let Some(words) = row.strip_prefix("▸ ") else {
        return wrap_words(row, width.max(1))
            .into_iter()
            .map(|row| Line::one(row, Tone::Text))
            .collect();
    };
    wrap_words(words, width.saturating_sub(2).max(1))
        .into_iter()
        .enumerate()
        .map(|(at, row)| match at {
            0 => folded(&row),
            _ => Line::one(format!("  {row}"), Tone::Quiet),
        })
        .collect()
}

fn folded(words: &str) -> Line {
    Line::one("▸", Tone::Fold).and(format!(" {words}"), Tone::Quiet)
}

/// The first changed lines of a file under its name, each in one row.
fn first_lines(path: &str, rows: &[PatchRow], width: usize) -> Vec<Line> {
    let changed = rows.iter().filter_map(|row| match row {
        PatchRow::Line { number, sign, text } if *sign != ' ' => Some((number, *sign, text)),
        _ => None,
    });
    let mut lines: Vec<Line> = changed
        .take(LINES_SHOWN)
        .map(|(number, sign, text)| {
            let mut line = Line::one(format!("{number:>PATCH_NUMBER$} "), Tone::Faint);
            line.push(format!("{sign} "), line_tone(sign));
            let text = text.trim_start_matches([' ', '\t']);
            for pieces in shown::lines(text, Role::Changed) {
                line = line.pieces(&pieces, line_tone(sign));
            }
            line.fit(width)
        })
        .collect();
    if !lines.is_empty() {
        let mut heading = Line::one("In ", Tone::Quiet);
        for pieces in shown::lines(path, Role::Code) {
            heading = heading.pieces(&pieces, Tone::Quiet);
        }
        lines.insert(0, heading.fit(width));
    }
    lines
}

/// Where a command would run, or the file a person has to write in first.
fn place_rows(card: &Card, content: &Content, width: usize, screen: bool) -> Vec<Line> {
    let mut rows = Vec::new();
    let where_rows = card.where_rows(width < BRANCH_FROM);
    let wrap_at = width.saturating_sub(4).max(1);
    // The two blanks after `in` start the first row's words in the column the rows under it
    // start in, so a place of several rows lines up. On the screen no second label shares that
    // column, so a place that is one row alone takes one blank.
    let alone = screen && where_rows.len() == 1 && wrap_words(&where_rows[0], wrap_at).len() == 1;
    for (at, words) in where_rows.iter().enumerate() {
        for (row, words) in wrap_place(words, wrap_at).into_iter().enumerate() {
            let lead = match (at + row == 0, alone) {
                (true, true) => "in ",
                (true, false) => "in  ",
                (false, _) => "    ",
            };
            rows.push(Line::one(format!("{lead}{words}"), Tone::Faint));
        }
    }
    if let Some(path) = &content.unwritten {
        let words = "Write its description in this file:";
        rows.extend(
            wrap_words(words, width.max(1))
                .into_iter()
                .map(|row| Line::one(row, Tone::Text)),
        );
        for row in path_rows(&plain(path, Role::Prose), width.saturating_sub(2).max(1)) {
            rows.push(Line::one(format!("  {row}"), Tone::Text));
        }
    }
    rows
}

/// The words of a place, a long path broken after a `/` so that each folder name stays whole.
fn wrap_place(words: &str, width: usize) -> Vec<String> {
    let mut rows: Vec<String> = Vec::new();
    for word in words.split_whitespace() {
        let pieces = match word.width() > width {
            true => path_rows(word, width),
            false => vec![word.to_string()],
        };
        for (at, piece) in pieces.into_iter().enumerate() {
            match rows.last_mut() {
                Some(row) if at == 0 && row.width() + 1 + piece.width() <= width => {
                    row.push(' ');
                    row.push_str(&piece);
                }
                _ => rows.push(piece),
            }
        }
    }
    rows
}

/// A path that breaks after a `/`, and anywhere only where one folder is wider than the row.
fn path_rows(path: &str, width: usize) -> Vec<String> {
    let mut rows = vec![String::new()];
    for folder in path.split_inclusive('/') {
        let row = rows.last_mut().expect("there is always a row");
        if !row.is_empty() && row.width() + folder.width() > width {
            rows.push(String::new());
        }
        for c in folder.chars() {
            let row = rows.last_mut().expect("there is always a row");
            if row.width() + c.width().unwrap_or(0) > width && !row.is_empty() {
                rows.push(c.to_string());
            } else {
                row.push(c);
            }
        }
    }
    rows
}

/// A dashed rule with its label. A label that does not fit loses its last pieces.
fn dashed(label: &[String], width: usize) -> Line {
    let mut pieces = label.len();
    while pieces > 1 && 4 + label[..pieces].join("  ").width() > width {
        pieces -= 1;
    }
    let words = label[..pieces].join("  ");
    let line = Line::one("╌ ", Tone::Dash).and(words, Tone::Quiet);
    let line = line.and(" ", Tone::Dash);
    let fill = width.saturating_sub(line.width());
    line.and("╌".repeat(fill), Tone::Dash).fit(width)
}

/// The tab row of a batch card: an arrow, one tab per question with the mark that says whether it
/// holds an answer, the Send tab and an arrow. A row wider than the window shows the tabs around
/// the shown one. The spans it returns name the cells of each drawn tab, index first, so a click
/// on a tab opens it.
pub(super) fn tab_line(card: &Card, width: usize) -> (Line, Vec<(usize, usize, usize)>) {
    let stops = card.tabs();
    // A tab as its mark and its words, each tab with a blank at both sides.
    let tabs: Vec<(Option<&str>, String)> = stops
        .iter()
        .map(|stop| {
            let mark = match (stop.review, stop.current, stop.answered) {
                (true, true, _) => Some("✓"),
                (true, false, _) => None,
                (false, _, true) => Some("■"),
                (false, _, false) => Some("□"),
            };
            (mark, plain(&stop.label, Role::Prose))
        })
        .collect();
    let cell = |at: usize| tabs[at].1.width() + if tabs[at].0.is_some() { 4 } else { 2 };
    // The arrows and the blanks beside them, then each tab with the blank before the next.
    let room = width.saturating_sub("←  ".width() + " →".width());
    let current = stops
        .iter()
        .position(|stop| stop.current)
        .unwrap_or(0)
        .min(stops.len().saturating_sub(1));
    let (mut lo, mut hi) = (current, (current + 1).min(stops.len()));
    let mut used = if stops.is_empty() { 0 } else { cell(current) };
    loop {
        let left = (lo > 0).then(|| cell(lo - 1) + 1);
        let right = (hi < stops.len()).then(|| cell(hi) + 1);
        let fits = |cells: Option<usize>| cells.filter(|cells| used + cells <= room);
        match (fits(left), fits(right)) {
            (Some(left), Some(right)) if left <= right => {
                lo -= 1;
                used += left;
            }
            (_, Some(right)) => {
                hi += 1;
                used += right;
            }
            (Some(left), None) => {
                lo -= 1;
                used += left;
            }
            (None, None) => break,
        }
    }
    let mut line = Line::one("←", Tone::Quiet).and("  ", Tone::Quiet);
    let mut spans = Vec::new();
    for at in lo..hi {
        let stop = &stops[at];
        let tone = if stop.current {
            Tone::TabShown
        } else if stop.answered && !stop.review {
            Tone::TabDone
        } else {
            Tone::Quiet
        };
        if at > lo {
            line.push(" ", Tone::Quiet);
        }
        let from = line.width();
        line.push(" ", tone);
        if let Some(mark) = tabs[at].0 {
            line.push(mark, tone);
            line.push(" ", tone);
        }
        line.push(format!("{} ", tabs[at].1), tone);
        spans.push((at, from, line.width()));
    }
    line.push(" ", Tone::Quiet);
    line.push("→", Tone::Quiet);
    (line, spans)
}

// ───────────────────────────────────────────────────────────────────
// 6. ONE FRAME
// ───────────────────────────────────────────────────────────────────

/// The rows a text draws in its room, with the marks that count what is out of sight.
pub(super) struct Window {
    pub(super) lines: Vec<Line>,
    pub(super) view: View,
    pub(super) scroll: Scroll,
    /// The room the guard is told: the rows drawn in, plus one where the mark that more follows
    /// stands at the right end of a drawn row, since it does a mark row's work without taking one.
    pub(super) room: usize,
}

/// Where all parts share one `area`, every row counts, since it holds the question and the command
/// alike. `area` then names the row the command starts on, and a command cut at the top has a row
/// that says so.
pub(super) fn window<R: Borrow<Row>>(
    rows: &[R],
    room: usize,
    top: usize,
    area: Option<usize>,
    width: usize,
) -> Window {
    let mut view = view(rows.len(), room, top, area.is_none());
    if area.is_some_and(|command| view.start > command) {
        view = crate::state::card::view(rows.len(), room, top, true);
    }
    let area = area.is_some();
    let count_of = |rows: &[R]| -> (usize, bool) {
        if area {
            return (rows.len().max(1), false);
        }
        let units: BTreeSet<Unit> = rows.iter().filter_map(|row| row.borrow().unit).collect();
        let files = !units.is_empty() && units.iter().all(|unit| matches!(unit, Unit::Name(_)));
        (units.len().max(1), files)
    };
    let hidden = |rows: &[R]| {
        let (count, files) = count_of(rows);
        match files {
            true => format!("{} more file{}", grouped(count as u64), plural(count)),
            false => format!("{} more line{}", grouped(count as u64), plural(count)),
        }
    };
    let mut lines = Vec::with_capacity(room);
    if view.above {
        let words = format!("↑ {}", hidden(&rows[..view.start]));
        lines.push(Line::one(words, Tone::Quiet));
    }
    lines.extend(
        rows[view.start..view.end]
            .iter()
            .map(|row| row.borrow().line.clone()),
    );
    if view.below {
        let words = format!("↓ {}", hidden(&rows[view.end..]));
        lines.push(Line::one(words, Tone::Quiet));
    }
    // One row left has no row to spare for a mark, so the mark that more of the action follows
    // stands at the right end of the row drawn, in the short form that fits beside the whole row.
    // A row that leaves no room for even the shortest mark draws none, and the guard refuses.
    let mut told = room;
    let below = &rows[view.end..];
    let action_below = below
        .iter()
        .any(|row| matches!(row.borrow().unit, Some(Unit::Action(_))));
    if room < 2 && !below.is_empty() && action_below && !lines.is_empty() {
        let (count, _) = count_of(below);
        let count = grouped(count as u64);
        for words in [format!("↓ {count} more"), format!("↓ {count}")] {
            let last = lines.last_mut().expect("a row was drawn");
            if last.width() + 1 + words.width() <= width {
                let pad = width - last.width() - words.width();
                last.push(" ".repeat(pad), Tone::Text);
                last.push(words, Tone::Quiet);
                view.below = true;
                told += 1;
                break;
            }
        }
    }
    // A name that goes on below opens the next page, since it only counts once it was seen whole.
    let split = rows.get(view.end).and_then(|row| row.borrow().name);
    let next = match split {
        Some(name) => (view.start + 1..view.end)
            .rev()
            .take_while(|at| rows[*at].borrow().name == Some(name))
            .last()
            .unwrap_or(view.end),
        None => view.end,
    };
    Window {
        lines,
        view,
        room: told,
        scroll: Scroll {
            view,
            next,
            of: rows.len(),
            moves: rows.len() > room,
        },
    }
}

fn plural(count: usize) -> &'static str {
    if count == 1 {
        ""
    } else {
        "s"
    }
}

/// The file names a window drew whole, the first and one past the last.
pub(super) fn names_drawn<R: Borrow<Row>>(rows: &[R], view: &View) -> Option<(usize, usize)> {
    let room = view.end - view.start;
    let mut drawn: Option<(usize, usize)> = None;
    let mut at = 0;
    while at < rows.len() {
        let Some(name) = rows[at].borrow().name else {
            at += 1;
            continue;
        };
        let of = rows[at..]
            .iter()
            .take_while(|row| Borrow::<Row>::borrow(*row).name == Some(name))
            .count();
        let end = at + of;
        let ends_here = end > view.start && end <= view.end;
        // A name taller than its room is read in pieces, and its last row ends it.
        if ends_here && (at >= view.start || of > room) {
            drawn = Some((drawn.map_or(name, |(first, _)| first), name + 1));
        }
        at = end;
    }
    drawn
}

/// The open card as the rows a frame draws, absent while none is open.
pub fn card_view(state: &State) -> Option<CardView> {
    let card = state.card.as_ref()?;
    if state.too_small() {
        return None;
    }
    let content = card_content(state)?;
    let top = state.overlay_view.top;
    let clock = clock_of(state);
    // A question or a permission on a conversation page stands in the screen in the place of the
    // input; every other sort and every other page keeps the card's own drawing.
    let mut open = if crate::layout::chat::question_screen_open(state) {
        draw_question_screen(
            card,
            &content,
            crate::layout::chat::question_screen_room(state),
            top,
            clock,
        )
    } else {
        // A question the screen declined takes the window: the page offers it no box, so the card
        // draws over the whole window and pages its question there.
        let mut room = room_of(state);
        if state.conversation()
            && card_holds_keys(state)
            && matches!(&card.facts().sort, Sort::Ask(_))
        {
            room.page = None;
        }
        draw_card(card, &content, room, top, clock)
    };
    let id = &state.overlay.as_ref()?.item_id;
    for button in open.buttons.iter_mut().filter(|button| button.live) {
        let is = |other: Option<&Button>| match (button.act, other) {
            (CardAct::Answer(number), Some(Button::Answer(of, at))) => of == id && *at == number,
            (CardAct::Tab(tab), Some(Button::Tab(of, at))) => of == id && *at == tab,
            (CardAct::Send, Some(Button::Send(of))) => of == id,
            (CardAct::Change, Some(Button::Change(of))) => of == id,
            _ => false,
        };
        let over = is(state.hover.as_ref());
        let armed = state.armed.as_ref().and_then(|armed| armed.button.as_ref());
        // Off the button the press does nothing any more, so it stops looking pressed there.
        let pressed = over && is(armed);
        (button.over, button.pressed) = (over, pressed);
    }
    Some(open)
}

/// The clock the card's times are read on.
fn clock_of(state: &State) -> Clock {
    Clock {
        now: state.now,
        offset: state.local_offset,
    }
}

/// The room of the open card: the window, and the page behind it where that holds a box.
fn room_of(state: &State) -> Room {
    let outer = chat_width(state).min(CARD_MAX_WIDTH);
    let boxed = state.size.cols >= QUESTION_PAGE_BELOW && page_holds_card(state) && outer > 4;
    Room {
        window_rows: usize::from(state.size.rows),
        window_text: usize::from(state.size.cols).saturating_sub(2),
        page: boxed.then(|| (chat_window_rows(state), outer - 4)),
        buttons: state.mouse,
    }
}

/// The first row `Enter Read on` shows. Ask for it before the key is handled, because the key can
/// open the file names, which are another text that starts at its own first row.
pub fn next_page(state: &State) -> usize {
    card_view(state).map_or(0, |view| view.scroll.next)
}

/// The cells one row of the operator's words has on the open card.
pub fn words_width(state: &State) -> usize {
    card_view(state).map_or(1, |view| Card::words_width(view.text))
}

/// The row the card of a skill opens on: the one whose description is still to be written. Zero
/// for every other card.
pub fn first_row(state: &State) -> usize {
    let (Some(card), Some(content)) = (state.card.as_ref(), card_content(state)) else {
        return 0;
    };
    let (Some(_), Shown::Skill { body, .. }) = (&content.unwritten, &content.shown) else {
        return 0;
    };
    let line = body.as_deref().and_then(|body| {
        shown::real_lines(body)
            .iter()
            .position(|line| line.contains(PLACEHOLDER))
    });
    let (Some(line), Some(view)) = (line, card_view(state)) else {
        return 0;
    };
    let (_, rows, _) = action_rows(card, &content, view.text);
    rows.iter()
        .position(|row| row.unit == Some(Unit::Action(line + 1)))
        .unwrap_or(0)
}

/// Draws a card into the room it may take. `top` is the first row of the text that scrolls.
pub fn draw_card(card: &Card, content: &Content, room: Room, top: usize, clock: Clock) -> CardView {
    settled(card, top, clock, |card, top| {
        one_frame(card, content, room, top, clock)
    })
}

/// Draws a card with `paint` as it stands once this frame was seen: with what the frame reads and
/// with each yes judged for this window.
pub(super) fn settled(
    card: &Card,
    top: usize,
    clock: Clock,
    paint: impl Fn(&Card, usize) -> CardView,
) -> CardView {
    let first = paint(card, top);
    // The last line speaks of what was read, and this very frame reads.
    let mut seen = card.clone();
    seen.drawn(&first.frame);
    seen.hold_shape(first.boxed);
    let fits = judge(&seen, &first, clock, &paint);
    seen.set_standing_fits(fits.standing);
    seen.set_yes_fits(fits.yes);
    if fits.lets_go {
        seen.let_go_yes();
    }
    let mut view = paint(&seen, top);
    view.frame.turn = card.turn();
    // What was refused is told to the card itself, so it then stands as this frame shows it.
    view.standing_fits = fits.standing;
    view.yes_fits = fits.yes;
    view.lets_go = fits.lets_go;
    view
}

/// What a window can show of each yes.
struct Fits {
    yes: bool,
    standing: bool,
    /// The yes chosen now cannot be shown as chosen.
    lets_go: bool,
}

/// Judges each yes by the frame that would show it chosen, never by the frame that stands now. So a
/// yes is offered only where choosing it can be drawn, and the verdict of a window does not change
/// from one frame to the next.
fn judge(
    card: &Card,
    first: &CardView,
    clock: Clock,
    paint: &impl Fn(&Card, usize) -> CardView,
) -> Fits {
    let kept = |(yes, standing)| Fits {
        yes,
        standing,
        lets_go: false,
    };
    // The Send screen says itself whether it lists every answer.
    if card.on_review() {
        return kept((first.yes_fits, first.standing_fits));
    }
    // An answer on its way and a card that takes none keep what they were told.
    if !card.offers_yes() {
        return kept(card.fits());
    }
    let offered = card.as_offered();
    let open = paint(&offered, 0);
    if card.never_yes() {
        return kept((open.yes_fits, open.standing_fits));
    }
    // Choosing a yes brings a hidden command back, so the frame from there counts too.
    let shows = |card: &Card| {
        let good = |view: &CardView| view.yes_fits && view.frame.choice == Some(card.choice());
        let view = paint(card, 0);
        good(&view) || view.command_at.is_some_and(|at| good(&paint(card, at)))
    };
    let standing = open.standing_fits
        && offered
            .clone()
            .with_widest_end(clock)
            .with_chosen(Answer::Standing)
            .is_some_and(|card| shows(&card));
    let mut plain = offered;
    plain.set_standing_fits(standing);
    let yes = open.yes_fits
        && plain
            .with_chosen(Answer::Yes)
            .is_none_or(|card| shows(&card));
    let lets_go = match card.chosen() {
        Some(answer @ (Answer::Yes | Answer::Standing)) => {
            // A part is unread under a chosen yes only where the window changed while the answer
            // was out. The yes could not go, so it is let go and the card reads on.
            !yes || answer == Answer::Standing && !standing
                || card.unread().is_some()
                || !shows(card)
        }
        _ => false,
    };
    Fits {
        yes,
        standing,
        lets_go,
    }
}

/// Tells the card what it showed once `drawn` stands on the screen.
///
/// The frame drew the card with its room for the answer with the permission already known, so that
/// is told first and the frame counts for the card after it.
pub fn saw(card: &mut Card, mut drawn: CardView) {
    if drawn.frame.turn != card.turn() {
        return;
    }
    card.set_standing_fits(drawn.standing_fits);
    card.set_yes_fits(drawn.yes_fits);
    if drawn.lets_go {
        card.let_go_yes();
    }
    drawn.frame.turn = card.turn();
    card.drawn(&drawn.frame);
    card.hold_shape(drawn.boxed);
}

fn one_frame(card: &Card, content: &Content, room: Room, top: usize, clock: Clock) -> CardView {
    let deadline = card.deadline(clock.now);
    let until = deadline.as_ref().map(|deadline| deadline.text.as_str());
    let measure = |width: usize| Parts::measure(card, content, width, clock, false);
    // The shape holds the tallest state, so opening the names later moves no answer.
    let tallest = |parts: &Parts, width: usize| {
        let mut body = parts.body(Mode::Folded, 0, until, width);
        body.evidence = parts.action.len() + parts.names_wanted();
        if parts.action.is_empty() && !parts.change.names.is_empty() {
            body.labels -= parts.fold.len();
        }
        body
    };
    let boxed = room.page.and_then(|(_, width)| {
        let parts = measure(width);
        let shape = card.shape(tallest(&parts, width), room);
        shape.boxed.then_some((parts, shape))
    });
    let (parts, shape) = boxed.unwrap_or_else(|| {
        let parts = measure(room.window_text);
        let body = tallest(&parts, room.window_text);
        (parts, card.shape(body, Room { page: None, ..room }))
    });
    let width = shape.text;

    let has_both = parts.action_label.is_some() && !parts.change.names.is_empty();
    let unread = matches!(card.unread(), Some(Part::Question | Part::Action));
    let mut mode = match card.is_opened() {
        true => Mode::Flow,
        false if has_both && (card.is_change_folded() || unread) => Mode::Folded,
        false if has_both => Mode::Split,
        false => Mode::Plain,
    };
    let mut flow = parts.flow(card.is_opened(), width);
    // Without names of its own a change that waits in one row still stands in that row.
    let waits = !has_both
        && !card.is_opened()
        && !parts.change.names.is_empty()
        && !parts.fold.is_empty()
        && card.change_row().is_some();
    if waits {
        mode = Mode::Folded;
    }
    let mut plan = card.plan(parts.body(mode, flow.len(), until, width), &shape, clock);
    // Where all parts share one area, or a command and the names have no room for two, the names
    // stand in the one text. A folded row there would count as read with no name on the screen.
    let crowded = plan.area.is_some() || mode == Mode::Split && plan.evidence < SPLIT_FROM;
    if crowded && mode != Mode::Flow {
        mode = Mode::Flow;
        flow = parts.flow(false, width);
        plan = card.plan(parts.body(mode, flow.len(), until, width), &shape, clock);
    }
    // The Send screen draws every answer whole under who asks, so it takes no rows from a plan
    // that was made for one question.
    if card.on_review() {
        plan.area = None;
        plan.words = 0;
        plan.gap = 0;
    }
    let mut painter = Painter {
        card,
        replies: &content.replies,
        parts: &parts,
        flow: &flow,
        plan: &plan,
        mode,
        width,
        top,
        clock,
        boxed: shape.boxed,
        rows: shape.rows,
        buttons: room.buttons,
        cut: false,
        deadline_in_title: plan.deadline_in_title,
    };
    if let (Some(area), Some(until), false) = (plan.area, until, plan.deadline_in_title) {
        // Among the rows of one area the expiry scrolls away with the head.
        let label = usize::from(parts.action_label.is_some() || parts.change_label.is_some());
        let rows = painter.parts.who.len()
            + parts.question.len()
            + usize::from(parts.tab_row)
            + label
            + flow.len()
            + parts.notes.len()
            + parts.place.len();
        painter.deadline_in_title = rows > area || !parts.beside(until, width);
    }
    let view = painter.paint();
    if !card.on_review() || view.frame.choice.is_some() {
        return view;
    }
    // Some answer was cut off, so nothing sends and the card says why above the answers.
    painter.cut = true;
    painter.paint()
}

/// What the text that scrolls shows of the action a yes is for: the command and the fields beside
/// it.
#[derive(Default)]
pub(super) struct Sight {
    /// The window can neither hold the whole action nor say in a row that there is more of it.
    pub(super) no_yes: bool,
    /// This frame shows no row of the command, or hides rows of the action on a side that no mark
    /// names, so a chosen yes waits.
    pub(super) unseen: bool,
}

impl Sight {
    /// Takes the rows `view` draws in its room, where the action stands in the rows `action` and
    /// opens with `command` rows of the command.
    pub(super) fn look(&mut self, view: &View, room: usize, action: Range<usize>, command: usize) {
        if action.is_empty() {
            return;
        }
        let command = action.start..action.start + command.min(action.len());
        let shown = command.is_empty() || view.start < command.end && command.start < view.end;
        let marked =
            (view.start <= action.start || view.above) && (view.end >= action.end || view.below);
        self.unseen |= !(shown && marked);
        // A window of one row draws no mark, so only the whole action will do.
        self.no_yes |= room < 2 && action.len() > room;
    }
}

/// The first `room` rows of a text. The last of them ends in an ellipsis when the text goes on.
fn cut_rows(mut rows: Vec<Line>, room: usize, width: usize) -> Vec<Line> {
    if rows.len() <= room {
        return rows;
    }
    let next = rows.split_off(room).into_iter().next();
    if let (Some(last), Some(next)) = (rows.last_mut(), next) {
        let tone = last.runs.last().map_or(Tone::Text, |run| run.tone);
        let mut whole = std::mem::take(last).and(" ", tone);
        whole.runs.extend(next.runs);
        // The blanks behind it tell `fit` that the text goes on.
        *last = whole.and(" ".repeat(width), tone).fit(width);
    }
    rows
}

/// What one frame is painted from.
struct Painter<'a> {
    card: &'a Card,
    replies: &'a [String],
    parts: &'a Parts,
    flow: &'a [Cow<'a, Row>],
    plan: &'a Plan,
    mode: Mode,
    width: usize,
    top: usize,
    clock: Clock,
    boxed: bool,
    rows: usize,
    buttons: bool,
    /// The Send screen lost rows to the window, so it cannot send.
    cut: bool,
    /// The expiry stands in the title and not among the rows.
    deadline_in_title: bool,
}

impl Painter<'_> {
    fn paint(&self) -> CardView {
        let (card, parts, plan, width) = (self.card, self.parts, self.plan, self.width);
        let mut lines: Vec<Line> = Vec::new();
        let mut drawn: Vec<Drawn> = Vec::new();
        let mut scroll = Scroll::default();
        let mut command_at = None;
        let mut sight = Sight::default();
        // A command and a change in one text.
        let both = parts.action_label.is_some() && parts.change_label.is_some();
        let deadline = card.deadline(self.clock.now);
        let deadline = deadline.as_ref().filter(|_| !self.deadline_in_title);
        let ink = |last_hour| if last_hour { Tone::Stale } else { Tone::Faint };

        let mut head = parts.who.clone();
        if let Some(deadline) = deadline {
            if parts.beside(&deadline.text, width) {
                let pad = width - head[0].width() - deadline.text.width();
                head[0].push(" ".repeat(pad), Tone::Text);
                head[0].push(deadline.text.clone(), ink(deadline.last_hour));
            } else if plan.area.is_none() {
                head.insert(0, Line::one(deadline.text.clone(), ink(deadline.last_hour)));
            }
        }
        // The Send screen reads each answer back, so no question stands over them.
        if !card.on_review() {
            head.extend(parts.question.iter().cloned());
        }
        // The tab row stands first on a batch card, over who asks.
        let mut tab_buttons: Vec<CardButton> = Vec::new();
        if parts.tab_row {
            let (tabline, spans) = tab_line(card, width);
            if self.buttons {
                for (at, from, to) in spans {
                    tab_buttons.push(CardButton {
                        act: CardAct::Tab(at),
                        rows: (0, 1),
                        cells: (self.edge() + from, self.edge() + to),
                        live: true,
                        chosen: card.tabs().get(at).is_some_and(|stop| stop.current),
                        over: false,
                        pressed: false,
                    });
                }
            }
            head.insert(0, tabline);
        }

        if card.on_review() {
            lines.extend(head);
        } else if let Some(room) = plan.area {
            let heading = |line: Line| {
                Cow::Owned(Row {
                    line,
                    ..Row::default()
                })
            };
            let label_at = head.len();
            let mut rows: Vec<Cow<Row>> = head.into_iter().map(heading).collect();
            let label = parts.action_label.as_ref().or(parts.change_label.as_ref());
            rows.extend(label.map(|label| heading(dashed(label, width))));
            rows.extend(self.flow.iter().map(|row| Cow::Borrowed(row.as_ref())));
            rows.extend(parts.notes.iter().cloned().map(heading));
            // Once everything was read the place stands under the text and no longer scrolls with
            // it, so no yes stands over a frame without it. An area that cannot hold the place and
            // the command or a way to it takes no yes.
            let spare = room.saturating_sub(parts.place.len());
            sight.no_yes = spare == 0 || spare < 2 && parts.command > spare;
            let pinned = spare > 0 && card.unread().is_none();
            if !pinned {
                rows.extend(parts.place.iter().cloned().map(heading));
            }
            let room = if pinned { spare } else { room };
            // In one row the label would hide the command it names.
            let command = label_at + usize::from(room < 3);
            let window = window(&rows, room, self.top, Some(label_at + 1), width);
            if pinned {
                let action = label_at + 1..label_at + 1 + parts.action.len();
                sight.look(&window.view, window.room, action, parts.command);
            }
            // The tab row stands first among these rows, so it is drawn only while the window
            // starts at it. Scrolled past, no tab button may stay live over another row.
            match (window.view.start == 0).then_some(usize::from(window.view.above)) {
                Some(at) => {
                    for button in &mut tab_buttons {
                        button.rows = (at, at + 1);
                    }
                }
                None => tab_buttons.clear(),
            }
            let end = label_at + 1 + parts.command;
            let hidden = window.view.end <= label_at + 1 || window.view.start >= end;
            command_at =
                (parts.action_label.is_some() && (hidden || sight.unseen)).then_some(command);
            lines.extend(window.lines);
            if pinned {
                lines.extend(parts.place.iter().cloned());
            }
            // A pinned place stays counted as the end of the text, so what was read of it does
            // not depend on where its rows stand.
            let under = if pinned { parts.place.len() } else { 0 };
            let at_end = window.view.end == rows.len();
            drawn.push(Drawn {
                part: Part::All,
                width,
                of: rows.len() + under,
                start: window.view.start,
                end: window.view.end + if at_end { under } else { 0 },
            });
            scroll = window.scroll;
        } else {
            drawn.push(Drawn {
                part: Part::Question,
                width,
                of: head.len(),
                start: 0,
                end: head.len(),
            });
            lines.extend(head);
            scroll = self
                .evidence(&mut lines, &mut drawn, &mut sight)
                .unwrap_or(scroll);
            // Beside the names the command has rows of its own, which never scroll.
            let scrolls = parts.action_label.is_some() && self.mode != Mode::Split;
            if scrolls && (scroll.view.start >= parts.command || sight.unseen) {
                command_at = Some(0);
            }
            // The file names behind the folded row are the next text once the action was read.
            let names_next = card.unread() == Some(Part::Change) || scroll.view.end >= scroll.of;
            if self.mode == Mode::Folded && names_next {
                scroll.next = 0;
            }
            if plan.lower_rule {
                lines.push(Line::one("╌".repeat(width), Tone::Dash));
            }
            if parts.warns {
                drawn.push(Drawn {
                    part: Part::Warning,
                    width,
                    of: parts.notes.len(),
                    start: 0,
                    end: parts.notes.len(),
                });
            }
            lines.extend(parts.notes.iter().chain(&parts.place).cloned());
        }
        if plan.blank {
            lines.push(Line::default());
        }
        let (answers, whole, extras) = self.answers(&mut lines);
        let words = self.words(&mut lines);
        let mut view = self.finish(
            lines,
            (answers, whole, extras, tab_buttons),
            words,
            drawn,
            scroll,
        );
        view.yes_fits &= !sight.no_yes;
        let approves = matches!(card.chosen(), Some(Answer::Yes | Answer::Standing));
        if approves && (sight.unseen || !view.yes_fits) {
            view.frame.choice = None;
        }
        view.command_at = command_at;
        // One past the rule that labels the change, which then stands over the names itself.
        view.names_at = (both && self.mode == Mode::Flow && plan.area.is_none())
            .then_some(parts.action.len() + 1);
        view
    }

    /// The rows between the dashed rules, their labels among them.
    fn evidence(
        &self,
        lines: &mut Vec<Line>,
        drawn: &mut Vec<Drawn>,
        sight: &mut Sight,
    ) -> Option<Scroll> {
        let (parts, width, room) = (self.parts, self.width, self.plan.evidence);
        let action_drawn = |view: &View| Drawn {
            part: Part::Action,
            width,
            of: parts.action.len(),
            start: view.start.min(parts.action.len()),
            end: view.end.min(parts.action.len()),
        };
        let names = |(start, end)| Drawn {
            part: Part::Change,
            width: 0,
            // A row that says why there are no names is read when it was drawn.
            of: if parts.no_names {
                1
            } else {
                parts.file_count()
            },
            start,
            end,
        };
        if self.mode == Mode::Flow {
            // The change has a rule of its own in the text. Once it comes first, no row of the command
            // is left, so the label over the text names the change and that rule is passed over.
            let both = parts.action_label.is_some() && parts.change_label.is_some();
            let rule = parts.action.len();
            let top = self.top + usize::from(both && self.top == rule);
            let mut window = window(self.flow, room, top, None, width);
            sight.look(
                &window.view,
                window.room,
                0..parts.action.len(),
                parts.command,
            );
            // A text that ends here starts no lower, and the row of the rule stays free.
            if both && window.view.start == rule {
                window.lines.remove(usize::from(window.view.above));
                window.lines.push(Line::default());
            }
            let label = match (&parts.action_label, &parts.change_label) {
                (Some(_), Some(change)) if window.view.start >= rule => change,
                (Some(action), _) => action,
                (None, change) => change.as_ref()?,
            };
            lines.push(dashed(label, width));
            if window.view.start < parts.action.len() {
                drawn.push(action_drawn(&window.view));
            }
            drawn.extend(names_drawn(self.flow, &window.view).map(names));
            lines.extend(window.lines);
            return Some(window.scroll);
        }
        let mut scroll = None;
        let mut left = room;
        if let Some(label) = &parts.action_label {
            lines.push(dashed(label, width));
            let split = self.mode == Mode::Split;
            let room = match split {
                true => {
                    let least = room.saturating_sub(parts.action.len()).max(2);
                    room - parts.names_wanted().min(least)
                }
                false => room,
            };
            left -= room;
            let top = if split { 0 } else { self.top };
            let window = window(&parts.action, room, top, None, width);
            sight.look(
                &window.view,
                window.room,
                0..parts.action.len(),
                parts.command,
            );
            drawn.push(action_drawn(&window.view));
            lines.extend(window.lines);
            scroll = Some(window.scroll).filter(|_| !split);
        }
        let Some(label) = &parts.change_label else {
            return scroll;
        };
        lines.push(dashed(label, width));
        if self.mode == Mode::Folded || parts.change.names.is_empty() {
            lines.extend(parts.fold.iter().cloned());
            if parts.no_names {
                drawn.push(Drawn {
                    part: Part::Change,
                    width: 0,
                    of: 1,
                    start: 0,
                    end: 1,
                });
            }
            return scroll;
        }
        let window = window(&parts.change.names, left, self.top, None, width);
        drawn.extend(names_drawn(&parts.change.names, &window.view).map(names));
        let spare = left.saturating_sub(window.lines.len());
        lines.extend(window.lines);
        if parts.action_label.is_none() && parts.change.patch_lines > 0 && spare > 0 {
            let whole = parts.tail_rows() <= spare;
            if whole {
                lines.extend(parts.change.tail.iter().cloned());
            }
            let hidden = parts.hidden_lines(whole);
            if hidden > 0 {
                let words = format!("{} more line{}", grouped(hidden as u64), plural(hidden));
                lines.push(folded(&words));
            }
        }
        Some(window.scroll)
    }

    /// The answers with the rows of each, and whether the chosen one stands whole. The review
    /// tab draws its rows and submit line here instead, with their buttons among the extras.
    fn answers(
        &self,
        lines: &mut Vec<Line>,
    ) -> (Vec<(usize, usize, usize)>, bool, Vec<CardButton>) {
        if self.card.on_review() {
            return self.review_answers(lines);
        }
        let chosen = self.card.chosen_number();
        let highlighted = self.card.highlighted_number();
        let mut places = Vec::new();
        let mut whole = true;
        for (row, room) in self.card.rows(self.clock).iter().zip(&self.plan.answers) {
            let is_chosen = chosen == Some(row.number);
            // The arrows move the mark over the answers before Enter chooses one.
            let marked = is_chosen || highlighted == Some(row.number);
            let tone = match (marked, row.gate) {
                (true, _) => Tone::Strong,
                (false, Gate::Open) if !self.card.is_closed() => Tone::Quiet,
                (false, _) => Tone::Faint,
            };
            let indent = ANSWER_MARK + row.number.to_string().len() + 2;
            let width = self.width.saturating_sub(indent).max(1);
            let marks = (is_chosen && row.answer == Answer::Standing && !self.card.is_closed())
                .then_some(('‹', '›'));
            let mut texts: Vec<Line> = match row.answer {
                // A reply goes back in the bot's own characters, but it is drawn with each of them
                // named.
                Answer::Reply(at) => shown::rows(
                    self.replies.get(at).map_or("", String::as_str),
                    Role::Prose,
                    width,
                )
                .iter()
                .map(|row| Line::default().pieces(&row.pieces, tone))
                .collect(),
                _ => {
                    let rows = row.label.rows(width, marks);
                    let split = |text: String| match marks {
                        Some(marks) => value_marks(&text, marks, tone),
                        None => Line::one(text, tone),
                    };
                    rows.into_iter().map(split).collect()
                }
            };
            // A description stands under its reply, indented and quiet, as the plan rows
            // counted it.
            if let Answer::Reply(at) = row.answer {
                if let Some(Some(description)) = self
                    .card
                    .current_ask()
                    .and_then(|ask| ask.descriptions.get(at))
                {
                    let room_desc = width.saturating_sub(2).max(1);
                    for row_text in wrap_words(description, room_desc) {
                        texts.push(Line::one(format!("  {row_text}"), Tone::Quiet));
                    }
                }
            }
            let start = lines.len();
            if texts.len() > *room {
                whole &= !is_chosen;
                texts = cut_rows(texts, *room, width);
            }
            for at in 0..*room {
                let lead = match at {
                    0 => format!("{} {}  ", if marked { "❯" } else { " " }, row.number),
                    _ => " ".repeat(indent),
                };
                let mut line = Line::one(lead, tone);
                if let Some(text) = texts.get(at) {
                    line.runs.extend(text.runs.iter().cloned());
                }
                lines.push(line);
            }
            places.push((row.number, start, lines.len()));
        }
        (places, whole, Vec::new())
    }

    /// The review rows of a batch drawn in place of the answers: every answer whole, then the
    /// submit line. A click on the rows of an answer opens its question again.
    fn review_answers(
        &self,
        lines: &mut Vec<Line>,
    ) -> (Vec<(usize, usize, usize)>, bool, Vec<CardButton>) {
        let mut extras = Vec::new();
        // An ended card takes no answers, so its submit never looks live.
        let complete = self.card.batch_complete() && self.card.takes_answers() && !self.cut;
        if self.cut {
            let words = "Make the window larger to read every answer and send.";
            lines.extend(
                wrap_words(words, self.width.max(1))
                    .into_iter()
                    .map(|row| Line::one(row, Tone::Stale)),
            );
        }
        for (at, row) in self.card.review_rows().iter().enumerate() {
            let start = lines.len();
            let tone = if row.answered {
                Tone::Text
            } else {
                Tone::Stale
            };
            let mut words = format!("Question {}: ", at + 1);
            if let Some(number) = row.number {
                words.push_str(&format!("{number}. "));
            }
            words.push_str(&plain(&row.label, Role::Prose));
            if let Some(note) = &row.note {
                words.push_str(&format!(" (note: “{}”)", plain(note, Role::Prose)));
            }
            let wrapped = wrap_words(&words, self.width.saturating_sub(4).max(1));
            for (n, words) in wrapped.into_iter().enumerate() {
                let lead = if n == 0 { "  " } else { "    " };
                lines.push(Line::one(lead, tone).and(words, tone));
            }
            if self.buttons {
                extras.push(CardButton {
                    act: CardAct::Tab(at),
                    rows: (start, lines.len()),
                    cells: (self.edge() + 1, self.edge() + self.width + 1),
                    live: true,
                    chosen: false,
                    over: false,
                    pressed: false,
                });
            }
        }
        let start = lines.len();
        let label = "Send answers";
        let tone = if complete { Tone::Strong } else { Tone::Faint };
        lines.push(Line::one("  ", tone).and(label, tone));
        if self.buttons {
            // Only the words that name sending send.
            extras.push(CardButton {
                act: CardAct::Send,
                rows: (start, start + 1),
                cells: (self.edge() + 2, self.edge() + 2 + label.width()),
                live: complete,
                chosen: false,
                over: false,
                pressed: false,
            });
        }
        (Vec::new(), true, extras)
    }

    /// The line for the operator's words. Gives the rows it took and the caret in them.
    fn words(&self, lines: &mut Vec<Line>) -> (usize, Option<(usize, usize)>) {
        let (card, room) = (self.card, self.plan.words);
        // While the note editor stands open this line holds the note, never the stale words.
        let text = if card.editing_note() {
            card.active_words()
        } else {
            card.words()
        };
        let caret_at = if card.editing_note() {
            card.active_caret()
        } else {
            card.caret()
        };
        // A card that is over keeps the words that were typed and offers no line for new ones.
        if room == 0 || card.is_over() && text.is_empty() {
            return (0, None);
        }
        let width = Card::words_width(self.width);
        let rows = wrap_draft(text, width);
        let (at, column) = draft_caret(text, width, caret_at);
        let first = (at + 1)
            .saturating_sub(room)
            .min(rows.len().saturating_sub(room));
        for index in 0..room {
            let mut line = Line::one(" ".repeat(5), Tone::Text);
            match first + index {
                0 => {
                    line.push(">", Tone::WordsMark);
                    line.push(" ", Tone::Text);
                }
                _ => line.push("  ", Tone::Text),
            }
            line.push(
                rows.get(first + index).map_or("", String::as_str),
                Tone::Text,
            );
            lines.push(line);
        }
        // Past the last cell of a full row the caret stays on that cell.
        let caret = (lines.len() - room + at - first, 7 + column.min(width - 1));
        (room, (!card.is_closed()).then_some(caret))
    }

    /// Puts the last line, the title and the edges around the rows.
    fn finish(
        &self,
        mut lines: Vec<Line>,
        (mut answers, whole, mut extras, mut tab_buttons): DrawnTargets,
        (words, caret): (usize, Option<(usize, usize)>),
        drawn: Vec<Drawn>,
        scroll: Scroll,
    ) -> CardView {
        let plan = self.plan;
        let whole_line = || self.last_line(self.card.last_line(self.clock));
        let last = match (plan.line, plan.line_rule) {
            (0, _) => Vec::new(),
            (_, true) => whole_line(),
            (rows, false) => {
                let mut last = whole_line();
                if last.len() > rows {
                    if let Some(short) = self.card.short_line(self.width) {
                        last = self.last_line(short);
                    }
                }
                cut_rows(last, rows, self.width)
            }
        };
        let last_whole = last.len() <= plan.line || plan.line == 0;
        let outer = if self.boxed {
            self.width + 4
        } else {
            self.width + 2
        };
        let framed = |line: Line| {
            let line = line.fit(self.width);
            let (left, right) = if self.boxed { ("│", "│") } else { ("", "") };
            let mut whole = Line::one(left, Tone::Border).and(" ", Tone::Text);
            whole.runs.extend(line.runs);
            whole.and(" ", Tone::Text).and(right, Tone::Border)
        };
        let gap = plan.gap + (plan.words - words);
        let rule = || Line::one("─".repeat(outer), Tone::Border);
        let mut rows = vec![self.title(outer)];
        let (foot, mut buttons) = match plan.buttons {
            true => self.foot_buttons(),
            false => (None, Vec::new()),
        };
        let foot_at;
        for place in &mut answers {
            place.1 += 1;
            place.2 += 1;
        }
        if self.boxed {
            // A card that is over has no answers, so the blank row that parts them is enough.
            let over = self.card.is_over() && words == 0;
            let above = usize::from(gap > 0 && !over);
            lines.extend(std::iter::repeat_n(Line::default(), above));
            lines.extend(last);
            let below = if over { 0 } else { gap - above };
            lines.extend(std::iter::repeat_n(Line::default(), below));
            lines.extend(foot);
            rows.extend(lines.into_iter().map(framed));
            foot_at = rows.len() - 1;
            let edge = format!("└{}┘", "─".repeat(outer - 2));
            rows.push(Line::one(edge, Tone::Border));
        } else {
            lines.extend(std::iter::repeat_n(Line::default(), gap));
            rows.extend(lines.into_iter().map(framed));
            if !last.is_empty() {
                if plan.line_rule {
                    rows.push(rule());
                }
                rows.extend(last.into_iter().map(framed));
            }
            rows.extend(foot.into_iter().map(framed));
            foot_at = rows.len() - 1;
            if plan.footer_rule {
                rows.push(rule());
            }
        }
        // The footer keeps a row of the window, and the header one where it stands.
        let most = match self.boxed {
            true => self.rows,
            false => self.rows.saturating_sub(1 + usize::from(plan.header)),
        };
        let fits = rows.len() <= most;
        rows.truncate(most);
        // A yes rests on rows that stand in the window. What scrolls among them is judged where
        // it is drawn.
        let yes_fits = if self.card.on_review() {
            !self.cut
        } else {
            !matches!(self.card.facts().sort, Sort::Ask(_)) || fits
        };
        // A no approves nothing, so it goes wherever the card draws, rows cut or not.
        let refuses = !self.card.on_review()
            && self.card.words().trim().is_empty()
            && matches!(self.card.chosen(), None | Some(Answer::No));
        for button in &mut buttons {
            button.rows = (foot_at, foot_at + 1);
        }
        let drawn_rows = rows.len();
        // Tab and review buttons stand over content rows, so the title row shifts them by one
        // as it shifts the answer places above.
        for button in extras.iter_mut().chain(tab_buttons.iter_mut()) {
            button.rows.0 += 1;
            button.rows.1 += 1;
        }
        let mut all = self.answer_buttons(&answers);
        all.extend(extras);
        all.extend(tab_buttons);
        all.append(&mut buttons);
        all.retain(|button| button.rows.1 <= drawn_rows);
        CardView {
            boxed: self.boxed,
            header: self.boxed || plan.header,
            lines: rows,
            width: outer,
            text: self.width,
            answers,
            buttons: all,
            scroll,
            command_at: None,
            names_at: None,
            // The title stands above, and the edge and a blank in front.
            caret: caret.map(|(row, cell)| (row + 1, cell + 1 + usize::from(self.boxed))),
            frame: Frame {
                turn: self.card.turn(),
                parts: drawn,
                scrolls: scroll.moves,
                choice: (refuses || whole && fits && last_whole && !self.cut)
                    .then(|| self.card.choice()),
            },
            standing_fits: plan.standing_fits,
            yes_fits,
            lets_go: false,
        }
    }

    /// The cell of a row the words of the card start on.
    fn edge(&self) -> usize {
        1 + usize::from(self.boxed)
    }

    /// The answers as buttons. The mark of the chosen one stands in front of its button, and the
    /// blank after the words belongs to it.
    fn answer_buttons(&self, answers: &[(usize, usize, usize)]) -> Vec<CardButton> {
        if !self.buttons {
            return Vec::new();
        }
        let numbers = self.card.numbers();
        let chosen = self.card.chosen_number();
        answers
            .iter()
            .map(|(number, start, end)| CardButton {
                act: CardAct::Answer(*number),
                rows: (*start, *end),
                cells: (self.edge() + 1, self.edge() + self.width + 1),
                live: numbers.contains(number),
                chosen: chosen == Some(*number),
                over: false,
                pressed: false,
            })
            .collect()
    }

    /// The row that sends the chosen answer or lets go of it, and its buttons without their row.
    fn foot_buttons(&self) -> (Option<Line>, Vec<CardButton>) {
        let live = !self.cut && matches!(self.card.enter(), Enter::Send(_) | Enter::ConfirmWords);
        let mut send = self.card.send_words();
        // The blank in front and two at each side of the words.
        if 1 + 4 + send.width() > self.width {
            send = "Send".to_string();
        }
        let mut line = Line::one(" ", Tone::Text);
        let mut buttons = Vec::new();
        let mut put = |line: &mut Line, words: &str, act, live| {
            let from = self.edge() + line.width();
            line.push(format!("  {words}  "), foot_tone(act, live));
            buttons.push(CardButton {
                act,
                rows: (0, 0),
                cells: (from, self.edge() + line.width()),
                live,
                chosen: false,
                over: false,
                pressed: false,
            });
        };
        put(&mut line, &send, CardAct::Send, live);
        let change = "Change";
        if self.card.esc() == Esc::Change && line.width() + 2 + 4 + change.len() <= self.width {
            line.push("  ", Tone::Text);
            put(&mut line, change, CardAct::Change, true);
        }
        (Some(line), buttons)
    }

    fn last_line(&self, line: LastLine) -> Vec<Line> {
        let mut rows: Vec<Line> = Vec::new();
        for (at, row) in wrap_words(&line.text, self.width.max(1))
            .into_iter()
            .enumerate()
        {
            match row
                .strip_prefix("Not sent.")
                .filter(|_| at == 0 && line.not_sent)
            {
                Some(rest) => {
                    rows.push(Line::one("Not sent.", Tone::Error).and(rest, Tone::Quiet));
                }
                None => rows.push(Line::one(row, Tone::Quiet)),
            }
        }
        rows
    }

    /// The upper edge with the title in it.
    fn title(&self, outer: usize) -> Line {
        let title = self.card.title();
        let (open, close) = if self.boxed {
            ("┌", "┐")
        } else {
            ("─", "")
        };
        let mut line = Line::one(format!("{open}─ {}", title.word), Tone::Border);
        let deadline = self.card.deadline(self.clock.now);
        match (deadline, title.place) {
            (Some(deadline), _) if self.deadline_in_title => {
                let tone = if deadline.last_hour {
                    Tone::Stale
                } else {
                    Tone::Border
                };
                line.push(format!("  {}", deadline.short), tone);
            }
            (_, Some((at, of))) => line.push(format!("  {at} of {of}"), Tone::Border),
            _ => {}
        }
        line.push(" ", Tone::Border);
        let fill = outer.saturating_sub(line.width() + close.width());
        line.push(format!("{}{close}", "─".repeat(fill)), Tone::Border);
        line
    }
}

/// An answer whose value the arrows change, its two marks quiet beside the words.
pub(super) fn value_marks(text: &str, marks: (char, char), tone: Tone) -> Line {
    let mut line = Line::default();
    for piece in text.split_inclusive([marks.0, marks.1]) {
        match piece
            .chars()
            .last()
            .filter(|c| *c == marks.0 || *c == marks.1)
        {
            Some(mark) => {
                line.push(&piece[..piece.len() - mark.len_utf8()], tone);
                // The marks of a chosen answer keep its ink, beside an option they stay quiet.
                let ink = if tone == Tone::Picked {
                    tone
                } else {
                    Tone::Quiet
                };
                line.push(mark, ink);
            }
            None => line.push(piece, tone),
        }
    }
    line
}
