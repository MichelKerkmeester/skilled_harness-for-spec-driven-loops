// ───────────────────────────────────────────────────────────────────
// MODULE: Live View Actions
// ───────────────────────────────────────────────────────────────────

//! The live view in the reducer: opening, moving, folding and closing it, and the one follow that
//! reads a run's steps.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Position;

use crate::ids::{BotId, ItemId};
use crate::keys::{Action, Key};
use crate::layout::live::{
    areas, has_clock, has_thoughts, match_row, matching_lines, note_rows, step_rows_within,
    text_column, window_fold,
};
use crate::model::StepRecord;
use crate::screens::live_run::newest_cells;
use crate::state::card::Opening;
use crate::state::{
    live_matches, menu_bot, newer_run, newest_run, step_text, waiting_items, working_run, Effect,
    FindRestore, FollowEnd, FoundLines, Health, LiveFind, LiveView, Place, ReaderState, RunRead,
    State, StepLine, StepLineKind, StepRows, StepStore,
};

use super::answers::stop_run;
use super::overlay::{close_prompt, open_question};
use super::reads::{holding_page, keeping_selection};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Opens the live view on the shown bot's newest run, or on the run named.
///
/// The draft, the page's place and the zone stay as they are, so closing the view gives them back.
/// An open question makes room for the steps of the run that asked and is remembered, and the words
/// typed for it are kept.
pub(super) fn open(state: &mut State, run: Option<String>) {
    if menu_bot(state).is_none() {
        return;
    }
    let card = state.overlay.as_ref().map(|open| open.item_id.clone());
    if let Some(id) = &card {
        close_prompt(state);
        // Until then it must not open by itself, which would close the view.
        state.closed_questions.retain(|closed| closed != id);
        state.closed_questions.push(id.clone());
    }
    state.health = None;
    // The run detail was opened from this very view, which stands under it at its place.
    if state.live.is_some() && run.is_some() && run == state.steps.run_id {
        return;
    }
    // The newest run is what a view that names none reads, and only that one moves on to the next.
    let newest = newest_run(state).and_then(|newest| newest.run_id.as_ref());
    let run = run.filter(|run| Some(run) != newest);
    super::chat::close_chat_lines(state);
    state.selection = None;
    state.press = None;
    // With no follow out the store may hold an older run, or one that went on since.
    if state.steps.reader == ReaderState::Idle {
        holding_page(state, |state| state.steps.bot = None);
    }
    state.live = Some(LiveView {
        run,
        card,
        ..LiveView::default()
    });
}

/// Opens the view for a click in the talk, on the step of this number where it still holds that one.
pub(super) fn open_at(state: &mut State, number: Option<u64>) {
    open(state, None);
    let seen = state.steps.next_number;
    let held = |number: &u64| state.steps.steps.iter().any(|step| step.number == *number);
    let Some(step) = number.filter(held) else {
        return;
    };
    if let Some(live) = state.live.as_mut() {
        live.picked = Some(step);
        live.set_open(step, true);
        live.place = Place::Held { step, row: 0, seen };
    }
}

/// Closes the view for a key, which leads back to the question it was opened from. The card stands
/// there with nothing chosen, and a question that is over by now does not come back.
fn go_back(state: &mut State) -> Vec<Effect> {
    let card = state.live.as_mut().and_then(|live| live.card.take());
    close(state);
    let waits = |id: &ItemId| waiting_items(state).iter().any(|item| &item.id == id);
    match card.filter(waits) {
        Some(id) => {
            state.closed_questions.retain(|closed| closed != &id);
            open_question(state, &id, Opening::Asked)
        }
        None => Vec::new(),
    }
}

/// Closes the live view, which leaves its follow to `settle`: it goes on for the chat while the
/// shown bot works. Of a bot that rests it ends, and the steps it read so far belong to no page,
/// since they are only a part of the run.
pub(super) fn close(state: &mut State) {
    let was_open = state.live.take().is_some();
    if was_open && state.steps.reader == ReaderState::Reading && working_run(state).is_none() {
        state.steps.bot = None;
    }
}

/// The live view's own actions.
pub(super) fn on_action(state: &mut State, action: Action) -> Vec<Effect> {
    if state.live.as_ref().is_some_and(|live| live.stopping) {
        return answer_stop(state, action);
    }
    match action {
        Action::OpenLive => {
            let run = state.health.as_ref().and_then(|health| health.run.as_ref());
            let run = run.map(|run| run.run_id.clone());
            open(state, run);
        }
        Action::Close => return go_back(state),
        Action::MoveUp => move_pick(state, true),
        Action::MoveDown => move_pick(state, false),
        Action::PageUp | Action::PageDown => {
            // One row of the last window stays, so the eye finds its place.
            let page = height(state).saturating_sub(1).max(1);
            scroll(state, action == Action::PageUp, page);
        }
        Action::LiveFold => fold(state),
        Action::OpenAll => fold_all(state),
        Action::AskStop => {
            let works = !state.live_over();
            if let Some(live) = state.live.as_mut() {
                live.stopping = works;
            }
            // An `Enter` typed before the question was drawn was meant for something else.
            state.footer_unseen |= works;
        }
        Action::LiveTop => {
            hold_at(state, 0);
            pick_top(state);
        }
        Action::LiveNewest => follow_newest(state),
        Action::OpenRun => return open_run(state),
        Action::LiveFind => open_find(state),
        Action::LiveOlder | Action::LiveNewer => step_match(state, action == Action::LiveOlder),
        Action::LiveCopy => return copy_step(state),
        _ => {}
    }
    Vec::new()
}

/// A key while the view asks whether the run must stop: `Enter` stops it, `Esc` keeps it and every
/// other key does nothing, so no habit moves the view or ends a run by accident.
fn answer_stop(state: &mut State, action: Action) -> Vec<Effect> {
    let stops = matches!(action, Action::StopRun | Action::LiveFold);
    if !stops && !matches!(action, Action::KeepRun | Action::Close) {
        return Vec::new();
    }
    // Some terminals send `Enter` as another key, so the question itself waits for its frame.
    if stops && state.footer_unseen {
        return Vec::new();
    }
    if let Some(live) = state.live.as_mut() {
        live.stopping = false;
    }
    match menu_bot(state).filter(|_| stops) {
        Some(bot) => stop_run(state, bot),
        None => Vec::new(),
    }
}

/// One wheel step over the live view: one row.
pub(super) fn on_wheel(state: &mut State, up: bool) {
    scroll(state, up, 1);
}

/// A click in the live view: on the words that lead to the newest step it follows again, and on a
/// step it picks that one and opens it, or folds it. A row that belongs to no step does nothing.
pub fn on_click(state: &mut State, column: u16, row: u16) {
    if state.live.as_ref().is_some_and(|live| live.stopping) {
        return;
    }
    let at = Position::new(column, row);
    if newest_cells(state).is_some_and(|cells| cells.contains(at)) {
        return follow_newest(state);
    }
    let steps = areas(state).steps;
    let Some(live) = state.live.as_mut().filter(|_| steps.contains(at)) else {
        return;
    };
    let window = live.window(usize::from(steps.height));
    let Some((step, line)) = window.get(usize::from(row - steps.y)).copied() else {
        return;
    };
    let line = live.rows.get(&step).and_then(|rows| rows.lines.get(line));
    if line.is_some_and(|line| !line.is_note() && !line.is_blank()) {
        live.picked = Some(step);
        fold(state);
    }
}

/// Takes the records of the follow that is out.
pub(super) fn on_steps(state: &mut State, id: u64, records: Vec<StepRecord>, unread: usize) {
    if !is_out(&state.steps, id) {
        return;
    }
    state.steps.unread += unread;
    keeping_selection(state, |state| {
        holding_page(state, |state| {
            for record in records {
                state.steps.add(record);
            }
        });
    });
}

/// Takes the end of the follow that is out. A CLI without the verb is not asked again.
pub(super) fn on_ended(state: &mut State, id: u64, end: FollowEnd) {
    if !is_out(&state.steps, id) {
        return;
    }
    state.live_unsupported |= end == FollowEnd::NoVerb;
    state.steps.finish(end);
}

/// Goes on with a follow that broke, from the record after the last one read, while its run works or
/// the open view waits for it. Only a landed page read asks for it, so a follow that keeps failing
/// starts again no faster than the page is read.
pub(super) fn on_page_read(state: &mut State) -> Vec<Effect> {
    let Some((bot, _)) = wanted(state) else {
        return Vec::new();
    };
    // A read that is still out after a whole poll works, though the run may have no news for it.
    state.steps.failing &= state.steps.reader == ReaderState::Idle;
    let steps = &state.steps;
    let failed = matches!(steps.outcome, Some(FollowEnd::Failed(_)));
    let needed = state.live.is_some() || still_works(state);
    if !failed || steps.bot.as_ref() != Some(&bot) || !needed {
        return Vec::new();
    }
    let steps = &mut state.steps;
    steps.outcome = None;
    vec![start(steps, bot)]
}

/// The bot, and the run when one is named, whose steps must be read now. A view that follows moves
/// on to a run that started since. With the view closed the chat draws the run the bot works on.
fn wanted(state: &State) -> Option<(BotId, Option<String>)> {
    if state.live_unsupported {
        return None;
    }
    let bot = menu_bot(state)?;
    let Some(live) = state.live.as_ref() else {
        let steps = &state.steps;
        let here = steps.bot.as_ref() == Some(&bot);
        let read = steps.run_id.clone().filter(|_| here);
        return match working_run(state) {
            // The steps may name a run the page has not been read since. One it names is judged by
            // the page, so a newer run that was refused does not keep the read.
            Some(run) => {
                let ahead = read.filter(|_| state.read_run().is_none());
                Some((bot, run.run_id.clone().max(ahead)))
            }
            // A run that ended has its last records still to come, and its follow then ends alone.
            None => (here && steps.reader == ReaderState::Reading).then_some((bot, read)),
        };
    };
    let run = match live.place {
        Place::Follow => live.run.clone().or_else(|| newer_run(state)),
        Place::Held { .. } => live.run.clone(),
    };
    Some((bot, run))
}

/// Brings the view and the follow in line with the state a message left: a question closes the
/// view, one follow at most reads what is wanted, and every step has its rows.
pub(super) fn settle(state: &mut State) -> Vec<Effect> {
    if state.overlay.is_some() || menu_bot(state).is_none() {
        close(state);
    }
    let mut effects = settle_follow(state);
    // Beside the one follow, the finished runs near the window are read.
    effects.extend(super::kept::settle_kept(state));
    lay_out(state);
    look_up(state);
    effects
}

/// Starts or stops the follow when what is read is not what is wanted.
fn settle_follow(state: &mut State) -> Vec<Effect> {
    // A named run and the question the view came from belong to the bot it was opened on.
    if state.steps.bot.is_some() && state.steps.bot != state.chat_view.bot {
        if let Some(live) = state.live.as_mut() {
            live.run = None;
            live.card = None;
        }
    }
    let Some((bot, run)) = wanted(state) else {
        let out = std::mem::take(&mut state.steps.reader) == ReaderState::Reading;
        return match out {
            true => vec![Effect::FollowStop],
            false => Vec::new(),
        };
    };
    let steps = &state.steps;
    let same = steps.bot.as_ref() == Some(&bot) && (run.is_none() || run == steps.run_id);
    if same && (steps.reader == ReaderState::Reading || steps.outcome.is_some()) {
        return Vec::new();
    }
    // The page names the run a follow without one will read, so a follow that ends before its
    // first record is still known to be of that run.
    let known = run
        .clone()
        .or_else(|| newest_run(state).and_then(|newest| newest.run_id.clone()));
    let steps = StepStore {
        bot: Some(bot.clone()),
        run_id: run,
        reader_id: state.steps.reader_id,
        ..StepStore::default()
    };
    holding_page(state, |state| {
        let ended = std::mem::replace(&mut state.steps, steps);
        // The run that just ended stays on the page while the follow turns to the next one.
        if ended.outcome == Some(FollowEnd::Ended) && !ended.steps.is_empty() {
            if let Some(run_id) = ended.run_id.clone() {
                state.kept.hold(&run_id, ended);
            }
        }
    });
    if let Some(live) = state.live.as_mut() {
        *live = LiveView {
            run: live.run.take(),
            card: live.card.take(),
            ..LiveView::default()
        };
    }
    let effect = start(&mut state.steps, bot);
    state.steps.run_id = known;
    vec![effect]
}

/// Starts a follow of the store's run after the last record the store holds.
fn start(steps: &mut StepStore, bot: BotId) -> Effect {
    steps.reader_id += 1;
    steps.reader = ReaderState::Reading;
    steps.named = steps.run_id.is_some();
    Effect::Follow {
        id: steps.reader_id,
        bot,
        run: steps.run_id.clone(),
        after: steps.last_seq,
    }
}

/// Whether a message is of the follow that is out. A stopped follow may have sent one just before.
fn is_out(steps: &StepStore, id: u64) -> bool {
    steps.reader == ReaderState::Reading && steps.reader_id == id
}

/// Whether the shown bot's page says the run that is read still works.
fn still_works(state: &State) -> bool {
    state.read_run().is_some_and(|run| run.state == "working")
}

/// Wraps the steps whose record, width or fold changed and forgets the ones that left the store.
fn lay_out(state: &mut State) {
    // The size line is all a too small screen draws, so the rows wait for a width to wrap at.
    if state.live.is_none() || state.too_small() {
        return;
    }
    let area = areas(state).steps;
    let room = usize::from(area.width).saturating_sub(text_column(area.width));
    let notes = note_rows(state, area.width, room.max(1));
    let fold = window_fold(state);
    let withheld = has_thoughts(state);
    let over = state.live_over();
    let steps = &state.steps;
    let Some(live) = state.live.as_mut() else {
        return;
    };
    // A run that ended leaves nothing to stop.
    live.stopping &= !over;
    let height = usize::from(area.height);
    let held = matches!(live.place, Place::Held { .. });
    let (kept_above, stood_below) = take_notes(live, area.width);
    let oldest = steps.steps.front().map_or(steps.next_number, |s| s.number);
    live.rows = live.rows.split_off(&oldest);
    live.open = live.open.split_off(&oldest);
    live.picked = live.picked.map(|picked| picked.max(oldest));
    for step in &steps.steps {
        let (seq, width, open) = (step.record.seq, area.width, live.is_open(step.number));
        let known = live.rows.get(&step.number);
        // A row that a later thought gives an older one would move the rows a held view stands on.
        let withheld = known
            .filter(|_| held)
            .map_or(withheld, |rows| rows.withheld);
        let same = known.is_some_and(|rows| {
            (rows.seq, rows.width, rows.open, rows.fold, rows.withheld)
                == (seq, width, open, fold, withheld)
        });
        if same {
            continue;
        }
        let lines = step_rows_within(step, open, width, fold, withheld);
        live.rows.insert(
            step.number,
            StepRows {
                seq,
                width,
                open,
                fold,
                withheld,
                lines,
                ..StepRows::default()
            },
        );
    }
    let plain_code = state.chat_view.highlight_off;
    for rows in live.rows.values_mut() {
        rows.plain_code = plain_code;
    }
    end_bare(live, notes.1.is_empty(), held);
    let stands_below = put_notes(live, notes, kept_above);
    fill_below(live, stood_below.saturating_sub(stands_below), height);
    // The place is written down as the window draws it, so a later step cannot move a row by
    // making room under it.
    if held {
        let top = live.top(height);
        hold(live, top, steps.next_number);
    }
}

/// Leaves the blank row under the last step out where nothing stands below it, and gives it back to
/// a step that something came under. A held view takes none away, since its rows would move.
fn end_bare(live: &mut LiveView, nothing_below: bool, held: bool) {
    let last = live.drawn_steps().next_back();
    for (number, step) in &mut live.rows {
        let ends = nothing_below && Some(*number) == last;
        if step.bare && !ends {
            step.lines.push(StepLine::new(StepLineKind::Body, ""));
            step.bare = false;
        } else if ends && !held && step.lines.last().is_some_and(StepLine::is_blank) {
            step.lines.pop();
            step.bare = true;
        }
    }
}

fn blank_note() -> StepLine {
    StepLine::new(StepLineKind::Note, "")
}

/// Takes the sentences about the run out of the steps they stand with, so each step has its own
/// rows alone again.
///
/// While the view is held it gives back the first step and the sentences that stood over it at this
/// width, because a sentence that came or went there would move every row in the window. With them
/// comes how many rows stood under the last step.
fn take_notes(live: &mut LiveView, width: u16) -> (Option<(u64, Vec<StepLine>)>, usize) {
    let first = live.drawn_steps().next();
    let held = matches!(live.place, Place::Held { .. });
    let mut above = None;
    let mut below = 0;
    for (number, step) in &mut live.rows {
        let noted = |line: Option<&StepLine>| line.is_some_and(StepLine::is_note);
        if held && Some(*number) == first && step.width == width {
            let lines = step.lines.iter().take_while(|line| line.is_note());
            above = Some((*number, lines.cloned().collect()));
        }
        if held && step.width == width {
            below += step
                .lines
                .iter()
                .rev()
                .take_while(|line| line.is_note())
                .count();
        }
        if noted(step.lines.first()) || noted(step.lines.last()) {
            step.lines.retain(|line| !line.is_note());
        }
    }
    (above, below)
}

/// Puts the sentences about the run over the first step and under the last one, where they scroll
/// with the steps and every key counts them as it counts any other row. Gives back how many rows
/// stand under the last step.
fn put_notes(
    live: &mut LiveView,
    (mut above, mut below): (Vec<StepLine>, Vec<StepLine>),
    kept_above: Option<(u64, Vec<StepLine>)>,
) -> usize {
    let first = live.drawn_steps().next();
    let last = live.drawn_steps().next_back();
    if !above.is_empty() {
        above.push(blank_note());
    }
    if let Some((_, kept)) = kept_above.filter(|(number, _)| Some(*number) == first) {
        above = kept;
    }
    if let Some(step) = first.and_then(|first| live.rows.get_mut(&first)) {
        step.lines.splice(0..0, above);
    }
    if let Some(step) = last.and_then(|last| live.rows.get_mut(&last)) {
        let set_apart = step.lines.last().is_some_and(StepLine::is_blank);
        // What the run does now or asks reads as its next step, which stands right under a step of
        // one row. A sentence never does.
        let sentence = below
            .first()
            .is_some_and(|row| row.kind == StepLineKind::Note);
        if sentence && !set_apart {
            below.insert(0, blank_note());
        }
        let stands = below.len();
        step.lines.extend(below);
        return stands;
    }
    0
}

/// Fills a held window with blank rows under the last step where sentences left, at most as many as
/// left. Without them the window would no longer be full and every row in it would move down.
fn fill_below(live: &mut LiveView, left: usize, height: usize) {
    let Place::Held { step, row, .. } = live.place else {
        return;
    };
    let end = live.rows_before(step) + row + height;
    let missing = end.saturating_sub(live.rows_before(u64::MAX)).min(left);
    let last = live.drawn_steps().next_back();
    if let Some(step) = last.and_then(|last| live.rows.get_mut(&last)) {
        step.lines.extend((0..missing).map(|_| blank_note()));
    }
}

/// The rows of the window the steps are drawn in.
fn height(state: &State) -> usize {
    usize::from(areas(state).steps.height)
}

/// Holds the view with this row at the window's top. The steps that came since it was first held
/// stay the new ones.
fn hold(live: &mut LiveView, top: usize, next_number: u64) {
    let seen = match live.place {
        Place::Held { seen, .. } => seen,
        Place::Follow => next_number,
    };
    // Before the first step there is no place to hold.
    let Some((step, row)) = live.all_rows().nth(top) else {
        return;
    };
    live.place = Place::Held { step, row, seen };
}

/// Holds the open view with this row at the window's top.
fn hold_at(state: &mut State, top: usize) {
    let next_number = state.steps.next_number;
    if let Some(live) = state.live.as_mut() {
        hold(live, top, next_number);
    }
}

/// Picks the first step in the window.
fn pick_top(state: &mut State) {
    let height = height(state);
    if let Some(live) = state.live.as_mut() {
        live.picked = live.window(height).first().map(|(step, _)| *step);
    }
}

/// Follows the newest step again, and the newest run with it.
///
/// An open find stays held on the last row instead, so no new step moves the row that is read.
fn follow_newest(state: &mut State) {
    let height = height(state);
    if let Some(live) = state.live.as_mut() {
        if live.find.is_some() {
            let newest = live.drawn_steps().next_back();
            live.picked = newest;
            let last = live.last_top(height);
            return hold_at(state, last);
        }
        live.place = Place::Follow;
        live.picked = None;
    }
}

/// Picks the step above or below. Down on the last step follows again.
fn move_pick(state: &mut State, up: bool) {
    let Some(live) = state.live.as_ref() else {
        return;
    };
    let Some(pick) = live.pick() else {
        return;
    };
    let next = match up {
        true => live.drawn_steps().rfind(|step| *step < pick).or(Some(pick)),
        false => live.drawn_steps().find(|step| *step > pick),
    };
    match next {
        Some(next) => reveal(state, next),
        None => follow_newest(state),
    }
}

/// Picks a step and holds the view where its first row, and as many more as fit, are drawn.
fn reveal(state: &mut State, step: u64) {
    let height = height(state);
    let Some(live) = state.live.as_mut() else {
        return;
    };
    live.picked = Some(step);
    let head = live.rows_before(step);
    let end = live.rows_before(step + 1);
    let top = live.top(height).max(end.saturating_sub(height)).min(head);
    hold_at(state, top);
}

/// Scrolls the window by this many rows and picks its first step. The top row holds words, so a
/// row without words never stays at the top: scrolling down goes on to the next row with words,
/// scrolling up back to the previous one. Reaching the last row follows again.
fn scroll(state: &mut State, up: bool, by: usize) {
    let height = height(state);
    let Some(live) = state.live.as_ref() else {
        return;
    };
    let top = live.top(height);
    let last = live.last_top(height);
    // Whether each row draws no words, over the rows of all the steps: the blank rows of a box
    // and between two steps, and a sentence row without words. A row that draws its words when it
    // is drawn, such as the time of a tool still running, is not one.
    let wordless: Vec<bool> = live
        .all_rows()
        .map(|(step, row)| {
            let line = &live.rows[&step].lines[row];
            line.text.is_empty()
                && !matches!(
                    line.kind,
                    StepLineKind::Took | StepLineKind::Busy | StepLineKind::Asks
                )
        })
        .collect();
    let wordless_at = |at: usize| wordless.get(at).copied().unwrap_or(false);
    // The row to hold at, absent when the scroll follows the newest step again.
    let land = if up {
        // Back to the previous row with words, never above the first row.
        let raw = top.saturating_sub(by);
        let mut land = raw;
        while land > 0 && wordless_at(land) {
            land -= 1;
        }
        if wordless_at(land) {
            // Every row up to here is without words, so stand on the first one with words, but
            // never below the row the scroll started on: a wheel up never moves the view down.
            land = raw;
            while land < top && wordless_at(land) {
                land += 1;
            }
        }
        Some(land)
    } else {
        let raw = top + by;
        if raw >= last {
            None
        } else {
            // On to the next row with words, never past the last top.
            let mut land = raw;
            while wordless_at(land) {
                land += 1;
            }
            (land < last).then_some(land)
        }
    };
    match land {
        Some(land) => {
            hold_at(state, land);
            pick_top(state);
        }
        None => follow_newest(state),
    }
}

/// Opens the picked step, or folds it, and holds the view so no new step moves what was opened.
fn fold(state: &mut State) {
    let height = height(state);
    let Some(live) = state.live.as_mut() else {
        return;
    };
    let Some(pick) = live.pick() else {
        return;
    };
    let top = live.top(height);
    live.set_open(pick, !live.is_open(pick));
    hold_at(state, top);
    lay_out(state);
    reveal(state, pick);
}

/// The place of a step's first row over the rows of every step. The sentences about the run stand
/// with the rows of the first step, and the box of a tool may open on a blank row.
fn head_row(live: &LiveView, step: u64) -> usize {
    let rows = live.rows.get(&step).map_or(&[][..], |rows| &rows.lines);
    let over = |line: &&StepLine| line.is_note() || line.kind == StepLineKind::Air;
    live.rows_before(step) + rows.iter().take_while(over).count()
}

/// Opens every step, or folds every one again. The picked step stays on its row of the window. A
/// view that follows the newest step goes on following it.
fn fold_all(state: &mut State) {
    let height = height(state);
    let Some(live) = state.live.as_mut() else {
        return;
    };
    let Some(pick) = live.pick() else {
        return;
    };
    let top = live.top(height);
    let follows = live.place == Place::Follow && live.picked.is_none();
    // The wheel can leave the pick a row or two over the window, and then it takes the first one.
    let above = head_row(live, pick).saturating_sub(top);
    live.open_all = !live.open_all;
    live.open.clear();
    if follows {
        return lay_out(state);
    }
    live.picked = Some(pick);
    hold_at(state, top);
    lay_out(state);
    let top = state.live.as_ref();
    let top = top.map_or(0, |live| head_row(live, pick).saturating_sub(above));
    hold_at(state, top);
}

/// Opens the detail of the run the view shows, over the view.
fn open_run(state: &mut State) -> Vec<Effect> {
    let Some(run_id) = state.steps.run_id.clone() else {
        return Vec::new();
    };
    state.health = Some(Health {
        run: Some(RunRead {
            run_id: run_id.clone(),
            ..RunRead::default()
        }),
        ..Health::default()
    });
    vec![Effect::FetchRun { run_id }]
}

/// Copies the picked step as the store keeps it, folded or not.
fn copy_step(state: &State) -> Vec<Effect> {
    let pick = state.live.as_ref().and_then(LiveView::pick);
    let mut steps = state.steps.steps.iter();
    let step = steps.find(|step| Some(step.number) == pick);
    let text = step.map(step_text).unwrap_or_default();
    match text.is_empty() {
        true => Vec::new(),
        false => vec![Effect::Copy { text }],
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. FIND
// ───────────────────────────────────────────────────────────────────

/// Opens the find, or gives it the letters again. It holds the view, so the steps that come stay
/// under the row that is read.
fn open_find(state: &mut State) {
    let height = height(state);
    let Some(live) = state.live.as_mut() else {
        return;
    };
    if let Some(find) = live.find.as_mut() {
        find.typing = true;
        return;
    }
    // Before the first step there is nothing to find and no place to hold.
    let Some(pick) = live.pick() else {
        return;
    };
    live.find = Some(LiveFind {
        typing: true,
        restore: FindRestore {
            place: live.place,
            picked: live.picked,
            open_all: live.open_all,
            open: live.open.clone(),
        },
        ..LiveFind::default()
    });
    live.picked = Some(pick);
    let top = live.top(height);
    hold_at(state, top);
}

/// Closes the find and gives back the place, the pick and the folds it was opened on.
fn close_find(state: &mut State) {
    let Some(live) = state.live.as_mut() else {
        return;
    };
    if let Some(find) = live.find.take() {
        live.place = find.restore.place;
        live.picked = find.restore.picked;
        live.open_all = find.restore.open_all;
        live.open = find.restore.open;
    }
}

/// A key while the find is open. While it takes typing, a character and Backspace edit the text
/// and `Enter` goes to the newest match. After that `Enter` goes back to the match, `n` and `N`
/// step to the next older and newer one, `c` copies the picked step and `Ctrl+F` takes typing
/// again. `Esc` closes the find. The keys that move, close or leave the view and the one that opens
/// a waiting question fall through, and every other key does nothing.
pub(super) fn live_find_key(state: &mut State, key: Key) -> Option<Vec<Effect>> {
    // The question to stop the run stands over the find and takes the keys first.
    state.live.as_ref().filter(|live| !live.stopping)?;
    let find = state.live.as_mut()?.find.as_mut()?;
    match key {
        Key::Ctrl('c' | 'd' | 'f' | 'l' | 'n' | 'o' | 't' | 'z')
        | Key::Alt('n')
        | Key::Up
        | Key::Down
        | Key::PageUp
        | Key::PageDown
        | Key::Home
        | Key::End => return None,
        Key::Esc => close_find(state),
        Key::Char(c) if find.typing => edit_query(find, |query| query.push(c)),
        Key::Backspace if find.typing => edit_query(find, |query| {
            query.pop();
        }),
        Key::Enter => {
            let newest = live_matches(find).next_back();
            // With nothing found the text stays open, so the next letter still changes it.
            if let Some(to) = find.at.filter(|_| !find.typing).or(newest) {
                find.typing = false;
                go_to_match(state, to);
            }
        }
        Key::Char('n' | 'N' | 'c') => return None,
        _ => {}
    }
    Some(Vec::new())
}

/// The first line of a paste goes into the text of the find while it takes typing.
pub(super) fn find_paste(state: &mut State, text: &str) {
    let find = state.live.as_mut().and_then(|live| live.find.as_mut());
    if let Some(find) = find.filter(|find| find.typing) {
        let line = text.lines().next().unwrap_or_default();
        edit_query(find, |query| query.push_str(line));
    }
}

/// Changes the text of the find, which makes everything found for the old one stale.
fn edit_query(find: &mut LiveFind, edit: impl FnOnce(&mut String)) {
    edit(&mut find.query);
    find.at = None;
    find.found.clear();
}

/// Looks the text of an open find up in the steps that are new or changed since the last time.
fn look_up(state: &mut State) {
    let wide = has_clock(areas(state).steps.width);
    let fold = window_fold(state);
    let boxed = fold.boxed;
    let steps = &state.steps;
    let Some(find) = state.live.as_mut().and_then(|live| live.find.as_mut()) else {
        return;
    };
    let oldest = steps.steps.front().map_or(steps.next_number, |s| s.number);
    find.found = find.found.split_off(&oldest);
    for step in &steps.steps {
        let seq = step.record.seq;
        let known = find.found.get(&step.number);
        if known.is_some_and(|found| (found.seq, found.wide, found.boxed) == (seq, wide, boxed)) {
            continue;
        }
        let lines = matching_lines(step, &find.query, wide, fold);
        let found = FoundLines {
            seq,
            wide,
            boxed,
            lines,
        };
        find.found.insert(step.number, found);
    }
}

/// Goes from the match last gone to to the next older or newer one, or stays on the last of them.
fn step_match(state: &mut State, older: bool) {
    let find = state.live.as_ref().and_then(|live| live.find.as_ref());
    let Some((find, at)) = find.and_then(|find| find.at.map(|at| (find, at))) else {
        return;
    };
    let to = match older {
        true => live_matches(find).rfind(|to| *to < at),
        false => live_matches(find).find(|to| *to > at),
    };
    go_to_match(state, to.unwrap_or(at));
}

/// Picks the step of a match, opens it where its first row does not show the match, and scrolls no
/// further than the match needs to be in the window.
fn go_to_match(state: &mut State, to: (u64, usize)) {
    let area = areas(state).steps;
    let fold = window_fold(state);
    let (number, line) = to;
    let mut steps = state.steps.steps.iter();
    let step = steps.find(|step| step.number == number);
    let Some((live, step)) = state.live.as_mut().zip(step) else {
        return;
    };
    let Some(find) = live.find.as_mut() else {
        return;
    };
    find.at = Some(to);
    let row = match_row(step, line, &find.query, area.width, fold);
    live.picked = Some(number);
    if row > 0 {
        live.set_open(number, true);
    }
    lay_out(state);
    let height = usize::from(area.height);
    let Some(live) = state.live.as_ref() else {
        return;
    };
    let head = head_row(live, number);
    let row = head + row;
    let least = (row + 1).saturating_sub(height);
    // The first row of the step names it, so it stays in the window where both fit.
    let most = if head >= least { head } else { row };
    let top = live.top(height).max(least).min(most);
    hold_at(state, top);
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::keys::Key;
    use crate::model::{InboxItem, ItemState, RunEntry, StatusRow, TimelineEntry, TimelinePayload};
    use crate::state::{ChatMode, Msg, Palette, Payload, Read, Size, Verb, Zone};
    use crate::update::test_support::inbox_read;
    use crate::update::update;

    /// The page of `hello`, one of two bots, with a draft typed and its runs read.
    fn page(runs: &[(&str, &str)]) -> State {
        let mut state = State {
            size: Size { cols: 80, rows: 24 },
            mouse: true,
            ..State::default()
        };
        state.status.rows.rows = ["digest", "hello"]
            .iter()
            .map(|id| StatusRow {
                kind: "bot".to_string(),
                bot_id: (*id).to_string(),
                ..StatusRow::default()
            })
            .collect();
        state.inbox.last_ok_at = Some(0);
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat_view.mode = ChatMode::Typing;
        state.chat_view.draft = "half a line".to_string();
        state.chat_view.caret = 4;
        land_page(&mut state, runs);
        state
    }

    /// Lands a read of the shown bot's page that names these runs, oldest first.
    fn land_page(state: &mut State, runs: &[(&str, &str)]) -> Vec<Effect> {
        let entries = runs
            .iter()
            .map(|(id, word)| {
                TimelineEntry::Run(RunEntry {
                    run_id: Some((*id).to_string()),
                    state: (*word).to_string(),
                    ..RunEntry::default()
                })
            })
            .collect();
        let bot = state.chat_view.bot.clone().expect("a bot is shown");
        let generation = state.timelines.generation;
        let outcome = Ok(Read {
            payload: Payload::Timeline(TimelinePayload {
                entries,
                ..TimelinePayload::default()
            }),
            warning: None,
        });
        update(
            state,
            Msg::Shown {
                bot,
                generation,
                outcome,
            },
        )
    }

    fn press(state: &mut State, key: Key) -> Vec<Effect> {
        update(state, Msg::Key(key))
    }

    /// The follows a message asked for: the id, the bot, the run and the record to go on after.
    fn follows(effects: &[Effect]) -> Vec<(u64, &str, Option<&str>, u64)> {
        effects
            .iter()
            .filter_map(|effect| match effect {
                Effect::Follow {
                    id,
                    bot,
                    run,
                    after,
                } => Some((*id, bot.0.as_str(), run.as_deref(), *after)),
                _ => None,
            })
            .collect()
    }

    /// Lands this many one-row steps from the follow that is out.
    fn land_steps(state: &mut State, count: u64) {
        let from = state.steps.last_seq + 1;
        let records = (from..from + count)
            .map(|seq| StepRecord {
                seq,
                record: "tool".to_string(),
                id: Some(format!("t{seq}")),
                title: Some(format!("step {seq}")),
                ..StepRecord::default()
            })
            .collect();
        let id = state.steps.reader_id;
        update(
            state,
            Msg::Steps {
                id,
                records,
                unread: 0,
            },
        );
    }

    /// Lands the end of the follow that is out.
    fn land_end(state: &mut State, end: FollowEnd) -> Vec<Effect> {
        let id = state.steps.reader_id;
        update(state, Msg::FollowEnded { id, end })
    }

    /// Lands a questions read in which the shown bot asks.
    fn land_question(state: &mut State) -> Vec<Effect> {
        let asked = InboxItem {
            id: ItemId("q".to_string()),
            bot_id: "hello".to_string(),
            question: "Which channel?".to_string(),
            state: ItemState::Open,
            ..InboxItem::default()
        };
        let generation = state.inbox.generation;
        update(
            state,
            Msg::Fetched {
                surface: crate::ids::Surface::Inbox,
                generation,
                outcome: inbox_read(vec![asked]),
            },
        )
    }

    /// An open view on a working run with this many one-row steps.
    fn watching(count: u64) -> State {
        let mut state = page(&[("r1", "working")]);
        press(&mut state, Key::Ctrl('t'));
        land_steps(&mut state, count);
        state
    }

    fn live(state: &State) -> &LiveView {
        state.live.as_ref().expect("the live view is open")
    }

    /// The numbers of the steps the window draws, top to bottom.
    fn drawn(state: &State) -> Vec<u64> {
        let rows = live(state).window(height(state));
        rows.into_iter().map(|(step, _)| step).collect()
    }

    /// Every way in opens the view and every way out gives the page back as it was.
    #[test]
    fn open_and_close_leaves_the_page_as_it_was() {
        for close in [Key::Ctrl('t'), Key::Esc] {
            for zone in [Zone::Pane, Zone::Panel] {
                let mut state = page(&[("r1", "done")]);
                state.zone = zone;
                state.chat_view.scroll_from_bottom = 3;
                let before = (state.chat_view.clone(), state.zone);
                let effects = press(&mut state, Key::Ctrl('t'));
                assert_eq!(follows(&effects), [(1, "hello", None, 0)]);
                for key in [Key::Char('x'), Key::Alt('n'), Key::Up, Key::PageUp] {
                    press(&mut state, key);
                }
                update(&mut state, Msg::Paste("pasted".to_string()));
                assert!(state.live.is_some());
                let effects = press(&mut state, close);
                assert!(state.live.is_none(), "{close:?}");
                assert_eq!(effects, [Effect::FollowStop]);
                let after = (state.chat_view.clone(), state.zone);
                assert_eq!(after, before, "{close:?}");
            }
        }
    }

    /// A search in the history shows an old line in the draft's place, so opening the view puts the
    /// draft back.
    #[test]
    fn open_and_close_gives_a_searched_draft_back() {
        let mut state = page(&[]);
        press(&mut state, Key::Ctrl('r'));
        assert!(state.history_search.is_some());
        state.chat_view.draft = "an older line".to_string();
        crate::update::apply(&mut state, Action::OpenLive);
        assert!(state.live.is_some() && state.history_search.is_none());
        assert_eq!(state.chat_view.draft, "half a line");
        assert_eq!(state.chat_view.caret, 4);
    }

    /// The menu opens the same view, and a menu opened over the view's help closes it.
    #[test]
    fn open_and_close_through_the_menu() {
        let mut state = page(&[]);
        press(&mut state, Key::Ctrl('p'));
        for c in "steps".chars() {
            press(&mut state, Key::Char(c));
        }
        let effects = press(&mut state, Key::Enter);
        assert_eq!(state.palette, None);
        assert_eq!(follows(&effects).len(), 1);
        press(&mut state, Key::Char('?'));
        assert!(state.live.is_some() && state.help.is_some());
        let effects = press(&mut state, Key::Ctrl('p'));
        assert_eq!(state.palette, Some(Palette::default()));
        assert!(state.live.is_none() && effects.contains(&Effect::FollowStop));
    }

    /// The menu names the steps of each older run by its age, and `Enter` on one reads that run.
    #[test]
    fn the_menu_opens_the_steps_of_an_older_run() {
        let mut state = page(&[("r1", "done"), ("r2", "done")]);
        press(&mut state, Key::Ctrl('p'));
        let older = |state: &State| {
            let listed = crate::state::palette_listed(state);
            let older = listed.into_iter().filter_map(|entry| match entry.command {
                crate::state::Command::OlderSteps(id) => Some((id, entry.detail)),
                _ => None,
            });
            Vec::from_iter(older)
        };
        assert_eq!(older(&state), []);
        for c in "steps".chars() {
            press(&mut state, Key::Char(c));
        }
        assert_eq!(older(&state), [("r1".to_string(), "done".to_string())]);
        press(&mut state, Key::Down);
        let effects = press(&mut state, Key::Enter);
        assert_eq!(state.palette, None);
        assert_eq!(live(&state).run.as_deref(), Some("r1"));
        assert_eq!(follows(&effects).len(), 1);
    }

    /// Whatever moves the view, one follow at most is out, and what an older one still sends is
    /// dropped.
    #[test]
    fn reader_runs_one_follow_at_most() {
        let mut state = watching(2);
        for msg in [
            Msg::Tick { now: 1 },
            Msg::Key(Key::Up),
            Msg::Resize { cols: 40, rows: 12 },
        ] {
            assert_eq!(follows(&update(&mut state, msg)), []);
        }
        // Another bot takes the one follow over, with a store and a place of its own.
        let effects = press(&mut state, Key::Alt('j'));
        assert_eq!(follows(&effects), [(2, "digest", None, 0)]);
        assert!(!effects.contains(&Effect::FollowStop));
        let late = Msg::Steps {
            id: 1,
            records: vec![StepRecord {
                seq: 9,
                record: "say".to_string(),
                ..StepRecord::default()
            }],
            unread: 1,
        };
        assert_eq!(update(&mut state, late), []);
        assert_eq!((state.steps.steps.len(), state.steps.unread), (0, 0));
        assert_eq!(live(&state), &LiveView::default());
        // Closed and opened again, the run is read anew.
        press(&mut state, Key::Esc);
        assert_eq!(
            follows(&press(&mut state, Key::Ctrl('t'))),
            [(3, "digest", None, 0)]
        );
    }

    /// The view shows the newest step until the reader moves up. Then new steps move no row and are
    /// counted, also when a step above the window leaves the full store, until End.
    #[test]
    fn hold_keeps_the_window_while_steps_come_and_go() {
        let mut state = watching(crate::state::STEPS_KEPT as u64);
        let rows = height(&state) as u64;
        let newest = crate::state::STEPS_KEPT as u64;
        assert_eq!(drawn(&state).last(), Some(&(newest - 1)));
        press(&mut state, Key::Up);
        let held = drawn(&state);
        assert_eq!(live(&state).pick(), Some(newest - 2));
        assert_eq!(held.len() as u64, rows);
        land_steps(&mut state, 500);
        assert_eq!(state.steps.dropped, 500);
        assert_eq!(drawn(&state), held);
        let Place::Held { seen, .. } = live(&state).place else {
            panic!("the view follows");
        };
        assert_eq!(state.steps.next_number - seen, 500);
        // Once the held steps themselves are gone the window starts on the oldest one left.
        land_steps(&mut state, newest);
        assert_eq!(drawn(&state).first(), Some(&(newest - 500 + 1000)));
        assert_eq!(live(&state).pick(), Some(newest - 500 + 1000));
        press(&mut state, Key::End);
        assert_eq!(live(&state).place, Place::Follow);
        assert_eq!(drawn(&state).last(), Some(&(2 * newest + 499)));
    }

    /// Down on the last step, a page to the last row and the wheel there each follow again, and
    /// paging picks the first step in the window.
    #[test]
    fn hold_ends_at_the_last_row() {
        let mut state = watching(60);
        let rows = height(&state) as u64;
        for back in [Key::Down, Key::PageDown] {
            press(&mut state, Key::Up);
            press(&mut state, back);
            press(&mut state, back);
            assert_eq!(live(&state).place, Place::Follow, "{back:?}");
        }
        press(&mut state, Key::PageUp);
        // Each step stands in a box with a blank row under it, which the last one leaves out.
        let first = (2 * 60 - 1 - rows - (rows - 1)) / 2;
        assert_eq!(drawn(&state).first(), Some(&first));
        assert_eq!(live(&state).pick(), Some(first));
        press(&mut state, Key::Home);
        assert_eq!(live(&state).pick(), Some(0));
        press(&mut state, Key::End);
        update(&mut state, Msg::Wheel { up: true });
        assert_eq!(drawn(&state).last(), Some(&58));
        update(&mut state, Msg::Wheel { up: false });
        assert_eq!(live(&state).place, Place::Follow);
    }

    /// Enter opens the picked step and folds it again. Either one holds the view, so a new step
    /// moves nothing that was opened.
    #[test]
    fn fold_opens_the_picked_step_and_holds_the_view() {
        let mut state = watching(3);
        let id = state.steps.reader_id;
        let output = (1..=9).map(|n| format!("line {n}")).collect::<Vec<_>>();
        let record = StepRecord {
            seq: 4,
            record: "tool".to_string(),
            output: Some(output.join("\n")),
            ..StepRecord::default()
        };
        update(
            &mut state,
            Msg::Steps {
                id,
                records: vec![record],
                unread: 0,
            },
        );
        // As the last step it has no blank row under it, which it gets once another one follows.
        let folded = live(&state).rows[&3].lines.len() + 1;
        press(&mut state, Key::Enter);
        assert!(live(&state).open.contains(&3));
        assert!(live(&state).rows[&3].lines.len() > folded);
        let opened = drawn(&state);
        land_steps(&mut state, 40);
        assert_eq!(drawn(&state)[..opened.len()], opened);
        press(&mut state, Key::Enter);
        assert!(live(&state).open.is_empty());
        assert_eq!(live(&state).rows[&3].lines.len(), folded);
    }

    /// A question that opens by itself closes the view and leaves the follow of a run at work to
    /// the chat. The key on its card opens the view and leads back.
    #[test]
    fn question_closes_the_view() {
        let mut state = watching(3);
        state.chat_view.mode = ChatMode::Main;
        state.chat_view.draft.clear();
        let effects = land_question(&mut state);
        assert!(state.overlay.is_some() && state.live.is_none());
        assert!(!effects.contains(&Effect::FollowStop));
        assert_eq!(state.steps.reader, ReaderState::Reading);
        // From its card the key opens the steps, and the same key goes back to the card.
        press(&mut state, Key::Ctrl('t'));
        assert!(state.live.is_some() && state.overlay.is_none());
        assert_eq!(update(&mut state, Msg::Branch { name: None }), []);
        assert!(state.live.is_some(), "the question opened by itself");
        press(&mut state, Key::Ctrl('t'));
        assert!(state.live.is_none() && state.overlay.is_some());
        // A question that was answered meanwhile does not come back.
        press(&mut state, Key::Ctrl('t'));
        let rows = std::mem::take(&mut state.inbox.rows);
        press(&mut state, Key::Esc);
        assert!(state.live.is_none() && state.overlay.is_none());
        state.inbox.rows = rows;
        press(&mut state, Key::Ctrl('t'));
        assert!(state.live.is_some());
        press(&mut state, Key::Alt('n'));
        assert!(state.overlay.is_some() && state.live.is_none());
    }

    /// The live view takes the whole screen, over the list layer as over the page, and gives it
    /// back on Esc. A question opens by itself only over the page, and from the list it waits for
    /// its key. The list is a layer held by `list_open`, not a zone the size picks.
    #[test]
    fn question_and_list_under_a_view_that_fills_a_narrow_screen() {
        for (cols, rows) in [(24, 8), (40, 24), (59, 20)] {
            for on_list in [true, false] {
                let at = format!("{cols}x{rows} list={on_list}");
                let mut state = page(&[("r1", "working")]);
                state.chat_view.mode = ChatMode::Main;
                state.chat_view.draft.clear();
                if on_list {
                    crate::state::open_list(&mut state);
                } else {
                    crate::state::close_list(&mut state);
                }
                update(&mut state, Msg::Resize { cols, rows });
                assert_eq!(state.list_shown(), on_list, "{at}");
                press(&mut state, Key::Ctrl('t'));
                land_steps(&mut state, 3);
                let drawn = areas(&state);
                assert_eq!((drawn.title.x, drawn.title.y), (1, 0), "{at}");
                assert_eq!(drawn.title.width, cols - 2, "{at}");
                assert_eq!(drawn.steps.bottom(), rows - 3, "{at}");
                let before = state.chat_view.clone();
                for row in 0..rows - 1 {
                    for column in 0..cols {
                        update(&mut state, Msg::Click { column, row });
                    }
                }
                assert!(state.live.is_some() && state.list_open == on_list, "{at}");
                assert_eq!(state.chat_view, before, "{at}");
                press(&mut state, Key::Esc);
                assert_eq!(state.list_shown(), on_list, "{at}");

                press(&mut state, Key::Ctrl('t'));
                land_question(&mut state);
                assert_eq!(state.overlay.is_none(), on_list, "{at}");
                assert_eq!(state.live.is_some(), on_list, "{at}");
                press(&mut state, Key::Alt('n'));
                assert!(state.overlay.is_some() && state.live.is_none(), "{at}");
            }
        }
    }

    /// A follow that broke goes on after the last record it read, once per page read, while its run
    /// works. Of a run that ended only an open view asks again.
    #[test]
    fn reader_that_failed_goes_on_with_the_next_page_read() {
        let mut state = watching(5);
        press(&mut state, Key::Up);
        let place = live(&state).place;
        let failed = || FollowEnd::Failed("bots: steps-unreadable: EIO".to_string());
        assert_eq!(land_end(&mut state, failed()), []);
        assert_eq!(update(&mut state, Msg::Branch { name: None }), []);
        let effects = land_page(&mut state, &[("r1", "working")]);
        assert_eq!(follows(&effects), [(2, "hello", Some("r1"), 5)]);
        assert_eq!((state.steps.steps.len(), live(&state).place), (5, place));
        let effects = land_page(&mut state, &[("r1", "working")]);
        assert_eq!(follows(&effects), []);
        land_end(&mut state, failed());
        assert!(state.steps.failing);
        let effects = land_page(&mut state, &[("r1", "done")]);
        assert_eq!(follows(&effects), [(3, "hello", Some("r1"), 5)]);
        // The words about it stay while it is tried again, and go once the read holds.
        assert!(state.steps.failing);
        land_page(&mut state, &[("r1", "done")]);
        assert!(!state.steps.failing);
        land_end(&mut state, failed());
        press(&mut state, Key::Esc);
        let effects = land_page(&mut state, &[("r1", "done")]);
        assert_eq!(follows(&effects), []);
    }

    /// Lands steps of a few rows each: the title, what the command printed and the blank under it.
    fn land_tall(state: &mut State, count: usize) {
        let steps: Vec<serde_json::Value> = (0..count)
            .map(|n| {
                serde_json::json!({"type": "tool", "id": format!("tall-{n}"), "kind": "command",
                    "title": format!("make {n}"), "state": "ok", "output": "a\nb\nc\nd"})
            })
            .collect();
        land_records(state, &steps);
    }

    /// The row of the window the picked step starts on.
    fn pick_row(state: &State) -> Option<usize> {
        let pick = live(state).pick().expect("a step is picked");
        let window = live(state).window(height(state));
        window
            .iter()
            .position(|(step, row)| *step == pick && *row == 0)
    }

    /// One action opens every step and the same one folds them all, with the picked step on its row
    /// both times. A step that comes meanwhile opens too, and one step can be folded alone.
    #[test]
    fn open_all_keeps_the_picked_step_on_its_row() {
        for (cols, rows) in [(40, 20), (80, 24), (120, 30)] {
            let mut state = page(&[("r1", "working")]);
            update(&mut state, Msg::Resize { cols, rows });
            press(&mut state, Key::Ctrl('t'));
            land_tall(&mut state, 30);
            for _ in 0..9 {
                press(&mut state, Key::Up);
            }
            let before = pick_row(&state);
            assert!(before.is_some());
            on_action(&mut state, Action::OpenAll);
            settle(&mut state);
            assert_eq!(pick_row(&state), before, "{cols}x{rows}");
            assert!(live(&state).rows.values().all(|rows| rows.open));
            land_steps(&mut state, 1);
            assert!(live(&state).rows.values().all(|rows| rows.open));
            press(&mut state, Key::Enter);
            let folded = live(&state).rows.values().filter(|rows| !rows.open);
            assert_eq!(folded.count(), 1);
            let before = pick_row(&state);
            on_action(&mut state, Action::OpenAll);
            settle(&mut state);
            assert_eq!(pick_row(&state), before, "{cols}x{rows}");
            assert!(live(&state).rows.values().all(|rows| !rows.open));
        }
    }

    /// A view that follows the newest step goes on following it while every step is opened and
    /// folded again.
    #[test]
    fn open_all_goes_on_following_the_newest() {
        let mut state = watching(1);
        land_tall(&mut state, 30);
        for open in [true, false] {
            on_action(&mut state, Action::OpenAll);
            settle(&mut state);
            assert_eq!(live(&state).open_all, open);
            land_steps(&mut state, 1);
            assert_eq!(live(&state).place, Place::Follow);
            assert_eq!(live(&state).pick(), live(&state).drawn_steps().next_back());
        }
    }

    /// A click picks a step and opens it, a second one folds it, and a row between two steps takes
    /// none. The words at the end of the status row lead back to the newest step.
    #[test]
    fn click_opens_a_step_and_leads_to_the_newest() {
        let mut state = watching(1);
        land_tall(&mut state, 8);
        let area = areas(&state).steps;
        let row_of = |state: &State, step: u64, line: usize| {
            let window = live(state).window(height(state));
            let at = window.iter().position(|at| *at == (step, line));
            area.y + u16::try_from(at.expect("the row is drawn")).expect("a row")
        };
        assert_eq!(newest_cells(&state), None);
        let row = row_of(&state, 7, 1);
        on_click(&mut state, 20, row);
        assert_eq!(live(&state).pick(), Some(7));
        assert!(live(&state).is_open(7));
        settle(&mut state);
        let row = row_of(&state, 7, 0);
        on_click(&mut state, 20, row);
        assert!(!live(&state).is_open(7));
        settle(&mut state);
        let before = state.live.clone();
        let blank = live(&state).rows[&6].lines.len() - 1;
        let row = row_of(&state, 6, blank);
        on_click(&mut state, 20, row);
        on_click(&mut state, 0, 0);
        assert_eq!(state.live, before);
        let cells = newest_cells(&state).expect("a held view names the way back");
        on_click(&mut state, cells.x, cells.y);
        assert_eq!(live(&state).place, Place::Follow);
    }

    /// The question to stop a run stands only while the run works.
    #[test]
    fn stop_question_goes_with_the_run() {
        let mut state = watching(2);
        on_action(&mut state, Action::AskStop);
        assert!(live(&state).stopping);
        land_records(
            &mut state,
            &[serde_json::json!({"type": "end", "outcome": "completed"})],
        );
        assert!(!live(&state).stopping);
        on_action(&mut state, Action::AskStop);
        assert!(!live(&state).stopping);
    }

    /// Only Enter on the question stops the run, `Esc` keeps it and the view with it, and no other
    /// key or click does anything meanwhile, also over an open find.
    #[test]
    fn stop_question_takes_enter_and_esc_alone() {
        for find in [false, true] {
            let mut state = watching(40);
            if find {
                press(&mut state, Key::Ctrl('f'));
            }
            on_action(&mut state, Action::AskStop);
            let asked = state.live.clone();
            for key in [Key::Up, Key::PageUp, Key::Char('x'), Key::Char('i')] {
                assert_eq!(press(&mut state, key), [], "{key:?}");
            }
            let top = areas(&state).steps.y;
            on_click(&mut state, 20, top);
            assert_eq!(state.live, asked);
            assert_eq!(press(&mut state, Key::Esc), []);
            assert!(!live(&state).stopping);
            assert_eq!(live(&state).find.is_some(), find);
            on_action(&mut state, Action::AskStop);
            for early in [Key::Enter, Key::ShiftEnter] {
                assert_eq!(
                    press(&mut state, early),
                    [],
                    "the question was not drawn yet"
                );
            }
            assert!(live(&state).stopping);
            state.footer_unseen = false;
            let bot = BotId("hello".to_string());
            let verb = Verb::Stop;
            assert_eq!(press(&mut state, Key::Enter), [Effect::Verb { verb, bot }]);
            assert!(!live(&state).stopping);
        }
    }

    /// The last step has no blank row under it, and gets it back once a step stands there.
    #[test]
    fn last_step_ends_the_view() {
        let mut state = watching(1);
        land_tall(&mut state, 1);
        assert!(!live(&state).rows[&1].lines[4].is_blank());
        assert_eq!(live(&state).rows[&1].lines.len(), 5);
        land_steps(&mut state, 1);
        assert!(live(&state).rows[&1].lines[5].is_blank());
        assert_eq!(live(&state).rows[&2].lines.len(), 1);
    }

    /// Every other end is an answer, so the run is not asked for again until the view is opened anew.
    #[test]
    fn reader_that_got_an_answer_asks_no_more() {
        for end in [
            FollowEnd::Ended,
            FollowEnd::NoEnd,
            FollowEnd::NothingKept,
            FollowEnd::NewerFormat,
        ] {
            let mut state = page(&[("r1", "working")]);
            assert_eq!(state.steps.reader_id, 1);
            assert_eq!(follows(&press(&mut state, Key::Ctrl('t'))), []);
            assert_eq!(land_end(&mut state, end.clone()), []);
            let effects = land_page(&mut state, &[("r1", "working")]);
            assert_eq!(follows(&effects), [], "{end:?}");
            press(&mut state, Key::Esc);
            let effects = press(&mut state, Key::Ctrl('t'));
            assert_eq!(follows(&effects), [(2, "hello", None, 0)], "{end:?}");
        }
    }

    /// A bots CLI without the verb is asked once in a session, for whatever bot.
    #[test]
    fn reader_asks_an_old_cli_once() {
        let mut state = page(&[("r1", "working")]);
        press(&mut state, Key::Ctrl('t'));
        assert_eq!(land_end(&mut state, FollowEnd::NoVerb), []);
        assert!(state.live_unsupported);
        for key in [Key::Alt('j'), Key::Esc, Key::Ctrl('t')] {
            assert_eq!(follows(&press(&mut state, key)), [], "{key:?}");
        }
        assert!(state.live.is_some());
    }

    /// A view that follows moves on to a new run. A held one stays on its run and knows of the new
    /// one, until End.
    #[test]
    fn new_run_waits_while_the_view_is_held() {
        let mut state = watching(5);
        let effects = land_page(&mut state, &[("r1", "done"), ("r2", "working")]);
        assert_eq!(follows(&effects), [(2, "hello", Some("r2"), 0)]);
        assert!(state.steps.steps.is_empty());
        land_steps(&mut state, 5);
        press(&mut state, Key::Up);
        let runs = [("r2", "done"), ("r3", "working")];
        assert_eq!(follows(&land_page(&mut state, &runs)), []);
        assert_eq!(newer_run(&state).as_deref(), Some("r3"));
        assert_eq!(state.steps.steps.len(), 5);
        let effects = press(&mut state, Key::End);
        assert_eq!(follows(&effects), [(3, "hello", Some("r3"), 0)]);
        assert_eq!(newer_run(&state), None);
        // A run the page has not named yet is no reason to go back to the one it names.
        let mut state = page(&[("r1", "done")]);
        press(&mut state, Key::Ctrl('t'));
        let id = state.steps.reader_id;
        let first = StepRecord {
            seq: 1,
            record: "run".to_string(),
            run_id: Some("r2".to_string()),
            ..StepRecord::default()
        };
        update(
            &mut state,
            Msg::Steps {
                id,
                records: vec![first],
                unread: 0,
            },
        );
        assert_eq!(follows(&land_page(&mut state, &[("r1", "done")])), []);
    }

    /// `i` opens the detail of the run over the view, and leaving it finds the view at its place.
    #[test]
    fn run_detail_opens_over_the_view() {
        for back in [Key::Esc, Key::Ctrl('t')] {
            let mut state = watching(60);
            press(&mut state, Key::PageUp);
            let before = state.live.clone();
            let effects = press(&mut state, Key::Char('i'));
            let run_id = "r1".to_string();
            assert_eq!(effects, [Effect::FetchRun { run_id }]);
            assert!(state.run_sheet());
            assert_eq!(press(&mut state, back), []);
            assert!(state.health.is_none());
            assert_eq!(state.live, before, "{back:?}");
        }
    }

    /// Ctrl+T in the detail of an older run reads that run, which no newer run takes away. Another
    /// bot in the view is read from its newest run.
    #[test]
    fn run_detail_opens_the_view_of_its_run() {
        let runs = [("r1", "done"), ("r2", "working")];
        let mut state = page(&runs);
        state.health = Some(Health {
            run: Some(RunRead {
                run_id: "r1".to_string(),
                ..RunRead::default()
            }),
            ..Health::default()
        });
        let effects = press(&mut state, Key::Ctrl('t'));
        assert_eq!(follows(&effects), [(2, "hello", Some("r1"), 0)]);
        land_steps(&mut state, 3);
        land_end(&mut state, FollowEnd::Ended);
        assert_eq!(follows(&land_page(&mut state, &runs)), []);
        assert_eq!(newer_run(&state), None);
        let effects = press(&mut state, Key::Alt('j'));
        assert_eq!(follows(&effects), [(3, "digest", None, 0)]);
        press(&mut state, Key::Alt('k'));
        assert_eq!(state.steps.run_id.as_deref(), Some("r2"));
        press(&mut state, Key::Esc);
        // The view and the chat now read the same run, so the one follow stays.
        assert_eq!(follows(&press(&mut state, Key::Ctrl('t'))), []);
        assert_eq!(state.steps.reader_id, 4);
    }

    /// Nothing of the page under the view takes the mouse. The bots list does where it is drawn:
    /// as a layer over the page once the view is closed, never beside the view.
    #[test]
    fn mouse_reaches_only_what_is_drawn() {
        let mut state = watching(3);
        let before = state.chat_view.clone();
        for row in 0..23 {
            for column in (0..80).step_by(3) {
                update(&mut state, Msg::Click { column, row });
                update(&mut state, Msg::Drag { column: 40, row: 9 });
                assert_eq!((state.press, state.selection), (None, None));
                update(&mut state, Msg::Release { column: 0, row: 0 });
            }
        }
        assert_eq!(state.chat_view, before);
        assert!(state.live.is_some());

        // The list is drawn as a layer over the page, not beside the live view, so it takes the
        // mouse once the view is closed and the list is open.
        press(&mut state, Key::Esc);
        assert!(state.live.is_none());
        press(&mut state, Key::Alt('s'));
        assert!(state.list_open);
        let frame = crate::selection::frame(&state);
        let rows: Vec<String> = (0..state.size.rows)
            .map(|y| {
                (0..state.size.cols)
                    .map(|x| frame[(x, y)].symbol())
                    .collect()
            })
            .collect();
        let digest_row = rows
            .iter()
            .position(|row| row.contains("digest"))
            .expect("digest is drawn in the list") as u16;
        let shown = |state: &State| state.chat_view.bot.clone().expect("a bot is shown").0;
        // The first click picks the row and the second one opens it.
        for _ in 0..2 {
            update(
                &mut state,
                Msg::Click {
                    column: 8,
                    row: digest_row,
                },
            );
        }
        assert_eq!(shown(&state), "digest");
    }

    /// A follow that was asked for by name reads that run, so a record that calls the run something
    /// else never starts the follow again.
    #[test]
    fn reader_of_a_named_run_is_started_once() {
        let mut state = watching(1);
        let effects = land_page(&mut state, &[("r1", "done"), ("r2", "working")]);
        assert_eq!(follows(&effects), [(2, "hello", Some("r2"), 0)]);
        let run = StepRecord {
            seq: 1,
            record: "run".to_string(),
            run_id: Some("r1".to_string()),
            ..StepRecord::default()
        };
        let msg = Msg::Steps {
            id: 2,
            records: vec![run],
            unread: 0,
        };
        assert_eq!(update(&mut state, msg), []);
        assert_eq!(state.steps.run_id.as_deref(), Some("r2"));
    }

    /// Ctrl+T in the detail of the newest run opens the view as the page does, so it moves on when
    /// the next run starts.
    #[test]
    fn run_detail_of_the_newest_run_follows_the_next_one() {
        let mut state = page(&[("r1", "done"), ("r2", "working")]);
        state.health = Some(Health {
            run: Some(RunRead {
                run_id: "r2".to_string(),
                ..RunRead::default()
            }),
            ..Health::default()
        });
        let effects = press(&mut state, Key::Ctrl('t'));
        assert_eq!(follows(&effects), []);
        assert_eq!(state.steps.run_id.as_deref(), Some("r2"));
        let effects = land_page(&mut state, &[("r2", "done"), ("r3", "working")]);
        assert_eq!(follows(&effects), [(2, "hello", Some("r3"), 0)]);
    }

    /// A click on the bot that is already shown changes nothing of its page, which the view hides.
    #[test]
    fn mouse_on_the_shown_bot_leaves_its_page() {
        let mut state = watching(3);
        update(
            &mut state,
            Msg::Resize {
                cols: 120,
                rows: 24,
            },
        );
        state.chat_view.conversation = Some("release".to_string());
        let before = state.chat_view.clone();
        for row in 0..23 {
            update(&mut state, Msg::Click { column: 8, row });
            if state.chat_view.bot != before.bot {
                press(&mut state, Key::Alt('j'));
            }
            assert_eq!(state.chat_view, before, "row {row}");
        }
        assert!(state.live.is_some());
    }

    /// A held view keeps its first step through every width, and through a screen too small to draw
    /// while the steps under it go on.
    #[test]
    fn hold_survives_a_resize() {
        let mut state = watching(200);
        press(&mut state, Key::PageUp);
        let first = drawn(&state)[0];
        for (cols, rows) in [(59, 20), (100, 30), (99, 24), (10, 4), (24, 8), (160, 50)] {
            update(&mut state, Msg::Resize { cols, rows });
            land_steps(&mut state, 50);
            if !state.too_small() {
                assert_eq!(drawn(&state)[0], first, "{cols}x{rows}");
            }
        }
        assert_eq!(live(&state).pick(), Some(first));
    }

    /// A shown bot that is gone hands the view to the bot that takes the page, with one follow, and
    /// with no bot left the view closes.
    #[test]
    fn reader_leaves_a_removed_bot() {
        let mut state = watching(3);
        press(&mut state, Key::Alt('j'));
        press(&mut state, Key::Alt('k'));
        let id = state.steps.reader_id;
        let digest = crate::model::BoardRow {
            id: "digest".to_string(),
            ..crate::model::BoardRow::default()
        };
        crate::update::tabs::reconcile(&mut state, &[digest]);
        let effects = update(&mut state, Msg::Branch { name: None });
        assert_eq!(follows(&effects), [(id + 1, "digest", None, 0)]);
        crate::update::tabs::reconcile(&mut state, &[]);
        let effects = update(&mut state, Msg::Branch { name: None });
        assert_eq!(effects, [Effect::FollowStop]);
        assert!(state.live.is_none());
    }

    /// Lands these records from the follow that is out, numbered after the last one read.
    fn land_records(state: &mut State, records: &[serde_json::Value]) {
        let from = state.steps.last_seq + 1;
        let records = (from..).zip(records).map(|(seq, record)| {
            let mut record = record.clone();
            record["seq"] = seq.into();
            serde_json::from_value(record).expect("a step record")
        });
        let msg = Msg::Steps {
            id: state.steps.reader_id,
            records: records.collect(),
            unread: 0,
        };
        update(state, msg);
    }

    fn typed(state: &mut State, text: &str) {
        for c in text.chars() {
            assert_eq!(press(state, Key::Char(c)), []);
        }
    }

    fn find(state: &State) -> &LiveFind {
        live(state).find.as_ref().expect("the find is open")
    }

    /// The rows in the window that hold this text.
    fn rows_with(state: &State, text: &str) -> Vec<u64> {
        let rows = live(state).window(height(state)).into_iter();
        rows.filter(|(step, row)| live(state).rows[step].lines[*row].text.contains(text))
            .map(|(step, _)| step)
            .collect()
    }

    /// Enter goes to the newest match, n and N to the older and the newer one, into the body of a
    /// folded step too. A new step moves no row meanwhile, and Esc gives the view back as it was.
    #[test]
    fn live_find_jumps_and_opens_folded_step() {
        let long = |at: usize| {
            let mut lines = vec!["plain".to_string(); 60];
            lines[at] = format!("{}the Needle in it", "word ".repeat(40));
            lines.join("\n")
        };
        let patch = "@@ -1,2 +1,2 @@\n-old\n+a needle\n context";
        let records = [
            serde_json::json!({"type": "tool", "id": "a", "kind": "read", "title": "src/needle.rs",
                "state": "ok", "output": "one"}),
            serde_json::json!({"type": "tool", "id": "b", "kind": "command", "title": "make",
                "state": "ok", "output": long(30), "cut": {"at": 3, "lines": 9, "chars": 90}}),
            serde_json::json!({"type": "tool", "id": "c", "kind": "edit", "title": "x.rs",
                "state": "ok", "files": [{"path": "x.rs", "change": "update", "patch": patch}]}),
        ];
        for (cols, rows) in [(24, 8), (40, 12), (80, 24), (120, 30)] {
            let at = format!("{cols}x{rows}");
            let mut state = page(&[("r1", "working")]);
            update(&mut state, Msg::Resize { cols, rows });
            press(&mut state, Key::Ctrl('t'));
            land_records(&mut state, &records);
            land_steps(&mut state, 40);
            let before = state.live.clone();
            press(&mut state, Key::Ctrl('f'));
            // The letters that act elsewhere are text here, and case does not matter.
            typed(&mut state, "Ncir?n");
            assert_eq!(find(&state).query, "Ncir?n", "{at}");
            for _ in 0..6 {
                press(&mut state, Key::Backspace);
            }
            typed(&mut state, "NEEDL");
            update(&mut state, Msg::Paste("E\nmore".to_string()));
            press(&mut state, Key::Enter);
            assert_eq!(live_matches(find(&state)).count(), 3, "{at}");
            assert_eq!(live(&state).pick(), Some(2), "{at}");
            assert!(rows_with(&state, "a needle").contains(&2), "{at}");

            press(&mut state, Key::Char('n'));
            assert_eq!(live(&state).pick(), Some(1), "{at}");
            assert!(live(&state).open.contains(&1), "{at}");
            assert_eq!(rows_with(&state, "Needle"), [1], "{at}");
            let held = drawn(&state);
            land_steps(&mut state, 5);
            assert_eq!(drawn(&state), held, "{at}");

            // A title stands on the first row, so its step stays folded, but for a path that a
            // narrow row shows the end of.
            press(&mut state, Key::Char('n'));
            assert_eq!(live(&state).pick(), Some(0), "{at}");
            assert_eq!(live(&state).open.contains(&0), cols < 60, "{at}");
            press(&mut state, Key::Char('n'));
            assert_eq!(live(&state).pick(), Some(0), "{at}");
            press(&mut state, Key::Char('N'));
            assert_eq!(live(&state).pick(), Some(1), "{at}");
            press(&mut state, Key::End);
            let held = drawn(&state);
            land_steps(&mut state, 5);
            // A window that skips the blank edge of a box has one free row at its end, which a new
            // step may fill. No row that already stands may move.
            assert!(drawn(&state).starts_with(&held), "{at}");

            press(&mut state, Key::Esc);
            assert_eq!(live(&state).find, None, "{at}");
            let before = before.expect("the live view was open");
            let now = live(&state);
            assert_eq!((now.place, now.picked), (before.place, before.picked));
            assert_eq!(now.open, before.open, "{at}");
            press(&mut state, Key::Esc);
            assert!(state.live.is_none(), "{at}");
        }
    }

    /// What was cut is no match, though the row that counts it says the word. The view stays where
    /// it is and the text can still be changed.
    #[test]
    fn live_find_without_match_moves_nothing() {
        let mut state = watching(40);
        let cut = serde_json::json!({"type": "tool", "id": "a", "kind": "command", "state": "ok",
            "title": "make", "output": "a\nb", "cut": {"at": 1, "lines": 9, "chars": 90}});
        land_records(&mut state, &[cut]);
        press(&mut state, Key::PageUp);
        let window = drawn(&state);
        let before = state.live.clone().expect("the live view is open");
        press(&mut state, Key::Ctrl('f'));
        typed(&mut state, "middle cut");
        for key in [Key::Enter, Key::Enter] {
            press(&mut state, key);
        }
        assert_eq!(drawn(&state), window);
        assert_eq!(live(&state).place, before.place);
        assert_eq!(live(&state).open, before.open);
        assert_eq!(live_matches(find(&state)).count(), 0);
        typed(&mut state, "n");
        assert_eq!(find(&state).query, "middle cutn");
        press(&mut state, Key::Esc);
        assert_eq!(live(&state), &before);
    }

    /// A question that lands while the find is open waits, so no letter answers it.
    #[test]
    fn live_question_waits_for_the_open_find() {
        let mut state = watching(3);
        state.chat_view.mode = ChatMode::Main;
        state.chat_view.draft.clear();
        press(&mut state, Key::Ctrl('f'));
        land_question(&mut state);
        typed(&mut state, "ny1");
        assert!(state.overlay.is_none());
        assert_eq!(find(&state).query, "ny1");
        press(&mut state, Key::Alt('n'));
        assert!(state.live.is_none() && state.overlay.is_some());
    }

    /// A line that opens on more blanks than a format width can hold is searched like any other.
    #[test]
    fn find_reads_a_line_of_blanks_longer_than_a_format_width() {
        let mut state = watching(1);
        let output = format!("{}end", " ".repeat(70_000));
        let record = serde_json::json!({"type": "tool", "id": "a", "kind": "command",
            "state": "ok", "title": "make", "output": output});
        land_records(&mut state, &[record]);
        press(&mut state, Key::Ctrl('f'));
        typed(&mut state, "end");
        assert_eq!(live_matches(find(&state)).count(), 1);
        press(&mut state, Key::Enter);
        assert_eq!(rows_with(&state, "end"), [1]);
    }

    /// The copy holds what the store keeps of the step, and says where a part was cut.
    #[test]
    fn live_copy_takes_whole_step() {
        let mut state = watching(2);
        let output = (1..=30).map(|n| format!("line {n} \u{1b}[31mred"));
        let output = output.collect::<Vec<_>>().join("\n");
        let record = serde_json::json!({"type": "tool", "id": "a", "kind": "edit", "title": "x.rs",
            "state": "failed", "output": output, "cut": {"at": 1, "lines": 9, "chars": 90},
            "files": [{"path": "x.rs", "change": "update", "patch": "@@ -1 +1 @@\n-a\n+b"}]});
        land_records(&mut state, &[record]);
        let effects = press(&mut state, Key::Char('c'));
        let rest = (2..=30)
            .map(|n| format!("\nline {n} red"))
            .collect::<String>();
        let text =
            format!("x.rs\nupdate x.rs\n@@ -1 +1 @@\n-a\n+b\nline 1 red\n9 lines cut here{rest}");
        assert_eq!(effects, [Effect::Copy { text }]);
        press(&mut state, Key::Up);
        let text = "step 2".to_string();
        assert_eq!(press(&mut state, Key::Char('c')), [Effect::Copy { text }]);
    }

    #[test]
    fn live_copy_on_empty_view_does_nothing() {
        let mut state = watching(0);
        for key in [Key::Char('c'), Key::Ctrl('f'), Key::Char('n')] {
            assert_eq!(press(&mut state, key), [], "{key:?}");
        }
        assert_eq!(live(&state), &LiveView::default());
    }

    /// With the view closed the shown bot's run at work is read, whichever run the view showed. A
    /// follow that is out when the run ends goes on to its last record, and a bot that rests, or
    /// one that takes the page, ends it.
    #[test]
    fn reader_serves_the_chat_while_the_bot_works() {
        let runs = [("r1", "done"), ("r2", "working")];
        let mut state = page(&runs);
        assert_eq!(state.steps.run_id.as_deref(), Some("r2"));
        // The open view goes first, also when it shows an older run.
        open(&mut state, Some("r1".to_string()));
        let effects = update(&mut state, Msg::Branch { name: None });
        assert_eq!(follows(&effects), [(2, "hello", Some("r1"), 0)]);
        assert_eq!(follows(&land_page(&mut state, &runs)), []);
        let effects = press(&mut state, Key::Esc);
        assert_eq!(follows(&effects), [(3, "hello", Some("r2"), 0)]);
        assert!(!effects.contains(&Effect::FollowStop));

        // Its last records are still to come when the page already says the run ended.
        land_steps(&mut state, 2);
        assert_eq!(land_page(&mut state, &[("r2", "done")]), []);
        assert_eq!(state.steps.reader, ReaderState::Reading);
        land_steps(&mut state, 1);
        assert_eq!(land_end(&mut state, FollowEnd::Ended), []);
        assert_eq!(state.steps.steps.len(), 3);
        let effects = land_page(&mut state, &[("r2", "done"), ("r3", "working")]);
        assert_eq!(follows(&effects), [(4, "hello", Some("r3"), 0)]);
        // A page read from before the run started takes nothing back.
        assert_eq!(land_page(&mut state, &runs), []);
        let effects = press(&mut state, Key::Alt('j'));
        assert!(effects.contains(&Effect::FollowStop) && follows(&effects).is_empty());
    }

    /// A newer run that was refused while the bot works on another gives the read back with the
    /// view that showed it.
    #[test]
    fn a_refused_run_does_not_keep_the_read() {
        let runs = [("r1", "working"), ("r2", "refused")];
        let mut state = page(&runs);
        assert_eq!(state.steps.run_id.as_deref(), Some("r1"));
        open(&mut state, Some("r2".to_string()));
        let effects = update(&mut state, Msg::Branch { name: None });
        assert_eq!(follows(&effects), [(2, "hello", Some("r2"), 0)]);
        land_end(&mut state, FollowEnd::Ended);
        let effects = press(&mut state, Key::Esc);
        assert_eq!(follows(&effects), [(3, "hello", Some("r1"), 0)]);
    }

    /// Steps read in part by a view on a bot that rests are not kept for its page.
    #[test]
    fn close_drops_a_run_read_in_part() {
        let mut state = page(&[("r1", "done")]);
        press(&mut state, Key::Ctrl('t'));
        land_steps(&mut state, 3);
        assert_eq!(press(&mut state, Key::Esc), [Effect::FollowStop]);
        assert_eq!(state.steps.bot, None);
        press(&mut state, Key::Ctrl('t'));
        land_steps(&mut state, 3);
        land_end(&mut state, FollowEnd::Ended);
        assert_eq!(press(&mut state, Key::Esc), []);
        assert_eq!(state.steps.bot, state.chat_view.bot);
        assert_eq!(state.steps.steps.len(), 3);
    }

    /// A selection goes when a step puts other text under it, and stays over text that did not
    /// move. On a conversation the composer sits at a fixed foot, so its draft stays; a step line
    /// in the run's entry moves when another step lands.
    #[test]
    fn steps_clear_a_selection_they_move() {
        for (words, stays) in [("half a line", true), ("step 9", false)] {
            let mut state = page(&[("r1", "working")]);
            state.chat.last_ok_at = Some(0);
            land_steps(&mut state, 9);
            let frame = crate::selection::frame(&state);
            let region = crate::layout::frame::body_rect(&state);
            let mut lines = (region.y..region.bottom())
                .filter_map(|row| crate::selection::line_at(&frame, region, row));
            let line = lines.find(|line| line.text(&frame).contains(words));
            assert!(line.is_some(), "no row says {words}");
            state.selection = line;
            land_steps(&mut state, 1);
            assert_eq!(state.selection.is_some(), stays, "{words}");
        }
    }

    /// Plain scrolling never leaves a row without words at the top of the window: every stop holds
    /// words, the wheel moves at least one row while it can, and both ends are reached.
    #[test]
    fn scroll_lands_on_a_row_with_words() {
        // A short screen whose window shows few rows: the steps stand in boxes, so rows without
        // words lie between the rows with words, and the last top stands on a row with words.
        let mut state = page(&[("r1", "working")]);
        update(&mut state, Msg::Resize { cols: 80, rows: 37 });
        press(&mut state, Key::Ctrl('t'));
        land_steps(&mut state, 20);
        let height = height(&state);
        let total = live(&state).all_rows().count();
        // The window's top row: its place, its kind and whether it holds words.
        let top_row = |state: &State| {
            let live = live(state);
            let top = live.top(height);
            live.all_rows().nth(top).map(|(step, row)| {
                let line = &live.rows[&step].lines[row];
                (top, line.kind, line.text.is_empty())
            })
        };
        // The steps stand in boxes, so rows without words lie between the rows with words.
        let any_wordless = live(&state)
            .all_rows()
            .any(|(step, row)| live(&state).rows[&step].lines[row].text.is_empty());
        assert!(any_wordless, "no row without words to skip");
        // Wheel up row by row: every stop holds words, and the wheel moves back while it can.
        let mut reached_top = false;
        for _ in 0..=total {
            let before = live(&state).top(height);
            update(&mut state, Msg::Wheel { up: true });
            let (top, kind, empty) = top_row(&state).expect("a row at the top");
            assert_ne!(kind, StepLineKind::Air, "the top row at {top}");
            assert!(!empty, "the top row at {top} holds no words");
            if top == before {
                // The top end: every row above holds no words, so the wheel moves no row.
                let above = live(&state)
                    .all_rows()
                    .take(top)
                    .all(|(step, row)| live(&state).rows[&step].lines[row].text.is_empty());
                assert!(above, "a row with words stands above the top end");
                reached_top = true;
                break;
            }
            assert!(top < before, "the wheel up moves back from {before}");
        }
        assert!(reached_top, "the wheel up never reached the top end");
        // Wheel down row by row: every stop holds words, until the last top, where the view
        // follows the newest step again.
        let mut reached_bottom = false;
        for _ in 0..=total {
            let before = live(&state).top(height);
            update(&mut state, Msg::Wheel { up: false });
            let (top, kind, empty) = top_row(&state).expect("a row at the top");
            assert_ne!(kind, StepLineKind::Air, "the top row at {top}");
            assert!(!empty, "the top row at {top} holds no words");
            if live(&state).place == Place::Follow {
                reached_bottom = true;
                break;
            }
            assert!(top > before, "the wheel down moves on from {before}");
        }
        assert!(reached_bottom, "the wheel down never reached the last top");
    }

    /// A wheel up never moves the view down: held on a first row without words, with no row with
    /// words above it, one wheel up leaves the top where it stands.
    #[test]
    fn wheel_up_from_a_wordless_first_row_never_moves_down() {
        let mut state = watching(20);
        // The first row of the first step, made one without words, and the view held on it.
        let first = live(&state).drawn_steps().next().expect("a step is drawn");
        state
            .live
            .as_mut()
            .expect("the live view is open")
            .rows
            .get_mut(&first)
            .expect("the first step has rows")
            .lines
            .insert(0, blank_note());
        hold_at(&mut state, 0);
        assert_eq!(live(&state).top(height(&state)), 0);
        update(&mut state, Msg::Wheel { up: true });
        assert_eq!(
            live(&state).top(height(&state)),
            0,
            "a wheel up moved the view down from a wordless first row"
        );
    }
}
