// ───────────────────────────────────────────────────────────────────
// MODULE: Timeline
// ───────────────────────────────────────────────────────────────────

//! One bot's page as one timeline: the `show` read kept per bot, and the order the page draws its
//! turns, run events and questions in, newest last.
//!
//! The turns come from the transcript read, because the send, queue and failure paths already live
//! there and a line the operator just sent must draw before any read returns. The `show` read adds
//! what the transcript does not hold: the schedule, the runs and the questions. A reply and the run
//! that wrote it share a run id, so that run folds into the reply rather than drawing twice, and a
//! parked-question message folds into the question's card. The questions that can no longer be
//! answered fold into one group that says how many there are, opened on demand.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::{BTreeMap, BTreeSet, HashSet};

use crate::ids::EpochMs;
use crate::model::TimelinePayload;
use crate::model::{parse_utc, ItemEntry, ItemState, Role, RunEntry, ScheduleEntry, TimelineEntry};

use super::State;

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
}

/// One entry of the shown bot's page, in the order the page draws them.
#[derive(Clone, Debug, PartialEq)]
pub enum PageItem {
    /// The transcript message at this index.
    Message(usize),
    /// One run the transcript holds no reply for.
    Run(RunEntry),
    /// One question, drawn as a read-only card.
    Card(ItemEntry),
    /// The page's questions that can no longer be answered, drawn as one group line with their
    /// count. While the group is open its questions follow it as cards.
    Expired(Vec<ItemEntry>),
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

/// The shown bot's page in draw order, oldest first: the transcript's turns in file order, with
/// the runs and questions of the `show` read placed among them by time.
///
/// An entry at the same instant as a turn draws after it, and a run before a question at one
/// instant, so equal times give one order whatever order the reads arrived in. A run that wrote a
/// reply the transcript holds folds into that reply. A working run is left out while a send to the
/// bot is out, because the working line under the operator's turn already stands for it. A message
/// that parked a question the page draws as a card folds into that card.
pub fn page_items(state: &State) -> Vec<PageItem> {
    let messages = &state.chat.rows.messages;
    // Before the bot's first `show` read the page is its turns, and the card the cursor is on.
    let entries = shown_payload(state).map_or(&[][..], |payload| payload.entries.as_slice());
    let replied: HashSet<&str> = messages
        .iter()
        .filter(|message| message.role == Role::Bot)
        .filter_map(|message| message.run_id.as_deref())
        .collect();
    let sending = state.chat_view.sending_to_chosen().is_some();
    let held = held_card(state);
    let mut extras: Vec<(EpochMs, u8, PageItem)> = Vec::new();
    let mut expired: Vec<ItemEntry> = Vec::new();
    for entry in entries {
        match entry {
            TimelineEntry::Run(run) => {
                if run.run_id.as_deref().is_some_and(|id| replied.contains(id)) {
                    continue;
                }
                if sending && run.state == "working" {
                    continue;
                }
                extras.push((sort_key(&run.at), 0, PageItem::Run(run.clone())));
            }
            // An item answered from this screen leaves the page at once, since the receipt line
            // already says what was decided, even before the next read drops it.
            TimelineEntry::Item(item) if !state.answered.iter().any(|mark| mark.id == item.id) => {
                // A question that takes no answer folds into the one group, unless the cursor is
                // on its card, which keeps drawing where the operator is.
                let held_here = held.as_ref().is_some_and(|card| card.id == item.id);
                if !held_here && item_takes_no_answer(state, item) {
                    expired.push(item.clone());
                } else if item.state == ItemState::Open && !item_takes_no_answer(state, item) {
                    extras.push((sort_key(&item.at), 1, PageItem::Card(item.clone())));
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
    let folded: Vec<String> = expired.iter().map(|item| item.id.0.clone()).collect();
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
        if parked_item_id(&message.role, &message.text).is_some_and(|id| carded.contains(id)) {
            continue;
        }
        items.push(PageItem::Message(index));
    }
    items.extend(pending.map(|(_, _, extra)| extra.clone()));
    pin_card(state, &mut items, held.as_ref());
    items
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
        .filter(|item| super::waiting(state, item))
        .find(|item| !carried(&item.id))?;
    let card = ItemEntry {
        id: item.id.clone(),
        at: item.at.clone(),
        item_kind: item.kind.clone(),
        question: item.question.clone(),
        state: item.state.clone(),
        options: item.options.clone(),
        expires_at: item.expires_at.clone(),
        answer: item.answer.clone(),
        grants: item.grants.clone(),
        withdrawn_cause: item.withdrawn_cause.clone(),
    };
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

/// The question the open prompt answers on the shown bot's card, as the prompt captured it.
fn held_card(state: &State) -> Option<ItemEntry> {
    let overlay = state.overlay.as_ref()?;
    let bot = state.chat_view.bot.as_ref()?;
    if !state.overlay_view.on_card || overlay.item.bot_id != bot.0 {
        return None;
    }
    let item = &overlay.item;
    Some(ItemEntry {
        id: item.id.clone(),
        at: item.at.clone(),
        item_kind: item.kind.clone(),
        question: item.question.clone(),
        state: item.state.clone(),
        options: item.options.clone(),
        expires_at: item.expires_at.clone(),
        answer: item.answer.clone(),
        grants: item.grants.clone(),
        withdrawn_cause: item.withdrawn_cause.clone(),
    })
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
        PageItem::Run(run) => &run.at,
        PageItem::Card(card) => &card.at,
        // The group dates itself by its newest question, where it stands on the page.
        PageItem::Expired(items) => {
            return items.iter().filter_map(|item| parse_utc(&item.at)).max();
        }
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
        assert!(matches!(&items[3], PageItem::Card(card) if card.id.0 == "i1"));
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
        assert!(matches!(items[2], PageItem::Card(_)));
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

    /// A parked-question message folds into the question's card, so the question draws once.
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
        assert_eq!(items.len(), 1, "{items:?}");
        assert!(matches!(items[0], PageItem::Card(_)));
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
}
