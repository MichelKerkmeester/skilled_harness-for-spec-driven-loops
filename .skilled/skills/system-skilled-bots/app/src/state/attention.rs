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
    parse_utc, ActivityRow, InboxItem, ItemState, RunState, StatusLastRun, StatusRow, TimelineEntry,
};
use crate::text::age::{age, clock};
use crate::text::printable;

use super::status::{LastSaid, Outcome as AnswerMark};
use super::{local_day, reason_headline, State};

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
        && !super::timeline::answered_on_page(state, &item.id)
}

/// Whether the first read of the questions has failed, so the screen holds no list of them.
pub fn questions_unread(state: &State) -> bool {
    state.inbox.last_ok_at.is_none() && state.inbox.error.is_some()
}

/// The open questions of a bot that the status read names while the list of questions could not be
/// read. The bot may be waiting on them although no surface can show what it asks.
fn unread_questions<'a>(state: &'a State, bot: &'a str) -> impl Iterator<Item = &'a StatusRow> {
    let rows = match questions_unread(state) {
        true => state.status.rows.rows.as_slice(),
        false => &[],
    };
    rows.iter().filter(move |row| {
        row.kind == "needs-you"
            && row.state == "needs-you"
            && row.bot_id == bot
            && state
                .own_identity
                .as_deref()
                .is_none_or(|own| row.identity == own)
    })
}

/// When the newest unread question of a bot was asked, as the status read reports it.
pub(crate) fn unread_question_at<'a>(state: &'a State, bot: &'a str) -> Option<&'a String> {
    unread_questions(state, bot)
        .filter_map(|row| row.created_at.as_ref())
        .max()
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
/// enough to describe the screen rather than the poll before it, or while its run is newer than
/// the last run the status payload records, so no read has yet seen that run end.
///
/// A bot's lease admits one run at a time, and a dead run's leftover child holds that lease until
/// it ends, so a bot has one working row and the first is that one.
pub fn working_row<'a>(state: &'a State, bot: &str) -> Option<&'a ActivityRow> {
    let at = state.activity.last_ok_at?;
    let row = state
        .activity
        .rows
        .iter()
        .flat_map(|group| group.rows.iter())
        .find(|row| row.bot_id == bot && row.state == RunState::Working)?;
    (state.now - at < FRESH_MS || unfinished(state, bot, row)).then_some(row)
}

/// Whether a working row's run is newer than the last run the status payload records for its bot.
///
/// Run ids sort by the time the run started, and the status payload names a run as the bot's last
/// one only once it has ended, so a newer working run has not been seen to end. A row with no run
/// id proves nothing and never counts.
fn unfinished(state: &State, bot: &str, row: &ActivityRow) -> bool {
    let Some(run) = row.run_id.as_deref() else {
        return false;
    };
    let last = bot_rows(state)
        .find(|status| status.bot_id == bot)
        .map(last_run_id)
        .unwrap_or_default();
    run > last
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

/// What the mark of one bot says. The list, the tabs, the steps view and Health all ask
/// [`bot_mark`] for it, so one bot never has two marks.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum BotMark {
    /// The state its group stands for.
    Group(Group),
    /// The operator stopped its last run. It stands among the failed ones, but the run did not
    /// fail by itself.
    Stopped,
}

/// The mark of a bot that stands in this group.
pub fn bot_mark(row: &StatusRow, group: Group) -> BotMark {
    let reason = row
        .last_run
        .as_ref()
        .and_then(|run| run.exit_reason.as_deref());
    match (group, reason) {
        (Group::Failed, Some("stopped-by-operator")) => BotMark::Stopped,
        _ => BotMark::Group(group),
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

/// The run id the panel's preview reads its delivery from: the shown bot's last run, empty when
/// no bot is shown or its status row names no run.
pub fn shown_last_run_id(state: &State) -> &str {
    let Some(bot) = shown_bot(state) else {
        return "";
    };
    bot_rows(state)
        .find(|row| row.bot_id == bot)
        .map(last_run_id)
        .unwrap_or_default()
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
    // Under the open list a page is a preview at most, so a walk past a bot marks nothing seen.
    if state.focus == super::Focus::Unfocused || state.list_shown() {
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

/// The groups of the bots list, the most urgent first. The order is the panel's, the header's and
/// the next-waiting walk's, so the three never disagree about which bot comes first.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Group {
    /// An item of the bot waits on an answer from this screen.
    NeedsYou,
    /// Questions wait in another repository. No bot of this checkout stands here: the panel
    /// lists the other repositories under it.
    Elsewhere,
    /// The bot's last run failed. It stays here once seen, until a later run ends otherwise,
    /// so a failure is never dressed as an ending.
    Failed,
    /// A fresh Activity read holds a working row for the bot.
    Working,
    /// The bot has a fire due: a next fire on the board or a scheduled row in the Activity read.
    Scheduled,
    /// The bot's last run ended without asking anything and nothing above holds.
    Done,
    /// The bot never ran, is switched off or asked a question that brings no run.
    Idle,
}

impl Group {
    /// Every group, most urgent first.
    pub const ALL: [Group; 7] = [
        Group::NeedsYou,
        Group::Elsewhere,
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
            Group::Elsewhere => "Elsewhere",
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

/// The group a bot stands in: the first rule that holds, most urgent first.
///
/// A bot that asked and was not yet heard from again is never called done. Its answer waits for a
/// run, or no run comes, or its question is still being read.
pub fn group_of(state: &State, row: &StatusRow) -> Group {
    let bot = row.bot_id.as_str();
    if waiting_items(state).iter().any(|item| item.bot_id == bot)
        || unread_questions(state, bot).next().is_some()
    {
        return Group::NeedsYou;
    }
    if row.last_run.as_ref().is_some_and(run_failed) {
        return Group::Failed;
    }
    if bot_working(state, bot) {
        return Group::Working;
    }
    if state.answer_queued(row) {
        return Group::Scheduled;
    }
    if row.switched_off() {
        return Group::Idle;
    }
    if parked(row) {
        return match unlisted_question(state, bot) {
            true => Group::NeedsYou,
            false => Group::Idle,
        };
    }
    if scheduled(state, bot) {
        return Group::Scheduled;
    }
    if row.last_run.is_none() {
        return Group::Idle;
    }
    match unlisted_question(state, bot) {
        true => Group::NeedsYou,
        false => Group::Done,
    }
}

/// Whether the bot's last run ended to ask a question.
fn parked(row: &StatusRow) -> bool {
    row.last_run
        .as_ref()
        .is_some_and(|run| run.exit_reason.as_deref() == Some("awaiting-decision"))
}

impl StatusRow {
    /// Whether the bot's last fire found it switched off.
    pub(crate) fn switched_off(&self) -> bool {
        self.last_run
            .as_ref()
            .is_some_and(|run| run.exit_reason.as_deref() == Some("disabled"))
    }
}

/// Whether the status read names a question of this bot that the list of questions does not hold
/// yet, because that list is still being read or is older than the status read.
fn unlisted_question(state: &State, bot: &str) -> bool {
    let behind = state.inbox.last_ok_at < state.status.last_ok_at;
    behind
        && state.status.rows.rows.iter().any(|row| {
            row.kind == "needs-you"
                && row.state == "needs-you"
                && row.bot_id == bot
                && state
                    .own_identity
                    .as_deref()
                    .is_none_or(|own| row.identity == own)
                && !state
                    .inbox
                    .rows
                    .iter()
                    .any(|item| row.item_id.as_deref() == Some(item.id.0.as_str()))
        })
}

impl State {
    /// Whether an answer of this bot waits for its run: the runtime says so, this screen has one
    /// out or just landed, or the inbox holds one newer than the last status read.
    pub(crate) fn answer_queued(&self, row: &StatusRow) -> bool {
        row.resume_pending
            || self.inbox.rows.iter().any(|item| {
                item.bot_id == row.bot_id
                    && (self.pending_answers.contains(&item.id)
                        || self.answered.iter().any(|mark| mark.id == item.id)
                        || (parked(row) && self.answered_after_status(item)))
            })
    }

    fn answered_after_status(&self, item: &InboxItem) -> bool {
        let at = item
            .answer
            .as_ref()
            .and_then(|answer| parse_utc(&answer.answered_at));
        item.state == ItemState::Answered
            && at
                .zip(self.status.last_ok_at)
                .is_some_and(|(at, read)| at > read)
    }

    /// What became of the question a bot asked, in the words of its second row. Absent while the
    /// bot asked nothing or nothing is known about the question.
    pub(crate) fn asked_words(&self, row: &StatusRow) -> Option<&'static str> {
        let own = || {
            self.inbox
                .rows
                .iter()
                .filter(|item| item.bot_id == row.bot_id)
        };
        if self.answer_queued(row) {
            let newest = own()
                .filter_map(|item| answered_at(self, item).map(|at| (at, item)))
                .max_by_key(|(at, _)| *at);
            let said = self
                .said_to(row)
                .filter(|said| newest.is_none_or(|(at, _)| said.at >= at))
                .map(|said| said.outcome);
            let mark = said.or_else(|| newest.and_then(|(_, item)| self.answer_mark(item)));
            return Some(match mark {
                Some(AnswerMark::Approved) => "Yes. Runs next.",
                Some(AnswerMark::Denied) => "No. Runs next.",
                _ => "Answered. Runs next.",
            });
        }
        if !parked(row) {
            return None;
        }
        match own().max_by_key(|item| parse_utc(&item.at))?.state {
            ItemState::Expired => Some("Question expired"),
            ItemState::Withdrawn => Some("Question withdrawn"),
            ItemState::Answered => Some("Answered. No run queued."),
            _ => None,
        }
    }

    /// The answer given from this window that this bot's next run is for. One that was taken back
    /// or whose run began speaks for nothing any more.
    fn said_to(&self, row: &StatusRow) -> Option<&LastSaid> {
        let began = row
            .last_run
            .as_ref()
            .and_then(|run| parse_utc(run.dispatched_at.as_deref()?));
        self.last_said.iter().find(|said| {
            said.bot == row.bot_id
                && said.taken_back_at.is_none()
                && began.is_none_or(|began| began <= said.at)
        })
    }

    /// Whether an answer was a yes, a no or words, from this screen's mark or the stored answer.
    fn answer_mark(&self, item: &InboxItem) -> Option<AnswerMark> {
        if let Some(mark) = self.answered.iter().find(|mark| mark.id == item.id) {
            return Some(mark.outcome);
        }
        let answer = item.answer.as_ref()?;
        let text = answer.text.as_str();
        if answer.scope.as_deref() == Some("deny") || text == "deny" {
            return Some(AnswerMark::Denied);
        }
        // Only an approval can be answered yes or no. Words to a plain question stay words.
        Some(match item.facts.asks.as_deref() {
            Some("answer") => AnswerMark::Answered,
            _ if text == "approve" || text == "yes" => AnswerMark::Approved,
            Some("approval") if text == "no" => AnswerMark::Denied,
            _ => AnswerMark::Answered,
        })
    }
}

/// How many bots have a run at work, whatever group a more urgent state puts them in.
pub fn bots_at_work(state: &State) -> usize {
    bot_rows(state)
        .filter(|row| bot_working(state, &row.bot_id))
        .count()
}

/// How many bots stand in each group, in the order of `Group::ALL`, which the header line counts.
pub fn group_counts(state: &State) -> [usize; 7] {
    let mut counts = [0; 7];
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

/// The oldest question a bot row has waiting, else its newest change: the measure the group that
/// waits sorts by, so a bot with an old question and a newer one ranks by the old one.
fn longest_wait(state: &State, row: &StatusRow) -> i64 {
    waiting_items(state)
        .into_iter()
        .filter(|item| item.bot_id == row.bot_id)
        .filter_map(|item| parse_utc(&item.at))
        .min()
        .unwrap_or_else(|| newest_change(state, row))
}

/// The bot rows of the status payload in attention order: by rank, then the wait within the
/// rank, then the payload's own order, so the bot that needs the operator most stands at the top.
/// The group that waits lists the question that has waited longest first; every other group
/// lists its newest change first.
pub fn bots_by_attention(state: &State) -> Vec<&StatusRow> {
    let mut rows: Vec<&StatusRow> = bot_rows(state).collect();
    rows.sort_by(|left, right| {
        let left_group = group_of(state, left);
        let right_group = group_of(state, right);
        left_group.cmp(&right_group).then_with(|| match left_group {
            Group::NeedsYou => longest_wait(state, left).cmp(&longest_wait(state, right)),
            _ => newest_change(state, right).cmp(&newest_change(state, left)),
        })
    });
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
/// the first in the walk otherwise. A question the operator put off comes last, the one put off
/// first before the others.
pub fn next_card(state: &State, after: Option<&ItemId>) -> Option<ItemId> {
    let mut walk = waiting_walk(state);
    if let Some(at) = walk.iter().position(|item| Some(&item.id) == after) {
        walk.rotate_left(at + 1);
    }
    let put_off = |item: &&InboxItem| state.later_questions.iter().position(|id| id == &item.id);
    let shown = shown_bot(state).filter(|_| after.is_none());
    let mut fresh = walk
        .iter()
        .copied()
        .filter(|item| put_off(item).is_none() && Some(&item.id) != after);
    let first = fresh.clone().next();
    fresh
        .find(|item| Some(item.bot_id.as_str()) == shown)
        .or(first)
        .or_else(|| {
            walk.iter()
                .copied()
                .filter(|item| Some(&item.id) != after)
                .min_by_key(put_off)
        })
        .or_else(|| walk.first().copied())
        .map(|item| item.id.clone())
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
    if let Some(health) = state.health.as_ref() {
        return sheet_draft(state, health);
    }
    let shown = shown_bot(state)?;
    if let Some((bot, line)) = state.left_run.as_ref().filter(|(bot, _)| bot.0 == shown) {
        return line.clone().map(|line| (bot.clone(), line));
    }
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

/// The line about the run whose detail is open. The other sheets show no run, so they ask nothing.
fn sheet_draft(state: &State, health: &super::Health) -> Option<(BotId, String)> {
    let run = health.run.as_ref()?.detail.as_ref()?;
    let bot = BotId(run.bot_id.clone());
    if !super::health::exit_failed(run) || !super::chat::chat_bots(state).contains(&bot) {
        return None;
    }
    let (reason, class) = (run.exit.reason.as_str(), run.exit.class.as_deref());
    Some((bot, failed_line(Some(&run.run_id), Some(reason), class)))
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

/// What a bot's page leads with while the bots panel holds the keys and the page is its preview:
/// a question waiting on the operator, or the last run's failure with what follows from it.
#[derive(Clone, Debug, PartialEq)]
pub enum Outcome {
    /// A question of the bot waits on an answer.
    Waiting {
        /// The question, in the words the payload carries.
        question: String,
        /// When it was asked, absent when the payload names no instant.
        asked_at: Option<String>,
    },
    /// The bot's last run failed.
    Failed {
        /// Why the run ended, in the words the bots panel shows for a failed bot.
        reason: String,
        /// What follows from the failure: how long ago it was and whether a retry is at work.
        consequence: String,
    },
}

/// One step of the last run, as the preview's last-run block draws it.
#[derive(Clone, Debug, PartialEq)]
pub struct Step {
    /// The step's clock time, HH:MM UTC, or a question mark when the instant does not parse.
    pub at: String,
    /// Whether the step succeeded.
    pub ok: bool,
    /// What the step says, in the words the payload carries.
    pub words: String,
}

/// A bot's page as the bots panel's preview, read only from state the screen already holds.
#[derive(Clone, Debug, PartialEq)]
pub struct Preview {
    /// What the page leads with, absent when neither a question nor a failed run needs the operator.
    pub outcome: Option<Outcome>,
    /// The last run's steps, oldest first, empty when nothing held covers that run.
    pub steps: Vec<Step>,
    /// The last run's delivery line, absent when no run detail is held for it: what the run
    /// produced when the detail names an answer, then whether the delivery is confirmed.
    pub delivery: Option<String>,
}

/// The preview of one bot's page: its outcome, its last run's steps and its delivery. A waiting
/// question wins over a failed run, and neither gives no outcome. The steps come from the bot's
/// held timeline events for the last run and the delivery from the run detail the preview keeps
/// for it, so nothing is read that the screen does not already hold and no step is invented.
pub fn preview(state: &State, bot: &str) -> Preview {
    let row = bot_rows(state).find(|row| row.bot_id == bot);
    let run_id = row.map(last_run_id).unwrap_or_default();
    Preview {
        outcome: waiting_outcome(state, bot).or_else(|| failed_outcome(state, bot, row)),
        steps: last_run_steps(state, bot, run_id),
        delivery: last_run_delivery(state, run_id),
    }
}

/// The outcome a waiting question gives: the newest question waiting on the bot.
fn waiting_outcome(state: &State, bot: &str) -> Option<Outcome> {
    let item = waiting_items(state)
        .into_iter()
        .rfind(|item| item.bot_id == bot)?;
    Some(Outcome::Waiting {
        question: printable(&item.question),
        asked_at: parse_utc(&item.at).map(|_| item.at.clone()),
    })
}

/// The outcome a failed last run gives: its reason and the consequence, which names a retry
/// while one is at work on the bot.
fn failed_outcome(state: &State, bot: &str, row: Option<&StatusRow>) -> Option<Outcome> {
    let run = row?.last_run.as_ref().filter(|run| run_failed(run))?;
    // The panel words a failed run's reason and class each through `printable` and joins them
    // with its separator glyph. The preview keeps the reason's words alone, falling back to the
    // class where the payload names no reason, so the words carry no tier's glyph and a surface
    // that draws them anew never rewords them.
    let reason = [run.exit_reason.as_deref(), run.exit_class.as_deref()]
        .into_iter()
        .flatten()
        .map(str::trim)
        .filter(|part| !part.is_empty())
        .map(|part| printable(&reason_headline(part)))
        .find(|part| !part.is_empty())?;
    let ago = age(state.now, run.dispatched_at.as_deref().unwrap_or_default());
    let retry = match bot_working(state, bot) {
        true => "Retry in progress.",
        false => "No retry in progress.",
    };
    Some(Outcome::Failed {
        reason,
        consequence: format!("Last run failed {ago}. {retry}"),
    })
}

/// The last run's steps from the bot's held timeline events for that run, in the payload's own
/// order, which is oldest first: a run entry says how the run ended and a message the run wrote
/// says what it produced. A run the payload names no id for, and one no held event covers, gives
/// no steps.
fn last_run_steps(state: &State, bot: &str, run_id: &str) -> Vec<Step> {
    if run_id.is_empty() {
        return Vec::new();
    }
    let Some(payload) = state
        .timelines
        .of(bot)
        .and_then(|shown| shown.payload.as_ref())
    else {
        return Vec::new();
    };
    payload
        .entries
        .iter()
        .filter_map(|entry| match entry {
            TimelineEntry::Run(run) if run.run_id.as_deref() == Some(run_id) => {
                let words = run
                    .reason
                    .as_deref()
                    .map(str::trim)
                    .filter(|reason| !reason.is_empty())
                    .map_or_else(
                        || printable(&run.state),
                        |reason| printable(&reason_headline(reason)),
                    );
                Some(Step {
                    at: clock(&run.at),
                    ok: run.state == "done",
                    words,
                })
            }
            TimelineEntry::Message(message) if message.run_id.as_deref() == Some(run_id) => {
                Some(Step {
                    at: clock(&message.at),
                    ok: true,
                    words: printable(message.text.lines().next().unwrap_or_default()),
                })
            }
            _ => None,
        })
        .collect()
}

/// The last run's delivery line, from the run detail the preview keeps for that run: every
/// delivery sent reads confirmed, any delivery not sent reads unconfirmed, and no delivery on a
/// run that asked for no update reads as such. What the run produced leads the line when the
/// detail names an answer, read by its first line as the run detail sheet reads it. A detail
/// held for another run, or none held, gives nothing.
fn last_run_delivery(state: &State, run_id: &str) -> Option<String> {
    if run_id.is_empty() {
        return None;
    }
    let read = state.preview_run.as_ref()?;
    if read.run_id != run_id {
        return None;
    }
    let detail = read.detail.as_ref()?;
    let words = if detail.delivery.is_empty() {
        detail
            .no_update
            .then(|| "No update requested.".to_string())?
    } else {
        let sent = detail
            .delivery
            .iter()
            .all(|delivery| delivery.state == "sent");
        match sent {
            true => "Delivery sent".to_string(),
            false => "Delivery not confirmed.".to_string(),
        }
    };
    let produced = detail
        .answer
        .as_deref()
        .and_then(|answer| answer.lines().next())
        .map(str::trim)
        .filter(|line| !line.is_empty());
    Some(match produced {
        Some(produced) => format!("{produced} {words}"),
        None => words,
    })
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::components::detail_block::is_open;
    use crate::model::{
        InboxItem, MessageEntry, Role, RunDelivery, RunDetail, RunEntry, StatusPayload,
        TimelineEntry, TimelinePayload,
    };
    use crate::state::{open_count, AnsweredRow, Outcome, PreviewOutcome, Remote, RunRead, Shown};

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
            withdrawn_cause: None,
            facts: Default::default(),
            questions: Vec::new(),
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
                step: None,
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

    /// A stale read's working row stands while its run is newer than the bot's last recorded run,
    /// so the bot groups as Working rather than as its previous run's Done, and it drops once the
    /// status payload records that run as ended.
    #[test]
    fn a_stale_working_row_stands_until_its_run_is_recorded() {
        let mut running = wrote_at(RunState::Working, None);
        running.run_id = Some("20261201T020000Z-b".to_string());
        let mut state = State {
            now: 90_000 + FRESH_MS,
            activity: Remote {
                rows: vec![crate::model::ActivityGroup {
                    rows: vec![running],
                    ..crate::model::ActivityGroup::default()
                }],
                last_ok_at: Some(90_000),
                ..Remote::default()
            },
            ..State::default()
        };
        let previous = ("20261201T010000Z-a", "2026-12-01T01:00:00Z", None);
        state.status.rows.rows = vec![bot("nightly", Some(previous))];
        let row = state.status.rows.rows[0].clone();
        assert!(bot_working(&state, "nightly"));
        assert_eq!(group_of(&state, &row), Group::Working);

        let ended = ("20261201T020000Z-b", "2026-12-01T02:00:00Z", None);
        state.status.rows.rows = vec![bot("nightly", Some(ended))];
        let row = state.status.rows.rows[0].clone();
        assert!(!bot_working(&state, "nightly"));
        assert_eq!(group_of(&state, &row), Group::Done);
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
        assert_eq!(group_counts(&state), [1, 0, 1, 1, 1, 1, 1]);
    }

    /// A bot whose run ended to ask is never done: an answer waits for its run, or the second
    /// row says why none comes. A read older than the answer does not undo it.
    #[test]
    fn a_bot_that_asked_is_never_done() {
        let mut state = one_per_group();
        let asked = |state: &State| {
            let row = bot_rows(state)
                .find(|row| row.bot_id == "ran")
                .expect("the bot is listed");
            (group_of(state, row), state.asked_words(row))
        };
        for row in &mut state.status.rows.rows {
            if row.bot_id == "ran" {
                row.last_run.as_mut().expect("it ran").exit_reason =
                    Some("awaiting-decision".to_string());
            }
        }
        // Nothing is known of the question while it is still being read.
        assert_eq!(asked(&state), (Group::Idle, None));
        let mut unread = state.clone();
        // The status read is the newer one, so the questions read cannot speak about its row.
        unread.status.last_ok_at = Some(2);
        unread.status.rows.rows.push(StatusRow {
            kind: "needs-you".to_string(),
            state: "needs-you".to_string(),
            bot_id: "ran".to_string(),
            item_id: Some("q9".to_string()),
            ..StatusRow::default()
        });
        assert_eq!(asked(&unread).0, Group::NeedsYou);

        state
            .inbox
            .rows
            .push(item("q9", "ran", "2026-12-01T00:06:00Z"));
        for (kind, words) in [
            (ItemState::Expired, "Question expired"),
            (ItemState::Withdrawn, "Question withdrawn"),
            (ItemState::Answered, "Answered. No run queued."),
        ] {
            state.inbox.rows.last_mut().expect("pushed").state = kind;
            assert_eq!(asked(&state), (Group::Idle, Some(words)));
        }

        // The answer is newer than the status read, so that read cannot speak about its run.
        let answered = state.inbox.rows.last_mut().expect("pushed");
        answered.facts.asks = Some("approval".to_string());
        answered.answer = Some(crate::model::Answer {
            text: "approve".to_string(),
            answered_at: "2026-12-01T00:07:00Z".to_string(),
            ..Default::default()
        });
        assert_eq!(asked(&state), (Group::Scheduled, Some("Yes. Runs next.")));

        state.status.last_ok_at = parse_utc("2026-12-01T00:08:00Z");
        let answer = state.inbox.rows.last_mut().expect("pushed");
        answer.answer.as_mut().expect("answered").scope = Some("deny".to_string());
        assert_eq!(asked(&state).0, Group::Idle);
        for row in &mut state.status.rows.rows {
            if row.bot_id == "ran" {
                row.resume_pending = true;
            }
        }
        assert_eq!(asked(&state), (Group::Scheduled, Some("No. Runs next.")));
        // An answer sent from this screen counts before any read has seen it.
        state
            .status
            .rows
            .rows
            .iter_mut()
            .for_each(|row| row.resume_pending = false);
        state.pending_answers.push(ItemId("q9".to_string()));
        assert_eq!(asked(&state).0, Group::Scheduled);
    }

    /// A bot whose last fire found it switched off is idle, whatever its schedule says.
    #[test]
    fn a_switched_off_bot_is_idle() {
        let mut state = one_per_group();
        for row in &mut state.status.rows.rows {
            if row.bot_id == "ran" {
                row.last_run.as_mut().expect("it ran").exit_reason = Some("disabled".to_string());
            }
        }
        let row = bot_rows(&state)
            .find(|row| row.bot_id == "ran")
            .expect("the bot is listed");
        assert_eq!(group_of(&state, row), Group::Idle);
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
        assert_eq!(group_counts(&state), [2, 0, 0, 1, 1, 1, 1]);
    }

    /// While the first questions read has failed, the status read's open question of this identity
    /// still puts its bot first, and a read that lands takes over.
    #[test]
    fn an_unread_question_still_marks_its_bot() {
        let mut state = one_per_group();
        state.inbox = Remote::default();
        state.own_identity = Some("own".to_string());
        for (bot, identity) in [("ran", "own"), ("fresh", "far")] {
            state.status.rows.rows.push(StatusRow {
                kind: "needs-you".to_string(),
                bot_id: bot.to_string(),
                identity: identity.to_string(),
                state: "needs-you".to_string(),
                ..StatusRow::default()
            });
        }
        let group = |state: &State, id: &str| {
            let row = bot_rows(state)
                .find(|row| row.bot_id == id)
                .expect("the bot is listed");
            group_of(state, row)
        };
        assert_eq!(
            group(&state, "ran"),
            Group::NeedsYou,
            "a question still being read never leaves its bot done"
        );
        state.inbox.error = Some("index locked".to_string());
        assert_eq!(group(&state, "ran"), Group::NeedsYou);
        assert_eq!(
            group(&state, "fresh"),
            Group::Idle,
            "another identity's question"
        );
        state.inbox.last_ok_at = Some(1);
        assert_eq!(group(&state, "ran"), Group::Done);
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
        let entries = crate::screens::bot_panel::list_window(&state, 80, 40);
        let at = entries
            .iter()
            .position(|entry| {
                matches!(entry, crate::screens::bot_panel::ListEntry::Bot(id) if id == "ran")
            })
            .expect("the list draws the shown bot");
        assert!(
            entries[..at].iter().all(|entry| !matches!(
                entry,
                crate::screens::bot_panel::ListEntry::Heading { group, .. } if *group != Group::NeedsYou
            )),
            "{entries:?}"
        );
    }

    /// A status read holding one bot row.
    fn status_with(row: StatusRow) -> Remote<StatusPayload> {
        Remote {
            rows: StatusPayload {
                rows: vec![row],
                ..StatusPayload::default()
            },
            last_ok_at: Some(1),
            ..Remote::default()
        }
    }

    /// A bot row whose last run failed with the given reason and class.
    fn failed_row(
        id: &str,
        run_id: &str,
        at: &str,
        reason: Option<&str>,
        class: &str,
    ) -> StatusRow {
        StatusRow {
            kind: "bot".to_string(),
            bot_id: id.to_string(),
            last_run: Some(StatusLastRun {
                run_id: Some(run_id.to_string()),
                dispatched_at: Some(at.to_string()),
                exit_reason: reason.map(str::to_string),
                exit_class: Some(class.to_string()),
            }),
            ..StatusRow::default()
        }
    }

    /// A failed bot's preview names the run's reason in the panel's words and the consequence,
    /// with no steps while nothing held covers the run, and names a retry while one is at work.
    #[test]
    fn preview_a_failed_bot_names_its_reason_and_consequence() {
        let now = parse_utc("2026-12-01T00:12:00Z").expect("the case writes an instant");
        let mut state = State {
            now,
            status: status_with(failed_row(
                "broke",
                "20261201T000000Z-b",
                "2026-12-01T00:00:00Z",
                Some("Upload timed out"),
                "environment",
            )),
            ..State::default()
        };
        let got = preview(&state, "broke");
        assert_eq!(
            got.outcome,
            Some(PreviewOutcome::Failed {
                reason: "Upload timed out".to_string(),
                consequence: "Last run failed 12m ago. No retry in progress.".to_string(),
            })
        );
        assert!(got.steps.is_empty());
        assert_eq!(got.delivery, None);

        // A working row in a fresh Activity read puts a retry at work on the bot.
        state.activity = Remote {
            rows: vec![crate::model::ActivityGroup {
                rows: vec![ActivityRow {
                    bot_id: "broke".to_string(),
                    state: RunState::Working,
                    ..ActivityRow::default()
                }],
                ..crate::model::ActivityGroup::default()
            }],
            last_ok_at: Some(now - 1_000),
            ..Remote::default()
        };
        assert_eq!(
            preview(&state, "broke").outcome,
            Some(PreviewOutcome::Failed {
                reason: "Upload timed out".to_string(),
                consequence: "Last run failed 12m ago. Retry in progress.".to_string(),
            })
        );
    }

    /// A failed bot's preview reads a code the runner writes in plain words, and a code it does not
    /// know as itself.
    #[test]
    fn preview_reads_a_known_reason_code_in_plain_words() {
        for (code, words) in [("timeout", "Ran out of time"), ("denied", "denied")] {
            let state = State {
                now: parse_utc("2026-12-01T00:12:00Z").expect("the case writes an instant"),
                status: status_with(failed_row(
                    "broke",
                    "20261201T000000Z-b",
                    "2026-12-01T00:00:00Z",
                    Some(code),
                    "budget",
                )),
                ..State::default()
            };
            match preview(&state, "broke").outcome {
                Some(PreviewOutcome::Failed { reason, .. }) => assert_eq!(reason, words),
                other => panic!("{code} previews {other:?}"),
            }
        }
    }

    /// A waiting bot's preview names its newest question, and the question wins over the same
    /// bot's failed last run.
    #[test]
    fn preview_a_waiting_bot_names_its_newest_question() {
        let mut state = with_inbox(vec![
            item("q1", "asks", "2026-12-01T00:00:00Z"),
            item("q2", "asks", "2026-12-01T00:05:00Z"),
        ]);
        state.status = status_with(failed_row(
            "asks",
            "20261201T000000Z-a",
            "2026-12-01T00:00:00Z",
            Some("Upload timed out"),
            "environment",
        ));
        assert_eq!(
            preview(&state, "asks").outcome,
            Some(PreviewOutcome::Waiting {
                question: "question q2".to_string(),
                asked_at: Some("2026-12-01T00:05:00Z".to_string()),
            })
        );
    }

    /// A question whose time does not parse names no asked-at instant.
    #[test]
    fn preview_a_question_with_no_instant_names_no_asked_at() {
        let state = with_inbox(vec![item("q", "asks", "soon")]);
        assert_eq!(
            preview(&state, "asks").outcome,
            Some(PreviewOutcome::Waiting {
                question: "question q".to_string(),
                asked_at: None,
            })
        );
    }

    /// A bot with no waiting question and no failed run has no outcome, and a bot no status read
    /// names has none either.
    #[test]
    fn preview_a_bot_with_neither_has_no_outcome() {
        let state = State {
            status: status_with(bot(
                "calm",
                Some(("20261201T000000Z-c", "2026-12-01T00:00:00Z", None)),
            )),
            ..State::default()
        };
        assert_eq!(
            preview(&state, "calm"),
            Preview {
                outcome: None,
                steps: Vec::new(),
                delivery: None,
            }
        );
        assert_eq!(preview(&state, "unknown").outcome, None);
    }

    /// The preview's kept run detail for the last run gives its delivery, and the bot's held
    /// timeline events for that run give its steps: each message the run wrote and the run's own
    /// end, oldest first, with an event of another run left out.
    #[test]
    fn preview_held_detail_and_events_give_delivery_and_steps() {
        let run_id = "20261201T000000Z-b";
        let mut state = State {
            now: parse_utc("2026-12-01T00:12:00Z").expect("the case writes an instant"),
            status: status_with(failed_row(
                "broke",
                run_id,
                "2026-12-01T00:00:00Z",
                Some("Upload timed out"),
                "environment",
            )),
            ..State::default()
        };
        state.timelines.by_bot.insert(
            "broke".to_string(),
            Shown {
                payload: Some(TimelinePayload {
                    entries: vec![
                        TimelineEntry::Message(MessageEntry {
                            at: "2026-12-01T00:00:30Z".to_string(),
                            role: Role::Bot,
                            text: "Started on schedule".to_string(),
                            run_id: Some(run_id.to_string()),
                            ..MessageEntry::default()
                        }),
                        TimelineEntry::Message(MessageEntry {
                            at: "2026-12-01T00:01:30Z".to_string(),
                            role: Role::Bot,
                            text: "Generated report".to_string(),
                            run_id: Some(run_id.to_string()),
                            ..MessageEntry::default()
                        }),
                        TimelineEntry::Run(RunEntry {
                            at: "2026-12-01T00:02:00Z".to_string(),
                            run_id: Some(run_id.to_string()),
                            state: "failed".to_string(),
                            reason: Some("Upload timed out after 60s".to_string()),
                            ..RunEntry::default()
                        }),
                        TimelineEntry::Run(RunEntry {
                            at: "2026-12-01T00:03:00Z".to_string(),
                            run_id: Some("20261201T000300Z-x".to_string()),
                            state: "done".to_string(),
                            ..RunEntry::default()
                        }),
                    ],
                    ..TimelinePayload::default()
                }),
                error: None,
            },
        );
        state.preview_run = Some(RunRead {
            run_id: run_id.to_string(),
            detail: Some(RunDetail {
                delivery: vec![RunDelivery {
                    channel: "telegram".to_string(),
                    target: "ops".to_string(),
                    state: "failed".to_string(),
                    evidence: None,
                }],
                ..RunDetail::default()
            }),
            error: None,
        });
        let got = preview(&state, "broke");
        assert_eq!(
            got.steps,
            vec![
                Step {
                    at: "00:00".to_string(),
                    ok: true,
                    words: "Started on schedule".to_string(),
                },
                Step {
                    at: "00:01".to_string(),
                    ok: true,
                    words: "Generated report".to_string(),
                },
                Step {
                    at: "00:02".to_string(),
                    ok: false,
                    words: "Upload timed out after 60s".to_string(),
                },
            ]
        );
        assert_eq!(got.delivery, Some("Delivery not confirmed.".to_string()));
    }

    /// Every delivery sent reads confirmed, any delivery not sent reads unconfirmed, no delivery
    /// on a run that asked for no update reads as such, an answer's first line leads the line as
    /// what the run produced, and a detail kept for another run, still out, or absent gives
    /// nothing.
    #[test]
    fn preview_delivery_reads_the_kept_detail() {
        let run_id = "20261201T000000Z-b";
        let mut state = State {
            status: status_with(failed_row(
                "broke",
                run_id,
                "2026-12-01T00:00:00Z",
                Some("Upload timed out"),
                "environment",
            )),
            ..State::default()
        };
        let sent = || RunDelivery {
            channel: "telegram".to_string(),
            target: "ops".to_string(),
            state: "sent".to_string(),
            evidence: None,
        };
        let read_with = |run_id: &str, detail: Option<RunDetail>| {
            Some(RunRead {
                run_id: run_id.to_string(),
                detail,
                error: None,
            })
        };
        let detail_with = |delivery: Vec<RunDelivery>, no_update: bool| {
            Some(RunDetail {
                delivery,
                no_update,
                ..RunDetail::default()
            })
        };

        state.preview_run = read_with(run_id, detail_with(vec![sent()], false));
        assert_eq!(
            preview(&state, "broke").delivery,
            Some("Delivery sent".to_string())
        );

        state.preview_run = read_with(
            run_id,
            detail_with(
                vec![
                    sent(),
                    RunDelivery {
                        state: "not-attempted".to_string(),
                        ..sent()
                    },
                ],
                false,
            ),
        );
        assert_eq!(
            preview(&state, "broke").delivery,
            Some("Delivery not confirmed.".to_string())
        );

        state.preview_run = read_with(run_id, detail_with(Vec::new(), true));
        assert_eq!(
            preview(&state, "broke").delivery,
            Some("No update requested.".to_string())
        );

        state.preview_run = read_with(
            run_id,
            Some(RunDetail {
                delivery: vec![RunDelivery {
                    state: "failed".to_string(),
                    ..sent()
                }],
                answer: Some("Report generated.\nThe upload timed out.".to_string()),
                ..RunDetail::default()
            }),
        );
        assert_eq!(
            preview(&state, "broke").delivery,
            Some("Report generated. Delivery not confirmed.".to_string())
        );

        state.preview_run = read_with(run_id, detail_with(Vec::new(), false));
        assert_eq!(preview(&state, "broke").delivery, None);

        state.preview_run = read_with(run_id, None);
        assert_eq!(preview(&state, "broke").delivery, None);

        state.preview_run = read_with("20261201T000300Z-x", detail_with(vec![sent()], false));
        assert_eq!(preview(&state, "broke").delivery, None);

        state.preview_run = None;
        assert_eq!(preview(&state, "broke").delivery, None);
    }
}
