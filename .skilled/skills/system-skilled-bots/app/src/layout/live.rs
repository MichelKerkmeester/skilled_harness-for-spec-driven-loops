// ───────────────────────────────────────────────────────────────────
// MODULE: Live View Layout
// ───────────────────────────────────────────────────────────────────

//! Where the live view draws and which rows each step of a run takes there.
//! The key logic scrolls by the same rows the frame draws, so both read them here.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::ops::Range;

use ratatui::layout::Rect;
use unicode_width::UnicodeWidthStr;

use crate::layout::frame::state_split;
use crate::model::{parse_utc, StepCut, StepFile, StepRecord};
use crate::state::{
    Fold, FollowEnd, PagePart, ReaderState, RunStep, Size, State, StepLine, StepLineKind,
};
use crate::style::metrics::{BODY_MARGIN, LIVE_PANEL_FROM, NARROW_BELOW, TITLE_ROW_FROM_ROWS};
use crate::text::age::elapsed_label;
use crate::text::changed_words::changed_words;
use crate::text::markdown::{render, Join, Mark};
use crate::text::words::{cut_words, grouped, lines_above, more_lines, not_shown, NOT_KEPT};
use crate::text::{clip, count, printable, wrap_joined};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES AND CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// Where the parts of the live view stand, each one page column inside its region.
///
/// The rule under the title, the one under the steps and the footer stand on the rows between them.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct LiveAreas {
    /// The view's name, the bot and the way back.
    pub title: Rect,
    /// The line that names the other bots, absent where the bots panel stands or no row is spare.
    pub strip: Option<Rect>,
    /// The rows the steps draw in.
    pub steps: Rect,
    /// The status line, between the rule under the steps and the footer.
    pub status: Rect,
}

/// What the first row of a step says, before it is cut to a width.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct HeadWords {
    /// The word that names a tool, a plan or a task, empty for a step that is named by its title.
    pub verb: &'static str,
    /// What the step did, on one line.
    pub title: String,
    /// The short facts for the right edge. A running step has none, since its time moves.
    pub facts: Vec<String>,
}

/// The steps width from which a step draws its clock column: a 60-column terminal's less its two
/// margins.
const CLOCK_FROM: u16 = NARROW_BELOW - 2 * BODY_MARGIN;

/// The columns the clock time and the two spaces after it take.
const CLOCK_COLUMN: usize = 7;

/// The columns a mark and the space after it take.
const MARK_COLUMN: usize = 2;

/// The fewest cells a title keeps beside a fact, below which the fact goes.
const TITLE_MIN: usize = 6;

/// The cells the bar in front of a thought and the space after it take.
const BAR_COLUMN: usize = 2;

/// The columns a subagent's step stands further in than the step it belongs to.
const NEST_COLUMN: usize = 2;

/// The rows a folded step shows of a thought, of speech or of a reason, in a roomy window, in a
/// smaller one and in the smallest.
const FOLDED_WORDS: [usize; 3] = [10, 6, 2];

/// The words that say a paragraph of the talk is a thought and not something the bot said.
const THOUGHT_LEAD: &str = "Thinking:";

/// The window height from which a folded thought gets its most rows and a tool its box.
const ROOMY_FROM_ROWS: u16 = 24;

/// The window height from which a blank row opens and closes the box of a tool.
const AIR_FROM_ROWS: u16 = 36;

/// The window height from which blank rows also part a folded box from within.
const LOOSE_FROM_ROWS: u16 = 48;

/// The last rows of its output a folded tool shows in its box.
const OUTPUT_LINES: usize = 5;

/// The most rows of an edit that stand before its first change.
const LINES_BEFORE_CHANGE: usize = 3;

/// The window height below which a folded thought leaves room for the step under it.
const TIGHT_BELOW_ROWS: u16 = 12;

/// How long a run may be still before the view says what is known of it.
const SILENT_FROM_MS: i64 = 3_000;

/// The steps width from which a thought says that it is a summary beside how long it took.
const FORM_FROM: u16 = 46 - 2 * BODY_MARGIN;

/// A width no text of a step reaches, since the recorder cuts it long before. A find reads whole
/// lines at it, and a rule is drawn over it, so it is no larger than it must be.
const UNWRAPPED: usize = 1 << 16;

/// The first line of a patch that compares the file with the start of the run, so it may hold
/// changes of earlier steps too.
const SO_FAR_LINE: &str = "# all changes so far";

/// One line of a patch.
enum PatchLine<'a> {
    /// A line of the file.
    Code {
        kind: StepLineKind,
        /// Its number in the file before the edit for a removed line, else after it.
        number: Option<usize>,
        text: &'a str,
    },
    /// A line about the patch itself.
    About(StepLine),
    /// The first line of a hunk, in the words an open edit shows.
    Hunk(String),
}

// ───────────────────────────────────────────────────────────────────
// 3. AREAS
// ───────────────────────────────────────────────────────────────────

/// Where the live view draws on a frame of the state's size.
pub fn areas(state: &State) -> LiveAreas {
    let (cols, rows) = (state.size.cols, state.size.rows);
    let inside = |y: u16| Rect::new(BODY_MARGIN, y, cols.saturating_sub(2 * BODY_MARGIN), 1);
    let (title, strip, top) = if cols >= LIVE_PANEL_FROM {
        let main = state_split(state).main;
        // A frame without title rows sets the title on the rule itself.
        let top = main.y + 1 + u16::from(state.title_row());
        (Rect { height: 1, ..main }, None, top)
    } else {
        let bots = state
            .status
            .rows
            .rows
            .iter()
            .filter(|row| row.kind == "bot");
        let strip = cols >= NARROW_BELOW && rows >= TITLE_ROW_FROM_ROWS && bots.count() > 1;
        let top = if strip { 4 } else { 2 };
        (inside(0), strip.then(|| inside(2)), top)
    };
    // The rule, the status line and the footer take the last three rows.
    let bottom = rows.saturating_sub(3);
    LiveAreas {
        title,
        strip,
        steps: Rect {
            y: top,
            height: bottom.saturating_sub(top),
            ..title
        },
        status: inside(rows.saturating_sub(2)),
    }
}

/// Whether a step this wide draws its clock column. Below it a cell is worth more than a minute.
pub fn has_clock(width: u16) -> bool {
    width >= CLOCK_FROM
}

/// The column the words of a step and the rows under it start on.
pub fn text_column(width: u16) -> usize {
    MARK_COLUMN + if has_clock(width) { CLOCK_COLUMN } else { 0 }
}

/// The cells of the verb and the space after it.
pub fn verb_column(width: u16) -> usize {
    // The longest verb is `Search`. A narrow row gives the short ones one cell less.
    if has_clock(width) {
        7
    } else {
        6
    }
}

/// How far in a step stands under the subagent it belongs to. A narrow row says it by its mark.
fn nest_column(record: &StepRecord, width: u16) -> usize {
    match record.parent.is_some() && has_clock(width) {
        true => NEST_COLUMN,
        false => 0,
    }
}

/// The column the rows under a step's first one start on, before the bar of a thought.
pub fn body_column(record: &StepRecord, width: u16) -> usize {
    text_column(width) + nest_column(record, width)
}

/// Whether a bar stands in front of the rows of a step. A small window leaves out the blank rows of
/// a thought, so there the bar ties it together.
pub fn has_bar(record: &StepRecord, fold: Fold) -> bool {
    record.record == "thinking" && !fold.boxed
}

/// The column the own words under a step's first row start on.
pub fn words_column(record: &StepRecord, width: u16, fold: Fold) -> usize {
    let bar = if has_bar(record, fold) { BAR_COLUMN } else { 0 };
    body_column(record, width) + bar
}

/// The cells of a row under a step's first one.
fn body_room(record: &StepRecord, width: u16, fold: Fold) -> usize {
    let taken = words_column(record, width, fold);
    usize::from(width).saturating_sub(taken).max(1)
}

/// How many rows of a thought or of speech a folded step shows in a window of this size.
pub fn folded_words(size: Size) -> usize {
    let [roomy, small, tight] = FOLDED_WORDS;
    if size.rows < TIGHT_BELOW_ROWS {
        tight
    } else if size.cols >= NARROW_BELOW && size.rows >= ROOMY_FROM_ROWS {
        roomy
    } else {
        small
    }
}

/// The form a window of this size gives its steps.
///
/// A small window keeps every row for the news, so its tools stand in no box.
pub fn fold_of(size: Size) -> Fold {
    Fold {
        words: folded_words(size),
        boxed: size.rows >= ROOMY_FROM_ROWS,
        air: size.rows >= AIR_FROM_ROWS,
        loose: size.rows >= LOOSE_FROM_ROWS,
        flat: false,
    }
}

/// The form this window gives its steps on the screen it draws to.
pub fn window_fold(state: &State) -> Fold {
    Fold {
        flat: state.flat_boxes,
        ..fold_of(state.size)
    }
}

/// How many cells the title and the fact of a first row get, `column` being where its verb starts.
///
/// The fact stays whole, since it is the news, but it never takes more than half the row or the
/// cells a short title leaves, and it goes when it would leave the title nothing to be known by.
pub fn head_room(
    verb: &str,
    title: &str,
    fact: usize,
    width: u16,
    column: usize,
) -> (usize, usize) {
    let verb = match verb.width() {
        0 => 0,
        verb => verb_column(width).max(verb + 1),
    };
    let room = usize::from(width).saturating_sub(column + verb);
    let title = title.width();
    if fact == 0 || title + 2 + fact <= room {
        return (
            room.saturating_sub(if fact == 0 { 0 } else { fact + 2 }),
            fact,
        );
    }
    let fact = fact.min((room / 2).max(room.saturating_sub(title + 2)));
    match room.saturating_sub(fact + 2) {
        left if left < title.min(TITLE_MIN) => (room, 0),
        left => (left, fact),
    }
}

/// Text cut to a display width.
///
/// A symbol that a selector turns into an emoji is one cell to a walk by character and two on the
/// screen, so text full of them is cut again at half the width.
pub fn cut_to(text: &str, width: usize, ellipsis: &str) -> String {
    let cut = clip(text, width, ellipsis);
    if cut.width() > width {
        return clip(text, width / 2, ellipsis);
    }
    cut
}

// ───────────────────────────────────────────────────────────────────
// 4. FIRST ROW
// ───────────────────────────────────────────────────────────────────

/// What the first row of a step says at this width.
pub fn head_words(record: &StepRecord, width: u16) -> HeadWords {
    let titled = |title: &str| HeadWords {
        title: title.to_string(),
        ..HeadWords::default()
    };
    match record.record.as_str() {
        "thinking" => HeadWords {
            title: "Thinking".to_string(),
            facts: thinking_facts(record, width),
            ..HeadWords::default()
        },
        "say" => titled(match is_final(record) {
            true => "Final answer",
            false => "Says",
        }),
        "plan" => {
            let items = record.items.as_deref().unwrap_or_default();
            let done = items.iter().filter(|item| item.state == "done").count();
            HeadWords {
                verb: "Plan",
                title: format!("{done} of {} done", items.len()),
                facts: Vec::new(),
            }
        }
        "task" => HeadWords {
            verb: "Task",
            title: body_lines(record.text.as_deref())
                .0
                .first()
                .map(|line| line.trim().to_string())
                .unwrap_or_default(),
            facts: Vec::new(),
        },
        "note" => titled(&words_on_one_line(record.text.as_deref())),
        "gap" => titled(&gap_words(record)),
        _ => HeadWords {
            verb: tool_verb(record),
            title: tool_title(record, width),
            facts: tool_facts(record, width),
        },
    }
}

/// Whether a thought came without its words.
fn is_wordless(record: &StepRecord) -> bool {
    record.record == "thinking" && body_lines(record.text.as_deref()).0.is_empty()
}

/// What is known of a thought beside its words: that it is a summary and how long it took. Where
/// cells are few the time alone stays.
fn thinking_facts(record: &StepRecord, width: u16) -> Vec<String> {
    if is_wordless(record) {
        return vec!["not shared".to_string()];
    }
    // A thought of less than a second still took some time.
    let took = record.ms.filter(|ms| *ms > 0).map(|ms| ms.max(1_000));
    let took = took.map(|ms| elapsed_label(i64::try_from(ms).unwrap_or(i64::MAX)));
    let summary = record.form.as_deref() == Some("summary");
    let form = (summary && (width >= FORM_FROM || took.is_none())).then(|| "summary".to_string());
    form.into_iter().chain(took).collect()
}

/// Whether a step is the run's final answer, which draws whole even when folded.
pub fn is_final(record: &StepRecord) -> bool {
    record.record == "say" && record.is_final == Some(true)
}

fn tool_verb(record: &StepRecord) -> &'static str {
    match record.kind.as_deref() {
        Some("command") => "Run",
        Some("read") => "Read",
        Some("edit") => "Edit",
        Some("search") => "Search",
        Some("web") => "Web",
        Some("mcp") => "Tool",
        Some("agent") => "Agent",
        _ => "Other",
    }
}

/// The command, the path or the query. A narrow row shows the file name of a path alone, since the
/// folders in front of it would push the name out.
fn tool_title(record: &StepRecord, width: u16) -> String {
    let title = words_on_one_line(record.title.as_deref());
    let name = words_on_one_line(record.name.as_deref());
    let files = record.files.as_deref().unwrap_or_default();
    match record.kind.as_deref() {
        Some("edit") if files.len() > 1 => {
            let names: Vec<&str> = files.iter().map(|file| file_name(&file.path)).collect();
            format!("{} files: {}", files.len(), names.join(", "))
        }
        Some("read" | "edit") if !has_clock(width) && !title.is_empty() => {
            file_name(&title).to_string()
        }
        Some("command" | "read" | "edit" | "search" | "web" | "agent") if !title.is_empty() => {
            title
        }
        // The verb of any other tool says too little, so its own name stands before what it got.
        _ => format!("{name} {title}").trim().to_string(),
    }
}

fn file_name(path: &str) -> &str {
    let name = path.trim_end_matches('/').rsplit('/').next();
    name.filter(|name| !name.is_empty()).unwrap_or(path)
}

fn tool_facts(record: &StepRecord, width: u16) -> Vec<String> {
    let state = match record.state.as_deref() {
        Some("running") | None => return Vec::new(),
        Some("denied") => return vec!["denied".to_string()],
        Some("ended") => {
            let why = words_on_one_line(record.why.as_deref());
            return Vec::from_iter((!why.is_empty()).then_some(why));
        }
        Some(state) => state,
    };
    let exit = record.exit.map(|exit| format!("exit {exit}"));
    let took = record.ms.map(took_label);
    if state != "ok" {
        let word = exit.unwrap_or_else(|| state.to_string());
        let took = took.filter(|_| has_clock(width));
        return std::iter::once(word).chain(took).collect();
    }
    match record.kind.as_deref() {
        Some("edit") => Vec::from_iter(changed_label(record)),
        Some("read" | "search") => Vec::from_iter(lines_label(record)),
        // Where cells are few a command that worked says how long it took, which its mark does not.
        _ if !has_clock(width) && took.is_some() => Vec::from_iter(took),
        _ => exit.into_iter().chain(took).collect(),
    }
}

/// How long a finished tool took: tenths of a second under a minute, then minutes and seconds.
fn took_label(ms: u64) -> String {
    match ms {
        0..60_000 => format!("{}.{}s", ms / 1_000, ms % 1_000 / 100),
        _ => elapsed_label(i64::try_from(ms).unwrap_or(i64::MAX)),
    }
}

/// The lines an edit added and removed, absent when a patch was cut and the count would be wrong.
fn changed_label(record: &StepRecord) -> Option<String> {
    let files = record.files.as_deref()?;
    if files.iter().any(|file| file.cut.is_some()) {
        return None;
    }
    let (mut added, mut removed) = (0, 0);
    for line in files.iter().flat_map(patch_lines) {
        match line {
            PatchLine::Code {
                kind: StepLineKind::Added,
                ..
            } => added += 1,
            PatchLine::Code {
                kind: StepLineKind::Removed,
                ..
            } => removed += 1,
            _ => {}
        }
    }
    (added + removed > 0).then(|| format!("+{added} -{removed}"))
}

/// How many lines a read or a search gave, absent when a part went that nobody counted.
fn lines_label(record: &StepRecord) -> Option<String> {
    let output = record.output.as_deref()?;
    let gone = match &record.cut {
        Some(cut) if cut.by_cli || cut.lines == 0 => return None,
        Some(cut) => cut.lines,
        None => 0,
    };
    Some(count(
        body_lines(Some(output)).0.len().saturating_add(gone),
        "line",
        "lines",
    ))
}

/// What is missing from the steps, in words the reader needs no contract for.
fn gap_words(record: &StepRecord) -> String {
    let words = match record.why.as_deref() {
        Some("line-too-long") => "One step was too long to read.",
        Some("file-full") => "No more steps fit in the steps file.",
        Some("recorder-behind") => "Some steps came too fast to keep.",
        Some("recorder-stopped") => "Later steps were not recorded.",
        Some("unread") => "Some output could not be read.",
        _ => "Some steps are missing.",
    };
    match record.count {
        Some(count) => format!("{words} ({count})"),
        None => words.to_string(),
    }
}

fn words_on_one_line(text: Option<&str>) -> String {
    let lines = text.unwrap_or_default().split('\n').map(str::trim);
    let lines: Vec<&str> = lines.filter(|line| !line.is_empty()).collect();
    lines.join(" ")
}

// ───────────────────────────────────────────────────────────────────
// 5. ROWS OF A STEP
// ───────────────────────────────────────────────────────────────────

/// The rows a step takes at this width in a window of a common height.
pub fn step_rows(step: &RunStep, open: bool, width: u16) -> Vec<StepLine> {
    let [roomy, small, _] = FOLDED_WORDS;
    let words = if has_clock(width) { roomy } else { small };
    let fold = Fold {
        words,
        ..Fold::default()
    };
    step_rows_within(step, open, width, fold, false)
}

/// The rows a step takes at this width: its first row, the rows under it and, when it has any, one
/// blank row that sets it apart from the next step. Folded, a thought or speech keeps the rows
/// `fold` names. A tool in a box always has that blank row, or two boxes would read as one.
///
/// A thought without words takes one row where `withheld` says that others came with words, and
/// none otherwise, since the view then says it once for the whole run.
/// A row of a folded step may hold more than the width, so the one who draws it can mark the cut.
/// A row of an open step always fits.
pub fn step_rows_within(
    step: &RunStep,
    open: bool,
    width: u16,
    fold: Fold,
    withheld: bool,
) -> Vec<StepLine> {
    let record = &step.record;
    let wordless = is_wordless(record);
    if wordless && !withheld {
        return Vec::new();
    }
    let room = body_room(record, width, fold);
    let boxed = is_boxed(record, fold);
    let took = took_row(record, fold);
    let head = drawn_head(record, width, fold);
    let mut rows = Vec::new();
    if open {
        rows.extend(whole_title(record, &head, width, room));
    }
    if !wordless {
        rows.extend(body_rows(record, open, has_clock(width), room, fold));
    }
    if fold.boxed {
        // A blank row of a plan is an item without words, which still takes its mark.
        let blanks = rows.iter_mut().filter(|_| record.record != "plan");
        for row in blanks.filter(|row| row.is_blank()) {
            row.kind = StepLineKind::Air;
        }
        // An open step keeps its rows close, since the find counts them.
        if boxed && fold.loose && !open && !rows.is_empty() {
            rows.insert(0, StepLine::new(StepLineKind::Air, ""));
            rows.extend(took.iter().map(|_| StepLine::new(StepLineKind::Air, "")));
        }
        rows.extend(took);
    }
    let title = format!("{} {}", head.verb, head.title);
    let title = StepLine::new(StepLineKind::Head, title.trim());
    let set_apart = boxed || !rows.is_empty();
    rows.insert(0, title);
    if boxed && fold.air && !fold.flat {
        rows.insert(0, StepLine::new(StepLineKind::Air, ""));
        rows.push(StepLine::new(StepLineKind::Air, ""));
    }
    if set_apart {
        rows.push(StepLine::new(StepLineKind::Body, ""));
    }
    rows
}

/// Whether a step stands in a box of its own.
pub fn is_boxed(record: &StepRecord, fold: Fold) -> bool {
    fold.boxed && record.record == "tool"
}

/// How long a tool took, as the last row of its box, without words while it runs. A tool that
/// printed nothing says it on its first row, and so does one whose first row counts what it gave.
fn took_row(record: &StepRecord, fold: Fold) -> Option<StepLine> {
    let counted = matches!(record.kind.as_deref(), Some("read" | "search" | "edit"));
    if !is_boxed(record, fold) || counted || !has_output(record) {
        return None;
    }
    if record.state.as_deref() == Some("running") {
        return Some(StepLine::new(StepLineKind::Took, ""));
    }
    let took = record.ms.map(took_label)?;
    Some(StepLine::new(StepLineKind::Took, format!("Took {took}")))
}

/// Whether a row under the output gives the time of a tool, so its first row does not.
pub fn has_took_row(record: &StepRecord, fold: Fold) -> bool {
    took_row(record, fold).is_some()
}

fn has_output(record: &StepRecord) -> bool {
    !body_lines(record.output.as_deref()).0.is_empty()
}

/// The words of a first row, without the time where the box says it on a row of its own.
pub fn drawn_head(record: &StepRecord, width: u16, fold: Fold) -> HeadWords {
    let mut head = head_words(record, width);
    if has_took_row(record, fold) {
        let took = record.ms.map(took_label);
        head.facts.retain(|fact| Some(fact) != took.as_ref());
    }
    head
}

/// The rows of what a step holds, under its title.
fn body_rows(
    record: &StepRecord,
    open: bool,
    wide: bool,
    room: usize,
    fold: Fold,
) -> Vec<StepLine> {
    match record.record.as_str() {
        "thinking" | "say" => spoken_rows(record, open, room, fold, ""),
        "task" => task_rows(record, open, room),
        "plan" => plan_rows(record, open, room),
        "tool" if open => open_tool_rows(record, wide, room, fold.boxed),
        "tool" if fold.boxed => boxed_tool_rows(record, wide, room),
        "tool" => folded_tool_rows(record, wide, room),
        _ => Vec::new(),
    }
}

/// The lines of a step that hold this text, case aside: 0 is its title, and the lines an open step
/// draws under it follow. A count of what was cut is no line of the step, so it never matches.
pub fn matching_lines(step: &RunStep, query: &str, wide: bool, fold: Fold) -> Vec<usize> {
    let query = query.to_lowercase();
    if query.is_empty() {
        return Vec::new();
    }
    let lines = find_lines(&step.record, wide, fold).into_iter().enumerate();
    lines
        .filter(|(_, line)| line.kind != StepLineKind::More)
        .filter(|(_, line)| line.text.to_lowercase().contains(&query))
        .map(|(at, _)| at)
        .collect()
}

/// The title and the lines under it, none of them wrapped, so a text is found over a line break
/// the width made.
fn find_lines(record: &StepRecord, wide: bool, fold: Fold) -> Vec<StepLine> {
    let title = StepLine::new(StepLineKind::Head, find_title(record).unwrap_or_default());
    let body = body_rows(record, true, wide, usize::MAX, fold);
    std::iter::once(title).chain(body).collect()
}

/// The words of a first row that are the step's own, absent where the view names the step itself.
/// An edit of several files names each of them under its first row.
pub fn find_title(record: &StepRecord) -> Option<String> {
    let several = record.files.as_ref().is_some_and(|files| files.len() > 1);
    let own = matches!(record.record.as_str(), "tool" | "task" | "note");
    (own && !several).then(|| head_words(record, u16::MAX).title)
}

/// The row of an open step on which the text found in one of its lines begins, counted from the
/// step's first row, which a folded step draws too.
pub fn match_row(step: &RunStep, line: usize, query: &str, width: u16, fold: Fold) -> usize {
    let record = &step.record;
    let room = body_room(record, width, fold);
    let whole = whole_title(record, &drawn_head(record, width, fold), width, room).len();
    let rows = step_rows_within(step, true, width, fold, false);
    let head = rows.iter().position(|row| row.kind == StepLineKind::Head);
    let head = head.unwrap_or(0);
    if line == 0 && whole == 0 {
        return 0;
    }
    let lines = find_lines(record, has_clock(width), fold);
    // Wrapping drops blanks alone, so the other characters say where in the rows a line stands.
    let solid = |text: &str| text.chars().filter(|c| !c.is_whitespace()).count();
    let mut row = head + if line == 0 { 1 } else { 1 + whole };
    for earlier in lines.iter().take(line).skip(1) {
        let mut left = solid(&earlier.text);
        loop {
            left = left.saturating_sub(rows.get(row).map_or(left, |row| solid(&row.text)));
            row += 1;
            if left == 0 {
                break;
            }
        }
    }
    let text = lines.get(line).map(|line| line.text.to_lowercase());
    let text = text.unwrap_or_default();
    let mut before = text
        .find(&query.to_lowercase())
        .map_or(0, |at| solid(&text[..at]));
    while let Some(here) = rows.get(row).map(|row| solid(&row.text)) {
        // A blank row between two paragraphs holds no character of the line.
        if before < here {
            break;
        }
        before -= here;
        row += 1;
    }
    row.min(rows.len().saturating_sub(1)) - head
}

/// The whole title under a first row that had to cut it, so an open step hides nothing.
fn whole_title(record: &StepRecord, head: &HeadWords, width: u16, room: usize) -> Vec<StepLine> {
    let fact = match record.state.as_deref() {
        // The time of a running step moves, so its widest usual form is set aside.
        Some("running") if has_clock(width) => "running 10m 00s".width(),
        Some("running") => "10m 00s".width(),
        _ => head.facts.join(" - ").width(),
    };
    // The files of an edit are named one by one under it.
    if record.files.as_ref().is_some_and(|files| files.len() > 1) {
        return Vec::new();
    }
    let whole = match (record.record.as_str(), record.kind.as_deref()) {
        ("tool", Some("read" | "edit")) => words_on_one_line(record.title.as_deref()),
        _ => head.title.clone(),
    };
    let column = body_column(record, width);
    let room_there = head_room(head.verb, &head.title, fact, width, column).0;
    if head.title != whole || head.title.width() > room_there {
        return wrapped(&whole, room, StepLineKind::Body).collect();
    }
    Vec::new()
}

/// Every row of a thought or of speech, wrapped to `room` cells, with the blanks between its parts.
pub fn whole_words(record: &StepRecord, room: usize) -> Vec<StepLine> {
    let fold = Fold {
        boxed: true,
        ..Fold::default()
    };
    let lead = match record.record.as_str() {
        "thinking" => THOUGHT_LEAD,
        _ => "",
    };
    spoken_rows(record, true, room, fold, lead)
}

/// A thought or speech, by the marks it was written with: its first rows, or all of them when it is
/// open or the final answer. In a small window the rows of a thought stand close, since its bar
/// already ties them together.
fn spoken_rows(
    record: &StepRecord,
    open: bool,
    room: usize,
    fold: Fold,
    lead: &str,
) -> Vec<StepLine> {
    let whole = open || is_final(record);
    let cut = record.cut.as_ref();
    let (mut lines, skipped) = body_lines(record.text.as_deref());
    let led = lines.first().filter(|_| !lead.is_empty()).map(|first| {
        // A list, a heading, a quote or a fence only reads as one at the start of its own line.
        let block = first.starts_with(['#', '-', '*', '+', '>', '`', '|', '~'])
            && !first.starts_with("**")
            || first
                .trim_start_matches(|c: char| c.is_ascii_digit())
                .starts_with(". ");
        match block {
            true => lead.to_string(),
            false => format!("{lead} {first}"),
        }
    });
    if let Some(led) = &led {
        match led == lead {
            true => lines.insert(0, led),
            false => lines[0] = led,
        }
    }
    // A folded text counts what was cut with the rows it hides.
    let place = cut
        .filter(|_| whole)
        .map(|cut| cut.at.saturating_sub(skipped));
    let (before, after) = lines.split_at(place.map_or(lines.len(), |at| at.min(lines.len())));
    let mut rows = md_rows(before, room);
    if whole {
        let gone = cut.and_then(cut_row);
        rows.extend(
            gone.iter()
                .flat_map(|row| wrapped(&row.text, room, row.kind)),
        );
    }
    rows.extend(md_rows(after, room));
    if record.record == "thinking" && !fold.boxed {
        rows.retain(|row| !row.is_blank());
    }
    match whole {
        true => rows,
        false => folded(rows, cut, fold.words),
    }
}

/// Lines written as markdown, wrapped to `room` cells.
///
/// The words of a row leave out the bar of a quote and the cells of a rule. The width decides how
/// often those stand, and a find counts the words of a line to know the rows it takes.
fn md_rows(lines: &[&str], room: usize) -> Vec<StepLine> {
    if lines.is_empty() {
        return Vec::new();
    }
    let text = lines.join("\n");
    let room = room.min(UNWRAPPED);
    let mut drawn = render(&text, room);
    // A symbol that a selector turns into an emoji is one cell to the wrap and two on the screen.
    if drawn.iter().any(|line| line.text().width() > room) {
        drawn = render(&text, room / 2);
    }
    drawn
        .into_iter()
        .map(|line| {
            let words = line.segs.iter();
            let words = words.filter(|seg| !matches!(seg.mark, Mark::QuoteBar | Mark::Rule));
            let words: String = words.map(|seg| seg.text.as_str()).collect();
            StepLine {
                md: (!line.segs.is_empty()).then_some(line),
                ..StepLine::new(StepLineKind::Body, words.trim_end())
            }
        })
        .collect()
}

/// The first wrapped rows of a text and the count of the rest.
fn first_rows(text: Option<&str>, room: usize) -> Vec<StepLine> {
    let rows = body_lines(text)
        .0
        .into_iter()
        .flat_map(|line| wrapped(line, room, StepLineKind::Body))
        .collect();
    folded(rows, None, FOLDED_WORDS[1])
}

/// The first rows of these and the count of the others. A single hidden row is shown, since the
/// row that counts it takes the same room.
fn folded(mut rows: Vec<StepLine>, cut: Option<&StepCut>, shown: usize) -> Vec<StepLine> {
    let hidden = rows.len().saturating_sub(shown);
    if hidden != 1 || is_cut(cut) {
        rows.truncate(shown);
        rows.extend(more_row(hidden, cut));
    }
    rows
}

/// The lines under the task's first one, which stands in its first row.
fn task_rows(record: &StepRecord, open: bool, room: usize) -> Vec<StepLine> {
    let (lines, skipped) = body_lines(record.text.as_deref());
    let rest = lines.get(1..).unwrap_or_default();
    let cut = record.cut.as_ref();
    if open {
        return with_cut(rest, cut, skipped + 1, room);
    }
    let rest = rest.iter();
    let rest = rest.map(|line| StepLine::new(StepLineKind::Body, line.trim()));
    folded(rest.collect(), cut, 0)
}

/// The items of a plan. The rows after an item's first one open on two spaces, which leaves the
/// column free that holds the marks and tells them from the next item.
fn plan_rows(record: &StepRecord, open: bool, room: usize) -> Vec<StepLine> {
    let items = record.items.as_deref().unwrap_or_default().iter();
    items
        .flat_map(|item| {
            let words = item.text.trim();
            let mut lines = match open {
                true => wrap_within(words, room.saturating_sub(MARK_COLUMN)),
                false => vec![words.to_string()],
            };
            for line in lines.iter_mut().skip(1) {
                *line = format!("  {line}");
            }
            let lines = lines.into_iter();
            lines.map(|text| StepLine::new(StepLineKind::Body, text))
        })
        .collect()
}

fn folded_tool_rows(record: &StepRecord, wide: bool, room: usize) -> Vec<StepLine> {
    match (record.state.as_deref(), record.kind.as_deref()) {
        (Some("ended"), _) => Vec::new(),
        (Some("denied"), _) => first_rows(record.why.as_deref(), room),
        (Some("failed"), _) => match last_line(record) {
            rows if rows.is_empty() => first_rows(record.why.as_deref(), room),
            rows => rows,
        },
        // Its first row already counts what it gave.
        (_, Some("read" | "search")) => Vec::new(),
        (_, Some("edit")) => folded_edit_rows(record, wide),
        _ => last_line(record),
    }
}

/// What a folded tool shows in its box: the end of its output, the change it made or why it was
/// refused.
fn boxed_tool_rows(record: &StepRecord, wide: bool, room: usize) -> Vec<StepLine> {
    match (record.state.as_deref(), record.kind.as_deref()) {
        (Some("denied"), _) => first_rows(record.why.as_deref(), room),
        (Some("failed"), _) if !has_output(record) => first_rows(record.why.as_deref(), room),
        (Some("failed"), _) => last_lines(record, room),
        (_, Some("read" | "search")) => Vec::new(),
        (_, Some("edit")) => boxed_edit_rows(record, wide),
        _ => last_lines(record, room),
    }
}

/// The last rows of a tool's output, wrapped, under the count of the lines that do not stand whole
/// under it.
///
/// Lines before a part the recorder took out never stand beside the lines after it, so the count
/// then takes them in.
fn last_lines(record: &StepRecord, room: usize) -> Vec<StepLine> {
    let (lines, skipped) = body_lines(record.output.as_deref());
    let cut = record.cut.as_ref().filter(|cut| is_cut(Some(cut)));
    let place = cut.map(|cut| cut.at.saturating_sub(skipped).min(lines.len()));
    // A part cut from the very end leaves the lines before it as the last ones there are.
    let after = place.filter(|place| *place < lines.len()).unwrap_or(0);
    // The rows from the last one up, each with how many lines go when it is the first one shown.
    let mut ends: Vec<(usize, StepLine)> = Vec::new();
    let mut start = lines.len();
    while start > after && ends.len() <= OUTPUT_LINES {
        start -= 1;
        let rows: Vec<StepLine> = wrapped(lines[start], room, StepLineKind::Body).collect();
        ends.extend(rows.into_iter().rev().map(|row| (start, row)));
    }
    // The row that counts one line takes the room of that line.
    let whole = start == 0 && cut.is_none() && ends.len() <= OUTPUT_LINES + 1;
    if !whole {
        ends.truncate(OUTPUT_LINES);
    }
    // The count takes only the lines with no row on screen.
    let hidden = ends.last().map_or(0, |(hidden, _)| *hidden);
    let gone = cut.filter(|_| place < Some(lines.len()));
    let mut rows = Vec::from_iter(earlier_row(hidden, gone));
    // A first line cut short with no line above it has no count, yet must not read as whole.
    let partly = !whole
        && lines.get(hidden).is_some_and(|line| {
            let kept = ends.iter().filter(|(at, _)| *at == hidden).count();
            kept < wrapped(line, room, StepLineKind::Body).count()
        });
    if rows.is_empty() && partly {
        rows.push(StepLine::new(StepLineKind::More, "part of a line above"));
    }
    rows.extend(ends.into_iter().rev().map(|(_, row)| row));
    rows.extend(cut.filter(|_| gone.is_none()).and_then(cut_row));
    rows
}

/// The row that counts the lines of a text above the ones shown.
pub fn earlier_lines(hidden: usize) -> Option<StepLine> {
    earlier_row(hidden, None)
}

/// The row over the end of an output that counts what stands before it.
fn earlier_row(hidden: usize, cut: Option<&StepCut>) -> Option<StepLine> {
    let cut = cut.cloned().unwrap_or_default();
    let text = match hidden.saturating_add(cut.lines) {
        // How much the CLI took is not known, so a count would claim too much.
        _ if cut.by_cli => return cut_row(&cut),
        0 => return cut_row(&cut),
        lines => lines_above(lines),
    };
    Some(StepLine::new(StepLineKind::More, text))
}

/// The last line of a tool's output that is not blank, and the count of the others.
fn last_line(record: &StepRecord) -> Vec<StepLine> {
    let cut = record.cut.as_ref();
    let lines = body_lines(record.output.as_deref()).0;
    // One line more takes the room of the row that would count it.
    let shown = if lines.len() == 2 && !is_cut(cut) {
        2
    } else {
        1
    };
    let words = lines.iter().rev().filter(|line| !line.trim().is_empty());
    let mut rows: Vec<StepLine> = words
        .take(shown)
        .map(|line| StepLine::new(StepLineKind::Body, line.trim_end()))
        .collect();
    rows.reverse();
    if !rows.is_empty() {
        rows.extend(more_row(lines.len() - rows.len(), cut));
    }
    rows
}

/// The changed lines of an edit, every one of them, and the one row that says what the recorder
/// or the CLI cut out of its patches.
fn folded_edit_rows(record: &StepRecord, wide: bool) -> Vec<StepLine> {
    let files = record.files.as_deref().unwrap_or_default();
    let mut changed: Vec<StepLine> = files
        .iter()
        .flat_map(|file| patch_rows(file, wide, PatchForm::Changes))
        .filter(is_change)
        .collect();
    let any = !changed.is_empty();
    // What the recorder or the CLI cut says so once, counting only what is really gone.
    changed.extend(cut_row(&cut_from(files)));
    if any && files.iter().any(is_so_far) {
        changed.insert(0, so_far_row());
    }
    changed
}

fn is_change(row: &StepLine) -> bool {
    matches!(row.kind, StepLineKind::Added | StepLineKind::Removed)
}

/// What was cut from the patches of all these files together.
fn cut_from(files: &[StepFile]) -> StepCut {
    let mut gone = StepCut::default();
    for cut in files.iter().flat_map(|file| &file.cut) {
        gone.lines = gone.lines.saturating_add(cut.lines);
        gone.chars = gone.chars.saturating_add(cut.chars);
        gone.by_cli |= cut.by_cli;
    }
    gone
}

/// The rows of an edit with the lines around each change, and the one row that says what the
/// recorder or the CLI cut out of its patches. No row count cuts the edit: every changed line
/// stands, so a change can never hide. The change leads, so few lines stand before the first one.
/// Several files are named one by one.
fn boxed_edit_rows(record: &StepRecord, wide: bool) -> Vec<StepLine> {
    let files = record.files.as_deref().unwrap_or_default();
    let mut rows = Vec::new();
    for file in files {
        let mut patch = patch_rows(file, wide, PatchForm::Around);
        if let Some(first) = patch.iter().position(is_change) {
            patch.drain(..first.saturating_sub(LINES_BEFORE_CHANGE));
        }
        if files.len() > 1 {
            rows.push(StepLine::new(StepLineKind::Body, file.path.as_str()));
        }
        rows.extend(patch);
    }
    let any = rows.iter().any(is_change);
    // What the recorder or the CLI cut says so once, counting only what is really gone.
    rows.extend(cut_row(&cut_from(files)));
    if any && files.iter().any(is_so_far) {
        rows.insert(0, so_far_row());
    }
    rows
}

/// Everything a tool step holds.
fn open_tool_rows(record: &StepRecord, wide: bool, room: usize, boxed: bool) -> Vec<StepLine> {
    let mut rows: Vec<StepLine> = body_lines(record.why.as_deref())
        .0
        .into_iter()
        .flat_map(|line| wrapped(line, room, StepLineKind::Body))
        .collect();
    let files = record.files.as_deref().unwrap_or_default();
    for file in files {
        // One file with a patch is named in the first row.
        if files.len() > 1 || file.patch.is_none() {
            let change = match file.change.as_str() {
                "add" => "added",
                "update" => "changed",
                "delete" => "deleted",
                other => other,
            };
            let words = format!("{change} {}", file.path);
            rows.extend(wrapped(words.trim(), room, StepLineKind::Body));
        }
        rows.extend(patch_rows(file, wide, PatchForm::Whole { room, boxed }));
    }
    // What an edit tool prints only repeats its patch, unless it failed.
    if record.state.as_deref() == Some("failed") || files.iter().all(|file| file.patch.is_none()) {
        rows.extend(whole_body(
            record.output.as_deref(),
            record.cut.as_ref(),
            room,
        ));
    }
    rows
}

/// Every line of a text, with the row that says what was cut at the place it was cut from.
fn whole_body(text: Option<&str>, cut: Option<&StepCut>, room: usize) -> Vec<StepLine> {
    let (lines, skipped) = body_lines(text);
    with_cut(&lines, cut, skipped, room)
}

/// Lines that start `skipped` lines into their text, wrapped, with the cut at its place.
fn with_cut(lines: &[&str], cut: Option<&StepCut>, skipped: usize, room: usize) -> Vec<StepLine> {
    let place = cut.map(|cut| cut.at.saturating_sub(skipped).min(lines.len()));
    let (before, after) = lines.split_at(place.unwrap_or(lines.len()));
    let rows = |lines: &[&str]| -> Vec<StepLine> {
        let rows = lines.iter();
        rows.flat_map(|line| wrapped(line, room, StepLineKind::Body))
            .collect()
    };
    let mut whole = rows(before);
    let gone = cut.and_then(cut_row);
    whole.extend(
        gone.iter()
            .flat_map(|row| wrapped(&row.text, room, row.kind)),
    );
    whole.extend(rows(after));
    whole
}

/// The lines of a text without the blank ones around it, and how many were left out before it.
fn body_lines(text: Option<&str>) -> (Vec<&str>, usize) {
    let text = text.unwrap_or_default().trim_end();
    let lines: Vec<&str> = text.split('\n').collect();
    let skipped = lines.iter().take_while(|line| line.trim().is_empty());
    let skipped = skipped.count();
    (lines[skipped..].to_vec(), skipped)
}

/// Whether a part of a text went before it was read.
fn is_cut(cut: Option<&StepCut>) -> bool {
    cut.is_some_and(|cut| cut.by_cli || cut.more || cut.lines > 0 || cut.chars > 0)
}

/// The row that counts what a folded step does not show.
fn more_row(hidden: usize, cut: Option<&StepCut>) -> Option<StepLine> {
    let cut = cut.cloned().unwrap_or_default();
    let text = match hidden.saturating_add(cut.lines) {
        // How much the CLI took or a command still prints is not known, so a count would claim too
        // much.
        _ if cut.by_cli || cut.more => return cut_row(&cut),
        // A single line is worth no count, and one that was cut cannot be shown.
        0 | 1 => return cut_row(&cut),
        lines => more_lines(lines),
    };
    Some(StepLine::new(StepLineKind::More, text))
}

/// The row that says what the recorder or the CLI took out of a text.
fn cut_row(cut: &StepCut) -> Option<StepLine> {
    cut_words(cut).map(|text| StepLine::new(StepLineKind::More, text))
}

/// One line as rows of at most `room` cells. The rows after the first keep the line's own indent,
/// so listed output still reads as a list. Every row of a line that opens on a cross says so.
fn wrapped(line: &str, room: usize, kind: StepLineKind) -> impl Iterator<Item = StepLine> {
    let words = line.trim_start_matches(' ').trim_end();
    let indent = (line.len() - line.trim_start_matches(' ').len()).min(room / 2);
    // A format width ends at 65,535, and the find reads a line whole with whatever indent it has.
    let blanks = " ".repeat(indent);
    let part = match words.starts_with(['✗', '×']) {
        true => PagePart::Output {
            failed: false,
            crossed: true,
        },
        false => PagePart::None,
    };
    wrap_within_joined(words, room - indent)
        .into_iter()
        .map(move |(text, join)| StepLine {
            part,
            join,
            ..StepLine::new(kind, format!("{blanks}{text}").trim_end())
        })
}

/// Text wrapped at a display width, by the rule `cut_to` cuts by.
fn wrap_within(text: &str, room: usize) -> Vec<String> {
    let rows = wrap_within_joined(text, room).into_iter();
    rows.map(|(row, _)| row).collect()
}

/// The rows of [`wrap_within`], each with how it joins the one above.
fn wrap_within_joined(text: &str, room: usize) -> Vec<(String, Join)> {
    // No character takes more cells than bytes, so this much text is one row.
    if text.len() <= room {
        return vec![(text.to_string(), Join::Line)];
    }
    let rows = wrap_joined(text, room);
    if rows.iter().any(|(row, _)| row.width() > room) {
        return wrap_joined(text, room / 2);
    }
    rows
}

// ───────────────────────────────────────────────────────────────────
// 6. ROWS UNDER A CALL ON THE CONVERSATION PAGE
// ───────────────────────────────────────────────────────────────────

/// The cells in front of a printed line on the page: the page's text column and two more.
const PAGE_OUTPUT_COLUMN: usize = 5;

/// The cells of a page row that a line of a change does not get, besides its line number: the
/// page's text column, the stem, the bar, the sign, the divider and the blanks around them.
const PAGE_CODE_TAKEN: usize = 12;

/// The rows under one call's own line on a page `width` wide and `height` high.
///
/// A finished call says how it ended and how much it printed. Open, it shows what it printed, and
/// in a window too low for all of it the end, under the count of the lines above. A failed call
/// shows that end also while folded.
pub fn page_tool_rows(step: &RunStep, open: bool, width: usize, height: u16) -> Vec<StepLine> {
    let record = &step.record;
    let room = width.saturating_sub(PAGE_OUTPUT_COLUMN + 1).max(2);
    if crate::state::opens_by_itself(record) {
        return page_edit_rows(record, open, width);
    }
    let state = record.state.as_deref();
    let running = matches!(state, Some("running") | None);
    let failed = state == Some("failed");
    let printed = has_output(record);
    let why = body_lines(record.why.as_deref()).0;
    let why = why.iter().filter(|line| !line.trim().is_empty());
    let why: Vec<StepLine> = why
        .flat_map(|line| wrapped(line, room, StepLineKind::Body))
        .map(|row| output_row(row.text, false, false))
        .collect();
    let files = record.files.as_deref().unwrap_or_default();
    // A change that did not go through still shows when opened, under the row that says so.
    let change =
        record.kind.as_deref() == Some("edit") && files.iter().any(|file| file.patch.is_some());
    let mut rows = Vec::new();
    if !running {
        let lead = match state {
            Some("ok") => "Done".to_string(),
            Some("failed") => record
                .exit
                .map_or_else(|| "Failed".to_string(), |exit| format!("Exit {exit}")),
            Some("denied") => "Denied".to_string(),
            Some("ended") => "Stopped".to_string(),
            _ => "Ended".to_string(),
        };
        let cut = record.cut.as_ref();
        let counted = !cut.is_some_and(|cut| cut.by_cli || cut.more);
        let gone = cut.map_or(0, |cut| cut.lines);
        let lines = match printed {
            true => body_lines(record.output.as_deref()).0.len() + gone,
            false => gone,
        };
        let words = match lines {
            _ if !counted => String::new(),
            0 if record.kind.as_deref() == Some("command") => " (no output)".to_string(),
            0 => String::new(),
            lines => format!(" ({})", count(lines, "line", "lines")),
        };
        let summary = |last: bool, words: String| StepLine {
            fact: lead.clone(),
            part: PagePart::Summary {
                last,
                failed,
                hint: last && (printed || change || !why.is_empty()),
            },
            ..StepLine::new(StepLineKind::Body, words)
        };
        if open && change {
            let (body, places, _) = change_rows(record, width);
            rows.push(summary(false, words));
            // The reason stands beside the stem, which runs on to the change.
            rows.extend(why.iter().cloned().map(|row| StepLine {
                part: PagePart::Stem,
                ..row
            }));
            rows.push(rule_row());
            rows.extend(body);
            rows.push(rule_row());
            let total = format!(" · {}", count(places, "place", "places"));
            rows.push(summary(true, total));
        } else {
            rows.push(summary(true, words));
            // Why a call did not run is the whole of what it has to say, so it never folds.
            rows.extend(why);
        }
    } else {
        rows.extend(why);
    }
    if open && (running || !change) {
        for file in files {
            let words = file_words(file, state == Some("ok"));
            let words = wrapped(&words, room, StepLineKind::Body);
            rows.extend(words.map(|row| output_row(row.text, false, false)));
        }
    }
    if printed && (open || failed) {
        let short = !open || height < AIR_FROM_ROWS;
        let output = match short {
            true => last_lines(record, room),
            false => whole_body(record.output.as_deref(), record.cut.as_ref(), room),
        };
        rows.extend(printed_rows(output, failed));
    } else if open && running {
        let cut = record.cut.as_ref().and_then(cut_row);
        rows.extend(cut.map(|row| output_row(row.text, false, false)));
    }
    if open && !running && printed {
        if let Some(took) = record.ms.map(took_label) {
            rows.push(output_row(format!("Took {took}"), false, false));
        }
    }
    rows
}

fn output_row(text: String, failed: bool, crossed: bool) -> StepLine {
    StepLine {
        part: PagePart::Output { failed, crossed },
        ..StepLine::new(StepLineKind::Body, text)
    }
}

/// The wrapped rows of an output as page rows. A row that wrapped off a line with a cross keeps
/// the cross's ink.
fn printed_rows(rows: Vec<StepLine>, failed: bool) -> Vec<StepLine> {
    rows.into_iter()
        .map(|row| {
            if row.kind == StepLineKind::More && row.text.ends_with(" above") {
                return StepLine {
                    part: PagePart::Above,
                    ..row
                };
            }
            let cross = failed && matches!(row.part, PagePart::Output { crossed: true, .. });
            output_row(row.text, failed, cross)
        })
        .collect()
}

/// A file of an edit and what happens to it, in the app's words. A change that is not known to be
/// made reads as one still to make.
fn file_words(file: &StepFile, made: bool) -> String {
    let change = match (file.change.as_str(), made) {
        ("add", true) => "added",
        ("update", true) => "changed",
        ("delete", true) => "deleted",
        ("add", false) => "to add",
        ("update", false) => "to change",
        ("delete", false) => "to delete",
        (other, _) => other,
    };
    format!("{change} {}", file.path).trim().to_string()
}

fn rule_row() -> StepLine {
    StepLine {
        part: PagePart::Rule,
        ..StepLine::new(StepLineKind::Body, "")
    }
}

/// The rows of a change that stand between its two rules, with how many places it changes and
/// the first changed line. A file without a patch is named, so it never goes unseen.
fn change_rows(record: &StepRecord, width: usize) -> (Vec<StepLine>, usize, Option<usize>) {
    let files = record.files.as_deref().unwrap_or_default();
    let made = record.state.as_deref() == Some("ok");
    let room = width.saturating_sub(PAGE_OUTPUT_COLUMN + 1).max(2);
    let mut places = 0;
    let mut first = None;
    let mut body = Vec::new();
    for file in files {
        if file.patch.is_none() {
            let words = file_words(file, made);
            body.extend(wrapped(&words, room, StepLineKind::Body));
            continue;
        }
        let lines = patch_lines(file);
        let hunks = lines
            .iter()
            .filter(|line| matches!(line, PatchLine::Hunk(_)));
        places += hunks.count().max(1);
        first = first.or_else(|| {
            lines.iter().find_map(|line| match line {
                PatchLine::Code {
                    kind: StepLineKind::Added | StepLineKind::Removed,
                    number,
                    ..
                } => *number,
                _ => None,
            })
        });
        if files.len() > 1 {
            body.push(StepLine::new(StepLineKind::Body, file.path.as_str()));
        }
        let room = width.saturating_sub(PAGE_CODE_TAKEN);
        body.extend(patch_rows(file, true, PatchForm::Page { room }));
    }
    let any = body.iter().any(is_change);
    body.extend(cut_row(&cut_from(files)));
    if any && files.iter().any(is_so_far) {
        body.insert(0, so_far_row());
    }
    // A row that is no line of code stands beside the stem.
    for row in &mut body {
        if row.part != PagePart::Code {
            row.part = PagePart::Stem;
            row.text = row.text.trim_start().to_string();
        }
    }
    (body, places, first)
}

/// The rows of a change: open, the changed lines between two rules under where they stand, and
/// folded one row that says as much.
fn page_edit_rows(record: &StepRecord, open: bool, width: usize) -> Vec<StepLine> {
    let files = record.files.as_deref().unwrap_or_default();
    let (body, places, first) = change_rows(record, width);
    let counts = changed_label(record).unwrap_or_else(|| "Changed".to_string());
    let place = match (files.len(), places, first) {
        (1, 1, Some(line)) => format!(" at line {line}"),
        (1, places, _) => format!(" in {}", count(places, "place", "places")),
        (files, ..) => format!(" in {}", count(files, "file", "files")),
    };
    let summary = |last: bool, hint: bool, words: String| StepLine {
        fact: counts.clone(),
        part: PagePart::Summary {
            last,
            failed: false,
            hint,
        },
        ..StepLine::new(StepLineKind::Body, words)
    };
    if !open {
        return vec![summary(true, true, place)];
    }
    let total = format!(" · {}", count(places, "place", "places"));
    let mut rows = vec![summary(false, false, place), rule_row()];
    rows.extend(body);
    rows.push(rule_row());
    rows.push(summary(true, false, total));
    rows
}

// ───────────────────────────────────────────────────────────────────
// 7. SENTENCES ABOUT THE RUN
// ───────────────────────────────────────────────────────────────────

/// The name people know a runtime by.
pub fn runtime_name(kind: &str) -> String {
    match kind {
        "cli-codex" => "Codex",
        "cli-claude-code" => "Claude Code",
        "cli-opencode" => "OpenCode",
        "cli-pi" => "Pi",
        "cli-mistral-vibe" => "Mistral Vibe",
        other => other,
    }
    .to_string()
}

/// What the view says about the run it shows: the rows over the first step and the rows under the
/// last one, each wrapped to `room` cells. They scroll with the steps, so on a small screen they
/// take no row from them.
pub fn note_rows(state: &State, width: u16, room: usize) -> (Vec<StepLine>, Vec<StepLine>) {
    let steps = &state.steps;
    let mut above = Vec::new();
    if steps.dropped > 0 {
        above.extend(note(&not_shown(steps.dropped), room));
    }
    if let Some(words) = no_thinking(state) {
        // The sentence starts at the left edge, one cell in, with a mark of its own.
        let room = usize::from(width).saturating_sub(1 + MARK_COLUMN).max(1);
        above.extend(wrap_note(&words, room, StepLineKind::NoThinking));
    }
    let mut below = Vec::new();
    if steps.unread > 0 {
        let lines = count(steps.unread, "line", "lines");
        below.extend(note(&format!("{lines} could not be read."), room));
    }
    let reading = steps.reader == ReaderState::Reading;
    let unread = steps.run.is_none() && steps.steps.is_empty();
    match &steps.outcome {
        _ if state.live_unsupported => {
            below.extend(note("This bots runtime has no live view yet", room));
        }
        // With steps to show the status row says it, so no step moves.
        _ if steps.failing => {
            let words = "The steps could not be read. The run is not affected.";
            below.extend(note(words, room).into_iter().filter(|_| unread));
        }
        None if reading && unread => below.extend(note("Reading the steps.", room)),
        None if reading => below.extend(now_row(state, width)),
        None | Some(FollowEnd::Ended | FollowEnd::NoVerb | FollowEnd::Failed(_)) => {}
        Some(FollowEnd::NoEnd) => below.extend(note(
            "The run ended without a last record. Open steps may be incomplete.",
            room,
        )),
        Some(FollowEnd::NothingKept) => below.extend(note(NOT_KEPT, room)),
        Some(FollowEnd::NoRun) => below.extend(note("This bot has no run yet.", room)),
        Some(FollowEnd::NewerFormat) => below.extend(note(
            "These steps use a newer format. Rebuild bots ui to read them.",
            room,
        )),
    }
    below.extend(asks_row(state));
    (above, below)
}

/// Whether words of a thought arrived. A thought without words then gets a row that says so.
pub fn has_thoughts(state: &State) -> bool {
    let mut steps = state.steps.steps.iter().map(|step| &step.record);
    steps.any(|record| record.record == "thinking" && !is_wordless(record))
}

/// Why a run that is over shows no thinking, in no more words than are known. Nothing is said while
/// it works, since a thought may still come, or once a step left that may have been one.
fn no_thinking(state: &State) -> Option<String> {
    let steps = &state.steps;
    if steps.end.is_none() || steps.dropped > 0 || has_thoughts(state) {
        return None;
    }
    let withheld = steps.steps.iter().any(|step| is_wordless(&step.record));
    Some(match steps.usage().thinking_tokens {
        Some(tokens) if tokens > 0 => {
            let tokens = usize::try_from(tokens).unwrap_or(usize::MAX);
            let noun = if tokens == 1 { "token" } else { "tokens" };
            let used = format!("It used {} thinking {noun}.", grouped(tokens));
            format!("This model does not share its thinking. {used}")
        }
        _ if withheld => "This model does not share its thinking.".to_string(),
        Some(_) => "The model reported no thinking in this run.".to_string(),
        None => "No thinking arrived in this run.".to_string(),
    })
}

/// The row that says what a run does while no tool runs and no record comes.
///
/// A runtime that names a tool at its start leaves only the model. Of one that names it at its end
/// nobody can say what runs, so the row says no more than that.
fn now_row(state: &State, width: u16) -> Option<StepLine> {
    let steps = &state.steps;
    let run = steps.run.as_ref().filter(|_| !state.live_over())?;
    let records = steps.steps.iter().map(|step| &step.record);
    let runs = |record: &StepRecord| record.state.as_deref() == Some("running");
    if records
        .clone()
        .any(|record| record.record == "tool" && runs(record))
    {
        return None;
    }
    let newest = records
        .chain(&steps.usage_records)
        .chain([run])
        .max_by_key(|record| record.seq)?;
    let at = parse_utc(&newest.at)?;
    let quiet = state.now.saturating_sub(at);
    if quiet < SILENT_FROM_MS {
        return None;
    }
    let names_start = run.shares.as_ref().and_then(|shares| shares.tool_start) == Some(true);
    let asks_again = newest.record == "note" && newest.level.as_deref() == Some("warn");
    let (verb, long, short) = match (names_start, asks_again) {
        (true, true) => ("Model", "waiting for the provider", "waiting"),
        (true, false) => ("Model", "thinking or writing", "at work"),
        (false, _) => ("Busy", "no new step", "no new step"),
    };
    let fact = elapsed_label(quiet);
    let taken = text_column(width) + verb_column(width) + 2 + fact.width();
    let words = match taken + long.width() <= usize::from(width) {
        true => long,
        false => short,
    };
    Some(StepLine {
        at: Some(at),
        verb,
        fact,
        ..StepLine::new(StepLineKind::Busy, words)
    })
}

/// The question a run ended on, as its last row.
fn asks_row(state: &State) -> Option<StepLine> {
    let item = state.live_question()?;
    let asked = item.facts.asked.as_deref().unwrap_or(&item.question);
    let line = asked.lines().map(str::trim).find(|line| !line.is_empty());
    let end = state.steps.end.as_ref().map(|end| end.at.as_str());
    Some(StepLine {
        at: end.and_then(parse_utc).or_else(|| parse_utc(&item.at)),
        verb: "Asks",
        ..StepLine::new(StepLineKind::Asks, printable(line.unwrap_or_default()))
    })
}

/// One sentence, wrapped.
fn note(words: &str, room: usize) -> Vec<StepLine> {
    wrap_note(words, room, StepLineKind::Note)
}

/// A sentence whose rows after the first open on a space, which tells them from the next sentence.
fn wrap_note(words: &str, room: usize, kind: StepLineKind) -> Vec<StepLine> {
    let mut rows = Vec::new();
    for line in wrap_within(words, room) {
        let lead = if rows.is_empty() { "" } else { " " };
        rows.push(StepLine::new(kind, format!("{lead}{line}")));
    }
    rows
}

// ───────────────────────────────────────────────────────────────────
// 8. PATCHES
// ───────────────────────────────────────────────────────────────────

fn is_so_far(file: &StepFile) -> bool {
    let patch = file.patch.as_deref().unwrap_or_default();
    patch.lines().next() == Some(SO_FAR_LINE)
}

fn so_far_row() -> StepLine {
    StepLine::new(StepLineKind::Body, SO_FAR_LINE.trim_start_matches("# "))
}

/// The lines of one file's patch.
///
/// The lines a diff tool writes before a hunk leave, since the step names the file itself. A patch
/// without hunks keeps every line, and only its line numbers are not known.
fn patch_lines(file: &StepFile) -> Vec<PatchLine<'_>> {
    let patch = file.patch.as_deref().unwrap_or_default();
    let patch = patch.trim_end_matches('\n');
    if patch.is_empty() {
        return Vec::new();
    }
    let has_hunks = patch.lines().any(|line| line.starts_with("@@"));
    let mut in_hunk = !has_hunks;
    // The next line's number before and after the edit, and how many lines the hunk still holds.
    let mut numbers: Option<(usize, usize)> = None;
    let mut left: Option<(usize, usize)> = None;
    let mut rows = Vec::new();
    for (at, line) in patch.split('\n').enumerate() {
        if let Some(cut) = file.cut.as_ref().filter(|cut| cut.at == at) {
            rows.extend(cut_row(cut).map(PatchLine::About));
            // Nobody counted the lines of this hunk that went, so the numbers stop here.
            (in_hunk, numbers, left) = (true, None, None);
        }
        if at == 0 && line == SO_FAR_LINE {
            rows.push(PatchLine::About(so_far_row()));
            continue;
        }
        if line.starts_with("@@") {
            let hunk = hunk_ranges(line);
            in_hunk = true;
            numbers = hunk.map(|((old, _), (new, _))| (old, new));
            left = hunk.map(|((_, old), (_, new))| (old, new));
            let text = match hunk {
                Some((old, new)) => {
                    format!("@@ {},{} → {},{} @@", old.0, old.1, new.0, new.1)
                }
                None => line.to_string(),
            };
            rows.push(PatchLine::Hunk(text));
            continue;
        }
        // After a whole hunk a patch of several parts names the next file.
        if left == Some((0, 0))
            && (line.starts_with("--- ") || !line.starts_with(['+', '-', ' ', '\\']))
        {
            in_hunk = false;
        }
        if !in_hunk {
            continue;
        }
        let (kind, text) = match line.split_at_checked(1) {
            Some(("+", text)) => (StepLineKind::Added, text),
            Some(("-", text)) => (StepLineKind::Removed, text),
            Some((" ", text)) => (StepLineKind::Body, text),
            _ => (StepLineKind::Body, line),
        };
        // The note about a missing line feed at the end of a file is no line of it.
        let step = match kind {
            _ if line.starts_with('\\') => (0, 0),
            StepLineKind::Added => (0, 1),
            StepLineKind::Removed => (1, 0),
            _ => (1, 1),
        };
        rows.push(PatchLine::Code {
            kind,
            number: numbers
                .filter(|_| step != (0, 0))
                .map(|(old, new)| if step.1 == 0 { old } else { new }),
            text,
        });
        numbers =
            numbers.map(|(old, new)| (old.saturating_add(step.0), new.saturating_add(step.1)));
        left = left.map(|(old, new)| (old.saturating_sub(step.0), new.saturating_sub(step.1)));
    }
    // A cut at the very end stands after the last line.
    if let Some(cut) = (file.cut.as_ref()).filter(|cut| cut.at > patch.matches('\n').count()) {
        rows.extend(cut_row(cut).map(PatchLine::About));
    }
    rows
}

/// The first line and the length of both sides of a hunk header such as `@@ -40,5 +40,7 @@`.
fn hunk_ranges(line: &str) -> Option<((usize, usize), (usize, usize))> {
    let range = |part: &str, sign: char| {
        let part = part.strip_prefix(sign)?;
        // A side of one line leaves its length out.
        let (start, length) = part.split_once(',').unwrap_or((part, "1"));
        Some((start.parse().ok()?, length.parse().ok()?))
    };
    let mut parts = line.split(' ').skip(1);
    Some((range(parts.next()?, '-')?, range(parts.next()?, '+')?))
}

/// Which rows of a patch are wanted.
#[derive(Clone, Copy, PartialEq, Eq)]
enum PatchForm {
    /// The changed lines are, whole.
    Changes,
    /// The changed lines and the ones around them are, whole, with dots between two hunks.
    Around,
    /// The rows `Around` gives, each with its gutter apart from its code.
    Page { room: usize },
    /// Every line is, wrapped to `room` cells. In a box each opens on its sign, as in `Around`.
    Whole { room: usize, boxed: bool },
}

/// The characters of a line that are not blank, each with whether it changed and whether the
/// blanks in front of it did. Wrapping drops blanks alone, so they carry the marks over a wrap.
fn solid_marks(line: &str, changed: &[Range<usize>]) -> Vec<(bool, bool)> {
    let mut solid = Vec::new();
    let mut from = None;
    for (at, _) in line.char_indices().filter(|(_, c)| !c.is_whitespace()) {
        let part = changed.iter().position(|part| part.contains(&at));
        solid.push((part.is_some(), part.is_some() && part == from));
        from = part;
    }
    solid
}

/// The changed parts of a row whose code starts at byte `lead`, taking its characters off `solid`.
fn row_marks(
    text: &str,
    lead: usize,
    solid: &mut impl Iterator<Item = (bool, bool)>,
) -> Vec<Range<usize>> {
    let mut parts: Vec<Range<usize>> = Vec::new();
    for (at, c) in text.char_indices().skip_while(|(at, _)| *at < lead) {
        if c.is_whitespace() {
            continue;
        }
        let end = at + c.len_utf8();
        match (solid.next(), parts.last_mut()) {
            (Some((true, true)), Some(part)) => part.end = end,
            (Some((true, _)), _) => parts.push(at..end),
            _ => {}
        }
    }
    parts
}

/// The most pairs of a removed and an added line that are looked at in one block of changes.
const MOST_LINE_PAIRS: usize = 64;

/// How much of a line two versions of it share, in characters that are not blank. None where they
/// do not read as one line before and after a change: that takes two thirds of the old line and a
/// third of the new one.
fn shared_by(old: (&str, &[Range<usize>]), new: (&str, &[Range<usize>])) -> Option<usize> {
    let solid = |text: &str| text.chars().filter(|c| !c.is_whitespace()).count();
    let share = |(text, changed): (&str, &[Range<usize>])| {
        let gone: usize = changed.iter().map(|part| solid(&text[part.clone()])).sum();
        (solid(text) - gone, solid(text))
    };
    let ((old_kept, old_all), (new_kept, new_all)) = (share(old), share(new));
    (old_kept > 0 && old_kept * 3 >= old_all * 2 && new_kept * 3 >= new_all).then_some(old_kept)
}

/// The changed parts of every line. One line that took the place of one line alone is compared with
/// it. In a larger block each removed line is compared with the added line that shares the most with
/// it, in their order, and a line without such a partner is new or gone as a whole.
fn changed_parts(lines: &[PatchLine]) -> Vec<Vec<Range<usize>>> {
    let kind = |at: usize| match lines.get(at) {
        Some(PatchLine::Code { kind, .. }) => *kind,
        _ => StepLineKind::More,
    };
    let words = |at: usize| match &lines[at] {
        PatchLine::Code { text, .. } => &text[..],
        _ => "",
    };
    let end_of = |from: usize, wanted: StepLineKind| {
        (from..lines.len())
            .find(|at| kind(*at) != wanted)
            .unwrap_or(lines.len())
    };
    let mut parts = vec![Vec::new(); lines.len()];
    let mut at = 0;
    while at < lines.len() {
        let added = end_of(at, StepLineKind::Removed);
        let end = end_of(added, StepLineKind::Added);
        let (gone, new) = (added - at, end - added);
        if gone == 1 && new == 1 {
            (parts[at], parts[added]) = changed_words(words(at), words(added));
        } else if gone * new <= MOST_LINE_PAIRS {
            let mut from = added;
            for old in at..added {
                let mut partner: Option<(usize, _, _)> = None;
                let mut most = 0;
                for new in from..end {
                    let (before, after) = changed_words(words(old), words(new));
                    let shared = shared_by((words(old), &before), (words(new), &after));
                    if shared.is_some_and(|shared| shared > most) {
                        most = shared.unwrap_or_default();
                        partner = Some((new, before, after));
                    }
                }
                if let Some((new, before, after)) = partner {
                    (parts[old], parts[new]) = (before, after);
                    from = new + 1;
                }
            }
        }
        at = end.max(at + 1);
    }
    parts
}

/// The rows of one file's patch in the wanted form.
///
/// The indent every shown line shares leaves, since it only pushes the code to the right. In a box a
/// line opens on its sign and then its number, as in Pi. In a small window the sign stands after
/// the number, and a narrow row drops the numbers.
fn patch_rows(file: &StepFile, wide: bool, form: PatchForm) -> Vec<StepLine> {
    let lines = patch_lines(file);
    let changed = changed_parts(&lines);
    let signs_first = matches!(
        form,
        PatchForm::Around | PatchForm::Whole { boxed: true, .. }
    );
    // On the page the change leads: the lines in front of it say nothing the summary has not.
    let from = match form {
        PatchForm::Page { .. } => lines
            .iter()
            .position(|line| {
                matches!(
                    line,
                    PatchLine::Code {
                        kind: StepLineKind::Added | StepLineKind::Removed,
                        ..
                    }
                )
            })
            .unwrap_or(0),
        _ => 0,
    };
    let mut shared: Option<usize> = None;
    let mut last = 0;
    for line in lines.iter().skip(from) {
        let PatchLine::Code { kind, number, text } = line else {
            continue;
        };
        // Where the changed lines stand alone only they share an indent.
        if form == PatchForm::Changes && *kind == StepLineKind::Body {
            continue;
        }
        last = last.max(number.unwrap_or(0));
        if !text.trim().is_empty() {
            let indent = text.len() - text.trim_start_matches(' ').len();
            shared = Some(shared.map_or(indent, |shared| shared.min(indent)));
        }
    }
    let shared = shared.unwrap_or(0);
    // Two digits at least, so the code of a short file does not stand closer to the edge.
    let digits = last.to_string().len().max(2);
    let mut rows = Vec::new();
    for (line, changed) in lines.into_iter().zip(changed).skip(from) {
        let (kind, number, text) = match (line, form) {
            (PatchLine::Code { kind, number, text }, _) => (kind, number, text),
            (PatchLine::About(row), PatchForm::Whole { room, .. }) => {
                rows.extend(wrapped(&row.text, room, row.kind));
                continue;
            }
            (PatchLine::Hunk(text), PatchForm::Whole { room, .. }) => {
                rows.extend(wrapped(&text, room, StepLineKind::Body));
                continue;
            }
            // The one who folds the edit says once what holds for all its files.
            (PatchLine::About(_), _) => continue,
            (PatchLine::Hunk(_), _) => {
                if !rows.is_empty() && form == PatchForm::Around {
                    let lead = if last > 0 { digits + 2 } else { 2 };
                    let dots = format!("{:lead$}...", "");
                    rows.push(StepLine::new(StepLineKind::Body, dots));
                }
                continue;
            }
        };
        if let PatchForm::Page { room } = form {
            let sign = match kind {
                StepLineKind::Added => '+',
                StepLineKind::Removed => '-',
                _ => ' ',
            };
            let code = text.get(shared..).unwrap_or_default().trim_end();
            let number = number.map_or(String::new(), |number| number.to_string());
            let mut solid = solid_marks(text, &changed).into_iter();
            let gutter = format!("{number:>digits$}{sign}");
            let inner = room.saturating_sub(digits).max(2);
            for (at, line) in wrapped(code, inner, kind).enumerate() {
                rows.push(StepLine {
                    changed: row_marks(&line.text, 0, &mut solid),
                    // A row that goes on has a blank gutter.
                    fact: match at {
                        0 => gutter.clone(),
                        _ => " ".repeat(gutter.len()),
                    },
                    part: PagePart::Code,
                    join: line.join,
                    ..StepLine::new(kind, line.text)
                });
            }
            continue;
        }
        let mut solid = solid_marks(text, &changed).into_iter();
        let mut row = |text: String, lead: usize| {
            let text = text.trim_end();
            StepLine {
                changed: row_marks(text, lead, &mut solid),
                ..StepLine::new(kind, text)
            }
        };
        let sign = match kind {
            StepLineKind::Added => '+',
            StepLineKind::Removed => '-',
            _ => ' ',
        };
        let code = text.get(shared..).unwrap_or_default();
        let lead = match number {
            _ if last == 0 => format!("{sign} "),
            Some(number) if signs_first => format!("{sign}{number:>digits$} "),
            None if signs_first => format!("{sign}{:digits$} ", ""),
            _ if !wide => format!("{sign} "),
            Some(number) => format!("  {number:>digits$} {sign} "),
            None => format!("  {:digits$} {sign} ", ""),
        };
        let PatchForm::Whole { room, .. } = form else {
            rows.push(row(format!("{lead}{code}"), lead.len()));
            continue;
        };
        let under = " ".repeat(lead.len());
        let inner = room.saturating_sub(lead.len()).max(2);
        for (at, line) in wrapped(code, inner, kind).enumerate() {
            let lead = if at == 0 { &lead } else { &under };
            rows.push(row(format!("{lead}{}", line.text), lead.len()));
        }
    }
    rows
}

// ───────────────────────────────────────────────────────────────────
// 9. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::text::words::MORE_CAME;

    use crate::model::{StatusPayload, StatusRow};
    use crate::state::{Remote, Size, StepStore};

    /// The step one JSON record gives once the store has cleaned it.
    fn step(record: serde_json::Value) -> RunStep {
        let mut store = StepStore::default();
        store.add(serde_json::from_value(record).expect("a record"));
        store.steps.pop_front().expect("a step")
    }

    /// The rows as text, the kind of each patch or count row in front of it.
    fn rows(record: serde_json::Value, open: bool, width: u16) -> Vec<String> {
        let rows = step_rows(&step(record), open, width).into_iter();
        rows.map(|row| match row.kind {
            StepLineKind::Head | StepLineKind::Body => row.text,
            kind => format!("{kind:?}| {}", row.text),
        })
        .collect()
    }

    fn state(cols: u16, rows: u16) -> State {
        let bot = StatusRow {
            kind: "bot".to_string(),
            ..StatusRow::default()
        };
        State {
            size: Size { cols, rows },
            status: Remote {
                rows: StatusPayload {
                    rows: vec![bot.clone(), bot],
                    ..StatusPayload::default()
                },
                ..Remote::default()
            },
            // The live view is not a conversation, so the frame keeps its bands and title row.
            live: Some(crate::state::LiveView::default()),
            ..State::default()
        }
    }

    /// Below 100 columns the view takes the whole screen, and from there the page's region.
    #[test]
    fn areas_at_each_width_step() {
        let small = areas(&state(24, 8));
        assert_eq!(small.title, Rect::new(1, 0, 22, 1));
        assert_eq!(small.strip, None);
        assert_eq!(small.steps, Rect::new(1, 2, 22, 3));
        assert_eq!(small.status, Rect::new(1, 6, 22, 1));

        let phone = areas(&state(59, 24));
        assert_eq!(phone.strip, None);
        assert_eq!(phone.steps, Rect::new(1, 2, 57, 19));
        assert!(!has_clock(phone.steps.width));

        for cols in [60, 99] {
            let middle = areas(&state(cols, 24));
            assert_eq!(middle.strip, Some(Rect::new(1, 2, cols - 2, 1)));
            assert_eq!(middle.steps, Rect::new(1, 4, cols - 2, 17));
            assert!(has_clock(middle.steps.width));
            assert_eq!(areas(&state(cols, 23)).strip, None);
        }

        let mut alone = state(80, 24);
        alone.status.rows.rows.pop();
        assert_eq!(areas(&alone).strip, None, "no other bot to name");

        let wide = areas(&state(100, 24));
        let page = state_split(&state(100, 24)).main;
        assert_eq!(wide.title, Rect { height: 1, ..page });
        assert_eq!(wide.strip, None);
        assert_eq!(wide.steps, Rect::new(page.x, 4, page.width, 17));
        assert_eq!(wide.status, Rect::new(1, 22, 98, 1));
        assert!(has_clock(wide.steps.width));
    }

    /// No size gives a part outside its frame, down to an empty one.
    #[test]
    fn areas_never_leave_the_frame() {
        for cols in (0..=130).step_by(5) {
            for rows in 0..=30 {
                let areas = areas(&state(cols, rows));
                assert!(areas.steps.right() <= cols.max(1), "{cols}x{rows}");
                assert!(areas.steps.height <= rows, "{cols}x{rows}");
                if rows >= 8 {
                    assert!(areas.steps.height > 0, "{cols}x{rows}");
                    assert!(areas.steps.bottom() < areas.status.y, "{cols}x{rows}");
                }
            }
        }
    }

    /// A failed command of 26 lines shows its last one and counts the rest at every width. Open, it
    /// shows every line.
    #[test]
    fn a_failed_command_folds_to_its_last_lines() {
        let output: Vec<String> = (1..=26).map(|line| format!("line {line}")).collect();
        let failed = serde_json::json!({
            "type": "tool", "id": "c", "kind": "command", "title": "npm run lint",
            "state": "failed", "exit": 1, "ms": 4000, "output": output.join("\n"),
        });
        for width in [38, 78] {
            assert_eq!(
                rows(failed.clone(), false, width),
                ["Run npm run lint", "line 26", "More| 25 more lines", ""]
            );
            assert_eq!(rows(failed.clone(), true, width).len(), 28);
        }
    }

    fn edit() -> serde_json::Value {
        serde_json::json!({
            "type": "tool", "id": "e", "kind": "edit", "title": "src/checkout/address-form.tsx",
            "state": "ok", "files": [{
                "path": "src/checkout/address-form.tsx", "change": "update",
                "patch": "diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -40,5 +40,8 @@ form\n   \
                          const result = await lookup(postcode);\n \n-  if (!result) return null;\n\
                          +  if (result.timedOut) {\n+    return <AddressRetry />;\n+  }\n\
                          +  track(result);\n   return <AddressFields value={result} />;\n \n\
                          diff --git a/y b/y\n--- a/y\n+++ b/y",
            }],
        })
    }

    /// An edit shows every changed line with its numbers, or bare ones on a narrow row.
    #[test]
    fn an_edit_shows_every_changed_line() {
        assert_eq!(
            rows(edit(), false, 78),
            [
                "Edit src/checkout/address-form.tsx",
                "Removed|   42 - if (!result) return null;",
                "Added|   42 + if (result.timedOut) {",
                "Added|   43 +   return <AddressRetry />;",
                "Added|   44 + }",
                "Added|   45 + track(result);",
                "",
            ]
        );
        assert_eq!(
            rows(edit(), false, 38),
            [
                "Edit address-form.tsx",
                "Removed| - if (!result) return null;",
                "Added| + if (result.timedOut) {",
                "Added| +   return <AddressRetry />;",
                "Added| + }",
                "Added| + track(result);",
                "",
            ]
        );
        assert_eq!(head_words(&step(edit()).record, 78).facts, ["+4 -1"]);
    }

    /// An open edit is its diff: the hunk, the lines around the change and none of the lines a
    /// diff tool writes about the file.
    #[test]
    fn an_open_edit_is_its_diff() {
        assert_eq!(
            rows(edit(), true, 78),
            [
                "Edit src/checkout/address-form.tsx",
                "@@ 40,5 → 40,8 @@",
                "  40   const result = await lookup(postcode);",
                "  41",
                "Removed|   42 - if (!result) return null;",
                "Added|   42 + if (result.timedOut) {",
                "Added|   43 +   return <AddressRetry />;",
                "Added|   44 + }",
                "Added|   45 + track(result);",
                "  46   return <AddressFields value={result} />;",
                "  47",
                "",
            ]
        );
    }

    /// An edit without a patch names its files, and a patch without hunks keeps its lines without
    /// numbers.
    #[test]
    fn an_edit_with_less_than_a_patch_still_shows() {
        let bare = serde_json::json!({
            "type": "tool", "kind": "edit", "title": "a/one.rs, b/two.rs", "state": "ok",
            "files": [{"path": "a/one.rs", "change": "update"}, {"path": "b/two.rs", "change": "add"}],
        });
        assert_eq!(
            rows(bare.clone(), false, 78),
            ["Edit 2 files: one.rs, two.rs"]
        );
        assert_eq!(
            rows(bare, true, 78),
            [
                "Edit 2 files: one.rs, two.rs",
                "changed a/one.rs",
                "added b/two.rs",
                ""
            ]
        );
        let no_hunk = serde_json::json!({
            "type": "tool", "kind": "edit", "title": "one.rs", "state": "ok",
            "files": [{"path": "one.rs", "change": "update", "patch": "-old\n+new\nplain"}],
        });
        assert_eq!(
            rows(no_hunk.clone(), false, 78),
            ["Edit one.rs", "Removed| - old", "Added| + new", ""]
        );
        assert_eq!(
            rows(no_hunk, true, 78),
            [
                "Edit one.rs",
                "Removed| - old",
                "Added| + new",
                "  plain",
                ""
            ]
        );
    }

    /// The row about a cut stands where the lines went, and folded they count with the others. No
    /// count is claimed for what the CLI took itself.
    #[test]
    fn a_cut_says_what_went_and_where() {
        let mut run = serde_json::json!({
            "type": "tool", "kind": "command", "title": "npm test", "state": "ok",
            "output": "first\nlast", "cut": {"at": 1, "lines": 1204, "chars": 98304},
        });
        assert_eq!(
            rows(run.clone(), true, 78),
            [
                "Run npm test",
                "first",
                "More| 1,204 lines cut here",
                "last",
                ""
            ]
        );
        assert_eq!(
            rows(run.clone(), false, 78),
            ["Run npm test", "last", "More| 1,205 more lines", ""]
        );
        run["cut"] = serde_json::json!({"at": 1, "lines": 0, "chars": 12});
        assert_eq!(
            rows(run.clone(), true, 78)[2],
            "More| 12 characters cut here"
        );
        run["cut"]["byCli"] = true.into();
        assert_eq!(
            rows(run.clone(), true, 78)[2],
            "More| The rest was not kept"
        );
        assert_eq!(rows(run, false, 78)[2], "More| The rest was not kept");
    }

    /// A cut that claims more lines than a number holds is still only a row of text.
    #[test]
    fn a_cut_of_any_size_still_counts() {
        let cut = serde_json::json!({"at": 1, "lines": u64::MAX, "chars": u64::MAX});
        for kind in ["command", "read", "edit"] {
            let file = serde_json::json!({
                "path": "one.rs", "change": "update", "patch": "+a\n+b\n+c", "cut": cut,
            });
            let record = serde_json::json!({
                "type": "tool", "kind": kind, "title": "one.rs", "state": "ok",
                "output": "a\nb", "cut": cut, "files": [file, file],
            });
            assert!(rows(record, false, 38)[0].ends_with("one.rs"), "{kind}");
        }
    }

    /// Every record type takes a first row, and only a step with more under it takes a blank one.
    #[test]
    fn every_other_step_folds_to_what_it_says() {
        let long = "word ".repeat(200);
        let thought = rows(
            serde_json::json!({"type": "thinking", "form": "summary", "text": long}),
            false,
            38,
        );
        assert_eq!(thought.len(), 9, "{thought:?}");
        assert_eq!(thought[0], "Thinking");
        assert!(thought[7].starts_with("More| "), "{thought:?}");
        let answer = serde_json::json!({"type": "say", "final": true, "text": long});
        assert!(rows(answer.clone(), false, 38).len() > 20);
        assert_eq!(rows(answer.clone(), false, 38), rows(answer, true, 38));
        for (record, folded) in [
            (
                serde_json::json!({"type": "thinking", "form": "withheld"}),
                vec![],
            ),
            (
                serde_json::json!({"type": "say", "text": "\n\nHi.\n"}),
                vec!["Says", "Hi.", ""],
            ),
            (
                serde_json::json!({"type": "task", "text": "Fix it.\nThen test.\nThen stop."}),
                vec!["Task Fix it.", "More| 2 more lines", ""],
            ),
            (
                serde_json::json!({"type": "plan", "items": [
                    {"text": "One", "state": "done"}, {"text": "Two", "state": "now"}]}),
                vec!["Plan 1 of 2 done", "One", "Two", ""],
            ),
            (
                serde_json::json!({"type": "note", "level": "warn", "text": "Trying\nagain"}),
                vec!["Trying again"],
            ),
            (
                serde_json::json!({"type": "gap", "why": "unread", "count": 3}),
                vec!["Some output could not be read. (3)"],
            ),
            (
                serde_json::json!({"type": "gap", "why": "a-new-reason"}),
                vec!["Some steps are missing."],
            ),
            (
                serde_json::json!({"type": "tool", "kind": "command", "title": "true",
                    "state": "ok", "output": "\n"}),
                vec!["Run true"],
            ),
            (
                serde_json::json!({"type": "tool", "kind": "mcp", "name": "tracker.comment",
                    "title": "{}", "state": "ended", "why": "too large"}),
                vec!["Tool tracker.comment {}"],
            ),
            (
                serde_json::json!({"type": "tool", "kind": "command", "title": "git push",
                    "state": "denied", "why": "Ask first"}),
                vec!["Run git push", "Ask first", ""],
            ),
            (
                serde_json::json!({"type": "tool", "kind": "a-new-kind", "name": "Teleport",
                    "title": "home", "state": "ok", "output": "there\n\nhere\n\n"}),
                vec!["Other Teleport home", "here", "More| 2 more lines", ""],
            ),
        ] {
            assert_eq!(rows(record.clone(), false, 78), folded, "{record}");
        }
    }

    /// A folded thought keeps as many rows as its window has room for, shows a single row more in
    /// place of its count, and says where the recorder cut it once it is open.
    #[test]
    fn a_thought_folds_by_the_window() {
        assert_eq!(
            [(60, 24), (59, 24), (60, 23), (80, 12), (24, 8)]
                .map(|(cols, rows)| folded_words(Size { cols, rows })),
            [10, 6, 6, 6, 2]
        );
        let lines = |count: usize| {
            let lines: Vec<String> = (1..=count).map(|n| format!("row {n}")).collect();
            serde_json::json!({"type": "thinking", "text": lines.join("\n\n")})
        };
        let shown = |count, words| {
            let fold = Fold {
                words,
                ..Fold::default()
            };
            let rows = step_rows_within(&step(lines(count)), false, 78, fold, false);
            let last = rows.len() - 2;
            (last, rows[last].text.clone())
        };
        assert_eq!(shown(11, 10), (11, "row 11".to_string()));
        assert_eq!(shown(12, 10), (11, "2 more lines".to_string()));
        assert_eq!(shown(3, 2), (3, "row 3".to_string()));
        let mut cut = lines(4);
        cut["cut"] = serde_json::json!({"at": 4, "lines": 214, "chars": 9_000});
        assert_eq!(
            rows(cut, true, 78)[1..5],
            ["row 1", "row 2", "More| 214 lines cut here", "row 3"]
        );
    }

    /// A find goes to the row its text stands on, past a quote, a rule and a wrap.
    #[test]
    fn match_row_reads_past_markdown() {
        let text = format!(
            "> {}\n\n---\n\n- **one**\n- the needle",
            "quoted ".repeat(12)
        );
        for record in ["thinking", "say"] {
            let step = step(serde_json::json!({"type": record, "text": text}));
            for width in [30, 78] {
                let line = matching_lines(&step, "needle", has_clock(width), Fold::default());
                assert_eq!(line.len(), 1, "{record} {width}");
                let row = match_row(&step, line[0], "needle", width, Fold::default());
                let rows = step_rows(&step, true, width);
                assert!(rows[row].text.contains("needle"), "{record} {width}: {row}");
            }
        }
    }

    /// An open step shows the whole command or path that its first row had to cut.
    #[test]
    fn an_open_step_shows_its_whole_title() {
        let read = serde_json::json!({
            "type": "tool", "kind": "read", "title": "src/checkout/form.tsx", "state": "running",
        });
        assert_eq!(rows(read.clone(), false, 38), ["Read form.tsx"]);
        assert_eq!(
            rows(read.clone(), true, 38),
            ["Read form.tsx", "src/checkout/form.tsx", ""]
        );
        assert_eq!(rows(read, true, 78), ["Read src/checkout/form.tsx"]);
    }

    /// Text of any shape wraps to rows that fit and that hold something.
    #[test]
    fn an_open_row_never_leaves_its_width() {
        let texts = [
            format!("  {}", "x".repeat(5_000)),
            "界".repeat(300),
            "e\u{301}".repeat(300),
            "\u{2764}\u{fe0f}".repeat(100),
            format!("{}deep", " ".repeat(90)),
        ];
        for text in &texts {
            for width in [22, 38, 57, 78, 118] {
                for record in [
                    serde_json::json!({"type": "tool", "kind": "command", "title": text,
                        "state": "ok", "output": text,
                        "cut": {"at": 1, "lines": 0, "chars": 9, "byCli": true}}),
                    serde_json::json!({"type": "tool", "kind": "edit", "title": text, "state": "ok",
                        "files": [{"path": text, "change": "update",
                            "patch": format!("@@ -1 +1 @@\n-{text}\n+{text}")}]}),
                    serde_json::json!({"type": "plan", "items": [{"text": text, "state": "now"}]}),
                    serde_json::json!({"type": "thinking", "text": text}),
                ] {
                    let rows = step_rows(&step(record), true, width);
                    let room = usize::from(width) - text_column(width);
                    let last = rows.len() - 1;
                    for (at, row) in rows.iter().enumerate().skip(1) {
                        assert!(row.text.width() <= room, "{width}: {row:?}");
                        assert_eq!(row.text.trim().is_empty(), at == last, "{width}: {row:?}");
                    }
                }
            }
        }
    }

    /// The rows a folded step takes in a window of this height, as `rows` writes them.
    fn boxed(record: serde_json::Value, height: u16) -> Vec<String> {
        let fold = fold_of(Size {
            cols: 80,
            rows: height,
        });
        let rows = step_rows_within(&step(record), false, 78, fold, false);
        rows.into_iter()
            .map(|row| match row.kind {
                StepLineKind::Head | StepLineKind::Body => row.text,
                kind => format!("{kind:?}| {}", row.text),
            })
            .collect()
    }

    fn printed(lines: usize) -> serde_json::Value {
        let output: Vec<String> = (1..=lines).map(|line| format!("line {line}")).collect();
        serde_json::json!({
            "type": "tool", "id": "c", "kind": "command", "title": "npm test",
            "state": "ok", "exit": 0, "ms": 1100, "output": output.join("\n"),
        })
    }

    /// A command in a box ends on its last five lines and its time, under the count of the lines
    /// before them. One line more takes the room of the row that would count it.
    #[test]
    fn a_box_ends_on_the_last_lines_and_the_time() {
        let last = |from: usize, to: usize| (from..=to).map(|line| format!("line {line}"));
        let mut wanted = vec!["Run npm test".to_string()];
        wanted.push("More| 20 lines above".to_string());
        wanted.extend(last(21, 25));
        wanted.extend(["Took| Took 1.1s".to_string(), String::new()]);
        assert_eq!(boxed(printed(25), 24), wanted);
        // A window with room opens and closes the box with a blank row.
        wanted.insert(0, "Air| ".to_string());
        wanted.insert(wanted.len() - 1, "Air| ".to_string());
        assert_eq!(boxed(printed(25), 36), wanted);
        for lines in [5, 6] {
            let rows = boxed(printed(lines), 24);
            assert_eq!(rows.len(), lines + 3, "{rows:?}");
            assert_eq!(rows[1], "line 1");
        }
        assert_eq!(boxed(printed(7), 24)[1], "More| 2 lines above");
    }

    /// A line too long for the box wraps, and its rows count toward the five. The one that starts
    /// above them still stands in part, so it is no line above.
    #[test]
    fn a_box_wraps_a_long_line() {
        let long = "word ".repeat(31);
        let mut record = printed(3);
        record["output"] = format!("one\n{long}\ntwo\nthree\nfour").into();
        let rows = boxed(record.clone(), 24);
        assert_eq!(rows[1], "More| 1 line above");
        assert_eq!(rows.len(), 9, "{rows:?}");
        assert!(rows[2..4].iter().all(|row| row.starts_with("word")));
        assert_eq!(rows[4..7], ["two", "three", "four"]);
        // Six rows are one too many to count.
        record["output"] = format!("{long}\ntwo\nthree\nfour").into();
        let rows = boxed(record, 24);
        assert!(rows[1].starts_with("word"), "{rows:?}");
        assert_eq!(rows.len(), 9, "{rows:?}");
    }

    /// A tall window parts the command, its output and its time with blank rows, and an open box
    /// stays close.
    #[test]
    fn a_tall_window_parts_the_box_from_within() {
        let rows = boxed(printed(1), 48);
        assert_eq!(
            rows,
            [
                "Air| ",
                "Run npm test",
                "Air| ",
                "line 1",
                "Air| ",
                "Took| Took 1.1s",
                "Air| ",
                ""
            ]
        );
    }

    /// Without a ground the blank rows at the edges of a box would show as a wider gap, so they go
    /// and every other row stays.
    #[test]
    fn a_box_without_a_ground_has_no_blank_edge() {
        for height in [24, 36, 48] {
            let size = Size {
                cols: 80,
                rows: height,
            };
            let rows = |flat| {
                let fold = Fold {
                    flat,
                    ..fold_of(size)
                };
                step_rows_within(&step(printed(9)), false, 78, fold, false)
            };
            let (flat, grounded) = (rows(true), rows(false));
            assert_eq!(flat[0].kind, StepLineKind::Head);
            assert_eq!(flat[flat.len() - 2].kind, StepLineKind::Took);
            let edges = if height >= AIR_FROM_ROWS { 2 } else { 0 };
            assert_eq!(grounded.len() - flat.len(), edges, "{height}");
        }
    }

    /// What the recorder cut counts with the lines above, so the lines on both sides of the cut
    /// never read as neighbours.
    #[test]
    fn a_box_counts_what_was_cut() {
        let mut middle = printed(6);
        middle["cut"] = serde_json::json!({"at": 3, "lines": 40, "chars": 900});
        assert_eq!(
            boxed(middle, 24)[1..5],
            ["More| 43 lines above", "line 4", "line 5", "line 6"]
        );
        let mut end = printed(3);
        end["cut"] = serde_json::json!({"at": 3, "lines": 40, "chars": 900});
        let rows = boxed(end, 24);
        assert_eq!(rows[1..4], ["line 1", "line 2", "line 3"]);
        assert!(rows[4].contains("40 lines"), "{rows:?}");
    }

    /// A command at work ends on its last five lines and the row of its clock, under the count of
    /// the lines before them and over the words that older output was not kept. One without output
    /// has neither.
    #[test]
    fn a_running_box_ends_on_the_last_lines_and_the_clock() {
        let mut running = printed(30);
        running["state"] = "running".into();
        for gone in ["exit", "ms"] {
            running.as_object_mut().expect("an object").remove(gone);
        }
        let last = (26..=30).map(|line| format!("line {line}"));
        let mut wanted = vec![
            "Run npm test".to_string(),
            "More| 25 lines above".to_string(),
        ];
        wanted.extend(last);
        wanted.extend(["Took| ".to_string(), String::new()]);
        assert_eq!(boxed(running.clone(), 24), wanted);

        running["cut"] = serde_json::json!({"at": 30, "lines": 0, "chars": 0, "more": true});
        wanted.insert(7, format!("More| {MORE_CAME}"));
        assert_eq!(boxed(running.clone(), 24), wanted);
        let open = rows(running.clone(), true, 78);
        assert!(open.iter().any(|row| row.contains(MORE_CAME)));

        let record = running.as_object_mut().expect("an object");
        record.remove("cut");
        record.remove("output");
        assert_eq!(boxed(running, 24), ["Run npm test", ""]);
    }

    /// Every count row and cut row draws the one wording of its idea, and the notes about the run
    /// draw theirs.
    #[test]
    fn the_count_rows_draw_the_one_wording() {
        // The rows above a cut output word themselves with the one wording, cut counted in.
        let cut = StepCut {
            at: 1,
            lines: 40,
            chars: 900,
            ..StepCut::default()
        };
        assert_eq!(
            earlier_row(3, None).map(|row| row.text),
            Some(lines_above(3))
        );
        assert_eq!(
            earlier_row(3, Some(&cut)).map(|row| row.text),
            Some(lines_above(43))
        );
        // The lines folded away under a step word themselves with the one wording.
        assert_eq!(more_row(25, None).map(|row| row.text), Some(more_lines(25)));
        // A cut words itself with the one wording of what took it.
        assert_eq!(cut_row(&cut).map(|row| row.text), cut_words(&cut));
        let by_cli = StepCut {
            by_cli: true,
            ..cut.clone()
        };
        assert_eq!(cut_row(&by_cli).map(|row| row.text), cut_words(&by_cli));
        let more = StepCut {
            more: true,
            ..StepCut::default()
        };
        assert_eq!(
            cut_row(&more).map(|row| row.text),
            Some(MORE_CAME.to_string())
        );
        // The steps the store let go and the run whose work was not kept word themselves too.
        let mut state = State::default();
        state.steps.dropped = 2;
        let (above, _) = note_rows(&state, 80, 40);
        assert_eq!(above[0].text, not_shown(2));
        state.steps.outcome = Some(FollowEnd::NothingKept);
        let (_, below) = note_rows(&state, 80, 40);
        assert!(below.iter().any(|row| row.text == NOT_KEPT), "{below:?}");
    }

    /// A box without output is its first row, which then says the time itself, and a blank line that
    /// was printed stays inside the box.
    #[test]
    fn a_box_keeps_its_blanks_and_needs_no_output() {
        let mut silent = printed(0);
        silent["output"] = "".into();
        assert_eq!(boxed(silent.clone(), 24), ["Run npm test", ""]);
        let fold = fold_of(Size { cols: 80, rows: 24 });
        let head = drawn_head(&step(silent).record, 78, fold);
        assert!(head.facts.contains(&"1.1s".to_string()), "{:?}", head.facts);
        let mut gaps = printed(0);
        gaps["output"] = "one\n\ntwo".into();
        assert_eq!(
            boxed(gaps, 24),
            ["Run npm test", "one", "Air| ", "two", "Took| Took 1.1s", ""]
        );
    }

    /// The mark of a changed word goes on over the row its line wraps to, and marks nothing else.
    #[test]
    fn a_changed_word_keeps_its_mark_over_a_wrap() {
        let lead = "wait for the lookup client ".repeat(2);
        let long = "z".repeat(70);
        let edit = serde_json::json!({
            "type": "tool", "id": "e", "kind": "edit", "title": "a.md", "state": "ok",
            "files": [{"path": "a.md", "change": "update",
                "patch": format!("@@ -1 +1 @@\n-{lead}old then stop\n+{lead}{long} then stop")}],
        });
        for width in [38, 78] {
            let rows = step_rows(&step(edit.clone()), true, width);
            let marked = |kind: StepLineKind| -> String {
                let rows = rows.iter().filter(|row| row.kind == kind);
                let parts = rows.flat_map(|row| {
                    let parts = row.changed.iter();
                    parts.map(|part| &row.text[part.clone()])
                });
                parts.collect()
            };
            assert_eq!(marked(StepLineKind::Removed), "old", "{width}");
            assert_eq!(marked(StepLineKind::Added), long, "{width}");
        }
    }

    /// A line that became two is still held against the one that reads like it, so its new words
    /// stand out, while a line that is new as a whole carries no mark and neither do two lines
    /// that share nothing but a bracket.
    #[test]
    fn a_line_that_became_two_marks_only_its_new_words() {
        let marked = |removed: &[&str], added: &[&str]| -> Vec<Vec<String>> {
            let code = |kind: StepLineKind, text| PatchLine::Code {
                kind,
                number: None,
                text,
            };
            let lines: Vec<PatchLine> = removed
                .iter()
                .map(|text| code(StepLineKind::Removed, *text))
                .chain(added.iter().map(|text| code(StepLineKind::Added, *text)))
                .collect();
            let texts = removed.iter().chain(added);
            texts
                .zip(changed_parts(&lines))
                .map(|(text, parts)| parts.iter().map(|part| text[part.clone()].into()).collect())
                .collect()
        };
        let none = Vec::<String>::new();
        let old = "if (discount.active) {";
        let new = "if (discount.active && !seen.has(discount.code)) {";
        let add = "seen.add(discount.code);";
        let words = vec!["&& !seen.has(discount.code)".to_string()];
        assert_eq!(
            marked(&[old], &[new, add]),
            [none.clone(), words.clone(), none.clone()]
        );
        // The order of the added lines does not matter.
        assert_eq!(
            marked(&[old], &[add, new]),
            [none.clone(), none.clone(), words]
        );
        assert_eq!(
            marked(&["}"], &["let total = sum(items);", "log(total) }"]),
            [none.clone(), none.clone(), none.clone()]
        );
        // A block with too many pairs is left alone.
        let many = vec![old; MOST_LINE_PAIRS];
        assert!(marked(&many, &[new, add]).iter().all(Vec::is_empty));
    }
}
