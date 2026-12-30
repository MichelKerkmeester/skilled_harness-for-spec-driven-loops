// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Block Layout
// ───────────────────────────────────────────────────────────────────

//! The rows the page draws of the run at work. A window with room shows whole
//! thoughts and the boxes of the tools, a small one a line for each of the last steps.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use super::groups::{call_rows, command_facts, never_folds, page_rows, runs, CallRow, PageRow};
use super::talk::{spoken_words, thought_words};
use super::{chat_window_rows, page_form, page_holds_card, step_column, PageForm};
use crate::ids::EpochMs;
use crate::layout::live::{
    earlier_lines, has_clock, head_words, page_tool_rows, step_rows_within, verb_column,
    whole_words, window_fold,
};
use crate::state::{working_run, Fold, PagePart, RunStep, State, StepLine, StepLineKind};
use crate::style::metrics::TITLE_ROW_FROM_ROWS;
use crate::text::markdown::Join;
use crate::text::words::not_shown;
use crate::text::{printable, wrap};
use std::collections::BTreeSet;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES AND CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The most entries a small window draws of the run at work, and the most in a narrow pane.
const BLOCK_STEPS: usize = 4;
const BLOCK_STEPS_NARROW: usize = 3;

/// The rows of a window the whole form leaves to others: the count of the lines above a cut window
/// with the blank under it.
const ROWS_AROUND: usize = 2;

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
    /// The step the row belongs to, or leads to where it is about the block itself. On the one
    /// line of a row of calls, the first call of the row.
    pub step: &'a RunStep,
    /// Whether the row is about the block rather than one of its steps: how many steps it leaves
    /// out.
    pub about: bool,
    /// In a small window what was thought or said, absent on a step that is neither.
    pub words: Option<String>,
    /// Whether the row goes on with the thought of the one above in a small window.
    pub continued: bool,
    /// The row as a window with room draws it, absent in a small one and on the one line of a
    /// row of calls.
    pub line: Option<StepLine>,
    /// The calls this row is the one line of, where a row of calls folds: two or more read as
    /// their sentence, one as its own line. Absent on every other row.
    pub calls: Option<Vec<&'a RunStep>>,
}

impl BlockRow<'_> {
    /// The numbers of the calls a click on the row opens or folds: those it is the one line of,
    /// or the call still at work that hangs under their sentence.
    pub(crate) fn toggled_calls(&self) -> Option<Vec<u64>> {
        let running = self
            .line
            .as_ref()
            .is_some_and(|line| line.part == PagePart::Running);
        match &self.calls {
            Some(calls) => Some(calls.iter().map(|call| call.number).collect()),
            None => running.then(|| vec![self.step.number]),
        }
    }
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
    let fold = talk_fold(state);
    // An open question needs the rows more than the steps that led to it.
    match fold.boxed && !page_holds_card(state) {
        true => whole_rows(state, width, fold),
        false => short_rows(state, width),
    }
}

/// The columns a step of the talk is laid out in. Where the width carries a clock column the step
/// is laid out with it — the 7 cells the page drops again when it draws the row, less the one
/// blank the page puts in front — and elsewhere one cell narrower than the page, for that blank.
pub fn step_cells(width: usize) -> u16 {
    let cells = u16::try_from(width).unwrap_or(u16::MAX);
    match has_clock(cells) {
        true => cells.saturating_add(6),
        false => cells.saturating_sub(1),
    }
}

/// The form the talk gives its steps: the window's fold with the air of a box off and its loose
/// rows off, since no box stands on the page and the blank rows of a gone box would only part the
/// steps. The steps view keeps its own fold.
pub fn talk_fold(state: &State) -> Fold {
    Fold {
        air: false,
        loose: false,
        ..window_fold(state)
    }
}

/// The row of the newest call still at work, under the sentence of its group.
fn running_row(step: &RunStep, now: EpochMs) -> StepLine {
    StepLine {
        fact: command_facts(step, now).join(" · "),
        part: PagePart::Running,
        ..StepLine::new(
            StepLineKind::Body,
            printable(&head_words(&step.record, u16::MAX).title),
        )
    }
}

/// Whether a step is words of the bot itself rather than something it did.
pub fn is_spoken(step: &RunStep) -> bool {
    matches!(step.record.record.as_str(), "thinking" | "say")
}

/// A unit of the block and the rows the block draws of it.
type Drawn<'a> = (PageRow<'a>, Vec<UnitRow<'a>>);

/// One row a unit draws: a laid-out line of a step, or the one line of a row of calls.
#[derive(Clone, Debug)]
enum UnitRow<'a> {
    /// A laid-out row of this step.
    Line(&'a RunStep, StepLine),
    /// The one line of these calls: their sentence where there are two or more, the own line of
    /// the one call where there is one.
    Calls(Vec<&'a RunStep>),
}

impl<'a> UnitRow<'a> {
    /// Whether the row is a blank that sets a step apart.
    fn is_blank(&self) -> bool {
        matches!(self, UnitRow::Line(_, line) if line.is_blank())
    }

    /// Whether the row is the head of its unit: the one line of a row of calls, or a head row.
    fn is_head(&self) -> bool {
        match self {
            UnitRow::Calls(_) => true,
            UnitRow::Line(_, line) => line.kind == StepLineKind::Head,
        }
    }
}

/// The step a unit's rows belong to where one step must be named: the first call of a row.
fn unit_step<'a>(unit: &PageRow<'a>) -> &'a RunStep {
    match unit {
        PageRow::Calls(calls) => calls[0],
        PageRow::Step(step) => step,
    }
}

/// The newest units that fit the window, under the count of the ones that do not. A step that
/// failed is named there, since a newer thought may speak of it.
fn whole_rows(state: &State, width: usize, fold: Fold) -> Vec<BlockRow<'_>> {
    let room = chat_window_rows(state).saturating_sub(ROWS_AROUND).max(1);
    let steps = || state.steps.steps.iter().filter(|step| in_whole_block(step));
    let shown =
        |block: &[Drawn]| -> usize { block.iter().map(|(unit, _)| unit.numbers().len()).sum() };
    let mut block = newest_units(state, width, fold, room);
    if shown(&block) < steps().count() && room > 1 {
        let beside_count = newest_units(state, width, fold, room - 1);
        // The changed lines of a finished edit say more than a count, so they keep the row they
        // both need.
        if finished_rows(&beside_count) >= finished_rows(&block) {
            block = beside_count;
        }
    }
    // The rows of the window decide how much of a run is worth drawing, never whether a change is
    // seen: where they would leave an edit out, the run stands whole and the page scrolls over it.
    let kept: BTreeSet<u64> = block.iter().flat_map(|(unit, _)| unit.numbers()).collect();
    if steps().any(|step| is_finished_edit(step) && !kept.contains(&step.number)) {
        block = newest_units(state, width, fold, usize::MAX);
    }
    let rows_of_block = block.iter().map(|(_, rows)| rows.len()).sum::<usize>();
    let shown: BTreeSet<u64> = block.iter().flat_map(|(unit, _)| unit.numbers()).collect();
    let gone: Vec<&RunStep> = steps()
        .filter(|step| !shown.contains(&step.number))
        .collect();
    let mut about = Vec::new();
    // A block that fills the room exactly has no row to give. One that runs past it scrolls, so the
    // count costs nothing there.
    let dropped = block.first().filter(|_| state.steps.dropped_counted > 0);
    let newest = gone.last().copied();
    let newest = newest.or_else(|| dropped.map(|(unit, _)| unit_step(unit)));
    if let Some(newest) = newest.filter(|_| rows_of_block != room) {
        let failed = gone.iter();
        let failed = failed.filter(|step| step.record.state.as_deref() == Some("failed"));
        // The store lets the oldest steps of a long run go, and those are not shown either.
        let left_out = gone.len() + state.steps.dropped_counted;
        let mut words = not_shown(left_out);
        match failed.count() {
            0 => {}
            failed => words.push_str(&format!(", {failed} failed")),
        }
        about.push((newest, StepLine::new(StepLineKind::More, words)));
    }
    let mut out = Vec::new();
    for (step, line) in about {
        out.push(BlockRow {
            step,
            about: true,
            words: None,
            continued: false,
            line: Some(line),
            calls: None,
        });
    }
    // One blank row sets the first step apart from the count of the steps left out. Where no count
    // stands, the page's own blank above the block does it instead. A window without a row to
    // spare keeps the step and gives up the blank.
    let blank_fits = out.len() + rows_of_block < room;
    if !block.is_empty() && blank_fits && !out.is_empty() {
        out.push(BlockRow {
            step: unit_step(&block[0].0),
            about: true,
            words: None,
            continued: false,
            line: Some(StepLine::new(StepLineKind::Body, "")),
            calls: None,
        });
    }
    for (_, rows) in block {
        for row in rows {
            let (step, line, calls) = match row {
                UnitRow::Calls(calls) => (calls[0], None, Some(calls)),
                UnitRow::Line(step, line) => (step, Some(line), None),
            };
            out.push(BlockRow {
                step,
                about: false,
                words: None,
                continued: false,
                line,
                calls,
            });
        }
    }
    out
}

/// Whether a step is an edit that ended, whose changed lines must not hide.
fn is_finished_edit(step: &RunStep) -> bool {
    let record = &step.record;
    record.record == "tool"
        && record.kind.as_deref() == Some("edit")
        && !matches!(record.state.as_deref(), Some("running") | None)
}

/// The rows of the newest unit of a block where that is a finished tool that never folds, and
/// none elsewhere: its changed lines say more than a count does.
fn finished_rows(block: &[Drawn]) -> usize {
    let Some((PageRow::Step(step), rows)) = block.last() else {
        return 0;
    };
    match never_folds(&step.record) && step.record.state.as_deref() != Some("running") {
        true => rows.len(),
        false => 0,
    }
}

/// The newest units that fit `room` rows, oldest first. The newest thought says why the units
/// after it are taken, so it stands before any of them but a finished tool that never folds.
/// That one keeps all its rows where they fit, since they say how it ended, and the thought ends
/// in the rows it leaves or goes where they are too few for a line of it. A unit after the
/// thought that finds no room for all its rows keeps its first one — a row of calls its sentence
/// alone, speech its first line — and a tool that never folds is left out whole rather than cut,
/// since its changed lines must not hide. Once one finds no room for that either, the others up
/// to the thought go.
fn newest_units<'a>(state: &'a State, width: usize, fold: Fold, room: usize) -> Vec<Drawn<'a>> {
    let units: Vec<PageRow<'a>> =
        page_rows(state.steps.steps.iter().filter(|step| in_whole_block(step)));
    let thought = units.iter().rev().find_map(|unit| match unit {
        PageRow::Step(step) if step.record.record == "thinking" => Some(*step),
        _ => None,
    });
    let finished = units.iter().rev().find_map(|unit| match unit {
        PageRow::Step(step)
            if never_folds(&step.record) && step.record.state.as_deref() != Some("running") =>
        {
            Some(step.number)
        }
        _ => None,
    });
    let thought_rows: Vec<StepLine> = thought
        .map(|step| spoken_rows(state, step, width))
        .unwrap_or_default();
    let cells = step_cells(width);
    let run_id = state.steps.run_id.as_deref().unwrap_or_default();
    let rows_of = |unit: &PageRow<'a>| -> Vec<UnitRow<'a>> {
        match unit {
            PageRow::Step(step) => {
                let step = *step;
                let mut head = None;
                let lines = match (is_spoken(step), step.record.record.as_str()) {
                    (true, _) => spoken_rows(state, step, width),
                    (false, "tool") => {
                        head = Some(UnitRow::Calls(vec![step]));
                        let open = state.steps.is_tool_open(run_id, step.number);
                        let mut lines = page_tool_rows(step, open, width, state.size.rows);
                        // The blank that sets the call apart from the next step.
                        lines.push(StepLine::new(StepLineKind::Body, ""));
                        lines
                    }
                    (false, _) => step_rows_within(step, false, cells, fold, false),
                };
                head.into_iter()
                    .chain(lines.into_iter().map(|line| UnitRow::Line(step, line)))
                    .collect()
            }
            PageRow::Calls(calls) => {
                let is_open = |call: &RunStep| state.steps.is_tool_open(run_id, call.number);
                let under =
                    |call: &RunStep, open| page_tool_rows(call, open, width, state.size.rows);
                let mut plan = call_rows(calls, is_open, |call| under(call, true));
                // A call that stands alone says how it ended also while folded.
                if let [call] = calls.as_slice() {
                    if !is_open(call) {
                        let lines = under(call, false).into_iter();
                        plan.extend(lines.map(|line| CallRow::Output(call, line)));
                    }
                }
                let mut rows: Vec<UnitRow<'a>> = plan
                    .into_iter()
                    .map(|row| match row {
                        CallRow::Line(line) => match line.as_slice() {
                            // The call still at work hangs from the sentence that counts it.
                            [call] if calls.len() > 1 && !is_open(call) && runs(&call.record) => {
                                UnitRow::Line(call, running_row(call, state.now))
                            }
                            _ => UnitRow::Calls(line),
                        },
                        CallRow::Output(call, line) => UnitRow::Line(call, line),
                        CallRow::Gap => {
                            UnitRow::Line(calls[0], StepLine::new(StepLineKind::Body, ""))
                        }
                    })
                    .collect();
                // Every unit ends with the blank that sets it apart from the next, as a step's
                // own rows do; the newest unit's blank is dropped below, where nothing follows.
                if !rows.last().is_some_and(UnitRow::is_blank) {
                    rows.push(UnitRow::Line(
                        calls[calls.len() - 1],
                        StepLine::new(StepLineKind::Body, ""),
                    ));
                }
                rows
            }
        }
    };
    let mut thought_to_come = thought.is_some();
    let mut block: Vec<Drawn<'a>> = Vec::new();
    let mut taken = 0;
    let mut first_rows = false;
    let mut full = false;
    for unit in units.iter().rev() {
        let is_thought = matches!(unit, PageRow::Step(step) if thought.is_some_and(|thought| thought.number == step.number));
        let is_finished = matches!(unit, PageRow::Step(step) if finished == Some(step.number));
        thought_to_come &= !is_thought;
        if first_rows && !thought_to_come && !is_thought {
            break;
        }
        if full && !is_thought {
            continue;
        }
        let mut rows = rows_of(unit);
        let newest = block.is_empty();
        if newest && rows.last().is_some_and(UnitRow::is_blank) {
            // Nothing stands below the newest unit to be set apart from.
            rows.pop();
        }
        let left = room.saturating_sub(taken);
        // What the thought keeps for itself of the rows this unit finds.
        let kept = match is_finished {
            _ if !thought_to_come => 0,
            true if newest && rows.len() <= left => 0,
            true => FEWEST_THOUGHT_ROWS.min(room / 2),
            false if newest => THOUGHT_ROWS.min(room / 2),
            false => left,
        };
        let kept = kept.min(thought_rows.len()).min(left);
        let kept = match says_nothing(kept, thought_rows.len()) {
            true => 0,
            false => kept,
        };
        let mut left = left - kept;
        if is_thought && !newest && says_nothing(left, rows.len()) {
            break;
        }
        first_rows |= rows.len() > left && !is_thought;
        let spoken_unit = matches!(unit, PageRow::Step(step) if is_spoken(step));
        if is_thought || (newest && spoken_unit) {
            rows = last_rows(rows, left);
        } else if first_rows {
            if !thought_to_come && !newest {
                break;
            }
            // A reply is worth more than the blank rows inside the boxes after it and the blank
            // rows between its own paragraphs: those go first, since a reply cut to one line
            // says almost nothing while blank rows stand.
            let mut whole_spoken = false;
            if spoken_unit && !is_thought {
                for (_, taken_rows) in block.iter_mut() {
                    let before = taken_rows.len();
                    taken_rows.retain(|row| {
                        !matches!(row, UnitRow::Line(_, line)
                            if line.kind == StepLineKind::Air && line.text.is_empty())
                    });
                    let freed = before - taken_rows.len();
                    taken -= freed;
                    left += freed;
                }
                if rows.len() > left {
                    let trailing = rows.last().is_some_and(UnitRow::is_blank);
                    rows.retain(|row| !row.is_blank());
                    if trailing {
                        let step = unit_step(unit);
                        rows.push(UnitRow::Line(step, StepLine::new(StepLineKind::Body, "")));
                    }
                }
                whole_spoken = rows.len() <= left;
            }
            if !whole_spoken {
                // The newest unit stands whole where it never folds, even past the room: the page
                // scrolls over it, so a change never hides.
                rows = first_row(unit, rows, newest && left >= 2);
                if !newest {
                    // Without a blank row under it a cut unit would read as one with the next.
                    rows.push(UnitRow::Line(
                        unit_step(unit),
                        StepLine::new(StepLineKind::Body, ""),
                    ));
                    if left < rows.len() {
                        full = true;
                        continue;
                    }
                }
            }
        }
        taken += rows.len();
        block.push((unit.clone(), rows));
    }
    block.reverse();
    block
}

/// Whether this many rows would hold no line of a thought: only its count, or nothing.
fn says_nothing(room: usize, lines: usize) -> bool {
    room < lines.min(FEWEST_THOUGHT_ROWS)
}

/// A unit in one row where the window has no room for all of it. Speech keeps its first line,
/// since its mark alone would say nothing, and a row of calls keeps its sentence. The newest call
/// that failed alone keeps the row under it too where two rows are left: only that row says in words
/// that it failed. A tool that
/// never folds is not cut at all: its changed lines must not hide, so where they do not fit the
/// unit is left out whole.
fn first_row<'a>(unit: &PageRow<'a>, rows: Vec<UnitRow<'a>>, keeps_end: bool) -> Vec<UnitRow<'a>> {
    match unit {
        PageRow::Step(step) => {
            let step = *step;
            match (is_spoken(step), never_folds(&step.record)) {
                (true, _) => {
                    let words = spoken_words(step.record.text.as_deref().unwrap_or_default());
                    vec![UnitRow::Line(
                        step,
                        StepLine::new(StepLineKind::Head, words),
                    )]
                }
                (false, true) => rows,
                (false, false) => rows.into_iter().filter(UnitRow::is_head).collect(),
            }
        }
        PageRow::Calls(calls) => {
            let failed = keeps_end
                && matches!(calls.as_slice(), [call] if call.record.state.as_deref() == Some("failed"));
            let ended = rows.into_iter().filter(|row| {
                failed
                    && matches!(row, UnitRow::Line(_, line)
                        if matches!(line.part, PagePart::Summary { .. }))
            });
            std::iter::once(UnitRow::Calls(calls.clone()))
                .chain(ended.take(1))
                .collect()
        }
    }
}

/// The rows of a thought or of speech, whole or as the one line a click folded a thought to, and
/// the blank that sets it apart.
fn spoken_rows(state: &State, step: &RunStep, width: usize) -> Vec<StepLine> {
    let mut rows = match state.steps.folded.contains(&step.number) {
        true => vec![StepLine::new(StepLineKind::Head, FOLDED_THOUGHT)],
        false => {
            let taken = step_column() + MARK_CELLS;
            whole_words(&step.record, width.saturating_sub(taken).max(1))
        }
    };
    rows.push(StepLine::new(StepLineKind::Body, ""));
    rows
}

/// The end of a unit's rows in `room` rows, under the count of the rows that stand above it. Only
/// speech is cut to its end, so every row is a laid-out line of the one step. A text that fits
/// stays whole.
fn last_rows<'a>(rows: Vec<UnitRow<'a>>, room: usize) -> Vec<UnitRow<'a>> {
    let Some(UnitRow::Line(step, _)) = rows.first() else {
        return rows;
    };
    let step = *step;
    let lines: Vec<StepLine> = rows
        .into_iter()
        .filter_map(|row| match row {
            UnitRow::Line(_, line) => Some(line),
            UnitRow::Calls(_) => None,
        })
        .collect();
    last_lines(lines, room)
        .into_iter()
        .map(|line| UnitRow::Line(step, line))
        .collect()
}

/// The end of a text in `room` rows, under the count of the rows that stand above it. A text that
/// fits stays whole.
fn last_lines(mut rows: Vec<StepLine>, room: usize) -> Vec<StepLine> {
    if rows.len() <= room {
        return rows;
    }
    let mut start = (rows.len() + 1).saturating_sub(room.max(1));
    // The kept end starts at the start of a line of the text or right after a row that ends a
    // sentence, never in the middle of the wrapped row a sentence happens to break on. A paragraph
    // written as one long line has no later line of its own, so a stop mark at the end of the row
    // above is the other place a sentence can open.
    let first = start;
    while start < rows.len()
        && !rows[start].is_blank()
        && !rows[start]
            .md
            .as_ref()
            .is_some_and(|line| line.join == Join::Line)
        && !follows_sentence_end(&rows, start)
    {
        start += 1;
    }
    // The count sets the end apart already.
    while rows.get(start).is_some_and(StepLine::is_blank) && start + 1 < rows.len() {
        start += 1;
    }
    // A text whose later rows open no line and no sentence has no place to start at, so the rows
    // that stand are better than the blank row that ends them. They are also better than a clean
    // start that costs more than half of them.
    let late = start - first > room / 2;
    if late || rows[start.min(rows.len())..].iter().all(StepLine::is_blank) {
        start = first;
        while rows.get(start).is_some_and(StepLine::is_blank) && start + 1 < rows.len() {
            start += 1;
        }
    }
    let shown = rows.split_off(start.min(rows.len()));
    let mut end = Vec::from_iter(earlier_lines(start));
    end.extend(shown);
    end
}

/// Whether the row at `start` follows a row that ends a sentence. Closing quotes and brackets
/// after the stop mark still belong to the sentence that ends there.
fn follows_sentence_end(rows: &[StepLine], start: usize) -> bool {
    let Some(previous) = start.checked_sub(1).and_then(|index| rows.get(index)) else {
        return false;
    };
    let closer = |c: char| {
        matches!(
            c,
            '"' | '\''
                | '\u{201c}'
                | '\u{201d}'
                | '\u{2018}'
                | '\u{2019}'
                | '\u{00ab}'
                | '\u{00bb}'
                | ')'
                | ']'
                | '}'
        )
    };
    let last = previous
        .text
        .chars()
        .rev()
        .find(|c| !c.is_whitespace() && !closer(*c));
    matches!(last, Some('.' | '?' | '!'))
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
    let room = width.saturating_sub(step_column() + MARK_CELLS + verb_column(cells));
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
            calls: None,
        });
        rows.extend(parts.map(|words| BlockRow {
            step,
            about: false,
            words: Some(words),
            continued: true,
            line: None,
            calls: None,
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

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ids::BotId;
    use crate::model::{Message, TimelineEntry};
    use crate::model::{Role, StepRecord, TimelinePayload, Transcript};
    use crate::state::Shown;
    use crate::style::look::{Look, Tier};
    use crate::style::sheet::SHEET;
    use ratatui::text::{Line, Span};

    use super::super::MESSAGE_TEXT_COLUMN;

    fn thinking(seq: u64, text: &str) -> StepRecord {
        StepRecord {
            seq,
            record: "thinking".to_string(),
            text: Some(text.to_string()),
            ..StepRecord::default()
        }
    }

    fn say(seq: u64, text: &str) -> StepRecord {
        StepRecord {
            seq,
            record: "say".to_string(),
            text: Some(text.to_string()),
            ..StepRecord::default()
        }
    }

    fn task(seq: u64, text: &str) -> StepRecord {
        StepRecord {
            seq,
            record: "task".to_string(),
            text: Some(text.to_string()),
            ..StepRecord::default()
        }
    }

    fn edit(seq: u64) -> StepRecord {
        StepRecord {
            seq,
            record: "tool".to_string(),
            kind: Some("edit".to_string()),
            name: Some("Edit".to_string()),
            title: Some("one.rs".to_string()),
            state: Some("ok".to_string()),
            files: Some(vec![crate::model::StepFile {
                path: "one.rs".to_string(),
                change: "update".to_string(),
                patch: Some("@@ -1 +1 @@\n-old\n+new".to_string()),
                cut: None,
            }]),
            ..StepRecord::default()
        }
    }

    fn command(seq: u64, title: &str) -> StepRecord {
        StepRecord {
            seq,
            record: "tool".to_string(),
            kind: Some("command".to_string()),
            name: Some("Bash".to_string()),
            title: Some(title.to_string()),
            state: Some("ok".to_string()),
            output: Some("done".to_string()),
            ..StepRecord::default()
        }
    }

    /// The working run the block draws: a thought, two commands that fold into one row of calls,
    /// an edit and a word said, under the operator's message.
    fn working(height: u16) -> State {
        let mut state = State::default();
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat.last_ok_at = Some(0);
        state.size.rows = height;
        state.size.cols = 120;
        state.chat.rows = Transcript {
            messages: vec![Message {
                id: "m1".to_string(),
                bot_id: "hello".to_string(),
                role: Role::Human,
                text: "go".to_string(),
                at: "2026-11-25T21:00:00.000Z".to_string(),
                run_id: None,
                by: "ada".to_string(),
            }],
            ..Transcript::default()
        };
        state.timelines.by_bot.insert(
            "hello".to_string(),
            Shown {
                payload: Some(TimelinePayload {
                    bot_id: "hello".to_string(),
                    transcript: "ok".to_string(),
                    runs: "ok".to_string(),
                    items: "ok".to_string(),
                    entries: vec![TimelineEntry::Run(crate::model::RunEntry {
                        at: "2026-11-25T21:00:30.000Z".to_string(),
                        run_id: Some("r1".to_string()),
                        state: "working".to_string(),
                        ..crate::model::RunEntry::default()
                    })],
                    ..TimelinePayload::default()
                }),
                error: None,
            },
        );
        state.steps.run_id = Some("r1".to_string());
        state.steps.bot = Some(BotId("hello".to_string()));
        state
    }

    /// The column a span's words start on in a drawn line: the cells the spans before it take.
    fn column_of(line: &Line<'static>, needle: &str) -> Option<usize> {
        let mut at = 0;
        for span in &line.spans {
            if span.content.contains(needle) {
                return Some(at);
            }
            at += span.width();
        }
        None
    }

    /// A step's mark stands on the message's mark column and its words on the message's words
    /// column, at every width, where the width carries a clock column and where it does not.
    #[test]
    fn steps_stand_at_the_column_of_the_messages() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        for width in [120usize, 80, 40] {
            let mut state = working(36);
            state.steps.add(thinking(1, "hmm"));
            state.steps.add(edit(2));
            state.steps.add(say(3, "all done"));
            let lines = crate::components::timeline_event::block_lines(&state, &look, width);
            let thought = lines
                .iter()
                .find(|line| column_of(line, "hmm").is_some())
                .unwrap_or_else(|| panic!("{width}: the thought draws: {lines:?}"));
            assert_eq!(
                column_of(thought, "hmm"),
                Some(MESSAGE_TEXT_COLUMN),
                "{width}: the thought's words stand on the message's column: {thought:?}"
            );
            assert_eq!(
                thought.spans.first().map(Span::width),
                Some(step_column()),
                "{width}: the thought's mark stands on the message's mark column: {thought:?}"
            );
            // The call draws as its own line, which the page sets on the message's columns.
            assert!(
                block_rows(&state, width).iter().any(|row| row
                    .calls
                    .as_ref()
                    .is_some_and(|calls| calls[0].record.kind.as_deref() == Some("edit"))),
                "{width}: the edit's own line draws"
            );
        }
    }

    /// One blank row stands around an edit at every height the window gives its steps room,
    /// never two, and one blank stands between any two steps.
    #[test]
    fn one_blank_row_around_an_edit() {
        for height in [24u16, 36, 48] {
            let mut state = working(height);
            state.steps.add(thinking(1, "hmm"));
            state.steps.add(command(2, "make build"));
            state.steps.add(command(3, "make test"));
            state.steps.add(edit(4));
            state.steps.add(say(5, "all done"));
            let rows = block_rows(&state, 80);
            let blank = |row: &BlockRow| row.line.as_ref().is_some_and(StepLine::is_blank);
            assert!(
                rows.windows(2)
                    .all(|pair| !(blank(&pair[0]) && blank(&pair[1]))),
                "{height}: two blank rows stand together: {rows:?}"
            );
            let head = rows
                .iter()
                .position(|row| row.step.record.kind.as_deref() == Some("edit") && !blank(row))
                .expect("the edit draws");
            let last = rows
                .iter()
                .rposition(|row| row.step.record.kind.as_deref() == Some("edit") && !blank(row))
                .expect("the edit draws");
            assert!(head >= 2 && last + 2 < rows.len(), "{height}: {rows:?}");
            assert!(
                blank(&rows[head - 1]),
                "{height}: no blank above the edit: {rows:?}"
            );
            assert!(
                !blank(&rows[head - 2]),
                "{height}: two blanks above the edit: {rows:?}"
            );
            assert!(
                blank(&rows[last + 1]),
                "{height}: no blank under the edit: {rows:?}"
            );
            assert!(
                !blank(&rows[last + 2]),
                "{height}: two blanks under the edit: {rows:?}"
            );
        }
    }

    /// A task is the turn above the run, so the block leaves it out: the operator's message stands
    /// there already, and a task that repeats it would say the same words twice.
    #[test]
    fn a_task_that_repeats_the_message_is_not_drawn() {
        let mut state = working(36);
        state.steps.add(task(1, "go"));
        state.steps.add(thinking(2, "hmm"));
        let rows = block_rows(&state, 80);
        assert!(
            rows.iter().all(|row| row.step.record.record != "task"),
            "no task row draws: {rows:?}"
        );
        assert!(
            rows.iter().any(|row| row.step.record.record == "thinking"),
            "the thought still draws: {rows:?}"
        );
    }

    /// The call still at work hangs under the sentence of its group, and a click there names it.
    #[test]
    fn the_running_row_names_its_call_for_a_click() {
        let mut state = working(40);
        state.steps.add(command(1, "make a"));
        let mut running = command(2, "make b");
        running.state = Some("running".to_string());
        state.steps.add(running);
        let rows = block_rows(&state, 120);
        let row = rows
            .iter()
            .find(|row| {
                let line = row.line.as_ref();
                line.is_some_and(|line| line.part == PagePart::Running)
            })
            .expect("the running row");
        assert_eq!(row.toggled_calls(), Some(vec![row.step.number]));
    }
}
