// ───────────────────────────────────────────────────────────────────
// MODULE: Card
// ───────────────────────────────────────────────────────────────────

//! The card that asks the operator, as a model without drawing: its title and answers, what was
//! read, what is chosen, the words, the last line, the rows each part gets and what happens after
//! `Enter`.
//!
//! The card decides nothing about a question. It draws what the runtime sent, and a field the
//! runtime left out opens no yes and no permission. Text from a bot comes in ready to draw.
//!
//! One frame and one key go like this. The drawing code asks for a [`Plan`] and draws it. After the
//! frame it hands a [`Frame`] to [`Card::drawn`]. Keys that arrive before that call act on what the
//! operator could not see yet, so [`Card::press_enter`] drops them.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::BTreeMap;

use crate::ids::{EpochMs, ItemId};
use crate::model::PayloadAnswer;
use crate::text::age::{short_date, span};
use crate::text::shown::{self, Role};
use crate::text::{clip, strip_hidden, wrap, wrap_words};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The ends a permission can take, in hours, shortest first.
const HOURS: [u32; 4] = [1, 4, 8, 24];

/// How many questions one permission answers at most. The runtime holds the same limit.
const PERMISSION_USES: u32 = 20;

/// The most characters the operator's words may hold, counted as the runtime counts them.
const WORDS_MAX: usize = 2_000;

/// How long a card that opened by itself takes no number. The clock moves about once a second at
/// rest, so what it says can be a second old. Two of its seconds always hold a real one.
const QUIET_MS: i64 = 2_000;

const HOUR_MS: i64 = 3_600_000;

/// The cells in front of an answer: the mark, a blank, the number and two blanks.
const ANSWER_INDENT: usize = 5;

/// The cells in front of the operator's words: the answer's own indent, the sign and a blank.
const WORDS_INDENT: usize = ANSWER_INDENT + 2;

/// The rows the line for words always has.
const WORDS_ROWS: usize = 2;

/// The most rows the line for words takes in the window.
const WORDS_ROWS_MAX: usize = 6;

/// The rows under the answers in the box of a card that takes words.
const BOX_FOOT: usize = 4;

/// The fewest rows evidence folds to while the rest of the card stands whole.
const FOLDED_ROWS: usize = 3;

/// A blank that keeps a value in one piece when its row wraps.
const HARD_BLANK: char = '\u{a0}';

// ───────────────────────────────────────────────────────────────────
// 3. WHAT THE RUNTIME SENT
// ───────────────────────────────────────────────────────────────────

/// The clock the operator lives by.
#[derive(Clone, Copy, Debug)]
pub struct Clock {
    /// Now.
    pub now: EpochMs,
    /// The zone's offset at an instant, in seconds.
    pub offset: fn(EpochMs) -> i64,
}

/// What one card is about.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Facts {
    /// The item the answer goes to.
    pub item: ItemId,
    /// The bot's name, ready to draw.
    pub bot: String,
    /// The question and what is shown, as they came. The card only sees when they change, because
    /// a yes counts for the text that was read.
    pub text: String,
    /// The place of this question among those that wait, and how many wait.
    pub place: Option<(usize, usize)>,
    /// When the question can no longer be answered.
    pub expires_at: Option<EpochMs>,
    /// Which card it is.
    pub sort: Sort,
    /// Every question of a batch in order, beside the sort of the first one. Empty when the
    /// payload carried no batch list, where the sort alone carries the one question.
    pub questions: Vec<BatchQuestion>,
}

/// One question of a batch, with the ask of that question alone.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct BatchQuestion {
    /// `q1` to `q8` in the order the bot printed them.
    pub id: String,
    /// The question as the bot asked it.
    pub text: String,
    /// Whether an answer is required.
    pub required: bool,
    /// What this question asks, offers and shows.
    pub ask: Ask,
}

/// Which card it is.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Sort {
    /// A question of a bot.
    Ask(Box<Ask>),
    /// A fact the bot wants to remember.
    Memory,
    /// A skill the bot wants to add.
    Skill {
        /// The state of its text.
        draft: Draft,
    },
    /// A test the bot wants to keep.
    Test {
        /// The digest of the draft that is shown, when the runtime sent one.
        digest: Option<String>,
        /// Whether its text came, so there is something to read before a yes.
        readable: bool,
    },
    /// A run that failed.
    Failed,
    /// The git config changed during a run.
    Warning {
        /// The local time of the run, when it is known.
        run_at: Option<String>,
    },
    /// A bot that was switched off after repeated failures.
    SwitchedOff {
        /// How many permissions end when it is switched on again. Zero when none does.
        permissions: usize,
    },
    /// A bot that is paused because it spent its money.
    SpendPaused,
}

/// The text of a proposed skill.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Draft {
    /// It can be read. The answer carries this digest, so it counts for these bytes only.
    Ready {
        /// The digest of the draft file.
        digest: String,
    },
    /// Its description is still the line the runtime wrote.
    Placeholder,
    /// There is no text to read or no digest to bind an answer to.
    Missing,
}

/// A question of a bot.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Ask {
    /// What the question asks for, absent from an older runtime.
    pub asks: Option<Asks>,
    /// The replies the bot offers.
    pub replies: Vec<String>,
    /// What each reply means, beside its reply. Empty where no reply carries a description, and
    /// never part of an answer.
    pub descriptions: Vec<Option<String>>,
    /// Whether a plain question without replies can be answered with yes or no. Absent means the
    /// runtime did not say, and then only the operator's own words are offered.
    pub yes_no: Option<bool>,
    /// What is shown beside the question.
    pub shows: Shows,
    /// Whether a stored secret was taken out of the action, absent from an older runtime.
    pub masked: Option<bool>,
    /// Whether only a part of the action arrived.
    pub cut: bool,
    /// The kind for `hello wants to delete`.
    pub kind: Option<Kind>,
    /// The kinds the runtime found in the command, absent without a command.
    pub command_kinds: Option<Vec<Kind>>,
    /// How the command and the question differ.
    pub clash: Option<Clash>,
    /// Whether letters of the command or of a receiver only look like a to z.
    pub odd_letters: bool,
    /// Where the command would run.
    pub runs_in: Option<Whereabouts>,
    /// What a permission would cover, absent from an older runtime.
    pub standing: Option<Standing>,
    /// Why an earlier permission did not answer this question.
    pub again: Option<Again>,
    /// The change the run left behind.
    pub change: Change,
}

/// What a question asks for.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Asks {
    /// A yes to an action.
    Approval,
    /// An answer, which approves nothing.
    Answer,
}

/// What is shown beside the question.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Shows {
    /// Nothing.
    #[default]
    Nothing,
    /// A command and how many lines it has.
    Command {
        /// The lines of the command.
        lines: usize,
    },
    /// A plan and how many steps it has.
    Plan {
        /// The steps of the plan.
        steps: usize,
    },
    /// Fields with their values.
    Details,
}

/// A kind of action.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    /// Deletes something.
    Delete,
    /// Sends a message.
    Send,
    /// Shares something.
    Share,
    /// Posts something.
    Post,
    /// Merges a branch.
    Merge,
    /// Deploys something.
    Deploy,
    /// Pays money.
    Pay,
    /// Uses a secret.
    Credentials,
}

impl Kind {
    /// The kind a word of the runtime names. A word this app does not know is no kind.
    pub fn from_raw(raw: &str) -> Option<Self> {
        Some(match raw {
            "delete" => Kind::Delete,
            "send" => Kind::Send,
            "share" => Kind::Share,
            "post" => Kind::Post,
            "merge" => Kind::Merge,
            "deploy" => Kind::Deploy,
            "pay" => Kind::Pay,
            "credentials" => Kind::Credentials,
            _ => return None,
        })
    }

    /// The deed after `wants to`.
    fn deed(self) -> &'static str {
        match self {
            Kind::Pay => "pay",
            Kind::Credentials => "use a secret",
            other => other.noun(),
        }
    }

    /// The word after `This is a`.
    fn noun(self) -> &'static str {
        match self {
            Kind::Delete => "delete",
            Kind::Send => "send",
            Kind::Share => "share",
            Kind::Post => "post",
            Kind::Merge => "merge",
            Kind::Deploy => "deploy",
            Kind::Pay => "payment",
            Kind::Credentials => "use of a secret",
        }
    }

    /// Whether no permission ever answers this kind.
    fn always_asks(self) -> bool {
        matches!(
            self,
            Kind::Merge | Kind::Deploy | Kind::Pay | Kind::Credentials
        )
    }
}

/// How the command and the question differ.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Clash {
    /// Which row says it.
    pub row: ClashRow,
    /// The kind of the command.
    pub command: Option<Kind>,
    /// The kind of the question.
    pub question: Option<Kind>,
}

/// Which row says how the command and the question differ.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ClashRow {
    /// The command does another thing than the question says.
    Other,
    /// The command does a second thing too.
    Also,
    /// The question does not name what the command does.
    Unsaid,
    /// The command does not show what the question names.
    NotShown,
}

/// Where the command would run.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Whereabouts {
    /// Whether it is a copy of the bot rather than the operator's own checkout.
    pub copy: bool,
    /// The folder, ready to draw.
    pub path: String,
    /// The branch, when it is known.
    pub branch: Option<String>,
}

/// What a permission would cover.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Standing {
    /// This question can get one.
    Offer {
        /// What it covers.
        covers: Covers,
        /// The longest end the runtime takes, in hours.
        max_hours: u32,
    },
    /// This question gets none, with the runtime's word for the reason.
    None {
        /// The runtime's word.
        because: String,
    },
}

/// What a permission covers.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Covers {
    /// The exact action that is shown.
    Action,
    /// Each action of one kind that goes to one place.
    Place {
        /// The kind of action.
        kind: Kind,
        /// The type of the place, as the runtime names it.
        place: String,
        /// The place, ready to draw. It is the text the answer sends back too.
        value: String,
    },
    /// Something this app has no words for, so it offers nothing.
    Unknown,
}

/// Why an earlier permission did not answer.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Again {
    /// The bot changed.
    BotChanged,
    /// It was used as often as it could be.
    UsedUp,
    /// It ended at this instant.
    Expired(Option<EpochMs>),
    /// The run read text that looks unsafe.
    UnsafeText,
    /// It names another place.
    OtherPlace,
    /// It holds in another checkout.
    OtherCheckout,
    /// It covers another command.
    OtherAction,
}

/// The change the run left behind.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub enum Change {
    /// None, so there is no block.
    #[default]
    None,
    /// It is still being read.
    Reading,
    /// It was read.
    Read {
        /// How many files changed.
        files: usize,
        /// How many lines came.
        added: Option<u64>,
        /// How many lines went.
        removed: Option<u64>,
    },
    /// Too many files changed to count them.
    TooLarge,
    /// It could not be read.
    Failed,
    /// The bot works without a copy, so nothing was measured.
    NotMeasured,
}

// ───────────────────────────────────────────────────────────────────
// 4. WHAT THE CARD SHOWS
// ───────────────────────────────────────────────────────────────────

/// One answer of a card.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Answer {
    /// Yes.
    Yes,
    /// Yes with a permission for later.
    Standing,
    /// No.
    No,
    /// The reply at this index.
    Reply(usize),
    /// Words in place of the answers above.
    Other,
    /// Words, the only answer there is.
    Own,
    /// Close a notice.
    Seen,
    /// Switch the bot on again.
    SwitchOn,
    /// Leave the bot off.
    LeaveOff,
    /// Let the bot go on.
    GoOn,
    /// Leave the bot paused.
    LeavePaused,
}

/// Whether an answer can be chosen.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Gate {
    /// It can be chosen.
    Open,
    /// It can be chosen once everything was read.
    Locked,
    /// It can never be chosen on this card.
    Never,
}

/// The words of an answer.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Label {
    /// The words.
    text: String,
    /// The value behind the words that `←→` changes.
    value: Option<String>,
}

impl Label {
    fn plain(text: impl Into<String>) -> Self {
        Self {
            text: text.into(),
            value: None,
        }
    }

    /// The answer in one line. `marks` stand around the value of a chosen answer. The value reads
    /// as one control, so it breaks only where a row of `width` cells cannot hold it.
    fn line(&self, marks: Option<(char, char)>, width: usize) -> String {
        match (&self.value, marks) {
            (None, _) => self.text.clone(),
            (Some(value), None) => format!("{} {value}", self.text),
            (Some(value), Some((open, close))) => {
                let mut whole = format!("{open} {value} {close}");
                if whole.chars().count() <= width {
                    whole = whole.replace(' ', &HARD_BLANK.to_string());
                }
                format!("{} {whole}", self.text)
            }
        }
    }

    /// The rows of the answer at a width, the value kept in one row where a row can hold it. The
    /// plan counts these rows and the frame draws them, so no blank row stands under an answer.
    pub fn rows(&self, width: usize, marks: Option<(char, char)>) -> Vec<String> {
        wrap_words(&self.line(marks, width), width)
            .into_iter()
            .map(|row| row.replace(HARD_BLANK, " "))
            .collect()
    }

    /// The answer cut to one row.
    pub fn cut(&self, width: usize, ellipsis: &str) -> String {
        clip(&self.line(None, width), width, ellipsis)
    }
}

/// One answer as the card shows it.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Row {
    /// The number that chooses it, counted from one.
    pub number: usize,
    /// The answer.
    pub answer: Answer,
    /// Its words.
    pub label: Label,
    /// Whether it can be chosen.
    pub gate: Gate,
}

/// The title of a card.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Title {
    /// The word.
    pub word: &'static str,
    /// `2 of 2`, only while more than one question waits.
    pub place: Option<(usize, usize)>,
}

/// How long the question can still be answered.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Deadline {
    /// The words beside who wants what.
    pub text: String,
    /// The words in the title of a card without room.
    pub short: String,
    /// Whether less than an hour is left.
    pub last_hour: bool,
}

/// A row that says something about the command or the question.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Note {
    /// The words.
    pub text: String,
    /// Whether it warns. A warning must be drawn before a yes.
    pub warns: bool,
}

/// The line on what happens next.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LastLine {
    /// Whether the line opens with `Not sent.`, the only words of it in red.
    pub not_sent: bool,
    /// The whole line.
    pub text: String,
}

/// Why no yes can be given at all.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Gap {
    /// The runtime left out what a yes needs.
    OldRuntime,
    /// A secret was taken out of the action.
    Masked,
    /// A part of the action is missing.
    Cut,
    /// The description of the skill is not written.
    Placeholder,
    /// There is no text to read.
    NoText,
    /// The question asks for an approval inside a batch, where no action stands shown for it.
    BatchApproval,
}

/// Why no yes can be given now.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Lock {
    /// It can be given.
    Free,
    /// Never on this card.
    Never(Gap),
    /// A part of the text was not drawn yet.
    Unread,
    /// The change is still being read.
    Waiting,
    /// Nothing says yet where the command would run.
    NoPlace,
    /// A file name was not drawn yet.
    UnreadNames,
}

// ───────────────────────────────────────────────────────────────────
// 5. WHAT WAS READ
// ───────────────────────────────────────────────────────────────────

/// A part of the card that must be drawn before a yes.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Part {
    /// Who asks and the question.
    Question,
    /// The command, the details, the plan or the text of a draft.
    Action,
    /// The rows in the warning ink under the command.
    Warning,
    /// The changed files, counted in names and not in rows, or the one row that says why there are
    /// none.
    Change,
    /// All of it in one area that scrolls, on a card without room.
    All,
}

/// The rows of one part that a frame drew.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Drawn {
    /// The part.
    pub part: Part,
    /// The cells its rows wrap to. File names pass zero, because a name counts at any width.
    pub width: usize,
    /// All its rows.
    pub of: usize,
    /// The first row drawn.
    pub start: usize,
    /// One past the last row drawn.
    pub end: usize,
}

/// What one frame showed of the card.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Frame {
    /// [`Card::turn`] of the card the frame drew.
    pub turn: u64,
    /// The parts it drew.
    pub parts: Vec<Drawn>,
    /// Whether text was longer than its room, so the arrows scroll it.
    pub scrolls: bool,
    /// What the frame drew as chosen. Absent where the chosen answer, what it rests on or the last
    /// line did not stand on the screen as far as a key needs them.
    pub choice: Option<Choice>,
}

/// What stands chosen on a card, so a frame can say what it showed.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Choice {
    /// No answer is chosen.
    Nothing,
    /// One answer.
    Answer {
        /// Its number.
        number: usize,
        /// The answer.
        answer: Answer,
        /// The end a standing permission names.
        hours: u32,
    },
    /// The set the Send screen of a batch lists.
    Set(Vec<PayloadAnswer>),
}

/// How far one part was read.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
struct Read {
    width: usize,
    of: usize,
    upto: usize,
    done: bool,
}

/// What was read so far.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
struct Reading {
    parts: BTreeMap<Part, Read>,
    /// Some part took more than one frame.
    paged: bool,
}

impl Reading {
    fn draw(&mut self, drawn: &Drawn) {
        let read = self.parts.entry(drawn.part).or_default();
        // A part that was read stays read while the window keeps its size, since each of its rows
        // was on the screen. A new size starts the reading over.
        if read.done {
            return;
        }
        if read.width != drawn.width || read.of != drawn.of {
            *read = Read {
                width: drawn.width,
                of: drawn.of,
                ..Read::default()
            };
        }
        // A frame that skips a row adds nothing, because the skipped row was never on the screen.
        if drawn.start <= read.upto {
            read.upto = read.upto.max(drawn.end);
        }
        read.done = read.upto >= read.of;
        self.paged |= !read.done;
    }

    fn has(&self, part: Part) -> bool {
        let done = |part| self.parts.get(&part).is_some_and(|read: &Read| read.done);
        done(part) || done(Part::All)
    }

    /// Forgets the change and nothing else.
    fn forget_change(&mut self) {
        if self.has(Part::All) {
            for part in [Part::Question, Part::Action, Part::Warning] {
                self.parts.entry(part).or_default().done = true;
            }
        }
        self.parts.remove(&Part::All);
        self.parts.remove(&Part::Change);
    }
}

/// The rows a frame draws of a text that scrolls.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct View {
    /// The first row drawn.
    pub start: usize,
    /// One past the last row drawn.
    pub end: usize,
    /// Whether the row `↑ N more` stands above.
    pub above: bool,
    /// Whether the row `↓ N more` stands below.
    pub below: bool,
}

/// Places a text of `of` rows in `room` rows with `top` first. `mark_above` is false in the area
/// all parts share while no row of the command is above it, since that area has no row to spare
/// for what was read already.
///
/// `end` is the `top` of the next page, so paging draws each row.
pub fn view(of: usize, room: usize, top: usize, mark_above: bool) -> View {
    if of <= room {
        return View {
            start: 0,
            end: of,
            above: false,
            below: false,
        };
    }
    let marks = room >= 2;
    let last_rows = room - usize::from(marks && mark_above);
    let last_top = of - last_rows;
    if top >= last_top {
        return View {
            start: last_top,
            end: of,
            above: marks && mark_above,
            below: false,
        };
    }
    // With two rows the one below matters more: it says that something is still unread.
    let above = mark_above && top > 0 && room >= 3;
    let rows = room - usize::from(marks) - usize::from(above);
    View {
        start: top,
        end: top + rows,
        above,
        below: marks,
    }
}

// ───────────────────────────────────────────────────────────────────
// 6. WHAT A KEY DOES
// ───────────────────────────────────────────────────────────────────

/// How the card opened.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Opening {
    /// The operator opened it.
    Asked,
    /// It opened by itself at this instant.
    Itself(EpochMs),
    /// The operator wrote these words for this question while it rested in the talk.
    Words(String),
    /// The operator opened it while a draft for something else stands in the message box.
    Draft,
}

/// Where a typed character went.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Typed {
    /// It chose an answer.
    Chose,
    /// It went into the operator's words.
    Words,
    /// It belongs into the message box, and the card closes.
    MessageBox,
    /// It does nothing.
    Nothing,
}

/// What `Enter` does.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Enter {
    /// Nothing.
    Nothing,
    /// It shows the next rows.
    ReadOn,
    /// It takes the typed word away, chooses this number and sends nothing.
    Choose(usize),
    /// It shows the operator's words on the send line and sends nothing yet.
    ConfirmWords,
    /// On a batch question tab it puts this answer aside and shows the next question. On the last
    /// one it shows the required question that is still open.
    Advance,
    /// It closes the note editor of this tab and sends nothing.
    FinishNote,
    /// It sends this.
    Send(Reply),
}

/// What `Esc` does.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Esc {
    /// Nothing is chosen any more. The words are kept.
    Change,
    /// The opened evidence folds.
    Fold,
    /// The card closes and the question waits.
    Later,
    /// A card that takes no answer closes.
    Close,
}

/// What the arrows up and down do.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Arrows {
    /// Nothing.
    Nothing,
    /// They move the highlight over the answers.
    Choose,
    /// They scroll the text.
    Scroll,
    /// They move the caret and leave the words at their ends through [`Card::leave_words`].
    Words,
}

/// What leaves the app.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Reply {
    /// An answer to the item.
    Answer {
        /// The text of the answer.
        text: String,
        /// The scope it is given with.
        scope: Scope,
        /// The digest of the draft that was shown.
        shown: Option<String>,
    },
    /// The whole set of answers to a batch. `text` is the joined rendering old readers read.
    Batch {
        /// One `q1: words` line per question.
        text: String,
        /// One entry per question, in question order.
        answers: Vec<PayloadAnswer>,
    },
    /// Switch the bot on and then close the item.
    SwitchOn,
    /// Let the bot go on and then close the item.
    GoOn,
}

/// The scope of an answer.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Scope {
    /// None is named, since the answer approves nothing.
    Plain,
    /// This once.
    Once,
    /// Not at all.
    Deny,
    /// This once and later ones like it.
    Always {
        /// How long the permission stands.
        hours: u32,
        /// The type and the value of the one place it covers.
        target: Option<(String, String)>,
    },
}

/// What the app must do after a refused answer.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum After {
    /// Nothing. The card says it.
    Nothing,
    /// Read the question again and tell the card through [`Card::found`] or [`Card::end`].
    ReadAgain,
}

/// What reading the question again found.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Found {
    /// The question is still open.
    StillOpen,
    /// It could not be read.
    Unreadable,
    /// It takes no answer any more. The same answer closes the card and never comes here.
    Ended(Ended),
}

/// Why a question takes no answer any more.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Ended {
    /// Nobody answered in time.
    Expired,
    /// Somebody answered it.
    Answered {
        /// Their name, or nothing when it was the operator somewhere else.
        by: Option<String>,
        /// When.
        at: EpochMs,
        /// What they said.
        said: Said,
    },
    /// It was withdrawn, with the runtime's word for the cause.
    Withdrawn(Option<String>),
}

/// What an answer said.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Said {
    /// Yes.
    Yes,
    /// No.
    No,
    /// These words.
    Words(String),
}

/// Where the card is.
#[derive(Clone, Debug, PartialEq, Eq)]
enum Phase {
    /// It takes an answer.
    Open,
    /// This answer is on its way. It is kept here, because a newer reading of the question can take
    /// the choice away meanwhile.
    Sending(Option<Answer>),
    /// Nobody replied, and the app looks what arrived.
    Checking,
    /// It is not known what arrived.
    Unknown,
    /// The answer did not land. The choice stays and `Enter` sends it again when `again` holds.
    NotSent { text: String, again: bool },
    /// The answer was refused for good.
    Refused { text: String },
    /// The question takes no answer any more.
    Ended(Ended),
}

// ───────────────────────────────────────────────────────────────────
// 7. THE CARD
// ───────────────────────────────────────────────────────────────────

/// What one tab of a batch holds while another tab is shown. The shown tab keeps the same
/// fields on the card itself, so the two are swapped whole on a tab move and neither can lag.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
struct Pick {
    chosen: Option<usize>,
    highlighted: Option<usize>,
    hours: u32,
    words: String,
    caret: usize,
    words_confirmed: bool,
    note: String,
    note_caret: usize,
    editing_note: bool,
}

/// One tab stop of a batch: a question, or the Send screen at the end.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TabStop {
    /// The question id, or `submit` on the review tab.
    pub id: String,
    /// The short name the tab row draws.
    pub label: String,
    /// Whether an answer is required to leave this tab.
    pub required: bool,
    /// Whether this tab already holds an answer.
    pub answered: bool,
    /// Whether this tab is shown.
    pub current: bool,
    /// Whether this stop is the review.
    pub review: bool,
}

/// One open card.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Card {
    facts: Facts,
    phase: Phase,
    /// The index of the chosen answer.
    chosen: Option<usize>,
    /// The index of the highlighted answer, which the arrows move and Enter chooses. Apart from
    /// `chosen`: a highlight chooses nothing by itself.
    highlighted: Option<usize>,
    /// The end of the permission, in hours.
    hours: u32,
    words: String,
    /// The caret, a character index into the words.
    caret: usize,
    /// The words stand on the send line, shown in quotes, and the next Enter sends them.
    words_confirmed: bool,
    /// Since when a card that opened by itself had no key. Absent once the operator took it.
    guest: Option<EpochMs>,
    /// A draft for something else stands in the message box.
    draft_waits: bool,
    /// The evidence is open.
    opened: bool,
    /// The change stands in one row.
    change_folded: bool,
    /// The runtime refused a permission for this question.
    standing_refused: bool,
    /// The window has room for the answer with the permission.
    standing_fits: bool,
    /// Whether the window can show what a yes rests on: the command or the way to read on, the
    /// place and the deadline. On the Send screen, whether it shows every answer whole.
    yes_fits: bool,
    reading: Reading,
    /// The window changed its size and no frame of the new size was taken yet.
    unframed: bool,
    scrolls: bool,
    turn: u64,
    /// The newest turn the operator saw.
    seen: Option<u64>,
    /// Whether the card stood in its box while the change was read. Absent when no frame showed that.
    held_box: Option<bool>,
    /// One saved pick per question of a batch, in question order.
    picks: Vec<Pick>,
    /// The shown tab: an index into the questions, or the question count on the review.
    tab: usize,
    /// The operator's note beside the words of the shown tab.
    note: String,
    /// The caret in the note, a character index.
    note_caret: usize,
    /// Whether typed characters go into the note of the shown tab.
    editing_note: bool,
}

/// One question of a batch as the Send screen reads it back.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ReviewRow {
    /// The question id.
    pub id: String,
    /// The question as the bot asked it.
    pub question: String,
    /// The number of the chosen answer, absent without an answer.
    pub number: Option<usize>,
    /// The chosen answer, typed words in quotes, or that there is none yet.
    pub label: String,
    /// What the chosen reply means, when the bot said it.
    pub description: Option<String>,
    /// The operator's note beside the answer.
    pub note: Option<String>,
    /// Whether the question holds an answer.
    pub answered: bool,
}

impl Card {
    /// Opens a card. Nothing is chosen, except the line for words where words are the only answer
    /// or were written for this question.
    pub fn open(facts: Facts, opening: Opening) -> Self {
        let change_folded =
            matches!(&facts.sort, Sort::Ask(ask) if !matches!(ask.shows, Shows::Nothing));
        let pick_count = Self::count_of(&facts);
        let mut card = Self {
            facts,
            phase: Phase::Open,
            chosen: None,
            highlighted: None,
            hours: 0,
            words: String::new(),
            caret: 0,
            words_confirmed: false,
            guest: None,
            draft_waits: false,
            opened: false,
            change_folded,
            standing_refused: false,
            standing_fits: true,
            yes_fits: true,
            reading: Reading::default(),
            unframed: false,
            scrolls: false,
            turn: 0,
            seen: None,
            held_box: None,
            picks: vec![Pick::default(); pick_count],
            tab: 0,
            note: String::new(),
            note_caret: 0,
            editing_note: false,
        };
        card.hours = card.ends().last().copied().unwrap_or(0);
        match opening {
            Opening::Asked => card.open_own_line(),
            Opening::Itself(at) => card.guest = Some(at),
            Opening::Draft => card.draft_waits = true,
            Opening::Words(words) => {
                card.chosen = card.words_row();
                if card.chosen.is_some() {
                    card.put_words(&words);
                }
            }
        }
        card
    }

    /// Puts back the words an earlier card of the same question kept, without choosing anything.
    pub fn keep_words(&mut self, words: &str) {
        self.words = words.to_string();
        self.caret = self.words.chars().count();
        self.touch();
    }

    /// How many questions the facts carry, deriving the one of a legacy card.
    fn count_of(facts: &Facts) -> usize {
        if !facts.questions.is_empty() {
            facts.questions.len()
        } else if matches!(facts.sort, Sort::Ask(_)) {
            1
        } else {
            0
        }
    }

    /// How many questions this card asks. A card that is no question asks none.
    pub fn question_count(&self) -> usize {
        Self::count_of(&self.facts)
    }

    /// Whether this card asks several questions at once and so carries tabs.
    pub fn is_batch(&self) -> bool {
        self.question_count() > 1
    }

    /// The shown tab: a question index, or the question count on the review.
    pub fn tab(&self) -> usize {
        self.tab
    }

    /// Whether the Send tab opens: every required question of a batch holds an answer. Words over
    /// their limit still open it and then hold the send back.
    fn send_open(&self) -> bool {
        self.is_batch() && self.unanswered_required().is_empty()
    }

    /// The last tab that opens now.
    fn last_tab(&self) -> usize {
        match self.send_open() {
            true => self.question_count(),
            false => self.question_count().saturating_sub(1),
        }
    }

    /// Whether the review tab is shown.
    pub fn on_review(&self) -> bool {
        self.is_batch() && self.tab >= self.question_count()
    }

    /// The question whose tab is shown, the last one while the review is shown.
    fn current_index(&self) -> usize {
        let count = self.question_count();
        if count == 0 {
            0
        } else {
            self.tab.min(count - 1)
        }
    }

    /// The stored questions of the card, the derived one of a legacy card included.
    pub fn stored_questions(&self) -> Vec<BatchQuestion> {
        if !self.facts.questions.is_empty() {
            return self.facts.questions.clone();
        }
        match &self.facts.sort {
            Sort::Ask(ask) => vec![BatchQuestion {
                id: "q1".to_string(),
                text: self.facts.text.clone(),
                required: true,
                ask: (**ask).clone(),
            }],
            _ => Vec::new(),
        }
    }

    /// The question shown now, absent on a card that asks none.
    pub fn current_question(&self) -> Option<BatchQuestion> {
        self.stored_questions()
            .into_iter()
            .nth(self.current_index())
    }

    /// The ask of the shown question. A public name for the drawing code beside the card.
    pub fn current_ask(&self) -> Option<&Ask> {
        self.ask()
    }

    /// Every tab stop in order, the review last.
    pub fn tabs(&self) -> Vec<TabStop> {
        let questions = self.stored_questions();
        let mut stops: Vec<TabStop> = questions
            .iter()
            .enumerate()
            .map(|(at, question)| TabStop {
                id: question.id.clone(),
                label: format!("Question {}", at + 1),
                required: question.required,
                answered: self.pick_answered(at),
                current: at == self.tab && !self.on_review(),
                review: false,
            })
            .collect();
        stops.push(TabStop {
            id: "submit".to_string(),
            label: "Send".to_string(),
            required: false,
            answered: self.batch_complete(),
            current: self.on_review(),
            review: true,
        });
        stops
    }

    /// Whether the pick of one question already holds an answer that could be sent.
    fn pick_answered(&self, at: usize) -> bool {
        let pick = self.pick_at(at);
        let Some(pick) = pick else {
            return false;
        };
        let questions = self.stored_questions();
        let Some(question) = questions.get(at) else {
            return false;
        };
        pick_answered(&question.ask, &pick)
    }

    /// The pick of one question as it stands now, the shown tab read from the card itself.
    fn pick_at(&self, at: usize) -> Option<Pick> {
        if at == self.current_index() && !self.on_review() {
            Some(self.live_pick())
        } else {
            self.picks.get(at).cloned()
        }
    }

    /// The shown fields as one pick.
    fn live_pick(&self) -> Pick {
        Pick {
            chosen: self.chosen,
            highlighted: self.highlighted,
            hours: self.hours,
            words: self.words.clone(),
            caret: self.caret,
            words_confirmed: self.words_confirmed,
            note: self.note.clone(),
            note_caret: self.note_caret,
            editing_note: self.editing_note,
        }
    }

    /// Puts the shown fields away into their tab, so a move or a refusal keeps them there.
    fn save_pick(&mut self) {
        if self.on_review() || self.question_count() == 0 {
            return;
        }
        let at = self.current_index();
        let live = self.live_pick();
        if let Some(pick) = self.picks.get_mut(at) {
            *pick = live;
        }
    }

    /// Loads a saved pick into the shown fields. The review loads nothing, so its fields stay
    /// empty while it stands.
    fn load_pick(&mut self, at: usize) {
        let pick = if at < self.picks.len() {
            self.picks[at].clone()
        } else {
            Pick::default()
        };
        self.chosen = pick.chosen;
        self.highlighted = pick.highlighted;
        self.hours = pick.hours;
        self.words = pick.words;
        self.caret = pick.caret;
        self.words_confirmed = pick.words_confirmed;
        self.note = pick.note;
        self.note_caret = pick.note_caret;
        self.editing_note = pick.editing_note;
        if self.hours == 0 {
            self.hours = self.ends().last().copied().unwrap_or(0);
        }
    }

    /// Shows one tab. A move saves the pick of the tab it leaves and loads the one it enters,
    /// and nothing that was read for another question counts for this one.
    pub fn go_tab(&mut self, to: usize) -> bool {
        if !self.is_batch() || to > self.last_tab() || to == self.tab {
            return false;
        }
        if !(self.takes_answers() || matches!(self.phase, Phase::Refused { .. })) {
            return false;
        }
        self.save_pick();
        self.guest = None;
        self.draft_waits = false;
        self.tab = to;
        self.reading = Reading::default();
        self.opened = false;
        self.change_folded = self
            .ask()
            .is_some_and(|ask| !matches!(ask.shows, Shows::Nothing));
        if self.on_review() {
            self.chosen = None;
            self.highlighted = None;
            self.words.clear();
            self.caret = 0;
            self.words_confirmed = false;
            self.note.clear();
            self.note_caret = 0;
            self.editing_note = false;
        } else {
            self.load_pick(to);
        }
        if !matches!(self.phase, Phase::Refused { .. }) {
            self.phase = Phase::Open;
        }
        self.touch();
        true
    }

    /// Moves to the next tab, wrapping from the last open one back to the first question.
    pub fn next_tab(&mut self) -> bool {
        if !self.is_batch() {
            return false;
        }
        let to = if self.tab >= self.last_tab() {
            0
        } else {
            self.tab + 1
        };
        self.go_tab(to)
    }

    /// Moves to the tab before this one, wrapping from the first question to the last open tab.
    pub fn prev_tab(&mut self) -> bool {
        if !self.is_batch() {
            return false;
        }
        let to = if self.tab == 0 {
            self.last_tab()
        } else {
            self.tab - 1
        };
        self.go_tab(to)
    }

    /// Moves one tab left or right and stops at the ends. A card that opened by itself stays,
    /// because these keys also move the caret in the message box.
    pub fn side_tab(&mut self, right: bool) -> bool {
        if self.guest.is_some() {
            return false;
        }
        let to = match right {
            true => Some(self.tab + 1),
            false => self.tab.checked_sub(1),
        };
        to.is_some_and(|to| self.go_tab(to))
    }

    /// A click on a tab opens it and sends nothing. A press that came too soon chooses nothing.
    pub fn click_tab(&mut self, tab: usize, held: bool) -> bool {
        !held && self.go_tab(tab)
    }

    /// Whether the note editor of the shown tab is open.
    pub fn editing_note(&self) -> bool {
        // An ended card shows the words it kept, so an editor left open closes with it.
        self.editing_note
            && self.is_batch()
            && !self.on_review()
            && !matches!(self.phase, Phase::Ended(_))
    }

    /// The note of the shown tab.
    pub fn note(&self) -> &str {
        &self.note
    }

    /// The caret in the note of the shown tab.
    pub fn note_caret(&self) -> usize {
        self.note_caret
    }

    /// Opens or closes the note editor of the shown tab. Choosing an answer or moving a tab
    /// closes it with the note kept on its pick.
    pub fn toggle_note(&mut self) -> bool {
        if !self.is_batch() || self.on_review() || !self.takes_answers() {
            return false;
        }
        self.guest = None;
        self.editing_note = !self.editing_note;
        self.touch();
        true
    }

    /// Replaces the note after an edit that is not a plain insert.
    pub fn set_note(&mut self, note: String, caret: usize) {
        if !self.editing_note || !self.takes_answers() {
            return;
        }
        self.note_caret = caret.min(note.chars().count());
        if self.note != note {
            self.note = note;
            self.phase = Phase::Open;
            self.touch();
        }
    }

    /// The text an edit key works on now: the note while it is edited, else the words.
    pub fn active_words(&self) -> &str {
        if self.editing_note {
            &self.note
        } else {
            &self.words
        }
    }

    /// The caret in the active text.
    pub fn active_caret(&self) -> usize {
        if self.editing_note {
            self.note_caret
        } else {
            self.caret
        }
    }

    /// Puts an edited active text back where it belongs.
    pub fn set_active_words(&mut self, words: String, caret: usize) {
        if self.editing_note {
            self.set_note(words, caret);
        } else {
            self.set_words(words, caret);
        }
    }

    /// Puts words a draft kept for one question onto its pick, without choosing anything.
    pub fn apply_draft(&mut self, question_id: &str, words: &str, note: &str) {
        let questions = self.stored_questions();
        let Some(at) = questions
            .iter()
            .position(|question| question.id == question_id)
        else {
            return;
        };
        self.save_pick();
        if let Some(pick) = self.picks.get_mut(at) {
            if !words.is_empty() {
                pick.words = words.to_string();
                pick.caret = words.chars().count();
            }
            if !note.is_empty() {
                pick.note = note.to_string();
                pick.note_caret = note.chars().count();
            }
        }
        if at == self.current_index() && !self.on_review() {
            self.load_pick(at);
        }
        self.touch();
    }

    /// Every draft this card holds, one per question whose words or note stand, in order.
    pub fn drafts(&self) -> Vec<(String, String, String)> {
        let questions = self.stored_questions();
        questions
            .iter()
            .enumerate()
            .filter_map(|(at, question)| {
                let pick = self.pick_at(at)?;
                (!pick.words.is_empty() || !pick.note.is_empty())
                    .then(|| (question.id.clone(), pick.words.clone(), pick.note.clone()))
            })
            .collect()
    }

    /// Puts words sent from the message box onto the shown tab of a batch, choosing the reply
    /// they name where one is given.
    pub fn receive_words(&mut self, words: &str, named: Option<usize>) {
        if let Some(number) = named {
            self.choose(number);
            return;
        }
        if !self.takes_answers() || self.on_review() {
            return;
        }
        self.words.clear();
        self.caret = 0;
        self.insert(words);
    }

    /// Where words are the only answer, their line is open at once.
    fn open_own_line(&mut self) {
        if self.answers() == [Answer::Own] {
            self.chosen = Some(0);
        }
    }

    // ── Reads ──────────────────────────────────────────────────────

    /// What the card is about.
    pub fn facts(&self) -> &Facts {
        &self.facts
    }

    /// A number that grows with each change the operator must see before `Enter` counts.
    pub fn turn(&self) -> u64 {
        self.turn
    }

    /// The operator's words.
    pub fn words(&self) -> &str {
        &self.words
    }

    /// The caret in the words, a character index.
    pub fn caret(&self) -> usize {
        self.caret
    }

    /// Whether the line for words is open.
    pub fn words_open(&self) -> bool {
        self.chosen.is_some() && self.chosen == self.words_row()
    }

    /// Whether a line for typed text stands open, for the words or for the note beside them.
    fn editor_open(&self) -> bool {
        self.words_open() || self.editing_note()
    }

    /// Whether the evidence is open.
    pub fn is_opened(&self) -> bool {
        self.opened
    }

    /// Whether the card opened by itself and the operator did not take it yet.
    pub fn is_guest(&self) -> bool {
        self.guest.is_some()
    }

    /// Whether the change stands in one row.
    pub fn is_change_folded(&self) -> bool {
        self.change_folded
    }

    /// The chosen answer.
    pub fn chosen(&self) -> Option<Answer> {
        self.answers().get(self.chosen?).copied()
    }

    /// The number of the chosen answer.
    pub fn chosen_number(&self) -> Option<usize> {
        self.chosen.map(|index| index + 1)
    }

    /// The number of the highlighted answer, while it can still be chosen. A highlight that can
    /// no longer be chosen reads as none.
    pub fn highlighted_number(&self) -> Option<usize> {
        self.highlighted
            .filter(|index| self.can_choose(*index))
            .map(|index| index + 1)
    }

    /// Whether the words stand on the send line, shown in quotes, and the next Enter sends them.
    pub fn words_confirmed(&self) -> bool {
        self.words_confirmed
    }

    /// How long the chosen permission would stand, in hours.
    pub fn hours(&self) -> u32 {
        self.hours
    }

    /// Whether the card takes no answer now: one is on its way, was refused for good or is late.
    pub fn is_closed(&self) -> bool {
        !self.takes_answers()
    }

    /// Whether the question was over before an answer landed, so no answers are drawn.
    pub fn is_over(&self) -> bool {
        matches!(self.phase, Phase::Ended(_))
    }

    /// Whether `Enter` sends the same answer once more.
    pub fn sends_again(&self) -> bool {
        self.chosen.is_some() && matches!(self.phase, Phase::NotSent { again: true, .. })
    }

    /// The part the next page belongs to.
    pub fn unread(&self) -> Option<Part> {
        self.needs()
            .into_iter()
            .find(|part| !self.reading.has(*part))
    }

    /// The numbers that choose an answer now.
    pub fn numbers(&self) -> Vec<usize> {
        (0..self.answers().len())
            .filter(|index| self.can_choose(*index))
            .map(|index| index + 1)
            .collect()
    }

    /// The title.
    pub fn title(&self) -> Title {
        let word = match &self.phase {
            Phase::Ended(Ended::Expired) => "EXPIRED",
            Phase::Ended(Ended::Answered { .. }) => "ANSWERED",
            Phase::Ended(Ended::Withdrawn(_)) => "WITHDRAWN",
            _ if self.ask().is_some_and(|ask| ask.asks == Some(Asks::Answer)) => "QUESTION",
            // What could be an approval never gets the softer card.
            _ if self.ask().is_some() => "PERMISSION",
            _ => match &self.facts.sort {
                Sort::Ask(_) => "PERMISSION",
                Sort::Memory => "MEMORY",
                Sort::Skill { .. } => "SKILL",
                Sort::Test { .. } => "TEST",
                Sort::Failed => "FAILED",
                Sort::Warning { .. } => "WARNING",
                Sort::SwitchedOff { .. } | Sort::SpendPaused => "STOPPED",
            },
        };
        Title {
            word,
            place: self
                .facts
                .place
                .filter(|(_, of)| *of > 1 && !self.is_over()),
        }
    }

    /// Who wants what.
    pub fn who(&self) -> String {
        let bot = &self.facts.bot;
        if let Some(ask) = self.ask() {
            return match (&ask.shows, ask.kind) {
                (Shows::Plan { .. }, _) => format!("{bot} has a plan"),
                (Shows::Nothing, _) | (_, None) => format!("{bot} asks"),
                _ if ask.asks == Some(Asks::Answer) => format!("{bot} asks"),
                (_, Some(kind)) => format!("{bot} wants to {}", kind.deed()),
            };
        }
        match &self.facts.sort {
            Sort::Ask(_) => format!("{bot} asks"),
            Sort::Memory => format!("{bot} wants to remember this"),
            Sort::Skill { .. } => format!("{bot} wants to add a skill"),
            Sort::Test { .. } => format!("{bot} wants to keep a test"),
            Sort::Failed => format!("{bot} failed"),
            Sort::Warning { run_at: Some(at) } => format!("{bot}, run of {at}"),
            Sort::Warning { run_at: None } => bot.clone(),
            Sort::SwitchedOff { .. } => format!("{bot} is off"),
            Sort::SpendPaused => format!("{bot} is paused"),
        }
    }

    /// The deadline, absent on a card that has none and on one that is over.
    pub fn deadline(&self, now: EpochMs) -> Option<Deadline> {
        let left = self.facts.expires_at?.saturating_sub(now);
        if self.is_over() || left <= 0 {
            return None;
        }
        let short = span(left);
        Some(Deadline {
            text: format!("Expires in {short}"),
            short,
            last_hour: left < HOUR_MS,
        })
    }

    /// The label on the dashed rule over what is shown, its most needed piece first. A label that
    /// does not fit loses its last piece.
    pub fn label(&self) -> Option<Vec<String>> {
        let ask = self.ask()?;
        Some(match ask.shows {
            Shows::Nothing => return None,
            Shows::Command { lines } if lines > 1 => {
                vec!["Command".to_string(), format!("{lines} lines")]
            }
            Shows::Command { .. } => vec!["Command".to_string()],
            Shows::Plan { steps: 1 } => vec!["Plan".to_string(), "1 step".to_string()],
            Shows::Plan { steps } => vec!["Plan".to_string(), format!("{steps} steps")],
            Shows::Details => vec!["Details".to_string()],
        })
    }

    /// The label on the dashed rule over the changed files, absent without that block.
    pub fn change_label(&self) -> Option<Vec<String>> {
        let ask = self.ask()?;
        let mut label = vec!["Change".to_string()];
        match &ask.change {
            Change::None => return None,
            Change::Read {
                files,
                added,
                removed,
            } => {
                label.push(files_word(*files));
                label.extend(line_counts(*added, *removed));
            }
            _ => {}
        }
        Some(label)
    }

    /// The one row that stands in the block of changed files in place of their names.
    pub fn change_row(&self) -> Option<String> {
        let ask = self.ask()?;
        let bot = &self.facts.bot;
        Some(match &ask.change {
            Change::None => return None,
            Change::Reading => "Reading the change…".to_string(),
            Change::TooLarge => "More than 200 files changed. See the steps.".to_string(),
            Change::Failed => "The change could not be read. See the steps.".to_string(),
            Change::NotMeasured => {
                format!("{bot} works in your checkout. Its changes are not measured.")
            }
            // It landed while an answer was chosen, so it waits in the row that was there.
            Change::Read {
                files,
                added,
                removed,
            } if self.change_folded && ask.shows == Shows::Nothing => {
                let mut row = format!("▸ {}", files_word(*files));
                if let Some(counts) = line_counts(*added, *removed) {
                    row = format!("{row}  {counts}");
                }
                format!("{row} is here")
            }
            Change::Read { .. } => return None,
        })
    }

    /// The row under the question of a card that shows nothing although it names a kind of action.
    pub fn nothing_shown_row(&self) -> Option<String> {
        let ask = self.ask()?;
        (ask.asks == Some(Asks::Approval) && ask.shows == Shows::Nothing)
            .then(|| format!("{} did not show what it will run.", self.facts.bot))
    }

    /// The row that says why an earlier permission did not answer.
    pub fn again_row(&self, clock: Clock) -> Option<String> {
        let why = match self.ask()?.again.as_ref()? {
            Again::BotChanged => format!("{} changed since your permission.", self.facts.bot),
            Again::UsedUp => format!("used {PERMISSION_USES} times."),
            Again::Expired(Some(at)) => format!("your permission ended at {}.", day(clock, *at)),
            Again::Expired(None) => "your permission ended.".to_string(),
            Again::UnsafeText => "this run read text that looks unsafe.".to_string(),
            Again::OtherPlace => "your permission is for another place.".to_string(),
            Again::OtherCheckout => "your permission holds in another checkout.".to_string(),
            Again::OtherAction => "your permission is for another command.".to_string(),
        };
        Some(format!("Asks again: {why}"))
    }

    /// The rows right under the command that say what is odd about it.
    pub fn notes(&self) -> Vec<Note> {
        let Some(ask) = self.ask() else {
            return Vec::new();
        };
        let mut notes = Vec::new();
        if let Some(clash) = &ask.clash {
            notes.push(clash_note(clash));
        }
        if ask.odd_letters {
            notes.push(Note {
                text: "Some letters here only look like a to z.".to_string(),
                warns: true,
            });
        }
        notes
    }

    /// Where the command would run. A narrow card leaves the branch out, but not where the branch
    /// decides what the command does.
    pub fn where_rows(&self, narrow: bool) -> Vec<String> {
        let Some(ask) = self.ask() else {
            return Vec::new();
        };
        let (Some(place), Shows::Command { .. }) = (&ask.runs_in, ask.shows) else {
            return Vec::new();
        };
        let folder = if place.copy {
            "its own copy".to_string()
        } else {
            format!("{}, your checkout", place.path)
        };
        let branch = match &place.branch {
            Some(branch) => format!("branch {branch}"),
            None => "branch not known".to_string(),
        };
        if !narrow {
            return vec![format!("{folder}, {branch}")];
        }
        let branch_decides = ask.command_kinds.as_ref().is_none_or(|kinds| {
            kinds.is_empty() || kinds.contains(&Kind::Merge) || kinds.contains(&Kind::Deploy)
        });
        if branch_decides {
            vec![folder, branch]
        } else {
            vec![folder]
        }
    }

    /// The answers in their order. A question that is over has none.
    pub fn rows(&self, clock: Clock) -> Vec<Row> {
        if self.is_over() {
            return Vec::new();
        }
        let until = clock
            .now
            .saturating_add(i64::from(self.hours).saturating_mul(HOUR_MS));
        let until = day(clock, until);
        self.answers()
            .into_iter()
            .enumerate()
            .map(|(index, answer)| Row {
                number: index + 1,
                answer,
                label: self.label_of(answer, &until),
                gate: self.gate(answer),
            })
            .collect()
    }

    /// The line on what happens next.
    pub fn last_line(&self, clock: Clock) -> LastLine {
        let line = |text: String| LastLine {
            not_sent: false,
            text,
        };
        match &self.phase {
            Phase::Open => line(self.open_line()),
            Phase::Sending(answer) => line(self.sending_line(*answer)),
            Phase::Checking => line("No reply yet. Checking what arrived.".to_string()),
            Phase::Unknown => {
                line("It may have arrived. This is checked again in a moment.".to_string())
            }
            Phase::NotSent { text, .. } | Phase::Refused { text } => LastLine {
                not_sent: true,
                text: format!("Not sent. {text}"),
            },
            Phase::Ended(ended) => line(self.ended_line(ended, clock)),
        }
    }

    /// Whether a yes is held back for a reason no other row of the card says: the folder the
    /// command runs in is not known, or the names of the changed files are still folded.
    pub fn holds_yes_unsaid(&self) -> bool {
        self.phase == Phase::Open
            && self.has_yes()
            && match self.lock() {
                Lock::NoPlace => true,
                Lock::UnreadNames => self.chosen.is_none() && self.change_folded,
                _ => false,
            }
    }

    /// Whether the words are over their limit, so nothing sends until they are shorter.
    pub fn words_too_long(&self) -> bool {
        self.words_open() && self.over_by() > 0
    }

    /// Why no yes can be given in fewer words, for a card with one row of `width` cells for the last
    /// line. Absent where that line says something else or none of the words fit.
    pub fn short_line(&self, width: usize) -> Option<LastLine> {
        let typed = matches!(self.habit(), Habit::Yes(None) | Habit::Standing(None));
        let says_why = match self.chosen() {
            None => !self.draft_waits,
            Some(_) => self.words_open() && self.over_by() == 0 && typed,
        };
        if self.phase != Phase::Open || !says_why || !self.has_yes() {
            return None;
        }
        let failed = self.ask().is_some_and(|ask| ask.change == Change::Failed);
        let forms: &[&str] = match self.lock() {
            Lock::Never(Gap::Masked) => &["Say no: hidden secret."],
            Lock::NoPlace if failed => &["No folder. Say no."],
            Lock::NoPlace => &["No folder yet. Wait or say no.", "Wait or say no."],
            Lock::Waiting => &["Wait or say no."],
            _ => return None,
        };
        let text = forms.iter().find(|text| text.len() <= width)?;
        Some(LastLine {
            not_sent: false,
            text: text.to_string(),
        })
    }

    // ── Keys ───────────────────────────────────────────────────────

    /// Takes what a frame showed. Call it after the frame stands on the screen and never while a
    /// key is handled.
    ///
    /// To draw the first frame with the right last line, call it on a clone with the frame that is
    /// about to be drawn and draw the clone.
    pub fn drawn(&mut self, frame: &Frame) {
        // A card that changed while the frame was drawn was not the one on the screen.
        if frame.turn != self.turn {
            return;
        }
        self.unframed = false;
        for drawn in &frame.parts {
            self.reading.draw(drawn);
        }
        self.scrolls = frame.scrolls;
        // An answer goes only from a frame that drew that very answer as chosen. The last frame
        // decides, so an earlier one of the same turn counts no more.
        let shown = frame.choice.as_ref() == Some(&self.choice());
        self.seen = shown.then_some(frame.turn);
    }

    /// What stands chosen now.
    pub fn choice(&self) -> Choice {
        if self.on_review() {
            return Choice::Set(self.batch_answers());
        }
        match (self.chosen_number(), self.chosen()) {
            (Some(number), Some(answer)) => Choice::Answer {
                number,
                answer,
                hours: self.hours,
            },
            _ => Choice::Nothing,
        }
    }

    /// Keeps the kind of shape a frame drew while the change was still being read, so its arrival
    /// does not take the page away or bring it back.
    pub fn hold_shape(&mut self, boxed: bool) {
        if self.reads_change() && !self.opened {
            self.held_box = Some(boxed);
        }
    }

    /// Takes a new window size. The next frame picks the shape anew and cuts the text anew, so
    /// what was read is read again, a chosen yes is let go and nothing is chosen or sent before
    /// that frame was drawn.
    pub fn resized(&mut self) {
        self.held_box = None;
        self.reading = Reading::default();
        self.unframed = true;
        self.drop_yes();
        if self
            .highlighted
            .is_some_and(|index| !self.can_choose(index))
        {
            self.highlighted = None;
        }
        self.touch();
    }

    /// Marks that the text moved, so an `Enter` pressed before the next frame does not skip a page.
    pub fn scrolled(&mut self) {
        self.touch();
    }

    /// Tells whether the window has room for the answer with the permission.
    pub fn set_standing_fits(&mut self, fits: bool) {
        if self.standing_fits == fits {
            return;
        }
        self.standing_fits = fits;
        if !fits && !self.is_sending() && self.chosen() == Some(Answer::Standing) {
            self.chosen = None;
        }
        // A highlight that can no longer be chosen goes away.
        if self
            .highlighted
            .is_some_and(|index| !self.can_choose(index))
        {
            self.highlighted = None;
        }
        self.touch();
    }

    /// Tells whether the window can show what a yes rests on. Where it cannot, no yes stands.
    pub fn set_yes_fits(&mut self, fits: bool) {
        if self.yes_fits == fits {
            return;
        }
        self.yes_fits = fits;
        if !fits && !self.on_review() {
            self.drop_yes();
        }
        if self
            .highlighted
            .is_some_and(|index| !self.can_choose(index))
        {
            self.highlighted = None;
        }
        self.touch();
    }

    /// Lets go of a chosen yes that no frame of this window can show as chosen.
    pub fn let_go_yes(&mut self) {
        if self.drop_yes() {
            self.touch();
        }
    }

    /// Whether an answer is on its way, so its choice stays until the reply.
    fn is_sending(&self) -> bool {
        matches!(self.phase, Phase::Sending(_))
    }

    fn drop_yes(&mut self) -> bool {
        let yes =
            !self.is_sending() && matches!(self.chosen(), Some(Answer::Yes | Answer::Standing));
        if yes {
            self.chosen = None;
        }
        yes
    }

    // ── What a window can show ─────────────────────────────────────

    /// Whether the card offers a yes now, so a window has to be judged for it.
    pub(crate) fn offers_yes(&self) -> bool {
        self.takes_answers() && !self.on_review() && self.has_yes()
    }

    /// Whether no window makes this yes possible.
    pub(crate) fn never_yes(&self) -> bool {
        matches!(self.lock(), Lock::Never(_))
    }

    /// Whether the window has room for each yes, as it was last told.
    pub(crate) fn fits(&self) -> (bool, bool) {
        (self.yes_fits, self.standing_fits)
    }

    /// This card with everything read, so what a window can show does not depend on how far the
    /// operator got.
    pub(crate) fn as_read(&self) -> Self {
        let mut card = self.clone();
        card.reading.parts.entry(Part::All).or_default().done = true;
        card
    }

    /// This card read and offering each yes, with nothing chosen.
    pub(crate) fn as_offered(&self) -> Self {
        let mut card = self.as_read();
        card.phase = Phase::Open;
        card.chosen = None;
        card.highlighted = None;
        card.words_confirmed = false;
        card.guest = None;
        card.draft_waits = false;
        card.yes_fits = true;
        card.standing_fits = true;
        card
    }

    /// This card with `answer` chosen, as a key would leave it. Absent where the card has no such
    /// answer.
    pub(crate) fn with_chosen(mut self, answer: Answer) -> Option<Self> {
        self.chosen = Some(self.answers().iter().position(|row| *row == answer)?);
        Some(self)
    }

    /// This card with the permission ending after the one of its ends whose words are widest, so no
    /// end chosen later needs more room.
    pub(crate) fn with_widest_end(mut self, clock: Clock) -> Self {
        let width = |hours: u32| {
            let until = clock
                .now
                .saturating_add(i64::from(hours).saturating_mul(HOUR_MS));
            day(clock, until).chars().count()
        };
        if let Some(hours) = self.ends().into_iter().max_by_key(|hours| width(*hours)) {
            self.hours = hours;
        }
        self
    }

    /// Chooses the answer with this number.
    pub fn choose(&mut self, number: usize) -> bool {
        if self.on_review() || self.unframed {
            return false;
        }
        let Some(index) = number
            .checked_sub(1)
            .filter(|index| self.can_choose(*index))
        else {
            return false;
        };
        self.guest = None;
        self.draft_waits = false;
        self.phase = Phase::Open;
        self.chosen = Some(index);
        self.highlighted = None;
        self.words_confirmed = false;
        self.editing_note = false;
        self.touch();
        true
    }

    /// A click on an answer chooses it and never sends. A press that came too soon to be meant for
    /// it, which `held` marks, chooses nothing.
    pub fn click(&mut self, number: usize, held: bool) -> bool {
        !held && self.choose(number)
    }

    /// Whether a yes can be given now, so everything it needs was on the screen.
    pub fn takes_yes(&self) -> bool {
        self.takes_answers() && self.has_yes() && self.gate(Answer::Yes) == Gate::Open
    }

    /// What the arrows up and down do now.
    pub fn arrows(&self) -> Arrows {
        if self.guest.is_some() {
            Arrows::Nothing
        } else if self.takes_answers() && (self.words_open() || self.editing_note()) {
            Arrows::Words
        } else if self.scrolls {
            Arrows::Scroll
        } else if self.takes_answers() {
            Arrows::Choose
        } else {
            Arrows::Nothing
        }
    }

    /// Moves the highlight to the next answer below or above the highlighted or chosen one that
    /// can be chosen. From nothing, Down goes to the first and Up to the last. It chooses nothing
    /// and lets go of an answer that was chosen.
    pub fn step(&mut self, down: bool) -> bool {
        // The arrows are the habit that sends the last message again, so they never take a card
        // that opened by itself.
        if self.guest.is_some() || self.on_review() {
            return false;
        }
        let count = self.answers().len();
        let from = self.highlighted.or(self.chosen);
        let next = if down {
            let from = from.map_or(0, |index| index + 1);
            (from..count).find(|index| self.can_choose(*index))
        } else {
            let to = from.unwrap_or(count);
            (0..to).rev().find(|index| self.can_choose(*index))
        };
        match next {
            Some(index) => {
                // The send line shows only the chosen answer. An arrow there lets go of it, so
                // the next Enter never sends an answer the operator meant to move away from.
                if self.chosen.take().is_some() {
                    self.phase = Phase::Open;
                }
                self.highlighted = Some(index);
                self.touch();
                true
            }
            None => false,
        }
    }

    /// Leaves the line for words: nothing stays chosen, the words are kept, and the highlight
    /// moves to the neighbour in the direction of the arrow.
    pub fn leave_words(&mut self, down: bool) -> bool {
        let Some(row) = self.chosen else {
            return false;
        };
        if Some(row) != self.words_row() {
            return false;
        }
        let count = self.answers().len();
        let next = if down {
            (row + 1..count).find(|index| self.can_choose(*index))
        } else {
            (0..row).rev().find(|index| self.can_choose(*index))
        };
        let Some(index) = next else {
            return false;
        };
        self.chosen = None;
        self.words_confirmed = false;
        self.phase = Phase::Open;
        self.highlighted = Some(index);
        self.touch();
        true
    }

    /// Moves the end of the chosen permission to the next longer or shorter one.
    pub fn move_end(&mut self, longer: bool) -> bool {
        if !self.takes_answers() || self.chosen() != Some(Answer::Standing) {
            return false;
        }
        let ends = self.ends();
        let next = if longer {
            ends.iter().find(|hours| **hours > self.hours)
        } else {
            ends.iter().rev().find(|hours| **hours < self.hours)
        };
        let Some(hours) = next.copied() else {
            return false;
        };
        self.hours = hours;
        self.phase = Phase::Open;
        self.touch();
        true
    }

    /// Takes one typed character.
    pub fn typed(&mut self, c: char, now: EpochMs) -> Typed {
        let number = c.to_digit(10).map(|digit| digit as usize);
        if let Some(since) = self.guest {
            let quiet = now.saturating_sub(since) >= QUIET_MS;
            let known = number.is_some_and(|n| (1..=self.answers().len()).contains(&n));
            // Before the first frame nobody can mean one of its numbers.
            return match number {
                Some(number) if quiet && known && self.seen.is_some() => {
                    if self.choose(number) {
                        Typed::Chose
                    } else {
                        Typed::Nothing
                    }
                }
                _ => Typed::MessageBox,
            };
        }
        if !self.takes_answers() {
            return Typed::Nothing;
        }
        // In the note editor every character is note text, digits included.
        if self.editing_note() {
            return self.insert_note(&c.to_string());
        }
        // A typed letter on the send line of own words goes back to the words, nothing lost.
        if self.words_confirmed {
            self.words_confirmed = false;
            self.touch();
        }
        // Where own words are the only answer a digit is text, chosen or not, or the first digit of
        // the words would be lost. Elsewhere it chooses until words stand there.
        let digits_choose =
            self.answers() != [Answer::Own] && (!self.words_open() || self.words.is_empty());
        if let Some(number) = number.filter(|_| digits_choose) {
            if (1..=self.answers().len()).contains(&number) {
                return if self.choose(number) {
                    Typed::Chose
                } else {
                    Typed::Nothing
                };
            }
            if !self.words_open() {
                return Typed::Nothing;
            }
        }
        self.insert(&c.to_string())
    }

    /// Takes a pasted text. It never chooses an answer by its number and never sends.
    pub fn paste(&mut self, text: &str) -> Typed {
        if self.guest.is_some() {
            return Typed::MessageBox;
        }
        if !self.takes_answers() {
            return Typed::Nothing;
        }
        if self.editing_note() {
            return self.insert_note(text);
        }
        if self.words_confirmed {
            self.words_confirmed = false;
            self.touch();
        }
        self.insert(text)
    }

    /// Notes a key a card that opened by itself does nothing with. Its quiet second starts again.
    pub fn stirred(&mut self, now: EpochMs) {
        if let Some(since) = self.guest.as_mut() {
            *since = now;
        }
    }

    /// Replaces the words after an edit that is not a plain insert.
    pub fn set_words(&mut self, words: String, caret: usize) {
        if self.editing_note() {
            self.set_note(words, caret);
            return;
        }
        if !self.takes_answers() || !self.words_open() {
            return;
        }
        // Any edit key on the send line of own words goes back to the words.
        if self.words_confirmed {
            self.words_confirmed = false;
            self.touch();
        }
        self.caret = caret.min(words.chars().count());
        // A caret that moved changes nothing that would be sent.
        if self.words != words {
            self.words = words;
            self.phase = Phase::Open;
            self.touch();
        }
    }

    /// Opens or folds the evidence.
    pub fn toggle_evidence(&mut self) {
        self.opened = !self.opened;
        if self.opened {
            self.change_folded = false;
        }
        self.touch();
    }

    /// What `Enter` would do, for the footer.
    pub fn enter(&self) -> Enter {
        if !self.takes_answers() {
            return Enter::Nothing;
        }
        if self.editing_note() {
            return Enter::FinishNote;
        }
        if self.on_review() {
            // The same set would be refused the same way.
            let refused = matches!(self.phase, Phase::NotSent { again: false, .. });
            if refused || !self.batch_complete() || !self.yes_fits {
                return Enter::Nothing;
            }
            return Enter::Send(self.batch_reply());
        }
        let Some(answer) = self.chosen() else {
            let hopeless = self.has_yes() && matches!(self.lock(), Lock::Never(_));
            if self.unread().is_some() && !hopeless {
                return Enter::ReadOn;
            }
            // With a highlight and nothing chosen, Enter chooses the highlighted answer.
            if let Some(number) = self.highlighted_number() {
                return Enter::Choose(number);
            }
            return Enter::Nothing;
        };
        // The same answer would be refused the same way.
        let refused = matches!(self.phase, Phase::NotSent { again: false, .. });
        if refused || self.gate(answer) != Gate::Open {
            return Enter::Nothing;
        }
        if self.words_open() {
            match self.habit() {
                Habit::Yes(Some(number)) | Habit::Standing(Some(number)) => {
                    return Enter::Choose(number)
                }
                Habit::Yes(None) | Habit::Standing(None) => return Enter::Nothing,
                Habit::No | Habit::None => {}
            }
            if self.over_by() > 0 || (self.words.trim().is_empty() && answer != Answer::No) {
                return Enter::Nothing;
            }
            // The first Enter on own words shows them on the send line; the second sends. An
            // empty no sends as today.
            if !self.words_confirmed && !self.words.trim().is_empty() {
                return Enter::ConfirmWords;
            }
        }
        // On a batch tab a chosen answer is put aside, never sent: the review sends the set.
        // Enter sends on the Send screen, so it never opens that screen: a held key repeats, and
        // its repeats would send the set the first press opened.
        if self.is_batch() {
            return match self.tab + 1 >= self.question_count() && self.send_open() {
                true => Enter::Nothing,
                false => Enter::Advance,
            };
        }
        Enter::Send(self.reply(answer))
    }

    /// Presses `Enter`. It counts only for what stood on the screen before it was pressed.
    pub fn press_enter(&mut self) -> Enter {
        if self.seen != Some(self.turn) {
            return Enter::Nothing;
        }
        let enter = self.enter();
        match &enter {
            Enter::Nothing => {}
            Enter::ReadOn => {
                if self.unread() == Some(Part::Change) {
                    self.change_folded = false;
                }
                // From here on the line says what is still to be read.
                self.phase = Phase::Open;
                self.touch();
            }
            Enter::Choose(number) => {
                if self.words_open() {
                    self.words.clear();
                    self.caret = 0;
                }
                self.choose(*number);
            }
            Enter::ConfirmWords => {
                self.words_confirmed = true;
                self.touch();
            }
            Enter::Advance => {
                self.save_pick();
                let mut to = self.tab + 1;
                if to >= self.question_count() {
                    let open = self.unanswered_required();
                    let questions = self.stored_questions();
                    to = questions
                        .iter()
                        .position(|question| open.contains(&question.id))
                        .unwrap_or(self.tab);
                }
                if !self.go_tab(to) {
                    self.touch();
                }
            }
            Enter::FinishNote => {
                self.editing_note = false;
                self.touch();
            }
            Enter::Send(_) => {
                self.phase = Phase::Sending(self.chosen());
                self.words_confirmed = false;
                self.highlighted = None;
                self.touch();
            }
        }
        enter
    }

    /// Presses the send button on the words row. Words that stand on the send line go at once,
    /// while every other press does what `Enter` does.
    pub fn press_send(&mut self) -> Enter {
        if self.seen != Some(self.turn) {
            return Enter::Nothing;
        }
        // On a batch tab the send button only confirms the words, as Enter does: a batch
        // answer leaves only from the review.
        if self.enter() == Enter::ConfirmWords && !self.is_batch() {
            let Some(answer) = self.chosen() else {
                return Enter::Nothing;
            };
            let reply = self.reply(answer);
            self.words_confirmed = false;
            self.highlighted = None;
            self.phase = Phase::Sending(self.chosen());
            self.touch();
            return Enter::Send(reply);
        }
        self.press_enter()
    }

    /// What is sent, in the words of the button and of the footer. A card with nothing to send yet
    /// names no answer.
    pub fn send_words(&self) -> String {
        if self.on_review() {
            return "Send answers".to_string();
        }
        if !matches!(self.enter(), Enter::Send(_) | Enter::ConfirmWords) {
            return "Send".to_string();
        }
        let mut words = match self.chosen() {
            Some(Answer::Yes) => "Send Yes".to_string(),
            Some(Answer::Standing) => format!("Send Yes for {} h", self.hours()),
            // The first Enter only takes typed words over to the send line.
            Some(Answer::No) if matches!(self.enter(), Enter::ConfirmWords) => {
                return "Use No".to_string()
            }
            Some(Answer::No) => "Send No".to_string(),
            Some(Answer::Other | Answer::Own) if matches!(self.enter(), Enter::ConfirmWords) => {
                return "Use your words".to_string()
            }
            Some(Answer::Other | Answer::Own) => "Send your words".to_string(),
            _ => format!("Send {}", self.chosen_number().unwrap_or(1)),
        };
        if self.sends_again() {
            words.push_str(" again");
        }
        words
    }

    /// What `Esc` would do, for the footer.
    pub fn esc(&self) -> Esc {
        if !self.takes_answers() {
            Esc::Close
        } else if self.editing_note() || self.on_review() {
            Esc::Change
        } else if self.words_confirmed {
            // Back to the words, which are kept.
            Esc::Change
        } else if self.chosen.is_some() && self.chosen() != Some(Answer::Own) {
            Esc::Change
        } else if self.opened {
            Esc::Fold
        } else {
            Esc::Later
        }
    }

    /// Presses `Esc`. The caller closes the card on [`Esc::Later`] and [`Esc::Close`].
    pub fn press_esc(&mut self) -> Esc {
        if self.editing_note() {
            self.editing_note = false;
            self.phase = Phase::Open;
            self.touch();
            return Esc::Change;
        }
        if self.on_review() && self.takes_answers() {
            self.prev_tab();
            return Esc::Change;
        }
        let esc = self.esc();
        match esc {
            Esc::Change => {
                if self.words_confirmed {
                    // Back to the words, nothing lost.
                    self.words_confirmed = false;
                } else {
                    self.chosen = None;
                }
                self.highlighted = None;
                self.phase = Phase::Open;
                self.touch();
            }
            Esc::Fold => {
                self.opened = false;
                self.touch();
            }
            Esc::Later | Esc::Close => {}
        }
        esc
    }

    /// Leaves the card for another place. Nothing stays chosen and the words are kept.
    pub fn leave(&mut self) {
        if self.takes_answers() {
            self.save_pick();
            self.chosen = None;
            self.highlighted = None;
            self.words_confirmed = false;
            self.editing_note = false;
            self.phase = Phase::Open;
            self.touch();
        }
    }

    // ── What comes back ────────────────────────────────────────────

    /// Takes a newer reading of the same question.
    pub fn update(&mut self, facts: Facts) {
        let change = |facts: &Facts| match &facts.sort {
            Sort::Ask(ask) => ask.change.clone(),
            _ => Change::None,
        };
        let without_change = |facts: &Facts| {
            let mut sort = facts.sort.clone();
            if let Sort::Ask(ask) = &mut sort {
                ask.change = Change::None;
            }
            (facts.text.clone(), sort)
        };
        let other_text = without_change(&self.facts) != without_change(&facts);
        let other_change = change(&self.facts) != change(&facts);
        let landed = change(&self.facts) == Change::Reading;
        self.save_pick();
        self.facts = facts;
        if other_text {
            self.picks = vec![Pick::default(); Self::count_of(&self.facts)];
            self.tab = 0;
            // The words stood for the old text, so they leave the card with it. No kept line is
            // promised here, because words typed on the card stand nowhere else.
            self.words.clear();
            self.caret = 0;
            self.note.clear();
            self.note_caret = 0;
            self.editing_note = false;
            // Nothing that was read, chosen or highlighted counts for the new text.
            self.reading = Reading::default();
            self.chosen = None;
            self.highlighted = None;
            self.words_confirmed = false;
            self.standing_refused = false;
            self.hours = self.ends().last().copied().unwrap_or(0);
            if self.guest.is_none() {
                self.open_own_line();
            }
        } else if other_change {
            self.reading.forget_change();
            if landed && self.chosen.is_some() {
                self.change_folded = true;
            }
            if self
                .chosen()
                .is_some_and(|answer| self.gate(answer) != Gate::Open)
            {
                self.chosen = None;
            }
            // A highlight that can no longer be chosen goes away.
            if self
                .highlighted
                .is_some_and(|index| !self.can_choose(index))
            {
                self.highlighted = None;
            }
        }
        if other_text || other_change {
            self.touch();
        }
    }

    /// The runtime refused the answer. `sentence` is its own line without the code word.
    pub fn refused(&mut self, code: &str, detail: Option<&str>, sentence: &str) -> After {
        // Every pick of a batch survives a refusal: the shown one is put away first, and the
        // review clears no pick of its own.
        self.save_pick();
        let at_review = self.on_review();
        self.highlighted = None;
        let sent = match self.phase {
            Phase::Sending(answer) => answer,
            _ => self.chosen(),
        };
        let not_sent = |text: &str, again| Phase::NotSent {
            text: text.to_string(),
            again,
        };
        let mut after = After::Nothing;
        self.phase = match code {
            "answer-not-approver" | "not-approver-for-kind" => {
                if !at_review {
                    self.chosen = None;
                }
                self.highlighted = None;
                self.words_confirmed = false;
                Phase::Refused {
                    text: "You may not answer for this bot.".to_string(),
                }
            }
            "answer-secret" => not_sent("Your words hold a stored secret.", false),
            "answer-too-long" => {
                let over = self.over_by();
                let text = match over {
                    0 => "Too long.".to_string(),
                    over => too_long(over),
                };
                not_sent(&text, false)
            }
            "approval-needs-yes" => {
                if !at_review {
                    self.chosen = None;
                }
                self.highlighted = None;
                self.words_confirmed = false;
                not_sent("This needs a plain Yes or No.", false)
            }
            "proposal-changed" => {
                self.reading = Reading::default();
                if !at_review {
                    self.chosen = None;
                }
                self.highlighted = None;
                self.words_confirmed = false;
                after = After::ReadAgain;
                not_sent("The text changed. Read it again.", false)
            }
            "item-expired" => Phase::Ended(Ended::Expired),
            "item-withdrawn" => {
                after = After::ReadAgain;
                Phase::Ended(Ended::Withdrawn(None))
            }
            "item-answered-differently" => {
                after = After::ReadAgain;
                Phase::Checking
            }
            "grant-item-unsupported" if detail == Some("answered") => {
                after = After::ReadAgain;
                Phase::Checking
            }
            code if code.starts_with("grant-") && sent == Some(Answer::Standing) => {
                self.standing_refused = true;
                self.chosen = None;
                self.highlighted = None;
                self.words_confirmed = false;
                not_sent(
                    "This cannot be allowed for later. Choose 1 for this once.",
                    false,
                )
            }
            _ => {
                let sentence = sentence.trim();
                let text = if sentence.is_empty() || sentence == code {
                    "The answer could not be written."
                } else {
                    sentence
                };
                not_sent(text, true)
            }
        };
        self.touch();
        after
    }

    /// No reply came in time. The app reads the question before the card offers anything.
    pub fn timed_out(&mut self) {
        // A reply that came first says more than the clock.
        if !matches!(self.phase, Phase::Sending(_)) {
            return;
        }
        self.phase = Phase::Checking;
        self.touch();
    }

    /// Takes what reading the question again found.
    pub fn found(&mut self, found: Found) {
        // Only a card that waits for this reading learns from an open or unreadable question. Every
        // other one knows more already.
        let waits = matches!(self.phase, Phase::Checking | Phase::Unknown);
        if !waits && !matches!(found, Found::Ended(_)) {
            return;
        }
        self.phase = match found {
            Found::StillOpen => Phase::NotSent {
                text: "Nothing arrived.".to_string(),
                again: true,
            },
            Found::Unreadable => Phase::Unknown,
            Found::Ended(ended) => Phase::Ended(ended),
        };
        self.touch();
    }

    /// The question takes no answer any more. The words stay until the card closes.
    pub fn end(&mut self, ended: Ended) {
        self.phase = Phase::Ended(ended);
        self.highlighted = None;
        self.words_confirmed = false;
        self.touch();
    }

    // ── Private ────────────────────────────────────────────────────

    fn touch(&mut self) {
        self.turn += 1;
    }

    fn ask(&self) -> Option<&Ask> {
        if !self.facts.questions.is_empty() {
            if let Some(question) = self.facts.questions.get(self.current_index()) {
                return Some(&question.ask);
            }
        }
        match &self.facts.sort {
            Sort::Ask(ask) => Some(ask),
            _ => None,
        }
    }

    /// Whether the card still takes an answer, so a drawn submit may look live.
    pub fn takes_answers(&self) -> bool {
        matches!(self.phase, Phase::Open | Phase::NotSent { .. })
    }

    /// The answers of this card, whatever its state is.
    fn answers(&self) -> Vec<Answer> {
        if let Some(ask) = self.ask() {
            if ask.asks != Some(Asks::Answer) {
                return vec![Answer::Yes, Answer::Standing, Answer::No];
            }
            if !ask.replies.is_empty() {
                return (0..ask.replies.len())
                    .map(Answer::Reply)
                    .chain([Answer::Other])
                    .collect();
            }
            if ask.yes_no == Some(true) {
                return vec![Answer::Yes, Answer::No, Answer::Other];
            }
            return vec![Answer::Own];
        }
        match &self.facts.sort {
            Sort::Memory | Sort::Skill { .. } | Sort::Test { .. } => vec![Answer::Yes, Answer::No],
            Sort::Failed | Sort::Warning { .. } => vec![Answer::Seen],
            Sort::SwitchedOff { .. } => vec![Answer::SwitchOn, Answer::LeaveOff],
            Sort::SpendPaused => vec![Answer::GoOn, Answer::LeavePaused],
            Sort::Ask(_) => Vec::new(),
        }
    }

    fn has_yes(&self) -> bool {
        self.answers().contains(&Answer::Yes)
    }

    fn is_permission(&self) -> bool {
        self.ask().is_some_and(|ask| ask.asks != Some(Asks::Answer))
    }

    /// The index of the answer the operator's words belong to.
    fn words_row(&self) -> Option<usize> {
        let takes = if self.is_permission() {
            Answer::No
        } else {
            Answer::Other
        };
        self.answers()
            .iter()
            .position(|answer| *answer == takes && self.ask().is_some() || *answer == Answer::Own)
    }

    fn insert(&mut self, text: &str) -> Typed {
        // The Send screen shows no line for words, so none is typed or pasted unseen.
        let Some(row) = self.words_row().filter(|_| !self.on_review()) else {
            return Typed::Nothing;
        };
        let text = text.replace("\r\n", "\n").replace('\r', "\n");
        // The bot follows these words, so none of them may be out of sight.
        let (text, _) = strip_hidden(&text);
        if text.is_empty() {
            return Typed::Nothing;
        }
        self.chosen = Some(row);
        self.draft_waits = false;
        self.phase = Phase::Open;
        self.put_words(&text);
        Typed::Words
    }

    /// Puts text into the note of the shown tab at its caret.
    fn insert_note(&mut self, text: &str) -> Typed {
        let text = text.replace("\r\n", "\n").replace('\r', "\n");
        let (text, _) = strip_hidden(&text);
        if text.is_empty() {
            return Typed::Nothing;
        }
        let at = self
            .note
            .char_indices()
            .nth(self.note_caret)
            .map_or(self.note.len(), |(at, _)| at);
        self.note.insert_str(at, &text);
        self.note_caret += text.chars().count();
        self.phase = Phase::Open;
        self.touch();
        Typed::Words
    }

    fn put_words(&mut self, text: &str) {
        let at = self
            .words
            .char_indices()
            .nth(self.caret)
            .map_or(self.words.len(), |(at, _)| at);
        self.words.insert_str(at, text);
        self.caret += text.chars().count();
        self.touch();
    }

    /// The parts that must be drawn before a yes.
    fn needs(&self) -> Vec<Part> {
        let mut needs = vec![Part::Question];
        if let Some(ask) = self.ask() {
            if ask.shows != Shows::Nothing {
                needs.push(Part::Action);
            }
            if self.notes().iter().any(|note| note.warns) {
                needs.push(Part::Warning);
            }
            if !matches!(ask.change, Change::None | Change::Reading) {
                needs.push(Part::Change);
            }
            return needs;
        }
        match &self.facts.sort {
            Sort::Skill { .. } | Sort::Test { .. } | Sort::Warning { .. } => {
                needs.push(Part::Action);
            }
            _ => {}
        }
        needs
    }

    fn gap(&self) -> Option<Gap> {
        if let Some(ask) = self.ask() {
            if ask.asks.is_none() {
                return Some(Gap::OldRuntime);
            }
            // An approval inside a batch carries no shown action of its own here, so a yes to
            // it would approve unseen. Only the refusal stands open.
            if self.is_batch() && ask.asks == Some(Asks::Approval) {
                return Some(Gap::BatchApproval);
            }
            if ask.shows != Shows::Nothing {
                return match ask.masked {
                    Some(true) => Some(Gap::Masked),
                    _ if ask.cut => Some(Gap::Cut),
                    None => Some(Gap::OldRuntime),
                    Some(false) => None,
                };
            }
            return None;
        }
        match &self.facts.sort {
            Sort::Skill { draft } => match draft {
                Draft::Ready { .. } => None,
                Draft::Placeholder => Some(Gap::Placeholder),
                Draft::Missing => Some(Gap::NoText),
            },
            Sort::Test {
                readable: false, ..
            } => Some(Gap::NoText),
            _ => None,
        }
    }

    /// Whether what the run changed is still being read.
    fn reads_change(&self) -> bool {
        self.ask().is_some_and(|ask| ask.change == Change::Reading)
    }

    /// Whether the card asks for a yes to a command without the row that says where it would run.
    pub fn lacks_place(&self) -> bool {
        self.ask().is_some_and(|ask| {
            ask.asks == Some(Asks::Approval)
                && matches!(ask.shows, Shows::Command { .. })
                && ask.runs_in.is_none()
        })
    }

    /// Why a yes cannot be given now.
    fn lock(&self) -> Lock {
        if let Some(gap) = self.gap() {
            return Lock::Never(gap);
        }
        match self.unread() {
            Some(Part::Change) => Lock::UnreadNames,
            Some(_) => Lock::Unread,
            None if self.reads_change() => Lock::Waiting,
            None if self.lacks_place() => Lock::NoPlace,
            None => Lock::Free,
        }
    }

    /// The offer of a permission this app has words for.
    fn offer(&self) -> Option<&Covers> {
        let ask = self.ask()?;
        if ask.asks != Some(Asks::Approval) || self.gap().is_some() || self.standing_refused {
            return None;
        }
        let Some(Standing::Offer { covers, max_hours }) = &ask.standing else {
            return None;
        };
        let known = match covers {
            Covers::Action => matches!(ask.shows, Shows::Command { .. }),
            Covers::Place { kind, value, .. } => {
                matches!(kind, Kind::Post | Kind::Send | Kind::Share)
                    && ask.shows != Shows::Nothing
                    && !value.is_empty()
            }
            Covers::Unknown => false,
        };
        (known && *max_hours >= HOURS[0]).then_some(covers)
    }

    /// The ends the runtime takes for this question.
    fn ends(&self) -> Vec<u32> {
        match self.ask().and_then(|ask| ask.standing.as_ref()) {
            Some(Standing::Offer { max_hours, .. }) => HOURS
                .into_iter()
                .filter(|hours| hours <= max_hours)
                .collect(),
            _ => Vec::new(),
        }
    }

    fn gate(&self, answer: Answer) -> Gate {
        let lock = match self.lock() {
            Lock::Free => Gate::Open,
            Lock::Never(_) => Gate::Never,
            _ => Gate::Locked,
        };
        match answer {
            Answer::Yes | Answer::Standing if !self.yes_fits && lock == Gate::Open => Gate::Locked,
            Answer::Yes => lock,
            Answer::Standing if self.offer().is_none() || !self.standing_fits => Gate::Never,
            Answer::Standing => lock,
            _ => Gate::Open,
        }
    }

    fn can_choose(&self, index: usize) -> bool {
        self.takes_answers()
            && self
                .answers()
                .get(index)
                .is_some_and(|answer| self.gate(*answer) == Gate::Open)
    }

    fn label_of(&self, answer: Answer, until: &str) -> Label {
        let bot = &self.facts.bot;
        let plan = self
            .ask()
            .is_some_and(|ask| matches!(ask.shows, Shows::Plan { .. }));
        match answer {
            Answer::Yes if !self.yes_fits => Label::plain("Enlarge for Yes"),
            Answer::Yes => Label::plain(match (self.gap(), &self.facts.sort) {
                (Some(gap), _) => format!("Yes is not possible: {}", gap.words()),
                (None, Sort::Memory) => "Yes, remember this".to_string(),
                (None, Sort::Skill { .. }) => "Yes, install it".to_string(),
                (None, Sort::Test { .. }) => "Yes, keep it".to_string(),
                (None, _) if plan && self.is_permission() => "Yes, do this plan".to_string(),
                (None, _) => "Yes".to_string(),
            }),
            Answer::Standing => self.standing_label(until),
            Answer::No if plan && self.is_permission() => {
                Label::plain(format!("No, and tell {bot} what to change"))
            }
            Answer::No if self.is_permission() => {
                Label::plain(format!("No, and tell {bot} what to do instead"))
            }
            Answer::No => Label::plain("No"),
            Answer::Reply(index) => Label::plain(
                self.ask()
                    .and_then(|ask| ask.replies.get(index))
                    .cloned()
                    .unwrap_or_default(),
            ),
            Answer::Other => Label::plain("Something else"),
            Answer::Own => Label::plain("Your answer"),
            Answer::Seen => Label::plain("Seen, close this"),
            Answer::SwitchOn => Label::plain("Switch it on again"),
            Answer::LeaveOff => Label::plain("Leave it off"),
            Answer::GoOn => Label::plain("Go on"),
            Answer::LeavePaused => Label::plain("Leave it paused"),
        }
    }

    /// The second answer of a permission. It names in full what it covers, or it says why it stands
    /// there and covers nothing.
    fn standing_label(&self, until: &str) -> Label {
        let covers = match self.offer() {
            Some(Covers::Action) => "for this exact command".to_string(),
            Some(Covers::Place { kind, value, .. }) => match kind {
                Kind::Share => format!("to share with {value}"),
                kind => format!("to {} to {value}", kind.deed()),
            },
            _ => {
                return Label::plain(match self.no_permission_because() {
                    Some(reason) => format!("Asks every time: {reason}"),
                    None => "Asks every time".to_string(),
                })
            }
        };
        if !self.standing_fits || !self.yes_fits {
            return Label::plain("Needs more room");
        }
        Label {
            text: format!("Yes, and don't ask again {covers} until"),
            value: Some(until.to_string()),
        }
    }

    /// Why this question gets no permission, in words. A word of the runtime this app does not know
    /// is left out, since no code word reaches a person.
    fn no_permission_because(&self) -> Option<String> {
        let ask = self.ask()?;
        let Some(Standing::None { because }) = &ask.standing else {
            return None;
        };
        Some(match because.as_str() {
            "kind-always-asks" => {
                let clash = ask.clash.as_ref();
                let kind = ask
                    .kind
                    .into_iter()
                    .chain(clash.and_then(|clash| clash.command))
                    .chain(clash.and_then(|clash| clash.question))
                    .chain(ask.command_kinds.iter().flatten().copied())
                    .find(|kind| kind.always_asks())?;
                kind.noun().to_string()
            }
            "has-options" => "the bot gave its own replies".to_string(),
            "command-differs" => "the command does not match the question".to_string(),
            "not-shown" => "nothing was shown".to_string(),
            "masked" => "part of the command is hidden".to_string(),
            "cut" => "part of the command is missing".to_string(),
            "two-actions" => "this is more than one action".to_string(),
            "not-listed" => "not on the list of safe commands".to_string(),
            "no-place" => "no single place is named".to_string(),
            "details-change" => "the details change".to_string(),
            "odd-letters" => "some letters only look like a to z".to_string(),
            "kind-unknown" => "not a known kind of action".to_string(),
            "plan" => "a plan".to_string(),
            "full-access" => format!("{} has full access", self.facts.bot),
            "unsafe-state-folder" => {
                format!("{} could change its own permissions here", self.facts.bot)
            }
            _ => return None,
        })
    }

    /// How many characters the words are over their limit.
    fn over_by(&self) -> usize {
        // JavaScript counts UTF-16 units, and the limit is the runtime's.
        self.words.encode_utf16().count().saturating_sub(WORDS_MAX)
    }

    /// Reads a word that is the whole text and stands for an answer in other apps.
    fn habit(&self) -> Habit {
        let said = self.words.trim().to_lowercase();
        let number = |answer| {
            let index = self.answers().iter().position(|row| *row == answer)?;
            self.can_choose(index).then_some(index + 1)
        };
        if self.is_permission() {
            return match said.as_str() {
                "y" | "yes" | "ok" | "approve" | "1" => Habit::Yes(number(Answer::Yes)),
                "2" if self.gate(Answer::Standing) != Gate::Never => {
                    Habit::Standing(number(Answer::Standing))
                }
                "" | "n" | "no" | "3" => Habit::No,
                _ => Habit::None,
            };
        }
        match said.as_str() {
            "y" | "yes" if self.has_yes() => Habit::Yes(number(Answer::Yes)),
            _ => Habit::None,
        }
    }

    fn reply(&self, answer: Answer) -> Reply {
        let said = |text: &str, scope| Reply::Answer {
            text: text.to_string(),
            scope,
            shown: None,
        };
        let proposal = |text: &str| Reply::Answer {
            text: text.to_string(),
            scope: Scope::Plain,
            shown: match &self.facts.sort {
                Sort::Skill {
                    draft: Draft::Ready { digest },
                } => Some(digest.clone()),
                Sort::Test { digest, .. } => digest.clone(),
                _ => None,
            },
        };
        match answer {
            Answer::Yes if self.is_permission() => said("approve", Scope::Once),
            Answer::Yes if self.ask().is_some() => said("yes", Scope::Plain),
            Answer::Yes => proposal("confirm"),
            Answer::Standing => said(
                "approve",
                Scope::Always {
                    hours: self.hours,
                    target: match self.offer() {
                        Some(Covers::Place { place, value, .. }) => {
                            Some((place.clone(), value.clone()))
                        }
                        _ => None,
                    },
                },
            ),
            Answer::No if self.is_permission() => match self.habit() {
                Habit::None => said(self.words.trim(), Scope::Deny),
                _ => said("deny", Scope::Deny),
            },
            Answer::No if self.ask().is_some() => said("no", Scope::Plain),
            Answer::No => proposal("reject"),
            Answer::Reply(index) => said(
                self.ask()
                    .and_then(|ask| ask.replies.get(index))
                    .map_or("", String::as_str),
                Scope::Plain,
            ),
            Answer::Other | Answer::Own => said(self.words.trim(), Scope::Plain),
            Answer::Seen | Answer::LeaveOff | Answer::LeavePaused => said("dismiss", Scope::Plain),
            Answer::SwitchOn => Reply::SwitchOn,
            Answer::GoOn => Reply::GoOn,
        }
    }

    /// The whole set of answers as the stored list now stands, one entry per question.
    pub fn batch_answers(&self) -> Vec<PayloadAnswer> {
        let questions = self.stored_questions();
        questions
            .iter()
            .enumerate()
            .map(|(at, question)| {
                let pick = self.pick_at(at).unwrap_or_default();
                let (text, selected) = pick_text(&question.ask, &pick);
                PayloadAnswer {
                    question_id: question.id.clone(),
                    text,
                    selected,
                    note: (!pick.note.trim().is_empty()).then(|| pick.note.trim().to_string()),
                    scope: None,
                }
            })
            .collect()
    }

    /// The reply index chosen on each question, where a reply was chosen. The sender reads the
    /// exact label the payload carried at that index, since the drawn label may differ.
    pub fn batch_reply_indexes(&self) -> Vec<Option<usize>> {
        let questions = self.stored_questions();
        questions
            .iter()
            .enumerate()
            .map(|(at, _)| {
                self.pick_at(at).and_then(|pick| match pick.chosen {
                    Some(index) => self
                        .stored_questions()
                        .get(at)
                        .and_then(|question| answers_of_ask(&question.ask).get(index).copied())
                        .and_then(|answer| match answer {
                            Answer::Reply(reply) => Some(reply),
                            _ => None,
                        }),
                    None => None,
                })
            })
            .collect()
    }

    /// The joined rendering of the batch answers, one `q1: words` line per question.
    pub fn batch_text(&self) -> String {
        self.batch_answers()
            .iter()
            .map(|answer| format!("{}: {}", answer.question_id, answer.text))
            .collect::<Vec<_>>()
            .join("\n")
    }

    /// The reply a submit of the review sends.
    fn batch_reply(&self) -> Reply {
        Reply::Batch {
            text: self.batch_text(),
            answers: self.batch_answers(),
        }
    }

    /// Whether every required question holds an answer that could be sent.
    pub fn batch_complete(&self) -> bool {
        if !self.is_batch() {
            return false;
        }
        self.stored_questions()
            .iter()
            .enumerate()
            .all(|(at, question)| {
                (!question.required || self.pick_answered(at))
                    && self.pick_at(at).is_some_and(|pick| {
                        pick.note.encode_utf16().count() <= WORDS_MAX
                            // Stale words behind a chosen reply are never sent, so only the
                            // text this pick sends counts against the bound here.
                            && pick_text(&question.ask, &pick).0.encode_utf16().count()
                                <= WORDS_MAX
                    })
            })
    }

    /// The required questions without an answer yet, by id.
    pub fn unanswered_required(&self) -> Vec<String> {
        self.stored_questions()
            .iter()
            .enumerate()
            .filter(|(at, question)| question.required && !self.pick_answered(*at))
            .map(|(_, question)| question.id.clone())
            .collect()
    }

    /// Every question with the answer it holds, in question order.
    pub fn review_rows(&self) -> Vec<ReviewRow> {
        let questions = self.stored_questions();
        questions
            .into_iter()
            .enumerate()
            .map(|(at, question)| {
                let pick = self.pick_at(at).unwrap_or_default();
                let (text, _) = pick_text(&question.ask, &pick);
                let answered = !text.trim().is_empty();
                let chosen = pick.chosen.filter(|_| answered);
                let answer =
                    chosen.and_then(|index| answers_of_ask(&question.ask).get(index).copied());
                let quoted = || format!("“{}”", text.trim());
                let (label, description) = match answer {
                    None => ("Not answered yet".to_string(), None),
                    Some(Answer::Reply(reply)) => {
                        let description = question.ask.descriptions.get(reply).cloned();
                        (text.clone(), description.flatten())
                    }
                    Some(Answer::Yes) => ("Yes".to_string(), None),
                    // A refusal with words of its own sends those words.
                    Some(Answer::No) if matches!(text.as_str(), "no" | "deny") => {
                        ("No".to_string(), None)
                    }
                    Some(_) => (quoted(), None),
                };
                let note = pick.note.trim();
                ReviewRow {
                    id: question.id,
                    question: question.text,
                    number: chosen.map(|index| index + 1),
                    label,
                    description,
                    note: (!note.is_empty()).then(|| note.to_string()),
                    answered,
                }
            })
            .collect()
    }

    // ── The last line ──────────────────────────────────────────────

    fn open_line(&self) -> String {
        let bot = &self.facts.bot;
        match self.chosen() {
            None if self.draft_waits => "Your words are kept. Choose an answer first.".to_string(),
            None if !self.yes_fits && self.has_yes() => {
                "Make the window larger to say yes.".to_string()
            }
            None => self.locked_line().unwrap_or_else(|| {
                if self.reading.paged && self.unread().is_none() {
                    "Read to the end. Now choose.".to_string()
                } else {
                    self.rest_line()
                }
            }),
            Some(_) if self.words_confirmed => {
                "Enter sends your words. Esc goes back to them.".to_string()
            }
            Some(_) if self.words_open() => self.words_line(),
            Some(Answer::Yes) if self.is_permission() => self.told_line(),
            Some(Answer::Standing) => match self.offer() {
                Some(Covers::Place { kind, value, .. }) => {
                    let deed = match kind {
                        Kind::Share => format!("shares with {value}"),
                        Kind::Send => format!("sends to {value}"),
                        _ => format!("posts to {value}"),
                    };
                    format!(
                        "Skips each question that only {deed}, {PERMISSION_USES} times at most. \
                         You will not see the text first."
                    )
                }
                _ => format!(
                    "Skips this question for this exact command, {PERMISSION_USES} times at most."
                ),
            },
            Some(Answer::Yes) if self.ask().is_some() => self.with_change_unseen(format!(
                "{bot} goes on with this answer. It asks again before an action that needs a \
                 permission."
            )),
            Some(Answer::No) if self.ask().is_some() => {
                format!("{bot} gets your No and goes on in a new run.")
            }
            Some(Answer::Reply(_)) => format!("{bot} goes on with this answer in a new run."),
            Some(Answer::SwitchOn) => match self.facts.sort {
                Sort::SwitchedOff { permissions: 1 } => {
                    "Its permission ends with this.".to_string()
                }
                Sort::SwitchedOff { permissions } if permissions > 1 => {
                    format!("Its {permissions} permissions end with this.")
                }
                _ => self.rest_line(),
            },
            Some(_) => self.rest_line(),
        }
    }

    /// The line while nothing is chosen and nothing holds a yes back.
    fn rest_line(&self) -> String {
        let bot = &self.facts.bot;
        match &self.facts.sort {
            Sort::Ask(_) => format!("{bot} starts nothing until you answer."),
            Sort::Memory => "Nothing is remembered until you answer.".to_string(),
            Sort::Skill {
                draft: Draft::Ready { .. },
            } => "All bots of this repository can use it.".to_string(),
            Sort::Skill { .. } => "Nothing is installed until you answer.".to_string(),
            Sort::Test { .. } => format!("Later runs of {bot} are checked against it."),
            Sort::Failed => "Closing changes nothing for the bot.".to_string(),
            Sort::Warning { .. } => "Nothing was undone.".to_string(),
            Sort::SwitchedOff { .. } => format!("{bot} starts nothing while it is off."),
            Sort::SpendPaused => format!("Go on lets {bot} spend again."),
        }
    }

    /// The line that says why no yes can be given, absent when one can or when the card has none.
    fn locked_line(&self) -> Option<String> {
        if !self.has_yes() {
            return None;
        }
        let bot = &self.facts.bot;
        Some(match self.lock() {
            Lock::Free => return None,
            Lock::Never(Gap::OldRuntime) => "Say no or update the bots command.".to_string(),
            Lock::Never(Gap::Masked) => {
                format!("Say no and ask {bot} to name the secret by its variable.")
            }
            Lock::Never(Gap::Cut) => format!("Say no and ask {bot} to show less."),
            Lock::Never(Gap::Placeholder | Gap::NoText) => self.rest_line(),
            Lock::Never(Gap::BatchApproval) => {
                "Say no: an approval in a batch cannot be approved yet.".to_string()
            }
            Lock::Unread if matches!(self.facts.sort, Sort::Skill { .. }) => format!(
                "{} Read to the end before you can say yes.",
                self.rest_line()
            ),
            Lock::Unread => "Read to the end before you can say yes.".to_string(),
            Lock::Waiting => "Wait for the change or say no.".to_string(),
            // The place comes from the record that names the change, so none is on its way.
            Lock::NoPlace if self.ask().is_some_and(|ask| ask.change == Change::Failed) => {
                "The folder it runs in is not known. Say no.".to_string()
            }
            Lock::NoPlace => "Wait for the folder it runs in or say no.".to_string(),
            Lock::UnreadNames => "Read every file name before you can say yes.".to_string(),
        })
    }

    /// What a yes to an action does. It promises only what the runtime does.
    fn told_line(&self) -> String {
        let bot = &self.facts.bot;
        let Some(ask) = self.ask() else {
            return self.rest_line();
        };
        let told = match (ask.shows, &ask.clash) {
            (Shows::Nothing, _) => {
                return self.with_change_unseen(format!(
                    "{bot} gets your yes. It did not show what it will run."
                ))
            }
            (Shows::Plan { .. }, _) => "do this plan".to_string(),
            (Shows::Details, _) => "use exactly this".to_string(),
            (
                Shows::Command { .. },
                Some(Clash {
                    row: ClashRow::Other | ClashRow::Also | ClashRow::Unsaid,
                    command: Some(kind),
                    ..
                }),
            ) => format!("run this {}", kind.noun()),
            (Shows::Command { .. }, _) => "run exactly this".to_string(),
        };
        self.with_change_unseen(format!(
            "{bot} is told to {told}. Nobody checks that it does."
        ))
    }

    fn with_change_unseen(&self, line: String) -> String {
        let unseen = self.ask().is_some_and(|ask| {
            matches!(
                ask.change,
                Change::TooLarge | Change::Failed | Change::NotMeasured
            )
        });
        if unseen {
            format!("{line} You did not see its change.")
        } else {
            line
        }
    }

    fn words_line(&self) -> String {
        let bot = &self.facts.bot;
        let over = self.over_by();
        if over > 0 {
            return too_long(over);
        }
        let empty = self.words.trim().is_empty();
        match self.habit() {
            Habit::Yes(Some(_)) => {
                return "Enter chooses Yes. Nothing is sent yet.".to_string();
            }
            Habit::Standing(Some(_)) => {
                return "Enter chooses 2. Nothing is sent yet.".to_string();
            }
            Habit::Yes(None) | Habit::Standing(None) => {
                return self.locked_line().unwrap_or_else(|| self.rest_line());
            }
            Habit::No => {
                let unread = matches!(self.lock(), Lock::Unread | Lock::UnreadNames);
                return if empty && unread {
                    "You can say no without reading on.".to_string()
                } else {
                    format!("{bot} drops this and goes on in a new run.")
                };
            }
            Habit::None => {}
        }
        match self.chosen() {
            Some(Answer::Own) if empty => self.rest_line(),
            Some(Answer::Other) if empty && self.has_yes() => {
                format!("Type what {bot} should do, or choose 2 for No.")
            }
            Some(Answer::Other) if empty => format!("Type what {bot} should do."),
            Some(Answer::No) => format!("{bot} gets your words and goes on in a new run."),
            _ => format!("{bot} goes on with your words in a new run."),
        }
    }

    fn sending_line(&self, answer: Option<Answer>) -> String {
        if self.is_batch() {
            return "Sending your answers…".to_string();
        }
        let bot = &self.facts.bot;
        match answer {
            Some(Answer::Yes) => format!("Sending Yes to {bot}…"),
            Some(Answer::Standing) => "Sending Yes and the permission…".to_string(),
            Some(Answer::No) => format!("Sending No to {bot}…"),
            Some(Answer::Reply(_)) => format!("Sending your answer to {bot}…"),
            Some(Answer::Other | Answer::Own) => format!("Sending your words to {bot}…"),
            Some(Answer::SwitchOn) => format!("Switching {bot} on…"),
            Some(Answer::GoOn) => format!("Letting {bot} go on…"),
            Some(Answer::Seen | Answer::LeaveOff | Answer::LeavePaused) | None => {
                "Closing this…".to_string()
            }
        }
    }

    fn ended_line(&self, ended: &Ended, clock: Clock) -> String {
        let bot = &self.facts.bot;
        match ended {
            Ended::Expired => match self.facts.expires_at {
                Some(at) => format!(
                    "Nobody answered by {}. No new run was started.",
                    day(clock, at)
                ),
                None => "Nobody answered in time. No new run was started.".to_string(),
            },
            Ended::Answered { by, at, said } => {
                let who = by.as_deref().unwrap_or("You");
                let said = match said {
                    Said::Yes => "Yes".to_string(),
                    Said::No => "No".to_string(),
                    Said::Words(words) => {
                        format!("“{}”", words.trim().lines().next().unwrap_or_default())
                    }
                };
                format!("{who} answered at {}: {said}", day(clock, *at))
            }
            Ended::Withdrawn(cause) => match cause.as_deref() {
                Some("bot-removed") => format!("Withdrawn: {bot} was removed."),
                Some("bot-disabled") => format!("Withdrawn: {bot} was switched off."),
                Some("approval-changed") => format!("Withdrawn: {bot} was changed."),
                _ => "Withdrawn.".to_string(),
            },
        }
    }
}

/// What a word that is the whole text stands for. A number is absent while that answer cannot be
/// chosen.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Habit {
    Yes(Option<usize>),
    Standing(Option<usize>),
    No,
    None,
}

impl Gap {
    fn words(self) -> &'static str {
        match self {
            Gap::OldRuntime => "the bots command is older than this app",
            Gap::Masked => "part of the command is hidden",
            Gap::Cut => "part of the command is missing",
            Gap::Placeholder => "its description is not written yet",
            Gap::NoText => "nothing to read",
            Gap::BatchApproval => "an approval in a batch cannot be approved yet",
        }
    }
}

/// The answers one ask offers, without the card state. The batch helpers read a stored pick
/// against it in place of the shown card.
fn answers_of_ask(ask: &Ask) -> Vec<Answer> {
    if ask.asks != Some(Asks::Answer) {
        return vec![Answer::Yes, Answer::Standing, Answer::No];
    }
    if !ask.replies.is_empty() {
        return (0..ask.replies.len())
            .map(Answer::Reply)
            .chain([Answer::Other])
            .collect();
    }
    if ask.yes_no == Some(true) {
        return vec![Answer::Yes, Answer::No, Answer::Other];
    }
    vec![Answer::Own]
}

/// The text and selected labels one pick sends, read against its own ask.
fn pick_text(ask: &Ask, pick: &Pick) -> (String, Vec<String>) {
    let Some(index) = pick.chosen else {
        return (String::new(), Vec::new());
    };
    let Some(answer) = answers_of_ask(ask).get(index).copied() else {
        return (String::new(), Vec::new());
    };
    let permission = ask.asks != Some(Asks::Answer);
    match answer {
        Answer::Yes if permission => ("approve".to_string(), Vec::new()),
        Answer::Yes => ("yes".to_string(), Vec::new()),
        Answer::Standing => ("approve".to_string(), Vec::new()),
        Answer::No if permission => {
            let said = pick.words.trim().to_lowercase();
            let words = if said.is_empty() || matches!(said.as_str(), "n" | "no" | "3" | "deny") {
                "deny".to_string()
            } else {
                pick.words.trim().to_string()
            };
            (words, Vec::new())
        }
        Answer::No => ("no".to_string(), Vec::new()),
        Answer::Reply(at) => {
            let label = ask.replies.get(at).cloned().unwrap_or_default();
            (label.clone(), vec![label])
        }
        Answer::Other | Answer::Own => (pick.words.trim().to_string(), Vec::new()),
        _ => (String::new(), Vec::new()),
    }
}

/// Whether one pick holds an answer that could be sent for its ask.
fn pick_answered(ask: &Ask, pick: &Pick) -> bool {
    let (text, _) = pick_text(ask, pick);
    !text.trim().is_empty()
}

fn too_long(over: usize) -> String {
    let word = if over == 1 { "character" } else { "characters" };
    format!("Too long by {over} {word}.")
}

fn clash_note(clash: &Clash) -> Note {
    let warns = clash.row != ClashRow::NotShown;
    let command = clash.command.map(Kind::noun);
    let question = clash.question.map(Kind::noun);
    let text = match (clash.row, command, question) {
        (ClashRow::Other, Some(command), Some(question)) => {
            format!("This is a {command}. The question says {question}.")
        }
        (ClashRow::Also, Some(command), Some(question)) => {
            format!("This is also a {command}. The question says {question}.")
        }
        (ClashRow::Unsaid, Some(command), _) => {
            format!("This is a {command}. The question does not say so.")
        }
        (ClashRow::NotShown, _, Some(question)) => {
            format!("The command does not show a {question}.")
        }
        // A kind this app has no word for must not hide the warning itself.
        (ClashRow::NotShown, _, None) => {
            "The command does not show what the question says.".to_string()
        }
        _ => "This command does another thing than the question says.".to_string(),
    };
    Note { text, warns }
}

/// The folded row of the changed files: the last part of the names on top, then how many more.
///
/// `top` holds the names that stand on top, ready to draw, and `files` counts all of them.
pub fn folded_names(top: &[String], files: usize) -> String {
    let mut names: Vec<&str> = top
        .iter()
        .map(|name| name.rsplit('/').next().unwrap_or(name))
        .collect();
    let rest = files.saturating_sub(names.len());
    let more = match rest {
        0 => None,
        1 if names.is_empty() => Some("1 file".to_string()),
        n if names.is_empty() => Some(format!("{n} files")),
        1 => Some("1 more file".to_string()),
        n => Some(format!("{n} more files")),
    };
    if let Some(more) = &more {
        names.push(more);
    }
    match names.split_last() {
        Some((last, [])) => format!("▸ {last}"),
        Some((last, others)) => format!("▸ {} and {last}", others.join(", ")),
        None => "▸ 0 files".to_string(),
    }
}

fn files_word(files: usize) -> String {
    if files == 1 {
        return "1 file".to_string();
    }
    let digits = files.to_string();
    let mut grouped = String::with_capacity(digits.len() + digits.len() / 3);
    for (at, digit) in digits.chars().enumerate() {
        if at > 0 && (digits.len() - at).is_multiple_of(3) {
            grouped.push(',');
        }
        grouped.push(digit);
    }
    format!("{grouped} files")
}

/// `+112 -9`, without a number that is zero or not known.
fn line_counts(added: Option<u64>, removed: Option<u64>) -> Option<String> {
    let added = added.filter(|n| *n > 0).map(|n| format!("+{n}"));
    let removed = removed.filter(|n| *n > 0).map(|n| format!("-{n}"));
    let counts: Vec<String> = added.into_iter().chain(removed).collect();
    (!counts.is_empty()).then(|| counts.join(" "))
}

/// An instant inside a sentence: the clock alone today, else the day in front of it.
fn day(clock: Clock, at: EpochMs) -> String {
    let words = short_date(clock.now, at, clock.offset);
    if let Some(time) = words.strip_prefix("Tomorrow ") {
        return format!("tomorrow {time}");
    }
    // Seen from the instant itself, now is tomorrow exactly when the instant was yesterday.
    if short_date(at, clock.now, clock.offset).starts_with("Tomorrow ") {
        return format!("yesterday {}", short_date(at, at, clock.offset));
    }
    words
}

// ───────────────────────────────────────────────────────────────────
// 8. THE ROWS EACH PART GETS
// ───────────────────────────────────────────────────────────────────

/// The room a card may take.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Room {
    /// The rows of the window.
    pub window_rows: usize,
    /// The cells for text while the card takes the window.
    pub window_text: usize,
    /// The rows and the cells for text of a box on the page, absent where the page is too narrow
    /// for one.
    pub page: Option<(usize, usize)>,
    /// Whether the mouse can press the card, so its answers and what sends them are buttons.
    pub buttons: bool,
}

/// The rows of the parts above the answers, measured by the code that draws them.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Body {
    /// Whether the deadline needs a row of its own.
    pub deadline_apart: bool,
    /// The question and the rows right under it.
    pub question: usize,
    /// The dashed rules with a label and a change in one row.
    pub labels: usize,
    /// All rows of the evidence that can scroll.
    pub evidence: usize,
    /// The rows under the lower dashed rule: what is odd about the command and where it runs.
    pub under: usize,
}

/// The shape of a card. It is picked when the card opens and when the window changes its size, for
/// the tallest state the card can take, so no choice and no word moves an answer.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Shape {
    /// Whether the card is a box on the page.
    pub boxed: bool,
    /// The cells for text.
    pub text: usize,
    /// The rows the card may take.
    pub rows: usize,
    /// How much is left out, see [`Level`].
    level: Level,
    /// The rows between the answers and the last rule, or the lower edge of the box.
    foot: usize,
    /// The fewest rows the evidence gets.
    least: usize,
    /// Whether the row with the buttons that send the answer or let go of it stands at the foot.
    buttons: bool,
}

/// What a card without room leaves out. Each level holds those before it, except that `NoLine`
/// brings the header back.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
enum Level {
    /// Nothing.
    Full,
    /// The blank rows.
    NoBlanks,
    /// The header, so the line under the answers has room in each state.
    NoHeader,
    /// The line under the answers and its rows.
    NoLine,
    /// The evidence but one row.
    OneRow,
    /// The header too.
    NoHeaderNoLine,
    /// The row of the deadline, which moves into the title.
    DeadlineUp,
    /// The lower dashed rule and the rule over the footer.
    FewRules,
    /// All but one row of the answers that are not chosen.
    CutAnswers,
    /// Areas of their own: all parts above the answers scroll together.
    OneArea,
}

const TIGHT: [Level; 7] = [
    Level::NoLine,
    Level::OneRow,
    Level::NoHeaderNoLine,
    Level::DeadlineUp,
    Level::FewRules,
    Level::CutAnswers,
    Level::OneArea,
];

/// The rows of one frame, from top to bottom.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Plan {
    /// Whether the header of the window stands.
    pub header: bool,
    /// Whether the deadline stands in the title.
    pub deadline_in_title: bool,
    /// The rows of the one area all parts above the answers share. Absent while each has its own.
    pub area: Option<usize>,
    /// The rows of the evidence, its marks for more rows among them.
    pub evidence: usize,
    /// Whether the lower dashed rule stands.
    pub lower_rule: bool,
    /// Whether a blank row stands above the answers.
    pub blank: bool,
    /// The rows of each answer. One row for a longer answer means it is cut.
    pub answers: Vec<usize>,
    /// The rows of the line for words.
    pub words: usize,
    /// The blank rows under the answers and the words. In a box one of them stands above the last
    /// line and the others below it.
    pub gap: usize,
    /// The rows of the last line. Zero leaves it out, in the window with the rule over it.
    pub line: usize,
    /// Whether the last line has its rule. Without one it may be cut, since it only has the rows
    /// that could be spared.
    pub line_rule: bool,
    /// Whether the row with the buttons stands under the last line.
    pub buttons: bool,
    /// Whether the rule over the footer stands.
    pub footer_rule: bool,
    /// Whether the answer with a permission could stand whole when chosen. Hand it to
    /// [`Card::set_standing_fits`].
    pub standing_fits: bool,
}

impl Card {
    /// Picks the shape of the card.
    ///
    /// The row with the buttons takes only a row that is free in that shape. A card without one
    /// is sent from the footer, whose words work as a button too.
    pub fn shape(&self, body: Body, room: Room) -> Shape {
        let shape = self.shape_without_buttons(body, room);
        let with = Shape {
            buttons: true,
            ..shape
        };
        let card = self.unchosen();
        let wanted = room.buttons && !self.is_over() && !self.opened;
        let steady = shape.level <= Level::NoHeader;
        if wanted && steady && card.height(body, &with, with.level, with.least, None) <= with.rows {
            return with;
        }
        shape
    }

    fn shape_without_buttons(&self, body: Body, room: Room) -> Shape {
        // A choice would ask for rows of its own and so change the shape.
        let card = self.unchosen();
        let folded = body.evidence.min(FOLDED_ROWS);
        let boxed = |level, least| {
            let (rows, text) = room
                .page
                .filter(|_| !card.opened && card.held_box != Some(false))?;
            let shape = Shape {
                boxed: true,
                text,
                rows,
                level,
                foot: card.box_foot(text),
                least,
                buttons: false,
            };
            (card.height(body, &shape, shape.level, least, None) <= rows).then_some(shape)
        };
        let window = |levels: &[Level], least| {
            levels.iter().find_map(|level| {
                let shape = Shape {
                    boxed: false,
                    text: room.window_text,
                    rows: room.window_rows,
                    level: *level,
                    foot: card.tallest_foot(room.window_text),
                    least,
                    buttons: false,
                };
                (card.height(body, &shape, *level, least, None) <= shape.rows).then_some(shape)
            })
        };
        let easy = [Level::Full, Level::NoBlanks, Level::NoHeader];
        // While the change is read the box stands wherever it can, and it stays when the change
        // lands. Only names the operator opens may ask for the window.
        let keeps_box = (card.reads_change() || card.held_box == Some(true))
            && (card.change_folded || card.ask().is_some_and(|ask| ask.shows == Shows::Nothing));
        let kept = || {
            [body.evidence, folded, body.evidence.min(1)]
                .into_iter()
                .find_map(|least| {
                    boxed(Level::Full, least).or_else(|| boxed(Level::NoBlanks, least))
                })
        };
        boxed(Level::Full, body.evidence)
            .or_else(|| keeps_box.then(kept).flatten())
            .or_else(|| window(&easy, body.evidence))
            .or_else(|| boxed(Level::Full, folded))
            .or_else(|| window(&[Level::NoLine], body.evidence))
            .or_else(|| window(&easy, folded))
            .or_else(|| window(&[Level::NoLine], folded))
            .or_else(|| window(&TIGHT[1..5], body.evidence.min(1)))
            .unwrap_or(Shape {
                boxed: false,
                text: room.window_text,
                rows: room.window_rows,
                // How many answers are cut, and whether that is enough, depends on the chosen one.
                level: Level::CutAnswers,
                foot: 0,
                least: body.evidence.min(1),
                buttons: false,
            })
    }

    /// The rows of the card in its state now.
    ///
    /// While the shape has room for the tallest state each state gets the same rows. A shape that
    /// left the last line out, and opened evidence, share the rows under the answers by state.
    pub fn plan(&self, body: Body, shape: &Shape, clock: Clock) -> Plan {
        let mut plan = self.plan_rows(body, shape, clock);
        // A card that is over has no answers left to hold still, so a free row names the bots.
        if self.is_over() && !shape.boxed && !plan.header && plan.gap > 0 {
            plan.header = true;
            plan.gap -= 1;
        }
        plan
    }

    fn plan_rows(&self, body: Body, shape: &Shape, clock: Clock) -> Plan {
        let steady = shape.level <= Level::NoHeader && !self.opened;
        if steady {
            return self.steady_plan(body, shape, clock);
        }
        if self.is_over() {
            return self.loose_plan(body, shape, clock);
        }
        let still = self.unchosen().loose_plan(body, shape, clock);
        self.under_answers(still, shape.text, clock)
            .unwrap_or_else(|| self.loose_plan(body, shape, clock))
    }

    /// This card with nothing chosen and nothing sent. Its rows are those every choice keeps. Where
    /// words are the only answer their line counts as open, so its rows are there from the start.
    fn unchosen(&self) -> Self {
        let mut card = self.clone();
        if !self.is_over() {
            card.phase = Phase::Open;
            card.draft_waits = false;
            card.chosen = None;
            card.open_own_line();
        }
        card
    }

    /// The plan of the unchosen card with the rows under its answers shared out for this state.
    /// Absent where a chosen answer or the words typed so far have no room without moving a row.
    fn under_answers(&self, still: Plan, text: usize, clock: Clock) -> Option<Plan> {
        let whole = self.answer_rows(text);
        let cut = |index: usize| still.answers.get(index) != whole.get(index);
        if still.area.is_some() || self.chosen.is_some_and(cut) {
            return None;
        }
        let mut plan = still;
        let mut free = plan.words + plan.gap + plan.line + usize::from(plan.line_rule);
        let wanted = if self.editor_open() { WORDS_ROWS } else { 0 };
        if free < wanted && plan.footer_rule {
            plan.footer_rule = false;
            free += 1;
        }
        // Words that do not fit in the rows left must still be read before they go out.
        if wanted > free && self.word_rows(text) > free {
            return None;
        }
        plan.words = wanted.min(free);
        free -= plan.words;
        let line = self.line_rows(text, clock);
        // Opened evidence left one row for the line, so a longer one takes that of the footer rule.
        let needs_rule = self.opened && plan.words == 0 && line == free;
        if needs_rule && plan.footer_rule {
            plan.footer_rule = false;
            free += 1;
        }
        plan.line_rule = (plan.footer_rule || needs_rule) && line < free;
        plan.line = if plan.line_rule { line } else { 0 };
        plan.gap = free - plan.line - usize::from(plan.line_rule);
        self.with_last_line(plan, 0, text, clock)
    }

    /// The rows of a card without room for its tallest state, by what this state needs.
    fn loose_plan(&self, body: Body, shape: &Shape, clock: Clock) -> Plan {
        let first = if self.opened && shape.level <= Level::NoHeader {
            // Opened evidence takes the rows kept for another state.
            let line = self.line_rows(shape.text, clock);
            let words = if self.editor_open() { WORDS_ROWS } else { 0 };
            let open = Shape {
                foot: line + words,
                least: body.evidence.min(FOLDED_ROWS),
                ..*shape
            };
            for level in [Level::Full, Level::NoBlanks, Level::NoHeader] {
                // The blank row above the answers goes only for evidence that needs its place.
                let least = match level {
                    Level::Full => body.evidence,
                    _ => open.least,
                };
                let used = self.height(body, &open, level, least, None);
                if used <= open.rows {
                    let evidence = body.evidence.min(least + open.rows - used);
                    let used = self.height(body, &open, level, evidence, None);
                    return Plan {
                        header: level != Level::NoHeader,
                        evidence,
                        lower_rule: body.labels > 0,
                        blank: level == Level::Full,
                        answers: self.answer_rows(shape.text),
                        words,
                        gap: open.rows - used,
                        line,
                        line_rule: true,
                        footer_rule: true,
                        standing_fits: true,
                        ..Plan::default()
                    };
                }
            }
            Level::NoLine
        } else {
            shape.level
        };
        self.tight_plan(body, shape, first, clock)
    }

    fn steady_plan(&self, body: Body, shape: &Shape, clock: Clock) -> Plan {
        let spare = |evidence| {
            shape
                .rows
                .saturating_sub(self.height(body, shape, shape.level, evidence, None))
        };
        let evidence = body.evidence.min(shape.least + spare(shape.least));
        // A box is as tall as its content, so rows it leaves over belong to the page.
        let free = if shape.boxed { 0 } else { spare(evidence) };
        let foot = shape.foot + free;
        let line = self.line_rows(shape.text, clock).min(foot);
        let words = if self.editor_open() {
            let most = if shape.boxed {
                WORDS_ROWS
            } else {
                WORDS_ROWS_MAX
            };
            self.word_rows(shape.text).min(most).min(foot - line)
        } else {
            0
        };
        Plan {
            header: !shape.boxed && shape.level != Level::NoHeader,
            deadline_in_title: false,
            area: None,
            evidence,
            lower_rule: body.labels > 0,
            blank: shape.level == Level::Full,
            answers: self.answer_rows(shape.text),
            words,
            gap: foot - line - words,
            line,
            line_rule: true,
            buttons: shape.buttons,
            footer_rule: !shape.boxed,
            standing_fits: true,
        }
    }

    fn tight_plan(&self, body: Body, shape: &Shape, first: Level, clock: Clock) -> Plan {
        let words = if self.editor_open() { WORDS_ROWS } else { 0 };
        let whole = self.answer_rows(shape.text);
        let standing_fits = self.standing_would_fit(&whole, shape.rows);
        let answers = self.answers();
        let shape = &Shape {
            boxed: false,
            foot: words,
            ..*shape
        };
        for level in TIGHT.into_iter().filter(|level| *level >= first) {
            let least = if level == Level::NoLine {
                shape.least
            } else {
                body.evidence.min(1)
            };
            let mut rows = whole.clone();
            if level == Level::CutAnswers {
                // The answer with the permission is the longest and is cut first, then from the
                // last one up. The chosen one stands whole.
                let mut order: Vec<usize> = (0..rows.len()).rev().collect();
                // On the review the rows outnumber the answers of the last question, and no row
                // holds a standing answer, so only a real answer can sort first.
                order.sort_by_key(|index| {
                    self.on_review() || answers.get(*index) != Some(&Answer::Standing)
                });
                for index in order {
                    if self.height(body, shape, level, least, Some(&rows)) <= shape.rows {
                        break;
                    }
                    if self.chosen != Some(index) {
                        rows[index] = 1;
                    }
                }
            }
            if level == Level::OneArea {
                break;
            }
            let used = self.height(body, shape, level, least, Some(&rows));
            if used > shape.rows {
                continue;
            }
            let evidence = body.evidence.min(least + shape.rows - used);
            let used = self.height(body, shape, level, evidence, Some(&rows));
            let spare = shape.rows - used;
            // The line returns in each state that leaves it and its rule enough rows.
            let line = self.line_rows(shape.text, clock);
            let line = if level < Level::FewRules && line < spare {
                line
            } else {
                0
            };
            let plan = Plan {
                header: level < Level::NoHeaderNoLine,
                deadline_in_title: level >= Level::DeadlineUp,
                area: None,
                evidence,
                lower_rule: body.labels > 0 && level < Level::FewRules,
                blank: false,
                answers: rows,
                words,
                gap: spare - if line > 0 { line + 1 } else { 0 },
                line,
                line_rule: line > 0,
                buttons: false,
                footer_rule: level < Level::FewRules,
                standing_fits,
            };
            // Where nothing can be spared the parts share one area, which gives up a row.
            match self.with_last_line(plan, 0, shape.text, clock) {
                Some(plan) => return plan,
                None => break,
            }
        }
        let mut rows: Vec<usize> = whole
            .iter()
            .enumerate()
            .map(|(index, whole)| {
                if self.chosen == Some(index) {
                    *whole
                } else {
                    1
                }
            })
            .collect();
        // The title and the footer keep a row each. One row to read in stays, so a chosen answer
        // that leaves none is cut and its words stand below it.
        let taken = |rows: &[usize]| 2 + words + rows.iter().sum::<usize>();
        if taken(&rows) >= shape.rows {
            rows.iter_mut().for_each(|rows| *rows = 1);
        }
        let content = 1 + body.question + body.labels + body.evidence + body.under;
        let room = shape.rows.saturating_sub(taken(&rows)).max(1);
        let area = content.min(room);
        let over = (taken(&rows) + room).saturating_sub(shape.rows);
        let plan = Plan {
            deadline_in_title: true,
            area: Some(area),
            gap: room - area,
            answers: rows,
            words,
            standing_fits,
            ..Plan::default()
        };
        self.with_last_line(plan.clone(), over, shape.text, clock)
            .unwrap_or(plan)
    }

    /// Gives the last line a row where it alone says why nothing was sent or why no yes can be
    /// chosen: once the card no longer waits for a choice, with too many words, with kept words that
    /// wait for one, with a typed yes that cannot be chosen and while something a yes needs is on
    /// its way. `over` counts the rows the plan
    /// is too tall by. Absent when the plan has no row to spare for it.
    fn with_last_line(
        &self,
        mut plan: Plan,
        over: usize,
        text: usize,
        clock: Clock,
    ) -> Option<Plan> {
        let waits = self.chosen().is_none()
            && self.has_yes()
            && matches!(self.lock(), Lock::Waiting | Lock::NoPlace);
        let no_yes = matches!(self.habit(), Habit::Yes(None) | Habit::Standing(None));
        let blocked =
            self.over_by() > 0 || self.draft_waits || waits || self.words_open() && no_yes;
        if self.phase == Phase::Open && !blocked || plan.line > 0 {
            return Some(plan);
        }
        if plan.gap > 0 {
            plan.line = self.line_rows(text, clock).min(plan.gap);
            plan.gap -= plan.line;
            return Some(plan);
        }
        plan.line = 1;
        (0..=over)
            .all(|_| self.spare_row(&mut plan))
            .then_some(plan)
    }

    /// Takes one row from what a card that waits for no choice misses least.
    fn spare_row(&self, plan: &mut Plan) -> bool {
        if plan.header {
            plan.header = false;
            return true;
        }
        if plan.footer_rule {
            plan.footer_rule = false;
            return true;
        }
        if plan.lower_rule {
            plan.lower_rule = false;
            return true;
        }
        let chosen = self.chosen;
        let mut others = |least: usize| {
            let rows = plan.answers.iter_mut().enumerate().rev();
            rows.filter(|(index, _)| chosen != Some(*index))
                .map(|(_, rows)| rows)
                .find(|rows| **rows > least)
                .map(|rows| *rows -= 1)
                .is_some()
        };
        if others(1) {
            return true;
        }
        let text = plan.area.as_mut().unwrap_or(&mut plan.evidence);
        if *text > 1 {
            *text -= 1;
            return true;
        }
        if plan.words > 1 {
            plan.words -= 1;
            return true;
        }
        // More replies than the window has rows: the last ones go before the word that nothing left.
        others(0)
    }

    /// Whether the answer with the permission stands whole in a window of `rows` rows with the
    /// other answers cut and one row left to read in.
    fn standing_would_fit(&self, whole: &[usize], rows: usize) -> bool {
        let answers = self.answers();
        let Some(index) = answers
            .iter()
            .position(|answer| *answer == Answer::Standing)
        else {
            return true;
        };
        // The rows are those of the whole answer, also while the card shows `Needs more room`.
        let standing = whole.get(index).copied().unwrap_or(1);
        3 + (answers.len() - 1) + standing <= rows
    }

    /// The rows of a frame whose evidence has `evidence` rows.
    fn height(
        &self,
        body: Body,
        shape: &Shape,
        level: Level,
        evidence: usize,
        answers: Option<&[usize]>,
    ) -> usize {
        let answers: usize = match answers {
            Some(rows) => rows.iter().sum(),
            None => self.answer_rows(shape.text).iter().sum(),
        };
        let deadline = body.deadline_apart && level < Level::DeadlineUp;
        let rule = body.labels > 0 && level < Level::FewRules;
        let blank = level == Level::Full;
        let content = 1
            + usize::from(deadline)
            + body.question
            + body.labels
            + evidence
            + usize::from(rule)
            + body.under
            + usize::from(blank)
            + answers
            + usize::from(shape.buttons);
        if shape.boxed {
            return content + 2 + shape.foot;
        }
        let header = matches!(
            level,
            Level::Full | Level::NoBlanks | Level::NoLine | Level::OneRow
        );
        let line_rule = level <= Level::NoHeader;
        let footer_rule = level < Level::FewRules;
        let foot = if line_rule || level >= Level::NoLine && self.editor_open() {
            shape.foot
        } else {
            0
        };
        // The title and the footer never go.
        content + 2 + usize::from(header) + usize::from(line_rule) + usize::from(footer_rule) + foot
    }

    /// The rows of each answer in its tallest state, so choosing one or moving its end moves none.
    fn answer_rows(&self, text: usize) -> Vec<usize> {
        if self.is_over() {
            return Vec::new();
        }
        // The review draws one truncated row per question and its submit line, whatever was
        // typed, so its rows never grow with a note.
        if self.on_review() {
            return vec![1; self.question_count() + 1];
        }
        let answers = self.answers();
        let mut whole = self.clone();
        whole.standing_fits = true;
        whole.yes_fits = true;
        answers
            .iter()
            .enumerate()
            .map(|(index, answer)| {
                let digits = (index + 1).to_string().len() - 1;
                let width = text.saturating_sub(ANSWER_INDENT + digits).max(1);
                // No end has longer words than one of tomorrow.
                let label = whole.label_of(*answer, "tomorrow 00:00");
                // A reply is drawn with each character named and breaks inside a long address, so
                // its rows are counted by the function that draws them. A row too few would keep it
                // from ever standing whole.
                if matches!(answer, Answer::Reply(_)) {
                    let own = shown::rows(&label.line(None, width), Role::Prose, width).len();
                    // A description stands under its reply and takes rows of its own.
                    let described = match answer {
                        Answer::Reply(at) => self
                            .ask()
                            .and_then(|ask| ask.descriptions.get(*at))
                            .and_then(|description| description.as_deref())
                            .map_or(0, |description| {
                                wrap_words(description, width.saturating_sub(2).max(1)).len()
                            }),
                        _ => 0,
                    };
                    return own + described;
                }
                let plain = label.rows(width, None).len();
                plain.max(label.rows(width, Some(('‹', '›'))).len())
            })
            .collect()
    }

    /// The cells one row of the operator's words has.
    pub fn words_width(text: usize) -> usize {
        text.saturating_sub(WORDS_INDENT).max(1)
    }

    fn word_rows(&self, text: usize) -> usize {
        crate::text::draft::wrap_draft(self.active_words(), Self::words_width(text)).len()
    }

    fn line_rows(&self, text: usize, clock: Clock) -> usize {
        wrap(&self.last_line(clock).text, text.max(1)).len()
    }

    /// The rows the last line can need, for the states without words and for those with them.
    fn line_needs(&self, text: usize) -> (usize, usize) {
        let mut probe = self.clone();
        probe.phase = Phase::Open;
        probe.guest = None;
        probe.draft_waits = false;
        let mut plain = 0;
        let mut worded = 0;
        for read in [false, true] {
            probe.reading = Reading::default();
            if read {
                probe.reading.parts.insert(
                    Part::All,
                    Read {
                        done: true,
                        ..Read::default()
                    },
                );
            }
            for chosen in std::iter::once(None).chain((0..self.answers().len()).map(Some)) {
                probe.chosen = chosen;
                let words: &[&str] = if probe.words_open() {
                    &["", "yes", "words"]
                } else {
                    &[""]
                };
                for words in words {
                    probe.words = (*words).to_string();
                    let rows = wrap(&probe.open_line(), text.max(1)).len();
                    if probe.words_open() {
                        worded = worded.max(rows);
                    } else {
                        plain = plain.max(rows);
                    }
                    if chosen.is_some() {
                        plain =
                            plain.max(wrap(&probe.sending_line(probe.chosen()), text.max(1)).len());
                    }
                }
            }
        }
        (plain, worded)
    }

    /// The rows under the answers in the window that hold each state.
    fn tallest_foot(&self, text: usize) -> usize {
        match self.line_needs(text) {
            (plain, 0) => plain,
            (plain, worded) => plain.max(worded + WORDS_ROWS),
        }
    }

    /// The rows under the answers in the box.
    fn box_foot(&self, text: usize) -> usize {
        match self.line_needs(text) {
            (plain, 0) => plain + 1,
            (plain, worded) => BOX_FOOT.max(plain + 1).max(worded + WORDS_ROWS),
        }
    }
}

// ───────────────────────────────────────────────────────────────────
// 9. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    /// 21:14 on some day.
    const NOW: EpochMs = 20_000 * 24 * HOUR_MS + 21 * HOUR_MS + 14 * 60_000;

    const YES: &str = "hello is told to run exactly this. Nobody checks that it does.";
    const LOCKED: &str = "Read to the end before you can say yes.";

    fn clock() -> Clock {
        Clock {
            now: NOW,
            offset: |_| 0,
        }
    }

    fn facts(sort: Sort) -> Facts {
        Facts {
            item: ItemId("item".into()),
            bot: "hello".into(),
            text: "Delete last year's build folders?".into(),
            place: Some((2, 2)),
            expires_at: Some(NOW + 4 * HOUR_MS),
            sort,
            questions: Vec::new(),
        }
    }

    /// The question that wants to run one command and can get a permission.
    fn command() -> Ask {
        Ask {
            asks: Some(Asks::Approval),
            shows: Shows::Command { lines: 1 },
            masked: Some(false),
            kind: Some(Kind::Delete),
            command_kinds: Some(vec![Kind::Delete]),
            runs_in: Some(Whereabouts {
                copy: true,
                path: "~/code/shop".into(),
                branch: Some("worktrees/412-hello".into()),
            }),
            standing: Some(Standing::Offer {
                covers: Covers::Action,
                max_hours: 24,
            }),
            ..Ask::default()
        }
    }

    fn plain(yes_no: bool, replies: &[&str]) -> Ask {
        Ask {
            asks: Some(Asks::Answer),
            yes_no: Some(yes_no),
            replies: replies.iter().map(|reply| reply.to_string()).collect(),
            ..Ask::default()
        }
    }

    fn asked(ask: Ask) -> Card {
        Card::open(facts(Sort::Ask(Box::new(ask))), Opening::Asked)
    }

    fn itself(ask: Ask) -> Card {
        Card::open(facts(Sort::Ask(Box::new(ask))), Opening::Itself(NOW))
    }

    /// Shows the first `end` of `of` rows of each part that still counts.
    fn show(card: &mut Card, end: usize, of: usize) {
        let parts = card
            .needs()
            .into_iter()
            .map(|part| Drawn {
                part,
                width: 48,
                of,
                start: 0,
                end,
            })
            .collect();
        card.drawn(&Frame {
            turn: card.turn(),
            parts,
            scrolls: of > end,
            choice: Some(card.choice()),
        });
    }

    fn read(card: &mut Card) {
        show(card, 1, 1);
    }

    fn all_read(ask: Ask) -> Card {
        let mut card = asked(ask);
        read(&mut card);
        card
    }

    fn write(card: &mut Card, words: &str) {
        for c in words.chars() {
            card.typed(c, NOW);
        }
        read(card);
    }

    fn line(card: &Card) -> String {
        card.last_line(clock()).text
    }

    fn labels(card: &Card) -> Vec<String> {
        card.rows(clock())
            .iter()
            .map(|row| row.label.line(None, 80))
            .collect()
    }

    fn gates(card: &Card) -> Vec<Gate> {
        card.rows(clock()).iter().map(|row| row.gate).collect()
    }

    fn sends(text: &str, scope: Scope) -> Enter {
        Enter::Send(Reply::Answer {
            text: text.into(),
            scope,
            shown: None,
        })
    }

    // ── What the card shows ────────────────────────────────────────

    #[test]
    fn a_command_is_a_permission_with_three_answers() {
        let card = all_read(command());
        assert_eq!(
            card.title(),
            Title {
                word: "PERMISSION",
                place: Some((2, 2))
            }
        );
        assert_eq!(card.who(), "hello wants to delete");
        assert_eq!(
            labels(&card),
            [
                "Yes",
                "Yes, and don't ask again for this exact command until tomorrow 21:14",
                "No, and tell hello what to do instead"
            ]
        );
        assert_eq!(gates(&card), [Gate::Open; 3]);
        assert_eq!(card.chosen(), None);
        assert_eq!(line(&card), "hello starts nothing until you answer.");
    }

    /// A permission opens with nothing chosen, and two presses of `Enter` with a frame between
    /// them allow nothing: no answer is chosen and nothing is sent. The card keeps no clock of
    /// its own, so the drawn frame is what stands between the presses here.
    #[test]
    fn a_permission_opens_unchosen_and_two_enters_allow_nothing() {
        let mut card = asked(command());
        assert_eq!(
            card.chosen(),
            None,
            "nothing is chosen when a permission opens"
        );
        for press in 1..=2 {
            assert!(
                !matches!(card.press_enter(), Enter::Send(_)),
                "Enter {press} sends nothing while nothing is chosen"
            );
            assert_eq!(card.chosen(), None, "Enter {press} chooses nothing");
            read(&mut card);
        }
    }

    #[test]
    fn a_question_has_its_replies_or_yes_and_no_or_words_alone() {
        let own = asked(plain(false, &[]));
        assert_eq!(own.title().word, "QUESTION");
        assert_eq!(labels(&own), ["Your answer"]);
        assert!(own.words_open(), "the only line there is stands open");
        assert_eq!(
            labels(&asked(plain(true, &[]))),
            ["Yes", "No", "Something else"]
        );
        assert_eq!(
            labels(&asked(plain(true, &["#releases", "#general"]))),
            ["#releases", "#general", "Something else"]
        );
        // Replies beside an action are no answers.
        let mut both = command();
        both.replies = vec!["Do it".into()];
        assert_eq!(asked(both).rows(clock()).len(), 3);
    }

    #[test]
    fn the_other_cards_have_their_own_words_and_answers() {
        let ready = Draft::Ready {
            digest: "d1".into(),
        };
        let cases: [(Sort, &str, &str, &[&str], &str); 8] = [
            (
                Sort::Memory,
                "MEMORY",
                "hello wants to remember this",
                &["Yes, remember this", "No"],
                "Nothing is remembered until you answer.",
            ),
            (
                Sort::Skill { draft: ready },
                "SKILL",
                "hello wants to add a skill",
                &["Yes, install it", "No"],
                "All bots of this repository can use it.",
            ),
            (
                Sort::Test {
                    digest: None,
                    readable: true,
                },
                "TEST",
                "hello wants to keep a test",
                &["Yes, keep it", "No"],
                "Later runs of hello are checked against it.",
            ),
            (
                Sort::Failed,
                "FAILED",
                "hello failed",
                &["Seen, close this"],
                "Closing changes nothing for the bot.",
            ),
            (
                Sort::Warning {
                    run_at: Some("14:10".into()),
                },
                "WARNING",
                "hello, run of 14:10",
                &["Seen, close this"],
                "Nothing was undone.",
            ),
            (
                Sort::SwitchedOff { permissions: 0 },
                "STOPPED",
                "hello is off",
                &["Switch it on again", "Leave it off"],
                "hello starts nothing while it is off.",
            ),
            (
                Sort::SpendPaused,
                "STOPPED",
                "hello is paused",
                &["Go on", "Leave it paused"],
                "Go on lets hello spend again.",
            ),
            (
                Sort::Skill {
                    draft: Draft::Placeholder,
                },
                "SKILL",
                "hello wants to add a skill",
                &[
                    "Yes is not possible: its description is not written yet",
                    "No",
                ],
                "Nothing is installed until you answer.",
            ),
        ];
        for (sort, word, who, answers, last) in cases {
            let mut card = Card::open(facts(sort), Opening::Asked);
            read(&mut card);
            assert_eq!(card.title().word, word);
            assert_eq!(card.who(), who);
            assert_eq!(labels(&card), answers);
            assert_eq!(line(&card), last);
            assert_eq!(
                card.typed('x', NOW),
                Typed::Nothing,
                "{word} takes no words"
            );
        }
    }

    #[test]
    fn who_names_a_kind_only_beside_something_shown() {
        let mut ask = command();
        ask.kind = Some(Kind::Credentials);
        assert_eq!(asked(ask.clone()).who(), "hello wants to use a secret");
        ask.shows = Shows::Plan { steps: 4 };
        assert_eq!(asked(ask.clone()).who(), "hello has a plan");
        ask.shows = Shows::Nothing;
        let card = asked(ask);
        assert_eq!(card.who(), "hello asks");
        assert_eq!(
            card.nothing_shown_row().as_deref(),
            Some("hello did not show what it will run.")
        );
    }

    #[test]
    fn the_deadline_warns_in_its_last_hour_and_goes_when_it_passed() {
        let card = asked(command());
        let deadline = card.deadline(NOW).unwrap();
        assert_eq!(
            (deadline.text.as_str(), deadline.short.as_str()),
            ("Expires in 4h", "4h")
        );
        assert!(!deadline.last_hour);
        assert!(card.deadline(NOW + 3 * HOUR_MS + 1).unwrap().last_hour);
        assert_eq!(card.deadline(NOW + 4 * HOUR_MS), None);
    }

    #[test]
    fn a_clash_warns_and_a_script_is_only_a_fact() {
        let row = |row, command, question| {
            let mut ask = self::command();
            ask.clash = Some(Clash {
                row,
                command,
                question,
            });
            let note = asked(ask).notes().remove(0);
            (note.text, note.warns)
        };
        let (deploy, delete) = (Some(Kind::Deploy), Some(Kind::Delete));
        assert_eq!(
            row(ClashRow::Other, deploy, delete),
            ("This is a deploy. The question says delete.".into(), true)
        );
        assert_eq!(
            row(ClashRow::Also, deploy, delete),
            (
                "This is also a deploy. The question says delete.".into(),
                true
            )
        );
        assert_eq!(
            row(ClashRow::Unsaid, delete, None),
            (
                "This is a delete. The question does not say so.".into(),
                true
            )
        );
        assert_eq!(
            row(ClashRow::NotShown, None, delete),
            ("The command does not show a delete.".into(), false)
        );
        assert!(row(ClashRow::Other, None, None).1, "a warning never hides");
    }

    #[test]
    fn a_warning_must_be_drawn_before_a_yes() {
        let mut ask = command();
        ask.odd_letters = true;
        let mut card = asked(ask);
        let part = |part| Drawn {
            part,
            width: 48,
            of: 1,
            start: 0,
            end: 1,
        };
        card.drawn(&Frame {
            turn: card.turn(),
            parts: vec![part(Part::Question), part(Part::Action)],
            ..Frame::default()
        });
        assert_eq!(card.unread(), Some(Part::Warning));
        assert!(!card.choose(1));
    }

    #[test]
    fn the_place_keeps_its_branch_on_a_narrow_card_where_it_decides() {
        let mut ask = command();
        assert_eq!(
            asked(ask.clone()).where_rows(false),
            ["its own copy, branch worktrees/412-hello"]
        );
        assert_eq!(asked(ask.clone()).where_rows(true), ["its own copy"]);
        ask.command_kinds = Some(vec![Kind::Deploy]);
        ask.runs_in = Some(Whereabouts {
            copy: false,
            path: "~/code/shop".into(),
            branch: None,
        });
        assert_eq!(
            asked(ask).where_rows(true),
            ["~/code/shop, your checkout", "branch not known"]
        );
    }

    #[test]
    fn why_it_asks_again_is_said_in_words() {
        let row = |again| {
            let mut ask = command();
            ask.again = Some(again);
            asked(ask).again_row(clock()).unwrap()
        };
        assert_eq!(
            row(Again::BotChanged),
            "Asks again: hello changed since your permission."
        );
        assert_eq!(row(Again::UsedUp), "Asks again: used 20 times.");
        assert_eq!(
            row(Again::Expired(Some(NOW - 2 * 60_000))),
            "Asks again: your permission ended at 21:12."
        );
        assert_eq!(
            row(Again::OtherAction),
            "Asks again: your permission is for another command."
        );
    }

    #[test]
    fn no_permission_says_why_and_never_shows_a_code_word() {
        let second = |because: &str| {
            let mut ask = command();
            ask.kind = Some(Kind::Pay);
            ask.standing = Some(Standing::None {
                because: because.into(),
            });
            let card = all_read(ask);
            assert_eq!(gates(&card)[1], Gate::Never);
            labels(&card).remove(1)
        };
        for (because, words) in [
            ("kind-always-asks", "Asks every time: payment"),
            (
                "not-listed",
                "Asks every time: not on the list of safe commands",
            ),
            ("full-access", "Asks every time: hello has full access"),
            ("a-newer-word", "Asks every time"),
        ] {
            assert_eq!(second(because), words);
        }
        let mut ask = command();
        ask.standing = None;
        let mut card = all_read(ask);
        assert_eq!(labels(&card)[1], "Asks every time");
        assert!(!card.choose(2) && !card.click(2, false));
    }

    #[test]
    fn a_change_has_a_label_and_one_row_while_no_names_stand() {
        let with = |change| {
            let mut ask = plain(true, &[]);
            ask.change = change;
            asked(ask)
        };
        let card = with(Change::Read {
            files: 4_869,
            added: Some(112),
            removed: Some(0),
        });
        assert_eq!(
            card.change_label().unwrap(),
            ["Change", "4,869 files", "+112"]
        );
        assert_eq!(card.change_row(), None);
        assert_eq!(
            with(Change::Reading).change_row().unwrap(),
            "Reading the change…"
        );
        assert_eq!(with(Change::None).change_label(), None);
    }

    #[test]
    fn the_folded_row_names_the_top_files_by_their_last_part() {
        let top = [
            ".github/workflows/ci.yml".to_string(),
            "package.json".into(),
        ];
        assert_eq!(
            folded_names(&top, 12),
            "▸ ci.yml, package.json and 10 more files"
        );
        assert_eq!(folded_names(&top[..1], 2), "▸ ci.yml and 1 more file");
        assert_eq!(folded_names(&[], 3), "▸ 3 files");
    }

    // ── What locks a yes ───────────────────────────────────────────

    #[test]
    fn a_yes_waits_for_the_last_row_and_a_no_does_not() {
        let mut card = asked(command());
        show(&mut card, 6, 31);
        assert_eq!(gates(&card), [Gate::Locked, Gate::Locked, Gate::Open]);
        assert_eq!(line(&card), LOCKED);
        assert!(!card.choose(1) && !card.click(1, false) && !card.choose(2));
        assert_eq!(card.press_enter(), Enter::ReadOn);
        assert!(card.choose(3));
        assert_eq!(line(&card), "You can say no without reading on.");
        card.press_esc();
        // A frame that jumps over rows does not count.
        let mut jumped = card.clone();
        let frame = |card: &Card, start| Frame {
            turn: card.turn(),
            parts: [Part::Question, Part::Action]
                .map(|part| Drawn {
                    part,
                    width: 48,
                    of: 31,
                    start,
                    end: 31,
                })
                .to_vec(),
            scrolls: true,
            choice: Some(card.choice()),
        };
        jumped.drawn(&frame(&jumped, 7));
        assert!(!jumped.choose(1));
        card.drawn(&frame(&card, 6));
        assert_eq!(line(&card), "Read to the end. Now choose.");
        assert_eq!(card.press_enter(), Enter::Nothing);
        assert!(card.choose(1));
    }

    #[test]
    fn what_a_newer_runtime_would_send_is_missing_so_there_is_no_yes() {
        for change in [
            |ask: &mut Ask| ask.asks = None,
            |ask: &mut Ask| ask.masked = None,
        ] {
            let mut ask = command();
            change(&mut ask);
            let mut card = all_read(ask);
            assert_eq!(card.title().word, "PERMISSION");
            assert_eq!(gates(&card), [Gate::Never, Gate::Never, Gate::Open]);
            assert_eq!(line(&card), "Say no or update the bots command.");
            assert!(!card.choose(1) && !card.choose(2) && card.choose(3));
        }
    }

    #[test]
    fn a_masked_or_cut_command_gets_no_yes() {
        let mut ask = command();
        ask.masked = Some(true);
        let mut card = all_read(ask.clone());
        assert_eq!(
            labels(&card)[0],
            "Yes is not possible: part of the command is hidden"
        );
        assert_eq!(
            line(&card),
            "Say no and ask hello to name the secret by its variable."
        );
        assert!(!card.choose(1));
        write(&mut card, "yes");
        assert_eq!(card.press_enter(), Enter::Nothing);
        ask.masked = Some(false);
        ask.cut = true;
        assert_eq!(line(&all_read(ask)), "Say no and ask hello to show less.");
    }

    #[test]
    fn a_change_holds_the_yes_back_until_it_was_seen() {
        let mut ask = plain(true, &[]);
        ask.change = Change::Reading;
        let mut card = all_read(ask.clone());
        assert_eq!(line(&card), "Wait for the change or say no.");
        assert!(!card.choose(1) && card.choose(2));
        ask.change = Change::Read {
            files: 3,
            added: Some(112),
            removed: Some(9),
        };
        card.update(facts(Sort::Ask(Box::new(ask.clone()))));
        assert_eq!(card.chosen(), Some(Answer::No), "a no needs no change");
        assert_eq!(
            card.change_row().unwrap(),
            "▸ 3 files  +112 -9 is here",
            "no other row moves"
        );
        card.press_esc();
        assert_eq!(line(&card), "Read every file name before you can say yes.");
        ask.change = Change::Failed;
        card.update(facts(Sort::Ask(Box::new(ask))));
        read(&mut card);
        assert!(card.choose(1));
        assert_eq!(
            line(&card),
            "hello goes on with this answer. It asks again before an action that needs a \
             permission. You did not see its change."
        );
    }

    #[test]
    fn a_folded_change_beside_a_command_opens_with_enter() {
        let mut ask = command();
        ask.change = Change::Read {
            files: 12,
            added: None,
            removed: None,
        };
        let mut card = asked(ask);
        assert!(card.is_change_folded());
        let part = |part| Drawn {
            part,
            width: 48,
            of: 1,
            start: 0,
            end: 1,
        };
        card.drawn(&Frame {
            turn: card.turn(),
            parts: vec![part(Part::Question), part(Part::Action)],
            scrolls: false,
            choice: Some(card.choice()),
        });
        assert_eq!(line(&card), "Read every file name before you can say yes.");
        assert_eq!(card.press_enter(), Enter::ReadOn);
        assert!(!card.is_change_folded());
    }

    #[test]
    fn new_text_takes_the_choice_and_what_was_read_away() {
        let mut card = all_read(command());
        card.choose(1);
        let mut other = facts(Sort::Ask(Box::new(command())));
        other.text = "Delete everything?".into();
        card.update(other.clone());
        assert_eq!(card.chosen(), None);
        assert!(!card.choose(1));
        // The same text again changes nothing.
        read(&mut card);
        card.choose(1);
        let turn = card.turn();
        card.update(other);
        assert_eq!((card.chosen(), card.turn()), (Some(Answer::Yes), turn));
    }

    #[test]
    fn paging_draws_each_row() {
        for room in 1..8 {
            for mark_above in [false, true] {
                let mut next = 0;
                while next < 31 {
                    let page = view(31, room, next, mark_above);
                    assert!(page.start <= next && page.end > next, "{room} {next}");
                    let marks = usize::from(page.above) + usize::from(page.below);
                    assert!(page.end - page.start + marks <= room);
                    next = page.end;
                }
            }
        }
        assert_eq!(view(3, 3, 9, true).end, 3);
    }

    // ── Keys ───────────────────────────────────────────────────────

    #[test]
    fn enter_sends_only_what_stood_on_the_screen() {
        let mut card = all_read(command());
        assert_eq!(card.typed('1', NOW), Typed::Chose);
        assert_eq!(
            card.press_enter(),
            Enter::Nothing,
            "one burst sends nothing"
        );
        read(&mut card);
        assert_eq!(line(&card), YES);
        assert_eq!(card.press_enter(), sends("approve", Scope::Once));
        assert_eq!(line(&card), "Sending Yes to hello…");
        read(&mut card);
        assert_eq!(card.press_enter(), Enter::Nothing);
        assert_eq!(card.esc(), Esc::Close);
    }

    #[test]
    fn a_frame_of_an_older_card_does_not_count() {
        let mut card = all_read(command());
        let turn = card.turn();
        card.choose(1);
        card.drawn(&Frame {
            turn,
            choice: Some(card.choice()),
            ..Frame::default()
        });
        assert_eq!(card.press_enter(), Enter::Nothing);
    }

    #[test]
    fn each_answer_is_sent_with_its_own_text_and_scope() {
        let press = |ask: Ask, number| {
            let mut card = all_read(ask);
            assert!(card.choose(number));
            read(&mut card);
            card.press_enter()
        };
        assert_eq!(press(command(), 3), sends("deny", Scope::Deny));
        assert_eq!(press(plain(true, &[]), 1), sends("yes", Scope::Plain));
        assert_eq!(press(plain(true, &[]), 2), sends("no", Scope::Plain));
        assert_eq!(
            press(plain(false, &["#releases"]), 1),
            sends("#releases", Scope::Plain)
        );
        assert_eq!(press(plain(false, &["a"]), 2), Enter::Nothing, "no words");
        let skill = Sort::Skill {
            draft: Draft::Ready {
                digest: "d1".into(),
            },
        };
        for (sort, number, reply) in [
            (
                skill,
                1,
                Reply::Answer {
                    text: "confirm".into(),
                    scope: Scope::Plain,
                    shown: Some("d1".into()),
                },
            ),
            (Sort::SwitchedOff { permissions: 2 }, 1, Reply::SwitchOn),
            (Sort::SpendPaused, 1, Reply::GoOn),
            (
                Sort::Failed,
                1,
                Reply::Answer {
                    text: "dismiss".into(),
                    scope: Scope::Plain,
                    shown: None,
                },
            ),
        ] {
            let mut card = Card::open(facts(sort), Opening::Asked);
            read(&mut card);
            assert!(card.choose(number));
            read(&mut card);
            assert_eq!(card.press_enter(), Enter::Send(reply));
        }
    }

    #[test]
    fn a_permission_names_its_end_and_its_one_place() {
        let mut card = all_read(command());
        card.choose(2);
        assert!(!card.move_end(true), "a day is the longest");
        assert!(card.move_end(false) && card.hours() == 8);
        assert!(card.move_end(false) && card.move_end(false) && !card.move_end(false));
        assert_eq!(card.hours(), 1);
        assert!(labels(&card)[1].ends_with("until 22:14"));
        read(&mut card);
        assert_eq!(
            card.press_enter(),
            sends(
                "approve",
                Scope::Always {
                    hours: 1,
                    target: None
                }
            )
        );
        assert_eq!(line(&card), "Sending Yes and the permission…");

        let mut ask = command();
        ask.shows = Shows::Details;
        ask.standing = Some(Standing::Offer {
            covers: Covers::Place {
                kind: Kind::Post,
                place: "channel".into(),
                value: "#releases".into(),
            },
            max_hours: 24,
        });
        let mut card = all_read(ask);
        card.choose(2);
        assert_eq!(
            labels(&card)[1],
            "Yes, and don't ask again to post to #releases until tomorrow 21:14"
        );
        assert_eq!(
            line(&card),
            "Skips each question that only posts to #releases, 20 times at most. You will not \
             see the text first."
        );
        read(&mut card);
        assert_eq!(
            card.press_enter(),
            sends(
                "approve",
                Scope::Always {
                    hours: 24,
                    target: Some(("channel".into(), "#releases".into()))
                }
            )
        );
    }

    #[test]
    fn words_are_a_no_and_never_a_yes() {
        let mut card = all_read(command());
        write(&mut card, "Move them to archive/ first");
        assert_eq!(card.chosen(), Some(Answer::No));
        assert_eq!(
            line(&card),
            "hello gets your words and goes on in a new run."
        );
        // The first Enter shows the words on the send line, the second sends them.
        assert_eq!(card.press_enter(), Enter::ConfirmWords);
        read(&mut card);
        assert_eq!(
            card.press_enter(),
            sends("Move them to archive/ first", Scope::Deny)
        );
        for word in ["y", "yes", "OK", "approve"] {
            let mut card = all_read(command());
            write(&mut card, word);
            assert_eq!(line(&card), "Enter chooses Yes. Nothing is sent yet.");
            assert_eq!(card.press_enter(), Enter::Choose(1));
            assert_eq!((card.chosen(), card.words()), (Some(Answer::Yes), ""));
            assert_eq!(card.press_enter(), Enter::Nothing, "a second look first");
        }
    }

    #[test]
    fn yes_in_words_waits_for_the_lock_too() {
        let mut card = asked(command());
        show(&mut card, 6, 31);
        for c in "yes".chars() {
            card.typed(c, NOW);
        }
        show(&mut card, 6, 31);
        assert_eq!(line(&card), LOCKED);
        assert_eq!(card.press_enter(), Enter::Nothing);
        assert_eq!(card.words(), "yes");
    }

    #[test]
    fn digits_choose_until_words_stand_there() {
        let mut card = all_read(command());
        card.typed('3', NOW);
        assert_eq!(card.typed('1', NOW), Typed::Chose);
        card.typed('m', NOW);
        assert_eq!(card.typed('1', NOW), Typed::Words);
        assert_eq!(card.words(), "m1");
        let mut own = all_read(plain(false, &[]));
        assert_eq!(own.typed('1', NOW), Typed::Words);
        assert_eq!(all_read(command()).typed('7', NOW), Typed::Nothing);
    }

    /// A digit on the send line goes back with that option chosen: with option 1 chosen, `2`
    /// chooses option 2 and sends nothing by itself, and the next deliberate `Enter` carries
    /// option 2 rather than the option the line showed.
    #[test]
    fn a_digit_on_the_send_line_chooses_that_option() {
        let mut card = all_read(command());
        assert!(card.choose(1));
        assert_eq!(card.chosen(), Some(Answer::Yes));
        assert_eq!(
            card.typed('2', NOW),
            Typed::Chose,
            "the digit chooses, it neither types nor sends"
        );
        assert_eq!(card.chosen(), Some(Answer::Standing), "option 2 is chosen");
        assert_eq!(
            card.press_enter(),
            Enter::Nothing,
            "the digit alone sends nothing"
        );
        read(&mut card);
        assert_eq!(
            card.press_enter(),
            sends(
                "approve",
                Scope::Always {
                    hours: 24,
                    target: None
                }
            ),
            "the next send carries option 2"
        );
    }

    #[test]
    fn too_many_words_are_not_sent() {
        let mut card = all_read(command());
        card.paste(&"a".repeat(2_120));
        read(&mut card);
        assert_eq!(line(&card), "Too long by 120 characters.");
        assert_eq!(card.press_enter(), Enter::Nothing);
    }

    #[test]
    fn a_paste_keeps_its_lines_and_drops_what_nobody_sees() {
        let mut card = all_read(command());
        assert_eq!(card.paste("1\r\nb\u{200b}c"), Typed::Words);
        assert_eq!(card.words(), "1\nbc");
        assert_eq!(card.caret(), 4);
        let mut memory = Card::open(facts(Sort::Memory), Opening::Asked);
        assert_eq!(memory.paste("1"), Typed::Nothing);
    }

    #[test]
    fn the_arrows_highlight_scroll_or_move_the_caret() {
        let mut card = all_read(command());
        assert_eq!(card.arrows(), Arrows::Choose);
        // From nothing, Up highlights the last answer and chooses nothing.
        assert!(card.step(false));
        assert_eq!(card.chosen(), None);
        assert_eq!(card.highlighted_number(), Some(3));
        assert_eq!(card.arrows(), Arrows::Choose);
        card.leave();
        assert_eq!(card.highlighted_number(), None);
        // Down from nothing highlights the first.
        assert!(card.step(true));
        assert_eq!(card.chosen(), None);
        assert_eq!(card.highlighted_number(), Some(1));
        show(&mut card, 6, 31);
        assert_eq!(card.arrows(), Arrows::Scroll);
        // They pass over an answer that cannot be chosen.
        let mut ask = command();
        ask.standing = None;
        let mut card = all_read(ask);
        assert!(card.step(true) && card.step(true));
        assert_eq!(card.chosen(), None);
        assert_eq!(card.highlighted_number(), Some(3));
    }

    #[test]
    fn new_text_clears_the_highlight() {
        let mut card = all_read(command());
        assert!(card.step(true));
        assert_eq!(card.highlighted_number(), Some(1));
        let mut other = facts(Sort::Ask(Box::new(command())));
        other.text = "Delete everything?".into();
        card.update(other);
        assert_eq!(card.chosen(), None);
        assert_eq!(card.highlighted_number(), None);
    }

    #[test]
    fn esc_change_clears_the_highlight() {
        let mut card = all_read(command());
        assert!(card.step(true));
        read(&mut card);
        assert_eq!(card.press_enter(), Enter::Choose(1));
        assert_eq!(card.chosen(), Some(Answer::Yes));
        assert_eq!(card.press_esc(), Esc::Change);
        assert_eq!(card.chosen(), None);
        assert_eq!(card.highlighted_number(), None);
    }

    #[test]
    fn an_arrow_on_the_send_line_lets_go_of_the_yes() {
        let mut card = all_read(command());
        assert!(card.choose(1));
        assert!(card.step(true));
        assert_eq!(card.chosen(), None);
        assert_eq!(card.highlighted_number(), Some(2));
        read(&mut card);
        // The next Enter chooses what is highlighted and sends nothing.
        assert_eq!(card.press_enter(), Enter::Choose(2));
    }

    #[test]
    fn a_highlight_cannot_stay_when_its_answer_goes_away() {
        let mut card = all_read(command());
        assert!(card.step(true));
        assert!(card.step(true));
        assert_eq!(card.highlighted_number(), Some(2));
        card.set_standing_fits(false);
        assert_eq!(card.highlighted_number(), None);
    }

    #[test]
    fn esc_goes_back_one_step_at_a_time() {
        let mut card = all_read(command());
        card.toggle_evidence();
        write(&mut card, "later");
        assert_eq!(card.press_esc(), Esc::Change);
        assert_eq!((card.chosen(), card.words()), (None, "later"));
        assert_eq!(card.press_esc(), Esc::Fold);
        assert_eq!(card.press_esc(), Esc::Later);
        let mut own = all_read(plain(false, &[]));
        assert_eq!(own.press_esc(), Esc::Later);
    }

    #[test]
    fn a_double_click_chooses_once_and_never_sends() {
        let mut card = all_read(command());
        assert!(card.click(1, false));
        assert!(!card.click(3, true));
        assert_eq!(card.chosen(), Some(Answer::Yes));
        assert!(card.click(3, false));
    }

    // ── A card that opened by itself ───────────────────────────────

    #[test]
    fn a_card_that_opened_by_itself_takes_no_letter_and_no_arrow() {
        let mut card = itself(command());
        read(&mut card);
        assert!(!card.step(false));
        assert_eq!(card.arrows(), Arrows::Nothing);
        assert_eq!(card.typed('s', NOW + 5_000), Typed::MessageBox);
        assert_eq!(card.paste("1"), Typed::MessageBox);
        assert_eq!(card.press_enter(), Enter::Nothing);
        assert_eq!(card.chosen(), None);
    }

    #[test]
    fn a_number_takes_it_after_a_quiet_second() {
        let mut card = itself(plain(false, &[]));
        assert!(!card.words_open());
        read(&mut card);
        assert_eq!(card.typed('1', NOW + 1_900), Typed::MessageBox);
        card.stirred(NOW + 1_900);
        assert_eq!(card.typed('1', NOW + 3_800), Typed::MessageBox);
        assert_eq!(card.typed('1', NOW + 3_900), Typed::Chose);
        assert!(card.words_open() && !card.is_guest());
        assert_eq!(card.typed('1', NOW + 3_901), Typed::Words);
        // Nobody can mean a number that was never drawn.
        assert_eq!(itself(command()).typed('3', NOW + 5_000), Typed::MessageBox);
    }

    #[test]
    fn words_written_for_the_question_open_the_line_and_others_do_not() {
        let open = |opening| {
            let mut card = Card::open(facts(Sort::Ask(Box::new(command()))), opening);
            read(&mut card);
            card
        };
        let card = open(Opening::Words("keep them".into()));
        assert_eq!(
            (card.chosen(), card.words()),
            (Some(Answer::No), "keep them")
        );
        let mut card = open(Opening::Draft);
        assert_eq!(card.chosen(), None);
        assert_eq!(line(&card), "Your words are kept. Choose an answer first.");
        card.choose(1);
        assert_eq!(line(&card), YES);
    }

    // ── Not sent and too late ──────────────────────────────────────

    /// A card whose yes is on its way.
    fn sent(number: usize) -> Card {
        let mut card = all_read(command());
        card.choose(number);
        read(&mut card);
        assert!(matches!(card.press_enter(), Enter::Send(_)));
        card
    }

    #[test]
    fn a_failed_answer_can_be_sent_again() {
        let mut card = sent(1);
        assert_eq!(
            card.refused("answer-unwritten", None, "The answer could not be written."),
            After::Nothing
        );
        let last = card.last_line(clock());
        assert!(last.not_sent);
        assert_eq!(last.text, "Not sent. The answer could not be written.");
        assert!(card.sends_again());
        read(&mut card);
        assert_eq!(card.press_enter(), sends("approve", Scope::Once));
    }

    #[test]
    fn an_answer_refused_for_good_offers_none() {
        let mut card = sent(1);
        card.refused("answer-not-approver", None, "");
        assert_eq!(line(&card), "Not sent. You may not answer for this bot.");
        assert!(card.is_closed() && card.numbers().is_empty());
        read(&mut card);
        assert_eq!(card.press_enter(), Enter::Nothing);
        assert_eq!(card.esc(), Esc::Close);
    }

    #[test]
    fn a_refused_permission_leaves_this_once() {
        let mut card = sent(2);
        card.refused("grant-target-invalid", None, "");
        assert_eq!(
            line(&card),
            "Not sent. This cannot be allowed for later. Choose 1 for this once."
        );
        assert_eq!(card.numbers(), [1, 3]);
    }

    #[test]
    fn a_changed_draft_must_be_read_again() {
        let draft = |digest: &str| {
            facts(Sort::Skill {
                draft: Draft::Ready {
                    digest: digest.into(),
                },
            })
        };
        let mut card = Card::open(draft("d1"), Opening::Asked);
        read(&mut card);
        card.choose(1);
        read(&mut card);
        card.press_enter();
        assert_eq!(card.refused("proposal-changed", None, ""), After::ReadAgain);
        card.update(draft("d2"));
        card.found(Found::StillOpen);
        assert_eq!(line(&card), "Not sent. The text changed. Read it again.");
        show(&mut card, 6, 31);
        assert!(!card.choose(1));
        assert_eq!(card.press_enter(), Enter::ReadOn, "it can be read on");
        assert!(line(&card).ends_with(LOCKED));
    }

    #[test]
    fn no_reply_offers_nothing_until_it_was_checked() {
        let mut card = sent(1);
        card.timed_out();
        assert_eq!(line(&card), "No reply yet. Checking what arrived.");
        read(&mut card);
        assert_eq!(card.press_enter(), Enter::Nothing);
        card.found(Found::Unreadable);
        assert_eq!(
            line(&card),
            "It may have arrived. This is checked again in a moment."
        );
        assert!(!card.sends_again());
        card.found(Found::StillOpen);
        assert_eq!(line(&card), "Not sent. Nothing arrived.");
        assert!(card.sends_again());
        // A clock that rings after the reply changes nothing.
        card.timed_out();
        assert!(card.sends_again());
    }

    #[test]
    fn a_question_that_changed_while_the_answer_was_out_is_not_sent_again() {
        let mut card = sent(1);
        let mut other = facts(Sort::Ask(Box::new(command())));
        other.text = "Delete everything?".into();
        card.update(other);
        assert_eq!(line(&card), "Sending Yes to hello…");
        card.timed_out();
        card.found(Found::StillOpen);
        assert!(!card.sends_again());
        read(&mut card);
        assert_eq!(card.press_enter(), Enter::Nothing);
    }

    #[test]
    fn a_question_that_is_over_keeps_the_words_and_has_no_answers() {
        let mut card = all_read(command());
        write(&mut card, "keep them");
        card.end(Ended::Expired);
        assert_eq!(card.title().word, "EXPIRED");
        assert_eq!(card.title().place, None);
        assert_eq!(card.words(), "keep them");
        assert!(card.rows(clock()).is_empty());
        assert_eq!(
            line(&card),
            "Nobody answered by tomorrow 01:14. No new run was started."
        );
        let mut later = clock();
        later.now += 5 * HOUR_MS;
        assert_eq!(
            card.last_line(later).text,
            "Nobody answered by 01:14. No new run was started."
        );
        let ended = |ended| {
            let mut card = sent(1);
            card.end(ended);
            (card.title().word, line(&card))
        };
        assert_eq!(
            ended(Ended::Answered {
                by: Some("anna".into()),
                at: NOW - 4 * 60_000,
                said: Said::Words("use tabs\nplease".into()),
            }),
            ("ANSWERED", "anna answered at 21:10: “use tabs”".into())
        );
        assert_eq!(
            ended(Ended::Withdrawn(Some("bot-disabled".into()))),
            ("WITHDRAWN", "Withdrawn: hello was switched off.".into())
        );
    }

    #[test]
    fn a_late_refusal_turns_the_card_over() {
        let mut card = sent(1);
        card.refused("item-expired", None, "");
        assert_eq!(card.title().word, "EXPIRED");
        let mut card = sent(1);
        assert_eq!(card.refused("item-withdrawn", None, ""), After::ReadAgain);
        card.found(Found::Unreadable);
        assert_eq!(line(&card), "Withdrawn.", "an unread cause changes nothing");
        let mut card = sent(2);
        assert_eq!(
            card.refused("grant-item-unsupported", Some("answered"), ""),
            After::ReadAgain
        );
        assert!(card.is_closed());
    }

    // ── Rows ───────────────────────────────────────────────────────

    fn room(cols: usize, rows: usize) -> Room {
        Room {
            window_rows: rows,
            window_text: cols - 2,
            page: (cols >= 80).then(|| (rows.saturating_sub(6), cols - 32)),
            buttons: false,
        }
    }

    /// The rows above the answers of the card with one command.
    fn body(cols: usize) -> Body {
        Body {
            deadline_apart: cols < 40,
            question: if cols < 40 { 2 } else { 1 },
            labels: 1,
            evidence: 1,
            under: 1,
        }
    }

    /// All rows a plan takes in the window.
    fn total(body: Body, plan: &Plan) -> usize {
        let above = plan.area.unwrap_or_else(|| {
            1 + usize::from(body.deadline_apart && !plan.deadline_in_title)
                + body.question
                + body.labels
                + plan.evidence
                + usize::from(plan.lower_rule)
                + body.under
        });
        let line_rule = usize::from(plan.line > 0 && plan.line_rule);
        2 + usize::from(plan.header)
            + above
            + usize::from(plan.blank)
            + plan.answers.iter().sum::<usize>()
            + plan.words
            + plan.gap
            + plan.line
            + line_rule
            + usize::from(plan.buttons)
            + usize::from(plan.footer_rule)
    }

    fn planned(card: &Card, body: Body, room: Room) -> Plan {
        card.plan(body, &card.shape(body, room), clock())
    }

    #[test]
    fn the_box_keeps_its_size_and_its_answers_in_every_state() {
        let mut card = all_read(command());
        let (body, room) = (body(80), room(80, 24));
        let shape = card.shape(body, room);
        assert!(shape.boxed);
        let foot = |card: &Card| {
            let plan = card.plan(body, &shape, clock());
            assert_eq!(plan.answers, [1, 2, 1]);
            assert!(plan.blank && plan.lower_rule);
            plan.words + plan.gap + plan.line
        };
        assert_eq!(foot(&card), BOX_FOOT);
        for number in 1..=3 {
            card.choose(number);
            assert_eq!(foot(&card), BOX_FOOT);
        }
        write(&mut card, &"many words ".repeat(40));
        assert_eq!(foot(&card), BOX_FOOT);
        assert_eq!(card.plan(body, &shape, clock()).words, WORDS_ROWS);
        assert_eq!(card.shape(body, room), shape, "words do not change a shape");
    }

    #[test]
    fn the_window_is_full_in_each_state_at_each_width() {
        for (cols, answers) in [
            (46, vec![1, 2, 1]),
            (32, vec![1, 3, 2]),
            (24, vec![1, 5, 3]),
        ] {
            let mut card = all_read(command());
            let (body, room) = (body(cols), room(cols, 24));
            let shape = card.shape(body, room);
            assert!(!shape.boxed);
            for chosen in 0..=3 {
                if chosen > 0 {
                    card.choose(chosen);
                }
                let plan = card.plan(body, &shape, clock());
                assert_eq!(total(body, &plan), 24, "{cols} columns, {chosen}: {plan:?}");
                assert_eq!(plan.answers, answers, "{cols} columns");
                // At 24 columns only the short line has the rows, the header goes before no row.
                let short = cols > 24 || chosen == 0;
                assert_eq!(plan.line > 0, short, "{cols} columns, {chosen}: {plan:?}");
            }
        }
    }

    #[test]
    fn twelve_rows_lose_the_line_and_the_header() {
        let card = all_read(command());
        let wide = body(80);
        let plan = planned(&card, wide, room(80, 12));
        assert_eq!(total(wide, &plan), 12);
        assert!(!plan.header && !plan.blank && plan.lower_rule && plan.footer_rule);
        assert_eq!((plan.line, plan.answers), (0, vec![1, 1, 1]));

        // The phone: the deadline in the title, no lower rules and only the chosen answer whole.
        let small = body(32);
        let mut card = card;
        let plan = planned(&card, small, room(32, 12));
        assert!(plan.deadline_in_title && !plan.lower_rule && !plan.footer_rule);
        assert_eq!(plan.answers, [1, 1, 2]);
        assert_eq!((plan.area, total(small, &plan)), (None, 12));
        card.choose(1);
        assert_eq!(planned(&card, small, room(32, 12)).answers, [1, 1, 2]);
        card.choose(2);
        let plan = planned(&card, small, room(32, 12));
        assert_eq!(plan.answers, [1, 3, 1]);
        assert_eq!((plan.area, total(small, &plan)), (Some(5), 12));
        assert!(plan.standing_fits);
    }

    /// An answer that is out or was not sent says so in every window, whatever stands above it.
    #[test]
    fn a_card_that_waits_for_no_choice_keeps_its_last_line() {
        for ask in [
            command(),
            plain(true, &[]),
            plain(false, &["a", "b", "c", "d", "e", "f"]),
        ] {
            for (cols, rows) in [(24, 8), (24, 9), (32, 12), (46, 10), (80, 8), (80, 12)] {
                for evidence in [0, 1, 40] {
                    let body = Body {
                        evidence,
                        ..body(cols)
                    };
                    let shown = |card: &Card, state: &str| {
                        let plan = planned(card, body, room(cols, rows));
                        let place = format!("{cols}x{rows}, {evidence} rows, {state}: {plan:?}");
                        assert!(plan.line > 0, "{place}");
                        assert_eq!(total(body, &plan), rows, "{place}");
                    };
                    let mut card = all_read(ask.clone());
                    assert!(card.choose(3));
                    if card.words_open() {
                        card.paste("after the freeze");
                    }
                    read(&mut card);
                    // Own words stand on the send line before they go: one Enter more.
                    if card.words_open() && !card.words().is_empty() {
                        assert_eq!(card.press_enter(), Enter::ConfirmWords);
                        read(&mut card);
                    }
                    assert!(matches!(card.press_enter(), Enter::Send(_)));
                    shown(&card, "sending");
                    let mut late = card.clone();
                    late.timed_out();
                    late.found(Found::Unreadable);
                    shown(&late, "unknown");
                    card.refused("answer-not-approver", None, "");
                    shown(&card, "refused");
                    card.end(Ended::Expired);
                    shown(&card, "over");

                    let mut long = all_read(ask.clone());
                    assert!(long.choose(3));
                    if long.words_open() {
                        long.paste(&"a".repeat(2_120));
                        read(&mut long);
                        assert_eq!(long.press_enter(), Enter::Nothing);
                        assert_eq!(line(&long), "Too long by 120 characters.");
                        shown(&long, "too long");
                    }
                    let mut kept =
                        Card::open(facts(Sort::Ask(Box::new(ask.clone()))), Opening::Draft);
                    kept.keep_words("after the freeze");
                    read(&mut kept);
                    assert_eq!(line(&kept), "Your words are kept. Choose an answer first.");
                    shown(&kept, "words wait");
                    if !matches!(ask.shows, Shows::Command { .. }) {
                        continue;
                    }
                    let waiting = |change: Change| {
                        let mut card = asked(Ask {
                            change,
                            runs_in: None,
                            ..ask.clone()
                        });
                        read(&mut card);
                        assert!(!card.choose(1), "no yes without a place");
                        shown(&card, "the place is missing");
                        line(&card)
                    };
                    assert_eq!(waiting(Change::Reading), "Wait for the change or say no.");
                    assert_eq!(
                        waiting(Change::None),
                        "Wait for the folder it runs in or say no."
                    );
                    assert_eq!(
                        waiting(Change::Failed),
                        "The folder it runs in is not known. Say no."
                    );
                }
            }
        }
    }

    /// A card that is over names the bot in the header as soon as a row is free.
    #[test]
    fn a_card_that_is_over_gets_its_header_back() {
        let mut card = all_read(command());
        let wide = body(80);
        assert!(!planned(&card, wide, room(80, 12)).header);
        card.end(Ended::Expired);
        let plan = planned(&card, wide, room(80, 12));
        assert!(plan.header && plan.line > 0, "{plan:?}");
        assert_eq!(total(wide, &plan), 12);
    }

    #[test]
    fn the_smallest_window_keeps_three_answers_and_an_area_to_read_in() {
        let mut card = all_read(command());
        let small = body(24);
        let plan = planned(&card, small, room(24, 8));
        assert_eq!(plan.area, Some(3));
        assert_eq!(plan.answers, [1, 1, 1]);
        assert_eq!(total(small, &plan), 8);
        assert!(!plan.standing_fits);
        card.set_standing_fits(plan.standing_fits);
        assert_eq!(labels(&card)[1], "Needs more room");
        assert_eq!(card.numbers(), [1, 3]);
        // The line for words takes two of the three rows.
        card.choose(3);
        let plan = planned(&card, small, room(24, 8));
        assert_eq!((plan.area, plan.words), (Some(1), 2));
        assert_eq!(total(small, &plan), 8);
    }

    #[test]
    fn long_evidence_folds_and_opens_as_drawn() {
        // The rows of the evidence, then the blank rows and the last line under the answers.
        for (cols, folded, opened) in [
            (80, (7, 2, 1), (10, 0, 1)),
            (46, (5, 3, 1), (9, 0, 1)),
            (32, (3, 2, 2), (4, 0, 2)),
        ] {
            let mut card = asked(command());
            let long = Body {
                evidence: 31,
                ..body(cols)
            };
            let rows = |card: &Card| {
                let shape = card.shape(long, room(cols, 24));
                assert!(!shape.boxed, "{cols} columns");
                let plan = card.plan(long, &shape, clock());
                assert_eq!(total(long, &plan), 24, "{cols} columns");
                (plan.evidence, plan.gap, plan.line)
            };
            assert_eq!(rows(&card), folded, "{cols} columns");
            card.toggle_evidence();
            assert_eq!(rows(&card), opened, "{cols} columns");
        }
    }

    #[test]
    fn no_window_makes_the_rows_overflow() {
        for ask in [command(), plain(true, &[]), plain(false, &["a", "b"])] {
            for cols in [24, 32, 80] {
                for rows in [8, 9, 11, 12, 14, 17, 20, 24, 30] {
                    for evidence in [0, 1, 6, 40] {
                        for opened in [false, true] {
                            let mut card = all_read(ask.clone());
                            let body = Body {
                                evidence,
                                ..body(cols)
                            };
                            if opened {
                                card.toggle_evidence();
                            }
                            let shape = card.shape(body, room(cols, rows));
                            for chosen in 0..=3 {
                                if chosen > 0 && !card.choose(chosen) {
                                    continue;
                                }
                                let plan = card.plan(body, &shape, clock());
                                let used = total(body, &plan);
                                if shape.boxed {
                                    assert!(plan.evidence >= evidence.min(FOLDED_ROWS));
                                } else {
                                    assert_eq!(
                                        used, rows,
                                        "{cols}x{rows}, {evidence} rows, {chosen}: {plan:?}"
                                    );
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // ── A batch of questions ───────────────────────────────────────

    /// Two answer questions as a batch payload builds them: replies of their own, and a
    /// description under the first reply of the first.
    fn batch_facts() -> Facts {
        let mut first = plain(false, &["email", "chat"]);
        first.descriptions = vec![
            Some("One message a day, easy to search later.".into()),
            None,
        ];
        let second = plain(false, &[]);
        let mut facts = facts(Sort::Ask(Box::new(first.clone())));
        facts.text = "Which channel should hold the notes?\nWhat should the note say?".into();
        facts.questions = vec![
            BatchQuestion {
                id: "q1".into(),
                text: "Which channel should hold the notes?".into(),
                required: true,
                ask: first,
            },
            BatchQuestion {
                id: "q2".into(),
                text: "What should the note say?".into(),
                required: true,
                ask: second,
            },
        ];
        facts
    }

    #[test]
    fn a_batch_card_keeps_each_pick_words_and_note_on_its_tab() {
        let mut card = Card::open(batch_facts(), Opening::Asked);
        read(&mut card);
        assert!(card.is_batch());
        assert_eq!(card.question_count(), 2);
        assert_eq!(card.tabs().len(), 3);
        assert!(card.choose(2), "the second reply of the first question");
        assert!(card.toggle_note());
        for c in "daily".chars() {
            assert_eq!(card.typed(c, NOW), Typed::Words);
        }
        read(&mut card);
        assert_eq!(card.press_enter(), Enter::FinishNote);
        assert!(!card.editing_note());
        assert!(card.next_tab());
        assert_eq!(card.chosen(), None, "the second tab starts unchosen");
        for c in "hello team".chars() {
            card.typed(c, NOW);
        }
        assert!(card.prev_tab());
        assert_eq!(card.chosen(), Some(Answer::Reply(1)));
        assert_eq!(card.note(), "daily");
        assert!(card.next_tab());
        assert_eq!(card.words(), "hello team");
        let answers = card.batch_answers();
        assert_eq!(answers[0].selected, ["chat"]);
        assert_eq!(answers[0].note.as_deref(), Some("daily"));
        assert_eq!(answers[1].text, "hello team");
        assert_eq!(card.batch_text(), "q1: chat\nq2: hello team");
    }

    #[test]
    fn a_batch_enter_advances_and_one_enter_on_send_sends_once() {
        let mut card = Card::open(batch_facts(), Opening::Asked);
        read(&mut card);
        assert!(card.choose(1));
        read(&mut card);
        assert_eq!(card.press_enter(), Enter::Advance);
        assert_eq!(card.tab(), 1);
        read(&mut card);
        assert_eq!(
            card.press_enter(),
            Enter::Nothing,
            "nothing chosen on the second tab"
        );
        for c in "the note".chars() {
            card.typed(c, NOW);
        }
        read(&mut card);
        assert_eq!(card.press_enter(), Enter::ConfirmWords);
        read(&mut card);
        assert_eq!(
            card.press_enter(),
            Enter::Nothing,
            "Enter never opens the screen on which it sends"
        );
        assert!(!card.on_review());
        assert!(card.next_tab());
        assert!(card.on_review());
        read(&mut card);
        let Enter::Send(Reply::Batch { text, answers }) = card.press_enter() else {
            panic!("one Enter on the drawn Send screen sends");
        };
        assert_eq!(text, "q1: email\nq2: the note");
        assert_eq!(answers.len(), 2);
        assert_eq!(answers[0].selected, ["email"]);
        read(&mut card);
        assert_eq!(
            card.press_enter(),
            Enter::Nothing,
            "a sent batch sends no second time"
        );
    }

    #[test]
    fn an_open_required_question_keeps_send_closed_on_every_way_in() {
        let mut card = Card::open(batch_facts(), Opening::Asked);
        read(&mut card);
        assert!(!card.click_tab(2, false), "a click");
        assert!(card.side_tab(true));
        assert!(!card.side_tab(true), "right stops at the last question");
        assert!(card.next_tab(), "Tab wraps past the closed Send tab");
        assert_eq!(card.tab(), 0);
        assert!(!card.side_tab(false), "left stops at the first question");
        assert!(card.prev_tab(), "back from the first is the last question");
        assert_eq!(card.tab(), 1);
        for c in "hi".chars() {
            card.typed(c, NOW);
        }
        read(&mut card);
        assert_eq!(card.press_enter(), Enter::ConfirmWords);
        read(&mut card);
        assert_eq!(card.press_enter(), Enter::Advance);
        assert_eq!(card.tab(), 0, "Enter shows the question that is open");
        assert!(!card.on_review());
    }

    #[test]
    fn an_optional_question_stays_empty_and_send_still_opens() {
        let mut facts = batch_facts();
        facts.questions[1].required = false;
        let mut card = Card::open(facts, Opening::Asked);
        read(&mut card);
        assert!(card.choose(1));
        assert!(card.click_tab(2, false));
        let rows = card.review_rows();
        assert_eq!((rows[0].number, rows[0].label.as_str()), (Some(1), "email"));
        assert_eq!(
            rows[0].description.as_deref(),
            Some("One message a day, easy to search later.")
        );
        assert_eq!(rows[0].question, "Which channel should hold the notes?");
        assert!(!rows[1].answered && rows[1].number.is_none());
        assert_eq!(card.batch_answers()[1].text, "");
        assert!(card.batch_complete());
    }

    #[test]
    fn esc_on_the_send_screen_goes_back_with_every_pick_kept() {
        let mut card = Card::open(batch_facts(), Opening::Asked);
        read(&mut card);
        assert!(card.choose(2));
        assert!(card.next_tab());
        card.typed('a', NOW);
        assert!(card.next_tab());
        assert_eq!(card.paste("unseen"), Typed::Nothing);
        assert!(!card.step(true), "no answer is highlighted unseen");
        assert_eq!(card.press_esc(), Esc::Change);
        assert_eq!((card.tab(), card.words()), (1, "a"));
        assert_eq!(card.batch_answers()[0].text, "chat");
    }

    #[test]
    fn left_and_right_leave_a_card_that_opened_by_itself() {
        let mut card = Card::open(batch_facts(), Opening::Itself(NOW));
        read(&mut card);
        assert!(!card.side_tab(true));
        assert!(card.is_guest());
    }

    #[test]
    fn a_guest_batch_digit_before_the_frame_is_seen_does_nothing() {
        let mut card = Card::open(batch_facts(), Opening::Itself(NOW));
        assert_eq!(card.typed('1', NOW + QUIET_MS), Typed::MessageBox);
        assert_eq!(card.chosen(), None);
        assert!(card.next_tab(), "a tab click still opens the next question");
        assert_eq!(card.tab(), 1);
        assert!(!card.is_guest(), "the click took the card over");
        read(&mut card);
        assert_eq!(card.typed('1', NOW + QUIET_MS), Typed::Words);
        assert_eq!(card.words(), "1", "a digit on the only line is text there");
    }

    #[test]
    fn a_batch_question_for_own_words_keeps_a_leading_digit() {
        let mut card = Card::open(batch_facts(), Opening::Asked);
        read(&mut card);
        assert!(card.next_tab());
        assert_eq!(card.chosen(), None);
        for c in "50 people".chars() {
            assert_eq!(card.typed(c, NOW), Typed::Words);
        }
        assert_eq!(card.words(), "50 people");
    }

    #[test]
    fn a_review_plan_at_the_smallest_window_reads_no_answer_past_its_list() {
        let mut card = Card::open(batch_facts(), Opening::Asked);
        read(&mut card);
        assert!(card.choose(1));
        assert!(card.next_tab());
        card.typed('a', NOW);
        assert!(card.next_tab());
        assert!(card.on_review());
        // The review rows outnumber the one answer of the last question here.
        let plan = planned(&card, body(24), room(24, 8));
        assert_eq!(plan.answers, [1, 1, 1]);
    }

    #[test]
    fn new_text_clears_the_live_words_and_caret_of_a_batch_tab() {
        let mut card = Card::open(batch_facts(), Opening::Asked);
        read(&mut card);
        assert!(card.next_tab());
        for c in "for q2".chars() {
            card.typed(c, NOW);
        }
        assert_eq!(card.words(), "for q2");
        let mut changed = batch_facts();
        changed.text = "Another channel question?\nAnother note question?".into();
        changed.questions[0].text = "Another channel question?".into();
        changed.questions[1].text = "Another note question?".into();
        card.update(changed);
        assert_eq!(card.tab(), 0);
        assert_eq!(
            card.words(),
            "",
            "the words of the old text stand on no new tab"
        );
        assert_eq!(card.caret(), 0);
        assert!(
            !card.draft_waits,
            "words typed on the card are kept nowhere"
        );
    }

    #[test]
    fn an_ended_batch_card_closes_its_note_editor_and_stays_ended() {
        let mut card = Card::open(batch_facts(), Opening::Asked);
        read(&mut card);
        assert!(card.toggle_note());
        card.end(Ended::Expired);
        assert!(!card.editing_note());
        card.press_esc();
        assert!(
            matches!(card.phase, Phase::Ended(_)),
            "Esc opens no ended card again"
        );
    }

    #[test]
    fn an_approval_inside_a_batch_offers_only_the_refusal() {
        let mut facts = batch_facts();
        facts.questions[1].ask = command();
        let mut card = Card::open(facts, Opening::Asked);
        read(&mut card);
        assert!(card.next_tab());
        read(&mut card);
        assert_eq!(gates(&card), [Gate::Never, Gate::Never, Gate::Open]);
        assert!(!card.choose(1), "a yes would approve unseen");
        assert!(!card.choose(2), "a standing yes would approve unseen");
        assert!(
            labels(&card)[0].contains("Yes is not possible"),
            "{:?}",
            labels(&card)
        );
        assert!(card.choose(3), "the refusal stays open");
    }

    #[test]
    fn stale_long_words_behind_a_chosen_reply_do_not_block_the_review() {
        let mut card = Card::open(batch_facts(), Opening::Asked);
        read(&mut card);
        assert!(
            card.choose(3),
            "the something else line of the first question"
        );
        for _ in 0..(WORDS_MAX + 1) {
            card.typed('x', NOW);
        }
        assert!(card.choose(1), "a reply stands over the stale words");
        assert!(card.next_tab());
        for c in "hi".chars() {
            card.typed(c, NOW);
        }
        assert!(card.next_tab());
        assert!(card.on_review());
        assert_eq!(card.batch_answers()[0].text, "email");
        assert!(
            card.batch_complete(),
            "only the text that is sent counts against the bound"
        );
    }
}
