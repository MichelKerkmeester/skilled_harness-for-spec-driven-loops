// ───────────────────────────────────────────────────────────────────
// MODULE: Payload Model
// ───────────────────────────────────────────────────────────────────

//! The four payload shapes and the chat transcript.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::BTreeMap;

use serde::{Deserialize, Deserializer, Serialize};

use crate::ids::{BotId, EpochMs, ItemId};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// The `status --json` payload.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StatusPayload {
    /// The payload contract major.
    #[serde(default = "contract_one")]
    pub version: u32,
    /// When the index was built.
    #[serde(default)]
    pub built_at: Option<String>,
    /// When the index was last updated, the field the header ages.
    #[serde(default)]
    pub updated_at: Option<String>,
    /// Whether the index is stale.
    #[serde(default)]
    pub stale: bool,
    /// One row per bot.
    pub rows: Vec<StatusRow>,
    /// Each configured channel's listener, up since its lease start or down. Absent in an older payload.
    #[serde(default)]
    pub listeners: Vec<ListenerRow>,
    /// The checkout the read was made from, its identity and the bots it defines. Absent in an
    /// older payload, which leaves the screen to learn its identity from a bot row's path.
    #[serde(default)]
    pub checkout: Option<CheckoutScope>,
}

/// The checkout a status read was made from.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct CheckoutScope {
    /// The checkout's identity, absent while it has none.
    pub identity: Option<String>,
    /// The ids of the bots the checkout defines.
    pub bots: Vec<String>,
    /// The defined bot the checkout's identity last chatted with, absent when none is recorded.
    #[serde(rename = "lastBot")]
    pub last_bot: Option<String>,
    /// How many open items wait in each other identity the state root serves, a count and no
    /// question text. Empty in an older payload.
    #[serde(rename = "waitingElsewhere")]
    pub waiting_elsewhere: Vec<WaitingElsewhere>,
    /// The alias of each defined bot that carries one, by bot id. Empty in an older payload.
    pub aliases: BTreeMap<String, String>,
}

/// The count of open items one other identity holds.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct WaitingElsewhere {
    /// The other identity.
    pub identity: String,
    /// How many of its items are open.
    pub waiting: u64,
    /// The folder to open to answer them, absolute. Absent when not known or in an older
    /// payload.
    pub checkout: Option<String>,
}

/// One bot's row in the status payload.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct StatusRow {
    /// The row's kind.
    pub kind: String,
    /// The bot's identity.
    pub identity: String,
    /// The bot's id.
    pub bot_id: String,
    /// The bot's state word.
    pub state: String,
    /// The checkout the bot's job runs against, on a bot row.
    pub path: Option<String>,
    /// The item's id, on a needs-you row.
    pub item_id: Option<String>,
    /// When the item was asked, on a needs-you row.
    pub created_at: Option<String>,
    /// The bot's last run, absent until the bot has dispatched one.
    pub last_run: Option<StatusLastRun>,
    /// The alias the bot's `BOT.md` gives it, absent when it has none or in an older payload.
    pub alias: Option<String>,
    /// Every state word that applies to the bot, the shown `state` first. Empty in an older payload.
    pub flags: Vec<String>,
    /// How the checkout path reads: `present`, `missing` or `unreadable`. Absent with no path and
    /// in an older payload.
    pub path_state: Option<String>,
    /// The path a relinked row moved from, absent when it did not move and in an older payload.
    pub previous_path: Option<String>,
    /// Whether the bot has a schedule installed, absent in an older payload.
    pub installed: Option<bool>,
    /// The launchd jobs installed for the bot, each as launchd reported it. Empty in an older
    /// payload.
    pub launchd: Vec<LaunchdJob>,
    /// Why the installed schedule needs a reinstall, from the installer's check. Empty when it
    /// needs none and in an older payload.
    pub reinstall: Vec<String>,
    /// The command that repairs a stale schedule, for the operator to run. The screen only shows
    /// it. Absent when nothing needs repair and in an older payload.
    pub fix: Option<String>,
    /// The open item that holds the bot, absent when nothing does and in an older payload.
    pub held_by: Option<String>,
    /// Whether an answer waits for its run. False in an older payload.
    pub resume_pending: bool,
}

/// One launchd job of a bot, as the status read reports it.
///
/// The job's run count and last exit code can be a number or the word `unknown`, and no screen
/// reads them, so they are left unparsed rather than given a type that one of the two would break.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct LaunchdJob {
    /// The job's launchd label.
    pub label: String,
    /// `loaded`, `not-loaded`, or `unknown` when launchd could not be read.
    pub presence: String,
    /// The job's own state line, such as `running` or `not running`.
    pub state: String,
}

/// The last run a bot recorded, as the sidebar line reads it.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct StatusLastRun {
    /// The run's id, which sorts by the time the run started. Absent in an older payload.
    pub run_id: Option<String>,
    /// When the run was dispatched.
    pub dispatched_at: Option<String>,
    /// Why the run ended.
    pub exit_reason: Option<String>,
    /// The class of that reason, absent on a run that ended without one.
    pub exit_class: Option<String>,
}

/// One configured channel's listener in the status payload.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct ListenerRow {
    /// The identity the listener serves.
    pub identity: String,
    /// The channel it listens on.
    pub channel: String,
    /// `up`, `degraded`, `credential-rejected`, `halted` or `down`.
    pub state: String,
    /// When the live listener took its lease, absent while down.
    pub since: Option<String>,
}

/// The `activity --json` payload.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityPayload {
    /// The payload contract major.
    #[serde(default = "contract_one")]
    pub version: u32,
    /// The groups the pane draws in order.
    pub groups: Vec<ActivityGroup>,
}

/// One group of activity rows.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct ActivityGroup {
    /// The group's id.
    pub id: String,
    /// The group's heading.
    pub title: String,
    /// The rows the group holds.
    pub rows: Vec<ActivityRow>,
}

/// One activity row.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct ActivityRow {
    /// The bot's id.
    pub bot_id: String,
    /// The bot's identity.
    pub identity: String,
    /// The row's state.
    pub state: RunState,
    /// The row's timestamp.
    pub at: String,
    /// Who or what started the run.
    pub actor: Option<String>,
    /// The run's id, absent on a scheduled or recurring row.
    pub run_id: Option<String>,
    /// The start's summary phrase on a recurring row.
    pub schedule: Option<String>,
    /// Why a failed or stopped row ended where it did, in a few words. Absent in an older payload,
    /// which leaves the row on its one line.
    pub reason: Option<String>,
    /// What the reason rests on, such as the exit class or the refusal's cause. Absent in an older
    /// payload.
    pub detail: Option<String>,
    /// What a live run is doing, read from its output log. Absent on every row but a working one,
    /// and in an older payload.
    pub progress: Option<RunProgress>,
}

/// How far a live run has got: what it has written and when, never its text, and the step it is on.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct RunProgress {
    /// Bytes the run has written to its output log so far.
    pub output_bytes: u64,
    /// When the log last grew, absent before the run wrote anything.
    pub last_output_at: Option<String>,
    /// The type word of the last event the run printed, absent for plain text.
    pub last_event: Option<String>,
    /// The step the run is on, absent while none is known and in an older payload.
    pub step: Option<RunStep>,
}

/// The step a live run is on: its newest running tool, else the newest thing it did.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct RunStep {
    /// The tool's kind, or `thinking` or `say`.
    pub kind: String,
    /// The command, the path or the query, the word `Thinking` or the first line said.
    pub title: String,
    /// When the step began.
    pub since: String,
    /// False once the step has ended. Absent in an older payload, which cannot say.
    pub running: Option<bool>,
}

/// The `inbox --json` payload.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InboxPayload {
    /// The payload contract major.
    #[serde(default = "contract_one")]
    pub version: u32,
    /// The items the pane draws in order.
    pub items: Vec<InboxItem>,
}

/// One inbox item.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct InboxItem {
    /// The item's id, the selection key and the answer target.
    pub id: ItemId,
    /// The bot's id.
    pub bot_id: String,
    /// The item's kind, absent when the payload names none, which the pane draws as a decision.
    pub kind: Option<String>,
    /// The question the item asks.
    pub question: String,
    /// The item's state.
    pub state: ItemState,
    /// The item's timestamp.
    pub at: String,
    /// The choices the item offers, empty for a decision.
    #[serde(deserialize_with = "null_as_empty")]
    pub options: Vec<String>,
    /// When the item stops being answerable.
    pub expires_at: String,
    /// The answer, once someone gave one. Absent on an open or expired item and in an older payload.
    pub answer: Option<Answer>,
    /// Why a withdrawn item can no longer be answered, absent on every other item.
    pub withdrawn_cause: Option<String>,
    /// What the question asks and shows, and what a card may offer for it.
    #[serde(flatten)]
    pub facts: QuestionFacts,
    /// Every question the item asks, present only on a batch row. Empty on a single-question row
    /// and in an older payload, where the top-level fields carry the one question.
    #[serde(default)]
    pub questions: Vec<PayloadQuestion>,
}

/// One question of a batch row, with the facts of that question alone.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct PayloadQuestion {
    /// The question id, `q1` to `q8` in the order the bot printed them.
    pub id: String,
    /// The question as the bot asked it.
    pub text: String,
    /// Whether an answer is required. Absent reads as required, as version 1 writes it true.
    #[serde(default = "required_true")]
    pub required: bool,
    /// The choices the question offers, absent or null for typed words and for an approval.
    pub options: Option<Vec<PayloadOption>>,
    /// What the question asks for, beside the same word in its facts.
    pub asks: Option<String>,
    /// What the runtime says about this question alone. Absent on an older payload.
    pub facts: Option<QuestionFacts>,
}

/// One choice of a batch question, with what it means.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct PayloadOption {
    /// The label the answer sends back.
    pub label: String,
    /// What the choice means, one line to read under it. Null when it has none.
    pub description: Option<String>,
}

/// The answer to one question of a batch.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct PayloadAnswer {
    /// The id of the question answered.
    pub question_id: String,
    /// The words of the answer. For a chosen reply this is the label itself.
    pub text: String,
    /// The exact labels chosen, at most one.
    pub selected: Vec<String>,
    /// A note beside the answer, never part of its text. Null when there is none.
    pub note: Option<String>,
    /// The scope, set by an approval question alone.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub scope: Option<String>,
}

/// The answer an answered item carries.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Answer {
    /// What was answered, untrusted text.
    pub text: String,
    /// When it was answered, ISO 8601 UTC.
    pub answered_at: String,
    /// Who answered, absent when the record names no one.
    pub by: Option<String>,
    /// What the answer granted: once, deny or always. Absent in an older record.
    pub scope: Option<String>,
    /// The standing grant that gave the answer, absent when a person typed it.
    pub grant_id: Option<String>,
    /// Where the answer came from: `terminal` or `channel:<name>`.
    pub surface: Option<String>,
    /// One entry per question of an answered batch, in question order. Empty on every other
    /// answer and in an older payload.
    #[serde(default)]
    pub answers: Vec<PayloadAnswer>,
}

/// What the runtime says about one question beside its words.
///
/// Every field is absent from an older runtime, and an absent field never opens a yes or a
/// permission. The words the runtime sends stay text here, so a word this build does not know is
/// kept rather than failing the whole read.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct QuestionFacts {
    /// `approval` or `answer`.
    pub asks: Option<String>,
    /// The question without its `Arguments:` line.
    pub asked: Option<String>,
    /// Whether a plain question can be answered with yes or no.
    pub yes_no: Option<bool>,
    /// What the question shows: a command, a plan or fields.
    pub args: Option<serde_json::Value>,
    /// Whether a stored secret was taken out of the action.
    pub masked: Option<bool>,
    /// The kinds the runtime found in the command, absent without a command.
    pub command_kinds: Option<Vec<String>>,
    /// The kind for the title, absent when the title names none.
    pub kind_shown: Option<String>,
    /// How the command and the question differ.
    pub clash: Option<Clash>,
    /// Where the action would run.
    #[serde(rename = "where")]
    pub runs_in: Option<Whereabouts>,
    /// What a permission would cover.
    pub standing: Option<StandingOffer>,
    /// Which notice card this is.
    pub notice: Option<String>,
    /// The settings a run changed, on a `config-changed` notice.
    pub changed_keys: Option<Vec<ChangedKey>>,
    /// Why an earlier permission did not answer.
    pub asked_again: Option<String>,
    /// When that permission ended, with `expired` only.
    pub asked_again_at: Option<String>,
    /// The memory, skill or test that is proposed.
    pub proposal: Option<Proposal>,
    /// Where an answered question was answered from.
    pub surface: Option<String>,
}

/// The question as the bot asked it, without the arguments line an approval wrote behind it.
///
/// The runtime sends `facts.asked` beside the raw question on a new enough payload. An older
/// payload carries only the raw question, which can hold a `\nArguments: ...` line the runtime
/// appended; the words before that line are what the bot asked. A question that names
/// "Arguments" inside its own sentence, with no line break before the word, stays whole.
pub fn asked_text<'a>(facts: &'a QuestionFacts, question: &'a str) -> &'a str {
    if let Some(asked) = facts.asked.as_deref() {
        return asked;
    }
    for marker in ["\nArguments: ", "\nArguments (first "] {
        if let Some(at) = question.find(marker) {
            return &question[..at];
        }
    }
    question
}

/// How the command and the question differ.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default)]
pub struct Clash {
    /// `other`, `also`, `unsaid` or `not-shown`.
    pub row: String,
    /// The kind of the command.
    pub command: Option<String>,
    /// The kind of the question.
    pub question: Option<String>,
}

/// Where an action would run.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default)]
pub struct Whereabouts {
    /// `checkout` or `copy`.
    pub kind: String,
    /// The folder, with `~` for the home folder.
    pub path: String,
    /// The branch, absent when not known.
    pub branch: Option<String>,
}

/// What a card may offer beside yes and no.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct StandingOffer {
    /// Whether this question can get a permission.
    pub offer: bool,
    /// The kind the permission would be for.
    pub kind: Option<String>,
    /// `action` or `place`.
    pub covers: Option<String>,
    /// The one place it covers, with `place`.
    pub target: Option<GrantTarget>,
    /// The longest end the runtime takes, in hours.
    pub max_hours: Option<u32>,
    /// Why there is no offer.
    pub because: Option<String>,
}

/// The one place a permission covers.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default)]
pub struct GrantTarget {
    /// `recipient`, `channel` or `domain`.
    #[serde(rename = "type")]
    pub place: String,
    /// The place itself.
    pub value: String,
}

/// One setting a run changed.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default)]
pub struct ChangedKey {
    /// The setting's name.
    pub key: String,
    /// The old value, absent when not known.
    pub before: Option<String>,
    /// The new value.
    pub after: String,
}

/// A memory, skill or test a bot proposes.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Proposal {
    /// The bot that proposes it.
    pub bot: String,
    /// The kind of memory.
    #[serde(rename = "type")]
    pub memory_type: Option<String>,
    /// The fact to remember.
    pub fact: Option<String>,
    /// The name of the skill or the test.
    pub name: Option<String>,
    /// Where it would be installed.
    pub path: Option<String>,
    /// The bytes of the draft as text.
    pub body: Option<String>,
    /// What a run of the test must produce.
    pub expected: Option<Expected>,
    /// Whether the draft still holds the line the runtime wrote.
    pub placeholder: Option<bool>,
    /// The draft file.
    pub draft_path: Option<String>,
    /// The digest of the draft's bytes, which the answer carries back.
    pub draft_digest: Option<String>,
}

/// How a run of a proposed test must end.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Expected {
    /// The outcome of the run.
    pub outcome: String,
    /// The texts its answer must hold.
    pub answer_contains: Vec<String>,
}

/// The `routines --json` payload.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RoutinesPayload {
    /// The payload contract major.
    #[serde(default = "contract_one")]
    pub version: u32,
    /// The routines the pane draws in order.
    pub routines: Vec<Routine>,
}

/// One routine, drawn as a sentence.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Routine {
    /// The routine's bot id, the selection key.
    pub bot_id: BotId,
    /// What the routine does, in one phrase.
    pub what: String,
    /// The starts that trigger it.
    pub starts: Vec<Start>,
    /// What it does once started.
    pub does: String,
    /// The condition that stops it.
    pub until: Option<String>,
    /// When the stop condition was met.
    pub until_met_at: Option<String>,
    /// How many runs in a row have failed.
    pub failure_streak: u32,
    /// When the routine next fires.
    pub next_fire_at: Option<String>,
    /// The routine's last run.
    pub last_run: Option<LastRun>,
    /// The routine's last fire, with how late it was.
    pub last_fire: Option<LastFire>,
    /// The slots the routine missed.
    pub missed: Option<Missed>,
    /// The switch's state word.
    pub switch: String,
}

/// The last run a routine recorded.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct LastRun {
    /// The run's id.
    pub run_id: String,
    /// When the run happened.
    pub at: String,
    /// The run's outcome word.
    pub outcome: String,
    /// Why a failed or stopped run ended, in a few words. Absent in an older payload.
    pub reason: Option<String>,
}

/// The last fire a routine recorded.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct LastFire {
    /// The instant the slot was scheduled for, absent when the routine has no schedule.
    pub scheduled_at: Option<String>,
    /// The instant the routine fired.
    pub fired_at: String,
    /// How many seconds late the fire was.
    pub lateness_seconds: Option<u64>,
    /// The lateness class word, such as on-time or catch-up.
    pub lateness_class: Option<String>,
}

/// The slots a routine missed.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Missed {
    /// How many slots were missed.
    pub count: u32,
    /// The first missed slot.
    pub first: Option<String>,
    /// The last missed slot.
    pub last: Option<String>,
}

/// One start that triggers a routine.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Start {
    /// The start's kind.
    pub kind: String,
    /// The start's expression, when it has one.
    pub expression: Option<String>,
    /// The start's name, when it has one.
    pub name: Option<String>,
    /// The start's summary phrase.
    pub summary: Option<String>,
}

/// The `chat --transcript --json` payload, one conversation's messages in file order.
///
/// The messages key is required, so a payload that omits it is an error rather than an empty
/// conversation the pane would draw as a real one.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Transcript {
    /// The payload contract major.
    #[serde(default = "contract_one")]
    pub version: u32,
    /// The conversation the messages belong to, which is the chosen bot's id.
    #[serde(default)]
    pub conversation_id: String,
    /// The messages, oldest first.
    pub messages: Vec<Message>,
}

/// One bot's conversations, as `chat --list --json` prints them.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct ConversationList {
    /// The payload contract major.
    #[serde(default = "contract_one")]
    pub version: u32,
    /// The bot the conversations belong to.
    pub bot_id: String,
    /// The bot's alias, absent when it has none or in an older payload.
    pub alias: Option<String>,
    /// The conversations, newest first.
    pub conversations: Vec<ConversationSummary>,
}

/// One conversation of a bot: its name, the time of its newest message and its title.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct ConversationSummary {
    /// The conversation's name, which is the id `chat` reads it by.
    pub conversation_id: String,
    /// When the conversation's newest message was appended, ISO 8601 UTC.
    pub last_message_at: String,
    /// The conversation's title as the runtime sent it, untrusted text, absent when it has none.
    pub title: Option<String>,
    /// Where the title came from, `operator` or `auto`, absent when there is no title.
    pub title_source: Option<String>,
}

/// One message of a conversation.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Message {
    /// The message's id.
    pub id: String,
    /// The addressed bot on a human message, the replying bot on a bot message.
    pub bot_id: String,
    /// Who wrote the message.
    pub role: Role,
    /// The message text, which may hold line feeds.
    pub text: String,
    /// When the message was appended, ISO 8601 UTC.
    pub at: String,
    /// The run that wrote a bot message, absent on a human message.
    pub run_id: Option<String>,
    /// The human's actor name, or the literal `bot` on a bot message.
    pub by: String,
}

/// The `list --json` payload: every bot of the checkout once, in its most urgent group.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BoardPayload {
    /// The payload contract major.
    #[serde(default = "contract_one")]
    pub version: u32,
    /// The checkout's identity, absent while the checkout has none.
    #[serde(default)]
    pub identity: Option<String>,
    /// One row per bot, grouped most urgent first.
    pub rows: Vec<BoardRow>,
}

/// One bot on the board.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct BoardRow {
    /// The bot's id.
    pub id: String,
    /// The group word: needs_you, failed, working, scheduled, done or idle.
    pub group: String,
    /// How many of the bot's questions are open.
    pub open_items: u32,
    /// The bot's schedule in words, absent when it has none.
    pub schedule: Option<String>,
    /// The next fire, absent when nothing is due.
    pub next_fire_at: Option<String>,
    /// The newest finished run, absent before the bot first finished one.
    pub last_run: Option<BoardLastRun>,
}

/// The newest finished run of a board row.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct BoardLastRun {
    /// The run's id, absent when the row names none.
    pub run_id: Option<String>,
    /// When the run was dispatched.
    pub at: String,
    /// How it ended: done, failed or stopped.
    pub state: String,
    /// Why it ended there, absent when the state says it all.
    pub reason: Option<String>,
}

/// The `show <bot> --json` payload: one bot's timeline, schedule first, then oldest first.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TimelinePayload {
    /// The payload contract major.
    #[serde(default = "contract_one")]
    pub version: u32,
    /// The bot the timeline belongs to.
    #[serde(default)]
    pub bot_id: String,
    /// Whether the transcript read: `ok` or `error`.
    #[serde(default)]
    pub transcript: String,
    /// Whether the runs read: `ok` or `error`.
    #[serde(default)]
    pub runs: String,
    /// Whether the questions read: `ok` or `error`.
    #[serde(default)]
    pub items: String,
    /// True when older runs were left out to keep the newest ones.
    #[serde(default)]
    pub truncated: bool,
    /// The entries in the order the page draws them.
    pub entries: Vec<TimelineEntry>,
}

/// One timeline entry, told apart by its `kind` key.
// A page holds few entries, so the room a small one wastes costs less than a pointer on each question.
#[allow(clippy::large_enum_variant)]
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum TimelineEntry {
    /// The schedule line.
    Schedule(ScheduleEntry),
    /// One conversation message.
    Message(MessageEntry),
    /// One run.
    Run(RunEntry),
    /// One question.
    Item(ItemEntry),
    /// A kind this build does not know, skipped rather than failing the whole page.
    #[serde(other)]
    Unknown,
}

/// The schedule line of a timeline.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct ScheduleEntry {
    /// What starts the bot, in words, absent when it cannot be said.
    pub summary: Option<String>,
    /// The next fire, absent when nothing is due.
    pub next_fire_at: Option<String>,
}

/// One conversation message on a timeline.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct MessageEntry {
    /// The message's id.
    pub id: String,
    /// When it was appended.
    pub at: String,
    /// Who wrote it.
    pub role: Role,
    /// The human's actor name, or the literal `bot`.
    pub by: String,
    /// The message text, which may hold line feeds.
    pub text: String,
    /// The run that wrote a bot message.
    pub run_id: Option<String>,
}

/// One run on a timeline.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct RunEntry {
    /// When the run was dispatched, queued or is due.
    pub at: String,
    /// The run's id, absent on a queued run.
    pub run_id: Option<String>,
    /// The run's state word: working, queued, done, failed or stopped.
    pub state: String,
    /// What dispatched the run, independent of the actor it ran as.
    pub trigger: Option<String>,
    /// Elapsed time from dispatch to the terminal record, when both times are known.
    pub duration_ms: Option<u64>,
    /// Who or what started the run.
    pub actor: Option<String>,
    /// Why the run ended where it did.
    pub reason: Option<String>,
    /// What the reason rests on.
    pub detail: Option<String>,
    /// What a live run is doing.
    pub progress: Option<RunProgress>,
}

/// One question on a timeline.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct ItemEntry {
    /// The item's id, the answer target.
    pub id: ItemId,
    /// When the bot asked.
    pub at: String,
    /// The item's kind, absent for a decision.
    pub item_kind: Option<String>,
    /// The question.
    pub question: String,
    /// The item's state.
    pub state: ItemState,
    /// The choices the item offers, empty for a decision.
    #[serde(deserialize_with = "null_as_empty")]
    pub options: Vec<String>,
    /// When the item stops being answerable.
    pub expires_at: String,
    /// The answer, once someone gave one.
    pub answer: Option<Answer>,
    /// Why a withdrawn item can no longer be answered, absent on every other item.
    pub withdrawn_cause: Option<String>,
    /// What the question asks and shows, and what a card may offer for it.
    #[serde(flatten)]
    pub facts: QuestionFacts,
    /// Every question the item asks, present only on a batch row, as on an inbox item.
    #[serde(default)]
    pub questions: Vec<PayloadQuestion>,
}

/// The `grants list --json` payload: every standing grant still live in this checkout.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GrantsPayload {
    /// The payload contract major.
    #[serde(default = "contract_one")]
    pub version: u32,
    /// The live grants, in the order the CLI lists them.
    pub grants: Vec<StandingGrant>,
}

/// One standing grant: an `always` answer that lets a bot act without asking until it expires.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct StandingGrant {
    /// The grant's id, the revoke target.
    pub grant_id: String,
    /// The bot the grant lets act.
    pub bot_id: String,
    /// What the bot may do without asking.
    pub kind: String,
    /// Who answered `always`.
    pub granted_by: String,
    /// When the grant was given, ISO 8601 UTC.
    pub granted_at: String,
    /// When the grant stops, ISO 8601 UTC.
    pub expires_at: String,
    /// `action` or `place`, absent on the pass for every question.
    pub covers: Option<String>,
    /// The action it covers, with `action`.
    pub action: Option<String>,
    /// The place it covers, with `place`.
    pub target: Option<GrantTarget>,
    /// The question that gave it.
    pub item_id: Option<String>,
    /// The words of that question while the item is still there.
    pub question: Option<String>,
    /// How many questions it has answered.
    pub uses: Option<u32>,
    /// How many it may answer.
    pub max_uses: Option<u32>,
    /// When it last answered one.
    pub last_used_at: Option<String>,
    /// The run whose question it last answered.
    pub last_run_id: Option<String>,
    /// `active` or `ended`, absent from a list that names live permissions only.
    pub state: Option<String>,
    /// Why it ended.
    pub ended_because: Option<String>,
}

/// The `runs show <run-id> --json` payload: one run's record, read back.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunShowPayload {
    /// The payload contract major.
    #[serde(default = "contract_one")]
    pub version: u32,
    /// The run.
    pub run: RunDetail,
}

/// One run's detail: why it ended, when it ran and the steps it left a trace of.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct RunDetail {
    /// The run's id.
    pub run_id: String,
    /// The bot that ran.
    pub bot_id: String,
    /// What started the run, such as `schedule` or `chat`.
    pub source: String,
    /// When the run was dispatched, ISO 8601 UTC.
    pub dispatched_at: String,
    /// How the run ended.
    pub exit: RunExit,
    /// How long the run took in minutes, absent when nothing was measured.
    pub duration_minutes: Option<f64>,
    /// What the run cost in US dollars, absent when nothing was measured.
    pub cost_usd: Option<f64>,
    /// The run asked for no update to be sent.
    pub no_update: bool,
    /// Each delivery the run attempted.
    pub delivery: Vec<RunDelivery>,
    /// The folder the run's evidence is in.
    pub run_folder: String,
    /// The tree the run kept, absent when it kept none.
    pub worktree: Option<KeptTree>,
    /// The run's final answer, absent when it left none.
    pub answer: Option<String>,
    /// The runs done and failed under the approval now in force, absent when no approval reads.
    pub since_approval: Option<SinceApproval>,
    /// The injection rules the request's text tripped, audit only.
    pub injection_warnings: Vec<InjectionWarning>,
    /// The files the run changed, absent when it was not asked to measure them.
    pub change: Option<RunChange>,
}

/// The runs of a bot completed and failed under the approval now in force.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct SinceApproval {
    /// When the approval now in force was recorded, ISO 8601 UTC.
    pub approved_at: String,
    /// The runs grouped done under this approval.
    pub done: u64,
    /// The runs grouped failed under this approval.
    pub failed: u64,
}

/// How a run ended.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct RunExit {
    /// The exit reason word, such as `completed` or `timeout`.
    pub reason: String,
    /// The failure class, absent on a clean end.
    pub class: Option<String>,
    /// What the reason rests on.
    pub detail: Option<String>,
    /// The refusal that ended the run, absent when none did.
    pub refusal: Option<String>,
}

/// One delivery a run attempted.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct RunDelivery {
    /// The channel, such as `telegram`.
    pub channel: String,
    /// Where on the channel.
    pub target: String,
    /// Whether it went out.
    pub state: String,
    /// What the channel said back, absent when it said nothing.
    pub evidence: Option<String>,
}

/// The measured change of a run.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default)]
pub struct RunChange {
    /// `read`, `too-large`, `failed` or `not-measured`.
    pub state: String,
    /// The changed files, the ones that stand on top first.
    pub files: Vec<ChangedFile>,
    /// The counts per folder, only when there are too many files to name.
    pub folders: Vec<ChangedFolder>,
    /// The lines that came, absent when a file has no number.
    pub added: Option<u64>,
    /// The lines that went, absent when a file has no number.
    pub removed: Option<u64>,
}

/// One changed file.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct ChangedFile {
    /// The path from the root of the tree.
    pub path: String,
    /// `new`, `changed`, `deleted`, `mode` or `link`.
    pub status: String,
    /// Where a link points.
    pub link_to: Option<String>,
    /// Whether it stands above the others whatever its size.
    pub top: bool,
    /// The lines that came, absent for a binary or too large file.
    pub added: Option<u64>,
    /// The lines that went, absent for a binary or too large file.
    pub removed: Option<u64>,
    /// The hunks of the change.
    pub patch: Option<String>,
    /// What a limit left out of the patch.
    pub cut: Option<StepCut>,
}

/// The changes under one top folder.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default)]
pub struct ChangedFolder {
    /// The folder.
    pub path: String,
    /// How many files are new.
    pub new: u64,
    /// How many files changed.
    pub changed: u64,
    /// How many files are gone.
    pub deleted: u64,
}

/// A tree a run kept rather than removed.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct KeptTree {
    /// The tree's folder.
    pub path: String,
    /// The branch it has out, absent when none.
    pub branch: Option<String>,
    /// Why it was kept.
    pub kept_reason: Option<String>,
    /// What changed in it, as `git diff --shortstat` says.
    pub diff_stat: Option<String>,
}

/// One injection rule a run's request tripped.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct InjectionWarning {
    /// The rule's name.
    pub rule: String,
    /// How serious the rule is.
    pub severity: String,
}

/// The newest version of the steps format this build reads.
pub const STEPS_VERSION: u32 = 1;

/// One line `show --follow --jsonl` prints: one record of what a run did.
///
/// The fields of every record type stand in one struct and each one may be absent, so a later
/// record under the same id can be told apart from one that empties a field. A field or a type this
/// build does not know is ignored.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct StepRecord {
    /// The version of the steps format.
    pub v: u32,
    /// The record's number in its run, counted from 1.
    pub seq: u64,
    /// When the record was written, as ISO 8601 text in UTC.
    pub at: String,
    /// The record's type word, such as `tool` or `say`.
    #[serde(rename = "type")]
    pub record: String,
    /// The id a later record of the same type carries when it updates this one.
    pub id: Option<String>,
    /// The id of the step this one ran under.
    pub parent: Option<String>,
    /// The run a `run` record opens.
    pub run_id: Option<String>,
    /// The runtime that works, such as `cli-codex`.
    pub runtime: Option<String>,
    /// Where the steps were read from, a word for people.
    pub source: Option<String>,
    /// The model the run asked for.
    pub model: Option<String>,
    /// What this runtime shares of its work.
    pub shares: Option<StepShares>,
    /// The words of a `task`, `thinking`, `say` or `note` record.
    pub text: Option<String>,
    /// The new letters of a `thinking` or `say` record that still grows, or the new output lines of
    /// a `tool` at work. The finished one brings the whole `text` or `output` instead.
    pub add: Option<String>,
    /// What a `thinking` record holds: `text`, `summary` or `withheld`.
    pub form: Option<String>,
    /// Whether a `say` record is the run's final answer.
    #[serde(rename = "final")]
    pub is_final: Option<bool>,
    /// What a tool does: `command`, `read`, `edit`, `search`, `web`, `mcp`, `agent` or `other`.
    pub kind: Option<String>,
    /// The tool's own name.
    pub name: Option<String>,
    /// The command, path or query on one line.
    pub title: Option<String>,
    /// How far a tool is: `running`, `ok`, `failed`, `denied` or `ended`.
    pub state: Option<String>,
    /// Why a tool was denied or has no result, or what a `gap` record misses.
    pub why: Option<String>,
    /// The exit code of a command.
    pub exit: Option<i64>,
    /// How long a tool took, in milliseconds.
    #[serde(deserialize_with = "whole_number")]
    pub ms: Option<u64>,
    /// What a tool printed.
    pub output: Option<String>,
    /// What was cut out of the text or the output.
    pub cut: Option<StepCut>,
    /// The files an edit changed.
    pub files: Option<Vec<StepFile>>,
    /// The whole plan, in order.
    pub items: Option<Vec<PlanItem>>,
    /// The tokens a `usage` record counts in.
    #[serde(rename = "in", deserialize_with = "whole_number")]
    pub tokens_in: Option<u64>,
    /// The tokens a `usage` record counts out.
    #[serde(rename = "out", deserialize_with = "whole_number")]
    pub tokens_out: Option<u64>,
    /// The tokens a `usage` record counts for thinking.
    #[serde(deserialize_with = "whole_number")]
    pub thinking_tokens: Option<u64>,
    /// What a `usage` record cost, in US dollars.
    pub cost_usd: Option<f64>,
    /// What a `usage` record covers: `step` or `run`.
    pub scope: Option<String>,
    /// How serious a `note` record is: `info`, `warn` or `error`.
    pub level: Option<String>,
    /// How many lines a `gap` record stands for.
    #[serde(deserialize_with = "whole_number")]
    pub count: Option<u64>,
    /// How the run ended: `completed`, `awaiting-decision`, `refused` or `failed`.
    pub outcome: Option<String>,
    /// Why the run was refused or failed.
    pub reason: Option<String>,
}

/// What one runtime shares of its work, so the screen can say what it cannot show.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct StepShares {
    /// How it shares its thinking: `text`, `summary`, `none` or `unknown`.
    pub thinking: String,
    /// Whether it reports a tool when it starts, absent when the record does not say.
    pub tool_start: Option<bool>,
    /// How it shares an edit: `patch`, `text`, `paths` or `none`.
    pub diff: String,
    /// When it names a cost: `step`, `end` or `none`.
    pub cost: String,
}

/// One file an edit changed.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct StepFile {
    /// The file's path.
    pub path: String,
    /// What happened to it: `add`, `update` or `delete`.
    pub change: String,
    /// The change as a patch, absent when the runtime names paths alone.
    pub patch: Option<String>,
    /// What was cut out of the patch.
    pub cut: Option<StepCut>,
}

/// What was cut out of the middle of a text.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct StepCut {
    /// How many lines stand before the cut.
    pub at: usize,
    /// How many whole lines are gone.
    pub lines: usize,
    /// How many characters are gone.
    pub chars: usize,
    /// Whether the runtime had already cut the output, so how much is gone is not known.
    pub by_cli: bool,
    /// Whether a command at work printed more than its live lines show, so how much is not known.
    pub more: bool,
}

/// One item of a run's plan.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct PlanItem {
    /// The item's words.
    pub text: String,
    /// How far it is: `open`, `now` or `done`.
    pub state: String,
}

/// Who wrote a message.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Role {
    /// A person typed it.
    Human,
    /// A bot run replied with it.
    Bot,
    /// A role word this build does not know, kept as it arrived.
    Unknown(String),
}

/// A run's state word.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum RunState {
    /// The run is waiting for an answer.
    NeedsYou,
    /// The run is in progress.
    Working,
    /// The run is scheduled and has not started.
    Scheduled,
    /// The run finished.
    Done,
    /// The run was stopped.
    Stopped,
    /// The run failed.
    Failed,
    /// The run repeats on a schedule.
    Recurring,
    /// A state word this build does not know, kept as it arrived.
    Unknown(String),
}

/// An inbox item's state word.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ItemState {
    /// The item is waiting for an answer.
    Open,
    /// The item has been answered.
    Answered,
    /// The item stopped being answerable.
    Expired,
    /// The item can no longer be answered because its bot or approval changed.
    Withdrawn,
    /// A state word this build does not know, kept as it arrived.
    Unknown(String),
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Whether a bot's state word is calm: empty, or one of the words that say nothing beyond the last
/// run. The bots column and the health page both read this one set, so a word that leaves one quiet
/// leaves the other quiet too.
pub fn calm_state_word(word: &str) -> bool {
    word.is_empty() || matches!(word, "ok" | "held" | "never-run" | "completed")
}

/// The contract major an absent `version` key reads as.
pub(crate) fn contract_one() -> u32 {
    1
}

/// Reads an absent `required` key as true, the only value version 1 writes.
fn required_true() -> bool {
    true
}

/// The short name a batch tab carries: the first words of the question.
pub fn tab_name(question: &str) -> String {
    let mut name = String::new();
    for (at, word) in question.split_whitespace().take(3).enumerate() {
        if at > 0 {
            name.push(' ');
        }
        name.push_str(word);
    }
    if name.is_empty() {
        name.push_str("Question");
    }
    name
}

/// Reads a JSON null as an empty list, so a null `options` key parses.
fn null_as_empty<'de, D>(deserializer: D) -> Result<Vec<String>, D::Error>
where
    D: Deserializer<'de>,
{
    let value = Option::<Vec<String>>::deserialize(deserializer)?;
    Ok(value.unwrap_or_default())
}

/// Reads a count that may arrive with a fraction, since a runtime times a tool as it likes and one
/// odd number must not cost the whole record.
fn whole_number<'de, D>(deserializer: D) -> Result<Option<u64>, D::Error>
where
    D: Deserializer<'de>,
{
    let value = Option::<f64>::deserialize(deserializer)?;
    // The cast saturates, so a negative or a huge number stays inside the type.
    Ok(value.map(|value| value.round() as u64))
}

impl Role {
    /// Reads a wire role word, keeping an unknown one as it arrived.
    pub fn from_raw(raw: &str) -> Self {
        match raw {
            "human" => Role::Human,
            "bot" => Role::Bot,
            other => Role::Unknown(other.to_string()),
        }
    }

    /// The wire role word, or the raw text of an unknown one.
    pub fn as_str(&self) -> &str {
        match self {
            Role::Human => "human",
            Role::Bot => "bot",
            Role::Unknown(raw) => raw,
        }
    }
}

impl Default for Role {
    fn default() -> Self {
        Role::Unknown(String::new())
    }
}

impl<'de> Deserialize<'de> for Role {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        let raw = String::deserialize(deserializer)?;
        Ok(Role::from_raw(&raw))
    }
}

impl RunState {
    /// Reads a wire state word, keeping an unknown one as it arrived.
    pub fn from_raw(raw: &str) -> Self {
        match raw {
            "needs_you" => RunState::NeedsYou,
            "working" => RunState::Working,
            "scheduled" => RunState::Scheduled,
            "done" => RunState::Done,
            "stopped" => RunState::Stopped,
            "failed" => RunState::Failed,
            "recurring" => RunState::Recurring,
            other => RunState::Unknown(other.to_string()),
        }
    }

    /// The wire state word, or the raw text of an unknown one.
    pub fn as_str(&self) -> &str {
        match self {
            RunState::NeedsYou => "needs_you",
            RunState::Working => "working",
            RunState::Scheduled => "scheduled",
            RunState::Done => "done",
            RunState::Stopped => "stopped",
            RunState::Failed => "failed",
            RunState::Recurring => "recurring",
            RunState::Unknown(raw) => raw,
        }
    }
}

impl Default for RunState {
    fn default() -> Self {
        RunState::Unknown(String::new())
    }
}

impl<'de> Deserialize<'de> for RunState {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        let raw = String::deserialize(deserializer)?;
        Ok(RunState::from_raw(&raw))
    }
}

impl ItemState {
    /// Reads a wire state word, keeping an unknown one as it arrived.
    pub fn from_raw(raw: &str) -> Self {
        match raw {
            "open" => ItemState::Open,
            "answered" => ItemState::Answered,
            "expired" => ItemState::Expired,
            "withdrawn" => ItemState::Withdrawn,
            other => ItemState::Unknown(other.to_string()),
        }
    }

    /// The wire state word, or the raw text of an unknown one.
    pub fn as_str(&self) -> &str {
        match self {
            ItemState::Open => "open",
            ItemState::Answered => "answered",
            ItemState::Expired => "expired",
            ItemState::Withdrawn => "withdrawn",
            ItemState::Unknown(raw) => raw,
        }
    }
}

impl Default for ItemState {
    fn default() -> Self {
        ItemState::Unknown(String::new())
    }
}

impl<'de> Deserialize<'de> for ItemState {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        let raw = String::deserialize(deserializer)?;
        Ok(ItemState::from_raw(&raw))
    }
}

/// Reads exactly `width` ASCII digits at `start`, or None when any byte is not a digit.
fn digits_at(bytes: &[u8], start: usize, width: usize) -> Option<u32> {
    let end = start.checked_add(width)?;
    let field = bytes.get(start..end)?;
    let mut value = 0u32;
    for byte in field {
        if !byte.is_ascii_digit() {
            return None;
        }
        value = value * 10 + u32::from(byte - b'0');
    }
    Some(value)
}

/// Whether the byte at `index` is `expected`.
fn byte_is(bytes: &[u8], index: usize, expected: u8) -> bool {
    bytes.get(index) == Some(&expected)
}

/// Whether a year is a leap year by the Gregorian rule.
fn is_leap_year(year: u32) -> bool {
    year.is_multiple_of(4) && (!year.is_multiple_of(100) || year.is_multiple_of(400))
}

/// The number of days a month holds, or None when the month is out of range.
fn days_in_month(year: u32, month: u32) -> Option<u32> {
    match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => Some(31),
        4 | 6 | 9 | 11 => Some(30),
        2 => Some(if is_leap_year(year) { 29 } else { 28 }),
        _ => None,
    }
}

/// The day count since 1970-01-01 for a civil date, by the days-from-civil arithmetic.
fn days_from_civil(year: i64, month: i64, day: i64) -> i64 {
    let year = if month <= 2 { year - 1 } else { year };
    let era = (if year >= 0 { year } else { year - 399 }) / 400;
    let year_of_era = year - era * 400;
    let shifted_month = if month > 2 { month - 3 } else { month + 9 };
    let day_of_year = (153 * shifted_month + 2) / 5 + day - 1;
    let day_of_era = year_of_era * 365 + year_of_era / 4 - year_of_era / 100 + day_of_year;
    era * 146_097 + day_of_era - 719_468
}

/// Parses an ISO 8601 UTC timestamp into milliseconds since the epoch.
pub fn parse_utc(text: &str) -> Option<EpochMs> {
    let bytes = text.as_bytes();
    // The shortest accepted shape is `YYYY-MM-DDTHH:MM:SSZ`.
    if bytes.len() < 20 {
        return None;
    }

    let year = digits_at(bytes, 0, 4)?;
    if !byte_is(bytes, 4, b'-') {
        return None;
    }
    let month = digits_at(bytes, 5, 2)?;
    if !byte_is(bytes, 7, b'-') {
        return None;
    }
    let day = digits_at(bytes, 8, 2)?;
    if !byte_is(bytes, 10, b'T') {
        return None;
    }
    let hour = digits_at(bytes, 11, 2)?;
    if !byte_is(bytes, 13, b':') {
        return None;
    }
    let minute = digits_at(bytes, 14, 2)?;
    if !byte_is(bytes, 16, b':') {
        return None;
    }
    let second = digits_at(bytes, 17, 2)?;

    let mut cursor = 19;
    let mut millis = 0i64;
    if byte_is(bytes, cursor, b'.') {
        cursor += 1;
        let start = cursor;
        while bytes.get(cursor).is_some_and(u8::is_ascii_digit) {
            cursor += 1;
        }
        let fraction = bytes.get(start..cursor)?;
        if fraction.is_empty() || fraction.len() > 9 {
            return None;
        }
        // A fraction is truncated to whole milliseconds, so only its first three digits count.
        let mut digits = fraction.iter();
        for _ in 0..3 {
            let digit = digits.next().map_or(0, |byte| i64::from(byte - b'0'));
            millis = millis * 10 + digit;
        }
    }
    if !byte_is(bytes, cursor, b'Z') || cursor + 1 != bytes.len() {
        return None;
    }

    if !(1..=12).contains(&month) {
        return None;
    }
    let month_days = days_in_month(year, month)?;
    if !(1..=month_days).contains(&day) {
        return None;
    }
    if hour > 23 || minute > 59 || second > 59 {
        return None;
    }

    let days = days_from_civil(i64::from(year), i64::from(month), i64::from(day));
    let seconds =
        days * 86_400 + i64::from(hour) * 3_600 + i64::from(minute) * 60 + i64::from(second);
    Some(seconds * 1_000 + millis)
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ids::BotId;

    /// One line of each record type parses into the fields that type carries.
    #[test]
    fn step_record_reads_each_type() {
        let read = |line: &str| -> StepRecord {
            serde_json::from_str(line).unwrap_or_else(|error| panic!("{line}: {error}"))
        };
        let some = |text: &str| Some(text.to_string());

        let run = read(
            r#"{"v":1,"seq":1,"at":"2026-11-25T21:12:04.000Z","type":"run","runId":"r1","runtime":"cli-codex","source":"codex exec --json","model":"m1","shares":{"thinking":"summary","toolStart":true,"diff":"paths","cost":"none"}}"#,
        );
        assert_eq!((run.v, run.seq, run.record.as_str()), (1, 1, "run"));
        assert_eq!(parse_utc(&run.at), Some(1_795_641_124_000));
        assert_eq!((run.run_id, run.model), (some("r1"), some("m1")));
        let shares = run.shares.expect("a run says what it shares");
        assert_eq!(shares.thinking, "summary");
        assert_eq!(shares.tool_start, Some(true));

        let task = read(r#"{"v":1,"seq":2,"type":"task","text":"Fix the form"}"#);
        assert_eq!((task.id, task.text), (None, some("Fix the form")));

        let thinking = read(r#"{"v":1,"seq":3,"type":"thinking","id":"t1","form":"withheld"}"#);
        assert_eq!((thinking.form, thinking.text), (some("withheld"), None));

        let say = read(r#"{"v":1,"seq":4,"type":"say","id":"s1","text":"Done","final":true}"#);
        assert_eq!(say.is_final, Some(true));

        let tool = read(
            r#"{"v":1,"seq":5,"type":"tool","id":"c1","kind":"edit","name":"Edit","title":"a.ts","state":"ok","exit":-1,"ms":12.6,"output":"ok","cut":{"at":2,"lines":9,"chars":300,"byCli":true},"files":[{"path":"a.ts","change":"update","patch":"@@ -1 +1 @@"}],"parent":"p1"}"#,
        );
        assert_eq!((tool.exit, tool.ms), (Some(-1), Some(13)));
        let cut = tool.cut.expect("the output was cut");
        assert_eq!((cut.at, cut.lines, cut.by_cli), (2, 9, true));
        assert_eq!(tool.files.expect("one file").len(), 1);

        let plan = read(
            r#"{"v":1,"seq":6,"type":"plan","id":"plan","items":[{"text":"Read","state":"done"}]}"#,
        );
        assert_eq!(plan.items.expect("one item")[0].state, "done");

        let usage = read(
            r#"{"v":1,"seq":7,"type":"usage","id":"u1","in":10,"out":5,"thinkingTokens":2,"costUsd":0.25,"scope":"step"}"#,
        );
        assert_eq!((usage.tokens_in, usage.tokens_out), (Some(10), Some(5)));
        assert_eq!(
            (usage.thinking_tokens, usage.cost_usd),
            (Some(2), Some(0.25))
        );

        let note = read(r#"{"v":1,"seq":8,"type":"note","level":"warn","text":"Trying again"}"#);
        assert_eq!(note.level, some("warn"));

        let gap = read(r#"{"v":1,"seq":9,"type":"gap","why":"unread","count":3}"#);
        assert_eq!((gap.why, gap.count), (some("unread"), Some(3)));

        let end = read(
            r#"{"v":1,"seq":10,"type":"end","outcome":"failed","reason":"stopped-by-operator"}"#,
        );
        assert_eq!(
            (end.outcome, end.reason),
            (some("failed"), some("stopped-by-operator"))
        );
    }

    /// A field or a type a newer runtime adds never costs the record, and a newer version is still
    /// read far enough to be recognised.
    #[test]
    fn step_record_ignores_what_it_does_not_know() {
        let record: StepRecord = serde_json::from_str(
            r#"{"v":2,"seq":4,"at":"2026-11-25T21:12:04.000Z","type":"mood","colour":"blue"}"#,
        )
        .expect("a newer record parses");
        assert_eq!((record.v, record.record.as_str()), (2, "mood"));
        assert!(record.v > STEPS_VERSION);
    }

    #[test]
    fn missing_key_takes_default() {
        let row: ActivityRow = serde_json::from_str(
            r#"{"botId":"hello","identity":"skilled-scratch/hello","state":"working","at":"2026-11-25T21:12:04.000Z"}"#,
        )
        .expect("an activity row with the four required keys parses");
        assert!(row.actor.is_none());
        assert!(row.run_id.is_none());
        assert!(row.schedule.is_none());

        let status: StatusPayload = serde_json::from_str(r#"{"rows": []}"#)
            .expect("a status payload with no version parses");
        assert_eq!(status.version, 1);

        let item: InboxItem = serde_json::from_str(
            r#"{"id":"20261125T211204Z-7c1e9a40","botId":"hello","question":"Ship the release?","state":"open","at":"2026-11-25T21:12:04.000Z","expiresAt":"2026-11-26T21:12:04.000Z"}"#,
        )
        .expect("an inbox item with no options key parses");
        assert!(item.options.is_empty());
    }

    /// An answered item carries its answer and an older payload has no key, so both must parse.
    #[test]
    fn an_item_parses_with_and_without_its_answer() {
        let answered: InboxItem = serde_json::from_str(
            r#"{"id":"20261212T172019Z-9dc8d4fe","botId":"claude-ok","kind":null,"question":"Which channel?","state":"answered","at":"2026-12-12T17:20:19.720Z","options":["email","chat"],"expiresAt":"2026-12-19T17:20:19.720Z",
                "answer":{"text":"email","answeredAt":"2026-12-12T17:20:19.720Z","by":"ada","scope":"once"},"grants":null}"#,
        )
        .expect("an answered item parses");
        let answer = answered.answer.expect("the answer is kept");
        assert_eq!(answer.text, "email");
        assert_eq!(answer.scope.as_deref(), Some("once"));
        assert!(answer.grant_id.is_none());

        let older: InboxItem = serde_json::from_str(
            r#"{"id":"20261125T211204Z-7c1e9a40","botId":"hello","question":"Ship the release?","state":"open","at":"2026-11-25T21:12:04.000Z","expiresAt":"2026-11-26T21:12:04.000Z"}"#,
        )
        .expect("an item with no answer key parses");
        assert!(older.answer.is_none());
    }

    /// The board and timeline documents as `bots list --json` and `bots show --json` print them.
    #[test]
    fn the_list_and_show_documents_parse() {
        let board: BoardPayload = serde_json::from_str(
            r#"{"version":1,"identity":"acme/tool","rows":[
                {"id":"needs-decision","group":"needs_you","openItems":1,"schedule":null,"nextFireAt":null,"lastRun":null},
                {"id":"manual-ok","group":"done","openItems":0,"schedule":null,"nextFireAt":null,
                 "lastRun":{"runId":"20261212T172016Z-d8cc2f67","at":"2026-12-12T17:20:16.549Z","state":"done","reason":null}}]}"#,
        )
        .expect("a list document parses");
        assert_eq!(board.rows.len(), 2);
        assert_eq!(board.rows[0].group, "needs_you");
        assert_eq!(board.rows[0].open_items, 1);
        assert_eq!(
            board.rows[1]
                .last_run
                .as_ref()
                .map(|run| run.state.as_str()),
            Some("done")
        );

        let timeline: TimelinePayload = serde_json::from_str(
            r#"{"version":1,"botId":"digest","transcript":"error","runs":"ok","items":"ok","truncated":false,"entries":[
                {"kind":"schedule","summary":"every day at 09:00","nextFireAt":"2026-12-13T09:00:00.000Z"},
                {"kind":"message","id":"m1","at":"2026-12-12T09:00:00.000Z","role":"human","by":"ada","text":"ship it?","runId":null},
                {"kind":"run","at":"2026-12-12T09:01:00.000Z","runId":"r1","state":"failed","actor":"ada","reason":"timeout","detail":null,"progress":null},
                {"kind":"item","id":"item-1","at":"2026-12-12T09:02:00.000Z","itemKind":null,"question":"Merge?","state":"open","options":null,"expiresAt":"2099-01-01T00:00:00.000Z","answer":null,"grants":null},
                {"kind":"hologram","at":"2026-12-12T09:03:00.000Z"}]}"#,
        )
        .expect("a show document parses");
        assert_eq!(timeline.transcript, "error");
        assert_eq!(timeline.entries.len(), 5);
        assert!(
            matches!(&timeline.entries[0], TimelineEntry::Schedule(line) if line.summary.as_deref() == Some("every day at 09:00"))
        );
        assert!(
            matches!(&timeline.entries[1], TimelineEntry::Message(turn) if turn.role == Role::Human)
        );
        assert!(matches!(&timeline.entries[2], TimelineEntry::Run(run) if run.state == "failed"));
        assert!(
            matches!(&timeline.entries[3], TimelineEntry::Item(item) if item.state == ItemState::Open && item.options.is_empty())
        );
        assert_eq!(timeline.entries[4], TimelineEntry::Unknown);
    }

    #[test]
    fn item_state_reads_withdrawn() {
        assert_eq!(ItemState::from_raw("withdrawn"), ItemState::Withdrawn);
        assert_eq!(ItemState::Withdrawn.as_str(), "withdrawn");
        let item: InboxItem = serde_json::from_str(
            r#"{"id":"i1","botId":"hello","question":"Ship it?","state":"withdrawn","at":"2026-11-25T21:12:04.000Z","expiresAt":"2026-11-26T21:12:04.000Z","withdrawnCause":"approval-changed"}"#,
        )
        .expect("a withdrawn inbox item parses");
        assert_eq!(item.state, ItemState::Withdrawn);
        assert_eq!(item.withdrawn_cause.as_deref(), Some("approval-changed"));
        let entry: TimelineEntry = serde_json::from_str(
            r#"{"kind":"item","id":"i1","at":"2026-11-25T21:12:04.000Z","itemKind":null,"question":"Ship it?","state":"withdrawn","options":null,"expiresAt":"2026-11-26T21:12:04.000Z","answer":null,"grants":null,"withdrawnCause":"bot-disabled"}"#,
        )
        .expect("a withdrawn timeline item parses");
        assert!(
            matches!(entry, TimelineEntry::Item(item) if item.withdrawn_cause.as_deref() == Some("bot-disabled"))
        );
    }

    #[test]
    fn unknown_state_keeps_raw() {
        let row: ActivityRow = serde_json::from_str(
            r#"{"botId":"hello","identity":"skilled-scratch/hello","state":"paused-forever","at":"2026-11-25T21:12:04.000Z"}"#,
        )
        .expect("an activity row with an unknown state parses");
        assert_eq!(row.state, RunState::Unknown("paused-forever".into()));

        let item: InboxItem = serde_json::from_str(
            r#"{"id":"20261125T211204Z-7c1e9a40","botId":"hello","question":"Ship the release?","state":"snoozed","at":"2026-11-25T21:12:04.000Z","expiresAt":"2026-11-26T21:12:04.000Z"}"#,
        )
        .expect("an inbox item with an unknown state parses");
        assert_eq!(item.state, ItemState::Unknown("snoozed".into()));

        assert_eq!(RunState::from_raw("needs_you"), RunState::NeedsYou);
        assert_eq!(RunState::from_raw("needs_you").as_str(), "needs_you");
    }

    #[test]
    fn null_options_parse_as_empty() {
        let null_item: InboxItem = serde_json::from_str(
            r#"{"id":"20261125T211204Z-7c1e9a40","botId":"hello","question":"Ship the release?","state":"open","at":"2026-11-25T21:12:04.000Z","options":null,"expiresAt":"2026-11-26T21:12:04.000Z"}"#,
        )
        .expect("an inbox item with null options parses");
        assert!(null_item.options.is_empty());

        let listed: InboxItem = serde_json::from_str(
            r#"{"id":"20261125T210504Z-3f9d2b11","botId":"digest","question":"Which channel?","state":"open","at":"2026-11-25T21:05:04.000Z","options":["email","chat"],"expiresAt":"2026-11-26T21:05:04.000Z"}"#,
        )
        .expect("an inbox item with two options parses");
        assert_eq!(
            listed.options,
            vec!["email".to_string(), "chat".to_string()]
        );
    }

    /// The runtime's activity rows carry a live run's progress and its status read names what
    /// waits in other identities, under the field names the runtime writes. Each is optional.
    #[test]
    fn the_runtime_progress_and_waiting_elsewhere_fields_parse() {
        let activity: ActivityPayload = serde_json::from_str(
            r#"{"version":1,"groups":[{"id":"working","title":"Working","rows":[
                {"botId":"nightly","identity":"a/b","state":"working","at":"x",
                 "reason":null,"detail":null,
                 "progress":{"outputBytes":2048,"lastOutputAt":"2026-11-25T21:12:04.000Z","lastEvent":"assistant"}},
                {"botId":"digest","identity":"a/b","state":"failed","at":"x",
                 "reason":"timeout","detail":"class runtime","progress":null}]}]}"#,
        )
        .unwrap_or_default();
        let rows = &activity.groups[0].rows;
        let progress = rows[0].progress.clone().unwrap_or_default();
        assert_eq!(progress.output_bytes, 2048);
        assert_eq!(progress.last_event.as_deref(), Some("assistant"));
        assert_eq!(rows[1].reason.as_deref(), Some("timeout"));
        assert_eq!(rows[1].detail.as_deref(), Some("class runtime"));
        assert!(rows[1].progress.is_none());

        let status: StatusPayload = serde_json::from_str(
            r#"{"version":1,"rows":[],"checkout":{"identity":"a/b","bots":[],"lastBot":null,
                "waitingElsewhere":[{"identity":"c/d","waiting":2},{"identity":"e/f","waiting":1}]}}"#,
        )
        .unwrap_or_default();
        let checkout = status.checkout.unwrap_or_default();
        assert_eq!(checkout.waiting_elsewhere.len(), 2);
        assert_eq!(checkout.waiting_elsewhere[0].identity, "c/d");
        assert_eq!(checkout.waiting_elsewhere[0].waiting, 2);
        let older: StatusPayload = serde_json::from_str(
            r#"{"version":1,"rows":[],"checkout":{"identity":"a/b","bots":[]}}"#,
        )
        .unwrap_or_default();
        assert!(older
            .checkout
            .unwrap_or_default()
            .waiting_elsewhere
            .is_empty());
    }

    #[test]
    fn parse_utc_reads_the_runtime_shape() {
        assert_eq!(parse_utc("1970-01-01T00:00:00Z"), Some(0));
        assert_eq!(
            parse_utc("2026-11-25T21:14:04.000Z"),
            Some(1_795_641_244_000)
        );
        assert_eq!(parse_utc("2026-11-25T21:14:04Z"), Some(1_795_641_244_000));
        assert_eq!(parse_utc("2026-11-25T21:14:04.5Z"), Some(1_795_641_244_500));
        assert!(parse_utc("2024-02-29T00:00:00Z").is_some());
    }

    #[test]
    fn parse_utc_refuses_other_shapes() {
        for text in [
            "2026-11-25T21:14:04",
            "2026-11-25T21:14:04+01:00",
            "2026-11-25",
            "",
            "2026-13-01T00:00:00Z",
            "2023-02-29T00:00:00Z",
            "2026-11-25T24:00:00Z",
        ] {
            assert!(parse_utc(text).is_none(), "{text} must not parse");
        }
    }

    #[test]
    fn transcript_parses_every_role() {
        let transcript: Transcript = serde_json::from_str(
            r#"{"version":1,"conversationId":"hello","messages":[
 {"schemaVersion":1,"id":"m1","conversationId":"hello","botId":"hello","role":"human","text":"hi","at":"2026-11-25T21:02:12.000Z","runId":null,"by":"ada"},
 {"schemaVersion":1,"id":"m2","conversationId":"hello","botId":"hello","role":"bot","text":"hello","at":"2026-11-25T21:03:40.000Z","runId":"r1","by":"bot"},
 {"schemaVersion":1,"id":"m3","conversationId":"hello","botId":"hello","role":"system","text":"x","at":"2026-11-25T21:04:00.000Z","runId":null,"by":"bot"}]}"#,
        )
        .expect("a transcript with three roles parses");
        assert_eq!(transcript.version, 1);
        assert_eq!(transcript.conversation_id, "hello");
        assert_eq!(transcript.messages.len(), 3);
        assert_eq!(transcript.messages[0].role, Role::Human);
        assert_eq!(transcript.messages[1].role, Role::Bot);
        assert_eq!(
            transcript.messages[2].role,
            Role::Unknown("system".to_string())
        );
        assert_eq!(transcript.messages[0].run_id, None);
        assert_eq!(transcript.messages[1].run_id, Some("r1".to_string()));
    }

    #[test]
    fn sample_payloads_parse() {
        let status: StatusPayload = serde_json::from_str(include_str!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/tests/fixtures/payloads/status.json"
        )))
        .expect("the status sample parses");
        assert_eq!(status.rows.len(), 7);
        assert_eq!(
            status.rows.iter().filter(|row| row.kind == "bot").count(),
            4
        );
        assert_eq!(status.version, 1);
        assert_eq!(
            status.updated_at.as_deref(),
            Some("2026-11-25T21:13:52.000Z")
        );
        assert_eq!(status.listeners.len(), 1);
        assert_eq!(status.listeners[0].channel, "telegram");
        assert_eq!(status.listeners[0].state, "up");

        let activity: ActivityPayload = serde_json::from_str(include_str!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/tests/fixtures/payloads/activity.json"
        )))
        .expect("the activity sample parses");
        assert_eq!(activity.groups.len(), 7);
        let rows: usize = activity.groups.iter().map(|group| group.rows.len()).sum();
        assert_eq!(rows, 10);

        let inbox: InboxPayload = serde_json::from_str(include_str!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/tests/fixtures/payloads/inbox.json"
        )))
        .expect("the inbox sample parses");
        assert_eq!(inbox.items.len(), 3);
        assert_eq!(
            inbox.items[1].options,
            vec!["email".to_string(), "chat".to_string()]
        );
        assert_eq!(inbox.items[2].state, ItemState::Expired);

        let routines: RoutinesPayload = serde_json::from_str(include_str!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/tests/fixtures/payloads/routines.json"
        )))
        .expect("the routines sample parses");
        assert_eq!(routines.routines.len(), 2);
        assert_eq!(routines.routines[0].bot_id, BotId("digest".into()));
        assert_eq!(routines.routines[0].failure_streak, 0);
        assert_eq!(
            routines.routines[0].next_fire_at.as_deref(),
            Some("2026-12-01T00:15:00.000Z")
        );
        assert_eq!(
            routines.routines[1]
                .last_run
                .as_ref()
                .map(|run| run.outcome.as_str()),
            Some("failed")
        );
        assert_eq!(
            routines.routines[1]
                .missed
                .as_ref()
                .map(|missed| missed.count),
            Some(1)
        );
    }

    #[test]
    fn status_without_listeners_reads_empty() {
        let status: StatusPayload = serde_json::from_str(r#"{"rows": []}"#)
            .expect("a status payload with no listeners key parses");
        assert!(status.listeners.is_empty());
    }

    /// A bot row carries the last run it dispatched, so a sidebar line can tell why a run ended and
    /// a run the payload names no class for still parses.
    #[test]
    fn status_last_run_parses() {
        let status: StatusPayload = serde_json::from_str(include_str!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/tests/fixtures/payloads/status.json"
        )))
        .expect("the status sample parses");
        let last_run = status.rows[0]
            .last_run
            .as_ref()
            .expect("the first row names the run it dispatched");
        assert_eq!(last_run.exit_reason.as_deref(), Some("disabled"));
        assert_eq!(
            last_run.dispatched_at.as_deref(),
            Some("2026-11-25T20:14:04.000Z")
        );
        assert!(last_run.exit_class.is_none());

        let parked = status.rows[1]
            .last_run
            .as_ref()
            .expect("the second row names the run it dispatched");
        assert_eq!(parked.exit_class.as_deref(), Some("operator"));

        let absent: StatusRow =
            serde_json::from_str(r#"{"kind":"needs-you"}"#).expect("a row with no last run parses");
        assert!(absent.last_run.is_none());

        let null: StatusRow = serde_json::from_str(r#"{"kind":"bot","lastRun":null}"#)
            .expect("a row whose last run is null parses");
        assert!(null.last_run.is_none());
    }

    /// A bot row carries what the health page reads: its flags, its path state, the launchd jobs as
    /// launchd reported them, its holder and its fix. A job's run count and exit code, a number or
    /// the word `unknown`, never stop a row from parsing.
    #[test]
    fn status_health_fields_parse() {
        let status: StatusPayload = serde_json::from_str(include_str!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/tests/fixtures/payloads/status.json"
        )))
        .expect("the status sample parses");
        let archive = &status.rows[0];
        assert_eq!(archive.flags, vec!["ok".to_string()]);
        assert_eq!(archive.path_state.as_deref(), Some("present"));
        assert_eq!(archive.installed, Some(true));
        assert_eq!(
            archive.launchd,
            vec![LaunchdJob {
                label: "com.skilled.bots.skilled-scratch_2fhello.archive.0".to_string(),
                presence: "not-loaded".to_string(),
                state: "not loaded".to_string(),
            }]
        );
        assert!(archive.reinstall.is_empty());
        assert_eq!(archive.fix, None);
        assert_eq!(archive.held_by, None);
        let digest = &status.rows[1];
        assert_eq!(digest.flags, vec!["held".to_string()]);
        assert_eq!(digest.held_by.as_deref(), Some("20261125T210504Z-3f9d2b11"));
        assert_eq!(digest.launchd[0].presence, "loaded");

        let stale: StatusRow = serde_json::from_str(
            r#"{"kind":"bot","botId":"d","state":"needs-reinstall","flags":["missing","needs-reinstall"],
                "path":"/new","pathState":"missing","previousPath":"/old","installed":true,
                "launchd":[{"label":"l","presence":"unknown","state":"unknown","runs":"unknown","lastExitCode":"unknown"}],
                "reinstall":["checkout moved"],"fix":"bots schedule install d","heldBy":null}"#,
        )
        .expect("a row that needs a reinstall parses");
        assert_eq!(stale.previous_path.as_deref(), Some("/old"));
        assert_eq!(stale.reinstall, vec!["checkout moved".to_string()]);
        assert_eq!(stale.fix.as_deref(), Some("bots schedule install d"));
        assert_eq!(stale.launchd[0].presence, "unknown");
    }

    /// A row from an older payload names none of the health fields and still parses, each field
    /// empty, so the screen keeps reading a runtime that predates them.
    #[test]
    fn status_row_without_health_fields_parses_empty() {
        let older: StatusRow =
            serde_json::from_str(r#"{"kind":"bot","identity":"o/r","botId":"b","state":"ok"}"#)
                .expect("an older bot row parses");
        assert_eq!(older.bot_id, "b");
        assert!(older.flags.is_empty());
        assert_eq!(older.path_state, None);
        assert_eq!(older.previous_path, None);
        assert_eq!(older.installed, None);
        assert!(older.launchd.is_empty());
        assert!(older.reinstall.is_empty());
        assert_eq!(older.fix, None);
        assert_eq!(older.held_by, None);
    }

    /// The asked text drops the arguments line the runtime wrote behind the question, whether
    /// the payload carries `facts.asked` or only the raw question with the line appended.
    #[test]
    fn the_asked_text_has_no_arguments_line() {
        let facts = QuestionFacts {
            asked: Some("Delete the old build folders?".to_string()),
            ..QuestionFacts::default()
        };
        assert_eq!(
            asked_text(
                &facts,
                "Delete the old build folders?\nArguments: {\"command\":\"rm -r dist/2025-*\"}"
            ),
            "Delete the old build folders?"
        );

        // An older payload carries no `asked`, so the raw question is cut at the arguments line.
        let older = QuestionFacts::default();
        assert_eq!(
            asked_text(
                &older,
                "Delete the old build folders?\nArguments: {\"command\":\"rm -r dist/2025-*\"}"
            ),
            "Delete the old build folders?"
        );
        assert_eq!(
            asked_text(&older, "Delete the old build folders?\nArguments (first 2 KB of 5000 bytes, truncated): {\"command\":\"rm\"}…"),
            "Delete the old build folders?"
        );
    }

    /// A question that names Arguments inside its own sentence, with no line break before the
    /// word, stays whole: only a line the runtime appended is cut.
    #[test]
    fn a_question_that_names_arguments_stays_whole() {
        let facts = QuestionFacts::default();
        assert_eq!(
            asked_text(&facts, "Should I list the Arguments for this command?"),
            "Should I list the Arguments for this command?"
        );
        assert_eq!(
            asked_text(&facts, "The Arguments are clear. Shall I proceed?"),
            "The Arguments are clear. Shall I proceed?"
        );
    }

    /// A batch row parses with every question and its own facts, and an older row without the
    /// batch keys still parses with empty lists.
    #[test]
    fn a_batch_inbox_item_parses_and_an_older_one_defaults() {
        let batch: InboxPayload = serde_json::from_str(
            r#"{"version":1,"items":[{
                "id":"run1","botId":"hello","question":"Which channel should hold the notes?",
                "state":"open","at":"2026-11-25T21:12:04.000Z","options":["email","chat"],
                "expiresAt":"2026-11-26T01:14:04.000Z",
                "questions":[
                    {"id":"q1","text":"Which channel should hold the notes?","required":true,
                     "options":[{"label":"email","description":"One message a day."},{"label":"chat","description":null}],
                     "asks":"answer",
                     "facts":{"asks":"answer","yesNo":false}},
                    {"id":"q2","text":"What should the note say?","required":true,"options":null,
                     "asks":"answer","facts":{"asks":"answer","yesNo":true}}
                ]}]}"#,
        )
        .expect("the batch payload parses");
        let item = &batch.items[0];
        assert_eq!(item.questions.len(), 2);
        assert_eq!(item.questions[0].id, "q1");
        assert_eq!(
            item.questions[0].options.as_ref().expect("options")[0]
                .description
                .as_deref(),
            Some("One message a day.")
        );
        assert_eq!(
            item.questions[1].facts.as_ref().expect("facts").yes_no,
            Some(true)
        );
        assert_eq!(item.questions[1].options, None);
        assert!(item.answer.is_none() && item.questions[0].required);

        let older: InboxItem = serde_json::from_str(
            r#"{"id":"run2","botId":"hello","question":"Delete it?","state":"answered",
                "at":"2026-11-25T21:12:04.000Z","options":null,"expiresAt":"2026-11-26T01:14:04.000Z",
                "answer":{"text":"q1: yes","answeredAt":"2026-11-25T21:13:04.000Z",
                          "answers":[{"questionId":"q1","text":"yes","selected":[],"note":null}]}}"#,
        )
        .expect("the older row parses");
        assert!(older.questions.is_empty());
        let answers = older.answer.expect("answered").answers;
        assert_eq!(answers.len(), 1);
        assert_eq!(answers[0].question_id, "q1");
        assert_eq!(
            serde_json::to_string(&answers[0]).expect("serializes"),
            r#"{"questionId":"q1","text":"yes","selected":[],"note":null}"#
        );
        assert_eq!(
            tab_name("Which channel should hold the notes?"),
            "Which channel should"
        );
    }
}
