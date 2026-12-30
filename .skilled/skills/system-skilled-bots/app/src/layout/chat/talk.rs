// ───────────────────────────────────────────────────────────────────
// MODULE: Talk Rows
// ───────────────────────────────────────────────────────────────────

//! The rows of an ask, of a question at rest, of an answered one and of what a take back did, and
//! the words the page keeps of a thought. They are measured here so the scroll, the clicks and the draw count
//! the same rows.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use unicode_width::UnicodeWidthStr;

use super::{page_form, text_column, PageForm, MESSAGE_TEXT_COLUMN};
use crate::ids::EpochMs;
use crate::layout::overlay::withdrawn_cause_words;
use crate::model::{parse_utc, Answer, InboxItem, ItemEntry, ItemState, RunEntry, TimelineEntry};
use crate::state::card::{Card, Opening};
use crate::state::{bot_name, newest_run, page_items, shown_timeline, PageItem, State, TakeBack};
use crate::text::age::{local_clock, short_date};
use crate::text::markdown::{render, Mark, MdLine};
use crate::text::shown::{self, Args, Piece, Role};
use crate::text::{count, printable, wrap};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// One row of a question in the talk.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TalkRow {
    /// What the row says, which picks its ink.
    pub kind: TalkKind,
    /// The column its words start on.
    pub column: usize,
    /// The words. A piece in place of a character nobody can see draws in its own ink.
    pub pieces: Vec<Piece>,
    /// The way back at the right edge, or on a row of its own.
    pub back: Option<Back>,
}

/// What a row of a question says.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum TalkKind {
    /// The tool row of an ask, with what was asked for after its name.
    Ask {
        /// Whether the operator is still waited on.
        waits: bool,
    },
    /// The line under it while the operator is waited on.
    Waiting,
    /// Who wants what, on a question at rest, with the deadline at the right edge.
    Asks {
        /// The deadline or why it takes no answer, absent when there is none.
        until: Option<String>,
        /// Whether that is less than an hour away.
        last_hour: bool,
        /// Whether it still waits for an answer.
        waits: bool,
    },
    /// Who said what, on an answered one.
    Said {
        /// When, on the operator's clock.
        clock: String,
        /// Whether it was a no.
        refused: bool,
        /// Whether the row says that the new run is next.
        next: bool,
    },
    /// What the question asks.
    Question,
    /// What it showed, or the operator's words.
    Quiet,
    /// What the answer means from now on.
    Note,
    /// The way back alone.
    Back,
    /// What a take back did, with the mark of an answer that is gone where `gone` holds.
    TakenBack {
        /// The clock time the take back replied.
        clock: String,
        /// Whether the answer is gone.
        gone: bool,
    },
}

/// One answered question, as the page tells it.
#[derive(Clone, Debug, PartialEq)]
pub struct PageAnswer {
    /// The question, with what it showed.
    pub item: ItemEntry,
    /// When the answer was given.
    pub at: EpochMs,
    /// Who gave it.
    pub by: AnswerBy,
    /// What it said.
    pub said: AnswerSaid,
    /// Whether the run it starts has not begun.
    pub waits: bool,
    /// Whether it can be taken back, and with what.
    pub back: Option<Back>,
    /// Until when the permission given with it stands.
    pub permission: Option<EpochMs>,
    /// Whether a permission was asked for with it and is not in the list of them.
    pub permission_lost: bool,
}

/// Who gave an answer.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum AnswerBy {
    /// The operator, from this terminal.
    You,
    /// Somebody else, or the operator from another place.
    Other {
        /// The name, absent when the record keeps none.
        name: Option<String>,
        /// The chat it came from.
        channel: Option<String>,
    },
    /// A permission, so nobody saw the question.
    Permission {
        /// Whether the operator gave that permission.
        own: bool,
        /// When it was given, absent when it is no longer listed.
        given: Option<EpochMs>,
    },
}

/// What an answer said.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum AnswerSaid {
    /// Yes.
    Yes,
    /// No, with the reason that went along.
    No(Option<String>),
    /// These words, absent while no read holds them.
    Words(Option<String>),
    /// A notice was closed.
    Closed,
}

/// The way an answer can be taken back.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Back {
    /// By the key, with the seconds left of its wait.
    Key(Option<u64>),
    /// By a click or the menu alone.
    Click,
}

/// The words after `Ctrl+X`, and the ones of a way back without the key.
pub const TAKE_BACK: &str = "Take back";

/// The key that takes an answer back.
pub const TAKE_BACK_KEY: &str = "Ctrl+X";

/// The words that say the new run did not begin yet, after their separator.
pub const RUNS_NEXT: &str = "runs next";

/// The cells between two sides of one row.
const GAP: usize = 2;

/// The column the words of a question at rest start on, under the name after its mark.
const REST_COLUMN: usize = 2;

/// The cells of a clock time, the blanks after it, a mark and its blank.
const SAID_LEAD: usize = 9;

/// A width no line of a thought reaches, so its Markdown is read without a wrap.
const NO_WRAP: usize = 100_000;

// ───────────────────────────────────────────────────────────────────
// 3. WHAT THE PAGE KNOWS
// ───────────────────────────────────────────────────────────────────

/// What the page says of an answered question. Without a record of the answer it is the one given
/// from this window, as it was sent.
pub fn page_answer(state: &State, item: &ItemEntry, at: EpochMs) -> PageAnswer {
    let answer = item.answer.as_ref();
    let by = answer.map_or(AnswerBy::You, |answer| answer_by(state, item, answer));
    let said = answer.map_or_else(
        || just_said(state, item),
        |answer| answer_said(item, answer),
    );
    let bot = state.chat_view.bot.as_ref().map(|bot| bot.0.as_str());
    let offer = state.take_back_offer();
    let offer = offer.filter(|offer| Some(offer.bot.as_str()) == bot && offer.item == item.id);
    let mut rows = state.status.rows.rows.iter();
    let resumes =
        rows.any(|row| row.kind == "bot" && Some(row.bot_id.as_str()) == bot && row.resume_pending);
    let waits = is_decision(item) && (offer.is_some() || (resumes && at > last_began(state)));
    let back = (by == AnswerBy::You && waits).then(|| match offer.filter(|_| !holds_text(state)) {
        Some(offer) => Back::Key(offer.seconds),
        None => Back::Click,
    });
    let here = state.overlay_view.given.as_ref();
    let asked = here
        .filter(|given| given.item == item.id)
        .and_then(|given| given.permission_until);
    let mut grants = state.grants.rows.iter();
    let listed = grants
        .find(|grant| grant.item_id.as_deref() == Some(&item.id.0))
        .and_then(|grant| parse_utc(&grant.expires_at));
    let permission_lost = asked.is_some() && state.permission_kept() == Some(false);
    PageAnswer {
        item: item.clone(),
        at,
        by,
        said,
        waits,
        back,
        permission: asked
            .or(listed)
            .filter(|until| *until > state.now && !permission_lost),
        permission_lost,
    }
}

/// Whether a run waits for this question. A proposal takes effect by itself.
fn is_decision(item: &ItemEntry) -> bool {
    matches!(item.item_kind.as_deref(), None | Some("decision"))
}

/// When the newest run of the page began. A run that began after an answer is the one it started.
fn last_began(state: &State) -> EpochMs {
    let payload = shown_timeline(state).and_then(|shown| shown.payload.as_ref());
    let entries = payload.map_or(&[][..], |payload| payload.entries.as_slice());
    let began = entries.iter().filter_map(|entry| match entry {
        TimelineEntry::Run(run) if run.state != "queued" => parse_utc(&run.at),
        _ => None,
    });
    began.max().unwrap_or(EpochMs::MIN)
}

/// What the answer just given from this window said, in the words a read will give it.
fn just_said(state: &State, item: &ItemEntry) -> AnswerSaid {
    let said = state.last_said.iter().find(|said| said.id == item.id);
    said.map_or(AnswerSaid::Words(None), |said| {
        answer_said(item, &said.answer)
    })
}

/// Whether the message box or the line for words holds text, where the key that takes an answer
/// back does nothing.
fn holds_text(state: &State) -> bool {
    let words = state.card.as_ref();
    !state.chat_view.draft.is_empty()
        || words.is_some_and(|card| card.words_open() && !card.words().is_empty())
}

fn answer_by(state: &State, item: &ItemEntry, answer: &Answer) -> AnswerBy {
    let operator = state.timelines.operator.as_ref();
    let own = |name: Option<&String>| operator.is_none() || name.is_none() || name == operator;
    if let Some(id) = &answer.grant_id {
        let grant = state.grants.rows.iter().find(|grant| &grant.grant_id == id);
        return AnswerBy::Permission {
            own: grant.is_none_or(|grant| own(Some(&grant.granted_by))),
            given: grant.and_then(|grant| parse_utc(&grant.granted_at)),
        };
    }
    let surface = item.facts.surface.as_ref().or(answer.surface.as_ref());
    let channel = surface.and_then(|surface| surface.strip_prefix("channel:"));
    if channel.is_none() && own(answer.by.as_ref()) {
        return AnswerBy::You;
    }
    AnswerBy::Other {
        name: answer.by.clone(),
        channel: channel.map(channel_name),
    }
}

/// A chat by the name people know it by.
fn channel_name(channel: &str) -> String {
    if channel == "imessage" {
        return "iMessage".to_string();
    }
    let mut chars = channel.chars();
    chars.next().map_or_else(String::new, |first| {
        first.to_uppercase().chain(chars).collect()
    })
}

/// What an answer said. Only an approval is answered with yes or no: the same word to a plain
/// question stays a word, because it approved nothing.
fn answer_said(item: &ItemEntry, answer: &Answer) -> AnswerSaid {
    let text = answer.text.trim();
    let word = text.to_lowercase();
    let refused = matches!(word.as_str(), "deny" | "no" | "reject");
    if word == "dismiss" {
        return AnswerSaid::Closed;
    }
    if item.facts.asks.as_deref() != Some("answer") {
        if refused || answer.scope.as_deref() == Some("deny") {
            return AnswerSaid::No((!refused && !text.is_empty()).then(|| text.to_string()));
        }
        let agreed = matches!(word.as_str(), "approve" | "yes" | "confirm");
        if agreed || answer.scope.as_deref() == Some("always") {
            return AnswerSaid::Yes;
        }
    }
    AnswerSaid::Words((!text.is_empty()).then(|| text.to_string()))
}

/// Whether the shown page waits on an ask, whose run is then the one the steps are of.
fn asks_on_page(items: &[PageItem]) -> bool {
    items.iter().any(|item| {
        matches!(
            item,
            PageItem::Ask {
                waits: true,
                newest: true,
                ..
            }
        )
    })
}

/// Whether a click on this run's closing line opens the steps: on the newest run of the page
/// alone, since that is the one they are of.
pub fn leads_to_steps(state: &State, run: &RunEntry) -> bool {
    let newest = newest_run(state).and_then(|run| run.run_id.as_ref());
    newest.is_some() && newest == run.run_id.as_ref() && !asks_on_page(&page_items(state))
}

/// How many permissions of a bot stand, without the pass for every question, which has words of its
/// own.
pub fn active_permissions(state: &State, bot: &str) -> usize {
    let grants = state.grants.rows.iter();
    grants
        .filter(|grant| grant.bot_id == bot && grant.covers.is_some())
        .filter(|grant| parse_utc(&grant.expires_at).is_some_and(|until| until > state.now))
        .count()
}

// ───────────────────────────────────────────────────────────────────
// 4. AN ASK AND A QUESTION AT REST
// ───────────────────────────────────────────────────────────────────

/// The tool row of an ask and, while the operator is waited on, the line that says since when.
/// Neither counts anything, so an open question redraws for neither.
pub fn ask_rows(state: &State, item: &ItemEntry, waits: bool, width: usize) -> Vec<TalkRow> {
    let words = match item.facts.asks.as_deref() {
        // The deed is the one the card's title names, so the two never disagree.
        Some("approval") => {
            let card = card_of(state, item);
            let lead = format!("{} wants to ", card.facts().bot);
            let deed = card.who().strip_prefix(&lead).map(str::to_string);
            deed.map_or_else(
                || "permission".to_string(),
                |deed| format!("permission to {deed}"),
            )
        }
        _ => count(item.questions.len().max(1), "question", "questions"),
    };
    let row = |kind, words| TalkRow {
        kind,
        column: MESSAGE_TEXT_COLUMN,
        pieces: plain(words),
        back: None,
    };
    let mut rows = vec![row(TalkKind::Ask { waits }, words)];
    if waits {
        let said = "Waiting for your answer";
        let clock = local_clock(&item.at, state.local_offset);
        let timed = format!("{said} (asked {clock})");
        // The time goes whole where the row has no room for it.
        let words = match MESSAGE_TEXT_COLUMN + timed.width() <= width {
            true => timed,
            false => said.to_string(),
        };
        rows.push(row(TalkKind::Waiting, words));
    }
    rows
}

/// The card this question would open, for the words it says of itself.
fn card_of(state: &State, item: &ItemEntry) -> Card {
    let bot = state.chat_view.bot.as_ref();
    let row = InboxItem {
        id: item.id.clone(),
        bot_id: bot.map(|bot| bot.0.clone()).unwrap_or_default(),
        kind: item.item_kind.clone(),
        question: item.question.clone(),
        options: item.options.clone(),
        expires_at: item.expires_at.clone(),
        facts: item.facts.clone(),
        ..InboxItem::default()
    };
    Card::open(state.card_facts(&row), Opening::Asked)
}

/// The rows of a question that is not open: who wants what and until when, the question and what
/// it shows. It has no answers, since they take no key here.
pub fn resting_rows(state: &State, item: &ItemEntry, width: usize) -> Vec<TalkRow> {
    let card = card_of(state, item);
    let who = card.who();
    let deadline = card.deadline(state.now);
    let waits = item.state == ItemState::Open && !super::expired(state, item);
    let (until, last_hour) = match (&item.state, deadline.filter(|_| waits)) {
        (ItemState::Withdrawn, _) => {
            let cause = withdrawn_cause_words(item.withdrawn_cause.as_deref());
            (Some(format!("Withdrawn \u{b7} {cause}")), false)
        }
        (_, Some(deadline)) => {
            let taken = REST_COLUMN + who.width() + GAP + deadline.text.width();
            let words = match taken <= width {
                true => deadline.text,
                false => deadline.short,
            };
            (Some(words), deadline.last_hour)
        }
        _ if waits => (None, false),
        _ => (Some("Expired".to_string()), false),
    };
    let mut rows = vec![TalkRow {
        kind: TalkKind::Asks {
            until,
            last_hour,
            waits,
        },
        column: REST_COLUMN,
        pieces: plain(who),
        back: None,
    }];
    let room = width.saturating_sub(REST_COLUMN).max(1);
    rows.extend(question_rows(item, REST_COLUMN, room));
    rows.extend(shown_rows(item, REST_COLUMN, room, false));
    rows
}

/// The question in the bot's words, without what it showed.
fn question_rows(item: &ItemEntry, column: usize, room: usize) -> Vec<TalkRow> {
    let asked = item.facts.asked.as_deref().unwrap_or(&item.question);
    text_rows(TalkKind::Question, asked.trim(), Role::Prose, column, room)
}

/// What a question showed. One line stands whole. More than one says what it was and how much,
/// and stands whole where the whole talk is read.
fn shown_rows(item: &ItemEntry, column: usize, room: usize, whole: bool) -> Vec<TalkRow> {
    let quiet = |text: &str| text_rows(TalkKind::Quiet, text, Role::Code, column, room);
    let numbered = |text: &str| numbered_rows(text, column, room);
    let Some(args) = item.facts.args.as_ref().and_then(shown::args) else {
        let proposal = item.facts.proposal.as_ref();
        let fact = proposal.and_then(|proposal| proposal.fact.as_ref().or(proposal.name.as_ref()));
        return fact.map_or_else(Vec::new, |fact| quiet(fact));
    };
    match args {
        Args::Command { command, rest } => {
            let lines = shown::real_lines(&command).len();
            let mut rows = match lines {
                1 => quiet(command.trim_end_matches('\n')),
                _ if whole => numbered(&command),
                _ => quiet(&format!("Command  {lines} lines")),
            };
            match rest.len() {
                0 => {}
                _ if whole => rows.extend(
                    rest.iter()
                        .flat_map(|leaf| quiet(&format!("{}  {}", leaf.name, leaf.value))),
                ),
                more => rows.extend(quiet(&format!("and {more} more"))),
            }
            rows
        }
        Args::Plan(steps) if whole => steps
            .iter()
            .enumerate()
            .flat_map(|(at, step)| quiet(&format!("{}  {step}", at + 1)))
            .collect(),
        Args::Plan(steps) => quiet(&format!("Plan  {}", count(steps.len(), "step", "steps"))),
        Args::Details(leaves) if whole => leaves
            .iter()
            .flat_map(|leaf| quiet(&format!("{}  {}", leaf.name, leaf.value)))
            .collect(),
        Args::Details(leaves) => {
            let Some(first) = leaves.first() else {
                return Vec::new();
            };
            let value = shown::real_lines(&first.value);
            let mut words = format!("{}  {}", first.name, value.first().unwrap_or(&""));
            if leaves.len() > 1 {
                words.push_str(&format!(" and {} more", leaves.len() - 1));
            } else if value.len() > 1 {
                words = format!("{}  {} lines", first.name, value.len());
            }
            quiet(&words)
        }
    }
}

/// A text wrapped to its room, as a bot's text is drawn everywhere.
fn text_rows(kind: TalkKind, text: &str, role: Role, column: usize, room: usize) -> Vec<TalkRow> {
    shown::rows(text, role, room)
        .into_iter()
        .map(|row| TalkRow {
            kind: kind.clone(),
            column,
            pieces: row.pieces,
            back: None,
        })
        .collect()
}

/// A text of more than one line, with the number in front of each real line and the mark of a line
/// that goes on in front of a wrapped one.
fn numbered_rows(text: &str, column: usize, room: usize) -> Vec<TalkRow> {
    let block = shown::command_block(text, room);
    block
        .rows
        .into_iter()
        .map(|row| {
            let mut pieces = Vec::new();
            if block.numbered {
                let digits = block.digits;
                pieces = plain(match row.continued {
                    true => format!("{:>digits$}  ", '\u{21aa}'),
                    false => format!("{:>digits$}  ", row.line),
                });
            }
            pieces.extend(row.pieces);
            TalkRow {
                kind: TalkKind::Quiet,
                column,
                pieces,
                back: None,
            }
        })
        .collect()
}

fn plain(text: String) -> Vec<Piece> {
    vec![Piece { text, stale: false }]
}

// ───────────────────────────────────────────────────────────────────
// 5. AN ANSWERED QUESTION
// ───────────────────────────────────────────────────────────────────

/// The rows of an answered question: who said what and when, the question, what the answer said yes
/// or no to, the operator's words and what follows from it. `whole` leaves nothing folded.
///
/// A fact the first row has no room for stands on a row of its own under the others.
pub fn answer_rows(state: &State, answer: &PageAnswer, width: usize, whole: bool) -> Vec<TalkRow> {
    let column = text_column(state);
    let room = width.saturating_sub(column).max(1);
    let narrow = page_form(state) == PageForm::Small;
    let (forms, under) = said_words(state, answer);
    let fits = |words: &str, right: usize| {
        SAID_LEAD + words.width() + if right > 0 { GAP + right } else { 0 } <= width
    };
    let back = answer.back.map_or(0, |back| back_words(back).width());
    let last = forms.len() - 1;
    let form = match narrow {
        true => last,
        false => forms
            .iter()
            .position(|words| fits(words, back))
            .unwrap_or(last),
    };
    let words = &forms[form];
    let beside = !narrow && fits(words, back);
    // While the seconds count they say it already.
    let counts = matches!(answer.back, Some(Back::Key(Some(_))));
    let next = format!("{words} \u{b7} {RUNS_NEXT}");
    let next = answer.waits && !counts && fits(&next, if beside { back } else { 0 });
    let note = |text: &str| text_rows(TalkKind::Note, text, Role::Prose, column, room);
    let mut rows = vec![TalkRow {
        kind: TalkKind::Said {
            clock: match answer.at {
                EpochMs::MAX => " ".repeat(5),
                at => short_date(at, at, state.local_offset),
            },
            refused: matches!(answer.said, AnswerSaid::No(_)),
            next,
        },
        column: SAID_LEAD,
        pieces: plain(words.clone()),
        back: answer.back.filter(|_| beside),
    }];
    rows.extend(question_rows(&answer.item, column, room));
    let shown = shown_rows(&answer.item, column, room, whole);
    let approved = answer.item.facts.asks.as_deref() == Some("approval");
    if shown.is_empty() && approved && answer.item.facts.proposal.is_none() {
        rows.extend(note("Nothing was shown."));
    }
    rows.extend(shown);
    let words = match &answer.said {
        AnswerSaid::No(words) | AnswerSaid::Words(words) => words.as_deref(),
        AnswerSaid::Yes | AnswerSaid::Closed => None,
    };
    if let Some(words) = words {
        let quoted = format!("\u{201c}{}\u{201d}", words.trim());
        rows.extend(text_rows(
            TalkKind::Quiet,
            &quoted,
            Role::Prose,
            column,
            room,
        ));
    }
    rows.extend(foot(
        state,
        answer,
        under.filter(|_| form == last),
        beside,
        column,
        note,
    ));
    rows
}

/// The rows under an answer: the fact that left the first row, what became of the permission and
/// the way back where it does not stand beside the first one.
fn foot(
    state: &State,
    answer: &PageAnswer,
    under: Option<String>,
    beside: bool,
    column: usize,
    note: impl Fn(&str) -> Vec<TalkRow>,
) -> Vec<TalkRow> {
    let mut rows = under.map_or_else(Vec::new, |under| note(&under));
    if answer.permission_lost {
        let bot = shown_name(state);
        rows.extend(note(&format!(
            "The permission was not kept. {bot} asks again next time."
        )));
    }
    if let Some(until) = answer.permission {
        rows.extend(note(&format!(
            "Not asked again until {}. End it with /permissions.",
            day(state, until)
        )));
    }
    rows.extend(answer.back.filter(|_| !beside).map(|back| TalkRow {
        kind: TalkKind::Back,
        column,
        pieces: Vec::new(),
        back: Some(back),
    }));
    rows
}

/// Every form of who said what, the longest first, and the fact the last one leaves for a row of
/// its own.
fn said_words(state: &State, answer: &PageAnswer) -> (Vec<String>, Option<String>) {
    let deed = match &answer.said {
        AnswerSaid::Yes => "said yes",
        AnswerSaid::No(_) => "said no",
        AnswerSaid::Words(_) => "answered",
        AnswerSaid::Closed => "closed this",
    };
    match &answer.by {
        AnswerBy::You => {
            let short = format!("You {deed}");
            let once = answer.said == AnswerSaid::Yes && given_once(state, &answer.item);
            let long = once.then(|| format!("{short}, this one time"));
            (long.into_iter().chain([short]).collect(), None)
        }
        AnswerBy::Other { name, channel } => {
            let name = name.as_deref().map(name_of);
            let short = format!("{} {deed}", name.as_deref().unwrap_or("Somebody"));
            match channel {
                Some(channel) => {
                    let channel = name_of(channel);
                    let long = format!("{short}, by {channel}");
                    (vec![long, short], Some(format!("By {channel}")))
                }
                None => (vec![short], None),
            }
        }
        AnswerBy::Permission { own, given } => {
            let short = "Yes by permission".to_string();
            let Some(given) = given.map(|given| day(state, given)) else {
                let long = "Yes by your permission".to_string();
                return (
                    Vec::from_iter(own.then_some(long).into_iter().chain([short])),
                    None,
                );
            };
            let long = format!("Yes by your permission of {given}");
            let middle = format!("{short}, {given}");
            let forms = own.then_some(long).into_iter().chain([middle, short]);
            (forms.collect(), Some(format!("Given {given}")))
        }
    }
}

/// Whether a permission was given for one time. An answer whose record names no scope, as an older
/// one does, is not known to be, so nothing is said of it.
fn given_once(state: &State, item: &ItemEntry) -> bool {
    let sent = || state.last_said.iter().find(|said| said.id == item.id);
    let answer = item
        .answer
        .as_ref()
        .or_else(|| sent().map(|said| &said.answer));
    item.facts.asks.as_deref() == Some("approval")
        && answer.and_then(|answer| answer.scope.as_deref()) == Some("once")
}

/// A name from a record, as it may be drawn.
fn name_of(name: &str) -> String {
    let lines = shown::lines(name, Role::Prose).into_iter().flatten();
    lines.map(|piece| piece.text).collect()
}

/// The way back in words.
pub fn back_words(back: Back) -> String {
    match back {
        Back::Key(Some(seconds)) => format!("{TAKE_BACK_KEY} {TAKE_BACK} {seconds}s"),
        Back::Key(None) => format!("{TAKE_BACK_KEY} {TAKE_BACK}"),
        Back::Click => TAKE_BACK.to_string(),
    }
}

/// What a take back did, in the columns of the answer it is about.
pub fn taken_back_rows(state: &State, fate: TakeBack, at: EpochMs, width: usize) -> Vec<TalkRow> {
    let bot = shown_name(state);
    let gone = fate != TakeBack::AlreadyStarted;
    let column = text_column(state);
    let texts: Vec<String> = match fate {
        TakeBack::Reopened => vec!["Taken back. The question is open again.".to_string()],
        TakeBack::Expired => {
            vec!["Taken back. The question had expired, no new run starts.".to_string()]
        }
        TakeBack::AlreadyStarted => vec![
            format!("{bot} is already at work on it."),
            "/stop ends the run.".to_string(),
        ],
    };
    // Only the first row has a mark in front of its words.
    let lead = if gone { SAID_LEAD } else { SAID_LEAD - 2 };
    let mut rows: Vec<TalkRow> = Vec::new();
    for text in &texts {
        let mut left = text.as_str();
        if rows.is_empty() {
            let first = wrap(left, width.saturating_sub(lead).max(1));
            let first = first.into_iter().next().unwrap_or_default();
            left = left[first.len().min(left.len())..].trim_start();
            rows.push(TalkRow {
                kind: TalkKind::TakenBack {
                    clock: short_date(at, at, state.local_offset),
                    gone,
                },
                column: lead,
                pieces: plain(first),
                back: None,
            });
        }
        if !left.is_empty() {
            let room = width.saturating_sub(column).max(1);
            rows.extend(wrap(left, room).into_iter().map(|line| TalkRow {
                kind: TalkKind::Note,
                column,
                pieces: plain(line),
                back: None,
            }));
        }
    }
    rows
}

fn shown_name(state: &State) -> String {
    let bot = state.chat_view.bot.as_ref();
    bot.map_or_else(String::new, |bot| name_of(&bot_name(state, &bot.0)))
}

/// An instant inside a sentence: the clock alone today, else the day in front of it.
fn day(state: &State, at: EpochMs) -> String {
    let words = short_date(state.now, at, state.local_offset);
    if let Some(time) = words.strip_prefix("Tomorrow ") {
        return format!("tomorrow {time}");
    }
    // Seen from the instant itself, now is tomorrow exactly when the instant was yesterday.
    if short_date(at, state.now, state.local_offset).starts_with("Tomorrow ") {
        return format!("yesterday {}", short_date(at, at, state.local_offset));
    }
    words
}

// ───────────────────────────────────────────────────────────────────
// 6. WHAT A BOT THINKS AND SAYS
// ───────────────────────────────────────────────────────────────────

/// The last sentence of a thought, since that says what the bot does next. A heading and code are
/// skipped, and no Markdown sign is left in it.
pub fn thought_words(text: &str) -> String {
    let lines = render(text, NO_WRAP);
    let mut paragraphs: Vec<String> = Vec::new();
    let mut goes_on = false;
    for line in &lines {
        let words = words_of(line);
        if words.is_empty() || line.code.is_some() || is_heading(line) {
            goes_on = false;
            continue;
        }
        let item = line.segs.iter().any(|seg| is_sign(seg.mark));
        match paragraphs.last_mut().filter(|_| goes_on && !item) {
            Some(paragraph) => {
                paragraph.push(' ');
                paragraph.push_str(&words);
            }
            None => paragraphs.push(words),
        }
        goes_on = true;
    }
    match paragraphs.pop() {
        Some(paragraph) => last_sentence(&paragraph).to_string(),
        // A thought of headings alone still says something.
        None => spoken_words(text),
    }
}

/// The first line of speech that has words, without a Markdown sign.
pub fn spoken_words(text: &str) -> String {
    let lines = render(text, NO_WRAP);
    let mut words = lines.iter().map(words_of);
    words.find(|words| !words.is_empty()).unwrap_or_default()
}

fn words_of(line: &MdLine) -> String {
    let segs = line.segs.iter().filter(|seg| !is_sign(seg.mark));
    let words: String = segs.map(|seg| seg.text.as_str()).collect();
    printable(words.trim())
}

/// Whether a run is a sign in front of a line rather than its words.
fn is_sign(mark: Mark) -> bool {
    matches!(
        mark,
        Mark::Bullet | Mark::QuoteBar | Mark::Rule | Mark::TaskDone | Mark::TaskOpen
    )
}

/// Whether a whole line is a heading. Some models write one as a line in bold.
fn is_heading(line: &MdLine) -> bool {
    line.segs
        .iter()
        .filter(|seg| !seg.text.trim().is_empty())
        .all(|seg| matches!(seg.mark, Mark::Heading | Mark::Bold))
}

fn last_sentence(text: &str) -> &str {
    let mut start = 0;
    let mut ended = false;
    let mut chars = text.char_indices().peekable();
    while let Some((_, c)) = chars.next() {
        let Some((at, next)) = chars.peek().copied() else {
            break;
        };
        if c.is_whitespace() {
            // A small letter after the stop goes on with the sentence, as after `e.g.`.
            if ended && !next.is_lowercase() && !next.is_whitespace() {
                start = at;
            }
            ended &= next.is_whitespace();
        } else {
            ended = matches!(c, '.' | '!' | '?');
        }
    }
    text[start..].trim()
}

// ───────────────────────────────────────────────────────────────────
// 7. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    fn words(rows: &[TalkRow]) -> Vec<String> {
        let text = |row: &TalkRow| row.pieces.iter().map(|piece| piece.text.as_str()).collect();
        rows.iter().map(text).collect()
    }

    fn showing(args: serde_json::Value) -> ItemEntry {
        let mut item = ItemEntry::default();
        item.facts.args = Some(args);
        item
    }

    /// The last sentence says what comes next. A heading and a Markdown sign never stand in it, and
    /// a stop inside a sentence does not end it.
    #[test]
    fn a_thought_gives_its_last_sentence() {
        for (text, last) in [
            (
                "**Reading the form**\n\nIt fails. I check **how** it fails.",
                "I check how it fails.",
            ),
            (
                "Look at files, e.g. the form.",
                "Look at files, e.g. the form.",
            ),
            ("**Reading the form**", "Reading the form"),
            ("", ""),
        ] {
            assert_eq!(thought_words(text), last, "{text:?}");
        }
        assert_eq!(
            spoken_words("\n\n**Done.** All pass.\nMore."),
            "Done. All pass."
        );
    }

    /// The talk says how much was shown, and the whole talk shows it all with its line numbers.
    #[test]
    fn what_was_shown_folds_in_the_talk_and_stands_whole_in_the_viewer() {
        let command = showing(serde_json::json!({"command": "a\nb"}));
        assert_eq!(
            words(&shown_rows(&command, 7, 40, false)),
            ["Command  2 lines"]
        );
        assert_eq!(
            words(&shown_rows(&command, 7, 40, true)),
            [" 1  a", " 2  b"]
        );
        let plan = showing(serde_json::json!({"plan": ["read", "write"]}));
        assert_eq!(words(&shown_rows(&plan, 7, 40, false)), ["Plan  2 steps"]);
        let fields = showing(serde_json::json!({"env": "ci", "force": true, "note": "x"}));
        let folded = words(&shown_rows(&fields, 7, 60, false));
        assert_eq!(folded, ["env  ci and 2 more"]);
        assert_eq!(words(&shown_rows(&fields, 7, 60, true)).len(), 3);
    }
}
