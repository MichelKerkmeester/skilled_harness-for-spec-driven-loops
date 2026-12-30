// ───────────────────────────────────────────────────────────────────
// MODULE: Timeline
// ───────────────────────────────────────────────────────────────────

//! One bot's page as one timeline: the `show` read kept per bot, and the order the page draws its
//! turns, run events and questions in, newest last.
//!
//! The turns come from the transcript read, because the send, queue and failure paths already live
//! there and a line the operator just sent must draw before any read returns. The `show` read adds
//! what the transcript does not hold: the schedule, the runs and the questions. A reply and the run
//! that wrote it share a run id, so an older run folds into its reply and only the newest one keeps
//! its own row over it, and a parked-question message folds into the question's card. An answered
//! question stands where its answer was given. The questions that can no longer be
//! answered fold into one group that says how many there are, opened on demand.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::{BTreeMap, BTreeSet, HashSet};

use crate::ids::{EpochMs, ItemId};
use crate::model::TimelinePayload;
use crate::model::{
    parse_utc, InboxItem, ItemEntry, ItemState, Message, Role, RunEntry, RunState, ScheduleEntry,
    StatusRow, TimelineEntry,
};
use crate::text::age::local_clock;
use crate::text::printable;

use super::{
    newest_run, reason_headline, run_failed, step_count, waiting, working_run, FollowEnd, State,
    TakeBack, HOLD_SECONDS,
};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// The last `show` read of one bot: its payload, kept through a failed read, and that failure.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Shown {
    /// The payload of the last read that landed, absent before one has.
    pub payload: Option<TimelinePayload>,
    /// The failure line of the newest read, absent once a read lands again.
    pub error: Option<String>,
}

/// Every bot's `show` read, and the one fetch that may be out.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Timelines {
    /// The reads by bot id.
    pub by_bot: BTreeMap<String, Shown>,
    /// The generation of the newest fetch issued.
    pub generation: u64,
    /// A fetch is out and its reply has not landed.
    pub in_flight: bool,
    /// The bot the newest fetch asked for.
    pub asked: Option<String>,
    /// The bots whose page shows its expired questions one by one, which otherwise fold into one
    /// group line.
    pub expired_open: BTreeSet<String>,
    /// The bot whose run the operator is asked to stop. The question stands in the row of that run.
    pub stop_asks: Option<String>,
    /// The name an answer from this terminal carries. While it is not known, every answer that came
    /// from a terminal counts as the operator's own.
    pub operator: Option<String>,
}

/// One entry of the shown bot's page, in the order the page draws them.
// A page holds few entries, so the room a small one wastes costs less than a pointer on each question.
#[allow(clippy::large_enum_variant)]
#[derive(Clone, Debug, PartialEq)]
pub enum PageItem {
    /// The transcript message at this index.
    Message(usize),
    /// One run the transcript holds no reply for.
    Run(RunEntry),
    /// One finished run whose steps are held, drawn where it stands: its head and the rows of its
    /// kept steps, in place of the run's own row.
    KeptSteps(RunEntry),
    /// One question, drawn as a read-only card.
    Card(ItemEntry),
    /// The place a run stopped to ask, at the time of the ask: the tool row of the question and,
    /// while the operator is waited on, the line that says so.
    Ask {
        /// The question.
        item: Box<ItemEntry>,
        /// When the run that asked it began, absent when the read lists none.
        run_at: Option<String>,
        /// Whether the operator is still waited on.
        waits: bool,
        /// Whether no run began after it, so the steps held are of the run that asked.
        newest: bool,
    },
    /// The page's questions that can no longer be answered, drawn as one group line with their
    /// count. While the group is open its questions follow it as cards.
    Expired(Vec<ItemEntry>),
    /// One question somebody answered, and when. It carries no answer while no read names the one
    /// given from this window.
    Answer(Box<ItemEntry>, EpochMs),
    /// What a take back did and when, for the newest answer given from this window.
    TakenBack(TakeBack, EpochMs),
}

/// What the page says about a source that did not read.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Unread {
    /// Every read so far failed, so the page holds no run and no question.
    Timeline,
    /// The runs did not read.
    Runs,
    /// The questions did not read.
    Questions,
    /// Neither the runs nor the questions read.
    RunsAndQuestions,
}

/// How a run stands, in the one set of words every place uses.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct RunStanding {
    /// The state its mark draws.
    pub state: RunState,
    /// What it did and for how long, such as `done in 12m`.
    pub words: String,
    /// The length alone, for a place too narrow for the words. Absent where they name none.
    pub took: Option<String>,
    /// Why it ended there.
    pub reason: Option<String>,
    /// Whether it stopped to ask and the question waits no more, so its mark is quiet.
    pub settled: bool,
}

/// What the line that closes a turn says, each part kept apart so the draw can ink it and drop it
/// whole where the row has no room.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ClosingLine {
    /// Whether the turn failed, which draws the words red.
    pub failed: bool,
    /// How the turn ended and after how long, such as `Turn took 21s`.
    pub words: String,
    /// The steps the run took, absent until its steps were read to the end.
    pub steps: Option<usize>,
    /// The operator's clock as the run began, absent where its time does not parse.
    pub clock: Option<String>,
    /// What stands after the facts: the way to the reason of a failure, or the reason itself.
    pub tail: Option<String>,
}

/// The words a failed closing line ends on. The command asks about the bot's last run, so only
/// the newest run of the page names it.
pub const ASK_WHY_HINT: &str = "/ask why for the reason";

impl Timelines {
    /// The state word of the row for a run that stopped to ask, while its question waits.
    pub(crate) const ASKS: &'static str = "needs_you";
    /// The state word of that row once the question waits no more.
    pub(crate) const ASKED: &'static str = "asked";

    /// Whether the last record of this run was read, which says how it ended before the page does.
    pub(crate) fn read_to_end(state: &State, run: &RunEntry) -> bool {
        let steps = &state.steps;
        steps.end.is_some() && steps.run_id.is_some() && steps.run_id == run.run_id
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

impl Timelines {
    /// One bot's read, absent before a fetch for it landed or failed.
    pub fn of(&self, bot: &str) -> Option<&Shown> {
        self.by_bot.get(bot)
    }
}

/// The shown bot's `show` read, absent while no bot is chosen or none has landed for it.
pub fn shown_timeline(state: &State) -> Option<&Shown> {
    let bot = state.chat_view.bot.as_ref()?;
    state.timelines.of(&bot.0)
}

/// The shown bot's last good payload.
fn shown_payload(state: &State) -> Option<&TimelinePayload> {
    shown_timeline(state)?.payload.as_ref()
}

/// The schedule line of the shown bot: its entry, or the default for a bot with none, absent until
/// the bot's first `show` read landed.
pub fn page_schedule(state: &State) -> Option<ScheduleEntry> {
    let payload = shown_payload(state)?;
    Some(
        payload
            .entries
            .iter()
            .find_map(|entry| match entry {
                TimelineEntry::Schedule(line) => Some(line.clone()),
                _ => None,
            })
            .unwrap_or_default(),
    )
}

/// Whether the shown bot's last `show` read failed while an older payload still draws.
pub fn page_stale(state: &State) -> bool {
    shown_timeline(state).is_some_and(|shown| shown.payload.is_some() && shown.error.is_some())
}

/// Which of the page's sources did not read, absent when every one did.
pub fn page_unread(state: &State) -> Option<Unread> {
    let shown = shown_timeline(state)?;
    let Some(payload) = &shown.payload else {
        return shown.error.as_ref().map(|_| Unread::Timeline);
    };
    match (payload.runs == "error", payload.items == "error") {
        (true, true) => Some(Unread::RunsAndQuestions),
        (true, false) => Some(Unread::Runs),
        (false, true) => Some(Unread::Questions),
        (false, false) => None,
    }
}

/// The id of the question a parked-question message names, the way the runtime writes it:
/// `needs you: <question> (item <id>)`.
pub fn parked_item_id<'a>(role: &Role, text: &'a str) -> Option<&'a str> {
    if *role != Role::Bot || !text.starts_with("needs you: ") {
        return None;
    }
    let inner = text.strip_suffix(')')?;
    let (_, id) = inner.rsplit_once("(item ")?;
    (!id.is_empty() && !id.contains(char::is_whitespace)).then_some(id)
}

/// The instant an entry sorts by; one that does not parse sorts after every one that does, so an
/// entry with a broken time still draws, at the newest end.
fn sort_key(at: &str) -> EpochMs {
    parse_utc(at).unwrap_or(EpochMs::MAX)
}

/// Whether the run's steps are held, so the page draws them where the run stands: the store holds
/// steps, or its read ended with nothing kept.
fn kept_steps(state: &State, run_id: &str) -> bool {
    let Some(store) = state.steps_of(run_id) else {
        return false;
    };
    if !store.steps.is_empty() {
        return true;
    }
    let outcome = match state.steps.run_id.as_deref() == Some(run_id) {
        true => state.steps.outcome.as_ref(),
        false => state
            .kept
            .kept(run_id)
            .and_then(|kept| kept.outcome.as_ref()),
    };
    // A read that broke, or a format this build does not read, says nothing about what was kept.
    outcome.is_some_and(FollowEnd::kept_nothing)
}

/// Whether the page already draws the run's steps from the live store, as the block under its row,
/// so the kept rows must not draw them a second time.
fn drawn_live(state: &State, run_id: &str) -> bool {
    let steps = &state.steps;
    steps.run_id.as_deref() == Some(run_id)
        && steps.bot == state.chat_view.bot
        && working_run(state).is_some_and(|run| run.run_id.as_deref() == Some(run_id))
}

/// Whether a take back given here reopened this item and no newer read of the page landed since,
/// so an older read that still calls it answered is not believed.
fn reopened_here(state: &State, id: &ItemId) -> bool {
    let reopened = state
        .overlay_view
        .given
        .as_ref()
        .is_some_and(|given| given.item == *id && given.fate == Some(TakeBack::Reopened));
    let said = state.last_said.iter().find(|said| said.id == *id);
    reopened && said.is_none_or(|said| said.page_due.is_some())
}

/// Whether the last read of the shown bot's page carries this item answered, which an older read
/// of the questions may not know yet. The next read of the page corrects it if the question was
/// reopened on another device since, and a take back given here outranks it at once.
pub(super) fn answered_on_page(state: &State, id: &ItemId) -> bool {
    !reopened_here(state, id)
        && shown_payload(state).is_some_and(|payload| {
            payload.entries.iter().any(|entry| {
                matches!(entry, TimelineEntry::Item(item)
                if item.id == *id && item.state == ItemState::Answered)
            })
        })
}

/// Whether an open copy of this item on the page is older than its answer: the answer's mark still
/// stands, no newer read of the page landed since it was given here, or the questions read already
/// carries it answered. A question reopened anywhere is drawn open by the next read of the page,
/// so nothing this window remembers can hide it for longer.
fn answered_here(state: &State, id: &ItemId) -> bool {
    if reopened_here(state, id) {
        return false;
    }
    let given_here = state
        .last_said
        .iter()
        .any(|said| said.id == *id && said.taken_back_at.is_none() && said.page_due.is_some());
    let marked = state.answered.iter().any(|mark| mark.id == *id);
    let read = state.inbox.rows.iter();
    let read_answered = read
        .filter(|item| item.id == *id)
        .any(|item| item.state == ItemState::Answered);
    marked || given_here || read_answered
}

/// The shown bot's page in draw order, oldest first: the transcript's turns in file order, with
/// the runs and questions of the `show` read placed among them by time.
///
/// An entry at the same instant as a turn draws after it, and a run before a question at one
/// instant, so equal times give one order whatever order the reads arrived in. A run that wrote a
/// reply the transcript holds folds into that reply, except the newest one, whose row leads to its
/// steps. A run that failed or was stopped keeps its row, and the message that says the same in the
/// runtime's words goes. A working run is left out while a send to the bot is out, because the
/// working line under the operator's turn already stands for it. A message that parked a question
/// the page draws folds into that question.
pub fn page_items(state: &State) -> Vec<PageItem> {
    let messages = &state.chat.rows.messages;
    // Before the bot's first `show` read the page is its turns, and the card the cursor is on.
    let entries = shown_payload(state).map_or(&[][..], |payload| payload.entries.as_slice());
    let runs: Vec<&RunEntry> = entries
        .iter()
        .filter_map(|entry| match entry {
            TimelineEntry::Run(run) => Some(run),
            _ => None,
        })
        .collect();
    let told: HashSet<&str> = messages
        .iter()
        .filter(|message| tells_the_same(message, &runs))
        .filter_map(|message| message.run_id.as_deref())
        .collect();
    let replied: HashSet<&str> = messages
        .iter()
        .filter(|message| message.role == Role::Bot)
        .filter_map(|message| message.run_id.as_deref())
        .filter(|run| !told.contains(run))
        .collect();
    let newest = newest_run(state)
        .filter(|run| run.state != "working" || Timelines::read_to_end(state, run));
    let newest = newest.and_then(|run| run.run_id.as_deref());
    let sending = state.chat_view.sending_to_chosen().is_some();
    let held = held_card(state);
    let mut extras: Vec<(EpochMs, u8, PageItem)> = Vec::new();
    let mut expired: Vec<ItemEntry> = Vec::new();
    for entry in entries {
        match entry {
            TimelineEntry::Run(run) => {
                let id = run.run_id.as_deref();
                if sending && run.state == "working" {
                    continue;
                }
                // A finished run whose steps are held draws them where it stands, in place of its
                // own row, unless the live path already draws them under it.
                if let Some(id) = id {
                    if kept_steps(state, id) && !drawn_live(state, id) {
                        extras.push((sort_key(&run.at), 0, PageItem::KeptSteps(run.clone())));
                        continue;
                    }
                }
                if id.is_some_and(|id| replied.contains(id)) && id != newest {
                    continue;
                }
                extras.push((sort_key(&run.at), 0, PageItem::Run(run.clone())));
            }
            // An item answered from this screen stops waiting at once, even before the next read
            // says who answered it, and stays off the page as open while any record of the answer
            // stands, whatever an older read still says.
            TimelineEntry::Item(item) if !answered_here(state, &item.id) => {
                // A question that takes no answer folds into the one group, unless the cursor is
                // on its card, which keeps drawing where the operator is.
                let held_here = held.as_ref().is_some_and(|card| card.id == item.id);
                if !held_here && item_takes_no_answer(state, item) {
                    expired.push(item.clone());
                } else if !item_takes_no_answer(state, item) {
                    // A take back that reopened the question brings it back open even while a
                    // stale read still calls it answered.
                    let reopened =
                        item.state == ItemState::Answered && reopened_here(state, &item.id);
                    if reopened || item.state == ItemState::Open {
                        let card = match reopened {
                            true => {
                                let mut open = item.clone();
                                open.state = ItemState::Open;
                                open.answer = None;
                                open
                            }
                            false => item.clone(),
                        };
                        extras.push((sort_key(&card.at), 1, PageItem::Card(card)));
                    }
                }
            }
            _ => {}
        }
    }
    // A question the inbox says waits on the bot draws as its card even before the bot's `show`
    // read names it, since the page has no other line that asks it.
    if let Some(card) = inbox_card(state, &extras, &expired) {
        extras.push((sort_key(&card.at), 1, PageItem::Card(card)));
    }
    // The card the cursor is on stays on the page whatever a read says of it, so the card can
    // say it expired or was answered elsewhere rather than vanish under the operator's keys.
    if let Some(card) = held.clone() {
        if !extras
            .iter()
            .any(|(_, _, item)| matches!(item, PageItem::Card(open) if open.id == card.id))
        {
            extras.push((sort_key(&card.at), 1, PageItem::Card(card)));
        }
    }
    let answers = page_answers(state, entries);
    let mut folded: Vec<String> = expired.iter().map(|item| item.id.0.clone()).collect();
    if let Some(newest) = expired.iter().map(|item| sort_key(&item.at)).max() {
        // The group stands where its newest question was asked, and an open group's cards follow
        // it in the order they were asked; the stable sort keeps them together under it.
        let open = state
            .chat_view
            .bot
            .as_ref()
            .is_some_and(|bot| state.timelines.expired_open.contains(&bot.0));
        let cards: Vec<ItemEntry> = match open {
            true => expired.clone(),
            false => Vec::new(),
        };
        extras.push((newest, 1, PageItem::Expired(expired)));
        for card in cards {
            extras.push((newest, 1, PageItem::Card(card)));
        }
    }
    let asks = ask_rows(state, &runs, &extras, &answers);
    extras.extend(asks);
    folded.extend(answers.iter().map(|(item, _)| item.id.0.clone()));
    let answers = answers.into_iter();
    extras.extend(answers.map(|(item, at)| (at, 2, PageItem::Answer(Box::new(item), at))));
    if let Some((at, fate)) = taken_back(state) {
        extras.push((at, 3, PageItem::TakenBack(fate, at)));
    }
    // A stable sort keeps the read's own order among entries of one instant and one kind.
    extras.sort_by_key(|(at, kind, _)| (*at, *kind));
    let carded: HashSet<&str> = extras
        .iter()
        .filter_map(|(_, _, item)| match item {
            PageItem::Card(card) => Some(card.id.0.as_str()),
            _ => None,
        })
        .chain(folded.iter().map(String::as_str))
        .collect();
    let mut items = Vec::with_capacity(messages.len() + extras.len());
    let mut pending = extras.iter().peekable();
    for (index, message) in messages.iter().enumerate() {
        let at = sort_key(&message.at);
        while let Some((_, _, extra)) = pending.next_if(|(extra_at, _, _)| *extra_at < at) {
            items.push(extra.clone());
        }
        if parked_item_id(&message.role, &message.text).is_some_and(|id| carded.contains(id))
            || message
                .run_id
                .as_deref()
                .is_some_and(|id| told.contains(id))
        {
            continue;
        }
        items.push(PageItem::Message(index));
    }
    items.extend(pending.map(|(_, _, extra)| extra.clone()));
    pin_card(state, &mut items, held.as_ref());
    items
}

/// Whether a message says no more than the row of its run does: that the run failed or was stopped,
/// in the runtime's own words.
fn tells_the_same(message: &Message, runs: &[&RunEntry]) -> bool {
    let Some(words) = message.text.trim().strip_prefix("failed: ") else {
        return false;
    };
    let id = message.run_id.as_deref();
    let run = runs.iter().find(|run| run.run_id.as_deref() == id);
    message.role == Role::Bot
        && id.is_some()
        && run.is_some_and(|run| match run.state.as_str() {
            "stopped" => true,
            // A failure the row gives no reason for is told by the message alone, and so is what
            // stands under its first line.
            "failed" => {
                run.reason
                    .as_deref()
                    .is_some_and(|why| !why.trim().is_empty())
                    && words.lines().nth(1).is_none()
            }
            _ => false,
        })
}

/// The rows of the asks on the page, each where its run stopped: one for every question somebody
/// answered or whose card stands, and one for the newest question of the folded group, so a long
/// group of old questions stays one line.
fn ask_rows(
    state: &State,
    runs: &[&RunEntry],
    extras: &[(EpochMs, u8, PageItem)],
    answers: &[(ItemEntry, EpochMs)],
) -> Vec<(EpochMs, u8, PageItem)> {
    let folded = extras.iter().find_map(|(_, _, item)| match item {
        PageItem::Expired(group) => Some(group),
        _ => None,
    });
    let folded_newest = folded.and_then(|group| group.iter().max_by_key(|item| sort_key(&item.at)));
    let in_group =
        |id: &ItemId| folded.is_some_and(|group| group.iter().any(|item| item.id == *id));
    // An answer is the newest fact of a question, so it goes ahead of a card that still holds it.
    let answered = answers.iter().map(|(item, _)| (item, false));
    let cards = extras.iter().filter_map(|(_, _, item)| match item {
        PageItem::Card(card) if !in_group(&card.id) => Some((card, true)),
        _ => None,
    });
    let mut seen: HashSet<&str> = HashSet::new();
    answered
        .chain(cards)
        .chain(folded_newest.map(|item| (item, false)))
        // A proposal and a notice stop no run.
        .filter(|(item, _)| is_decision(item) && item.facts.notice.is_none())
        .filter(|(item, _)| seen.insert(item.id.0.as_str()))
        // A question whose time does not read has no place among the turns, so it gets no row.
        .filter_map(|(item, open)| {
            let at = parse_utc(&item.at)?;
            let asker = runs
                .iter()
                .filter(|run| sort_key(&run.at) <= at)
                .max_by_key(|run| sort_key(&run.at));
            // A bot that waits still gets run entries, one for each start its hold refuses, so a
            // later entry never ends the wait.
            let waits = open
                && !asker.is_some_and(|run| ended_otherwise(state, run, at))
                && still_waits(state, item);
            let row = PageItem::Ask {
                item: Box::new(item.clone()),
                run_at: asker.map(|run| run.at.clone()),
                waits,
                newest: !runs.iter().any(|run| sort_key(&run.at) > at),
            };
            Some((at, 0, row))
        })
        .collect()
}

/// Whether the run that was at work when the question was asked has since ended some other way, so
/// its own closing line says how and nothing of it waits.
fn ended_otherwise(state: &State, run: &RunEntry, asked: EpochMs) -> bool {
    let ran_then = run.state == "working"
        || run.duration_ms.is_some_and(|took| {
            let took = EpochMs::try_from(took).unwrap_or(EpochMs::MAX);
            sort_key(&run.at).saturating_add(took) >= asked
        });
    ran_then
        && run_standing(state, run).state != RunState::NeedsYou
        && closing_line(state, run).is_some()
}

/// Whether nothing says that this question was answered or takes no answer any more. The card
/// under the operator's keys keeps the copy it opened with, so both reads are asked again.
fn still_waits(state: &State, item: &ItemEntry) -> bool {
    let over = |id: &ItemId, at: &ItemState, takes_no_answer: bool| {
        *id == item.id
            && (takes_no_answer || (*at == ItemState::Answered && !reopened_here(state, id)))
    };
    let on_page = shown_payload(state).is_some_and(|payload| {
        payload.entries.iter().any(|entry| {
            matches!(entry, TimelineEntry::Item(read)
                if over(&read.id, &read.state, item_takes_no_answer(state, read)))
        })
    });
    let in_inbox = state.inbox.rows.iter().any(|row| {
        let ended = matches!(row.state, ItemState::Expired | ItemState::Withdrawn);
        over(&row.id, &row.state, ended)
    });
    let ended_on_card = state
        .overlay
        .as_ref()
        .is_some_and(|open| open.item_id == item.id)
        && state.card.as_ref().is_some_and(|card| card.is_over());
    item.state == ItemState::Open
        && !item_takes_no_answer(state, item)
        && !answered_here(state, &item.id)
        && !on_page
        && !in_inbox
        && !ended_on_card
}

/// Whether a run waits for this question. A proposal takes effect by itself.
fn is_decision(item: &ItemEntry) -> bool {
    matches!(item.item_kind.as_deref(), None | Some("decision"))
}

/// The run a decision item stands for while the page lists no run for it: the item's id is its
/// run's id. Absent for any other kind of item, for a notice, for an item no read names yet (the
/// inbox card alone stands for it then, and no run stands for it), and once a read lists the run
/// again, whose own row draws its steps.
pub(crate) fn ask_run_id<'a>(state: &State, item: &'a ItemEntry) -> Option<&'a str> {
    if !is_decision(item) || item.facts.notice.is_some() {
        return None;
    }
    let run_id = item.id.0.as_str();
    let payload = shown_payload(state)?;
    // The read that names the question but not its run is the one whose steps leave the
    // transcript; until a read names the item, the question stands from the inbox alone.
    let named = payload
        .entries
        .iter()
        .any(|entry| matches!(entry, TimelineEntry::Item(read) if read.id == item.id));
    if !named {
        return None;
    }
    let listed = payload.entries.iter().any(
        |entry| matches!(entry, TimelineEntry::Run(run) if run.run_id.as_deref() == Some(run_id)),
    );
    (!listed).then_some(run_id)
}

/// The held steps of the run a decision item asked for, while the page lists no run for it and
/// draws them nowhere else: they draw above the ask row.
pub(crate) fn ask_steps_held(state: &State, item: &ItemEntry) -> Option<String> {
    let run_id = ask_run_id(state, item)?;
    (kept_steps(state, run_id) && !drawn_live(state, run_id)).then(|| run_id.to_string())
}

/// The run a page item stands for while the page lists no run for it: only a decision item does,
/// and its id is its run's id.
pub(crate) fn item_run_id<'a>(state: &State, item: &'a PageItem) -> Option<&'a str> {
    let entry = match item {
        PageItem::Ask { item, .. } => item.as_ref(),
        PageItem::Answer(item, _) => item.as_ref(),
        PageItem::Card(card) => card,
        _ => return None,
    };
    ask_run_id(state, entry)
}

/// The answered questions of the shown bot's page, each with the time of its answer: every one a
/// read names, and the one given from this window that no read names yet.
fn page_answers(state: &State, entries: &[TimelineEntry]) -> Vec<(ItemEntry, EpochMs)> {
    let Some(bot) = state.chat_view.bot.as_ref() else {
        return Vec::new();
    };
    let given = state.overlay_view.given.as_ref();
    // An answer that was taken back is none, whatever an older read still says.
    let undone = given
        .filter(|given| matches!(given.fate, Some(TakeBack::Reopened | TakeBack::Expired)))
        .map(|given| &given.item);
    let mut answers: Vec<(ItemEntry, EpochMs)> = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();
    for item in entries.iter().filter_map(|entry| match entry {
        TimelineEntry::Item(item) => Some(item),
        _ => None,
    }) {
        if Some(&item.id) == undone || seen.contains(&item.id.0) {
            continue;
        }
        if item.state != ItemState::Answered {
            continue;
        }
        let Some(answered) = &item.answer else {
            continue;
        };
        seen.insert(item.id.0.clone());
        let at = parse_utc(&answered.answered_at).unwrap_or(EpochMs::MAX);
        answers.push((item.clone(), at));
    }
    // The inbox can name the answered item while the page read still lists it open, so its
    // answer stands in the talk even before the page read catches up.
    for item in state.inbox.rows.iter().filter(|item| item.bot_id == bot.0) {
        if Some(&item.id) == undone || seen.contains(&item.id.0) {
            continue;
        }
        if item.state != ItemState::Answered {
            continue;
        }
        let Some(answered) = &item.answer else {
            continue;
        };
        seen.insert(item.id.0.clone());
        let at = parse_utc(&answered.answered_at).unwrap_or(EpochMs::MAX);
        answers.push((entry_of(item), at));
    }
    let new = given.filter(|given| given.bot == bot.0 && Some(&given.item) != undone);
    if let Some(new) = new.filter(|new| answers.iter().all(|(item, _)| item.id != new.item)) {
        let held = entries.iter().find_map(|entry| match entry {
            TimelineEntry::Item(item) if item.id == new.item => Some(item.clone()),
            _ => None,
        });
        let row = || state.inbox.rows.iter().find(|row| row.id == new.item);
        if let Some(item) = held.or_else(|| row().map(entry_of)) {
            let at = new.until.saturating_sub(i64::from(HOLD_SECONDS) * 1_000);
            answers.push((item, at));
        }
    }
    answers
}

/// What the take back of the newest answer did, on the page of the bot that got the answer, and
/// where it stands in time.
fn taken_back(state: &State) -> Option<(EpochMs, TakeBack)> {
    let given = state.overlay_view.given.as_ref()?;
    let shown = state.chat_view.bot.as_ref()?.0 == given.bot;
    let said = state.last_said.iter().find(|said| said.id == given.item);
    let at = said.and_then(|said| said.taken_back_at);
    Some((at.unwrap_or(given.until), given.fate.filter(|_| shown)?))
}

/// Moves the bot's current question to the foot of the page, where it stands once as the card the
/// operator answers: the question the prompt holds on the card, else the first open question in
/// the page's order. Every other question keeps its place in time.
fn pin_card(state: &State, items: &mut Vec<PageItem>, held: Option<&ItemEntry>) {
    let at = items.iter().position(|item| match item {
        PageItem::Card(card) => match held {
            Some(held) => card.id == held.id,
            None => card.state == ItemState::Open && !item_takes_no_answer(state, card),
        },
        _ => false,
    });
    if let Some(at) = at {
        let card = items.remove(at);
        items.push(card);
    }
}

/// The first question the inbox says waits on the shown bot that no entry of its `show` read
/// carries yet, as a card, absent when the read carries every one.
fn inbox_card(
    state: &State,
    extras: &[(EpochMs, u8, PageItem)],
    expired: &[ItemEntry],
) -> Option<ItemEntry> {
    let bot = state.chat_view.bot.as_ref()?;
    let carried = |id: &crate::ids::ItemId| {
        extras
            .iter()
            .any(|(_, _, item)| matches!(item, PageItem::Card(card) if &card.id == id))
            || expired.iter().any(|card| &card.id == id)
    };
    let item = state
        .inbox
        .rows
        .iter()
        .filter(|item| item.bot_id == bot.0 && item.state == ItemState::Open)
        .filter(|item| waiting(state, item))
        .find(|item| !carried(&item.id))?;
    let card = entry_of(item);
    (!item_takes_no_answer(state, &card)).then_some(card)
}

/// Whether a question can no longer be answered: the read says it expired or was withdrawn, or
/// it is still open and its time has run out on the screen's clock.
pub(super) fn item_takes_no_answer(state: &State, item: &ItemEntry) -> bool {
    match item.state {
        ItemState::Expired | ItemState::Withdrawn => true,
        ItemState::Open => parse_utc(&item.expires_at).is_some_and(|until| until <= state.now),
        _ => false,
    }
}

/// How many expired and how many withdrawn questions one folded group holds.
pub fn folded_counts(items: &[ItemEntry]) -> (usize, usize) {
    let withdrawn = items
        .iter()
        .filter(|item| item.state == ItemState::Withdrawn)
        .count();
    (items.len().saturating_sub(withdrawn), withdrawn)
}

/// Whether every item of a folded group asked for a permission, so the group is named by that word.
pub fn all_permissions(items: &[ItemEntry]) -> bool {
    items
        .iter()
        .all(|item| item.facts.asks.as_deref() == Some("approval"))
}

/// The question the open prompt answers on the shown bot's card, as the prompt captured it.
fn held_card(state: &State) -> Option<ItemEntry> {
    let overlay = state.overlay.as_ref()?;
    let bot = state.chat_view.bot.as_ref()?;
    if !state.overlay_view.on_card || overlay.item.bot_id != bot.0 {
        return None;
    }
    Some(entry_of(&overlay.item))
}

/// A question of the inbox as an entry of its bot's page.
fn entry_of(item: &InboxItem) -> ItemEntry {
    ItemEntry {
        id: item.id.clone(),
        at: item.at.clone(),
        item_kind: item.kind.clone(),
        question: item.question.clone(),
        state: item.state.clone(),
        options: item.options.clone(),
        expires_at: item.expires_at.clone(),
        answer: item.answer.clone(),
        withdrawn_cause: item.withdrawn_cause.clone(),
        facts: item.facts.clone(),
        questions: item.questions.clone(),
    }
}

/// Whether the shown page holds a run or a question beside its turns.
pub fn page_has_events(state: &State) -> bool {
    page_items(state)
        .iter()
        .any(|item| !matches!(item, PageItem::Message(_)))
}

/// The instant one page item happened at, absent when its time does not parse.
pub fn page_item_at(state: &State, item: &PageItem) -> Option<EpochMs> {
    let at = match item {
        PageItem::Message(index) => &state.chat.rows.messages.get(*index)?.at,
        PageItem::Run(run) | PageItem::KeptSteps(run) => &run.at,
        PageItem::Card(card) => &card.at,
        PageItem::Ask { item, .. } => &item.at,
        // The group dates itself by its newest question, where it stands on the page.
        PageItem::Expired(items) => {
            return items.iter().filter_map(|item| parse_utc(&item.at)).max();
        }
        PageItem::Answer(_, at) => return Some(*at).filter(|at| *at != EpochMs::MAX),
        // It follows the answer it is about, whose day stands already.
        PageItem::TakenBack(..) => return None,
    };
    parse_utc(at)
}

/// The day an instant falls on, counted in whole UTC days since the epoch.
pub fn utc_day(at: EpochMs) -> i64 {
    at.div_euclid(86_400_000)
}

/// The day number of an instant in the operator's own zone, read through the offset the state
/// holds at that instant, so "today" turns at the operator's midnight rather than at UTC's.
pub fn local_day(state: &State, at: EpochMs) -> i64 {
    let offset = (state.local_offset)(at).saturating_mul(1_000);
    utc_day(at.saturating_add(offset))
}

/// A run's length in the coarsest unit that still reads true: seconds under a minute, minutes
/// under an hour, then hours with any minutes left over.
pub fn run_length(ms: u64) -> String {
    let minutes = ms / 60_000;
    match minutes {
        0 => format!("{}s", ms / 1000),
        1..=59 => format!("{minutes}m"),
        _ if minutes.is_multiple_of(60) => format!("{}h", minutes / 60),
        _ => format!("{}h {}m", minutes / 60, minutes % 60),
    }
}

/// How a run stands. Every place that names a run asks here, so one run never has two sets of
/// words. The run's own last record is read before the page says that it is over, so it goes first.
pub fn run_standing(state: &State, run: &RunEntry) -> RunStanding {
    let since = |from: &str, to: Option<EpochMs>| {
        let ms = to?.saturating_sub(parse_utc(from)?);
        Some(u64::try_from(ms).unwrap_or(0))
    };
    let mut reason = run.reason.as_deref();
    // The page has no word of its own for a stop by the operator or for a run that asked.
    let mut word = match (run.state.as_str(), reason) {
        ("failed", Some("stopped-by-operator")) => "stopped",
        ("failed" | "stopped", Some("awaiting-decision")) => Timelines::ASKED,
        (word, _) => word,
    };
    let mut took = match word {
        "working" => since(&run.at, Some(state.now)),
        _ => run.duration_ms,
    };
    let steps = &state.steps;
    let held = steps.run_id.is_some() && steps.run_id == run.run_id;
    if let Some(end) = steps.end.as_ref().filter(|_| held) {
        reason = end.reason.as_deref().or(reason);
        word = match (end.outcome.as_deref(), reason) {
            (Some("completed"), _) => "done",
            (Some("awaiting-decision"), _) if state.live_question().is_some() => Timelines::ASKS,
            (Some("awaiting-decision"), _) => Timelines::ASKED,
            (Some("failed"), Some("stopped-by-operator")) => "stopped",
            (Some("failed" | "refused"), _) => "failed",
            // The end is known and how is not, so nothing says that it still works.
            _ if word == "working" => "ended",
            _ => word,
        };
        let began = steps
            .run
            .as_ref()
            .map_or(run.at.as_str(), |run| run.at.as_str());
        took = since(began, parse_utc(&end.at)).or(run.duration_ms);
    } else if held && steps.outcome == Some(FollowEnd::NoEnd) && word == "working" {
        // Its runner is gone and left no last record, so nobody knows when it stopped.
        word = "ended";
        took = None;
    }
    let took = took.map(run_length);
    let timed = |word: &str, join: &str| match &took {
        Some(took) => format!("{word}{join}{took}"),
        None => word.to_string(),
    };
    let (shown, words) = match word {
        "working" => (RunState::Working, timed("working", " ")),
        "done" => (RunState::Done, timed("done", " in ")),
        "failed" => (RunState::Failed, timed("failed", " after ")),
        "stopped" => (RunState::Stopped, timed("stopped", " after ")),
        "queued" => (RunState::Scheduled, "queued".to_string()),
        Timelines::ASKS | Timelines::ASKED => (RunState::NeedsYou, asked_words(state, run)),
        other => (RunState::from_raw(other), printable(other)),
    };
    // The words already say that it finished, that it asked or that the operator stopped it.
    let said = matches!(word, "done" | Timelines::ASKS | Timelines::ASKED)
        || (word == "stopped" && reason == Some("stopped-by-operator"));
    let reason = reason
        .map(str::trim)
        .filter(|reason| !said && !reason.is_empty())
        .map(|reason| printable(&reason_headline(reason)));
    let timed = matches!(word, "working" | "done" | "failed" | "stopped");
    RunStanding {
        state: shown,
        words,
        took: took.filter(|_| timed),
        reason,
        settled: word == Timelines::ASKED,
    }
}

/// The line that closes the turn of this run, absent while the run still works. A run that works
/// with a reason has lost its runner, so the working line does not stand for it and this line is
/// the one place its reason shows.
pub fn closing_line(state: &State, run: &RunEntry) -> Option<ClosingLine> {
    let standing = run_standing(state, run);
    let after = |words: &str, join: &str| match &standing.took {
        Some(took) => format!("{words}{join}{took}"),
        None => words.to_string(),
    };
    let words = match standing.state {
        RunState::Working if standing.reason.is_none() => return None,
        // A turn whose length is not known says only that it ended.
        RunState::Done if standing.took.is_none() => "Turn ended".to_string(),
        RunState::Done => after("Turn took", " "),
        RunState::Failed => after("Turn failed", " after "),
        RunState::Stopped => after("Turn stopped", " after "),
        _ if standing.words == "ended" => "Turn ended".to_string(),
        _ => capitalized(&standing.words),
    };
    let steps = run
        .run_id
        .as_deref()
        .and_then(|id| state.steps_of(id))
        // A run read in part has no count, since it would be wrong.
        .filter(|store| store.end.is_some())
        .map(step_count)
        .filter(|steps| *steps > 0);
    let failed = standing.state == RunState::Failed;
    let newest =
        run.run_id.is_some() && newest_run(state).is_some_and(|newest| newest.run_id == run.run_id);
    let tail = match failed && newest {
        true => Some(ASK_WHY_HINT.to_string()),
        false => standing.reason,
    };
    Some(ClosingLine {
        failed,
        words,
        steps,
        clock: parse_utc(&run.at).map(|_| local_clock(&run.at, state.local_offset)),
        tail,
    })
}

/// The words with their first letter raised, so a state word opens a line.
fn capitalized(words: &str) -> String {
    let mut chars = words.chars();
    chars.next().map_or_else(String::new, |first| {
        first.to_uppercase().chain(chars).collect()
    })
}

/// The words of a run that stopped to ask, by what it asked for. A permission says so before and
/// after its answer, and one whose wait has run out says it expired.
fn asked_words(state: &State, run: &RunEntry) -> String {
    let Some(item) = asked_item(state, run) else {
        return "asked you a question".to_string();
    };
    let approval = item.facts.asks.as_deref() == Some("approval");
    let noun = match approval {
        true => "permission",
        false => "question",
    };
    let gone = item.state == ItemState::Expired
        || (item.state == ItemState::Open
            && parse_utc(&item.expires_at).is_some_and(|until| until <= state.now));
    if gone {
        return format!("the {noun} expired");
    }
    match approval {
        true => "asked for a permission",
        false => "asked you a question",
    }
    .to_string()
}

/// How fresh one read's state for a question is when two reads disagree: an answered question is
/// the newest fact, then a question that ended, and an open copy is the oldest. A read that names
/// what was asked beats one that left it out.
fn item_freshness(item: &ItemEntry) -> (u8, bool, bool) {
    let state = match item.state {
        ItemState::Answered => 4,
        ItemState::Expired | ItemState::Withdrawn => 3,
        ItemState::Open => 1,
        ItemState::Unknown(_) => 0,
    };
    (state, item.facts.asks.is_some(), item.answer.is_some())
}

/// The item the shown page's run that stopped to ask asked, as the page holds it: among the shown
/// bot's decision items, from its `show` read and from the inbox, the one asked at the run's own
/// instant or else the newest one asked since the run began, while no run began after it. Absent
/// for a run the page does not list, so a run of another bot named beside the page keeps the
/// plain words.
fn asked_item(state: &State, run: &RunEntry) -> Option<ItemEntry> {
    let bot = state.chat_view.bot.as_ref()?.0.as_str();
    let payload = shown_payload(state);
    if let Some(id) = run.run_id.as_deref() {
        let listed = payload.is_some_and(|payload| {
            payload.entries.iter().any(|entry| {
                matches!(entry, TimelineEntry::Run(listed) if listed.run_id.as_deref() == Some(id))
            })
        });
        if !listed {
            return None;
        }
    }
    let began = sort_key(&run.at);
    let runs: Vec<EpochMs> = payload.map_or(Vec::new(), |payload| {
        payload
            .entries
            .iter()
            .filter_map(|entry| match entry {
                TimelineEntry::Run(run) => Some(sort_key(&run.at)),
                _ => None,
            })
            .collect()
    });
    let from_read = payload
        .into_iter()
        .flat_map(|payload| payload.entries.iter())
        .filter_map(|entry| match entry {
            TimelineEntry::Item(item) => Some(item.clone()),
            _ => None,
        });
    let from_inbox = state
        .inbox
        .rows
        .iter()
        .filter(|item| item.bot_id == bot)
        .map(entry_of);
    let mut merged: BTreeMap<String, ItemEntry> = BTreeMap::new();
    for item in from_read.chain(from_inbox) {
        if !is_decision(&item) || item.facts.notice.is_some() {
            continue;
        }
        let newer = merged
            .get(&item.id.0)
            .is_none_or(|old| item_freshness(&item) > item_freshness(old));
        if newer {
            merged.insert(item.id.0.clone(), item);
        }
    }
    merged
        .into_values()
        .filter(|item| sort_key(&item.at) >= began)
        .filter(|item| {
            let at = sort_key(&item.at);
            !runs.iter().any(|began| *began > at)
        })
        // An item asked at the run's own instant is the one it stopped at, ahead of any newer one.
        .max_by_key(|item| {
            let at = sort_key(&item.at);
            (at == began, at)
        })
}

/// How the last run of a bot stands by the status read, which names no length. The page of the bot
/// gives it where it was read.
pub fn last_run_standing(state: &State, row: &StatusRow) -> Option<RunStanding> {
    let run = row.last_run.as_ref()?;
    let entries = state
        .timelines
        .of(&row.bot_id)
        .and_then(|shown| shown.payload.as_ref())
        .map_or(&[][..], |payload| &payload.entries);
    let duration_ms = entries.iter().find_map(|entry| match entry {
        TimelineEntry::Run(entry) if entry.run_id.is_some() && entry.run_id == run.run_id => {
            entry.duration_ms
        }
        _ => None,
    });
    let board = state
        .board
        .rows
        .iter()
        .find(|bot| bot.id == row.bot_id)
        .and_then(|bot| bot.last_run.as_ref())
        .filter(|last| match (&last.run_id, &run.run_id) {
            (Some(id), Some(expected)) => id == expected,
            _ => Some(&last.at) == run.dispatched_at.as_ref(),
        });
    // The board words a reason its own way, and a stop by the operator is known by its code.
    let stop = run
        .exit_reason
        .as_deref()
        .filter(|reason| *reason == "stopped-by-operator");
    let reason = [
        stop,
        board.and_then(|last| last.reason.as_deref()),
        run.exit_reason.as_deref(),
        run.exit_class.as_deref(),
    ]
    .into_iter()
    .flatten()
    .map(str::trim)
    .find(|reason| !reason.is_empty());
    let word = match reason {
        _ if run_failed(run) => "failed",
        None | Some("completed" | "converged" | "done") => "done",
        Some(_) => board.map_or("stopped", |last| last.state.as_str()),
    };
    let entry = RunEntry {
        at: run.dispatched_at.clone().unwrap_or_default(),
        run_id: run.run_id.clone(),
        state: word.to_string(),
        duration_ms,
        reason: reason.map(str::to_string),
        ..RunEntry::default()
    };
    Some(run_standing(state, &entry))
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::ids::{BotId, ItemId};
    use crate::model::{Message, Transcript};

    fn message(id: &str, role: Role, at: &str, text: &str, run: Option<&str>) -> Message {
        Message {
            id: id.to_string(),
            bot_id: "hello".to_string(),
            role,
            text: text.to_string(),
            at: at.to_string(),
            run_id: run.map(str::to_string),
            by: "ada".to_string(),
        }
    }

    fn run(at: &str, id: &str, state: &str) -> TimelineEntry {
        TimelineEntry::Run(RunEntry {
            at: at.to_string(),
            run_id: Some(id.to_string()),
            state: state.to_string(),
            ..RunEntry::default()
        })
    }

    fn item(at: &str, id: &str) -> TimelineEntry {
        TimelineEntry::Item(ItemEntry {
            id: ItemId(id.to_string()),
            at: at.to_string(),
            question: "Ship it?".to_string(),
            state: ItemState::Open,
            ..ItemEntry::default()
        })
    }

    fn page(messages: Vec<Message>, entries: Vec<TimelineEntry>) -> State {
        let mut state = State::default();
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat.rows = Transcript {
            messages,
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
                    entries,
                    ..TimelinePayload::default()
                }),
                error: None,
            },
        );
        state
    }

    /// A length is told in its coarsest units.
    #[test]
    fn a_length_reads_in_its_coarsest_units() {
        for (ms, words) in [
            (59_999, "59s"),
            (60_000, "1m"),
            (3_600_000, "1h"),
            (3_900_000, "1h 5m"),
        ] {
            assert_eq!(run_length(ms), words);
        }
    }

    /// The page and the last record of a run use other words for one end, and both read the same
    /// here. Orange is for a question that still waits.
    #[test]
    fn a_run_stands_in_one_set_of_words() {
        let at = "2026-11-25T21:00:00.000Z";
        let stands = |word: &str, reason: Option<&str>, end: Option<&str>, open: bool| {
            let entry = RunEntry {
                at: at.to_string(),
                run_id: Some("r1".to_string()),
                state: word.to_string(),
                duration_ms: (word != "working").then_some(180_000),
                reason: reason.map(str::to_string),
                ..RunEntry::default()
            };
            let mut state = page(Vec::new(), vec![TimelineEntry::Run(entry.clone())]);
            state.now = parse_utc("2026-11-25T21:03:00.000Z").expect("a fixed clock");
            state.steps.run_id = end.map(|_| "r1".to_string());
            match end {
                Some("no end") => state.steps.outcome = Some(FollowEnd::NoEnd),
                Some(outcome) => {
                    state.steps.end = Some(crate::model::StepRecord {
                        at: "2026-11-25T21:03:00.000Z".to_string(),
                        outcome: Some(outcome.to_string()),
                        reason: reason.map(str::to_string),
                        ..crate::model::StepRecord::default()
                    });
                }
                None => {}
            }
            if open {
                state.inbox.rows = vec![InboxItem {
                    id: ItemId("i1".to_string()),
                    bot_id: "hello".to_string(),
                    state: ItemState::Open,
                    ..InboxItem::default()
                }];
            }
            let standing = run_standing(&state, &entry);
            let words = match standing.reason {
                Some(reason) => format!("{}, {reason}", standing.words),
                None => standing.words,
            };
            (words, standing.took, standing.settled)
        };
        let stopped = Some("stopped-by-operator");
        let asks = Some("awaiting-decision");
        for (word, reason, end, open, words, took, settled) in [
            (
                "failed",
                stopped,
                None,
                false,
                "stopped after 3m",
                Some("3m"),
                false,
            ),
            (
                "stopped",
                asks,
                None,
                false,
                "asked you a question",
                None,
                true,
            ),
            (
                "working",
                asks,
                asks,
                true,
                "asked you a question",
                None,
                false,
            ),
            (
                "working",
                asks,
                asks,
                false,
                "asked you a question",
                None,
                true,
            ),
            ("working", None, Some("no end"), false, "ended", None, false),
            (
                "working",
                stopped,
                Some("failed"),
                false,
                "stopped after 3m",
                Some("3m"),
                false,
            ),
            (
                "stopped",
                Some("runner-killed"),
                None,
                false,
                "stopped after 3m, Runner was stopped",
                Some("3m"),
                false,
            ),
        ] {
            let took = took.map(str::to_string);
            assert_eq!(
                stands(word, reason, end, open),
                (words.to_string(), took, settled),
                "{word} {reason:?} {end:?} {open}"
            );
        }
    }

    /// Runs and questions land among the turns by time, oldest first.
    #[test]
    fn timeline_orders_entries_among_the_turns() {
        let state = page(
            vec![
                message("m1", Role::Human, "2026-11-25T21:00:00.000Z", "go", None),
                message("m2", Role::Human, "2026-11-25T21:10:00.000Z", "again", None),
            ],
            vec![
                item("2026-11-25T21:20:00.000Z", "i1"),
                run("2026-11-25T21:05:00.000Z", "r1", "failed"),
            ],
        );
        let items = page_items(&state);
        assert!(matches!(items[0], PageItem::Message(0)));
        assert!(matches!(&items[1], PageItem::Run(run) if run.state == "failed"));
        assert!(matches!(items[2], PageItem::Message(1)));
        assert!(matches!(items[3], PageItem::Ask { waits: true, .. }));
        assert!(matches!(&items[4], PageItem::Card(card) if card.id.0 == "i1"));
    }

    /// A start refused while the bot waits is listed as a later run, and the bot waits on.
    #[test]
    fn a_later_run_entry_does_not_end_the_wait() {
        let state = page(
            Vec::new(),
            vec![
                item("2026-11-25T21:20:00.000Z", "i1"),
                run("2026-11-25T21:30:00.000Z", "r2", "stopped"),
            ],
        );
        let asks = page_items(&state).into_iter().find_map(|item| match item {
            PageItem::Ask { waits, newest, .. } => Some((waits, newest)),
            _ => None,
        });
        assert_eq!(asks, Some((true, false)));
    }

    /// At one instant a turn draws first, then a run, then a question, whatever the read's order.
    #[test]
    fn timeline_breaks_an_equal_time_tie_by_kind() {
        let at = "2026-11-25T21:00:00.000Z";
        let state = page(
            vec![message("m1", Role::Human, at, "go", None)],
            vec![item(at, "i1"), run(at, "r1", "done")],
        );
        let items = page_items(&state);
        assert!(matches!(items[0], PageItem::Message(0)));
        assert!(matches!(items[1], PageItem::Run(_)));
        assert!(matches!(items.last(), Some(PageItem::Card(_))));
    }

    /// A reply and the run that wrote it share a run id, so the run draws once, as the reply.
    #[test]
    fn timeline_folds_a_run_into_its_reply() {
        let state = page(
            vec![
                message("m1", Role::Human, "2026-11-25T21:00:00.000Z", "go", None),
                message(
                    "m2",
                    Role::Bot,
                    "2026-11-25T21:01:00.000Z",
                    "done",
                    Some("r1"),
                ),
            ],
            vec![
                run("2026-11-25T21:00:30.000Z", "r1", "done"),
                run("2026-11-25T21:30:00.000Z", "r2", "done"),
            ],
        );
        let items = page_items(&state);
        assert_eq!(items.len(), 3, "{items:?}");
        assert!(matches!(&items[2], PageItem::Run(run) if run.run_id.as_deref() == Some("r2")));
    }

    /// The newest run keeps its row over its reply, since that row leads to its steps. A message
    /// that only repeats that the run failed goes, and one that says more stays.
    #[test]
    fn timeline_keeps_the_newest_run_and_drops_what_repeats_it() {
        let failed = |text: &str| {
            let TimelineEntry::Run(mut run) = run("2026-11-25T21:00:30.000Z", "r1", "failed")
            else {
                unreachable!()
            };
            run.reason = Some("timeout".to_string());
            let reply = message(
                "m2",
                Role::Bot,
                "2026-11-25T21:01:00.000Z",
                text,
                Some("r1"),
            );
            page_items(&page(vec![reply], vec![TimelineEntry::Run(run)]))
        };
        let items = failed("failed: timeout");
        assert!(matches!(items[..], [PageItem::Run(_)]), "{items:?}");
        for words in ["All done.", "failed: timeout\nIt left two files."] {
            let items = failed(words);
            assert!(
                matches!(items[..], [PageItem::Run(_), PageItem::Message(0)]),
                "{items:?}"
            );
        }
    }

    /// A parked-question message folds into the question's card, so the question draws once under the
    /// row of the run that asked it.
    #[test]
    fn timeline_draws_a_parked_question_once() {
        let state = page(
            vec![message(
                "m1",
                Role::Bot,
                "2026-11-25T21:00:00.000Z",
                "needs you: Ship it? (item i1)",
                Some("r1"),
            )],
            vec![item("2026-11-25T21:00:00.000Z", "i1")],
        );
        let items = page_items(&state);
        assert_eq!(items.len(), 2, "{items:?}");
        assert!(matches!(items[0], PageItem::Ask { waits: true, .. }));
        assert!(matches!(items[1], PageItem::Card(_)));
    }

    /// With no `show` read the page is the transcript alone, and a failed first read says so.
    #[test]
    fn timeline_without_a_read_is_the_transcript() {
        let mut state = page(
            vec![message(
                "m1",
                Role::Human,
                "2026-11-25T21:00:00.000Z",
                "go",
                None,
            )],
            Vec::new(),
        );
        state.timelines.by_bot.clear();
        assert_eq!(page_items(&state), vec![PageItem::Message(0)]);
        assert_eq!(page_schedule(&state), None);
        assert_eq!(page_unread(&state), None);
        state.timelines.by_bot.insert(
            "hello".to_string(),
            Shown {
                payload: None,
                error: Some("bots-ui: show timed out".to_string()),
            },
        );
        assert_eq!(page_unread(&state), Some(Unread::Timeline));
        assert!(!page_stale(&state));
    }

    /// A failed run read marks the runs, and a failure after a good read marks the page stale.
    #[test]
    fn timeline_marks_a_failed_source() {
        let mut state = page(Vec::new(), Vec::new());
        if let Some(payload) = state
            .timelines
            .by_bot
            .get_mut("hello")
            .and_then(|shown| shown.payload.as_mut())
        {
            payload.runs = "error".to_string();
        }
        assert_eq!(page_unread(&state), Some(Unread::Runs));
        state.timelines.by_bot.get_mut("hello").unwrap().error = Some("timed out".to_string());
        assert!(page_stale(&state));
    }

    /// Only the exact parked shape names an item.
    #[test]
    fn timeline_reads_the_parked_item_id() {
        assert_eq!(
            parked_item_id(&Role::Bot, "needs you: Ship? (item 20261125T-ab)"),
            Some("20261125T-ab")
        );
        assert_eq!(
            parked_item_id(&Role::Human, "needs you: Ship? (item a)"),
            None
        );
        assert_eq!(parked_item_id(&Role::Bot, "Ship? (item a)"), None);
    }

    /// One `say` record, the smallest step a read can bring back.
    fn say(seq: u64, text: &str) -> crate::model::StepRecord {
        crate::model::StepRecord {
            seq,
            record: "say".to_string(),
            text: Some(text.to_string()),
            ..crate::model::StepRecord::default()
        }
    }

    /// Fills a kept store for one run with these records, as a read that ended would.
    fn hold(
        state: &mut State,
        run_id: &str,
        records: Vec<crate::model::StepRecord>,
        end: FollowEnd,
    ) {
        let id = state.kept.begin(run_id);
        assert!(state.kept.add(id, run_id, records, 0));
        assert!(state.kept.finish(id, run_id, end));
    }

    /// A page without kept runs gives the same items as before, whether no store is held or a held
    /// store is empty: runs draw as runs, and a replied one folds into its reply but the newest.
    #[test]
    fn a_page_without_kept_runs_gives_the_same_items_as_before() {
        let fixture = || {
            page(
                vec![
                    message("m1", Role::Human, "2026-11-25T21:00:00.000Z", "go", None),
                    message(
                        "m2",
                        Role::Bot,
                        "2026-11-25T21:01:00.000Z",
                        "done",
                        Some("r1"),
                    ),
                ],
                vec![
                    run("2026-11-25T21:00:30.000Z", "r1", "done"),
                    run("2026-11-25T21:30:00.000Z", "r2", "done"),
                ],
            )
        };
        for state in [fixture(), {
            let mut state = fixture();
            hold(&mut state, "r1", Vec::new(), FollowEnd::Ended);
            state
        }] {
            let items = page_items(&state);
            assert_eq!(items.len(), 3, "{items:?}");
            assert!(matches!(items[0], PageItem::Message(0)));
            assert!(matches!(items[1], PageItem::Message(1)));
            assert!(matches!(&items[2], PageItem::Run(run) if run.run_id.as_deref() == Some("r2")));
        }
    }

    /// A finished run whose steps are held draws them where it stands, before the reply it wrote.
    #[test]
    fn a_finished_run_with_kept_steps_draws_them_where_it_stands() {
        let mut state = page(
            vec![
                message("m1", Role::Human, "2026-11-25T21:00:00.000Z", "go", None),
                message(
                    "m2",
                    Role::Bot,
                    "2026-11-25T21:01:00.000Z",
                    "done",
                    Some("r1"),
                ),
            ],
            vec![run("2026-11-25T21:00:30.000Z", "r1", "done")],
        );
        hold(
            &mut state,
            "r1",
            vec![say(1, "working it out")],
            FollowEnd::Ended,
        );
        let items = page_items(&state);
        assert_eq!(items.len(), 3, "{items:?}");
        assert!(matches!(items[0], PageItem::Message(0)));
        assert!(
            matches!(&items[1], PageItem::KeptSteps(run) if run.run_id.as_deref() == Some("r1"))
        );
        assert!(matches!(items[2], PageItem::Message(1)));
    }

    /// The run that ended a moment ago keeps its rows from the live store, which still names it.
    #[test]
    fn the_run_that_just_ended_keeps_its_rows_from_the_live_store() {
        let mut state = page(
            vec![message(
                "m1",
                Role::Human,
                "2026-11-25T21:00:00.000Z",
                "go",
                None,
            )],
            vec![run("2026-11-25T21:00:30.000Z", "r1", "done")],
        );
        state.steps.run_id = Some("r1".to_string());
        state.steps.bot = Some(BotId("hello".to_string()));
        state.steps.add(say(1, "working it out"));
        state.steps.finish(FollowEnd::Ended);
        let items = page_items(&state);
        assert!(
            matches!(&items[..], [PageItem::Message(0), PageItem::KeptSteps(run)] if run.run_id.as_deref() == Some("r1")),
            "{items:?}"
        );
    }

    /// A run the live path draws keeps its own row, so its steps are not drawn twice.
    #[test]
    fn a_run_the_live_path_draws_keeps_its_own_row() {
        let mut state = page(
            vec![message(
                "m1",
                Role::Human,
                "2026-11-25T21:00:00.000Z",
                "go",
                None,
            )],
            vec![run("2026-11-25T21:00:30.000Z", "r1", "working")],
        );
        state.steps.run_id = Some("r1".to_string());
        state.steps.bot = Some(BotId("hello".to_string()));
        state.steps.add(say(1, "working it out"));
        let items = page_items(&state);
        assert!(
            matches!(&items[..], [PageItem::Message(0), PageItem::Run(run)] if run.run_id.as_deref() == Some("r1")),
            "{items:?}"
        );
    }

    /// A run whose read ended with nothing kept draws its rows where it stands, and one whose read
    /// ended having kept no steps but no refusal keeps its own row.
    #[test]
    fn a_run_whose_read_ended_with_nothing_kept_draws_its_line() {
        let fixture = || {
            page(
                vec![message(
                    "m1",
                    Role::Human,
                    "2026-11-25T21:00:00.000Z",
                    "go",
                    None,
                )],
                vec![run("2026-11-25T21:00:30.000Z", "r1", "done")],
            )
        };
        let mut state = fixture();
        hold(&mut state, "r1", Vec::new(), FollowEnd::NothingKept);
        let items = page_items(&state);
        assert!(
            matches!(&items[..], [PageItem::Message(0), PageItem::KeptSteps(run)] if run.run_id.as_deref() == Some("r1")),
            "{items:?}"
        );
        for end in [
            FollowEnd::Ended,
            FollowEnd::NewerFormat,
            FollowEnd::Failed("bots: steps-unreadable: EIO".to_string()),
        ] {
            let mut state = fixture();
            hold(&mut state, "r1", Vec::new(), end);
            let items = page_items(&state);
            assert!(
                matches!(&items[..], [PageItem::Message(0), PageItem::Run(_)]),
                "{items:?}"
            );
        }
    }
}
