// ───────────────────────────────────────────────────────────────────
// MODULE: Messages
// ───────────────────────────────────────────────────────────────────

//! The messages the app sends the reducer, the effects it returns and the replies they carry.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::{BotId, EpochMs, ItemId, Surface};
use crate::keys::Key;
use crate::model::{
    ActivityGroup, ConversationSummary, InboxItem, PayloadAnswer, Routine, RunDetail,
    StandingGrant, StatusPayload, StepRecord, TimelinePayload, Transcript,
};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// One message the loop reduces.
#[derive(Clone, Debug, PartialEq)]
pub enum Msg {
    /// One key press, mapped from crossterm.
    Key(Key),
    /// One wheel step under `--mouse`, up or down.
    Wheel {
        /// The wheel turned up, away from the operator.
        up: bool,
    },
    /// The left button went down under `--mouse`, at a cell of the frame.
    Press {
        /// The cell's column.
        column: u16,
        /// The cell's row.
        row: u16,
    },
    /// The pointer moved with no button held under `--mouse`, to a cell of the frame.
    Point {
        /// The cell's column.
        column: u16,
        /// The cell's row.
        row: u16,
    },
    /// A left click under `--mouse`, at a cell of the frame: the act itself, whatever the press
    /// before it armed.
    Click {
        /// The cell's column.
        column: u16,
        /// The cell's row.
        row: u16,
    },
    /// The pointer moved with the left button held under `--mouse`, to a cell of the frame.
    Drag {
        /// The cell's column.
        column: u16,
        /// The cell's row.
        row: u16,
    },
    /// The left button came up under `--mouse`, at a cell of the frame.
    Release {
        /// The cell's column.
        column: u16,
        /// The cell's row.
        row: u16,
    },
    /// The files the at-sign list asked for, relative to the start folder.
    FilesListed {
        /// The open the listing answers.
        id: u64,
        /// The files, empty when the listing failed or found none.
        files: Vec<String>,
    },
    /// The second or third click on one cell in quick succession: a word, then a line.
    MultiClick {
        /// The cell's column.
        column: u16,
        /// The cell's row.
        row: u16,
        /// Two for a double-click, three for a triple-click.
        count: u8,
    },
    /// A Cmd-click or Ctrl-click under `--mouse`, which opens the web link under it.
    OpenAt {
        /// The cell's column.
        column: u16,
        /// The cell's row.
        row: u16,
    },
    /// A short line for the status row, such as a link that did not open.
    Toast {
        /// The words drawn.
        text: String,
        /// The line reports a failure.
        failed: bool,
    },
    /// What a copy did, back from the clipboard tools.
    Copied(crate::clipboard::Copied),
    /// One bracketed paste, the whole pasted text.
    Paste(String),
    /// The terminal's size.
    Resize {
        /// The terminal's columns.
        cols: u16,
        /// The terminal's rows.
        rows: u16,
    },
    /// The terminal's window or pane gained or lost focus, reported under mode 1004.
    Focus {
        /// The terminal now has focus.
        focused: bool,
    },
    /// The time.
    Tick {
        /// Milliseconds since the Unix epoch.
        now: EpochMs,
    },
    /// Stdin closed or the terminal went away.
    InputClosed,
    /// A termination signal seen by the handler flag.
    Terminate {
        /// The signal number.
        signal: i32,
    },
    /// One read's reply.
    Fetched {
        /// The surface that was read.
        surface: Surface,
        /// The generation the read was issued at.
        generation: u64,
        /// The payload or the composed failure.
        outcome: Result<Read, ReadError>,
    },
    /// The write's reply.
    Answered {
        /// The answered item.
        id: ItemId,
        /// The text the answer carried.
        text: String,
        /// The scope the answer carried.
        scope: Scope,
        /// The reply or the composed failure.
        outcome: Result<AnswerOk, AnswerError>,
    },
    /// The reply to taking an answer back.
    TookBack {
        /// The item whose answer was to be taken back.
        id: ItemId,
        /// What became of it, or the composed failure.
        outcome: Result<TakeBack, AnswerError>,
    },
    /// The reply to taking a permission back.
    PermissionTaken {
        /// The permission the call named.
        grant_id: String,
        /// The question that opened again, or the composed failure.
        outcome: Result<PermissionRevoked, AnswerError>,
    },
    /// The read of every permission, the ended ones included.
    PermissionsListed {
        /// The generation the read was issued at.
        generation: u64,
        /// The payload or the composed failure.
        outcome: Result<Read, ReadError>,
    },
    /// An operator verb's reply.
    VerbSent {
        /// The verb that was sent.
        verb: Verb,
        /// The bot it acted on.
        bot: BotId,
        /// The reply or the composed failure.
        outcome: Result<AnswerOk, AnswerError>,
    },
    /// The step the chat send's run has reached, read from the send's progress line.
    ChatProgress {
        /// The bot the send was addressed to.
        bot: BotId,
        /// The step the line names, such as `using a tool`.
        step: String,
    },
    /// The chat send's reply.
    ChatSent {
        /// The bot the send was addressed to.
        bot: BotId,
        /// The named conversation the send was written in, absent for the bot's own.
        conversation: Option<String>,
        /// The text the send carried.
        text: String,
        /// The exit the send ended with, or the reason nothing was appended.
        outcome: Result<ChatOk, ChatError>,
    },
    /// The rename's reply.
    Renamed {
        /// The bot the conversation belongs to.
        bot: BotId,
        /// The named conversation, absent for the bot's own.
        conversation: Option<String>,
        /// The title the rename carried.
        title: String,
        /// The reply or the composed failure.
        outcome: Result<AnswerOk, AnswerError>,
    },
    /// The conversation list read's reply.
    ConversationsListed {
        /// The bot the list belongs to.
        bot: BotId,
        /// The payload or the composed failure.
        outcome: Result<Read, ReadError>,
    },
    /// One bot's `show` read's reply.
    Shown {
        /// The bot the timeline belongs to.
        bot: BotId,
        /// The generation the read was issued at.
        generation: u64,
        /// The payload or the composed failure.
        outcome: Result<Read, ReadError>,
    },
    /// The live grants read's reply.
    GrantsListed {
        /// The generation the read was issued at.
        generation: u64,
        /// The payload or the composed failure.
        outcome: Result<Read, ReadError>,
    },
    /// One run's detail read's reply.
    RunShown {
        /// The run the read asked for.
        run_id: String,
        /// The payload or the composed failure.
        outcome: Result<Read, ReadError>,
    },
    /// The step records one follow read since its last message, at most ten times a second.
    Steps {
        /// The follow that read them.
        id: u64,
        /// The records, in the order they were written.
        records: Vec<StepRecord>,
        /// How many lines were no record.
        unread: usize,
    },
    /// One follow ended on its own. A follow that was told to stop sends nothing.
    FollowEnded {
        /// The follow that ended.
        id: u64,
        /// How it ended.
        end: FollowEnd,
    },
    /// The step records one read of a finished run's steps brought back.
    KeptSteps {
        /// The read's own number, which the ask handed out.
        id: u64,
        /// The run the records belong to.
        run_id: String,
        /// The records, in the order they were written.
        records: Vec<StepRecord>,
        /// How many lines were no record.
        unread: usize,
    },
    /// One read of a finished run's steps ended.
    KeptEnded {
        /// The read's own number.
        id: u64,
        /// The run the read belonged to.
        run_id: String,
        /// How it ended.
        end: FollowEnd,
    },
    /// The checkout's branch the read worker found after a status read, sent only when it differs
    /// from the last one sent.
    Branch {
        /// The branch, absent outside a git checkout, on a detached head or when git failed.
        name: Option<String>,
    },
    /// The input or worker thread died.
    ThreadLost {
        /// The thread's name.
        thread: &'static str,
    },
}

/// A read that exited 0, with its first stderr line when it wrote one.
#[derive(Clone, Debug, PartialEq)]
pub struct Read {
    /// The parsed payload.
    pub payload: Payload,
    /// The first stderr line, when the read wrote one.
    pub warning: Option<String>,
}

/// The payload one read verb prints.
#[derive(Clone, Debug, PartialEq)]
pub enum Payload {
    /// The `status --json` payload.
    Status(StatusPayload),
    /// The `activity --json` payload.
    Activity(Vec<ActivityGroup>),
    /// The `inbox --json` payload.
    Inbox(Vec<InboxItem>),
    /// The `routines --json` payload.
    Routines(Vec<Routine>),
    /// The `chat --transcript --json` payload.
    Chat(Transcript),
    /// The `chat --list --json` payload: one bot's conversations, newest first.
    Conversations(Vec<ConversationSummary>),
    /// The `list --json` payload: every bot once, in its most urgent group.
    Board(Vec<crate::model::BoardRow>),
    /// The `show --json` payload: one bot's timeline.
    Timeline(TimelinePayload),
    /// The `grants list --json` payload: the standing grants still live.
    Grants(Vec<StandingGrant>),
    /// The `grants list --all --json` payload: the permissions that stand and the ones that ended.
    Permissions(Vec<StandingGrant>),
    /// The `runs show --json` payload: one run's detail.
    Run(Box<RunDetail>),
}

/// A write that exited 0.
#[derive(Clone, Debug, PartialEq)]
pub struct AnswerOk {
    /// The first stderr line, when the write wrote one.
    pub warning: Option<String>,
}

/// A read that did not produce a payload.
#[derive(Clone, Debug, PartialEq)]
pub struct ReadError {
    /// Why the call failed.
    pub kind: FailKind,
    /// The composed failure line.
    pub line: String,
}

/// A write that did not land.
#[derive(Clone, Debug, PartialEq)]
pub struct AnswerError {
    /// Why the call failed.
    pub kind: FailKind,
    /// The refusal name, when stderr named one.
    pub refusal: Option<String>,
    /// The command that re-runs the write, when the failure left the outcome unknown.
    pub rerun: Option<String>,
    /// The composed failure line.
    pub line: String,
}

/// A chat send that exited 0, 1, 5 or 6, so a message was appended and the transcript is read again.
/// Exit 6 saved the line behind a bot busy with another run, so it waits there instead of running.
#[derive(Clone, Debug, PartialEq)]
pub struct ChatOk {
    /// The send's exit code.
    pub code: i32,
    /// The line the status row draws, when the send wrote one.
    pub warning: Option<String>,
}

/// A chat send that appended nothing: exit 2 or 4, or a child that did not start.
#[derive(Clone, Debug, PartialEq)]
pub struct ChatError {
    /// Why the send failed.
    pub kind: FailKind,
    /// The line the status row draws.
    pub line: String,
}

/// Why a call failed.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FailKind {
    /// The call ran and exited with this code.
    Exit(i32),
    /// The call could not be started.
    Spawn,
    /// The call ran past its timeout.
    Timeout,
    /// The screen quit while the call ran.
    Cancelled,
    /// The call exited 0 and its output did not parse.
    Parse,
}

/// How a follow of a run's steps ended.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum FollowEnd {
    /// The run's last record was read.
    Ended,
    /// The runner is gone and the run has no last record.
    NoEnd,
    /// The bots CLI does not know `--follow`.
    NoVerb,
    /// No steps were kept for this run.
    NothingKept,
    /// The bot never ran.
    NoRun,
    /// The steps are written in a newer format than this build reads.
    NewerFormat,
    /// The follow stopped early, with the first line it left. The line is the child's own text, so
    /// it is cleaned before it is drawn.
    Failed(String),
}

impl FollowEnd {
    /// Whether the read proved that no steps of the run were kept. A read that broke proves nothing.
    pub fn kept_nothing(&self) -> bool {
        matches!(self, FollowEnd::NothingKept | FollowEnd::NoRun)
    }
}

/// The bot page a refresh reads in the same call as the surfaces.
#[derive(Clone, Debug, PartialEq)]
pub struct PageReads {
    /// The bot whose page is on the screen.
    pub bot: BotId,
    /// The named conversation the chat read is for, absent for the bot's own.
    pub conversation: Option<String>,
    /// The generation the timeline read is issued at, absent when that read is still out.
    pub show: Option<u64>,
}

/// One thing the loop asks the worker to do.
#[derive(Clone, Debug, PartialEq)]
pub enum Effect {
    /// One read of one surface.
    Fetch {
        /// The surface to read.
        surface: Surface,
        /// The chosen bot, present only for the chat surface.
        bot: Option<BotId>,
        /// The generation the read is issued at.
        generation: u64,
    },
    /// One call that reads several surfaces, each with the generation it was issued at.
    FetchRefresh {
        /// The surfaces to read, in the order the call names them.
        reads: Vec<(Surface, u64)>,
        /// The bot whose page the call reads, present when a page read is among them.
        page: Option<PageReads>,
    },
    /// One read of a named conversation of the chosen bot.
    FetchConversation {
        /// The bot the conversation belongs to.
        bot: BotId,
        /// The named conversation to read.
        conversation: String,
        /// The generation the read is issued at.
        generation: u64,
    },
    /// The one write.
    Answer {
        /// The answered item.
        id: ItemId,
        /// The text the answer carries.
        text: String,
        /// The scope the answer carries.
        scope: Scope,
    },
    /// One answer with what the card bound it to, run on the write worker. Its reply is
    /// [`Msg::Answered`].
    SendAnswer(AnswerCall),
    /// Take the newest answer of an item back before its run starts.
    TakeBack {
        /// The answered item.
        id: ItemId,
    },
    /// Take one permission back and learn which question opened again.
    TakePermission {
        /// The permission to end.
        grant_id: String,
    },
    /// One read of every permission, run on the read worker.
    FetchPermissions {
        /// The generation the read is issued at.
        generation: u64,
    },
    /// One operator verb on one bot, run on the write worker.
    Verb {
        /// The verb to send.
        verb: Verb,
        /// The bot it acts on.
        bot: BotId,
    },
    /// One chat send, run on the chat worker.
    ChatSend {
        /// The bot the send is addressed to.
        bot: BotId,
        /// The trimmed draft.
        text: String,
    },
    /// Stop the chat send that is out, through the chat worker.
    ChatStop,
    /// One chat send to a named conversation, run on the chat worker.
    ChatSendTo {
        /// The bot the conversation belongs to.
        bot: BotId,
        /// The named conversation the send goes to.
        conversation: String,
        /// The trimmed draft.
        text: String,
    },
    /// One rename of a conversation, run on the read worker as a write.
    RenameConversation {
        /// The bot the conversation belongs to.
        bot: BotId,
        /// The named conversation, absent for the bot's own.
        conversation: Option<String>,
        /// The title as typed.
        title: String,
    },
    /// One read of the shown bot's timeline, run on the read worker.
    FetchShow {
        /// The bot whose timeline to read.
        bot: BotId,
        /// The generation the read is issued at.
        generation: u64,
    },
    /// One read of the live standing grants, run on the read worker.
    FetchGrants {
        /// The generation the read is issued at.
        generation: u64,
    },
    /// One read of a run's detail, run on the read worker.
    FetchRun {
        /// The run to read.
        run_id: String,
    },
    /// One read of a finished run's steps, run on the read worker.
    FetchRunSteps {
        /// The read's own number, which its messages carry back, so a late reply of a
        /// superseded read is dropped.
        id: u64,
        /// The bot whose run to read.
        bot: BotId,
        /// The run to read.
        run_id: String,
    },
    /// Follow the steps of one run on the follow worker, in place of the follow before it.
    Follow {
        /// The follow's own number, which its messages carry back.
        id: u64,
        /// The bot whose run to follow.
        bot: BotId,
        /// The run, absent for the bot's newest one.
        run: Option<String>,
        /// The number of the last record already read, 0 to read from the start.
        after: u64,
    },
    /// Stop the follow that is out.
    FollowStop,
    /// One read of the chosen bot's conversation list, run on the read worker.
    ListConversations {
        /// The bot the list belongs to.
        bot: BotId,
    },
    /// Leave the loop with this exit code.
    Quit {
        /// The exit code.
        code: i32,
    },
    /// Open this `http` or `https` link in the browser.
    OpenUrl {
        /// The link.
        url: String,
    },
    /// Put this text on the clipboard.
    Copy {
        /// The selected text.
        text: String,
    },
    /// Clear the terminal so the next frame is drawn whole.
    Redraw,
    /// Suspend to the shell, then draw whole and read again on return.
    Suspend,
    /// List the files the at-sign list offers, once per open, off the loop thread.
    ListFiles {
        /// The open the listing answers.
        id: u64,
    },
    /// Hand the terminal to the editor command on a file holding the draft, then put the file
    /// back as the draft and draw whole.
    OpenEditor {
        /// The editor command, its program first.
        command: Vec<String>,
        /// The draft the file starts with, its chips holding their whole pastes.
        draft: String,
    },
    /// Hand the terminal to the editor command on one file of the checkout, then draw whole.
    EditFile {
        /// The editor command, its program first.
        command: Vec<String>,
        /// The file the editor opens.
        path: std::path::PathBuf,
    },
}

/// The four scopes the screen writes.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Scope {
    /// `--scope once`.
    Once,
    /// `--scope deny`.
    Deny,
    /// `--scope always --expires <hours>`, the standing grant the prompt's grant row sends.
    Always(u32),
    /// `--scope bypass --expires <hours>`, the approval of every later question from the bot,
    /// except the four ungated kinds, that the prompt's bypass row sends.
    Bypass(u32),
}

/// How long the run of an answer given in the app waits, so that it can be taken back.
pub const HOLD_SECONDS: u32 = 10;

/// One answer and everything it is bound to.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AnswerCall {
    /// The answered item.
    pub id: ItemId,
    /// The text of the answer. On a batch answer this is the joined rendering, one line per
    /// question, which old readers and the receipt still read.
    pub text: String,
    /// One entry per question of a batch, in question order. Empty keeps the legacy single-text
    /// path, so no positional text is dropped for an ordinary answer.
    pub answers: Vec<PayloadAnswer>,
    /// The scope, absent for an answer that approves nothing.
    pub scope: Option<Scope>,
    /// The seconds the new run waits, absent to start it at once.
    pub hold: Option<u32>,
    /// The one place a standing permission covers, as `type:value`.
    pub target: Option<String>,
    /// The digest of the draft that was shown, for a proposal.
    pub shown: Option<String>,
}

/// What taking an answer back did.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TakeBack {
    /// The question is open again.
    Reopened,
    /// The new run had already started, so the answer stands.
    AlreadyStarted,
    /// The question ran out while its answer waited.
    Expired,
}

/// What taking a permission back did.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PermissionRevoked {
    /// The question that opened again, absent when none did.
    pub reopened: Option<ItemId>,
}

/// The six operator verbs the command menu sends through the write worker, each on one bot.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Verb {
    /// Run the bot now.
    Run,
    /// End the bot's run in flight.
    Stop,
    /// Hold the bot's runs after the lease.
    Pause,
    /// Lift a pause.
    Resume,
    /// Lift a disable.
    Enable,
    /// Stop every run of the bot.
    Disable,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

impl Verb {
    /// The bots CLI verb word.
    pub fn word(self) -> &'static str {
        match self {
            Verb::Run => "run",
            Verb::Stop => "stop",
            Verb::Pause => "pause",
            Verb::Resume => "resume",
            Verb::Enable => "enable",
            Verb::Disable => "disable",
        }
    }
}
