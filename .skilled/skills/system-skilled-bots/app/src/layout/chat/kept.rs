// ───────────────────────────────────────────────────────────────────
// MODULE: Kept Run Layout
// ───────────────────────────────────────────────────────────────────

//! The rows of a finished run whose steps are kept, laid out where the run stands on the page:
//! its thoughts, words and tools in the order they happened, each drawn whole.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use super::block::{is_spoken, step_cells, talk_fold, MARK_CELLS};
use super::groups::{call_rows, page_rows, CallRow, PageRow};
use super::step_column;
use crate::layout::live::{
    body_column, page_tool_rows, step_rows_within, text_column as live_text_column, whole_words,
};
use crate::model::Role;
use crate::state::{
    ask_run_id, page_items, turn_words, Fold, FollowEnd, PageItem, PagePart, RunStep, State,
    StepLine,
};
use crate::text::words::{not_shown, NOT_KEPT};
use std::collections::BTreeMap;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES AND CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The step number the run's own rows carry, which no step takes: steps count from zero.
pub const NO_STEP: u64 = u64::MAX;

/// One row of a finished run's kept steps.
#[derive(Clone, Debug, PartialEq)]
pub struct KeptRow {
    /// The step the row belongs to, absent on the run's own rows.
    pub step: Option<u64>,
    /// The row within its step's rows, or among the run's own rows.
    pub row: usize,
    /// How the row draws.
    pub draw: KeptDraw,
    /// The column the row's words start on, past its indent and mark, for a copy.
    pub from: usize,
}

impl KeptRow {
    /// Whether the row draws as a blank row.
    pub fn draws_blank(&self) -> bool {
        match &self.draw {
            KeptDraw::Blank => true,
            KeptDraw::Quiet(line) => line.is_blank(),
            KeptDraw::Spoken { line, .. } => line.is_blank(),
            _ => false,
        }
    }
}

/// How one row of a finished run draws.
#[derive(Clone, Debug, PartialEq)]
pub enum KeptDraw {
    /// A quiet line about the run: that its work was not kept, or how many steps the store let go.
    Note(String),
    /// A row of a thought or of speech: whether it thinks, and the row as laid out.
    Spoken { thinks: bool, line: StepLine },
    /// The one line of a row of calls that fold: their sentence where there are two or more, the
    /// own line of the one call where there is one. The numbers name the calls, oldest first.
    Calls(Vec<u64>),
    /// A laid-out row of a tool: its head, its changed lines, or its opened output.
    Quiet(StepLine),
    /// A row of a step that is not a tool, drawn as the steps view draws the step's rows.
    Step,
    /// A blank row between two steps.
    Blank,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The cells and the form a kept step's rows are laid out in, shared by the row list and the draw,
/// so a row the list names is the row the draw gives.
pub fn step_form(state: &State, width: usize) -> (u16, Fold) {
    (step_cells(width), talk_fold(state))
}

/// The rows a step draws in the talk, without the blank rows at their end. The talk stands one
/// blank row between two steps itself, in the row list, so a step's own rows never end with the
/// blank the steps view sets the step apart with — two blanks would part the steps.
pub fn talk_step_rows(mut lines: Vec<StepLine>) -> Vec<StepLine> {
    while lines.last().is_some_and(StepLine::is_blank) {
        lines.pop();
    }
    lines
}

/// The rows of a finished run's kept steps, oldest first: the count of the steps the
/// store let go, then each step's rows in the order they happened, and the line that says the work
/// was not kept where no step was kept. Empty while the run's steps are not held.
pub fn kept_rows(state: &State, run_id: &str, width: usize) -> Vec<KeptRow> {
    let Some(store) = state.steps_of(run_id) else {
        return Vec::new();
    };
    // The words of a step row start at the message's column, past the mark the page draws in
    // front of a head row.
    let words = step_column() + MARK_CELLS;
    let mut rows = Vec::new();
    // The steps the store let go are the oldest, so their count stands over the kept ones.
    if store.dropped > 0 {
        rows.push(KeptRow {
            step: None,
            row: 1,
            draw: KeptDraw::Note(not_shown(store.dropped)),
            from: words,
        });
    }
    if store.steps.is_empty() {
        // No step was kept: one quiet line says so, under the run's own rows.
        if outcome(state, run_id).is_some_and(FollowEnd::kept_nothing) {
            rows.push(KeptRow {
                step: None,
                row: 2,
                draw: KeptDraw::Note(NOT_KEPT.to_string()),
                from: words,
            });
        }
        return rows;
    }
    // The reply the run wrote stands as its own turn, so a last word said that equals it is not
    // drawn twice.
    let reply = state
        .chat
        .rows
        .messages
        .iter()
        .find(|message| message.role == Role::Bot && message.run_id.as_deref() == Some(run_id));
    let said = reply
        .map(|message| turn_words(message).trim())
        .filter(|words| !words.is_empty());
    let steps: Vec<&RunStep> = store.steps.iter().collect();
    let skip = said.and_then(|words| {
        steps.iter().rposition(|step| {
            step.record.record == "say" && step.record.text.as_deref().map(str::trim) == Some(words)
        })
    });
    // A task that repeats the operator's message of the turn is not drawn: the message stands
    // right above the run's rows, so the page would say the same words twice. A task whose words
    // stand nowhere on the page is still drawn.
    let above = message_above(state, run_id)
        .map(str::trim)
        .filter(|words| !words.is_empty());
    let drawn: Vec<&RunStep> = steps
        .iter()
        .enumerate()
        .filter(|(at, _)| Some(*at) != skip)
        .filter(|(_, step)| !repeats_the_message(step, above))
        .map(|(_, step)| *step)
        .collect();
    let (cells, fold) = step_form(state, width);
    let full = u16::try_from(width).unwrap_or(u16::MAX);
    let room = width.saturating_sub(words);
    // The row within its step that each row takes, so a row the reader looks at keeps its name
    // when a row of calls forms or grows: the sentence stays the first row of the first call.
    let mut counters: BTreeMap<u64, usize> = BTreeMap::new();
    let mut take = |number: u64| -> usize {
        let at = counters.entry(number).or_insert(0);
        let row = *at;
        *at += 1;
        row
    };
    let units = page_rows(drawn.iter().copied());
    let last = units.len().saturating_sub(1);
    // One blank row stands between the run's own rows and its first step, as between any two
    // steps. Where no row of the run's own stands above, the blank the page puts before the
    // run's rows does it instead.
    if !rows.is_empty() && !units.is_empty() {
        rows.push(KeptRow {
            step: None,
            row: rows.len(),
            draw: KeptDraw::Blank,
            from: 0,
        });
    }
    for (at, unit) in units.iter().enumerate() {
        match unit {
            PageRow::Step(step) => {
                let number = step.number;
                let spoken = is_spoken(step);
                let tool = step.record.record == "tool";
                // A thought or a word said is drawn whole. A tool draws its own line and the rows
                // under it that its open state gives; any other step keeps all its rows.
                let lines = match (spoken, tool) {
                    (true, _) => talk_step_rows(whole_words(&step.record, room)),
                    (false, true) => {
                        rows.push(KeptRow {
                            step: Some(number),
                            row: take(number),
                            draw: KeptDraw::Calls(vec![number]),
                            from: words,
                        });
                        let open = store.is_tool_open(run_id, number);
                        page_tool_rows(step, open, width, state.size.rows)
                    }
                    (false, false) => {
                        talk_step_rows(step_rows_within(step, true, cells, fold, false))
                    }
                };
                // A nested step stands further in, as the steps view draws it; every other row's
                // words start at the message's column.
                let nest = body_column(&step.record, full).saturating_sub(live_text_column(full));
                let from = match (spoken, tool) {
                    (false, false) => words + nest,
                    _ => words,
                };
                for line in lines {
                    let row = take(number);
                    let draw = match (spoken, tool) {
                        (true, _) => KeptDraw::Spoken {
                            thinks: step.record.record == "thinking",
                            line,
                        },
                        (false, true) => KeptDraw::Quiet(line),
                        (false, false) => KeptDraw::Step,
                    };
                    let from = from + cells_before(&draw);
                    rows.push(KeptRow {
                        step: Some(number),
                        row,
                        draw,
                        from,
                    });
                }
                if at < last {
                    let row = take(number);
                    rows.push(KeptRow {
                        step: Some(number),
                        row,
                        draw: KeptDraw::Blank,
                        from: 0,
                    });
                }
            }
            PageRow::Calls(calls) => {
                let first = calls[0].number;
                // The call the last row belongs to, which a blank row between two calls takes too.
                let mut above = first;
                let mut plan = call_rows(
                    calls,
                    |call| store.is_tool_open(run_id, call.number),
                    |call| page_tool_rows(call, true, width, state.size.rows),
                );
                // A call that stands alone says how it ended also while folded.
                if let [call] = calls.as_slice() {
                    if !store.is_tool_open(run_id, call.number) {
                        let under = page_tool_rows(call, false, width, state.size.rows);
                        plan.extend(under.into_iter().map(|line| CallRow::Output(call, line)));
                    }
                }
                for (index, row) in plan.into_iter().enumerate() {
                    match row {
                        CallRow::Line(line_calls) => {
                            let call = line_calls[0];
                            // The sentence and the line of the newest running call stay rows of
                            // the first call; the own line of an open call names that call.
                            let number =
                                match index == 0 || !store.is_tool_open(run_id, call.number) {
                                    true => first,
                                    false => call.number,
                                };
                            above = number;
                            let row = take(number);
                            let numbers = line_calls.iter().map(|call| call.number).collect();
                            rows.push(KeptRow {
                                step: Some(number),
                                row,
                                draw: KeptDraw::Calls(numbers),
                                from: words,
                            });
                        }
                        CallRow::Gap => {
                            let row = take(above);
                            rows.push(KeptRow {
                                step: Some(above),
                                row,
                                draw: KeptDraw::Blank,
                                from: 0,
                            });
                        }
                        CallRow::Output(call, line) => {
                            let number = call.number;
                            let row = take(number);
                            let draw = KeptDraw::Quiet(line);
                            let from = words + cells_before(&draw);
                            rows.push(KeptRow {
                                step: Some(number),
                                row,
                                draw,
                                from,
                            });
                        }
                    }
                }
                if at < last {
                    let number = calls[calls.len() - 1].number;
                    let row = take(number);
                    rows.push(KeptRow {
                        step: Some(number),
                        row,
                        draw: KeptDraw::Blank,
                        from: 0,
                    });
                }
            }
        }
    }
    rows
}

/// The cells a row under a call opens on that a copy leaves out: the branch or the indent, and
/// the bar beside a changed line, whose sign stays.
pub(crate) fn part_cells(part: PagePart) -> usize {
    match part {
        PagePart::None => 0,
        PagePart::Code => 3,
        _ => 2,
    }
}

fn cells_before(draw: &KeptDraw) -> usize {
    match draw {
        KeptDraw::Quiet(line) => part_cells(line.part),
        _ => 0,
    }
}

/// Whether a task step repeats the operator's message standing right above the run, so drawing it
/// would say the same words twice.
fn repeats_the_message(step: &RunStep, above: Option<&str>) -> bool {
    step.record.record == "task"
        && above.is_some_and(|words| step.record.text.as_deref().map(str::trim) == Some(words))
}

/// The operator's message of the run's turn: the human message the page draws immediately before
/// the run's own item, which stands right above its kept rows. Absent where no human message
/// stands there, so a task of a run that no message started is still drawn.
fn message_above<'a>(state: &'a State, run_id: &str) -> Option<&'a str> {
    let items = page_items(state);
    let at = items.iter().position(|item| match item {
        PageItem::KeptSteps(run) | PageItem::Run(run) => run.run_id.as_deref() == Some(run_id),
        // The run that asked is parked and lists no row of its own: its steps draw above the ask
        // row, so the message above that row is the one a first task may repeat.
        PageItem::Ask { item, .. } => ask_run_id(state, item) == Some(run_id),
        _ => false,
    })?;
    let PageItem::Message(index) = items.get(at.checked_sub(1)?)? else {
        return None;
    };
    let message = state.chat.rows.messages.get(*index)?;
    (message.role == Role::Human).then_some(message.text.as_str())
}

/// How the read of the run's steps ended, from the live store when it names the run, else from
/// the run's kept store.
fn outcome<'a>(state: &'a State, run_id: &str) -> Option<&'a FollowEnd> {
    match state.steps.run_id.as_deref() == Some(run_id) {
        true => state.steps.outcome.as_ref(),
        false => state
            .kept
            .kept(run_id)
            .and_then(|kept| kept.outcome.as_ref()),
    }
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ids::BotId;
    use crate::layout::chat::MESSAGE_TEXT_COLUMN;
    use crate::model::{Message, RunEntry, StepRecord, TimelineEntry, TimelinePayload, Transcript};
    use crate::state::Shown;

    /// One `say` record, the smallest step a read can bring back.
    fn say(seq: u64, text: &str) -> StepRecord {
        StepRecord {
            seq,
            record: "say".to_string(),
            text: Some(text.to_string()),
            ..StepRecord::default()
        }
    }

    /// One thought record with these words.
    fn thinking(seq: u64, text: &str) -> StepRecord {
        StepRecord {
            seq,
            record: "thinking".to_string(),
            text: Some(text.to_string()),
            ..StepRecord::default()
        }
    }

    /// One tool record that ran a command and printed a line.
    fn tool(seq: u64, title: &str) -> StepRecord {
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

    /// A page whose only run is this one, finished.
    fn page(run_id: &str) -> State {
        let mut state = State::default();
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.timelines.by_bot.insert(
            "hello".to_string(),
            Shown {
                payload: Some(TimelinePayload {
                    entries: vec![TimelineEntry::Run(RunEntry {
                        at: "2026-11-25T21:00:30.000Z".to_string(),
                        run_id: Some(run_id.to_string()),
                        state: "done".to_string(),
                        ..RunEntry::default()
                    })],
                    ..TimelinePayload::default()
                }),
                error: None,
            },
        );
        state
    }

    /// Fills a kept store for one run with these records, as a read that ended would.
    fn hold(state: &mut State, run_id: &str, records: Vec<StepRecord>, end: FollowEnd) {
        let id = state.kept.begin(run_id);
        assert!(state.kept.add(id, run_id, records, 0));
        assert!(state.kept.finish(id, run_id, end));
    }

    /// The reply this run wrote, as a message of the transcript.
    fn reply(state: &mut State, run_id: &str, text: &str) {
        state.chat.rows = Transcript {
            messages: vec![Message {
                id: "a1".to_string(),
                bot_id: "hello".to_string(),
                role: Role::Bot,
                text: text.to_string(),
                at: "2026-11-25T21:01:00.000Z".to_string(),
                run_id: Some(run_id.to_string()),
                by: "bot".to_string(),
            }],
            ..Transcript::default()
        };
    }

    /// The rows name their run's own rows apart from each step's, so a landing read finds the same
    /// row again.
    #[test]
    fn the_rows_carry_the_step_identity() {
        let mut state = page("r1");
        hold(
            &mut state,
            "r1",
            vec![thinking(1, "hmm"), tool(2, "make test"), say(3, "all done")],
            FollowEnd::Ended,
        );
        let rows = kept_rows(&state, "r1", 80);
        assert_eq!(
            rows[0].step,
            Some(0),
            "no row of the run stands over its steps"
        );
        let steps: Vec<u64> = rows.iter().filter_map(|row| row.step).collect();
        assert!(
            steps.windows(2).all(|pair| pair[0] <= pair[1]),
            "the steps stand in their order: {steps:?}"
        );
        assert!(
            rows.iter().any(|row| row.step == Some(0)
                && matches!(row.draw, KeptDraw::Spoken { thinks: true, .. })),
            "the thought draws as thinking: {rows:?}"
        );
        assert!(
            rows.iter()
                .any(|row| row.step == Some(1) && matches!(row.draw, KeptDraw::Calls(_))),
            "the tool draws as the one line of its row of calls: {rows:?}"
        );
        assert!(
            rows.iter().any(|row| row.step == Some(2)
                && matches!(row.draw, KeptDraw::Spoken { thinks: false, .. })),
            "the word said draws as speech: {rows:?}"
        );
    }

    /// A thought is drawn whole, however long it is.
    #[test]
    fn a_thought_is_drawn_whole() {
        let mut state = page("r1");
        let text = (0..20)
            .map(|n| format!("line {n}"))
            .collect::<Vec<_>>()
            .join("\n");
        hold(&mut state, "r1", vec![thinking(1, &text)], FollowEnd::Ended);
        let rows = kept_rows(&state, "r1", 40);
        let spoken: Vec<&KeptRow> = rows
            .iter()
            .filter(|row| matches!(row.draw, KeptDraw::Spoken { .. }))
            .collect();
        assert!(
            spoken.len() >= 20,
            "every line of the thought keeps its row, got {}",
            spoken.len()
        );
        assert!(
            spoken.iter().any(|row| matches!(&row.draw, KeptDraw::Spoken { line, .. } if line.text.contains("line 19"))),
            "the last line stands: {rows:?}"
        );
    }

    /// A last word said that equals the reply is not drawn twice, and one that differs is.
    #[test]
    fn a_last_word_said_equal_to_the_reply_is_not_drawn_twice() {
        let mut state = page("r1");
        reply(&mut state, "r1", "The answer.");
        hold(
            &mut state,
            "r1",
            vec![tool(1, "make test"), say(2, "The answer.")],
            FollowEnd::Ended,
        );
        let rows = kept_rows(&state, "r1", 80);
        assert!(
            !rows.iter().any(|row| matches!(&row.draw, KeptDraw::Spoken { line, .. } if line.text.contains("The answer"))),
            "the reply's own words are not drawn again: {rows:?}"
        );
        assert!(
            rows.iter()
                .any(|row| matches!(row.draw, KeptDraw::Calls(_))),
            "the tool still draws: {rows:?}"
        );
        let mut state = page("r1");
        reply(&mut state, "r1", "The answer.");
        hold(
            &mut state,
            "r1",
            vec![say(1, "Some other words.")],
            FollowEnd::Ended,
        );
        let rows = kept_rows(&state, "r1", 80);
        assert!(
            rows.iter().any(|row| matches!(&row.draw, KeptDraw::Spoken { line, .. } if line.text.contains("Some other words"))),
            "a word said that differs from the reply draws: {rows:?}"
        );
    }

    /// A run whose read kept nothing draws one quiet line with the one wording.
    #[test]
    fn a_run_whose_work_was_not_kept_draws_the_line() {
        let mut state = page("r1");
        hold(&mut state, "r1", Vec::new(), FollowEnd::NothingKept);
        let rows = kept_rows(&state, "r1", 80);
        assert_eq!(rows.len(), 1, "{rows:?}");
        assert!(
            matches!(&rows[0].draw, KeptDraw::Note(words) if words == NOT_KEPT),
            "{rows:?}"
        );
        assert_eq!((rows[0].step, rows[0].row), (None, 2));
    }

    /// A run whose steps are not held gives no rows.
    #[test]
    fn a_run_without_held_steps_gives_no_rows() {
        let state = page("r1");
        assert!(kept_rows(&state, "r1", 80).is_empty());
        assert!(kept_rows(&state, "r2", 80).is_empty());
    }

    /// One edit record that changed a line, the step that never folds.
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

    /// One command record, which folds into a row of calls with the commands around it.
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

    /// One task record with these words.
    fn task(seq: u64, text: &str) -> StepRecord {
        StepRecord {
            seq,
            record: "task".to_string(),
            text: Some(text.to_string()),
            ..StepRecord::default()
        }
    }

    /// A step's words start on the message's column at every width, past the mark the page draws
    /// in front of them, so a copy of a step row starts where a copy of a message row does.
    #[test]
    fn steps_stand_at_the_column_of_the_messages() {
        for width in [120usize, 80, 40] {
            let mut state = page("r1");
            state.size.cols = width as u16;
            state.size.rows = 36;
            hold(
                &mut state,
                "r1",
                vec![thinking(1, "hmm"), edit(2), say(3, "all done")],
                FollowEnd::Ended,
            );
            let rows = kept_rows(&state, "r1", width);
            assert!(rows.len() > 3, "{width}: the run's rows draw: {rows:?}");
            for row in &rows {
                match &row.draw {
                    // A row under a call leaves its branch out of a copy as well.
                    KeptDraw::Blank | KeptDraw::Quiet(_) => {}
                    // Every step row's words start at the message's column.
                    _ => assert_eq!(row.from, MESSAGE_TEXT_COLUMN, "{width}: {row:?}"),
                }
            }
        }
    }

    /// One blank row stands around an edit at every height the window gives its steps room,
    /// never two, and one blank stands between any two steps.
    #[test]
    fn one_blank_row_around_an_edit() {
        for height in [24u16, 36, 48] {
            let mut state = page("r1");
            state.size.cols = 120;
            state.size.rows = height;
            hold(
                &mut state,
                "r1",
                vec![
                    thinking(1, "hmm"),
                    command(2, "make build"),
                    command(3, "make test"),
                    edit(4),
                    say(5, "all done"),
                ],
                FollowEnd::Ended,
            );
            let rows = kept_rows(&state, "r1", 80);
            assert!(
                rows.windows(2)
                    .all(|pair| !(pair[0].draws_blank() && pair[1].draws_blank())),
                "{height}: two blank rows stand together: {rows:?}"
            );
            let head = rows
                .iter()
                .position(|row| matches!(&row.draw, KeptDraw::Calls(calls) if calls == &[3]))
                .expect("the edit's head draws");
            let last = rows
                .iter()
                .rposition(|row| row.step == Some(3) && matches!(&row.draw, KeptDraw::Quiet(_)))
                .expect("the edit's changed lines draw");
            assert!(head >= 2 && last + 2 < rows.len(), "{height}: {rows:?}");
            assert!(
                rows[head - 1].draws_blank(),
                "{height}: no blank above the edit: {rows:?}"
            );
            assert!(
                !rows[head - 2].draws_blank(),
                "{height}: two blanks above the edit: {rows:?}"
            );
            assert!(
                rows[last + 1].draws_blank(),
                "{height}: no blank under the edit: {rows:?}"
            );
            assert!(
                !rows[last + 2].draws_blank(),
                "{height}: two blanks under the edit: {rows:?}"
            );
        }
    }

    /// A task that repeats the operator's message of the turn is not drawn: the message stands
    /// right above the run's rows, so the page would say the same words twice. A task whose words
    /// stand nowhere on the page is still drawn.
    #[test]
    fn a_task_that_repeats_the_message_is_not_drawn() {
        let mut state = page("r1");
        state.chat.last_ok_at = Some(0);
        state.chat.rows.messages.push(Message {
            id: "m1".to_string(),
            bot_id: "hello".to_string(),
            role: Role::Human,
            text: "go fix it".to_string(),
            at: "2026-11-25T21:00:00.000Z".to_string(),
            run_id: None,
            by: "ada".to_string(),
        });
        hold(
            &mut state,
            "r1",
            vec![
                task(1, "go fix it"),
                task(2, "write the tests"),
                say(3, "done"),
            ],
            FollowEnd::Ended,
        );
        let rows = kept_rows(&state, "r1", 80);
        let drawn: Vec<u64> = rows.iter().filter_map(|row| row.step).collect();
        assert!(
            !drawn.contains(&0),
            "the task that repeats the message draws no row: {rows:?}"
        );
        assert!(
            drawn.contains(&1),
            "a task whose words stand nowhere on the page is still drawn: {rows:?}"
        );
    }

    /// The run that asked is parked, so the page lists no row for it and its steps draw above the
    /// ask row: the message above that row is still the one its first task repeats, and a task
    /// whose words stand nowhere is still drawn.
    #[test]
    fn the_asking_runs_task_does_not_repeat_the_message_above_the_ask() {
        let mut state = page("r1");
        // The read lists no run for the question, only the item that asked it.
        state.timelines.by_bot.insert(
            "hello".to_string(),
            Shown {
                payload: Some(TimelinePayload {
                    entries: vec![TimelineEntry::Item(crate::model::ItemEntry {
                        id: crate::ids::ItemId("r1".to_string()),
                        at: "2026-11-25T21:00:30.000Z".to_string(),
                        question: "Ship it?".to_string(),
                        state: crate::model::ItemState::Open,
                        expires_at: "2026-11-26T01:14:04.000Z".to_string(),
                        ..crate::model::ItemEntry::default()
                    })],
                    ..TimelinePayload::default()
                }),
                error: None,
            },
        );
        state.chat.last_ok_at = Some(0);
        state.chat.rows.messages.push(Message {
            id: "m1".to_string(),
            bot_id: "hello".to_string(),
            role: Role::Human,
            text: "go fix it".to_string(),
            at: "2026-11-25T21:00:00.000Z".to_string(),
            run_id: None,
            by: "ada".to_string(),
        });
        hold(
            &mut state,
            "r1",
            vec![
                task(1, "go fix it"),
                task(2, "write the tests"),
                say(3, "done"),
            ],
            FollowEnd::Ended,
        );
        let rows = kept_rows(&state, "r1", 80);
        let drawn: Vec<u64> = rows.iter().filter_map(|row| row.step).collect();
        assert!(
            !drawn.contains(&0),
            "the task that repeats the message draws no row: {rows:?}"
        );
        assert!(
            drawn.contains(&1),
            "a task whose words stand nowhere on the page is still drawn: {rows:?}"
        );
    }
}
