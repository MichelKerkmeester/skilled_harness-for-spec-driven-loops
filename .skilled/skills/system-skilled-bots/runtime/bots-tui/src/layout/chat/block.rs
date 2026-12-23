// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Block Layout
// ───────────────────────────────────────────────────────────────────

//! The rows the page draws under the head of the run at work. A window with room shows whole
//! thoughts and the boxes of the tools, a small one a line for each of the last steps.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use super::talk::{spoken_words, thought_words};
use super::{chat_window_rows, page_form, page_holds_card, text_column, PageForm};
use crate::layout::live::{
    earlier_lines, has_clock, is_boxed, step_rows_within, verb_column, whole_words, window_fold,
};
use crate::state::{working_run, Fold, RunStep, State, StepLine, StepLineKind};
use crate::style::metrics::TITLE_ROW_FROM_ROWS;
use crate::text::{count, printable, wrap};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES AND CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The most entries a small window draws of the run at work, and the most in a narrow pane.
const BLOCK_STEPS: usize = 4;
const BLOCK_STEPS_NARROW: usize = 3;

/// The rows of a window the whole form leaves to others: the head of the run, and the count of the
/// lines above a cut window with the blank under it.
const ROWS_AROUND: usize = 3;

/// The rows the newest thought keeps under steps that could fill the window: its last lines, the
/// count of the ones above them and the blank under it.
const THOUGHT_ROWS: usize = 5;

/// The fewest rows a cut thought says anything in, which it also keeps under a finished tool that is
/// longer than the window: the count, its last line and the blank under it.
const FEWEST_THOUGHT_ROWS: usize = 3;

/// The cells of the mark of a step and the blank after it.
pub const MARK_CELLS: usize = 2;

/// What a folded thought reads as.
const FOLDED_THOUGHT: &str = "Thinking...";

/// One row of the run at work.
#[derive(Clone, Debug, PartialEq)]
pub struct BlockRow<'a> {
    /// The step the row belongs to, or leads to where it is about the block itself.
    pub step: &'a RunStep,
    /// Whether the row is about the block rather than one of its steps: how many steps it leaves
    /// out, or the blank over its first box.
    pub about: bool,
    /// In a small window what was thought or said, absent on a step that is neither.
    pub words: Option<String>,
    /// Whether the row goes on with the thought of the one above in a small window.
    pub continued: bool,
    /// The row as a window with room draws it, absent in a small one.
    pub line: Option<StepLine>,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The rows of the run the shown bot works on, oldest first. Empty while the steps held are those
/// of another run, so the page never draws an older run's steps as the current ones.
///
/// They are taken from the newest end, so a long run costs a frame no more than a short one.
pub fn block_rows(state: &State, width: usize) -> Vec<BlockRow<'_>> {
    let steps = &state.steps;
    let working = working_run(state).is_some_and(|run| run.run_id == steps.run_id);
    if !working || steps.bot != state.chat_view.bot {
        return Vec::new();
    }
    let fold = window_fold(state);
    // An open question needs the rows more than the steps that led to it.
    match fold.boxed && !page_holds_card(state) {
        true => whole_rows(state, width, fold),
        false => short_rows(state, width),
    }
}

/// The columns a tool's step is laid out in: all of them where its clock time has a column, which
/// is then the indent of the page, and the ones after that indent elsewhere.
pub fn step_cells(state: &State, width: usize) -> u16 {
    let cells = u16::try_from(width).unwrap_or(u16::MAX);
    match has_clock(cells) {
        true => cells,
        false => cells.saturating_sub(u16::try_from(text_column(state)).unwrap_or(0)),
    }
}

/// Whether a step is words of the bot itself rather than something it did.
pub fn is_spoken(step: &RunStep) -> bool {
    matches!(step.record.record.as_str(), "thinking" | "say")
}

/// A step and the rows the block draws of it.
type Drawn<'a> = (&'a RunStep, Vec<StepLine>);

/// The newest steps that fit the window, under the count of the ones that do not. A step that
/// failed is named there, since a newer thought may speak of it.
fn whole_rows(state: &State, width: usize, fold: Fold) -> Vec<BlockRow<'_>> {
    let room = chat_window_rows(state).saturating_sub(ROWS_AROUND).max(1);
    let steps = || state.steps.steps.iter().filter(|step| in_whole_block(step));
    let mut block = newest_steps(state, width, fold, room);
    if block.len() < steps().count() && room > 1 {
        let beside_count = newest_steps(state, width, fold, room - 1);
        // The end of a finished tool says more than a count, so it keeps the row they both need.
        if box_rows(&beside_count, fold) >= box_rows(&block, fold) {
            block = beside_count;
        }
    }
    let rows_of_block = block.iter().map(|(_, rows)| rows.len()).sum::<usize>();
    let left_out = |step: &&RunStep| block.iter().all(|(shown, _)| shown.number != step.number);
    let gone: Vec<&RunStep> = steps().filter(left_out).collect();
    let mut about = Vec::new();
    if let Some(newest) = gone.last().filter(|_| rows_of_block < room) {
        let failed = gone.iter();
        let failed = failed.filter(|step| step.record.state.as_deref() == Some("failed"));
        // The store lets the oldest steps of a long run go, and those are not shown either.
        let left_out = gone.len() + state.steps.dropped_counted;
        let mut words = format!("{} not shown", count(left_out, "step", "steps"));
        match failed.count() {
            0 => {}
            failed => words.push_str(&format!(", {failed} failed")),
        }
        about.push((*newest, StepLine::new(StepLineKind::More, words)));
    }
    let taken = about.len() + rows_of_block;
    if let Some((first, _)) = block.first().filter(|_| taken < room) {
        if is_boxed(&first.record, fold) {
            about.push((*first, StepLine::new(StepLineKind::Body, "")));
        }
    }
    let row = |step, about, line| BlockRow {
        step,
        about,
        words: None,
        continued: false,
        line: Some(line),
    };
    let about = about.into_iter().map(|(step, line)| row(step, true, line));
    let steps = block.into_iter();
    let steps = steps.flat_map(|(step, rows)| rows.into_iter().map(move |line| (step, line)));
    about
        .chain(steps.map(|(step, line)| row(step, false, line)))
        .collect()
}

/// Whether a step is a tool in a box that has ended.
fn is_finished_box(step: &RunStep, fold: Fold) -> bool {
    is_boxed(&step.record, fold) && step.record.state.as_deref() != Some("running")
}

/// The rows of the newest step of a block where that is a finished tool, and none elsewhere.
fn box_rows(block: &[Drawn], fold: Fold) -> usize {
    let newest = block.last();
    let finished = newest.filter(|(step, _)| is_finished_box(step, fold));
    finished.map_or(0, |(_, rows)| rows.len())
}

/// The newest steps that fit `room` rows, oldest first. The newest thought says why the steps after
/// it are taken, so it stands before any of them but a finished tool that is the newest step. That
/// one keeps all its rows where they fit, since they say how it ended, and the thought ends in the
/// rows it leaves or goes where they are too few for a line of it. A step after the thought that
/// finds no room for all its rows keeps its first one, and once one finds no room for that either
/// the others up to the thought go.
fn newest_steps(state: &State, width: usize, fold: Fold, room: usize) -> Vec<Drawn<'_>> {
    let steps = state.steps.steps.iter().rev();
    let drawn = || steps.clone().filter(|step| in_whole_block(step));
    let thought = drawn().find(|step| step.record.record == "thinking");
    let finished = drawn().find(|step| is_finished_box(step, fold));
    let finished = finished.map(|step| step.number);
    let rows_of = |step: &RunStep| match is_spoken(step) {
        true => spoken_rows(state, step, width),
        false => step_rows_within(step, false, step_cells(state, width), fold, false),
    };
    let thought_rows = thought.map(rows_of).unwrap_or_default();
    let mut thought_to_come = thought.is_some();
    let mut block: Vec<Drawn> = Vec::new();
    let mut taken = 0;
    let mut first_rows = false;
    let mut full = false;
    for step in drawn() {
        let is_thought = thought.is_some_and(|thought| thought.number == step.number);
        thought_to_come &= !is_thought;
        if first_rows && !thought_to_come && !is_thought {
            break;
        }
        if full && !is_thought {
            continue;
        }
        let mut rows = match is_thought {
            true => thought_rows.clone(),
            false => rows_of(step),
        };
        let newest = block.is_empty();
        if newest && rows.last().is_some_and(StepLine::is_blank) {
            // Nothing stands below the newest step to be set apart from.
            rows.pop();
        }
        let left = room.saturating_sub(taken);
        // What the thought keeps for itself of the rows this step finds.
        let kept = match finished == Some(step.number) {
            _ if !thought_to_come => 0,
            true if newest && rows.len() <= left => 0,
            true => FEWEST_THOUGHT_ROWS.min(room / 2),
            false if newest => THOUGHT_ROWS.min(room / 2),
            false => left,
        };
        let kept = kept.min(thought_rows.len()).min(left);
        let kept = match says_nothing(kept, &thought_rows) {
            true => 0,
            false => kept,
        };
        let left = left - kept;
        if is_thought && !newest && says_nothing(left, &rows) {
            break;
        }
        first_rows |= rows.len() > left && !is_thought;
        if is_thought || (newest && is_spoken(step)) {
            rows = last_rows(rows, left);
        } else if first_rows {
            if !thought_to_come && !newest {
                break;
            }
            rows = first_row(step, rows, fold);
            if newest && rows.len() > left {
                rows.retain(|row| row.kind == StepLineKind::Head);
            }
            if !newest {
                // Without the blank row under it a box would read as one with the next.
                rows.push(StepLine::new(StepLineKind::Body, ""));
                if left < rows.len() {
                    full = true;
                    continue;
                }
            }
        }
        taken += rows.len();
        block.push((step, rows));
    }
    block.reverse();
    block
}

/// Whether this many rows would hold no line of a thought: only its count, or nothing.
fn says_nothing(room: usize, thought: &[StepLine]) -> bool {
    room < thought.len().min(FEWEST_THOUGHT_ROWS)
}

/// A step in one row, in a box with the blank rows every box of the frame has. Speech keeps its
/// first line, since its mark alone would say nothing.
fn first_row(step: &RunStep, mut rows: Vec<StepLine>, fold: Fold) -> Vec<StepLine> {
    if is_spoken(step) {
        let words = spoken_words(step.record.text.as_deref().unwrap_or_default());
        return vec![StepLine::new(StepLineKind::Head, words)];
    }
    rows.retain(|row| row.kind == StepLineKind::Head);
    if fold.air && !fold.flat && is_boxed(&step.record, fold) {
        rows.insert(0, StepLine::new(StepLineKind::Air, ""));
        rows.push(StepLine::new(StepLineKind::Air, ""));
    }
    rows
}

/// The rows of a thought or of speech, whole or as the one line a click folded a thought to, and
/// the blank that sets it apart.
fn spoken_rows(state: &State, step: &RunStep, width: usize) -> Vec<StepLine> {
    let mut rows = match state.steps.folded.contains(&step.number) {
        true => vec![StepLine::new(StepLineKind::Head, FOLDED_THOUGHT)],
        false => {
            let taken = text_column(state) + MARK_CELLS;
            whole_words(&step.record, width.saturating_sub(taken).max(1))
        }
    };
    rows.push(StepLine::new(StepLineKind::Body, ""));
    rows
}

/// The end of a text in `room` rows, under the count of the rows that stand above it. A text that
/// fits stays whole.
fn last_rows(mut rows: Vec<StepLine>, room: usize) -> Vec<StepLine> {
    if rows.len() <= room {
        return rows;
    }
    let mut start = (rows.len() + 1).saturating_sub(room.max(1));
    // The count sets the end apart already.
    while rows.get(start).is_some_and(StepLine::is_blank) && start + 1 < rows.len() {
        start += 1;
    }
    let shown = rows.split_off(start.min(rows.len()));
    let mut end = Vec::from_iter(earlier_lines(start));
    end.extend(shown);
    end
}

/// One row for each of the last steps, and a second one for the newest thought where the pane is
/// wide enough.
fn short_rows(state: &State, width: usize) -> Vec<BlockRow<'_>> {
    let wide = page_form(state) == PageForm::Wide;
    let most = if wide {
        BLOCK_STEPS
    } else {
        BLOCK_STEPS_NARROW
    };
    let drawn = || state.steps.steps.iter().rev().filter(|step| in_block(step));
    let thinks = |step: &&RunStep| step.record.record == "thinking";
    let thought = drawn().find(thinks);
    let mut block: Vec<&RunStep> = drawn().take(most).collect();
    // The newest thought always stands, since it says why the steps after it are taken.
    if let Some(thought) = thought.filter(|thought| {
        block.len() == most && block.iter().all(|step| step.number != thought.number)
    }) {
        block.pop();
        block.push(thought);
    }
    block.reverse();
    let cells = u16::try_from(width).unwrap_or(u16::MAX);
    let room = width.saturating_sub(text_column(state) + MARK_CELLS + verb_column(cells));
    let two = wide && state.size.rows >= TITLE_ROW_FROM_ROWS;
    let mut rows = Vec::new();
    for step in block {
        let text = step.record.text.as_deref().unwrap_or_default();
        let newest = thought.is_some_and(|thought| thought.number == step.number);
        let words = match step.record.record.as_str() {
            "thinking" => Some(thought_words(text)),
            "say" => Some(spoken_words(text)),
            _ => None,
        };
        let mut parts = Vec::from_iter(words);
        if newest && two {
            let lines = parts.first().map(|words| wrap(words, room.max(1)));
            if let Some((first, rest)) = lines.as_deref().and_then(|lines| lines.split_first()) {
                if !rest.is_empty() {
                    parts = vec![first.clone(), rest.join(" ")];
                }
            }
        }
        let mut parts = parts.into_iter();
        rows.push(BlockRow {
            step,
            about: false,
            words: parts.next(),
            continued: false,
            line: None,
        });
        rows.extend(parts.map(|words| BlockRow {
            step,
            about: false,
            words: Some(words),
            continued: true,
            line: None,
        }));
    }
    rows
}

/// Whether a window with room draws this step. Its mark would stand alone in front of a thought or
/// of speech that shows nothing, such as an empty block of code.
fn in_whole_block(step: &RunStep) -> bool {
    in_block(step) && (!is_spoken(step) || shows_words(step))
}

/// Whether anything of a thought or of speech is seen once its marks are drawn. A line that opens or
/// closes a block of code draws nothing, and neither does one of heading or code marks alone, so
/// the text need not be laid out to learn it.
fn shows_words(step: &RunStep) -> bool {
    let text = step.record.text.as_deref().unwrap_or_default();
    let mut lines = text.lines().map(str::trim_start);
    let is_fence = |line: &str| line.starts_with("```") || line.starts_with("~~~");
    let is_mark = |c: char| c.is_whitespace() || matches!(c, '#' | '`');
    lines.any(|line| !is_fence(line) && !printable(line).chars().all(is_mark))
}

/// Whether the block draws this step. The task is the turn above it, and a thought the model does
/// not share has no words.
fn in_block(step: &RunStep) -> bool {
    let words = step.record.text.as_deref().unwrap_or_default();
    match step.record.record.as_str() {
        "task" => false,
        "thinking" => !words.trim().is_empty(),
        _ => true,
    }
}
