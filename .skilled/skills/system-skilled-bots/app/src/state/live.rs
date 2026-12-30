// ───────────────────────────────────────────────────────────────────
// MODULE: Live Run
// ───────────────────────────────────────────────────────────────────

//! The steps of one run as they arrive, and the place the live view holds in them.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::{BTreeMap, BTreeSet, VecDeque};
use std::ops::Range;

use crate::ids::{BotId, EpochMs, ItemId};
use crate::model::{parse_utc, InboxItem, RunEntry, StepCut, StepRecord, TimelineEntry};
use crate::text::markdown::MdLine;
use crate::text::plain_output;
use crate::text::words::cut_words;

use super::messages::FollowEnd;
use super::{bot_working, shown_bot, shown_timeline, waiting_items, State};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES AND CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The most steps the store keeps. An older one leaves when a new one comes.
pub const STEPS_KEPT: usize = 2_000;

/// The steps of one bot's run, read by the follow worker.
///
/// It stands apart from the view, because the steps are also read while the view is closed.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct StepStore {
    /// The bot whose run is read, absent before the first read.
    pub bot: Option<BotId>,
    /// The run that is read. A read that named none learns it from its first record.
    pub run_id: Option<String>,
    /// Whether the read named its run, so no record of it says which run it is.
    pub named: bool,
    /// The record that opened the run and names its runtime.
    pub run: Option<StepRecord>,
    /// The run's last record, absent while it works.
    pub end: Option<StepRecord>,
    /// The usage records, one per scope and id.
    pub usage_records: Vec<StepRecord>,
    /// The steps kept, in the order they arrived.
    pub steps: VecDeque<RunStep>,
    /// How many older steps left the store.
    pub dropped: usize,
    /// How many of those `step_count` counts.
    pub dropped_counted: usize,
    /// The ids of the calls that left while they ran. Their results are left out too.
    pub dropped_running: BTreeSet<String>,
    /// The number the next step takes, which is how many steps ever arrived.
    pub next_number: u64,
    /// The highest record number read, where a new read goes on.
    pub last_seq: u64,
    /// How many lines were no record.
    pub unread: usize,
    /// The number of the newest follow. A message of any other one is not for this store.
    pub reader_id: u64,
    /// Whether that follow is out.
    pub reader: ReaderState,
    /// How the last follow ended, absent while one is out and before the first.
    pub outcome: Option<FollowEnd>,
    /// Whether the last read broke and no record came since. A read that is tried again keeps it,
    /// so the words about it do not flicker.
    pub failing: bool,
    /// The numbers of the thoughts the operator folded on the page.
    pub folded: BTreeSet<u64>,
    /// Whether the operator left a call open or folded on the page, by run and step number. A call
    /// they never touched is not here. The run travels with the key, so a read of another run
    /// never inherits an open call.
    pub open_tools: BTreeMap<(String, u64), bool>,
}

/// Whether a follow is out.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum ReaderState {
    /// No follow is out.
    #[default]
    Idle,
    /// A follow was asked for and has not ended.
    Reading,
}

/// One step of a run, built from every record that carries its type and id.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct RunStep {
    /// The step's own number in the store, which stays when older steps leave.
    pub number: u64,
    /// When its first record was written, from which a running step's time is counted.
    pub since: Option<EpochMs>,
    /// The merged record. Its `seq` is the newest record's, so it changes whenever the step does.
    pub record: StepRecord,
}

/// The tokens and the cost of a run, each absent when no record named it.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Usage {
    /// The tokens in.
    pub tokens_in: Option<u64>,
    /// The tokens out.
    pub tokens_out: Option<u64>,
    /// The tokens spent on thinking.
    pub thinking_tokens: Option<u64>,
    /// The cost in US dollars.
    pub cost_usd: Option<f64>,
}

/// The live view's own state, present while it is open.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct LiveView {
    /// The run the view was opened for, absent for the bot's newest one.
    pub run: Option<String>,
    /// The number of the picked step, absent before one is picked.
    pub picked: Option<u64>,
    /// The question whose card the view was opened from, which closing the view opens again.
    pub card: Option<ItemId>,
    /// Whether every step is drawn open, the ones that still come among them.
    pub open_all: bool,
    /// The numbers of the steps that differ from `open_all`: the ones drawn open while it is off,
    /// the ones drawn folded while it is on.
    pub open: BTreeSet<u64>,
    /// Whether the status row asks if the run must stop.
    pub stopping: bool,
    /// Where the view stands in the steps.
    pub place: Place,
    /// The wrapped rows of each step, by its number.
    pub rows: BTreeMap<u64, StepRows>,
    /// The find in the steps, absent while it is closed.
    pub find: Option<LiveFind>,
}

/// The find in the live view's steps.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct LiveFind {
    /// The text looked for.
    pub query: String,
    /// Whether the letters still go into the text.
    pub typing: bool,
    /// The match last gone to, as `live_matches` names it, absent before the first.
    pub at: Option<(u64, usize)>,
    /// The view as it was when the find opened, which closing the find gives back.
    pub restore: FindRestore,
    /// What was found in each step, kept because a long run is too much text to read for a frame.
    pub found: BTreeMap<u64, FoundLines>,
}

/// What a find changes of the view: its place, its picked step and the steps drawn open.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct FindRestore {
    /// Where the view stood.
    pub place: Place,
    /// The picked step.
    pub picked: Option<u64>,
    /// Whether every step was drawn open.
    pub open_all: bool,
    /// The steps that differed from that.
    pub open: BTreeSet<u64>,
}

/// The lines of one step that hold the text of a find, and what they were looked up for.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct FoundLines {
    /// The step's record number.
    pub seq: u64,
    /// Whether the steps were wide enough for the line numbers of a patch.
    pub wide: bool,
    /// Whether they were counted for a window whose tools stand in boxes.
    pub boxed: bool,
    /// The lines, top to bottom.
    pub lines: Vec<usize>,
}

/// Where the live view stands in the steps.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Place {
    /// The newest step stays in view.
    #[default]
    Follow,
    /// The view stands still while new steps arrive.
    Held {
        /// The number of the step at the window's first row.
        step: u64,
        /// The row of that step the window starts on.
        row: usize,
        /// The store's `next_number` when the view was held, so the steps after it are the new ones.
        seen: u64,
    },
}

/// One step's wrapped rows and what they were wrapped for.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct StepRows {
    /// The step's record number the rows were built from.
    pub seq: u64,
    /// The columns the rows were wrapped at.
    pub width: u16,
    /// Whether the step was open.
    pub open: bool,
    /// The form the rows were laid out in.
    pub fold: Fold,
    /// Whether a thought without words had a row of its own.
    pub withheld: bool,
    /// Whether the blank row under the step was left out, because nothing stands below it.
    pub bare: bool,
    /// Whether code in the step's words draws in one color.
    pub plain_code: bool,
    /// The rows.
    pub lines: Vec<StepLine>,
}

/// The form a window of one size gives its steps.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Fold {
    /// How many rows of a thought or of speech a folded step keeps.
    pub words: usize,
    /// Whether a tool stands in a box of its own, with the end of its output and its time.
    pub boxed: bool,
    /// Whether a blank row opens and closes that box.
    pub air: bool,
    /// Whether a blank row also stands over what the tool printed and over its time.
    pub loose: bool,
    /// Whether the screen draws no ground behind the box, whose blank edge rows then show nothing.
    pub flat: bool,
}

/// One row of a step: plain text and what it is, never a color.
///
/// A row about the run itself also names its clock time, its verb and its fact.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct StepLine {
    /// What the row holds.
    pub kind: StepLineKind,
    /// The row's words.
    pub text: String,
    /// The same words with what each run of them means, on a row of a thought or of speech.
    pub md: Option<MdLine>,
    /// The parts of the words an edit changed inside their line, as byte ranges.
    pub changed: Vec<Range<usize>>,
    /// The instant a row about the run stands for.
    pub at: Option<EpochMs>,
    /// The word that opens a row about the run.
    pub verb: &'static str,
    /// The fact at the right edge of a row about the run.
    pub fact: String,
    /// How the row stands under a tool call on the conversation page. The steps view leaves it at
    /// its default.
    pub part: PagePart,
    /// How the row joins the one above it where a wrap carried its words on, for a copy.
    pub join: crate::text::markdown::Join,
}

/// The place of one row under a tool call on the conversation page.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum PagePart {
    /// A row of the steps view.
    #[default]
    None,
    /// A branch that sums the call up: its lead fact and then its words.
    Summary {
        last: bool,
        failed: bool,
        hint: bool,
    },
    /// The call still at work under the sentence of its group: its words, then the row's fact at
    /// the right edge.
    Running,
    /// A row beside the line that joins two branches.
    Stem,
    /// The rule that opens and closes an opened change.
    Rule,
    /// A line of a change. Its gutter is the row's fact and its code the row's words.
    Code,
    /// A line a call printed. A failed call names its failures in red, and a line that opens on a
    /// cross is red whole, also where it wraps.
    Output { failed: bool, crossed: bool },
    /// The count of the output lines folded away above.
    Above,
}

/// What one row of a step holds.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum StepLineKind {
    /// The step's own first row.
    #[default]
    Head,
    /// A row of its words or its output.
    Body,
    /// A row an edit added.
    Added,
    /// A row an edit removed.
    Removed,
    /// The count of rows that are folded or were cut.
    More,
    /// A blank row inside a step, which never sets it apart from the next one.
    Air,
    /// How long a tool took, under what it printed. Its words are empty while the tool runs, since
    /// the one who draws the row knows the time.
    Took,
    /// A sentence of the view about the run, over the first step or under the last one. A row that
    /// opens on a space goes on with the sentence above it.
    Note,
    /// The sentence over the steps that says why there is no thinking to read.
    NoThinking,
    /// The row that says what the run does now, though no tool runs.
    Busy,
    /// The question the run ended on.
    Asks,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

impl StepLine {
    /// A row that holds nothing but its words.
    pub fn new(kind: StepLineKind, text: impl Into<String>) -> Self {
        StepLine {
            kind,
            text: text.into(),
            ..StepLine::default()
        }
    }

    /// Whether this is the blank row that sets a step apart from the next one.
    pub(crate) fn is_blank(&self) -> bool {
        self.kind == StepLineKind::Body
            && self.text.is_empty()
            && self.md.is_none()
            && self.part == PagePart::None
    }

    /// Whether the row is about the run and belongs to no step.
    pub(crate) fn is_note(&self) -> bool {
        matches!(
            self.kind,
            StepLineKind::Note | StepLineKind::NoThinking | StepLineKind::Busy | StepLineKind::Asks
        )
    }
}

/// Whether a call stands open before the operator touches it: an edit that went through, or still
/// runs, shows its change, so a change never hides unless the operator folds it.
pub(crate) fn opens_by_itself(record: &StepRecord) -> bool {
    record.record == "tool"
        && record.kind.as_deref() == Some("edit")
        && matches!(record.state.as_deref(), Some("ok" | "running") | None)
        && record
            .files
            .iter()
            .flatten()
            .any(|file| file.patch.is_some())
}

impl StepStore {
    /// Folds a thought of the page to one line, or opens it again.
    pub fn fold_thought(&mut self, number: u64) {
        if !self.folded.remove(&number) {
            self.folded.insert(number);
        }
    }

    /// Opens a call's output on the page, or folds it again.
    pub fn toggle_tool_open(&mut self, run_id: &str, number: u64) {
        let open = !self.is_tool_open(run_id, number);
        self.open_tools.insert((run_id.to_string(), number), open);
    }

    /// Whether a call's output stands open on the page: as the operator left it, else as its
    /// record stands by itself.
    pub fn is_tool_open(&self, run_id: &str, number: u64) -> bool {
        let mut left = self.open_tools.iter();
        match left.find(|((run, at), _)| run == run_id && *at == number) {
            Some((_, open)) => *open,
            None => self
                .steps
                .iter()
                .any(|step| step.number == number && opens_by_itself(&step.record)),
        }
    }

    /// Takes one record in: it updates the step with its type and id, or becomes a new one.
    ///
    /// Every text but the ids is cleaned here, so nothing the store hands to a drawing can steer the
    /// terminal. A type this build does not know is left out.
    pub fn add(&mut self, record: StepRecord) {
        let record = cleaned(record);
        self.failing = false;
        self.last_seq = self.last_seq.max(record.seq);
        match record.record.as_str() {
            "run" => {
                // Another id here would look like the wrong run and start the read again for ever.
                if record.run_id.is_some() && !self.named {
                    self.run_id.clone_from(&record.run_id);
                }
                self.run = Some(record);
            }
            "end" => self.end = Some(record),
            "usage" => self.add_usage(record),
            "task" | "thinking" | "say" | "tool" | "plan" | "note" | "gap" => self.add_step(record),
            _ => {}
        }
    }

    /// Notes how the follow ended, with its line cleaned as every other text.
    pub fn finish(&mut self, end: FollowEnd) {
        self.reader = ReaderState::Idle;
        self.failing = matches!(end, FollowEnd::Failed(_));
        self.outcome = Some(match end {
            FollowEnd::Failed(line) => FollowEnd::Failed(one_line(&line)),
            end => end,
        });
    }

    /// What the run has used so far: the count of the whole run when a record gives one, else the
    /// sum of its parts.
    pub fn usage(&self) -> Usage {
        let whole = self.usage_records.iter().rev().find(|r| counts_run(r));
        let mut usage = Usage::default();
        for record in whole.map_or(self.usage_records.as_slice(), std::slice::from_ref) {
            sum(&mut usage.tokens_in, record.tokens_in, u64::saturating_add);
            sum(
                &mut usage.tokens_out,
                record.tokens_out,
                u64::saturating_add,
            );
            sum(
                &mut usage.thinking_tokens,
                record.thinking_tokens,
                u64::saturating_add,
            );
            sum(&mut usage.cost_usd, record.cost_usd, |a, b| a + b);
        }
        usage
    }

    fn add_usage(&mut self, record: StepRecord) {
        let known = self.usage_records.iter_mut().find(|known| {
            known.id.is_some() && known.id == record.id && counts_run(known) == counts_run(&record)
        });
        match known {
            Some(known) => merge(known, record),
            None => self.usage_records.push(record),
        }
    }

    fn add_step(&mut self, mut record: StepRecord) {
        // The step a record updates is nearly always one of the newest, so the search starts there.
        let known = self.steps.iter_mut().rev().find(|step| {
            step.record.id.is_some()
                && step.record.id == record.id
                && step.record.record == record.record
        });
        if let Some(step) = known {
            merge(&mut step.record, record);
            return;
        }
        // A result names neither its title nor its kind, so without its call it says nothing.
        let call_left = |id: &String| self.dropped_running.contains(id);
        if record.record == "tool" && record.id.as_ref().is_some_and(call_left) {
            return;
        }
        if let Some(letters) = record.add.take() {
            grow(&mut record, &letters);
        }
        self.steps.push_back(RunStep {
            number: self.next_number,
            since: parse_utc(&record.at),
            record,
        });
        self.next_number += 1;
        if self.steps.len() > STEPS_KEPT {
            if let Some(oldest) = self.steps.pop_front() {
                self.dropped += 1;
                self.dropped_counted += usize::from(is_counted(&oldest.record));
                let running = oldest.record.state.as_deref() == Some("running");
                self.dropped_running
                    .extend(oldest.record.id.filter(|_| running));
            }
        }
    }
}

impl State {
    /// The run whose steps are read, as the shown bot's page names it.
    pub(crate) fn read_run(&self) -> Option<&RunEntry> {
        let run_id = self.steps.run_id.as_ref()?;
        let page = shown_timeline(self)?.payload.as_ref()?;
        page.entries.iter().find_map(|entry| match entry {
            TimelineEntry::Run(run) if run.run_id.as_ref() == Some(run_id) => Some(run),
            _ => None,
        })
    }

    /// Whether the run whose steps are read is over, so nothing of it is live any more.
    ///
    /// Its own last record says it first. Before that record is read the page says it.
    pub fn live_over(&self) -> bool {
        let steps = &self.steps;
        let ended = matches!(
            steps.outcome,
            Some(FollowEnd::NoEnd | FollowEnd::NothingKept | FollowEnd::NoRun)
        );
        if steps.end.is_some() || ended {
            return true;
        }
        match self.read_run() {
            Some(run) => run.state != "working",
            None => {
                steps.run.is_none() && !shown_bot(self).is_some_and(|bot| bot_working(self, bot))
            }
        }
    }

    /// The question the run whose steps are read ended on, absent once it no longer waits. A newer
    /// run may have asked what waits now, so an older run never claims it.
    pub fn live_question(&self) -> Option<&InboxItem> {
        let asked = self.steps.end.as_ref()?.outcome.as_deref() == Some("awaiting-decision");
        let newest = newest_run(self).and_then(|run| run.run_id.as_ref());
        if !asked || newest > self.steps.run_id.as_ref() {
            return None;
        }
        let bot = shown_bot(self)?;
        let mut waiting = waiting_items(self).into_iter();
        waiting.find(|item| item.bot_id == bot)
    }
}

impl LiveView {
    /// Whether a step is drawn open.
    pub fn is_open(&self, step: u64) -> bool {
        self.open.contains(&step) != self.open_all
    }

    /// Draws a step open or folded, whatever the others are.
    pub(crate) fn set_open(&mut self, step: u64, open: bool) {
        match open == self.open_all {
            true => self.open.remove(&step),
            false => self.open.insert(step),
        };
    }

    /// The rows a window this tall draws, top to bottom: each step's number and the index of its
    /// row in `rows`. The keys and the drawing both read it, so a key acts on what the eye sees.
    pub fn window(&self, height: usize) -> Vec<(u64, usize)> {
        let rows: Vec<(u64, usize)> = self.all_rows().skip(self.top(height)).collect();
        // A window that opens inside a box can open on the blank edge row the box scrolled off
        // with: a coloured row without words. The window starts at the next row that holds words
        // and fills its height from there.
        let blank = |row: &(u64, usize)| {
            let (number, row) = row;
            self.rows
                .get(number)
                .and_then(|step| step.lines.get(*row))
                .is_some_and(|line| {
                    line.is_blank() || (line.kind == StepLineKind::Air && line.text.is_empty())
                })
        };
        let first = rows.iter().position(|row| !blank(row));
        match first {
            Some(at) => rows[at..].iter().take(height).copied().collect(),
            None => rows.into_iter().take(height).collect(),
        }
    }

    /// The step the keys act on: the picked one, else the newest while the view follows it.
    pub fn pick(&self) -> Option<u64> {
        self.picked.or_else(|| self.drawn_steps().next_back())
    }

    /// The steps that have a row, oldest first.
    pub(crate) fn drawn_steps(&self) -> impl DoubleEndedIterator<Item = u64> + '_ {
        let drawn = self.rows.iter().filter(|(_, step)| !step.lines.is_empty());
        drawn.map(|(number, _)| *number)
    }

    /// The window's first row, counted over the rows of every step.
    pub(crate) fn top(&self, height: usize) -> usize {
        let last = self.last_top(height);
        match self.place {
            Place::Follow => last,
            Place::Held { step, row, .. } => {
                // A step that left the store or shrank gives the place to what stands there now.
                let len = self.rows.get(&step).map_or(0, |rows| rows.lines.len());
                (self.rows_before(step) + row.min(len.saturating_sub(1))).min(last)
            }
        }
    }

    /// The first row of the window that ends on the last row.
    pub(crate) fn last_top(&self, height: usize) -> usize {
        self.rows_before(u64::MAX).saturating_sub(height)
    }

    /// How many rows the steps before this one take.
    pub(crate) fn rows_before(&self, step: u64) -> usize {
        let before = self.rows.range(..step);
        before.map(|(_, step)| step.lines.len()).sum()
    }

    /// Every row of every step, oldest first.
    pub(crate) fn all_rows(&self) -> impl Iterator<Item = (u64, usize)> + '_ {
        self.rows
            .iter()
            .flat_map(|(number, step)| (0..step.lines.len()).map(|row| (*number, row)))
    }
}

/// The run of the shown bot a follow that names none reads: the one at work, else the newest one.
pub(crate) fn newest_run(state: &State) -> Option<&RunEntry> {
    let entries = &shown_timeline(state)?.payload.as_ref()?.entries;
    let runs = || {
        entries.iter().filter_map(|entry| match entry {
            TimelineEntry::Run(run) if run.run_id.is_some() => Some(run),
            _ => None,
        })
    };
    // Run ids sort by the time the run started.
    let newest = |left: &&RunEntry, right: &&RunEntry| left.run_id.cmp(&right.run_id);
    let working = runs().filter(|run| run.state == "working").max_by(newest);
    working.or_else(|| runs().max_by(newest))
}

/// The run the shown bot works on, absent while none does. A run with a reason has lost its runner,
/// so no step of it comes any more.
pub(crate) fn working_run(state: &State) -> Option<&RunEntry> {
    newest_run(state).filter(|run| run.state == "working" && run.reason.is_none())
}

/// The run of the shown bot that started after the one whose steps are read, absent while there is
/// none. A view that was opened for one run stays with it, so it has none either.
pub fn newer_run(state: &State) -> Option<String> {
    let asked = state.live.as_ref().is_some_and(|live| live.run.is_some());
    let steps = &state.steps;
    // A follow that named no run says which one it reads with its first record.
    let unnamed = steps.run_id.is_none() && steps.reader == ReaderState::Reading;
    if asked || unnamed || steps.bot != state.chat_view.bot {
        return None;
    }
    let newest = newest_run(state)?.run_id.clone();
    newest.filter(|newest| Some(newest) > steps.run_id.as_ref())
}

/// How many steps the run has taken: its thinking with words, its speech, its tools and its plan,
/// the ones that left the store among them.
pub fn step_count(store: &StepStore) -> usize {
    let kept = store.steps.iter().filter(|step| is_counted(&step.record));
    store.dropped_counted + kept.count()
}

/// The place of a step among the counted ones, so `step_place` of the last one is `step_count`. A
/// step that is not counted has the place of the counted one before it.
pub fn step_place(store: &StepStore, number: u64) -> usize {
    let before = store.steps.iter().take_while(|step| step.number <= number);
    store.dropped_counted + before.filter(|step| is_counted(&step.record)).count()
}

/// Every match of a find, oldest first: the number of its step and its line in that step.
pub fn live_matches(find: &LiveFind) -> impl DoubleEndedIterator<Item = (u64, usize)> + '_ {
    let steps = find.found.iter();
    steps.flat_map(|(step, found)| found.lines.iter().map(|line| (*step, *line)))
}

/// All the store keeps of one step, as text to copy: its title and its whole body, with a line at
/// the place where something was cut. No fold and no wrap of the drawn rows is in it.
pub fn step_text(step: &RunStep) -> String {
    let record = &step.record;
    let mut parts: Vec<String> = Vec::new();
    let title = record.title.as_ref().filter(|title| !title.is_empty());
    parts.extend(title.or(record.name.as_ref()).cloned());
    parts.extend(record.why.clone());
    for file in record.files.iter().flatten() {
        parts.push(format!("{} {}", file.change, file.path));
        let patch = file.patch.as_deref();
        parts.extend(patch.map(|patch| with_cut_note(patch, file.cut.as_ref())));
    }
    for item in record.items.iter().flatten() {
        parts.push(format!("[{}] {}", item.state, item.text));
    }
    for body in [&record.text, &record.output].into_iter().flatten() {
        parts.push(with_cut_note(body, record.cut.as_ref()));
    }
    let parts = parts.iter().map(|part| part.trim_end());
    let parts: Vec<&str> = parts.filter(|part| !part.is_empty()).collect();
    parts.join("\n")
}

/// A text with a line that says what was cut, at the place it was cut from.
fn with_cut_note(text: &str, cut: Option<&StepCut>) -> String {
    let Some(note) = cut.and_then(cut_words) else {
        return text.to_string();
    };
    let mut lines: Vec<&str> = text.trim_end().split('\n').collect();
    let at = cut.map_or(0, |cut| cut.at).min(lines.len());
    lines.insert(at, &note);
    lines.join("\n")
}

fn is_counted(record: &StepRecord) -> bool {
    match record.record.as_str() {
        "say" | "tool" | "plan" => true,
        "thinking" => record.text.as_ref().is_some_and(|text| !text.is_empty()),
        _ => false,
    }
}

/// Whether a usage record covers the whole run.
fn counts_run(record: &StepRecord) -> bool {
    record.scope.as_deref() == Some("run")
}

/// Adds a count that may be absent to a sum that stays absent until one is there.
fn sum<T: Copy>(total: &mut Option<T>, part: Option<T>, add: fn(T, T) -> T) {
    if let Some(part) = part {
        *total = Some(total.map_or(part, |total| add(total, part)));
    }
}

/// Puts new letters at the end of what a step says, or of what a tool printed so far.
fn grow(step: &mut StepRecord, letters: &str) {
    let body = match step.record.as_str() {
        "tool" => &mut step.output,
        _ => &mut step.text,
    };
    body.get_or_insert_default().push_str(letters);
}

/// Puts a later record over the one before it: only the fields the later one carries change.
fn merge(step: &mut StepRecord, later: StepRecord) {
    /// Keeps the old value when the later record does not carry the field.
    fn carry<T>(old: &mut Option<T>, new: Option<T>) {
        if new.is_some() {
            *old = new;
        }
    }
    // Every field is named, so a new one cannot be left out here unseen.
    let StepRecord {
        v: _,
        seq,
        at,
        record: _,
        id: _,
        parent,
        run_id,
        runtime,
        source,
        model,
        shares,
        text,
        add,
        form,
        is_final,
        kind,
        name,
        title,
        state,
        why,
        exit,
        ms,
        output,
        cut,
        files,
        items,
        tokens_in,
        tokens_out,
        thinking_tokens,
        cost_usd,
        scope,
        level,
        count,
        outcome,
        reason,
    } = later;
    step.seq = seq;
    step.at = at;
    // A cut belongs to the body it came with, so a new body never keeps the cut of the old one.
    if text.is_some() || output.is_some() {
        step.cut = None;
    }
    carry(&mut step.parent, parent);
    carry(&mut step.run_id, run_id);
    carry(&mut step.runtime, runtime);
    carry(&mut step.source, source);
    carry(&mut step.model, model);
    carry(&mut step.shares, shares);
    carry(&mut step.text, text);
    // The finished text already took the place of these letters, so only new ones come here.
    if let Some(letters) = add {
        grow(step, &letters);
    }
    carry(&mut step.form, form);
    carry(&mut step.is_final, is_final);
    carry(&mut step.kind, kind);
    carry(&mut step.name, name);
    carry(&mut step.title, title);
    carry(&mut step.state, state);
    carry(&mut step.why, why);
    carry(&mut step.exit, exit);
    carry(&mut step.ms, ms);
    carry(&mut step.output, output);
    carry(&mut step.cut, cut);
    carry(&mut step.files, files);
    carry(&mut step.items, items);
    carry(&mut step.tokens_in, tokens_in);
    carry(&mut step.tokens_out, tokens_out);
    carry(&mut step.thinking_tokens, thinking_tokens);
    carry(&mut step.cost_usd, cost_usd);
    carry(&mut step.scope, scope);
    carry(&mut step.level, level);
    carry(&mut step.count, count);
    carry(&mut step.outcome, outcome);
    carry(&mut step.reason, reason);
}

/// A text that stands on one row.
fn one_line(text: &str) -> String {
    plain_output(text).replace('\n', " ")
}

/// A record whose every text is plain. Only `id` and `parent` stay as they came, since they pair
/// records and are never drawn.
fn cleaned(mut record: StepRecord) -> StepRecord {
    for line in [
        &mut record.run_id,
        &mut record.runtime,
        &mut record.source,
        &mut record.model,
        &mut record.form,
        &mut record.kind,
        &mut record.name,
        &mut record.title,
        &mut record.state,
        &mut record.why,
        &mut record.scope,
        &mut record.level,
        &mut record.outcome,
        &mut record.reason,
    ]
    .into_iter()
    .flatten()
    {
        *line = one_line(line);
    }
    record.at = one_line(&record.at);
    if let Some(shares) = &mut record.shares {
        for word in [&mut shares.thinking, &mut shares.diff, &mut shares.cost] {
            *word = one_line(word);
        }
    }
    let bodies = [&mut record.text, &mut record.add, &mut record.output];
    for body in bodies.into_iter().flatten() {
        *body = plain_output(body);
    }
    for file in record.files.iter_mut().flatten() {
        file.path = one_line(&file.path);
        file.change = one_line(&file.change);
        if let Some(patch) = &mut file.patch {
            *patch = plain_output(patch);
        }
    }
    for item in record.items.iter_mut().flatten() {
        item.text = one_line(&item.text);
        item.state = one_line(&item.state);
    }
    record
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::text::words::MORE_CAME;

    /// A store that read these lines.
    fn store(lines: &str) -> StepStore {
        let mut store = StepStore::default();
        for line in lines.lines() {
            store.add(serde_json::from_str(line).unwrap_or_else(|error| panic!("{line}: {error}")));
        }
        store
    }

    /// Opening every step flips what the set of single steps means, so one step can still be folded
    /// alone and the ones that come later open too.
    #[test]
    fn one_step_folds_alone_while_all_are_open() {
        let mut live = LiveView::default();
        live.set_open(3, true);
        assert!(live.is_open(3) && !live.is_open(4));
        live.set_open(3, false);
        assert!(live.open.is_empty());
        live.open_all = true;
        live.set_open(3, false);
        assert!(!live.is_open(3) && live.is_open(4) && live.is_open(900));
    }

    /// A read that broke stays said while it is tried again and until a record comes.
    #[test]
    fn a_broken_read_is_known_until_a_record_comes() {
        let mut store = StepStore::default();
        store.finish(FollowEnd::Failed("bots: steps-unreadable".to_string()));
        store.outcome = None;
        assert!(store.failing);
        store.add(StepRecord::default());
        assert!(!store.failing);
    }

    /// The sample run the fake CLI prints.
    fn sample() -> StepStore {
        store(include_str!("../../tests/fixtures/payloads/steps.jsonl"))
    }

    /// A call and its result are one step at the call's place, and the result changes only what it
    /// carries.
    #[test]
    fn a_result_joins_its_call() {
        let store = store(concat!(
            r#"{"seq":1,"at":"2026-11-25T21:12:04.000Z","type":"tool","id":"a","kind":"command","title":"make","state":"running"}"#,
            "\n",
            r#"{"seq":2,"at":"2026-11-25T21:12:05.000Z","type":"tool","id":"b","kind":"read","title":"x.rs","state":"running"}"#,
            "\n",
            r#"{"seq":3,"at":"2026-11-25T21:12:09.000Z","type":"tool","id":"a","state":"ok","output":"done"}"#,
            "\n",
            r#"{"seq":4,"type":"say","id":"b","text":"The same id under another type is another step."}"#,
            "\n",
            r#"{"seq":5,"type":"note","level":"info","text":"one"}"#,
            "\n",
            r#"{"seq":6,"type":"note","level":"info","text":"two"}"#,
            "\n",
            r#"{"seq":7,"type":"mood","text":"unknown"}"#,
        ));
        let first = &store.steps[0];
        assert_eq!(first.record.title.as_deref(), Some("make"));
        assert_eq!(first.record.state.as_deref(), Some("ok"));
        assert_eq!(first.record.output.as_deref(), Some("done"));
        assert_eq!((first.number, first.record.seq), (0, 3));
        assert_eq!(first.since, Some(1_795_641_124_000));
        assert_eq!(store.steps[1].record.state.as_deref(), Some("running"));
        // Two notes carry no id, so each one is a step of its own.
        assert_eq!(store.steps.len(), 5);
        assert_eq!(store.last_seq, 7);
    }

    /// The new letters of a growing thought join its step, and the finished text takes their place.
    /// So the thought stands there once, whether the run ends before it is finished or not.
    #[test]
    fn a_growing_thought_is_one_step() {
        let pieces = concat!(
            r#"{"seq":3,"at":"2026-11-25T21:12:04.000Z","type":"thinking","id":"m1:0","form":"summary","add":"Look at"}"#,
            "\n",
            r#"{"seq":4,"type":"say","id":"m1:0","add":"Hi"}"#,
            "\n",
            r#"{"seq":5,"at":"2026-11-25T21:12:06.000Z","type":"thinking","id":"m1:0","form":"summary","add":" the \u001b[31mnotes"}"#,
        );
        let grown = store(pieces);
        let texts = |store: &StepStore| -> Vec<Option<String>> {
            let steps = store.steps.iter();
            steps.map(|step| step.record.text.clone()).collect()
        };
        let some = |text: &str| Some(text.to_string());
        assert_eq!(texts(&grown), [some("Look at the notes"), some("Hi")]);
        assert_eq!(grown.steps[0].since, Some(1_795_641_124_000));
        // The number of the newest record tells a drawing that the step has more rows now.
        assert_eq!(grown.steps[0].record.seq, 5);
        assert_eq!(step_count(&grown), 2);

        let finished = r#"{"seq":6,"type":"thinking","id":"m1:0","form":"summary","text":"Look at the notes first."}"#;
        let whole = store(&format!("{pieces}\n{finished}"));
        assert_eq!(
            texts(&whole),
            [some("Look at the notes first."), some("Hi")]
        );

        let ended = store(&format!(
            "{pieces}\n{}",
            r#"{"seq":6,"type":"end","outcome":"failed"}"#
        ));
        assert_eq!(texts(&ended), texts(&grown));
        assert!(ended.end.is_some());
    }

    /// The new lines of a command at work join its output, and its result takes the place of all of
    /// them and of the mark that more came. A run that dies leaves the lines that were shown.
    #[test]
    fn a_command_at_work_grows_until_its_result() {
        let pieces = concat!(
            r#"{"seq":3,"at":"2026-11-25T21:12:04.000Z","type":"tool","id":"c1","kind":"command","title":"npm test","state":"running"}"#,
            "\n",
            r#"{"seq":4,"at":"2026-11-25T21:12:05.000Z","type":"tool","id":"c1","state":"running","add":"one"}"#,
            "\n",
            r#"{"seq":5,"type":"tool","id":"c1","state":"running","add":"\ntwo","cut":{"at":2,"lines":0,"chars":0,"more":true}}"#,
        );
        let grown = store(pieces);
        assert_eq!(grown.steps.len(), 1);
        let step = &grown.steps[0];
        assert_eq!(step.record.output.as_deref(), Some("one\ntwo"));
        assert_eq!(step.record.text, None);
        assert_eq!(step.since, Some(1_795_641_124_000));
        assert_eq!(step_text(step), format!("npm test\none\ntwo\n{MORE_CAME}"));

        let result = r#"{"seq":6,"type":"tool","id":"c1","state":"ok","output":"one\ntwo\nthree"}"#;
        let whole = store(&format!("{pieces}\n{result}"));
        assert_eq!(whole.steps.len(), 1);
        assert_eq!(step_text(&whole.steps[0]), "npm test\none\ntwo\nthree");

        let ended =
            r#"{"seq":6,"type":"tool","id":"c1","state":"ended","why":"the run ended first"}"#;
        let ended = store(&format!("{pieces}\n{ended}"));
        assert_eq!(ended.steps[0].record.output.as_deref(), Some("one\ntwo"));
    }

    /// The copied text words a cut with the one wording, at the place the cut stands.
    #[test]
    fn a_cut_in_the_copied_text_uses_the_one_wording() {
        let store = store(
            r#"{"seq":1,"type":"tool","id":"a","kind":"command","title":"make","output":"one\ntwo","cut":{"at":1,"lines":9,"chars":90}}"#,
        );
        let cut = StepCut {
            at: 1,
            lines: 9,
            chars: 90,
            ..StepCut::default()
        };
        let note = cut_words(&cut).expect("a cut out of the middle words itself");
        assert_eq!(
            step_text(&store.steps[0]),
            format!("make\none\n{note}\ntwo")
        );
    }

    /// A new body without a cut is whole, so the cut of the body before it goes.
    #[test]
    fn a_new_body_drops_the_old_cut() {
        let store = store(concat!(
            r#"{"seq":1,"type":"tool","id":"a","output":"a","cut":{"at":1,"lines":9,"chars":90}}"#,
            "\n",
            r#"{"seq":2,"type":"tool","id":"a","output":"a b"}"#,
        ));
        assert_eq!(store.steps[0].record.cut, None);
    }

    #[test]
    fn the_sample_run_fills_every_part() {
        let store = sample();
        assert_eq!(store.run_id.as_deref(), Some("20261125T210204Z-5a6b7c8d"));
        assert!(store.run.is_some() && store.end.is_some());
        assert_eq!(store.last_seq, 41);
        let states: Vec<&str> = store
            .steps
            .iter()
            .filter_map(|step| step.record.state.as_deref())
            .collect();
        assert!(!states.contains(&"running"), "{states:?}");
        // One thinking step has words and one is withheld. The task, the note and the gap are not
        // counted.
        assert_eq!((store.steps.len(), step_count(&store)), (21, 17));
    }

    /// The parts are summed once per id until a record counts the whole run.
    #[test]
    fn usage_sums_the_parts_until_the_run_is_counted() {
        let mut store = store(concat!(
            r#"{"seq":1,"type":"usage","id":"u1","scope":"step","in":10,"out":1,"costUsd":0.5}"#,
            "\n",
            r#"{"seq":2,"type":"usage","id":"u2","scope":"step","in":20,"out":2}"#,
            "\n",
            r#"{"seq":3,"type":"usage","id":"u2","scope":"step","in":25}"#,
        ));
        assert_eq!(
            store.usage(),
            Usage {
                tokens_in: Some(35),
                tokens_out: Some(3),
                thinking_tokens: None,
                cost_usd: Some(0.5),
            }
        );
        store.add(StepRecord {
            record: "usage".to_string(),
            id: Some("run".to_string()),
            scope: Some("run".to_string()),
            tokens_in: Some(40),
            ..StepRecord::default()
        });
        assert_eq!(
            store.usage(),
            Usage {
                tokens_in: Some(40),
                ..Usage::default()
            }
        );
    }

    /// The step after the last that fits drops the oldest, and neither the numbers nor the count
    /// of the others move.
    #[test]
    fn the_oldest_step_leaves_a_full_store() {
        let mut store = StepStore::default();
        for seq in 1..=STEPS_KEPT as u64 + 1 {
            store.add(StepRecord {
                seq,
                record: "say".to_string(),
                text: Some("word".to_string()),
                ..StepRecord::default()
            });
        }
        assert_eq!((store.steps.len(), store.dropped), (STEPS_KEPT, 1));
        assert_eq!(store.steps[0].number, 1);
        assert_eq!(step_count(&store), STEPS_KEPT + 1);
    }

    /// No text that could steer the terminal stays in the store, wherever it stands.
    #[test]
    fn hostile_text_is_plain_in_the_store() {
        let mut store = store(
            r#"{"seq":1,"type":"tool","id":"a","title":"rm\u001b[31m\n-rf","why":"\u202eno","output":"a\u001b]0;x\u0007\nb","files":[{"path":"a\u001b[0m\nb","patch":"+\u001b[2Jx"}],"items":[{"text":"\u0007go"}]}"#,
        );
        store.add(
            serde_json::from_str(
                r#"{"seq":2,"at":"\u001b[31mnow","type":"run","scope":"\u001b[31mstep","shares":{"thinking":"\u001b[31mnone","diff":"\u202epatch","cost":"\u0007end"}}"#,
            )
            .expect("a run record"),
        );
        let run = store.run.as_ref().expect("the run");
        let shares = run.shares.as_ref().expect("what it shares");
        assert_eq!(
            (run.at.as_str(), run.scope.as_deref()),
            ("now", Some("step"))
        );
        assert_eq!(
            [&shares.thinking, &shares.diff, &shares.cost],
            ["none", "patch", "end"]
        );
        store.finish(FollowEnd::Failed("bots: \u{1b}[31mbad".to_string()));
        let record = &store.steps[0].record;
        assert_eq!(record.title.as_deref(), Some("rm -rf"));
        assert_eq!(record.why.as_deref(), Some("no"));
        assert_eq!(record.output.as_deref(), Some("a\nb"));
        let file = &record.files.as_ref().expect("one file")[0];
        assert_eq!(
            (file.path.as_str(), file.patch.as_deref()),
            ("a b", Some("+x"))
        );
        assert_eq!(record.items.as_ref().expect("one item")[0].text, "go");
        assert_eq!(
            store.outcome,
            Some(FollowEnd::Failed("bots: bad".to_string()))
        );
    }

    /// The result of a call that already left the store does not come back as a step of its own.
    #[test]
    fn a_late_result_of_a_dropped_call_adds_no_step() {
        let mut store =
            store(r#"{"seq":1,"type":"tool","id":"a","title":"make","state":"running"}"#);
        for seq in 2..=STEPS_KEPT as u64 + 1 {
            store.add(StepRecord {
                seq,
                record: "say".to_string(),
                ..StepRecord::default()
            });
        }
        assert_eq!(store.dropped, 1);
        let count = step_count(&store);
        store.add(StepRecord {
            seq: STEPS_KEPT as u64 + 2,
            record: "tool".to_string(),
            id: Some("a".to_string()),
            state: Some("ok".to_string()),
            ..StepRecord::default()
        });
        assert_eq!((store.dropped, step_count(&store)), (1, count));
        assert_eq!(store.last_seq, STEPS_KEPT as u64 + 2);
    }

    /// Two counts that together pass the largest number stay at it.
    #[test]
    fn usage_of_huge_counts_stays_in_range() {
        let store = store(concat!(
            r#"{"seq":1,"type":"usage","id":"u1","scope":"step","in":1e30}"#,
            "\n",
            r#"{"seq":2,"type":"usage","id":"u2","scope":"step","in":1}"#,
        ));
        assert_eq!(store.usage().tokens_in, Some(u64::MAX));
    }

    /// What the operator folded stays folded when the edit ends another way, and a call they never
    /// touched takes the default of its new state.
    #[test]
    fn the_operators_fold_outlives_the_end_of_an_edit() {
        let edit = |id: &str, state: &str| {
            format!(
                r#"{{"type":"tool","id":"{id}","kind":"edit","state":"{state}","files":[{{"path":"a","change":"update","patch":"+x"}}]}}"#
            )
        };
        let mut store = store(&format!(
            "{}\n{}",
            edit("a", "running"),
            edit("b", "running")
        ));
        let numbers: Vec<u64> = store.steps.iter().map(|step| step.number).collect();
        store.toggle_tool_open("run", numbers[0]);
        assert!(!store.is_tool_open("run", numbers[0]));
        assert!(store.is_tool_open("run", numbers[1]));
        for id in ["a", "b"] {
            let record = serde_json::from_str(&edit(id, "failed")).expect("a record");
            store.add(record);
        }
        assert!(!store.is_tool_open("run", numbers[0]));
        assert!(!store.is_tool_open("run", numbers[1]));
    }
}
