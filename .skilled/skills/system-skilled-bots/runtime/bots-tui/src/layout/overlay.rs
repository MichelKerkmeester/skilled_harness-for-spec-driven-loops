// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Overlay Layout
// ───────────────────────────────────────────────────────────────────

//! The answer panel's place and its text: the rows it docks to under the pane above it, the lines
//! it draws, the line range each list row and the grant confirm take, the line the cursor mark
//! belongs on and the window the view shows them through.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use unicode_width::UnicodeWidthStr;

use crate::layout::frame::docked_rect;
use crate::model::{parse_utc, InboxItem, ItemState};
use crate::state::{
    AnswerFrame, ListRow, Overlay, Part, Phase, QuestionFrame, QuestionSeen, Size, State,
};
use crate::style::metrics::PANEL_MARGIN;
use crate::text::age::{age_label, short_date};
use crate::text::wrap;
use crate::text::{clip, head_within, printable, tail_within};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The rows a docked panel's rule takes at the top of its rectangle.
const RULE_ROWS: u16 = 1;

/// The rows a docked panel leaves blank under its content, where the pane can spare them.
const GAP_ROWS: u16 = 1;

/// The main pane height from which a docked panel leaves its blank row under the content.
const GAP_FROM_ROWS: u16 = 20;

/// The main pane height below which a docked panel draws no rule row and no blank row, so the
/// words themselves keep every row a short screen has.
const BARE_BELOW_ROWS: u16 = 6;

/// The columns a docked panel gives up at each side, so its rule and its words stand one column in
/// from the pane's own edge.
const PANEL_INSET: u16 = PANEL_MARGIN / 2;

/// The columns a reply's number is indented by.
const REPLY_INDENT: usize = 2;

/// The columns between a reply's number and its label.
const REPLY_GAP: usize = 2;

/// The columns the typing mark takes in front of the line the operator types.
const TYPING_MARK: usize = 2;

/// The columns a question card's answer lines stand in from the page's text edge, under its head.
pub const CARD_INDENT: usize = 2;

/// Keep the question and its replies close together even on a wide page.
pub const CARD_MAX_WIDTH: usize = 64;

/// The rows under the question page's head from which its send line stands under a rule. A shorter
/// page gives that row to the words.
const PAGE_RULE_FROM: usize = 6;

/// The rows a question keeps over a list of answers that is itself too long for the card: two of
/// its lines and the count of the rest.
const QUESTION_KEEPS: usize = 3;

/// The rows for question and answers together from which the question keeps `QUESTION_KEEPS`.
const QUESTION_KEEPS_FROM: usize = 6;

/// The mark a list line cut to one row ends on.
const ELLIPSIS: &str = "\u{2026}";

/// The dot between two parts of one fact line, which a sentence writes as a word and not as a
/// glyph of the sheet.
const SEPARATOR: &str = "\u{b7}";

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// The role one run of a content line draws in.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Ink {
    /// The line's own words: the question, a reply's label.
    Word,
    /// The same words in the panel's bold, for the title line and the reply the keys would send.
    Strong,
    /// The quiet part beside the words: the facts, a reply's number, the status line.
    Quiet,
    /// The status of a refused answer, which keeps the role a refused panel line draws in.
    Failed,
    /// A card review heading.
    Review,
    /// A card hint or progress message.
    Muted,
}

/// One run of a content line, in the role the panel draws it in.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Run {
    /// The characters the run draws.
    pub text: String,
    /// The role the run draws in.
    pub ink: Ink,
}

/// One content line, as the runs the panel draws in order.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct ContentLine {
    /// The runs of the line, in draw order. A line with no run draws blank.
    pub runs: Vec<Run>,
}

impl ContentLine {
    /// One line drawn as a single run of one role.
    fn one(text: impl Into<String>, ink: Ink) -> Self {
        Self {
            runs: vec![Run {
                text: text.into(),
                ink,
            }],
        }
    }
}

/// The panel's content at one width and one main pane: its lines, what the question, each list row
/// and the grant confirm take on them, and the lines the view shows at once.
#[derive(Debug, Default)]
pub struct Content {
    /// Every content line, in draw order.
    pub lines: Vec<ContentLine>,
    /// The first line and one past the last line of the question, before the replies that answer it.
    pub question: (usize, usize),
    /// The first line and one past the last line of each list row, in row order. Empty while gone.
    pub rows: Vec<(usize, usize)>,
    /// The first line and one past the last line of the grant's confirming question, while open.
    pub confirm: Option<(usize, usize)>,
    /// The content lines the view shows at once, the marker row aside.
    pub room: usize,
    /// The columns the open card's words wrap to.
    pub width: usize,
    /// The question lines the open card draws, out of all the question takes.
    pub asked: Part,
    /// The answer the open card's keys act on, absent while the cursor rests on none.
    pub chosen: Option<Chosen>,
    /// The line that says how many question lines stand below the ones drawn, and that count.
    pub below: Option<(usize, usize)>,
    /// The line of the rule over the question page's send line.
    pub rule: Option<usize>,
    /// Whether part of the question, or of the answer the next `Enter` would send, is still unread
    /// once these lines are drawn, so that `Enter` reads on first.
    pub unread: bool,
}

/// The answer the open card's keys act on, as its content draws it.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Chosen {
    /// The answer's words: the reply, the typed line or the grant's confirming question.
    pub text: String,
    /// The first content line and one past the last one that draw it.
    pub lines: (usize, usize),
    /// Which of the answer's own lines those are.
    pub part: Part,
}

/// One entry of the open card's answer area, whole and cut to the one line it keeps while the
/// rows are short and the operator has not chosen it.
struct Entry {
    /// The entry's words, as `Chosen` names them.
    text: String,
    /// Every line of the entry.
    whole: Vec<ContentLine>,
    /// The entry on one line.
    short: ContentLine,
}

/// The prompt's content as drawn lines, with the line range each list row takes.
pub struct ListLayout {
    /// Every content line, in draw order.
    pub lines: Vec<ContentLine>,
    /// The content line that carries the cursor mark, if a row is selected.
    pub mark: Option<usize>,
    /// The first line and one past the last line of each list row, in row order. Empty while gone.
    pub rows: Vec<(usize, usize)>,
    /// The content lines the view shows at once.
    pub room: usize,
    /// The first line and one past the last line of the grant row's confirm question, while open.
    pub confirm: Option<(usize, usize)>,
    /// The first line and one past the last line of the question, before the replies that answer it.
    pub question: (usize, usize),
}

/// The main pane split by an open panel, with the content the panel draws in it.
struct Fit {
    /// The panel's own rectangle, one column in from each side of the pane.
    panel: Rect,
    /// The lines the panel draws, fitted to the rows the pane leaves it.
    content: Content,
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The rows a docked panel's rule takes at this main pane.
///
/// Under six rows the pane has no row to spare, so the words of the question keep them all.
pub fn rule_rows(main: Rect) -> u16 {
    match main.height < BARE_BELOW_ROWS {
        true => 0,
        false => RULE_ROWS,
    }
}

/// The rows a docked panel leaves blank under its content at this main pane.
fn gap_rows(main: Rect) -> u16 {
    match main.height >= GAP_FROM_ROWS {
        true => GAP_ROWS,
        false => 0,
    }
}

/// The rows a docked panel has for its content and for the marker row that pages it.
fn capacity(main: Rect) -> usize {
    usize::from(
        main.height
            .saturating_sub(rule_rows(main))
            .saturating_sub(gap_rows(main)),
    )
}

/// The main pane split by a panel that takes the bottom of it under one rule: the rectangle the
/// pane above keeps and the panel's own.
///
/// The panel is one rule row, then the content rows, then one blank row when the pane has twenty
/// rows to spend. Under six rows of main pane it draws no rule row and no blank row, so the words
/// keep the rows a short screen has. It never takes more than the whole pane, and content that
/// does not fit pages through its view.
pub fn dock(main: Rect, content_rows: u16) -> (Rect, Rect) {
    let height = content_rows
        .saturating_add(rule_rows(main))
        .saturating_add(gap_rows(main))
        .min(main.height);
    let kept = main.height.saturating_sub(height);
    let pane = Rect::new(main.x, main.y, main.width, kept);
    let panel = Rect::new(
        main.x.saturating_add(PANEL_INSET),
        main.y.saturating_add(kept),
        main.width.saturating_sub(PANEL_MARGIN),
        height,
    );
    (pane, panel)
}

/// The main pane split by the state's open panel, so the pane above and the panel agree on the
/// rows each of them draws.
///
/// With no panel open the pane keeps every row and the panel's rectangle is empty.
pub fn split(main: Rect, state: &State) -> (Rect, Rect) {
    let Some(overlay) = state.overlay.as_ref() else {
        return (main, Rect::new(main.x, main.bottom(), main.width, 0));
    };
    // A prompt answered on the page's card draws inside the timeline, so no panel docks.
    if state.overlay_view.on_card {
        return (main, Rect::new(main.x, main.bottom(), main.width, 0));
    }
    let row = rows_at(main, state, overlay, capacity(main));
    dock(main, row)
}

/// The content rows an open panel takes at one main pane.
fn rows_at(main: Rect, state: &State, overlay: &Overlay, capacity: usize) -> u16 {
    let width = usize::from(main.width.saturating_sub(PANEL_MARGIN));
    let content = content(state, overlay, width, capacity);
    u16::try_from(content.lines.len().min(capacity)).unwrap_or(u16::MAX)
}

/// The panel's rectangle and its content at one main pane.
fn fit(main: Rect, state: &State, overlay: &Overlay) -> Fit {
    let capacity = capacity(main);
    let width = usize::from(main.width.saturating_sub(PANEL_MARGIN));
    let content = content(state, overlay, width, capacity);
    let row = u16::try_from(content.lines.len().min(capacity)).unwrap_or(u16::MAX);
    Fit {
        panel: dock(main, row).1,
        content,
    }
}

/// The panel's content at one width, fitted to the rows a panel has for it.
///
/// The fit drops the title line first, because the words already say the shape the title names,
/// then the blank rows around the question, because only space is lost. Content that does not fit
/// even in its leanest shape pages through the view, and the marker row it draws takes one of the
/// rows the panel has.
pub fn content(state: &State, overlay: &Overlay, width: usize, capacity: usize) -> Content {
    content_with(state, overlay, width, capacity, true)
}

/// The panel's content with or without the status line it ends on.
///
/// The ask guard measures the question and the replies beside the notice it writes itself, so that
/// notice can never decide whether the ask counts as read. A build with no status line is also what
/// ends the loop a notice that measured the content would open.
fn content_with(
    state: &State,
    overlay: &Overlay,
    width: usize,
    capacity: usize,
    status: bool,
) -> Content {
    let shapes = [(true, true), (false, true), (false, false)];
    let mut leanest = Content::default();
    for (head, gaps) in shapes {
        leanest = build(state, overlay, width, head, gaps, status);
        if leanest.lines.len() <= capacity {
            return leanest;
        }
    }
    leanest.room = capacity.saturating_sub(1);
    leanest
}

/// The panel's content lines at one width, in the shape the fit asks for.
///
/// `head` draws the title line and the blank under it, `gaps` the blank rows around the question
/// and `status` the line the panel ends on.
fn build(
    state: &State,
    overlay: &Overlay,
    width: usize,
    head: bool,
    gaps: bool,
    status: bool,
) -> Content {
    let item = &overlay.item;
    let facts = facts(state, item);
    let question = printable(&item.question);
    let mut content = Content::default();
    if head {
        // The title names the shape the item asks in, and the facts that date it ride beside it.
        content
            .lines
            .extend(with_facts(title(overlay), &facts, width, Ink::Strong));
        content.lines.push(ContentLine::default());
        let start = content.lines.len();
        content.lines.extend(lines_of(&question, width, Ink::Word));
        content.question = (start, content.lines.len());
    } else {
        // The question carries the title's facts once the title line has gone, so the two parts a
        // reader needs first lead the panel together.
        let start = content.lines.len();
        content
            .lines
            .extend(with_facts(&question, &facts, width, Ink::Strong));
        content.question = (start, content.lines.len());
    }
    if gaps {
        content.lines.push(ContentLine::default());
    }
    if overlay.phase == Phase::Gone {
        // A gone item lists what it offered without digits, so no key reads a reply in the list.
        content
            .lines
            .extend(lines_of(&gone_options(overlay), width, Ink::Quiet));
    } else {
        content.rows = replies(state, overlay, width, &mut content.lines);
    }
    // The grant's words stand under the replies that offered it.
    if let Some(grant) = item.grants.as_ref() {
        content.lines.push(ContentLine::default());
        if let Some(ask) = grant_confirm_text(state, overlay) {
            let start = content.lines.len();
            content.lines.extend(lines_of(&ask, width, Ink::Word));
            content.confirm = Some((start, content.lines.len()));
        }
        let facts = format!(
            "{} {SEPARATOR} {}",
            printable(&grant.kind),
            rung_phrase(&grant.rung)
        );
        content.lines.extend(lines_of(&facts, width, Ink::Quiet));
    }
    // The command is the failure's next step, so it wraps instead of clipping at the panel's edge.
    if let Some(rerun) = overlay.rerun.as_deref() {
        content.lines.push(ContentLine::default());
        content
            .lines
            .extend(lines_of(&format!("Re-run: {rerun}"), width, Ink::Word));
    }
    // The status line says nothing while the answer is ready to send.
    if status {
        if let Some(line) = status_text(state, overlay) {
            content.lines.push(ContentLine::default());
            // A refused answer is the panel's one failure, so its own words keep the role the sheet
            // holds for a panel line that was refused.
            let ink = match overlay.phase {
                Phase::Refused(_) if grant_confirm_text(state, overlay).is_none() => Ink::Failed,
                _ => Ink::Quiet,
            };
            content.lines.extend(lines_of(&line, width, ink));
        }
    }
    // The typed line is the last content line, so the cursor and the typing scroll both land on it.
    if overlay.phase == Phase::Typing || !overlay.buffer.is_empty() {
        content.lines.push(ContentLine::default());
        let (value, _) = answer_value(&overlay.buffer, overlay.caret, width);
        content.lines.push(ContentLine::one(value, Ink::Word));
    }
    content.room = content.lines.len();
    content
}

/// The numbered replies, with the line range each of them takes.
fn replies(
    state: &State,
    overlay: &Overlay,
    width: usize,
    lines: &mut Vec<ContentLine>,
) -> Vec<(usize, usize)> {
    (0..crate::state::list_rows(overlay).len())
        .map(|index| {
            let start = lines.len();
            lines.extend(reply_lines(state, overlay, index, width, false));
            (start, lines.len())
        })
        .collect()
}

/// The words of one numbered reply.
fn reply_label(state: &State, overlay: &Overlay, row: ListRow) -> String {
    if state.overlay_view.on_card && row == ListRow::Type {
        return "Type an answer".to_string();
    }
    let bot = crate::state::bot_name_with_id(state, &overlay.item.bot_id);
    crate::state::row_label(
        overlay,
        row,
        &bot,
        state.overlay_view.bypass_hours(),
        state.now,
        state.local_offset,
    )
}

/// The lines of the numbered reply at `index`, or the one line it is cut to when `short`.
fn reply_lines(
    state: &State,
    overlay: &Overlay,
    index: usize,
    width: usize,
    short: bool,
) -> Vec<ContentLine> {
    let list = crate::state::list_rows(overlay);
    let number = list.len().to_string().len();
    let indent = REPLY_INDENT + number + REPLY_GAP;
    let budget = width.saturating_sub(indent).max(1);
    let card = state.overlay_view.on_card;
    let label = reply_label(state, overlay, list[index]);
    // The reply the keys would send draws bold, and the panel puts the mark in the columns its
    // number is indented by.
    let ink = match state.overlay_view.cursor {
        Some(chosen) if chosen == index => Ink::Strong,
        _ if card => Ink::Quiet,
        _ => Ink::Word,
    };
    let pieces = match short {
        true => vec![clip(&label, budget, ELLIPSIS)],
        false => wrap(&label, budget),
    };
    pieces
        .into_iter()
        .enumerate()
        .map(|(at, piece)| {
            let mut runs = Vec::with_capacity(3);
            if at == 0 {
                runs.push(Run {
                    text: " ".repeat(REPLY_INDENT),
                    ink: Ink::Word,
                });
                runs.push(Run {
                    text: if card {
                        format!("{:>number$}  ", index + 1)
                    } else {
                        format!("{:>number$}. ", index + 1)
                    },
                    ink: Ink::Quiet,
                });
            } else {
                runs.push(Run {
                    text: " ".repeat(indent),
                    ink,
                });
            }
            runs.push(Run { text: piece, ink });
            ContentLine { runs }
        })
        .collect()
}

/// One line of the panel's words, wrapped at the panel's width.
fn lines_of(text: &str, width: usize, ink: Ink) -> Vec<ContentLine> {
    wrap(text, width)
        .into_iter()
        .map(|piece| ContentLine::one(piece, ink))
        .collect()
}

/// The words of a line and the facts that date them, on one line where the panel holds both.
///
/// A panel too narrow for the facts drops them rather than spend on them the rows its words need,
/// which is what the floor frame shows.
fn with_facts(words: &str, facts: &str, width: usize, ink: Ink) -> Vec<ContentLine> {
    let mut lines = lines_of(words, width, ink);
    let both = UnicodeWidthStr::width(words) + REPLY_INDENT + UnicodeWidthStr::width(facts);
    if both <= width {
        if let Some(last) = lines.last_mut() {
            last.runs.push(Run {
                text: format!("{}{facts}", " ".repeat(REPLY_INDENT)),
                ink: Ink::Quiet,
            });
        }
    }
    lines
}

/// The word the panel's first line opens with: the permission a decision asks for, or the
/// question any other item asks.
fn title(overlay: &Overlay) -> &'static str {
    // An item that offers replies asks a question, and one that offers none asks a permission.
    match overlay.options.is_empty() {
        true => "Permission needed",
        false => "Question",
    }
}

/// Why a withdrawn item can no longer be answered, in the words a reader meets it as.
pub fn withdrawn_cause_words(cause: Option<&str>) -> String {
    match cause {
        Some("bot-removed") => "bot removed".to_string(),
        Some("bot-disabled") => "bot disabled".to_string(),
        Some("approval-changed") => "approval changed".to_string(),
        Some(other) => printable(other),
        None => "withdrawn".to_string(),
    }
}

/// The item's facts: the bot and the age of the timestamp that matters, with the state word only
/// where the state is not open.
fn facts(state: &State, item: &InboxItem) -> String {
    // An expired item dates itself by the moment it stopped being answerable.
    let at = match item.state {
        ItemState::Expired => &item.expires_at,
        _ => &item.at,
    };
    let age = match parse_utc(at) {
        Some(at) => age_label(state.now, at),
        None => "?".to_string(),
    };
    let mut parts = vec![
        printable(&crate::state::bot_name_with_id(state, &item.bot_id)),
        age,
    ];
    if item.state == ItemState::Withdrawn {
        parts.push(format!(
            "Withdrawn {SEPARATOR} {}",
            withdrawn_cause_words(item.withdrawn_cause.as_deref())
        ));
    } else if item.state != ItemState::Open {
        parts.push(printable(item.state.as_str()));
    }
    parts.join(&format!(" {SEPARATOR} "))
}

/// The reason a grant's rung names, in the words a reader meets it as.
fn rung_phrase(rung: &str) -> String {
    match rung {
        "kind" => "asks because of its kind".to_string(),
        "rule" => "asks because of a rule".to_string(),
        "auto-review" => "asks after an auto-review".to_string(),
        "extra-vigilant" => "asks because it is extra vigilant".to_string(),
        "bot" => "asks because its bot always asks".to_string(),
        other => printable(other),
    }
}

/// The gone panel's list of the replies the item offered, or the word none.
fn gone_options(overlay: &Overlay) -> String {
    if overlay.options.is_empty() {
        return "none".to_string();
    }
    let joined: Vec<String> = overlay
        .options
        .iter()
        .map(|option| printable(option))
        .collect();
    joined.join(", ")
}

/// Whether the view shows the last line of the question, which is the ask the panel opened for.
///
/// An idle panel is measured without its status line, so the notice the ask guard writes can never
/// decide whether the ask counts as read. Any other phase draws a status line of its own, such as a
/// refusal's, which pages the panel sooner, so the measure counts it as the panel draws it.
pub fn ask_shown(state: &State, overlay: &Overlay) -> bool {
    let main = docked_rect(state);
    let width = usize::from(main.width.saturating_sub(PANEL_MARGIN));
    let status = overlay.phase != Phase::Idle;
    let content = content_with(state, overlay, width, capacity(main), status);
    let room = content.room;
    if room == 0 {
        // A panel with no row left for its words shows no line of the question.
        return false;
    }
    let max_top = content.lines.len().saturating_sub(room);
    let top = state.overlay_view.top.min(max_top);
    let (_, end) = content.question;
    // The range ends one past the question's last line, so that line is in the view when the end
    // stands past the top row and no further than the last row the view draws.
    end > top && end <= top.saturating_add(room)
}

/// The status line the panel draws, or nothing while it has no more to say than ready.
pub fn status_text(state: &State, overlay: &Overlay) -> Option<String> {
    // A confirm line waits on Enter, so the status says that nothing has been written yet.
    if grant_confirm_text(state, overlay).is_some() {
        return Some(format!(
            "waiting for Enter {SEPARATOR} nothing is written yet"
        ));
    }
    // The one key that approves without a confirm waits on the ask, so the status names the line
    // the operator has to read before that key will act. A refused panel keeps its own words and a
    // gone one says so, because those are the more urgent sentences.
    if overlay.phase == Phase::Idle && overlay.options.is_empty() && !ask_shown(state, overlay) {
        return Some("read the ask first".to_string());
    }
    match &overlay.phase {
        Phase::Idle => None,
        Phase::Typing => Some(format!("typing {SEPARATOR} single-key shortcuts paused")),
        Phase::Sending => Some("sending\u{2026}  keys locked".to_string()),
        Phase::Refused(line) => Some(printable(line.lines().next().unwrap_or(""))),
        Phase::Gone => Some("This item is no longer open. Esc closes.".to_string()),
    }
}

/// The grant row's confirming question, naming the kind, the bot and the expiry in the reader's own
/// zone, while it is open.
///
/// It is drawn only on an open decision item that carries a grant, so a choice item, a typed
/// answer and a gone or sending item never show it.
pub fn grant_confirm_text(state: &State, overlay: &Overlay) -> Option<String> {
    if !state.overlay_view.confirm
        || !overlay.options.is_empty()
        || !matches!(overlay.phase, Phase::Idle | Phase::Refused(_))
    {
        return None;
    }
    let grant = overlay.item.grants.as_ref()?;
    if crate::state::confirming_bypass(overlay, &state.overlay_view) {
        let hours = state.overlay_view.bypass_hours();
        return Some(format!(
            "Approve all from {} for {hours} h, until {}? Send, merge, deploy and credentials still ask. \u{2190}\u{2192} changes the length.",
            printable(&crate::state::bot_name_with_id(state, &overlay.item.bot_id)),
            short_date(
                state.now,
                crate::state::bypass_expiry(state.now, hours),
                state.local_offset
            )
        ));
    }
    Some(format!(
        "Approve this and stop asking for {} from {} until {}?",
        printable(&grant.kind),
        printable(&crate::state::bot_name_with_id(state, &overlay.item.bot_id)),
        short_date(
            state.now,
            crate::state::grant_expiry(state.now),
            state.local_offset
        )
    ))
}

/// The typed line as the panel draws it, with the caret's display column inside that value.
///
/// The value starts with the panel's `> ` mark, so a drawn column counts from the value's first
/// column. A line wider than the panel keeps the caret in view: the text before the caret keeps
/// its tail and the text after it keeps its head, so an edit in the middle of a long answer stays
/// visible.
pub fn answer_value(buffer: &str, caret: usize, width: usize) -> (String, usize) {
    let text = printable(buffer);
    let budget = width.saturating_sub(TYPING_MARK);
    let total = text.chars().count();
    let caret = caret.min(total);
    if UnicodeWidthStr::width(text.as_str()) <= budget {
        let before: String = text.chars().take(caret).collect();
        let column = 2 + UnicodeWidthStr::width(before.as_str());
        return (format!("> {text}"), column);
    }
    if caret == total {
        let tail = tail_within(&text, budget);
        let column = 2 + UnicodeWidthStr::width(tail.as_str());
        return (format!("> {tail}"), column);
    }
    let before: String = text.chars().take(caret).collect();
    let tail = tail_within(&before, budget.saturating_sub(1));
    let kept = UnicodeWidthStr::width(tail.as_str());
    let after: String = text.chars().skip(caret).collect();
    let rest = head_within(&after, budget.saturating_sub(kept));
    (format!("> {tail}{rest}"), 2 + kept)
}

/// The panel's inner width and the number of content lines its view shows at once.
pub fn view_size(state: &State, overlay: &Overlay) -> (usize, usize) {
    let placed = fit(docked_rect(state), state, overlay);
    (usize::from(placed.panel.width), placed.content.room)
}

/// The columns a card's answer lines wrap to inside a page line of this width.
pub fn card_width(page_width: usize) -> usize {
    let inset = if page_width <= 20 { 1 } else { CARD_INDENT };
    page_width
        .min(CARD_MAX_WIDTH)
        .saturating_sub(2 * inset)
        .max(1)
}

/// The open card's lines under the head it draws itself: the question, the numbered replies, a
/// grant's confirming question, the command to re-run, the status line and the typed line.
///
/// A card the window holds whole draws every line. One it does not hold keeps its answers and its
/// status line in place and scrolls only the question, so an answer can be sent once the question
/// was read. The question wraps rather than clips, because an answer given to an ask the operator
/// could not read whole is not an answer. On the question page the lines fill the page and `width`
/// gives way to the page's own.
pub fn card_content(state: &State, overlay: &Overlay, width: usize) -> Content {
    if crate::layout::chat::question_page(state) {
        let page = crate::layout::chat::question_rect(state);
        let rows = usize::from(page.height).saturating_sub(PAGE_HEAD_ROWS);
        let width = usize::from(page.width.saturating_sub(PANEL_MARGIN)).max(1);
        return split_content(state, overlay, width, rows, true);
    }
    let whole = whole_content(state, overlay, width);
    let rows = crate::layout::chat::chat_window_rows(state);
    // A state that never heard its size has no window to fit yet.
    if state.size == Size::default() || whole.lines.len() < rows {
        return whole;
    }
    // The card's two rules stand around these lines.
    let mut content = split_content(state, overlay, width, rows.saturating_sub(2), false);
    content.lines.push(ContentLine::default());
    content.room = content.lines.len();
    content
}

/// The rows the question page draws over its content: its title rule and the line naming the bot
/// and the deadline.
pub const PAGE_HEAD_ROWS: usize = 2;

/// The card's lines with nothing left out.
fn whole_content(state: &State, overlay: &Overlay, width: usize) -> Content {
    let mut content = Content {
        width,
        ..Content::default()
    };
    // Drop decoration before it pushes the first replies past the paging marker.
    let room = crate::layout::chat::chat_window_rows(state);
    let question = lines_of(&printable(&overlay.item.question), width, Ink::Strong);
    let spaced = room >= question.len() + 11;
    let reply_room = if question.len() == 1 { 1 } else { 2 };
    if room >= question.len() + 5 + reply_room {
        content.lines.push(ContentLine::default());
    }
    content.asked = Part::whole(question.len());
    let start = content.lines.len();
    content.lines.extend(question);
    content.question = (start, content.lines.len());
    if spaced {
        content.lines.push(ContentLine::default());
    }
    if overlay.phase == Phase::Gone {
        content
            .lines
            .extend(lines_of(&gone_options(overlay), width, Ink::Quiet));
    } else {
        content.rows = replies(state, overlay, width, &mut content.lines);
    }
    let mut chosen = None;
    if let Some(ask) = grant_confirm_text(state, overlay) {
        let start = content.lines.len();
        content.lines.extend(lines_of(&ask, width, Ink::Word));
        content.confirm = Some((start, content.lines.len()));
        chosen = content.confirm.map(|lines| (ask, lines));
    }
    if let Some(rerun) = overlay.rerun.as_deref() {
        content
            .lines
            .extend(lines_of(&format!("Re-run: {rerun}"), width, Ink::Word));
    }
    if spaced {
        content.lines.push(ContentLine::default());
    }
    content.lines.extend(card_status(state, overlay, width));
    let start = content.lines.len();
    content.lines.extend(typed_lines(state, overlay, width));
    if overlay.phase == Phase::Typing {
        chosen = Some((overlay.buffer.clone(), (start, content.lines.len())));
    } else if chosen.is_none() {
        chosen = state.overlay_view.cursor.and_then(|index| {
            let row = *crate::state::list_rows(overlay).get(index)?;
            Some((reply_label(state, overlay, row), *content.rows.get(index)?))
        });
    }
    content.chosen = chosen.map(|(text, lines)| Chosen {
        text,
        lines,
        part: Part::whole(lines.1 - lines.0),
    });
    // Bottom rule.
    content.lines.push(ContentLine::default());
    content.room = content.lines.len();
    content
}

/// The typed answer: the one line around the caret while it is written, and every line of it once
/// it is up for review, because the operator may have pasted more than that one line shows.
fn typed_lines(state: &State, overlay: &Overlay, width: usize) -> Vec<ContentLine> {
    if overlay.phase != Phase::Typing && overlay.buffer.is_empty() {
        return Vec::new();
    }
    if armed(state, overlay) {
        let text = format!("> {}", printable(&overlay.buffer));
        return lines_of(&text, width, Ink::Word);
    }
    let (value, _) = answer_value(&overlay.buffer, overlay.caret, width);
    vec![ContentLine::one(value, Ink::Word)]
}

/// Whether the open item's answer is up for review, so the next `Enter` sends it.
fn armed(state: &State, overlay: &Overlay) -> bool {
    state.overlay_view.armed.as_ref() == Some(&overlay.item_id)
}

/// The card's lines in fewer rows than they take: the answers and the status line first, and the
/// question in the rows that are left, never fewer than one.
///
/// The answers the operator has not chosen are cut to one line each and the chosen one stays
/// whole. Rows too few even for those draw the part of the list around the chosen answer, and an
/// answer taller than that part scrolls in it.
fn split_content(
    state: &State,
    overlay: &Overlay,
    width: usize,
    rows: usize,
    page: bool,
) -> Content {
    let question = lines_of(&printable(&overlay.item.question), width, Ink::Strong);
    let (entries, chosen) = answer_entries(state, overlay, width);
    let texts: Vec<String> = entries.iter().map(|entry| entry.text.clone()).collect();
    let ruled = page && rows >= PAGE_RULE_FROM;
    let mut status = split_status(state, overlay, width, page);
    status.truncate(rows.saturating_sub(2 + usize::from(ruled)).max(1));
    let room = rows.saturating_sub(status.len() + usize::from(ruled));

    let taken: usize = entries.iter().map(|entry| entry.whole.len()).sum();
    let fits = question.len() + taken <= room;
    let mut answers = Vec::new();
    let mut ranges = Vec::new();
    for (index, entry) in entries.into_iter().enumerate() {
        let start = answers.len();
        match fits || chosen == Some(index) {
            true => answers.extend(entry.whole),
            false => answers.push(entry.short),
        }
        ranges.push((start, answers.len()));
    }
    // A list that has to scroll anyway leaves the question enough rows to be read by, as long as
    // the chosen answer keeps its own.
    let taken = chosen.map_or(1, |index| ranges[index].1 - ranges[index].0);
    let kept = match answers.len() < room || room < QUESTION_KEEPS_FROM {
        true => 1,
        false => question
            .len()
            .min(QUESTION_KEEPS)
            .min(room.saturating_sub(taken))
            .max(1),
    };
    let shown = answers.len().min(room.saturating_sub(kept));
    let area = room - shown;

    let mut content = Content {
        width,
        ..Content::default()
    };
    content.asked = question_part(question.len(), area, state.overlay_view.question_top);
    content
        .lines
        .extend_from_slice(&question[content.asked.start..content.asked.end]);
    content.question = (0, content.lines.len());
    let hidden = question.len() - content.asked.end;
    if hidden > 0 && area > content.lines.len() {
        content.below = Some((content.lines.len(), hidden));
        content.lines.push(ContentLine::default());
    }
    if page && area > content.lines.len() {
        content.lines.push(ContentLine::default());
    }

    let first = chosen.map_or(0, |index| {
        let (start, end) = ranges[index];
        let over = (end - start).saturating_sub(shown);
        // The line being written is the entry's last, so it stays in view until it is reviewed.
        let writing = overlay.phase == Phase::Typing && !armed(state, overlay);
        match over {
            0 => end.saturating_sub(shown),
            _ if writing => start + over,
            _ => start + state.overlay_view.answer_top.min(over),
        }
    });
    let base = content.lines.len();
    content
        .lines
        .extend_from_slice(&answers[first..first + shown]);
    let drawn = |(start, end): (usize, usize)| {
        let from = start.max(first);
        let to = end.min(first + shown);
        match from < to {
            true => (base + from - first, base + to - first),
            false => (base, base),
        }
    };
    if overlay.phase != Phase::Gone {
        let replies = crate::state::list_rows(overlay).len();
        content.rows = ranges[..replies]
            .iter()
            .map(|range| drawn(*range))
            .collect();
        content.confirm = grant_confirm_text(state, overlay).map(|_| drawn(ranges[replies]));
    }
    content.chosen = chosen.map(|index| {
        let (start, end) = ranges[index];
        let lines = drawn(ranges[index]);
        let from = first.max(start) - start;
        Chosen {
            text: texts[index].clone(),
            lines,
            part: Part {
                start: from,
                end: from + lines.1 - lines.0,
                of: end - start,
            },
        }
    });

    if page {
        content.lines.resize(room, ContentLine::default());
    }
    if ruled {
        content.rule = Some(content.lines.len());
        content.lines.push(ContentLine::default());
    }
    content.unread = takes_answer(state, overlay) && {
        let frame = question_frame(state, overlay, &content, true, true);
        let seen = QuestionSeen::after(state.question_seen.as_ref(), frame.clone());
        !(question_read(&seen, &frame)
            && (answer_read(&seen, &frame)
                || !frame.answer.as_ref().is_some_and(|answer| answer.ready)))
    };
    if content.unread {
        status.pop();
        status.push(read_on_line(&content, width));
    }
    content.lines.extend(status);
    content.room = content.lines.len();
    content
}

/// The question lines an area of this many rows draws from `top` on. While lines stay below them
/// the area gives its last row to the line that counts them, unless it has no second row for it.
fn question_part(of: usize, area: usize, top: usize) -> Part {
    let start = top.min(of.saturating_sub(area));
    let rest = of - start;
    let rows = match rest > area && area > 1 {
        true => area - 1,
        false => area.min(rest),
    };
    Part {
        start,
        end: start + rows,
        of,
    }
}

/// The answer area's entries in draw order, and the one the keys act on: the replies with the typed
/// line under its own row, a grant's confirming question and the command to re-run.
fn answer_entries(state: &State, overlay: &Overlay, width: usize) -> (Vec<Entry>, Option<usize>) {
    let one_line = |text: &str, ink| ContentLine::one(clip(text, width, ELLIPSIS), ink);
    if overlay.phase == Phase::Gone {
        let text = gone_options(overlay);
        let entry = Entry {
            whole: lines_of(&text, width, Ink::Quiet),
            short: one_line(&text, Ink::Quiet),
            text,
        };
        return (vec![entry], None);
    }
    let list = crate::state::list_rows(overlay);
    let mut entries: Vec<Entry> = Vec::with_capacity(list.len() + 2);
    for (index, row) in list.iter().enumerate() {
        let mut whole = reply_lines(state, overlay, index, width, false);
        let mut text = reply_label(state, overlay, *row);
        if *row == ListRow::Type {
            whole.extend(typed_lines(state, overlay, width));
            text.clone_from(&overlay.buffer);
        }
        entries.push(Entry {
            text,
            whole,
            short: reply_lines(state, overlay, index, width, true).remove(0),
        });
    }
    let mut chosen = match overlay.phase {
        Phase::Typing => list.iter().position(|row| *row == ListRow::Type),
        _ => state
            .overlay_view
            .cursor
            .filter(|index| *index < list.len()),
    };
    if let Some(ask) = grant_confirm_text(state, overlay) {
        chosen = Some(entries.len());
        entries.push(Entry {
            whole: lines_of(&ask, width, Ink::Word),
            short: one_line(&ask, Ink::Word),
            text: ask,
        });
    }
    if let Some(rerun) = overlay.rerun.as_deref() {
        let text = format!("Re-run: {rerun}");
        entries.push(Entry {
            whole: lines_of(&text, width, Ink::Word),
            short: one_line(&text, Ink::Word),
            text,
        });
    }
    (entries, chosen)
}

/// Whether the open item can still take an answer, so its status line speaks of `Enter`.
fn takes_answer(state: &State, overlay: &Overlay) -> bool {
    matches!(
        overlay.phase,
        Phase::Idle | Phase::Typing | Phase::Refused(_)
    ) && overlay.item.state == ItemState::Open
        && !item_withdrawn(state, overlay)
        && parse_utc(&overlay.item.expires_at).is_none_or(|until| until > state.now)
}

/// The status line of a card whose rows are short: the one row that says what `Enter` does while an
/// answer is up for review or a grant waits on its confirm, else the card's own status.
fn split_status(state: &State, overlay: &Overlay, width: usize, page: bool) -> Vec<ContentLine> {
    if grant_confirm_text(state, overlay).is_some() {
        return vec![send_line("Confirm", width)];
    }
    if !takes_answer(state, overlay) || !armed(state, overlay) {
        return card_status(state, overlay, width);
    }
    if !page {
        return card_status(state, overlay, width)
            .pop()
            .into_iter()
            .collect();
    }
    let rows = crate::state::list_rows(overlay);
    let chosen = state
        .overlay_view
        .cursor
        .filter(|_| overlay.phase != Phase::Typing);
    let action = match chosen.and_then(|index| Some((index, rows.get(index)?))) {
        Some((_, ListRow::Grant)) => "Confirm grant".to_string(),
        Some((_, ListRow::Bypass)) => "Confirm bypass".to_string(),
        Some((index, _)) => format!("Send {}", index + 1),
        None => "Send answer".to_string(),
    };
    vec![send_line(&action, width)]
}

/// What `Enter` does, with the longest reminder that fits at the right that nothing went out yet.
fn send_line(action: &str, width: usize) -> ContentLine {
    let short = "Enter ".len() + action.width() + 1;
    let right = ["Nothing sent yet", "Not sent"]
        .into_iter()
        .find(|words| short + words.len() <= width)
        .unwrap_or_default();
    enter_line(action, right, width)
}

/// The send line while words are still unread: `Enter` reads on, and where no other line counts the
/// lines left, this one does.
fn read_on_line(content: &Content, width: usize) -> ContentLine {
    let answer = content
        .chosen
        .as_ref()
        .map_or(0, |chosen| chosen.part.of - chosen.part.end);
    let left = match content.asked.of - content.asked.end {
        0 => answer,
        left => left,
    };
    let right = match left {
        0 => "Not sent".to_string(),
        _ if content.below.is_some() => "Not sent".to_string(),
        left => format!("\u{2193} {left} more"),
    };
    enter_line("Read on", &right, width)
}

/// `Enter` with its action at the left and a muted note at the right end of the line.
fn enter_line(action: &str, right: &str, width: usize) -> ContentLine {
    let run = |text: String, ink| Run { text, ink };
    let used = "Enter ".len() + action.width();
    let mut runs = vec![
        run("Enter".to_string(), Ink::Strong),
        run(format!(" {action}"), Ink::Quiet),
    ];
    let gap = width.saturating_sub(used + right.width());
    if !right.is_empty() && gap > 0 {
        runs.push(run(" ".repeat(gap), Ink::Quiet));
        runs.push(run(right.to_string(), Ink::Muted));
    }
    ContentLine { runs }
}

/// What a frame that draws `content` shows of the open question. `asked` and `chosen` say whether
/// the window really draws the question's and the answer's lines, since the page can be scrolled
/// away from the card.
pub(super) fn question_frame(
    state: &State,
    overlay: &Overlay,
    content: &Content,
    asked: bool,
    chosen: bool,
) -> QuestionFrame {
    QuestionFrame {
        item: overlay.item_id.clone(),
        text: overlay.item.question.clone(),
        width: content.width,
        asked: match asked {
            true => content.asked,
            false => Part {
                of: content.asked.of,
                ..Part::default()
            },
        },
        answer: content
            .chosen
            .as_ref()
            .filter(|_| chosen)
            .map(|chosen| AnswerFrame {
                text: chosen.text.clone(),
                ready: armed(state, overlay) || content.confirm.is_some(),
                part: chosen.part,
            }),
    }
}

/// Whether every line of the question `frame` draws from was drawn.
pub(super) fn question_read(seen: &QuestionSeen, frame: &QuestionFrame) -> bool {
    seen.asked_of(frame) >= frame.asked.of
}

/// Whether the last frame left the whole answer `frame` draws from read, as the one `Enter` acts on.
pub(super) fn answer_read(seen: &QuestionSeen, frame: &QuestionFrame) -> bool {
    frame
        .answer
        .as_ref()
        .is_some_and(|answer| answer.part.of > 0 && seen.answer_of(frame) >= answer.part.of)
}

/// The word a card says once its item is no longer open: `Expired` when its time ran out, and
/// `Answered elsewhere` when another answer closed it.
pub fn card_gone_words(state: &State, overlay: &Overlay) -> &'static str {
    let listed = state
        .inbox
        .rows
        .iter()
        .find(|item| item.id == overlay.item_id)
        .map(|item| item.state.clone());
    let ran_out = parse_utc(&overlay.item.expires_at).is_some_and(|until| until <= state.now);
    // A listed answer says who closed it; an item that left the list unanswered after its time
    // ran out expired.
    match listed.unwrap_or_else(|| overlay.item.state.clone()) {
        ItemState::Withdrawn => "Withdrawn",
        ItemState::Expired => "Expired",
        ItemState::Answered => "Answered elsewhere",
        _ if ran_out => "Expired",
        _ => "Answered elsewhere",
    }
}

/// The cause of a withdrawn card, from the item itself or the list read that named it.
fn withdrawn_cause_of(state: &State, overlay: &Overlay) -> Option<String> {
    overlay.item.withdrawn_cause.clone().or_else(|| {
        state
            .inbox
            .rows
            .iter()
            .find(|item| item.id == overlay.item_id)
            .and_then(|item| item.withdrawn_cause.clone())
    })
}

/// Whether the overlay's item is withdrawn, by its own state or the list read's.
fn item_withdrawn(state: &State, overlay: &Overlay) -> bool {
    overlay.item.state == ItemState::Withdrawn
        || state
            .inbox
            .rows
            .iter()
            .find(|item| item.id == overlay.item_id)
            .is_some_and(|item| item.state == ItemState::Withdrawn)
}

/// The answer and the action shared by the card and its footer.
pub(crate) fn card_answer(state: &State, overlay: &Overlay) -> (String, String) {
    let rows = crate::state::list_rows(overlay);
    let bot = printable(&crate::state::bot_name(state, &overlay.item.bot_id));
    let selected = if overlay.phase == Phase::Typing {
        Some(ListRow::Type)
    } else {
        state
            .overlay_view
            .cursor
            .and_then(|index| rows.get(index))
            .copied()
    };
    let answer = match selected {
        Some(ListRow::Type) | None if overlay.buffer.is_empty() => "your answer".to_string(),
        Some(ListRow::Type) | None => printable(&overlay.buffer),
        Some(row) => crate::state::row_label(
            overlay,
            row,
            &bot,
            state.overlay_view.bypass_hours(),
            state.now,
            state.local_offset,
        ),
    };
    let action = match selected {
        Some(ListRow::Approve) => "Send approval once".to_string(),
        Some(ListRow::Deny) => "Send denial".to_string(),
        Some(ListRow::Grant) => "Confirm grant".to_string(),
        Some(ListRow::Bypass) => "Confirm bypass".to_string(),
        _ => format!("Send {answer}"),
    };
    (answer, action)
}

/// What `Esc` does at an armed answer: it takes the answer back to be changed, or gives the words
/// the message box sent back to it.
pub(crate) fn armed_escape(state: &State) -> &'static str {
    match state.overlay_view.words.is_some() {
        true => "Back to message",
        false => "Change answer",
    }
}

/// The card's status line and its ink: what the next `Enter` does, what is armed, or why the card
/// takes no answer.
fn card_status(state: &State, overlay: &Overlay, width: usize) -> Vec<ContentLine> {
    let notice = |text: String, ink| lines_of(&text, width, ink);
    if grant_confirm_text(state, overlay).is_some() {
        let length = match crate::state::confirming_bypass(overlay, &state.overlay_view) {
            true => format!("\u{2190}\u{2192} length {SEPARATOR} "),
            false => String::new(),
        };
        return notice(
            format!(
                "Enter confirms {SEPARATOR} {length}Esc back {SEPARATOR} nothing is written yet"
            ),
            Ink::Quiet,
        );
    }
    if item_withdrawn(state, overlay) {
        let cause = withdrawn_cause_words(withdrawn_cause_of(state, overlay).as_deref());
        return notice(
            format!(
                "Withdrawn {SEPARATOR} {cause} {SEPARATOR} takes no answer {SEPARATOR} Esc leaves the card"
            ),
            Ink::Quiet,
        );
    }
    let ran_out = parse_utc(&overlay.item.expires_at).is_some_and(|until| until <= state.now);
    if ran_out && matches!(overlay.phase, Phase::Idle | Phase::Refused(_)) {
        // The keys refuse an item past its expiry, so the line never offers an Enter that cannot act.
        return notice(
            format!("Expired {SEPARATOR} takes no answer {SEPARATOR} Esc leaves the card"),
            Ink::Quiet,
        );
    }
    let armed = armed(state, overlay);
    let bot = printable(&crate::state::bot_name(state, &overlay.item.bot_id));
    let (answer, action) = card_answer(state, overlay);
    match &overlay.phase {
        Phase::Sending => vec![ContentLine::one(
            format!("Sending {answer} to {bot}…"),
            Ink::Muted,
        )],
        Phase::Idle | Phase::Refused(_) | Phase::Typing if armed => {
            let run = |text: &str, ink| Run {
                text: text.to_string(),
                ink,
            };
            let gap = if width >= action.width() + 31 {
                "    "
            } else {
                " "
            };
            let mut keys = vec![
                run("Enter", Ink::Strong),
                run(&format!("{gap}{action}"), Ink::Quiet),
            ];
            let back = format!("{gap}{}", armed_escape(state));
            let used = "Enter".len() + gap.len() + action.width() + "Esc".len() + back.len();
            if width >= used + 2 {
                keys.push(run(&" ".repeat(width - used), Ink::Quiet));
                keys.push(run("Esc", Ink::Strong));
                keys.push(run(&back, Ink::Quiet));
            }
            vec![
                ContentLine {
                    runs: vec![
                        run("REVIEW", Ink::Review),
                        run(
                            &format!("   {answer} for {bot}. Nothing sent yet."),
                            Ink::Word,
                        ),
                    ],
                },
                ContentLine { runs: keys },
            ]
        }
        Phase::Typing => notice("Enter    Review answer".to_string(), Ink::Quiet),
        Phase::Idle => vec![ContentLine::one(
            format!("1-{} picks a reply", crate::state::list_rows(overlay).len()),
            Ink::Muted,
        )],
        Phase::Refused(line) => notice(printable(line.lines().next().unwrap_or("")), Ink::Failed),
        Phase::Gone => notice(
            format!(
                "{} {SEPARATOR} Esc leaves the card",
                card_gone_words(state, overlay)
            ),
            Ink::Quiet,
        ),
    }
}

/// Lays out the prompt's content for the state's current size.
pub fn layout(state: &State, overlay: &Overlay) -> ListLayout {
    let placed = fit(docked_rect(state), state, overlay);
    let room = placed.content.room;
    let max_top = placed.content.lines.len().saturating_sub(room);
    let top = state.overlay_view.top.min(max_top);
    let mark = mark_line(&placed.content, top, state.overlay_view.cursor);
    ListLayout {
        lines: placed.content.lines,
        mark,
        rows: placed.content.rows,
        room,
        confirm: placed.content.confirm,
        question: placed.content.question,
    }
}

/// The content line the cursor mark belongs on, while the content holds the row the cursor is on.
fn mark_line(content: &Content, top: usize, cursor: Option<usize>) -> Option<usize> {
    let index = cursor?;
    let &(start, end) = content.rows.get(index)?;
    // The mark follows the row into the view when its first line has scrolled above.
    Some(if start < top && end > top { top } else { start })
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ids::ItemId;
    use crate::model::Grant;
    use crate::state::{OverlayView, Size};
    use unicode_width::UnicodeWidthStr;

    /// The clock every case in this module reads.
    const NOW: i64 = 1_795_641_244_000;

    /// The decision item: one question and no replies of its own.
    fn decision_item() -> InboxItem {
        InboxItem {
            id: ItemId("20261125T211204Z-7c1e9a40".to_string()),
            bot_id: "hello".to_string(),
            question: "Ship the release?".to_string(),
            state: ItemState::Open,
            at: "2026-11-25T21:12:04.000Z".to_string(),
            expires_at: "2026-11-26T21:12:04.000Z".to_string(),
            ..InboxItem::default()
        }
    }

    /// The choice item: one question and two replies.
    fn choice_item() -> InboxItem {
        InboxItem {
            id: ItemId("20261125T210504Z-3f9d2b11".to_string()),
            bot_id: "digest".to_string(),
            question: "Which channel?".to_string(),
            state: ItemState::Open,
            at: "2026-11-25T21:05:04.000Z".to_string(),
            expires_at: "2026-11-26T21:05:04.000Z".to_string(),
            options: vec!["email".to_string(), "chat".to_string()],
            ..InboxItem::default()
        }
    }

    /// The overlay of one item, in the phase the answer flow opens it in.
    fn overlay_of(item: InboxItem) -> Overlay {
        Overlay {
            item_id: item.id.clone(),
            options: item.options.clone(),
            item,
            phase: Phase::Idle,
            buffer: String::new(),
            caret: 0,
            rerun: None,
        }
    }

    /// A state whose overlay view names one reply, which is the one the keys would send.
    fn state_with(cursor: Option<usize>) -> State {
        State {
            now: NOW,
            overlay_view: OverlayView {
                cursor,
                ..OverlayView::default()
            },
            ..State::default()
        }
    }

    /// The words of one content line, as the panel draws them.
    fn words(line: &ContentLine) -> String {
        line.runs.iter().map(|run| run.text.as_str()).collect()
    }

    /// The words of every content line, so a case reads as the panel's own text.
    fn drawn(content: &Content) -> Vec<String> {
        content.lines.iter().map(words).collect()
    }

    /// `dock` gives the pane the rows above the panel and the panel the rule, the content and the
    /// blank row a tall pane can spare.
    #[test]
    fn dock_takes_the_bottom_of_the_pane_under_one_rule() {
        let main = Rect::new(0, 2, 80, 35);
        let (pane, panel) = dock(main, 7);
        assert_eq!(pane, Rect::new(0, 2, 80, 26));
        assert_eq!(panel, Rect::new(1, 28, 78, 9));
    }

    /// The blank row under the content is drawn only from twenty rows of main pane, and the rule
    /// row only from six, so a short pane spends its rows on the words.
    #[test]
    fn dock_keeps_its_rule_and_its_blank_row_only_where_the_pane_can_spare_them() {
        let (_, tall) = dock(Rect::new(0, 2, 80, 20), 5);
        assert_eq!(tall, Rect::new(1, 15, 78, 7));
        let (_, short) = dock(Rect::new(0, 2, 80, 19), 5);
        assert_eq!(short, Rect::new(1, 15, 78, 6));
        let (_, floor) = dock(Rect::new(0, 2, 24, 3), 3);
        assert_eq!(floor, Rect::new(1, 2, 22, 3));
    }

    /// A panel never takes more than the whole pane it docks to.
    #[test]
    fn dock_never_takes_more_than_the_pane() {
        let main = Rect::new(0, 2, 24, 4);
        let (pane, panel) = dock(main, 40);
        assert_eq!(pane, Rect::new(0, 2, 24, 0));
        assert_eq!(panel, Rect::new(1, 2, 22, 4));
    }

    /// The content a pane holds whole keeps its title line and its blank rows.
    #[test]
    fn content_keeps_the_title_line_where_the_panel_holds_it() {
        // The ask guard measures the question at the state's own screen, so the fixture carries
        // the size this content is built for: a main pane of twenty rows and eighty columns,
        // which leaves the panel seventy-eight columns and eighteen rows.
        let mut state = state_with(None);
        state.size = Size { cols: 80, rows: 25 };
        let overlay = overlay_of(decision_item());
        let content = content(&state, &overlay, 78, 18);
        assert_eq!(
            drawn(&content),
            vec![
                "Permission needed  hello \u{b7} 2m ago",
                "",
                "Ship the release?",
                "",
                "  1. Approve once",
                "  2. Deny",
                "  3. Type an answer\u{2026}",
            ]
        );
        assert_eq!(content.room, 7);
        assert_eq!(content.rows, vec![(4, 5), (5, 6), (6, 7)]);
    }

    /// A panel that does not hold the whole content drops the title line first and stands its
    /// facts after the question, then drops the blank rows around it.
    #[test]
    fn content_drops_the_title_then_the_blank_rows() {
        // The ask guard measures the question at the state's own screen, so the fixture carries
        // the size this content is built for: a main pane of seven rows and eighty columns, which
        // leaves the panel seventy-eight columns and six rows.
        let mut state = state_with(None);
        state.size = Size { cols: 80, rows: 12 };
        let overlay = overlay_of(decision_item());
        let lean = content(&state, &overlay, 78, 6);
        assert_eq!(
            drawn(&lean),
            vec![
                "Ship the release?  hello \u{b7} 2m ago",
                "",
                "  1. Approve once",
                "  2. Deny",
                "  3. Type an answer\u{2026}",
            ]
        );
        let leaner = content(&state, &overlay, 78, 4);
        assert_eq!(
            drawn(&leaner),
            vec![
                "Ship the release?  hello \u{b7} 2m ago",
                "  1. Approve once",
                "  2. Deny",
                "  3. Type an answer\u{2026}",
            ]
        );
    }

    /// Content that does not fit even without its title and its blank rows pages, and the marker
    /// row it draws takes one of the rows the panel has. The fixture is the default state, whose
    /// screen has no rows, so the ask guard finds no row for the question and the two rows of its
    /// notice are part of the panel.
    #[test]
    fn content_pages_what_it_cannot_hold() {
        let state = state_with(None);
        let overlay = overlay_of(decision_item());
        let content = content(&state, &overlay, 78, 3);
        assert_eq!(content.lines.len(), 6);
        assert_eq!(words(&content.lines[5]), "read the ask first");
        assert_eq!(content.room, 2);
        assert_eq!(content.rows, vec![(1, 2), (2, 3), (3, 4)]);
    }

    /// A reply the keys would send draws bold, and its number keeps the quiet role.
    #[test]
    fn content_marks_the_reply_the_keys_would_send() {
        let state = state_with(Some(1));
        let overlay = overlay_of(choice_item());
        let content = content(&state, &overlay, 78, 18);
        let reply = &content.lines[4];
        assert_eq!(words(reply), "  1. email");
        assert_eq!(reply.runs[2].ink, Ink::Word);
        let chosen = &content.lines[5];
        assert_eq!(words(chosen), "  2. chat");
        assert_eq!(chosen.runs[2].ink, Ink::Strong);
    }

    /// The grant's facts name the kind and the rung that made its bot ask, one phrase a rung.
    #[test]
    fn content_names_the_reason_a_grant_rung_gives() {
        for (rung, phrase) in [
            ("kind", "asks because of its kind"),
            ("rule", "asks because of a rule"),
            ("auto-review", "asks after an auto-review"),
            ("extra-vigilant", "asks because it is extra vigilant"),
            ("bot", "asks because its bot always asks"),
            ("other", "other"),
        ] {
            assert_eq!(rung_phrase(rung), phrase);
        }
        let mut item = decision_item();
        item.grants = Some(Grant {
            kind: "post".to_string(),
            rung: "kind".to_string(),
        });
        let state = state_with(None);
        let overlay = overlay_of(item);
        let content = content(&state, &overlay, 78, 18);
        assert!(
            drawn(&content).contains(&"post \u{b7} asks because of its kind".to_string()),
            "{:?}",
            drawn(&content)
        );
    }

    /// The status line is drawn only where it says more than ready.
    #[test]
    fn content_draws_the_status_line_only_where_it_says_something() {
        let state = state_with(None);
        let overlay = overlay_of(decision_item());
        let ready = content(&state, &overlay, 78, 18);
        assert!(!drawn(&ready).iter().any(|line| line.contains("ready")));
        let typing = Overlay {
            phase: Phase::Typing,
            ..overlay_of(decision_item())
        };
        let drawn = drawn(&content(&state, &typing, 78, 18));
        assert!(drawn.contains(&"typing \u{b7} single-key shortcuts paused".to_string()));
    }

    /// A caret inside a line wider than the panel keeps its own column inside the drawn value.
    #[test]
    fn answer_value_keeps_the_caret_in_view() {
        let text = "0123456789".repeat(20);
        let (value, column) = answer_value(&text, 10, 60);
        assert!(
            column < UnicodeWidthStr::width(value.as_str()),
            "the column {column} is outside {value:?}"
        );
        assert!(value.contains("0123456789"), "{value:?}");
    }

    /// Where a small window cannot hold the question and its answers, the answers and the line that
    /// says what `Enter` does keep their rows, and only the question moves.
    #[test]
    fn the_answers_stay_when_the_question_scrolls() {
        let words: Vec<String> = (1..=58).map(|n| format!("word{n:02}")).collect();
        for (cols, rows) in [(24u16, 24u16), (80, 12)] {
            let mut item = choice_item();
            item.question = words.join(" ");
            let mut state = state_with(None);
            state.size = Size { cols, rows };
            state.chat_view.bot = Some(crate::ids::BotId(item.bot_id.clone()));
            state.inbox.rows = vec![item.clone()];
            state.overlay = Some(overlay_of(item));
            state.overlay_view.on_card = true;
            let width = card_width(crate::layout::chat::chat_width(&state));
            let at = |state: &State| {
                let overlay = state.overlay.as_ref().expect("the question is open");
                card_content(state, overlay, width)
            };

            let first = at(&state);
            assert_eq!(first.asked.start, 0, "{cols}x{rows}");
            assert!(first.asked.end < first.asked.of, "{cols}x{rows}: {first:?}");
            assert!(first.unread, "{cols}x{rows}");
            state.overlay_view.question_top = usize::MAX;
            let last = at(&state);
            assert_eq!(last.asked.end, last.asked.of, "{cols}x{rows}");

            assert_eq!(first.lines.len(), last.lines.len(), "{cols}x{rows}");
            assert_eq!(first.rows, last.rows, "{cols}x{rows}: the answers moved");
            let answers = |content: &Content| -> Vec<String> {
                let lines = drawn(content);
                content
                    .rows
                    .iter()
                    .flat_map(|(start, end)| lines[*start..*end].to_vec())
                    .collect()
            };
            assert_eq!(answers(&first), answers(&last), "{cols}x{rows}");
            assert!(answers(&first)[0].contains("1  email"), "{cols}x{rows}");
            assert_ne!(
                drawn(&first)[first.question.0],
                drawn(&last)[last.question.0],
                "{cols}x{rows}: the question did not move"
            );
        }
    }
}
