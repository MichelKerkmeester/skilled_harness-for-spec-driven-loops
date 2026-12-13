// ───────────────────────────────────────────────────────────────────
// MODULE: Attention
// ───────────────────────────────────────────────────────────────────

//! What needs the operator next: the open items in the order they wait, the bots in the order
//! they ask for attention, and the runs that finished since the operator last looked at a bot.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::cmp::Reverse;

use crate::ids::{BotId, EpochMs, ItemId};
use crate::model::{
    parse_utc, ActivityRow, InboxItem, ItemState, RunState, StatusLastRun, StatusRow,
};

use super::State;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The age of the last good Activity read past which its working rows describe the last poll
/// rather than the screen, so no bot is said to be working from it.
const FRESH_MS: i64 = 30_000;

/// How long a working run's output log may stay still before its row calls the run quiet.
///
/// Five minutes is a third of the executor's default 900-second timeout, so a quiet run is named
/// while most of its budget is left. It is thirty times the ten-second poll of a quiet screen and
/// ten times `FRESH_MS`, so a late read alone never calls a run quiet. An executor can think or
/// wait on one tool call that long, so the row says quiet and never says the run has stalled.
pub const QUIET_MS: EpochMs = 300_000;

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Whether an inbox item still waits on this screen's answer: open, not answered from here and
/// with no answer out.
///
/// Every surface that marks a waiting item reads this one predicate, so a count and a needs-you
/// mark never disagree about one item.
pub(crate) fn waiting(state: &State, item: &InboxItem) -> bool {
    item.state == ItemState::Open
        && !state.answered.iter().any(|mark| mark.id == item.id)
        && !state.pending_answers.contains(&item.id)
}

/// The items that wait on an answer, oldest first by the time each was asked, the id breaking a
/// tie. The inbox read lists the newest first, so the order is set here rather than taken from it.
pub fn waiting_items(state: &State) -> Vec<&InboxItem> {
    let mut items: Vec<&InboxItem> = state
        .inbox
        .rows
        .iter()
        .filter(|item| waiting(state, item))
        .collect();
    items.sort_by(|left, right| {
        left.at
            .cmp(&right.at)
            .then_with(|| left.id.0.cmp(&right.id.0))
    });
    items
}

/// The item that waits after `after` in the oldest-first order, wrapping to the oldest, or the
/// oldest waiting item when `after` names none or names an item that no longer waits.
pub fn next_needs_you(state: &State, after: Option<&ItemId>) -> Option<ItemId> {
    let items = waiting_items(state);
    let Some(after) = after else {
        return items.first().map(|item| item.id.clone());
    };
    match items.iter().position(|item| &item.id == after) {
        Some(at) => items
            .get(at + 1)
            .or_else(|| items.first())
            .map(|item| item.id.clone()),
        None => {
            // An answered item has left the list, so the walk goes on from where it stood.
            let stood = state.inbox.rows.iter().find(|item| &item.id == after);
            stood
                .and_then(|gone| {
                    items.iter().find(|item| {
                        (item.at.as_str(), item.id.0.as_str())
                            > (gone.at.as_str(), gone.id.0.as_str())
                    })
                })
                .or_else(|| items.first())
                .map(|item| item.id.clone())
        }
    }
}

/// The first working row the last good Activity read holds for this bot, while that read is fresh
/// enough to describe the screen rather than the poll before it.
///
/// A bot's lease admits one run at a time, and a dead run's leftover child holds that lease until
/// it ends, so a bot has one working row and the first is that one.
pub fn working_row<'a>(state: &'a State, bot: &str) -> Option<&'a ActivityRow> {
    let at = state.activity.last_ok_at?;
    if state.now - at >= FRESH_MS {
        return None;
    }
    state
        .activity
        .rows
        .iter()
        .flat_map(|group| group.rows.iter())
        .find(|row| row.bot_id == bot && row.state == RunState::Working)
}

/// Whether the last good Activity read holds a working row for this bot, while that read is fresh
/// enough to describe the screen rather than the poll before it.
pub fn bot_working(state: &State, bot: &str) -> bool {
    working_row(state, bot).is_some()
}

/// How long a working run has written nothing, once that is longer than `QUIET_MS`.
///
/// A run that has written nothing yet is never judged, because several executor kinds print
/// nothing until they end, so their silence is the normal shape of their work and the row's own
/// `no output yet` already says it.
pub fn quiet_for(now: EpochMs, row: &ActivityRow) -> Option<EpochMs> {
    if row.state != RunState::Working {
        return None;
    }
    let last = parse_utc(row.progress.as_ref()?.last_output_at.as_deref()?)?;
    let still = now - last;
    (still > QUIET_MS).then_some(still)
}

/// Whether a last run failed, by the class its exit carries.
///
/// A parked run carries the operator class and waits on an answer, so it has not failed. Every
/// other operator exit has, and the four automatic classes always have.
pub fn run_failed(run: &StatusLastRun) -> bool {
    match run.exit_class.as_deref() {
        Some("author" | "environment" | "hub" | "budget") => true,
        Some("operator") => run.exit_reason.as_deref() != Some("awaiting-decision"),
        _ => false,
    }
}

/// The bot rows of the status payload.
fn bot_rows(state: &State) -> impl Iterator<Item = &StatusRow> {
    state
        .status
        .rows
        .rows
        .iter()
        .filter(|row| row.kind == "bot")
}

/// The run id a bot's last run carries, empty when it names none.
fn last_run_id(row: &StatusRow) -> &str {
    row.last_run
        .as_ref()
        .and_then(|run| run.run_id.as_deref())
        .unwrap_or_default()
}

/// Whether a bot's last run ended after the run the operator last saw for that bot. Run ids sort by
/// the time they started, so the compare reads no clock.
pub fn unseen(state: &State, row: &StatusRow) -> bool {
    let Some(run) = row.last_run.as_ref() else {
        return false;
    };
    // A run with no exit is still going, and a run going on is not news yet.
    if run.exit_reason.is_none() && run.exit_class.is_none() {
        return false;
    }
    let id = last_run_id(row);
    match state.seen_runs.iter().find(|(bot, _)| bot == &row.bot_id) {
        Some((_, seen)) => id > seen.as_str(),
        None => false,
    }
}

/// How many bots ended a run the operator has not looked at, which the bots panel marks.
pub fn unseen_count(state: &State) -> usize {
    bot_rows(state).filter(|row| unseen(state, row)).count()
}

/// The bot the page draws, which the bots panel marks: the bot whose conversation and timeline
/// the page shows.
pub fn shown_bot(state: &State) -> Option<&str> {
    state.chat_view.bot.as_ref().map(|bot| bot.0.as_str())
}

/// Sets the seen runs from status reads. The first read that lands counts every bot's last run as
/// seen, so the runs that ended before the screen looked are not news. A bot a later read names for
/// the first time starts with nothing seen, so a run it has already finished reads as unseen.
pub fn baseline_seen(state: &mut State) {
    if state.status.last_ok_at.is_none() {
        return;
    }
    let first = !state.seen_baselined;
    state.seen_baselined = true;
    let runs: Vec<(String, String)> = bot_rows(state)
        .map(|row| {
            let seen = if first {
                last_run_id(row).to_string()
            } else {
                String::new()
            };
            (row.bot_id.clone(), seen)
        })
        .collect();
    for (bot, run) in runs {
        if !state.seen_runs.iter().any(|(seen, _)| seen == &bot) {
            state.seen_runs.push((bot, run));
        }
    }
}

/// Counts the last run of the bot the main pane draws as seen, so a bot the operator looks at never
/// reads as unseen. A bot no status read has named yet is left to the baseline.
///
/// While the terminal has lost focus nobody is looking, so a run that lands then stays unseen. The
/// caller runs this after every message, so the focus report that brings focus back marks the run
/// seen if its bot is still shown. A terminal that never reports focus marks as it always did.
pub fn note_seen(state: &mut State) {
    if state.focus == super::Focus::Unfocused {
        return;
    }
    let Some(shown) = shown_bot(state).map(str::to_string) else {
        return;
    };
    let Some(run) = bot_rows(state)
        .find(|row| row.bot_id == shown)
        .map(|row| last_run_id(row).to_string())
    else {
        return;
    };
    if let Some(entry) = state.seen_runs.iter_mut().find(|(bot, _)| bot == &shown) {
        if entry.1 != run {
            entry.1 = run;
            if !state.held_rank.contains(&shown) {
                state.held_rank.push(shown);
            }
        }
    }
}

/// The six groups a bot stands in, the most urgent first. The order is the panel's, the header's
/// and the next-waiting walk's, so the three never disagree about which bot comes first.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Group {
    /// An item of the bot waits on an answer from this screen.
    NeedsYou,
    /// The bot's last run failed. It stays here once seen, until a later run ends otherwise,
    /// so a failure is never dressed as an ending.
    Failed,
    /// A fresh Activity read holds a working row for the bot.
    Working,
    /// The bot has a fire due: a next fire on the board or a scheduled row in the Activity read.
    Scheduled,
    /// The bot has finished a run and nothing above holds.
    Done,
    /// The bot has never run and has nothing due.
    Idle,
}

impl Group {
    /// Every group, most urgent first.
    pub const ALL: [Group; 6] = [
        Group::NeedsYou,
        Group::Failed,
        Group::Working,
        Group::Scheduled,
        Group::Done,
        Group::Idle,
    ];

    /// The heading the panel draws over the group.
    pub fn title(self) -> &'static str {
        match self {
            Group::NeedsYou => "Needs you",
            Group::Failed => "Failed",
            Group::Working => "Working",
            Group::Scheduled => "Scheduled",
            Group::Done => "Done",
            Group::Idle => "Idle",
        }
    }

    /// Whether the group is quiet, which folds it until the operator opens it: nothing in it asks
    /// for a look now.
    pub fn quiet(self) -> bool {
        matches!(self, Group::Scheduled | Group::Done | Group::Idle)
    }
}

/// What the bots panel keeps while a filter is on: the one-list views the palette sets.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PanelFilter {
    /// Only the bots with a question waiting on the operator.
    Needs,
    /// Only the bots with an answered question the inbox read still lists.
    Answered,
    /// Only the bots with a question answered since the operator's local midnight.
    AnsweredToday,
}

impl PanelFilter {
    /// The words the panel's chip and the palette entry draw for the filter.
    pub fn word(self) -> &'static str {
        match self {
            PanelFilter::Needs => "is:needs",
            PanelFilter::Answered => "is:answered",
            PanelFilter::AnsweredToday => "answered today",
        }
    }

    /// The line the panel draws when no bot passes the filter.
    pub fn empty_line(self) -> &'static str {
        match self {
            PanelFilter::Needs => "Nothing waits on you.",
            PanelFilter::Answered => "Nothing answered yet.",
            PanelFilter::AnsweredToday => "Nothing answered today.",
        }
    }

    /// Whether the filter keeps the answered questions on a bot's news line.
    pub fn answered(self) -> bool {
        matches!(self, PanelFilter::Answered | PanelFilter::AnsweredToday)
    }
}

/// When one item was answered: the answer's own time, or now for an answer sent from this screen
/// that the inbox read has not caught up with. Absent while the item has no answer.
fn answered_at(state: &State, item: &InboxItem) -> Option<EpochMs> {
    if state.answered.iter().any(|mark| mark.id == item.id) {
        return Some(state.now);
    }
    if item.state != ItemState::Answered {
        return None;
    }
    let at = item
        .answer
        .as_ref()
        .and_then(|answer| parse_utc(&answer.answered_at));
    // A record that names no time still counts as answered, dated by its question.
    at.or_else(|| parse_utc(&item.at))
}

/// The day number of an instant in the operator's own zone, so "today" turns at local midnight.
fn local_day(state: &State, at: EpochMs) -> i64 {
    let offset = (state.local_offset)(at).saturating_mul(1_000);
    super::utc_day(at.saturating_add(offset))
}

/// The answered items of one bot that a filter keeps, the newest answer first.
pub fn answered_items<'a>(state: &'a State, bot: &str, filter: PanelFilter) -> Vec<&'a InboxItem> {
    let today = local_day(state, state.now);
    let mut items: Vec<(EpochMs, &InboxItem)> = state
        .inbox
        .rows
        .iter()
        .filter(|item| item.bot_id == bot)
        .filter_map(|item| answered_at(state, item).map(|at| (at, item)))
        .filter(|(at, _)| filter != PanelFilter::AnsweredToday || local_day(state, *at) == today)
        .collect();
    items.sort_by_key(|(at, item)| (Reverse(*at), item.id.0.clone()));
    items.into_iter().map(|(_, item)| item).collect()
}

/// Whether a bot passes the panel's filter; every bot passes while no filter is on.
pub fn passes_filter(state: &State, row: &StatusRow) -> bool {
    match state.panel_filter {
        None => true,
        Some(PanelFilter::Needs) => group_of(state, row) == Group::NeedsYou,
        Some(filter) => !answered_items(state, &row.bot_id, filter).is_empty(),
    }
}

/// The bots the panel lists, in attention order: every bot, or the ones the filter keeps.
pub fn panel_bots(state: &State) -> Vec<&StatusRow> {
    bots_by_attention(state)
        .into_iter()
        .filter(|row| passes_filter(state, row))
        .collect()
}

/// Whether a bot has a fire due: its board row names a next fire or a schedule, or the Activity
/// read holds a scheduled or recurring row for it.
fn scheduled(state: &State, bot: &str) -> bool {
    let on_board = state
        .board
        .rows
        .iter()
        .any(|row| row.id == bot && (row.next_fire_at.is_some() || row.schedule.is_some()));
    on_board
        || state
            .activity
            .rows
            .iter()
            .flat_map(|group| group.rows.iter())
            .any(|row| {
                row.bot_id == bot && matches!(row.state, RunState::Scheduled | RunState::Recurring)
            })
}

/// The first group that holds for a bot, in the order of `Group::ALL`.
pub fn group_of(state: &State, row: &StatusRow) -> Group {
    let bot = row.bot_id.as_str();
    if waiting_items(state).iter().any(|item| item.bot_id == bot) {
        return Group::NeedsYou;
    }
    if row.last_run.as_ref().is_some_and(run_failed) {
        return Group::Failed;
    }
    if bot_working(state, bot) {
        return Group::Working;
    }
    if scheduled(state, bot) {
        return Group::Scheduled;
    }
    if row.last_run.is_none() {
        return Group::Idle;
    }
    Group::Done
}

/// How many bots have a run at work, whatever group a more urgent state puts them in.
pub fn bots_at_work(state: &State) -> usize {
    bot_rows(state)
        .filter(|row| bot_working(state, &row.bot_id))
        .count()
}

/// How many bots stand in each group, in the order of `Group::ALL`, which the header line counts.
pub fn group_counts(state: &State) -> [usize; 6] {
    let mut counts = [0; 6];
    for row in bot_rows(state) {
        let at = Group::ALL
            .iter()
            .position(|group| *group == group_of(state, row))
            .unwrap_or(0);
        counts[at] += 1;
    }
    counts
}

/// The newest change a bot row reads: its newest waiting item, else the start of its last run.
fn newest_change(state: &State, row: &StatusRow) -> i64 {
    let asked = waiting_items(state)
        .into_iter()
        .filter(|item| item.bot_id == row.bot_id)
        .filter_map(|item| parse_utc(&item.at))
        .max();
    asked
        .or_else(|| {
            row.last_run
                .as_ref()
                .and_then(|run| run.dispatched_at.as_deref())
                .and_then(parse_utc)
        })
        .unwrap_or(i64::MIN)
}

/// The bot rows of the status payload in attention order: by rank, then the newest change first,
/// then the payload's own order, so the bot that needs the operator most stands at the top.
pub fn bots_by_attention(state: &State) -> Vec<&StatusRow> {
    let mut rows: Vec<&StatusRow> = bot_rows(state).collect();
    rows.sort_by_key(|row| (group_of(state, row), Reverse(newest_change(state, row))));
    rows
}

/// The waiting items in the order the next-waiting key walks them: bot by bot in the group order
/// the panel draws, each bot's oldest question first, then the questions of any bot the status
/// read does not list yet.
pub fn waiting_walk(state: &State) -> Vec<&InboxItem> {
    let waiting = waiting_items(state);
    let mut walk: Vec<&InboxItem> = Vec::with_capacity(waiting.len());
    for row in bots_by_attention(state) {
        walk.extend(waiting.iter().filter(|item| item.bot_id == row.bot_id));
    }
    for item in &waiting {
        if !walk.iter().any(|walked| walked.id == item.id) {
            walk.push(item);
        }
    }
    walk
}

/// The question the next-waiting key lands on.
///
/// From an open question it is the next one in the walk, wrapping, and from a question that no
/// longer waits it is the first. With none open it is the shown bot's oldest question when that
/// bot waits, so the key first puts the cursor on the card already in front of the operator, and
/// the first in the walk otherwise.
pub fn next_card(state: &State, after: Option<&ItemId>) -> Option<ItemId> {
    let walk = waiting_walk(state);
    let picked = match after {
        Some(after) => match walk.iter().position(|item| &item.id == after) {
            Some(at) => walk.get(at + 1).or_else(|| walk.first()),
            None => walk.first(),
        },
        None => shown_bot(state)
            .and_then(|shown| walk.iter().find(|item| item.bot_id == shown))
            .or_else(|| walk.first()),
    };
    picked.map(|item| item.id.clone())
}

/// The bot after or before the shown one in attention order, wrapping, or the first bot when the
/// main pane shows none.
pub fn step_bot(state: &State, forward: bool) -> Option<String> {
    step_order(state, forward).into_iter().next()
}

/// Every bot the panel lists but the shown one, in the order a walk meets them from the shown one,
/// wrapping: the next bot first. With no bot shown the walk starts at the top of the column.
///
/// A list may hold no row for a bot, so the walk tries each in turn until one can be shown.
pub fn step_order(state: &State, forward: bool) -> Vec<String> {
    let bots: Vec<&str> = panel_bots(state)
        .into_iter()
        .map(|row| row.bot_id.as_str())
        .collect();
    let Some(at) = shown_bot(state).and_then(|shown| bots.iter().position(|bot| *bot == shown))
    else {
        return bots.iter().map(|bot| bot.to_string()).collect();
    };
    let count = bots.len();
    (1..count)
        .map(|step| {
            let index = if forward {
                (at + step) % count
            } else {
                (at + count - step) % count
            };
            bots[index].to_string()
        })
        .collect()
}

/// The bots whose last run failed, each with that run's id, for the notice a failed run posts.
pub fn failed_runs(state: &State) -> Vec<(String, String)> {
    bot_rows(state)
        .filter(|row| row.last_run.as_ref().is_some_and(run_failed))
        .map(|row| (row.bot_id.clone(), last_run_id(row).to_string()))
        .collect()
}

/// The failed run the ask key acts on, as its bot and the unsent line that asks about it.
///
/// It reads the shown bot's last run, the one the bots panel marks. A bot with no conversation to
/// ask in offers nothing.
pub fn failed_draft(state: &State) -> Option<(BotId, String)> {
    let shown = shown_bot(state)?;
    let row = bot_rows(state).find(|row| row.bot_id == shown)?;
    let run = row.last_run.as_ref().filter(|run| run_failed(run))?;
    let (bot, run_id, reason, detail) = (
        row.bot_id.as_str(),
        run.run_id.as_deref(),
        run.exit_reason.as_deref(),
        run.exit_class.as_deref(),
    );
    let bot = BotId(bot.to_string());
    if !super::chat::chat_bots(state).contains(&bot) {
        return None;
    }
    Some((bot, failed_line(run_id, reason, detail)))
}

/// The line that asks a bot about one failed run, naming the run and the reason it carries.
///
/// Every part is payload text that lands in the composer and may be sent, so each is made
/// printable first. A part the payload leaves out drops from the line and the question stays.
fn failed_line(run_id: Option<&str>, reason: Option<&str>, detail: Option<&str>) -> String {
    let clean = |text: Option<&str>| {
        text.map(|text| crate::text::printable(text.trim()))
            .filter(|text| !text.is_empty())
    };
    let run = match clean(run_id) {
        Some(id) => format!("Run {id} failed"),
        None => "The last run failed".to_string(),
    };
    let why = match (clean(reason), clean(detail)) {
        (Some(reason), Some(detail)) => format!(": {reason} ({detail})"),
        (Some(reason), None) => format!(": {reason}"),
        (None, Some(detail)) => format!(": {detail}"),
        (None, None) => String::new(),
    };
    format!("{run}{why}. What went wrong?")
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::components::detail_block::is_open;
    use crate::model::{Grant, InboxItem};
    use crate::state::{open_count, AnsweredRow, Outcome, Remote};

    fn item(id: &str, bot: &str, at: &str) -> InboxItem {
        InboxItem {
            answer: None,
            id: ItemId(id.to_string()),
            bot_id: bot.to_string(),
            kind: None,
            question: format!("question {id}"),
            state: ItemState::Open,
            at: at.to_string(),
            options: Vec::new(),
            expires_at: String::new(),
            grants: None::<Grant>,
        }
    }

    fn bot(id: &str, run: Option<(&str, &str, Option<&str>)>) -> StatusRow {
        StatusRow {
            kind: "bot".to_string(),
            bot_id: id.to_string(),
            last_run: run.map(|(run_id, at, class)| StatusLastRun {
                run_id: Some(run_id.to_string()),
                dispatched_at: Some(at.to_string()),
                exit_reason: Some("done".to_string()),
                exit_class: class.map(str::to_string),
            }),
            ..StatusRow::default()
        }
    }

    fn with_inbox(items: Vec<InboxItem>) -> State {
        State {
            inbox: Remote {
                rows: items,
                last_ok_at: Some(1),
                ..Remote::default()
            },
            ..State::default()
        }
    }

    /// The next item is the one after the given one, wrapping, and an answered or pending item is
    /// skipped.
    #[test]
    fn next_needs_you_steps_oldest_first_and_wraps() {
        let mut state = with_inbox(vec![
            item("a", "x", "2026-12-01T00:00:00Z"),
            item("b", "y", "2026-12-01T00:01:00Z"),
            item("c", "z", "2026-12-01T00:02:00Z"),
        ]);
        let id = |s: &str| ItemId(s.to_string());
        assert_eq!(next_needs_you(&state, None), Some(id("a")));
        assert_eq!(next_needs_you(&state, Some(&id("a"))), Some(id("b")));
        assert_eq!(next_needs_you(&state, Some(&id("c"))), Some(id("a")));
        state.answered.push(AnsweredRow {
            id: id("b"),
            outcome: Outcome::Answered,
            inbox_generation: 0,
        });
        state.pending_answers.push(id("c"));
        assert_eq!(next_needs_you(&state, Some(&id("a"))), Some(id("a")));
        state.pending_answers.push(id("a"));
        assert_eq!(next_needs_you(&state, Some(&id("a"))), None);
    }

    /// An answer that is out leaves its item waiting nowhere: the count the header line draws, the
    /// list the status line walks and the row's own mark all leave it out together.
    #[test]
    fn open_count_ignores_an_answer_in_flight() {
        let mut state = with_inbox(vec![item("a", "x", "2026-12-01T00:00:00Z")]);
        let id = ItemId("a".to_string());
        assert_eq!(open_count(&state), 1);
        assert_eq!(waiting_items(&state).len(), 1);
        assert!(is_open(&state, &state.inbox.rows[0]));

        state.pending_answers.push(id);
        assert_eq!(open_count(&state), 0);
        assert_eq!(waiting_items(&state).len(), 0);
        assert!(!is_open(&state, &state.inbox.rows[0]));
    }

    /// The bots sort by attention: a waiting item first, then a failed run, then the rest by their
    /// newest change.
    #[test]
    fn bots_sort_by_attention_then_newest_change() {
        let mut state = with_inbox(vec![item("q", "zed", "2026-12-01T00:00:00Z")]);
        state.status = Remote {
            rows: crate::model::StatusPayload {
                rows: vec![
                    bot(
                        "alpha",
                        Some(("20261201T010000Z-a", "2026-12-01T01:00:00Z", None)),
                    ),
                    bot(
                        "beta",
                        Some(("20261201T020000Z-b", "2026-12-01T02:00:00Z", None)),
                    ),
                    bot(
                        "fail",
                        Some(("20261201T000500Z-f", "2026-12-01T00:05:00Z", Some("author"))),
                    ),
                    bot("zed", None),
                ],
                ..Default::default()
            },
            last_ok_at: Some(1),
            ..Remote::default()
        };
        state.seen_runs = vec![
            ("alpha".to_string(), String::new()),
            ("beta".to_string(), String::new()),
            ("fail".to_string(), String::new()),
            ("zed".to_string(), String::new()),
        ];
        let order: Vec<&str> = bots_by_attention(&state)
            .into_iter()
            .map(|row| row.bot_id.as_str())
            .collect();
        assert_eq!(order, ["zed", "fail", "beta", "alpha"]);
        assert_eq!(unseen_count(&state), 3);

        // Once the failed run is seen it stays in its group, because a failure is never dressed
        // as an ending, until a later run ends otherwise.
        state.seen_runs[2].1 = "20261201T000500Z-f".to_string();
        let order: Vec<&str> = bots_by_attention(&state)
            .into_iter()
            .map(|row| row.bot_id.as_str())
            .collect();
        assert_eq!(order, ["zed", "fail", "beta", "alpha"]);
    }

    /// The first status read counts every last run as seen, a later one keeps those, and the shown
    /// bot sees its new run.
    #[test]
    fn note_seen_baselines_then_clears_the_shown_bot() {
        let mut state = State { ..State::default() };
        let status = |runs: [&str; 2]| Remote {
            rows: crate::model::StatusPayload {
                rows: vec![
                    bot("one", Some((runs[0], "2026-12-01T00:00:00Z", None))),
                    bot("two", Some((runs[1], "2026-12-01T00:00:00Z", None))),
                ],
                ..Default::default()
            },
            last_ok_at: Some(1),
            ..Remote::default()
        };
        state.status = status(["r1", "r1"]);
        baseline_seen(&mut state);
        note_seen(&mut state);
        assert_eq!(unseen_count(&state), 0);
        state.status = status(["r2", "r2"]);
        baseline_seen(&mut state);
        note_seen(&mut state);
        assert_eq!(unseen_count(&state), 2);
        state.chat_view.bot = Some(crate::ids::BotId("two".to_string()));
        note_seen(&mut state);
        assert_eq!(unseen_count(&state), 1);
        assert!(unseen(&state, &state.status.rows.rows[0]));
    }

    /// A working row whose run last wrote at one instant, so a case reads its quiet spell.
    fn wrote_at(state: RunState, last_output_at: Option<&str>) -> ActivityRow {
        ActivityRow {
            bot_id: "nightly".to_string(),
            state,
            progress: Some(crate::model::RunProgress {
                output_bytes: 10,
                last_output_at: last_output_at.map(str::to_string),
                last_event: None,
            }),
            ..ActivityRow::default()
        }
    }

    /// A run whose log has been still for longer than the bound is quiet for that long, and one
    /// still for exactly the bound is not yet.
    #[test]
    fn a_run_is_quiet_only_past_the_bound() {
        let last = "2026-12-01T00:00:00.000Z";
        let wrote = parse_utc(last).expect("the case writes a parseable instant");
        let row = wrote_at(RunState::Working, Some(last));
        assert_eq!(
            quiet_for(wrote + QUIET_MS + 1_000, &row),
            Some(QUIET_MS + 1_000)
        );
        assert_eq!(quiet_for(wrote + QUIET_MS, &row), None);
    }

    /// A run that has written nothing yet, a row with no progress and a row that is not working
    /// are never called quiet, however long ago they began.
    #[test]
    fn a_run_with_no_output_is_never_quiet() {
        let late = parse_utc("2026-12-02T00:00:00.000Z").expect("the case writes an instant");
        assert_eq!(quiet_for(late, &wrote_at(RunState::Working, None)), None);
        let bare = ActivityRow {
            state: RunState::Working,
            ..ActivityRow::default()
        };
        assert_eq!(quiet_for(late, &bare), None);
        let done = wrote_at(RunState::Done, Some("2026-12-01T00:00:00.000Z"));
        assert_eq!(quiet_for(late, &done), None);
    }

    /// The working row of a bot comes from a fresh read alone, and the bot with no working row has
    /// none.
    #[test]
    fn the_working_row_comes_from_a_fresh_read() {
        let mut state = State {
            now: 100_000,
            activity: Remote {
                rows: vec![crate::model::ActivityGroup {
                    rows: vec![wrote_at(RunState::Working, None)],
                    ..crate::model::ActivityGroup::default()
                }],
                last_ok_at: Some(90_000),
                ..Remote::default()
            },
            ..State::default()
        };
        assert_eq!(
            working_row(&state, "nightly").map(|row| row.bot_id.as_str()),
            Some("nightly")
        );
        assert!(working_row(&state, "digest").is_none());
        state.now = 90_000 + FRESH_MS;
        assert!(working_row(&state, "nightly").is_none());
        assert!(!bot_working(&state, "nightly"));
    }

    /// Six bots, one standing in each group: an open item, a failed run, a working row in a fresh
    /// read, a next fire on the board, a finished run and no run at all.
    fn one_per_group() -> State {
        let mut state = with_inbox(vec![item("q", "asks", "2026-12-01T00:00:00Z")]);
        state.status = Remote {
            rows: crate::model::StatusPayload {
                rows: vec![
                    bot("asks", None),
                    bot(
                        "broke",
                        Some(("20261201T000500Z-f", "2026-12-01T00:05:00Z", Some("author"))),
                    ),
                    bot("busy", None),
                    bot("later", None),
                    bot(
                        "ran",
                        Some(("20261201T010000Z-r", "2026-12-01T01:00:00Z", None)),
                    ),
                    bot("fresh", None),
                ],
                ..Default::default()
            },
            last_ok_at: Some(1),
            ..Remote::default()
        };
        state.activity = Remote {
            rows: vec![crate::model::ActivityGroup {
                id: "working".to_string(),
                title: "Working".to_string(),
                rows: vec![ActivityRow {
                    bot_id: "busy".to_string(),
                    state: RunState::Working,
                    ..ActivityRow::default()
                }],
            }],
            last_ok_at: Some(1),
            ..Remote::default()
        };
        state.board = Remote {
            rows: vec![crate::model::BoardRow {
                id: "later".to_string(),
                group: "scheduled".to_string(),
                next_fire_at: Some("2026-12-02T00:00:00Z".to_string()),
                ..crate::model::BoardRow::default()
            }],
            last_ok_at: Some(1),
            ..Remote::default()
        };
        state.now = 2;
        state
    }

    /// Each bot stands in the first group that holds for it, one case per group, and the counts
    /// the header reads add up to one bot in each.
    #[test]
    fn each_bot_stands_in_the_first_group_that_holds() {
        let state = one_per_group();
        let group = |id: &str| {
            let row = bot_rows(&state)
                .find(|row| row.bot_id == id)
                .expect("the bot is listed");
            group_of(&state, row)
        };
        assert_eq!(group("asks"), Group::NeedsYou);
        assert_eq!(group("broke"), Group::Failed);
        assert_eq!(group("busy"), Group::Working);
        assert_eq!(group("later"), Group::Scheduled);
        assert_eq!(group("ran"), Group::Done);
        assert_eq!(group("fresh"), Group::Idle);
        assert_eq!(group_counts(&state), [1, 1, 1, 1, 1, 1]);
    }

    /// A bot that both asks and failed stands in Needs you alone, since the first group that holds
    /// wins and each bot draws once.
    #[test]
    fn a_failed_bot_that_asks_stands_in_needs_you() {
        let mut state = one_per_group();
        state
            .inbox
            .rows
            .push(item("q2", "broke", "2026-12-01T00:06:00Z"));
        let row = bot_rows(&state)
            .find(|row| row.bot_id == "broke")
            .expect("the bot is listed");
        assert_eq!(group_of(&state, row), Group::NeedsYou);
        assert_eq!(group_counts(&state), [2, 0, 1, 1, 1, 1]);
    }

    /// The selection is a bot id, so when a refresh moves the shown bot to another group the
    /// selection follows it there rather than staying on the row it stood on.
    #[test]
    fn the_selection_follows_the_bot_when_its_group_changes() {
        let mut state = one_per_group();
        state.chat_view.bot = Some(BotId("ran".to_string()));
        assert_eq!(shown_bot(&state), Some("ran"));
        state
            .inbox
            .rows
            .push(item("q3", "ran", "2026-12-01T02:00:00Z"));
        assert_eq!(shown_bot(&state), Some("ran"));
        let row = bot_rows(&state)
            .find(|row| row.bot_id == "ran")
            .expect("the bot is listed");
        assert_eq!(group_of(&state, row), Group::NeedsYou);
        let entries = crate::screens::bot_panel::entries(&state, 40);
        let at = entries
            .iter()
            .position(|entry| *entry == crate::screens::bot_panel::Entry::Name("ran".to_string()))
            .expect("the panel draws the shown bot");
        assert!(
            entries[..at].iter().all(|entry| !matches!(
                entry,
                crate::screens::bot_panel::Entry::Heading { group, .. } if *group != Group::NeedsYou
            )),
            "{entries:?}"
        );
    }
}
