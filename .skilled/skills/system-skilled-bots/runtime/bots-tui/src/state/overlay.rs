// ───────────────────────────────────────────────────────────────────
// MODULE: Overlay
// ───────────────────────────────────────────────────────────────────

//! The answer panel's data and the rows its list shows.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::{EpochMs, ItemId};
use crate::model::{
    parse_utc, Answer, GrantTarget, InboxItem, ItemEntry, ItemState, QuestionFacts, RunChange,
    TimelineEntry,
};
use crate::text::shown;

use super::card::{
    Again, Ask, Asks, BatchQuestion, Card, Change, Clash, ClashRow, Covers, Draft, Ended, Facts,
    Kind, Said, Shows, Sort, Standing, Whereabouts,
};
use super::{bot_name, waiting_walk, AnswerCall, RunRead, State, TakeBack, HOLD_SECONDS};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// The decision or choice overlay, when one is open.
#[derive(Clone, Debug, PartialEq)]
pub struct Overlay {
    /// The item id captured on open, the only id an answer from here carries.
    pub item_id: ItemId,
    /// The options captured on open, empty for the decision shape.
    pub options: Vec<String>,
    /// The item as it stood on open.
    pub item: InboxItem,
    /// Where the overlay is in the answer flow.
    pub phase: Phase,
    /// The typed line, kept through a refusal so a retry does not retype it.
    pub buffer: String,
    /// The caret, a character index into the typed line from 0 to its length.
    pub caret: usize,
    /// The command that re-runs the write, kept when the failure left the outcome unknown.
    pub rerun: Option<String>,
}

/// What the window keeps beside the open question, so the overlay's own fields stay as they are.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct OverlayView {
    /// The first content line the prompt's view shows.
    pub top: usize,
    /// The text the last word or line delete took from the typed answer, which the put back
    /// inserts.
    pub killed: String,
    /// The prompt answers on the question card of the bot's page rather than over the whole
    /// window, so a landed answer leaves a receipt on the page.
    pub on_card: bool,
    /// The transcript scroll the page last moved to so the card shows, absent until it first
    /// moves. While the scroll still equals it the operator has not scrolled away, so a read that
    /// lands keeps the card in view.
    pub revealed_at: Option<usize>,
    /// The typed line as the words sent from the message box first filled it, empty when they picked
    /// a listed reply. While it is set those words still stand in the message box, so one `Esc`
    /// gives them back, and they leave the box only with the answer.
    pub words: Option<String>,
    /// The detail of the run that asked, which holds the change it left behind.
    pub run: Option<RunRead>,
    /// The answers sent from this window that have no reply yet.
    pub sent: Vec<Sent>,
    /// The newest inbox read that was out when the card began to wait for the truth. Only a later
    /// one can say what arrived.
    pub waits_after: Option<u64>,
    /// The newest answer given from this window.
    pub given: Option<Given>,
    /// The question whose answer failed after its card was left.
    pub unsent: Option<ItemId>,
    /// The cards that were left while their answer was on its way or after it failed, so each opens
    /// again with its choice and its words.
    pub left: Vec<Card>,
    /// Whether the file names under a command are being read, so the first page of them is shown
    /// before the next one.
    pub names_open: bool,
    /// The columns of the window the text was last placed in. Another width wraps it anew.
    pub cols: u16,
    /// When the key that takes an answer back was last pressed.
    pub took_back_at: Option<EpochMs>,
    /// The questions whose card had its yes open after a drawn frame, as they stood then. The pass
    /// for every question says yes too, so it needs one of these.
    pub read_whole: Vec<Facts>,
    /// Whether the change that could not be read was asked for again and has no reply yet.
    pub change_asked: bool,
}

/// One answer on its way.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Sent {
    /// What was sent.
    pub call: AnswerCall,
    /// The bot that gets it.
    pub bot: String,
    /// When it was sent.
    pub at: EpochMs,
    /// The newest read that was out when no reply came in time. Only a later one says what arrived.
    pub unsure: Option<u64>,
}

/// The newest answer given from this window, as far as it can be taken back.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Given {
    /// The answered question.
    pub item: ItemId,
    /// The bot that got the answer.
    pub bot: String,
    /// Until when its new run waits.
    pub until: EpochMs,
    /// When the permission given with it ends, absent when none was given.
    pub permission_until: Option<EpochMs>,
    /// The newest read of the permissions that was issued before the answer landed.
    pub grants_generation: u64,
    /// Whether a take back is on its way.
    pub asked: bool,
    /// What the take back did, absent until one replied.
    pub fate: Option<TakeBack>,
}

/// The answer `Ctrl+X` takes back now.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TakeBackOffer {
    /// The answered question.
    pub item: ItemId,
    /// The bot that got the answer.
    pub bot: String,
    /// The seconds left of the wait. Absent after it, while the new run has not started.
    pub seconds: Option<u64>,
}

/// The line a landed card answer leaves on its bot's page: what was decided, in words.
#[derive(Clone, Debug, PartialEq)]
pub struct Receipt {
    /// The bot the answer went to, whose page draws the line.
    pub bot: String,
    /// The item the answer went to.
    pub item_id: ItemId,
    /// The decision in words: `Approved once`, `Denied`, the chosen reply.
    pub words: String,
    /// Whether the answer denied, which the line marks apart from an approval.
    pub denied: bool,
}

/// Where the overlay is in the answer flow.
#[derive(Clone, Debug, PartialEq)]
pub enum Phase {
    /// The overlay is open and its shortcuts are live.
    Idle,
    /// Every printable key is text.
    Typing,
    /// An answer is out and every answer key is a no-op.
    Sending,
    /// The item is gone and every answer key is disabled.
    Gone,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// When a bypass of `hours` given now would end.
pub fn bypass_expiry(now: EpochMs, hours: u32) -> EpochMs {
    now.saturating_add(i64::from(hours).saturating_mul(3_600_000))
}

// ───────────────────────────────────────────────────────────────────
// 4. THE CARD'S FACTS
// ───────────────────────────────────────────────────────────────────

impl State {
    /// What the card on one question is about, read from the fields the runtime sent. A field it
    /// left out stays absent, so nothing here opens a yes or a permission by itself.
    pub fn card_facts(&self, item: &InboxItem) -> Facts {
        let facts = &item.facts;
        // A proposal waits under a reserved name, so the bot that made it stands in the proposal.
        let bot = facts
            .proposal
            .as_ref()
            .map(|proposal| proposal.bot.as_str())
            .filter(|bot| !bot.is_empty())
            .unwrap_or(&item.bot_id);
        let walk = waiting_walk(self);
        let place = walk
            .iter()
            .position(|waiting| waiting.id == item.id)
            .map(|at| (at + 1, walk.len()));
        let sort = self.card_sort(item, bot);
        // A batch row carries one ask per payload question, each from that question own
        // options and facts. Without the key the one top-level ask stands as the only entry,
        // so a legacy card keeps its behaviour and a stored single question keeps its
        // descriptions.
        let questions = if item.questions.is_empty() {
            match &sort {
                Sort::Ask(ask) => vec![BatchQuestion {
                    id: "q1".to_string(),
                    text: item
                        .facts
                        .asked
                        .clone()
                        .unwrap_or_else(|| item.question.clone()),
                    required: true,
                    ask: (**ask).clone(),
                }],
                _ => Vec::new(),
            }
        } else {
            item.questions
                .iter()
                .enumerate()
                .map(|(at, question)| BatchQuestion {
                    id: if question.id.is_empty() {
                        format!("q{}", at + 1)
                    } else {
                        question.id.clone()
                    },
                    text: question.text.clone(),
                    required: question.required,
                    ask: self.card_question_ask(item, question, at == 0),
                })
                .collect()
        };
        Facts {
            item: item.id.clone(),
            bot: drawn(&bot_name(self, bot), shown::Role::Prose),
            text: read_text(item),
            place,
            expires_at: parse_utc(&item.expires_at),
            sort,
            questions,
        }
    }

    /// The ask of one payload question, from its own facts beside the stored asks word. The
    /// change is read only beside the first question, as the run that asked left one change.
    fn card_question_ask(
        &self,
        item: &InboxItem,
        question: &crate::model::PayloadQuestion,
        first: bool,
    ) -> Ask {
        let empty = QuestionFacts::default();
        let facts = question.facts.as_ref().unwrap_or(&empty);
        let replies: Vec<String> = question
            .options
            .as_ref()
            .map(|options| {
                options
                    .iter()
                    .map(|option| drawn(&option.label, shown::Role::Prose))
                    .collect()
            })
            .unwrap_or_default();
        let descriptions: Vec<Option<String>> = question
            .options
            .as_ref()
            .map(|options| {
                options
                    .iter()
                    .map(|option| {
                        option
                            .description
                            .as_deref()
                            .filter(|description| !description.is_empty())
                            .map(|description| drawn(description, shown::Role::Prose))
                    })
                    .collect()
            })
            .unwrap_or_default();
        let mut ask = Self::card_ask_from(facts, replies, descriptions, Change::None);
        if ask.asks.is_none() {
            ask.asks = match question.asks.as_deref() {
                Some("approval") => Some(Asks::Approval),
                Some("answer") => Some(Asks::Answer),
                _ => None,
            };
        }
        if first {
            ask.change = self.card_change(item);
        }
        ask
    }

    fn card_sort(&self, item: &InboxItem, bot: &str) -> Sort {
        let facts = &item.facts;
        match facts.notice.as_deref() {
            Some("fatigue") => {
                let permissions = self
                    .grants
                    .rows
                    .iter()
                    .filter(|grant| grant.bot_id == bot)
                    .filter(|grant| {
                        parse_utc(&grant.expires_at).is_some_and(|until| until > self.now)
                    })
                    .count();
                return Sort::SwitchedOff { permissions };
            }
            Some("spend") => return Sort::SpendPaused,
            Some("config-changed") => {
                return Sort::Warning {
                    run_at: parse_utc(&item.at)
                        .map(|_| crate::text::age::local_clock(&item.at, self.local_offset)),
                }
            }
            Some("failure") => return Sort::Failed,
            _ => {}
        }
        match item.kind.as_deref() {
            Some("memory-proposal") => Sort::Memory,
            Some("skill-proposal") => Sort::Skill {
                draft: skill_draft(facts),
            },
            Some("fixture-candidate") => Sort::Test {
                digest: facts
                    .proposal
                    .as_ref()
                    .and_then(|proposal| proposal.draft_digest.clone()),
                readable: facts.proposal.as_ref().is_some_and(|proposal| {
                    proposal.expected.is_some()
                        || proposal.body.as_ref().is_some_and(|body| !body.is_empty())
                }),
            },
            Some("failure-notice") => Sort::Failed,
            _ => Sort::Ask(Box::new(self.card_ask(item))),
        }
    }

    fn card_ask(&self, item: &InboxItem) -> Ask {
        let replies = item
            .options
            .iter()
            .map(|reply| drawn(reply, shown::Role::Prose))
            .collect();
        Self::card_ask_from(&item.facts, replies, Vec::new(), self.card_change(item))
    }

    fn card_ask_from(
        facts: &QuestionFacts,
        replies: Vec<String>,
        descriptions: Vec<Option<String>>,
        change: Change,
    ) -> Ask {
        let args = facts.args.as_ref().and_then(shown::args);
        let shows = match &args {
            None => Shows::Nothing,
            Some(shown::Args::Command { command, .. }) => Shows::Command {
                lines: shown::real_lines(command).len(),
            },
            Some(shown::Args::Plan(steps)) => Shows::Plan { steps: steps.len() },
            Some(shown::Args::Details(_)) => Shows::Details,
        };
        let odd_command = matches!(&args, Some(shown::Args::Command { command, .. })
            if shown::has_lookalike_letters(command));
        let odd_letters = odd_command
            || facts
                .args
                .as_ref()
                .is_some_and(shown::has_lookalike_receiver);
        let kind = |raw: &Option<String>| raw.as_deref().and_then(Kind::from_raw);
        Ask {
            asks: match facts.asks.as_deref() {
                Some("approval") => Some(Asks::Approval),
                Some("answer") => Some(Asks::Answer),
                _ => None,
            },
            replies,
            descriptions,
            yes_no: facts.yes_no,
            shows,
            masked: facts.masked,
            cut: facts
                .standing
                .as_ref()
                .is_some_and(|standing| standing.because.as_deref() == Some("cut")),
            kind: kind(&facts.kind_shown),
            command_kinds: facts
                .command_kinds
                .as_ref()
                .map(|kinds| kinds.iter().filter_map(|raw| Kind::from_raw(raw)).collect()),
            clash: facts.clash.as_ref().map(|clash| Clash {
                row: match clash.row.as_str() {
                    "also" => ClashRow::Also,
                    "unsaid" => ClashRow::Unsaid,
                    "not-shown" => ClashRow::NotShown,
                    // A word this app does not know still warns.
                    _ => ClashRow::Other,
                },
                command: kind(&clash.command),
                question: kind(&clash.question),
            }),
            odd_letters,
            runs_in: facts.runs_in.as_ref().map(|place| Whereabouts {
                // Only a copy is safer than the checkout, so only that word says so.
                copy: place.kind == "copy",
                path: drawn(&place.path, shown::Role::Code),
                branch: place
                    .branch
                    .as_deref()
                    .map(|branch| drawn(branch, shown::Role::Code)),
            }),
            standing: facts.standing.as_ref().map(|standing| {
                if !standing.offer {
                    return Standing::None {
                        because: standing.because.clone().unwrap_or_default(),
                    };
                }
                let covers = match (
                    standing.covers.as_deref(),
                    kind(&standing.kind),
                    &standing.target,
                ) {
                    (Some("action"), _, _) => Covers::Action,
                    // The row names the place and the answer sends it back, so both must be one
                    // text. A place with a hidden character is not offered.
                    (Some("place"), Some(kind), Some(target))
                        if drawn(&target.value, shown::Role::Code) == target.value =>
                    {
                        Covers::Place {
                            kind,
                            place: target.place.clone(),
                            value: target.value.clone(),
                        }
                    }
                    _ => Covers::Unknown,
                };
                Standing::Offer {
                    covers,
                    max_hours: standing.max_hours.unwrap_or(0),
                }
            }),
            again: facts
                .asked_again
                .as_deref()
                .and_then(|word| asked_again(word, facts.asked_again_at.as_deref())),
            change,
        }
    }

    /// Keeps the open question as read once its yes is open, which only a drawn frame does.
    pub fn note_read(&mut self) {
        let Some(card) = self.card.as_ref().filter(|card| card.takes_yes()) else {
            return;
        };
        let facts = card.facts();
        let read = &mut self.overlay_view.read_whole;
        if read.iter().any(|known| known == facts) {
            return;
        }
        read.retain(|known| known.item != facts.item);
        read.push(facts.clone());
    }

    /// Whether everything a yes to this question needs was on the screen, as it stands now.
    pub fn was_read(&self, item: &InboxItem) -> bool {
        let mut read = self.overlay_view.read_whole.iter();
        let Some(read) = read.find(|read| read.item == item.id) else {
            return false;
        };
        let now = self.card_facts(item);
        read.text == now.text && read.sort == now.sort
    }

    /// How far the change the run left behind was read.
    ///
    /// The runtime writes the question before the record of its run, so a question can be there
    /// while nothing says yet where the run worked. Where a yes is asked for, a change nobody could
    /// read is therefore never taken for none.
    fn card_change(&self, item: &InboxItem) -> Change {
        let kept_copy = item
            .facts
            .runs_in
            .as_ref()
            .is_some_and(|place| place.kind == "copy");
        let asks_yes =
            item.state == ItemState::Open && item.facts.asks.as_deref() == Some("approval");
        let must_know = kept_copy || asks_yes;
        let read = self
            .overlay_view
            .run
            .as_ref()
            .filter(|read| read.run_id == item.id.0);
        let unless = |known: bool, change: Change| match known {
            true => Change::None,
            false => change,
        };
        let Some(read) = read else {
            return unless(!must_know, Change::Reading);
        };
        match (&read.detail, &read.error) {
            (Some(detail), _) => detail
                .change
                .as_ref()
                .map_or(unless(!kept_copy, Change::Failed), change_of),
            (None, Some(_)) => unless(!must_know, Change::Failed),
            (None, None) => unless(!must_know, Change::Reading),
        }
    }

    /// Why the open question takes no answer any more, absent while nothing that was read says so.
    pub fn card_ended(&self) -> Option<Ended> {
        let item = &self.overlay.as_ref()?.item;
        let row = self.inbox.rows.iter().find(|row| row.id == item.id);
        let entry = self
            .answered_entries(&item.bot_id)
            .find(|entry| entry.id == item.id);
        let answer = row
            .and_then(|row| row.answer.as_ref())
            .or_else(|| entry.and_then(|entry| entry.answer.as_ref()));
        if let Some(answer) = answer {
            return Some(answered(answer, self.now));
        }
        if let Some(row) = row.filter(|row| row.state == ItemState::Withdrawn) {
            return Some(Ended::Withdrawn(row.withdrawn_cause.clone()));
        }
        let late = parse_utc(&item.expires_at).is_some_and(|until| until <= self.now);
        let expired = row.is_some_and(|row| row.state == ItemState::Expired);
        (late || expired).then_some(Ended::Expired)
    }

    /// The answer the open question got, absent while no read names one.
    pub fn card_answer(&self) -> Option<&Answer> {
        let item = &self.overlay.as_ref()?.item;
        self.inbox
            .rows
            .iter()
            .find(|row| row.id == item.id)
            .and_then(|row| row.answer.as_ref())
            .or_else(|| {
                self.answered_entries(&item.bot_id)
                    .find(|entry| entry.id == item.id)
                    .and_then(|entry| entry.answer.as_ref())
            })
    }

    /// The answered questions on one bot's timeline.
    fn answered_entries(&self, bot: &str) -> impl Iterator<Item = &ItemEntry> {
        self.timelines
            .by_bot
            .get(bot)
            .and_then(|shown| shown.payload.as_ref())
            .into_iter()
            .flat_map(|payload| &payload.entries)
            .filter_map(|entry| match entry {
                TimelineEntry::Item(item) if item.answer.is_some() => Some(item),
                _ => None,
            })
    }

    /// Keeps an answer that just left, so its reply finds what was sent and when.
    pub fn note_sent(&mut self, call: &AnswerCall, bot: String) {
        self.forget_sent(&call.id);
        let at = self.now;
        self.overlay_view.sent.push(Sent {
            call: call.clone(),
            bot,
            at,
            unsure: None,
        });
    }

    /// Drops an answer that is no longer on its way.
    pub fn forget_sent(&mut self, id: &ItemId) {
        self.overlay_view.sent.retain(|sent| &sent.call.id != id);
    }

    /// Keeps an answer that landed as the newest one given from here, where its run waits. A
    /// proposal takes effect at once and leaves the one before it in place.
    pub fn note_given(&mut self, id: &ItemId) {
        let view = &mut self.overlay_view;
        let Some(at) = view.sent.iter().position(|sent| &sent.call.id == id) else {
            return;
        };
        let sent = view.sent.remove(at);
        if sent.call.hold.is_some() {
            view.given = Some(Given::from_sent(&sent, self.grants.generation));
        }
    }

    /// The answer `Ctrl+X` takes back now: for ten seconds the newest one given from this window,
    /// whatever bot is shown, and after them the newest one of the shown bot until its run starts.
    pub fn take_back_offer(&self) -> Option<TakeBackOffer> {
        let given = self.overlay_view.given.as_ref();
        if let Some(given) = given.filter(|given| given.fate.is_none() && self.now < given.until) {
            let left = u64::try_from(given.until - self.now).unwrap_or(0);
            return Some(TakeBackOffer {
                item: given.item.clone(),
                bot: given.bot.clone(),
                seconds: Some(left.div_ceil(1_000)),
            });
        }
        let bot = &self.chat_view.bot.as_ref()?.0;
        let waits = self
            .status
            .rows
            .rows
            .iter()
            .any(|row| row.kind == "bot" && &row.bot_id == bot && row.resume_pending);
        if !waits {
            return None;
        }
        let answered_at = |entry: &&ItemEntry| {
            entry
                .answer
                .as_ref()
                .and_then(|answer| parse_utc(&answer.answered_at))
        };
        let newest = self
            .answered_entries(bot)
            // A proposal takes effect at once, so there is nothing to take back.
            .filter(|entry| {
                entry
                    .item_kind
                    .as_deref()
                    .is_none_or(|kind| kind == "decision")
            })
            .max_by_key(answered_at)
            .map(|entry| &entry.id);
        let own = given
            .filter(|given| &given.bot == bot)
            .map(|given| &given.item);
        let item = newest.or(own)?;
        // One that already replied has nothing left to take back.
        let over = given.is_some_and(|given| &given.item == item && given.fate.is_some());
        (!over).then(|| TakeBackOffer {
            item: item.clone(),
            bot: bot.clone(),
            seconds: None,
        })
    }

    /// Whether the permission given with the newest answer stands, absent when none was given or
    /// while the permissions were not read since.
    pub fn permission_kept(&self) -> Option<bool> {
        let given = self.overlay_view.given.as_ref()?;
        given.permission_until?;
        let read = !self.grants.in_flight
            && self.grants.error.is_none()
            && self.grants.generation > given.grants_generation;
        read.then(|| {
            self.grants
                .rows
                .iter()
                .any(|grant| grant.item_id.as_ref() == Some(&given.item.0))
        })
    }
}

impl Given {
    /// The newest answer, once its reply landed. A permission counts its hours from the moment the
    /// answer was sent.
    fn from_sent(sent: &Sent, grants_generation: u64) -> Self {
        let hours = match sent.call.scope {
            Some(super::Scope::Always(hours)) => Some(hours),
            _ => None,
        };
        Self {
            item: sent.call.id.clone(),
            bot: sent.bot.clone(),
            until: sent.at.saturating_add(i64::from(HOLD_SECONDS) * 1_000),
            permission_until: hours.map(|hours| bypass_expiry(sent.at, hours)),
            grants_generation,
            asked: false,
            fate: None,
        }
    }
}

impl GrantTarget {
    /// The place as an answer names it.
    pub fn named(&self) -> String {
        format!("{}:{}", self.place, self.value)
    }
}

/// A bot's text on one line, as it may be drawn. A line break inside it becomes a blank.
fn drawn(text: &str, role: shown::Role) -> String {
    shown::lines(text, role)
        .into_iter()
        .map(|line| line.into_iter().map(|piece| piece.text).collect::<String>())
        .collect::<Vec<_>>()
        .join(" ")
}

/// Everything the operator reads on the card, as it came. A yes counts for this text alone.
fn read_text(item: &InboxItem) -> String {
    let facts = &item.facts;
    let asked = facts.asked.as_deref().unwrap_or(&item.question);
    let args = facts.args.as_ref().map(|args| args.to_string());
    let proposal = facts
        .proposal
        .as_ref()
        .map(|proposal| format!("{proposal:?}"));
    let changed = facts.changed_keys.as_ref().map(|keys| format!("{keys:?}"));
    let mut parts: Vec<String> = [Some(asked.to_string()), args, proposal, changed]
        .into_iter()
        .flatten()
        .chain(item.options.iter().cloned())
        .collect();
    // A yes counts for every question text, label and description of a batch beside the
    // top-level fields, so a change in any of them is a new text.
    for question in &item.questions {
        parts.push(question.text.clone());
        if let Some(options) = &question.options {
            for option in options {
                parts.push(option.label.clone());
                if let Some(description) = &option.description {
                    parts.push(description.clone());
                }
            }
        }
    }
    parts.join("\n")
}

fn skill_draft(facts: &QuestionFacts) -> Draft {
    let Some(proposal) = &facts.proposal else {
        return Draft::Missing;
    };
    match (&proposal.body, &proposal.draft_digest) {
        (Some(_), _) if proposal.placeholder == Some(true) => Draft::Placeholder,
        (Some(body), Some(digest)) if !body.is_empty() && !digest.is_empty() => Draft::Ready {
            digest: digest.clone(),
        },
        _ => Draft::Missing,
    }
}

fn asked_again(word: &str, at: Option<&str>) -> Option<Again> {
    Some(match word {
        "bot-changed" => Again::BotChanged,
        "used-up" => Again::UsedUp,
        "expired" => Again::Expired(at.and_then(parse_utc)),
        "injection-warning" => Again::UnsafeText,
        "other-place" => Again::OtherPlace,
        "other-checkout" => Again::OtherCheckout,
        "other-action" => Again::OtherAction,
        _ => return None,
    })
}

fn change_of(change: &RunChange) -> Change {
    match change.state.as_str() {
        "read" => {
            let in_folders: u64 = change
                .folders
                .iter()
                .map(|folder| folder.new + folder.changed + folder.deleted)
                .sum();
            let files = change.files.len() + usize::try_from(in_folders).unwrap_or(usize::MAX);
            match files {
                0 => Change::None,
                files => Change::Read {
                    files,
                    added: change.added,
                    removed: change.removed,
                },
            }
        }
        "too-large" => Change::TooLarge,
        "not-measured" => Change::NotMeasured,
        // A state this app does not know was not read, and the card says so.
        _ => Change::Failed,
    }
}

fn answered(answer: &Answer, now: EpochMs) -> Ended {
    let text = answer.text.trim();
    // A refusal can carry any word, so what was stored decides before the text does.
    let denied = answer.scope.as_deref() == Some("deny");
    let said = match text.to_lowercase().as_str() {
        "" | "approve" | "yes" | "confirm" if denied => Said::No,
        "approve" | "yes" | "confirm" => Said::Yes,
        "deny" | "no" | "reject" => Said::No,
        _ => Said::Words(drawn(
            text.lines().next().unwrap_or_default(),
            shown::Role::Prose,
        )),
    };
    Ended::Answered {
        by: answer.by.as_deref().map(|by| drawn(by, shown::Role::Prose)),
        at: parse_utc(&answer.answered_at).unwrap_or(now),
        said,
    }
}
