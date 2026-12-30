// ───────────────────────────────────────────────────────────────────
// MODULE: Screen State
// ───────────────────────────────────────────────────────────────────

//! The screen state and the questions the screen asks of it.

/// What needs the operator next: waiting items, bots in attention order and runs not seen yet.
mod attention;
/// The card that asks the operator, as a model without drawing.
pub mod card;
/// The chat's data and the questions the screen asks about it: searches, held asks and notices.
mod chat;

/// The key contexts the screen is in, the conditions a key row reads and the exit hint.
mod context;

/// The health page's data and the rows it draws from the status read.
mod health;

/// The help panel's data, groups and lines.
mod help;

/// The names the screen draws for a bot and a conversation, and the rename prompt.
mod identity;

/// The steps of finished runs, kept per run beside the one live store.
pub mod kept;

/// The steps of one run as they arrive, and the place the live view holds in them.
mod live;

/// The messages the loop reduces, the effects it returns and the replies they carry.
mod messages;

/// The answer panel's data and the rows its list shows.
mod overlay;

/// The command palette's data and its entries.
mod palette;

/// The status line, the outcome marks, the toasts and the counts the header, the status bar and the pane titles draw.
pub mod status;

/// The page of standing permissions and the page of another repository.
pub mod permissions;

/// The buttons on the screen and what the mouse does with them.
mod pointer;

/// The bots open as tabs above the page and the pages the inactive ones left behind.
mod tabs;

/// One bot's page as one timeline: the `show` read per bot and the order the page draws it in.
mod timeline;

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;

use crate::ids::{BotId, EpochMs, ItemId};
use crate::model::{
    ActivityGroup, BoardRow, InboxItem, Routine, StandingGrant, StatusPayload, StatusRow,
    Transcript,
};
use crate::style::metrics::{CHROME_ROWS, MIN_COLS, MIN_ROWS};

pub use attention::{
    baseline_seen, bot_mark, bot_working, bots_at_work, bots_by_attention, failed_draft,
    failed_runs, group_counts, group_of, next_card, next_needs_you, note_seen, preview,
    questions_unread, quiet_for, run_failed, shown_bot, shown_last_run_id, step_bot, step_order,
    unseen, unseen_count, waiting_items, waiting_walk, working_row, BotMark, Group,
    Outcome as PreviewOutcome, Preview, Step, QUIET_MS,
};
pub use chat::{
    chat_bots, chat_held, chat_held_step_words, chat_queued_line, chat_unanswered,
    file_list_filter, file_list_matches, file_list_passes, held_message, history_matches,
    letters_are_text, notice_key_label, own_turns, print_text, refusal_of, refusal_words,
    turn_words, words_for_shown, ChatFailed, ChatMode, ChatQueued, ChatSending, ChatView, FileList,
    HistorySearch, NoticeKey, TranscriptSearch,
};

pub(crate) use attention::{unread_question_at, waiting};
pub(crate) use chat::history_preview;
pub(crate) use timeline::{ask_run_id, ask_steps_held, item_run_id};

pub use context::{
    chat_fields_open, cond, context_stack, exit_hint_text, read_branch, ExitHint, EXIT_HINT_MS,
};

pub(crate) use context::detail_open;
use context::{cond_with, help_stack, stack_of};

pub use health::{
    change_setting, health_rows, health_stops, health_target, picked_health, picked_setting,
    reason_headline, run_input_bot, run_rows, settings_rows, sheet_asks_why, Health, HealthPick,
    HealthRow, Locks, PageInk, PageLead, RunRead, Setting, SettingRow, Settings, CALM_LINE,
};

pub use help::{help_groups, help_key_rows, help_lines, Help};

pub use identity::{
    bot_alias, bot_name, bot_name_with_id, bypass_until, conversation_title, rebuild_aliases,
    shown_title, trusted_aliases, RenamePrompt,
};

pub use kept::{KeptRun, KeptRuns, RUNS_KEPT};

pub use live::{
    live_matches, newer_run, step_count, step_place, step_text, FindRestore, Fold, FoundLines,
    LiveFind, LiveView, PagePart, Place, ReaderState, RunStep, StepLine, StepLineKind, StepRows,
    StepStore, Usage, STEPS_KEPT,
};

pub(crate) use live::{newest_run, opens_by_itself, working_run};

pub use messages::{
    AnswerCall, AnswerError, AnswerOk, ChatError, ChatOk, Effect, FailKind, FollowEnd, Msg,
    PageReads, Payload, PermissionRevoked, Read, ReadError, Scope, TakeBack, Verb, HOLD_SECONDS,
};

pub use overlay::{bypass_expiry, Overlay, OverlayView, Phase, Receipt};

pub use pointer::{Armed, Button};

pub use palette::{
    ask_line, initials_at, menu_bot, palette_armed, palette_listed, pass_offer, pause_verb,
    run_label, Command, ConfirmLine, MenuEntry, Palette, PASS_HOURS,
};

pub(crate) use palette::palette_keys;

pub use tabs::{
    capture_page, fresh_page, neighbour_after_close, restore_page, step_tab, tab_order, BotPage,
    BotTabs,
};

pub use timeline::{
    all_permissions, closing_line, folded_counts, last_run_standing, local_day, page_has_events,
    page_item_at, page_items, page_schedule, page_stale, page_unread, parked_item_id, run_length,
    run_standing, shown_timeline, utc_day, ClosingLine, PageItem, RunStanding, Shown, Timelines,
    Unread, ASK_WHY_HINT,
};

pub use status::{
    bot_count, finished_run, first_run, is_notice, open_count, read_failure_text, spinner_moving,
    working_count, Announced, AnsweredRow, Finished, LastSaid, Outcome, Source, StatusLine, Toast,
    FINISHED_MS, TOAST_MS,
};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// Whether the terminal has focus, as its focus reports last said.
///
/// Three states rather than a flag, because a terminal that never reports focus must keep the
/// screen's behaviour from before it asked: seen marks land and notices post, as they always did.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Focus {
    /// No report has arrived, so the screen does not know and acts as it did before it asked.
    #[default]
    Unknown,
    /// The last report said the terminal gained focus.
    Focused,
    /// The last report said the terminal lost focus.
    Unfocused,
}

/// The zone that holds the keys and so draws its picked row: the bots list layer or the page
/// under it. `open_list` and `close_list` write it together with `list_open`, so the list is open
/// exactly while the panel is the zone.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Zone {
    /// The shown bot's page, where the screen starts.
    #[default]
    Pane,
    /// The bots list layer, while it holds the keys.
    Panel,
}

/// The five states a data pane draws, derived and never stored.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PaneState {
    /// No read has landed and none has failed.
    Loading,
    /// No read has landed and one has failed.
    Error,
    /// A read landed and a later one failed.
    Stale,
    /// A read landed and the payload holds no row.
    Empty,
    /// A read landed and the payload holds at least one row.
    Rows,
}

/// The payload of one surface, with the bookkeeping a pane needs.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Remote<T> {
    /// The payload of the last successful read.
    pub rows: T,
    /// The state clock when the last successful read landed.
    pub last_ok_at: Option<EpochMs>,
    /// The composed failure line of the last failed read.
    pub error: Option<String>,
    /// A fetch for this surface is out and its reply has not landed.
    pub in_flight: bool,
    /// The generation of the newest fetch issued for this surface.
    pub generation: u64,
}

/// A terminal size in cells.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Size {
    /// The terminal's columns.
    pub cols: u16,
    /// The terminal's rows.
    pub rows: u16,
}

/// Everything the reducer reads and the view draws.
///
/// The instant a frame is built at and the zone it reads that instant in are both handed in, so a
/// test fixes them and nothing under a frame reaches the machine's own clock.
// The derived equality compares the two functions by address, which is all a test of a state ever
// wants and is never what tells one zone from another.
#[allow(unpredictable_function_pointer_comparisons)]
#[derive(Clone, Debug, PartialEq)]
pub struct State {
    /// The time the last tick carried, the only clock the reducer reads.
    pub now: EpochMs,
    /// The offset from UTC in seconds of an instant in the operator's time zone. The clock and the
    /// zone are read through this field, so a test keeps both fixed and the screen is drawn at a
    /// known time.
    pub local_offset: fn(EpochMs) -> i64,
    /// The first tick at or after this time issues a refresh.
    pub next_poll_at: EpochMs,
    /// Whether the last poll found nothing new, so the next one waits longer.
    pub quiet: bool,
    /// When a key, a click, a paste or a landed write last touched the screen.
    pub touched_at: Option<EpochMs>,
    /// The terminal's columns and rows from the last resize.
    pub size: Size,
    /// The `status --json` payload, read by the header.
    pub status: Remote<StatusPayload>,
    /// The aliases the screen may draw, by bot id, worked out from the status rows each time a
    /// read leaves them final, so a drawn name is one lookup.
    pub aliases: std::collections::BTreeMap<String, String>,
    /// The `activity --json` payload, read by the activity pane.
    pub activity: Remote<Vec<ActivityGroup>>,
    /// The `inbox --json` payload, read by the inbox pane and the overlay.
    pub inbox: Remote<Vec<InboxItem>>,
    /// The `routines --json` payload, read by the routines pane.
    pub routines: Remote<Vec<Routine>>,
    /// The `list --json` payload: every bot once with its group, schedule and next fire.
    pub board: Remote<Vec<BoardRow>>,
    /// The `grants list --json` payload: the permissions that stand, read each time the
    /// menu opens and after one is taken back.
    pub grants: Remote<Vec<StandingGrant>>,
    /// When a refresh last issued the grants read, so the poll reads them at most every
    /// `GRANTS_EVERY_MS` rather than on every pass.
    pub grants_read_at: Option<EpochMs>,
    /// The zone that holds the keys, which alone draws its picked row on the band.
    pub zone: Zone,
    /// Whether the bots list is open as a layer over the page. The conversation underneath keeps
    /// its draft, caret, scroll and mode while the layer is open.
    pub list_open: bool,
    /// The typed search of the bots list, which narrows it to the bots it matches.
    pub bots_search: String,
    /// The bot the pick of the bots list was put on, absent until it was moved. It moves apart
    /// from the shown bot, so moving it leaves the page as it is.
    pub bots_pick: Option<String>,
    /// The chosen bot's conversation, read by the chat pane.
    pub chat: Remote<Transcript>,
    /// The chat pane's bot, mode, draft, history, scroll and send in flight.
    pub chat_view: ChatView,
    /// The bots open as tabs above the page, the shown one among them, and the pages the others
    /// left behind.
    pub tabs: BotTabs,
    /// The run page that typing just left, as its bot and the line that would ask why its run
    /// failed, absent for a run that did not fail. It stands while the menu that typing opened does,
    /// so `/ask why` there is about that run and not about another one.
    pub left_run: Option<(BotId, Option<String>)>,
    /// Every bot's `show` read, which the bot page draws its schedule, runs and questions from.
    pub timelines: Timelines,
    /// The operator asked for the next question before the questions were read. Until that read
    /// lands or fails every key is held, because a key pressed now answers a question that is not
    /// on the screen yet and would otherwise land in the message box and go to the bot.
    pub question_owed: bool,
    /// The questions the operator closed to write a message. Each one waits closed until the
    /// operator opens it again, so no read takes the keys back from what they write.
    pub closed_questions: Vec<ItemId>,
    /// Whether the press being handled came too soon to be meant for the button under it: right
    /// after another press, with the window just brought to the front, or on a button that only
    /// just came to stand there. It is measured on the time of the presses, because the clock of
    /// this state stands still between two ticks.
    pub press_held: bool,
    /// The questions the operator put off with `Esc`, the one put off first at the front. The key to
    /// the next question shows each other one before it comes back to these.
    pub later_questions: Vec<ItemId>,
    /// The decision or choice overlay, when open.
    pub overlay: Option<Overlay>,
    /// The prompt's cursor, reset each time a prompt opens or closes.
    pub overlay_view: OverlayView,
    /// The line the last answer given on a card left on its bot's page.
    pub receipt: Option<Receipt>,
    /// The card that asks for a yes or a no, absent while none is open.
    pub card: Option<card::Card>,
    /// The page of standing permissions, absent while it is closed.
    pub permissions: Option<permissions::PermissionsPage>,
    /// The page of a question that waits in another repository, absent while it is closed.
    pub elsewhere: Option<permissions::ElsewherePage>,
    /// The other repository the pick of the bots list stands on, absent while it stands on a bot.
    pub panel_elsewhere: Option<permissions::ElsewherePage>,
    /// `Enter` means something else than on the last frame: the run ended while the question whether
    /// to stop it stood, or the menu now waits on a confirm line. It waits until a frame has shown
    /// what it does.
    pub footer_unseen: bool,
    /// The command menu, when open.
    pub palette: Option<Palette>,
    /// The help panel, absent while it is closed.
    pub help: Option<Help>,
    /// The health page, absent while it is closed.
    pub health: Option<Health>,
    /// The steps of the run the follow worker reads.
    pub steps: StepStore,
    /// The steps of finished runs, kept per run beside the live store.
    pub kept: KeptRuns,
    /// The live view, absent while it is closed.
    pub live: Option<LiveView>,
    /// The bots CLI does not know how to follow a run, so it is not asked again in this session.
    pub live_unsupported: bool,
    /// The run detail read the panel's preview keeps for the shown bot's last run, loaded through
    /// the same read the health sheet issues, so the preview draws its delivery block without the
    /// sheet open.
    pub preview_run: Option<RunRead>,
    /// How the screen was started, which the settings page reads back.
    pub settings: Settings,
    /// Whether the terminal has focus, unknown until its first focus report.
    pub focus: Focus,
    /// Whether the page's fields are open in the panel docked under the transcript.
    pub chat_detail: bool,
    /// The mouse is captured under `--mouse`, so help names the wheel and the click.
    pub mouse: bool,
    /// The screen draws no ground behind the box of a tool: without colour, in ASCII and at 16
    /// colours.
    pub flat_boxes: bool,
    /// The editor command `Ctrl+G` runs, read from `VISUAL` or `EDITOR` at start, absent when
    /// neither names one.
    pub editor: Option<Vec<String>>,
    /// The at-sign file list, absent while it is closed.
    pub file_list: Option<FileList>,
    /// The page's rename prompt, absent while it is closed.
    pub rename: Option<RenamePrompt>,
    /// How many file lists have opened, so a listing that lands after its list closed is dropped.
    pub file_lists_opened: u64,
    /// What the status row draws, the newest failure or warning.
    pub last_error: Option<StatusLine>,
    /// The run the newest Activity read saw finish, named on the status row for a few seconds.
    pub finished: Option<Finished>,
    /// The run a chat send named when it returned, so the Activity read that later sees that run
    /// finish does not name it a second time, however late that read lands.
    pub announced: Option<Announced>,
    /// The bots whose failed run stopped being news because the main pane showed them, which keep
    /// their place in the list until the walk or click sequence ends with any other key or click,
    /// so a walk through the list does not skip the bots that stood after them and a clicked line
    /// does not jump away.
    pub held_rank: Vec<String>,
    /// The typed answers a prompt held when the next-waiting key moved past it, by item and
    /// question, so its prompt opens on the same words when the walk comes back to it and
    /// words for one tab never land on another.
    pub answer_drafts: Vec<AnswerDraft>,
    /// The exit hint, drawn while a second exit key would quit.
    pub exit_hint: Option<ExitHint>,
    /// Items with an answer out and no reply back yet.
    pub pending_answers: Vec<ItemId>,
    /// The operator verbs sent and not answered yet, oldest first.
    pub pending_verbs: Vec<(Verb, BotId)>,
    /// Outcome words drawn on answered rows until a later inbox read.
    pub answered: Vec<AnsweredRow>,
    /// The newest answer given from this window to each bot.
    pub last_said: Vec<LastSaid>,
    /// The checkout passed as `--repo`, which names this screen's own identity.
    pub checkout: Option<String>,
    /// The branch the checkout has out, read once a read cycle on the read worker, absent outside
    /// a git checkout, on a detached head or when git could not be read.
    pub branch: Option<String>,
    /// The key the terminal takes to select text while the mouse is captured.
    pub select: crate::keys::SelectKey,
    /// The name the keyboard gives the Alt modifier, which a cue on the page reads.
    pub alt_key: crate::keys::AltKey,
    /// The screen has just opened on the page, so the first status read chooses a bot and
    /// focuses the composer.
    pub start_on_chat: bool,
    /// The identity of the status bot row whose path is the checkout, once a status read names one.
    pub own_identity: Option<String>,
    /// The needs-you items the last status read lists under another identity.
    pub foreign_items: Vec<ItemId>,
    /// The open inbox items the last good inbox read counted, absent before the first one.
    pub open_count: Option<usize>,
    /// Each bot with the id of the last run the operator has seen for it, so a run that ended
    /// since reads as unseen until the bot is shown.
    pub seen_runs: Vec<(String, String)>,
    /// Whether a status read has set the seen runs yet, so only the first read's runs count as
    /// seen and a bot a later read adds brings its finished run in as news.
    pub seen_baselined: bool,
    /// The in-app text selection, absent while nothing is selected.
    pub selection: Option<Selection>,
    /// The full-screen transcript viewer's first drawn line, absent while the viewer is closed.
    pub viewer: Option<usize>,
    /// The reverse history search over the chat history, absent while it is closed.
    pub history_search: Option<HistorySearch>,
    /// The search over the Chat transcript, absent while it is closed.
    pub transcript_search: Option<TranscriptSearch>,
    /// The body cell the left button went down on, which a drag selects from.
    pub press: Option<(u16, u16)>,
    /// The cell the pointer stands on, absent until it moved and while the window has no focus.
    pub pointer: Option<(u16, u16)>,
    /// The button under the pointer, as the last frame drew it.
    pub hover: Option<Button>,
    /// What the left button went down on, absent while it is up.
    pub armed: Option<Armed>,
    /// The short line a copy leaves on the status row, until its time runs out.
    pub toast: Option<Toast>,
    /// Whether the menu's `print` ran, so a clean exit writes the shown conversation to the shell.
    pub print_on_exit: bool,
}

/// What a prompt held for one question of one item while its card was away.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct AnswerDraft {
    /// The item the draft belongs to.
    pub item: ItemId,
    /// The question it was typed for, `q1` on a card with one question.
    pub question: String,
    /// The words typed for that question.
    pub text: String,
    /// The note typed beside those words.
    pub note: String,
}

/// One selection: the cell the drag began on, the cell it reached, and the body it stays in.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Selection {
    /// The cell the selection began on, column then row.
    pub anchor: (u16, u16),
    /// The cell the selection reached, column then row.
    pub head: (u16, u16),
    /// The body the selection stays inside.
    pub region: Rect,
}

/// A state that has read no clock, holds nothing and reads UTC, which is where the binary starts
/// before the first tick and every caller starts in a test.
impl Default for State {
    fn default() -> State {
        State {
            now: 0,
            local_offset: utc,
            next_poll_at: 0,
            quiet: false,
            touched_at: None,
            size: Default::default(),
            status: Default::default(),
            aliases: Default::default(),
            activity: Default::default(),
            inbox: Default::default(),
            routines: Default::default(),
            board: Default::default(),
            grants: Default::default(),
            grants_read_at: None,
            zone: Zone::Pane,
            list_open: false,
            bots_search: String::new(),
            bots_pick: None,
            chat: Default::default(),
            chat_view: Default::default(),
            tabs: BotTabs::default(),
            left_run: None,
            timelines: Default::default(),
            question_owed: false,
            closed_questions: Default::default(),
            press_held: false,
            later_questions: Vec::new(),
            overlay: Default::default(),
            overlay_view: Default::default(),
            receipt: None,
            card: None,
            permissions: None,
            elsewhere: None,
            panel_elsewhere: None,
            footer_unseen: false,
            palette: Default::default(),
            help: Default::default(),
            health: None,
            steps: StepStore::default(),
            kept: KeptRuns::default(),
            live: None,
            live_unsupported: false,
            preview_run: None,
            settings: Settings::default(),
            focus: Focus::Unknown,
            chat_detail: false,
            flat_boxes: false,
            mouse: false,
            editor: None,
            file_list: None,
            rename: None,
            file_lists_opened: 0,
            last_error: Default::default(),
            finished: Default::default(),
            announced: None,
            held_rank: Vec::new(),
            answer_drafts: Vec::new(),
            exit_hint: Default::default(),
            pending_answers: Default::default(),
            pending_verbs: Default::default(),
            answered: Default::default(),
            last_said: Vec::new(),
            checkout: Default::default(),
            branch: None,
            select: Default::default(),
            alt_key: Default::default(),
            start_on_chat: Default::default(),
            own_identity: Default::default(),
            foreign_items: Default::default(),
            open_count: Default::default(),
            seen_runs: Vec::new(),
            seen_baselined: false,
            selection: None,
            viewer: None,
            history_search: None,
            transcript_search: None,
            press: None,
            pointer: None,
            hover: None,
            armed: None,
            toast: None,
            print_on_exit: false,
        }
    }
}

/// The zone a state reads until the caller installs the machine's own, which is UTC.
///
/// A zone that returns zero keeps a default state's times in the instant it was handed, so a test
/// reads the same cells on every host.
pub(crate) fn utc(_: EpochMs) -> i64 {
    0
}

/// How many rows a payload holds, so a pane state can tell empty from full.
pub trait RowCount {
    /// The number of rows the payload holds.
    fn row_count(&self) -> usize;
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

impl<T> RowCount for Vec<T> {
    fn row_count(&self) -> usize {
        self.len()
    }
}

impl RowCount for StatusPayload {
    fn row_count(&self) -> usize {
        self.rows.len()
    }
}

impl RowCount for Transcript {
    fn row_count(&self) -> usize {
        self.messages.len()
    }
}

impl<T: RowCount> Remote<T> {
    /// Derives the pane state from the last read, the last failure and the rows.
    pub fn pane_state(&self) -> PaneState {
        match (self.last_ok_at, self.error.is_some()) {
            (None, false) => PaneState::Loading,
            (None, true) => PaneState::Error,
            (Some(_), true) => PaneState::Stale,
            (Some(_), false) => {
                if self.rows.row_count() == 0 {
                    PaneState::Empty
                } else {
                    PaneState::Rows
                }
            }
        }
    }
}

impl State {
    /// Whether the screen names a checkout and no status read has landed yet, so no other read can
    /// be filtered to its own rows.
    pub fn identity_pending(&self) -> bool {
        self.checkout.is_some() && self.status.last_ok_at.is_none()
    }

    /// Whether the health sheet shows one run's detail, which takes the whole screen and draws
    /// as a short conversation with the page's footer under it.
    pub fn run_sheet(&self) -> bool {
        self.health
            .as_ref()
            .is_some_and(|health| health.run.is_some())
    }

    /// Whether the health list proper stands, rather than the settings list or one run's sheet:
    /// the list itself names the channels that do not listen and the bots that wait.
    pub fn health_list_stands(&self) -> bool {
        self.health
            .as_ref()
            .is_some_and(|open| !open.settings && open.run.is_none())
    }

    /// Whether the terminal is too small to draw the screen.
    pub fn too_small(&self) -> bool {
        self.size.cols < MIN_COLS || self.size.rows < MIN_ROWS
    }

    /// The text rows a pane holds once the bands and the pane's own rules are taken. A
    /// conversation holds every row of the terminal, since no band, rule or margin stands around
    /// it.
    pub fn body_rows(&self) -> usize {
        if self.conversation() {
            return usize::from(self.size.rows);
        }
        // The pane's own rules take a row above and below its text, and a titled frame's rule
        // under the header line one more. A titled pane draws a rule under its title row, so its
        // text starts one row lower, the inset the drawing takes. A titled frame always leaves the
        // page more rows than that rule needs, so the row is taken whenever the frame is titled.
        usize::from(self.band_rows()).saturating_sub(2 + usize::from(self.title_row()))
    }

    /// The rows of the body band between the header line and the status bar, less a titled
    /// frame's rule under the header.
    fn band_rows(&self) -> u16 {
        self.size
            .rows
            .saturating_sub(CHROME_ROWS)
            .saturating_sub(u16::from(self.title_row()))
    }

    /// Whether the shown screen is a conversation: the chat page with or without an open
    /// question, while no sheet, menu or view covers it. The conversation draws over the whole
    /// terminal, with no header line, no bots column, no pane title row, no outer rules, no key
    /// legend row and no side margin.
    pub fn conversation(&self) -> bool {
        !self.run_sheet()
            && self.live.is_none()
            && self.health.is_none()
            && self.help.is_none()
            && self.permissions.is_none()
            && self.elsewhere.is_none()
    }

    /// Whether the bots list draws over the page. The list is a layer that `list_open` holds, not
    /// a view that replaces the page in a narrow window.
    pub fn list_shown(&self) -> bool {
        self.list_open
    }

    /// The other repository the pick of the bots list stands on, while the list holds the keys.
    pub fn picked_elsewhere(&self) -> Option<&permissions::ElsewherePage> {
        self.panel_elsewhere
            .as_ref()
            .filter(|_| self.zone == Zone::Panel && self.chat_view.mode == ChatMode::Main)
    }

    /// Whether the frame gives each pane a title row of its own under a rule beneath the header
    /// strip, which costs the body one row. A conversation draws no title row: it is the whole
    /// terminal.
    pub fn title_row(&self) -> bool {
        !self.conversation() && crate::style::metrics::titles_rows(self.size.rows)
    }

    /// Whether a status read names a bot for the list to show.
    pub fn has_bots(&self) -> bool {
        self.status.rows.rows.iter().any(|row| row.kind == "bot")
    }
}

/// Opens the bots list as a layer over the page and gives it the keys.
///
/// Together with `close_list` this is the only code that writes `list_open`, and it writes the
/// zone in the same breath, so the list and the zone that holds the keys never disagree: the list
/// is open exactly while the panel is the zone.
pub fn open_list(state: &mut State) {
    state.bots_search.clear();
    state.bots_pick = None;
    state.panel_elsewhere = None;
    state.list_open = true;
    state.zone = Zone::Panel;
}

/// Closes the bots list and gives the keys back to the page. The conversation underneath kept its
/// draft, caret, scroll and mode while the layer was open, so it draws again as it was left.
pub fn close_list(state: &mut State) {
    state.list_open = false;
    state.zone = Zone::Pane;
}

/// Whether a name holds the typed search, case aside. An empty search holds everywhere.
pub fn search_matches(name: &str, search: &str) -> bool {
    name.to_lowercase().contains(&search.to_lowercase())
}

/// The bots the list draws under its typed search, in attention order. A bot matches by the name
/// the screen draws for it or by its id.
pub fn listed_bots(state: &State) -> Vec<&StatusRow> {
    bots_by_attention(state)
        .into_iter()
        .filter(|row| {
            search_matches(&bot_name(state, &row.bot_id), &state.bots_search)
                || search_matches(&row.bot_id, &state.bots_search)
        })
        .collect()
}

/// How many bots wait on an answer, whatever the search shows.
pub fn bots_waiting(state: &State) -> usize {
    bots_by_attention(state)
        .into_iter()
        .filter(|row| group_of(state, row) == Group::NeedsYou)
        .count()
}

/// The bot the pick of the bots list stands on: where it was put, else the shown bot, else the
/// first one listed. None while the search matches no bot or the pick stands on another
/// repository.
pub fn picked_bot(state: &State) -> Option<&str> {
    if state.picked_elsewhere().is_some() {
        return None;
    }
    let listed = listed_bots(state);
    let shown = state.chat_view.bot.as_ref().map(|bot| bot.0.as_str());
    [state.bots_pick.as_deref(), shown]
        .into_iter()
        .flatten()
        .find_map(|wanted| listed.iter().find(|row| row.bot_id == wanted))
        .or_else(|| listed.first())
        .map(|row| row.bot_id.as_str())
}

/// The state the screen opens in: the page, waiting for the first status read to choose a bot and
/// focus the composer.
pub fn start_state(checkout: Option<String>) -> State {
    State {
        checkout,
        start_on_chat: true,
        ..State::default()
    }
}
