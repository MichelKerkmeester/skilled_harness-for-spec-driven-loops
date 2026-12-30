// ───────────────────────────────────────────────────────────────────
// MODULE: Health
// ───────────────────────────────────────────────────────────────────

//! The health page's data and the rows it draws from the status read: a block for each bot that
//! needs a look, a line for each listener that is not healthy, and a calm line when neither
//! applies. The settings page shares its sheet and keys: the display choices the screen runs with,
//! which a start flag or the environment can hold for one start. One run's detail shares its keys and scroll, and draws as a short
//! conversation: what it did, why it ended and what it kept.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::BotId;
use crate::model::{
    calm_state_word, parse_utc, RunDelivery, RunDetail, RunEntry, RunState, StatusRow,
};
use crate::style::metrics::TITLE_ROW_FROM_ROWS;
use crate::text::age::{day_month, elapsed_label, local_clock};
use crate::text::{plain_output, printable};

use super::{
    bot_mark, bot_name, bots_by_attention, group_of, run_length, run_standing, BotMark, Group,
    PaneState, RunStanding, State,
};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The line the page draws when no bot and no listener needs a look.
pub const CALM_LINE: &str = "Every bot is fine.";

/// The listener states that need a look: failing polls, a credential the provider refused, a stop
/// the provider forced for a setting a relaunch cannot fix, or no listener running at all. Any
/// other word, `up` among them, is left off the page.
const UNHEALTHY_LISTENER_STATES: [&str; 4] = ["degraded", "credential-rejected", "halted", "down"];

/// The line the page draws before the first status read lands, when it knows nothing yet.
const WAITING_LINE: &str = "No status read has landed yet.";

/// The line that introduces a bot's repair command.
const FIX_LINE: &str = "to fix it, run:";

/// The line above the rows of an older read, when the newest status read failed.
const STALE_LINE: &str = "The newest status read failed; this is the read before it.";

/// The channel of a record that sent nothing off the host.
const LOCAL_ONLY: &str = "local-only";

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// The health page's scroll, the first row it draws, and whether it shows the settings or one
/// run's detail instead.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Health {
    /// The first row a run's page draws. On the health list it counts the lines of the picked
    /// block above the window, which only a block taller than the room has.
    pub scroll: usize,
    /// The sheet shows the screen's settings rather than what the bots need.
    pub settings: bool,
    /// The rows name the item that holds a bot and the launchd jobs it lost.
    pub ids: bool,
    /// What the pick of the health list stands on, absent while it stands on the first row. It
    /// names the row rather than counting it, because a read reorders the list.
    pub pick: Option<HealthPick>,
    /// The typed search of the settings list.
    pub search: String,
    /// The setting the pick stands on, absent while it stands on the first one listed.
    pub setting_pick: Option<Setting>,
    /// The sheet shows this run's detail rather than what the bots need.
    pub run: Option<RunRead>,
}

/// One run's detail read, held by the sheet that shows it or by the panel's preview for the shown
/// bot's last run, so closing the sheet drops the sheet's read and the preview keeps its own.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct RunRead {
    /// The run the read holds.
    pub run_id: String,
    /// The detail, absent until the read lands.
    pub detail: Option<RunDetail>,
    /// The failure line, absent unless the read failed.
    pub error: Option<String>,
}

/// The display choices the screen runs with, which the settings list reads and changes. The mouse
/// and the editor stand on the state itself, where the rest of the screen reads them.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Settings {
    /// The sheet the screen draws in: `dark`, or `mono` without colour.
    pub theme: &'static str,
    /// The screen draws ASCII stand-ins for its glyphs.
    pub ascii: bool,
    /// The working mark stands still.
    pub no_motion: bool,
    /// A new waiting question posts a notice or rings the bell.
    pub bell: bool,
    /// A failed run posts a notice too.
    pub bell_failed: bool,
    /// The settings something outside the file decided for this start.
    pub locks: Locks,
}

/// The screen started with no flag: the dark sheet, Unicode glyphs, no icons, motion and no
/// notices.
impl Default for Settings {
    fn default() -> Self {
        Self {
            theme: "dark",
            ascii: false,
            no_motion: false,
            bell: false,
            bell_failed: false,
            locks: Locks::default(),
        }
    }
}

/// For each setting that can change, what decided it for this start: a flag, a variable or the
/// terminal. A setting so decided does not change on screen and never reaches the file.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Locks {
    /// What decided the colours.
    pub theme: Option<&'static str>,
    /// What decided the mouse.
    pub mouse: Option<&'static str>,
    /// What decided the notices.
    pub notices: Option<&'static str>,
    /// What decided the motion.
    pub motion: Option<&'static str>,
    /// What decided the glyphs.
    pub glyphs: Option<&'static str>,
}

/// One row of the settings list.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Setting {
    Theme,
    Mouse,
    Notices,
    Motion,
    Glyphs,
    Editor,
}

impl Setting {
    /// Every setting, in the order the list draws them.
    pub const ALL: [Setting; 6] = [
        Self::Theme,
        Self::Mouse,
        Self::Notices,
        Self::Motion,
        Self::Glyphs,
        Self::Editor,
    ];

    /// The name the row draws, which the search reads.
    pub fn name(self) -> &'static str {
        match self {
            Self::Theme => "Theme",
            Self::Mouse => "Mouse",
            Self::Notices => "Notices",
            Self::Motion => "Motion",
            Self::Glyphs => "Glyphs",
            Self::Editor => "Editor",
        }
    }
}

/// One setting as the list draws it.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SettingRow {
    /// The setting the row stands for.
    pub setting: Setting,
    /// The value in effect.
    pub value: String,
    /// What the line under the list says while the row is picked.
    pub explain: String,
}

/// What the pick of the health list can stand on.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum HealthPick {
    /// A bot, by its id, whose page `Enter` opens.
    Bot(String),
    /// A listener line, by its place among them. It has no page.
    Listener(usize),
}

/// The ink a field's value draws in, named by meaning rather than colour, so the state layer
/// stays free of the style sheet.
/// What stands before a row of a run's page.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum PageLead {
    /// A block's dot in the colour of how that part of the run went.
    Dot(RunState),
    /// The corner of the detail under a block.
    Corner,
    /// The bullet of a list item.
    Bullet,
    /// The star of the line that closes the run.
    Star { failed: bool },
    /// No mark, the words in the text column.
    Text,
    /// A wrapped line, its words under those of the line it carries on.
    Under(usize),
}

impl PageLead {
    /// The column the words of the row start on.
    pub fn column(&self) -> usize {
        match self {
            Self::Dot(_) | Self::Star { .. } | Self::Text => 3,
            Self::Corner | Self::Bullet => 5,
            Self::Under(column) => *column,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PageInk {
    Plain,
    Bold,
    Dim,
    Path,
    Failed,
}

/// One row of the health page, before it is wrapped to the panel's width or styled.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum HealthRow {
    /// The blank row between two blocks.
    Gap,
    /// A bot's row: its mark and the name the screen draws for it, as the bots list does.
    Bot {
        /// The bot's id.
        bot_id: String,
        /// The bot's shown name, or the rest of a name too long for one row.
        name: String,
        /// What the mark that leads the row says, absent on a row that carries a long name on.
        mark: Option<BotMark>,
        /// The setup fault the row says of itself. Absent for a bot whose standing is the news,
        /// which the row words as the bots list does.
        said: Option<String>,
    },
    /// One more thing a bot needs, under its row.
    Detail(String),
    /// The command that repairs the bot, drawn on a row of its own so it copies whole. The screen
    /// never runs it.
    Fix(String),
    /// A listener that is degraded, stopped on a rejected credential, or down.
    Listener {
        /// The line, or the rest of one too long for one row.
        text: String,
        /// Its place among the listener lines.
        nth: usize,
    },
    /// A line about the page as a whole: calm, waiting for a read, or reading an older one.
    Note(String),
    /// A section heading on the run detail sheet, in the secondary bold ink.
    /// One row of a run's page, in the columns the conversation uses: what leads it and its words,
    /// each part in its own ink.
    Page {
        lead: PageLead,
        parts: Vec<(String, PageInk)>,
    },
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The health page's rows from the status read, in the bots column's attention order.
///
/// The page lists the bots the list shows under `Needs you` and `Failed`, so the two never
/// disagree, and any other bot only for a setup fault. Every string the payload carries passes
/// through `printable` here, once, before any cell holds it.
pub fn health_rows(state: &State) -> Vec<HealthRow> {
    health_rows_with(state, state.health.as_ref().is_some_and(|open| open.ids))
}

/// The same rows, with `ids` naming the item that holds a bot and the launchd jobs it lost. Ids
/// are noise until something has to be looked up, so they are off unless asked for.
fn health_rows_with(state: &State, ids: bool) -> Vec<HealthRow> {
    let mut rows: Vec<HealthRow> = Vec::new();
    match state.status.pane_state() {
        PaneState::Loading => return vec![HealthRow::Note(WAITING_LINE.to_string())],
        PaneState::Error => {
            let error = state.status.error.as_deref().unwrap_or_default();
            return vec![HealthRow::Note(printable(&format!(
                "The status read failed: {error}"
            )))];
        }
        PaneState::Stale => rows.push(HealthRow::Note(STALE_LINE.to_string())),
        PaneState::Empty | PaneState::Rows => {}
    }
    let mut said = false;
    for row in bots_by_attention(state) {
        let group = group_of(state, row);
        let mut faults = bot_details(row, group, ids);
        let standing = matches!(group, Group::NeedsYou | Group::Failed);
        if faults.is_empty() && !standing {
            continue;
        }
        if !said {
            rows.push(HealthRow::Gap);
        }
        // A bot with no standing to report leads with its first fault instead. The line that
        // introduces a command stays under the row, where the command follows it.
        let own = match faults.first() {
            Some(HealthRow::Detail(text)) if !standing && text != FIX_LINE => Some(text.clone()),
            _ => None,
        };
        if own.is_some() {
            faults.remove(0);
        }
        rows.push(HealthRow::Bot {
            bot_id: row.bot_id.clone(),
            name: printable(&bot_name(state, &row.bot_id)),
            mark: Some(bot_mark(row, group)),
            said: own,
        });
        rows.extend(faults);
        said = true;
    }
    let down: Vec<HealthRow> = state
        .status
        .rows
        .listeners
        .iter()
        .filter(|listener| UNHEALTHY_LISTENER_STATES.contains(&listener.state.as_str()))
        .enumerate()
        .map(|(nth, listener)| {
            let mut text = format!("listener {}: {}", listener.state, listener.channel);
            if ids {
                text.push_str(&format!(" ({})", listener.identity));
            }
            HealthRow::Listener {
                text: printable(&text),
                nth,
            }
        })
        .collect();
    if !down.is_empty() {
        rows.push(HealthRow::Gap);
        rows.extend(down);
        said = true;
    }
    if !said {
        rows.push(HealthRow::Gap);
        rows.push(HealthRow::Note(CALM_LINE.to_string()));
    }
    rows
}

/// What the pick stands on when it is on this row, read from the rows themselves so a wrapped row
/// and every row under a bot name the same bot. A blank row and a note name nothing.
pub fn health_target(rows: &[HealthRow], index: usize) -> Option<HealthPick> {
    match rows.get(index)? {
        HealthRow::Listener { nth, .. } => Some(HealthPick::Listener(*nth)),
        HealthRow::Bot { .. } | HealthRow::Detail(_) | HealthRow::Fix(_) => {
            rows[..=index].iter().rev().find_map(|row| match row {
                HealthRow::Bot { bot_id, .. } => Some(HealthPick::Bot(bot_id.clone())),
                _ => None,
            })
        }
        _ => None,
    }
}

/// The places the pick of the health list can stand, top to bottom: one for each bot listed and
/// one for each listener line, so their count is the list's count of problems.
pub fn health_stops(state: &State) -> Vec<HealthPick> {
    let rows = health_rows(state);
    let mut stops: Vec<HealthPick> = Vec::new();
    for at in 0..rows.len() {
        if let Some(stop) = health_target(&rows, at) {
            if stops.last() != Some(&stop) {
                stops.push(stop);
            }
        }
    }
    stops
}

/// Where the pick of the health list stands: where it was put while that is still listed, else
/// the first place.
pub fn picked_health(state: &State) -> Option<HealthPick> {
    let mut stops = health_stops(state);
    let held = state.health.as_ref().and_then(|open| open.pick.as_ref());
    let at = stops
        .iter()
        .position(|stop| Some(stop) == held)
        .unwrap_or(0);
    (at < stops.len()).then(|| stops.swap_remove(at))
}

/// The settings the typed search leaves, each with its value in effect.
pub fn settings_rows(state: &State) -> Vec<SettingRow> {
    let search = state.health.as_ref().map_or("", |open| &open.search);
    Setting::ALL
        .into_iter()
        .filter(|setting| super::search_matches(setting.name(), search))
        .map(|setting| setting_row(state, setting))
        .collect()
}

/// The setting the pick stands on: where it was put while the search still lists it, else the
/// first one listed, and none while the search matches nothing.
pub fn picked_setting(state: &State) -> Option<Setting> {
    let rows = settings_rows(state);
    let held = state.health.as_ref().and_then(|open| open.setting_pick);
    rows.iter()
        .find(|row| Some(row.setting) == held)
        .or_else(|| rows.first())
        .map(|row| row.setting)
}

fn setting_row(state: &State, setting: Setting) -> SettingRow {
    let set = &state.settings;
    let word = |on: bool| if on { "on" } else { "off" }.to_string();
    let (value, lock, explain) = match setting {
        Setting::Theme => (
            set.theme.to_string(),
            set.locks.theme,
            "Colours of the screen: dark or mono",
        ),
        Setting::Mouse => (
            word(state.mouse),
            set.locks.mouse,
            "The screen takes clicks and the wheel: on or off",
        ),
        Setting::Notices => (
            match (set.bell, set.bell_failed) {
                (_, true) => "questions and failed runs",
                (true, false) => "questions",
                (false, false) => "off",
            }
            .to_string(),
            set.locks.notices,
            "Notices: off, questions or questions and failed runs",
        ),
        Setting::Motion => (
            word(!set.no_motion),
            set.locks.motion,
            "The working mark moves: on or off",
        ),
        Setting::Glyphs => (
            if set.ascii { "ascii" } else { "unicode" }.to_string(),
            set.locks.glyphs,
            "Characters the screen draws its marks with: unicode or ascii",
        ),
        Setting::Editor => (
            state.editor.as_ref().map_or_else(
                || "none".to_string(),
                |command| printable(&command.join(" ")),
            ),
            None,
            "Set by VISUAL or EDITOR before the screen starts",
        ),
    };
    SettingRow {
        setting,
        value,
        explain: lock.map_or_else(
            || explain.to_string(),
            |source| format!("{source} wins this start"),
        ),
    }
}

/// Moves a setting on to its next value and reports whether it changed. One held for this start
/// and the editor stay as they are. The loop sees the new value, acts on it and saves it.
pub fn change_setting(state: &mut State, setting: Setting) -> bool {
    let locks = state.settings.locks;
    let set = &mut state.settings;
    match setting {
        Setting::Theme if locks.theme.is_none() => {
            set.theme = if set.theme == "dark" { "mono" } else { "dark" };
        }
        Setting::Mouse if locks.mouse.is_none() => {
            state.mouse = !state.mouse;
            // A press or a selection held while capture goes off would never see its release.
            state.press = None;
            state.selection = None;
            state.pointer = None;
            state.hover = None;
            state.armed = None;
        }
        Setting::Notices if locks.notices.is_none() => {
            (set.bell, set.bell_failed) = match (set.bell, set.bell_failed) {
                (false, false) => (true, false),
                (true, false) => (true, true),
                _ => (false, false),
            };
        }
        Setting::Motion if locks.motion.is_none() => set.no_motion = !set.no_motion,
        Setting::Glyphs if locks.glyphs.is_none() => set.ascii = !set.ascii,
        _ => return false,
    }
    true
}

/// Whether a run's exit reads as a failure: a class the screen counts as failed, or an operator
/// stop that was not a wait for a decision.
pub(super) fn exit_failed(run: &RunDetail) -> bool {
    match run.exit.class.as_deref() {
        Some("author" | "environment" | "hub" | "budget") => true,
        Some("operator") => run.exit.reason != "awaiting-decision",
        _ => false,
    }
}

/// How a run stands by its own detail, in the words of every other place.
fn diagnosis(state: &State, run: &RunDetail) -> RunStanding {
    let reason = run.exit.reason.as_str();
    let refused = run.exit.refusal.is_some() && run.exit.class.is_none();
    let word = match reason {
        "awaiting-decision" | "stopped-by-operator" => "stopped",
        _ if exit_failed(run) => "failed",
        // A refusal without a class is a stop and no fault.
        _ if refused => "stopped",
        _ => "done",
    };
    let entry = RunEntry {
        at: run.dispatched_at.clone(),
        run_id: Some(run.run_id.clone()),
        state: word.to_string(),
        duration_ms: run
            .duration_minutes
            .map(|minutes| (minutes * 60_000.0).round() as u64),
        reason: Some(reason.to_string()),
        ..RunEntry::default()
    };
    run_standing(state, &entry)
}

/// The bot whose message box takes what is typed on a run's page: the run's own bot, or the shown
/// one while the read is still out. Absent off a run's page, where that bot has no conversation
/// and where the shown bot's box is held, since nothing can be typed there.
pub fn run_input_bot(state: &State) -> Option<BotId> {
    let read = state.health.as_ref()?.run.as_ref()?;
    let bot = read
        .detail
        .as_ref()
        .map(|run| run.bot_id.as_str())
        .filter(|bot| !bot.is_empty())
        .map(|bot| BotId(bot.to_string()))
        .or_else(|| state.chat_view.bot.clone())?;
    let held = state.chat_view.bot.as_ref() == Some(&bot) && super::chat_held(state).is_some();
    (!held && super::chat_bots(state).contains(&bot)).then_some(bot)
}

/// Whether the open run failed and a line can be written that asks its bot why.
pub fn sheet_asks_why(state: &State) -> bool {
    let detail = state.health.as_ref().and_then(|open| open.run.as_ref());
    let detail = detail.and_then(|read| read.detail.as_ref());
    detail.is_some_and(|run| diagnosis(state, run).state == RunState::Failed)
        && run_input_bot(state).is_some()
        && super::failed_draft(state).is_some()
}

/// A run record keeps only a raw reason code, so the headline reads a few plain words for each
/// code the runner writes. A code the table does not know reads as itself, which is still true.
/// Every surface that tells a person why a run ended reads it, so one code has one wording.
pub fn reason_headline(reason: &str) -> String {
    let words = match reason {
        "" | "unknown" => "Ended without a record of why",
        "converged" => "Finished",
        "awaiting-decision" => "Waiting for your answer",
        "provider-unavailable" => "Provider unavailable",
        "executor-unavailable" => "Executor unavailable",
        "executor-command-invalid" => "Executor command invalid",
        "read-only-unconfined" => "Read-only run could not be confined",
        "seatbelt-nested" => "Sandbox already nested",
        "seatbelt-unavailable" => "Sandbox unavailable",
        "recursion-guard"
        | "recursion-guard-lineage"
        | "recursion-guard-stack"
        | "recursion-guard-ancestry"
        | "recursion-guard-env"
        | "recursion-guard-lockfile" => "Stopped a bot calling itself",
        "vibe-run-unfinished" => "Executor run did not finish",
        "maxDurationReached" | "timeout" => "Ran out of time",
        "crash" => "Executor crashed",
        "missing_output" => "Executor wrote no output",
        "invalid_output" => "Executor output unreadable",
        "model_mismatch" => "Wrong model answered",
        "dispatch_receipt_write_failed" => "Dispatch receipt not written",
        "stalled" => "Stopped writing output",
        "stopped-by-operator" => "Stopped by you",
        "stuck-repeating-error" => "Stuck on a repeating error",
        "output-capped" => "Output limit reached",
        "action-kind-invalid" => "Action kind invalid",
        "decision-marker-empty" => "Question was empty",
        "args-invalid" => "Arguments invalid",
        "postcheck-failed" => "Postcheck failed",
        "result-event-unrecorded" => "Result not recorded",
        "runner-error" => "Runner error",
        "runner-killed" => "Runner was stopped",
        "lease-fenced" => "Another run took over",
        "cost-capped" => "Spend cap reached",
        "gateway-unavailable" => "Credential gateway unavailable",
        "egress-unavailable" => "Network guard unavailable",
        other => return other.to_string(),
    };
    words.to_string()
}

/// One run as a short conversation: how it started and what it said, each delivery, the check or
/// reason that ended it, what it kept, the line that closes it and its id. A read still out or one
/// that failed says so instead. Every string the payload carries passes through `printable` here,
/// and a row whose fact is not held is omitted.
pub fn run_rows(state: &State, read: &RunRead) -> Vec<HealthRow> {
    let row = |lead: PageLead, parts: Vec<(String, PageInk)>| HealthRow::Page { lead, parts };
    let line = |lead: PageLead, words: &str, ink: PageInk| row(lead, vec![(printable(words), ink)]);
    let Some(run) = read.detail.as_ref() else {
        let note = match read.error.as_deref() {
            Some(error) => format!("The run read failed: {error}"),
            None => format!("Reading run {}.", read.run_id),
        };
        return vec![line(PageLead::Text, &note, PageInk::Dim)];
    };
    let exit = &run.exit;
    let standing = diagnosis(state, run);
    let failed = standing.state == RunState::Failed;
    // A record with no end may be a run still going, so nothing may say that it ended.
    let open_ended = exit.reason.is_empty() && exit.class.is_none() && exit.refusal.is_none();
    let working = open_ended
        && super::live::working_run(state)
            .is_some_and(|shown| shown.run_id.as_deref() == Some(run.run_id.as_str()));
    let head = |dot: RunState, name: &str, rest: &str| {
        let mut parts = vec![(printable(name), PageInk::Bold)];
        if !rest.is_empty() {
            parts.push((printable(&format!(" {rest}")), PageInk::Plain));
        }
        row(PageLead::Dot(dot), parts)
    };

    let started = match run.source.as_str() {
        "schedule" => "on schedule".to_string(),
        "manual" => "by hand".to_string(),
        "" => "from an unknown source".to_string(),
        source => format!("from {source}"),
    };
    let mut rows = vec![head(RunState::Done, "Start", &started)];
    // A tall window leaves the top row blank, and a short one needs it for the words.
    if state.size.rows > TITLE_ROW_FROM_ROWS {
        rows.insert(0, HealthRow::Gap);
    }
    for warning in &run.injection_warnings {
        let words = format!(
            "Request text tripped {} ({}), nothing refused",
            warning.rule, warning.severity
        );
        rows.push(line(PageLead::Corner, &words, PageInk::Dim));
    }
    if let Some(answer) = run.answer.as_deref() {
        rows.push(HealthRow::Gap);
        for text in plain_output(answer).lines() {
            rows.push(line(PageLead::Text, text, PageInk::Plain));
        }
    }
    for delivery in &run.delivery {
        // A run with nothing to send records one local entry, which is no delivery.
        if delivery.channel == LOCAL_ONLY && delivery.target == "local" {
            continue;
        }
        // Only a settled state is drawn as done or failed. Any other has the dot of the unknown.
        let unsettled = RunState::Unknown(String::new());
        let (dot, ink, words) = match delivery.state.as_str() {
            "delivered" => (RunState::Done, PageInk::Dim, "Delivery sent"),
            "failed" => (RunState::Failed, PageInk::Failed, "Delivery failed"),
            "queued" => (unsettled, PageInk::Dim, "Delivery waiting to be sent"),
            "claimed" => (unsettled, PageInk::Dim, "Delivery started, not confirmed"),
            "attempted" => (
                unsettled,
                PageInk::Dim,
                "Delivery tried, arrival not confirmed",
            ),
            "unknown" => (
                unsettled,
                PageInk::Dim,
                "Delivery may or may not have gone out",
            ),
            "not-attempted" => (unsettled, PageInk::Dim, "Delivery not sent"),
            _ => (unsettled, PageInk::Dim, "Delivery state not known"),
        };
        let mut said = words.to_string();
        if let Some(evidence) = delivery.evidence.as_deref() {
            said.push_str(&format!(" \u{b7} {evidence}"));
        }
        rows.push(HealthRow::Gap);
        rows.push(head(dot, "Send", &delivery_place(delivery)));
        rows.push(line(PageLead::Corner, &said, ink));
    }
    if run.no_update {
        rows.push(HealthRow::Gap);
        rows.push(head(RunState::Done, "Send", "no update, as the run asked"));
    }

    // A clean end needs no block of its own: the closing line says it.
    let plain_end = matches!(
        exit.reason.as_str(),
        "" | "converged" | "completed" | "awaiting-decision" | "stopped-by-operator"
    );
    if !working && (failed || exit.refusal.is_some() || !plain_end) {
        let checked = exit.reason == "postcheck-failed";
        let name = match checked {
            true => "Check after the run".to_string(),
            false => reason_headline(&exit.reason),
        };
        let dot = match failed {
            true => RunState::Failed,
            false => RunState::Stopped,
        };
        rows.push(HealthRow::Gap);
        rows.push(head(dot, &name, ""));
        // The raw code stays beside the plain words, since it is what an operator searches logs for.
        let code =
            Some(exit.reason.as_str()).filter(|code| !checked && !code.is_empty() && *code != name);
        let facts: Vec<&str> = exit.class.as_deref().into_iter().chain(code).collect();
        if failed || !facts.is_empty() {
            let (word, ink) = match standing.state {
                RunState::Failed => ("Failed", PageInk::Failed),
                RunState::Done => ("Done", PageInk::Dim),
                _ => ("Stopped", PageInk::Dim),
            };
            let mut parts = vec![(word.to_string(), ink)];
            for fact in facts {
                parts.push((printable(&format!(" \u{b7} {fact}")), PageInk::Dim));
            }
            rows.push(row(PageLead::Corner, parts));
        }
    }
    let said = if failed {
        PageInk::Failed
    } else {
        PageInk::Dim
    };
    let refused = exit
        .refusal
        .as_deref()
        .map(|refusal| format!("refused {refusal}"));
    for (at, words) in exit.detail.clone().into_iter().chain(refused).enumerate() {
        if at == 0 {
            rows.push(HealthRow::Gap);
        }
        rows.push(line(PageLead::Text, &words, said));
    }

    let mut kept: Vec<(&str, String, PageInk)> = Vec::new();
    if let Some(tree) = run.worktree.as_ref() {
        if let Some(stat) = tree.diff_stat.as_deref() {
            kept.push(("Kept:", plain_counts(stat), PageInk::Plain));
        }
        kept.push(("Folder:", tree.path.clone(), PageInk::Path));
        if let Some(branch) = tree.branch.as_deref() {
            kept.push(("Branch:", branch.to_string(), PageInk::Path));
        }
    }
    if !run.run_folder.is_empty() {
        kept.push(("Record:", run.run_folder.clone(), PageInk::Path));
    }
    if !kept.is_empty() {
        rows.push(HealthRow::Gap);
    }
    for (label, value, ink) in kept {
        let parts = vec![
            (format!("{label} "), PageInk::Bold),
            (printable(&value), ink),
        ];
        rows.push(row(PageLead::Bullet, parts));
    }

    rows.push(HealthRow::Gap);
    if working {
        rows.push(line(
            PageLead::Text,
            "This run is still working.",
            PageInk::Dim,
        ));
    } else if open_ended {
        rows.push(line(
            PageLead::Text,
            "No end is recorded for this run.",
            PageInk::Dim,
        ));
    } else {
        rows.push(run_closing(state, run, &standing));
    }
    rows.push(HealthRow::Gap);
    rows.push(line(
        PageLead::Text,
        &format!("Run {}", run.run_id),
        PageInk::Dim,
    ));
    rows
}

/// The line that closes a run's page: how it ended and after how long, then when it began and how
/// the runs since its approval went, each left out where it is not held.
fn run_closing(state: &State, run: &RunDetail, standing: &RunStanding) -> HealthRow {
    // The record's own measure keeps its seconds up to the hour.
    let took = run.duration_minutes.map(|minutes| {
        let ms = (minutes * 60_000.0).round() as u64;
        match ms < 3_600_000 {
            true => elapsed_label(i64::try_from(ms).unwrap_or(i64::MAX)),
            false => run_length(ms),
        }
    });
    let took = took.or_else(|| standing.took.clone());
    let timed = |words: &str, join: &str| match &took {
        Some(took) => format!("{words}{join}{took}"),
        None => words.to_string(),
    };
    let words = match standing.state {
        RunState::Done if took.is_none() => "Run ended".to_string(),
        RunState::Done => timed("Run took", " "),
        RunState::Failed => timed("Run failed", " after "),
        RunState::Stopped => timed("Run stopped", " after "),
        _ => format!("Run {}", standing.words),
    };
    let began = parse_utc(&run.dispatched_at).map(|at| {
        format!(
            "{} {}",
            day_month(state.now, at, state.local_offset),
            local_clock(&run.dispatched_at, state.local_offset)
        )
    });
    let approved = run
        .since_approval
        .as_ref()
        .map(|since| match since.done + since.failed {
            0 => "no runs yet since approval".to_string(),
            1 => format!("{} of 1 run done since approval", since.done),
            total => format!("{} of {total} runs done since approval", since.done),
        });
    let failed = standing.state == RunState::Failed;
    let ink = if failed {
        PageInk::Failed
    } else {
        PageInk::Dim
    };
    let mut parts = vec![(printable(&words), ink)];
    let facts: Vec<String> = began.into_iter().chain(approved).collect();
    if !facts.is_empty() {
        let facts = format!(" ({})", facts.join(" \u{b7} "));
        parts.push((facts, PageInk::Dim));
    }
    HealthRow::Page {
        lead: PageLead::Star { failed },
        parts,
    }
}

/// A `git diff --shortstat` line in plain words.
fn plain_counts(stat: &str) -> String {
    stat.trim()
        .replace("insertions(+)", "lines added")
        .replace("insertion(+)", "line added")
        .replace("insertions", "lines added")
        .replace("insertion", "line added")
        .replace("deletions(-)", "lines removed")
        .replace("deletion(-)", "line removed")
        .replace("deletions", "lines removed")
        .replace("deletion", "line removed")
}

/// Where a delivery went, the channel named once. A target opens on its channel as a prefix, and
/// one that stayed on the host keeps the name of what it asked for.
fn delivery_place(delivery: &RunDelivery) -> String {
    let (channel, target) = (&delivery.channel, &delivery.target);
    if channel == LOCAL_ONLY || target == channel {
        return capitalized(target);
    }
    let place = target
        .strip_prefix(&format!("{channel}:"))
        .unwrap_or(target);
    format!("{} / {place}", capitalized(channel))
}

/// A word with its first letter uppercased, for a channel name that starts a value.
fn capitalized(word: &str) -> String {
    let mut chars = word.chars();
    match chars.next() {
        Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
        None => String::new(),
    }
}

/// The setup faults of one bot, in the order an operator would act on them: the state, the path,
/// the reinstall and its fix, then the schedule. The fix command is always drawn whole.
fn bot_details(row: &StatusRow, group: Group, ids: bool) -> Vec<HealthRow> {
    let mut details: Vec<HealthRow> = Vec::new();
    let path = row.path.as_deref().unwrap_or_default();
    match row.path_state.as_deref() {
        Some("missing") => details.push(HealthRow::Detail(printable(&format!(
            "path missing: {path}"
        )))),
        Some("unreadable") => details.push(HealthRow::Detail(printable(&format!(
            "path unreadable: {path}"
        )))),
        _ => {}
    }
    if let Some(previous) = row.previous_path.as_deref() {
        details.push(HealthRow::Detail(printable(&format!(
            "moved from {previous} to {path}"
        ))));
    }
    // The schedule needs a reinstall: the reasons the read gives follow on the same line, and
    // none are invented when it gives none.
    if !row.reinstall.is_empty() || row.state == "needs-reinstall" {
        let words = match row.reinstall.is_empty() {
            true => "Its schedule needs a reinstall".to_string(),
            false => format!(
                "Its schedule needs a reinstall: {}",
                row.reinstall.join(", ")
            ),
        };
        details.push(HealthRow::Detail(printable(&words)));
    }
    // A pause or a switch is the operator's own choice, so neither is a fault. Any other word
    // that is not calm is named only when no line above already says what is wrong.
    let word = row.state.as_str();
    if details.is_empty() && !calm_state_word(word) && !matches!(word, "paused" | "disabled") {
        let said = match word {
            "launchd-failed" => "Its schedule job failed".to_string(),
            "run-folder-gone" => "The folder of its last run is gone".to_string(),
            "spend-paused" => "Paused by the spend limit".to_string(),
            "needs-reinstall" => "Its schedule needs a reinstall".to_string(),
            "unknown" => "Its state could not be read".to_string(),
            other => format!("State: {other}"),
        };
        details.push(HealthRow::Detail(printable(&said)));
    }
    if let Some(fix) = row.fix.as_deref() {
        details.push(HealthRow::Detail(FIX_LINE.to_string()));
        details.push(HealthRow::Fix(printable(fix)));
    }
    // A bot under `Needs you` already says what holds it.
    if let Some(holder) = row.held_by.as_deref() {
        if ids {
            details.push(HealthRow::Detail(printable(&format!("held by {holder}"))));
        } else if group != Group::NeedsYou {
            details.push(HealthRow::Detail("Held by an open question".to_string()));
        }
    }
    let lost: Vec<&str> = row
        .launchd
        .iter()
        .filter(|job| job.presence == "not-loaded")
        .map(|job| job.label.as_str())
        .collect();
    if !lost.is_empty() {
        details.push(HealthRow::Detail("Schedule is not loaded".to_string()));
        if ids {
            details.extend(
                lost.into_iter()
                    .map(|label| HealthRow::Detail(printable(&format!("job {label}")))),
            );
        }
    }
    details
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::{KeptTree, LaunchdJob, ListenerRow, StatusLastRun, StatusPayload};
    use crate::state::Remote;

    /// A code the runner writes reads in plain words, and a code the table has never seen reads
    /// as itself rather than as a guess.
    #[test]
    fn a_raw_reason_reads_in_plain_words_or_as_itself() {
        assert_eq!(reason_headline("postcheck-failed"), "Postcheck failed");
        assert_eq!(reason_headline("timeout"), "Ran out of time");
        assert_eq!(reason_headline("brand-new-reason"), "brand-new-reason");
    }

    /// A bot row in the given state, with nothing else to say.
    fn bot(id: &str, word: &str) -> StatusRow {
        StatusRow {
            kind: "bot".to_string(),
            bot_id: id.to_string(),
            state: word.to_string(),
            flags: vec![word.to_string()],
            path: Some(format!("/code/{id}")),
            path_state: Some("present".to_string()),
            ..StatusRow::default()
        }
    }

    /// A state whose status read landed with these rows and listeners.
    fn landed(rows: Vec<StatusRow>, listeners: Vec<ListenerRow>) -> State {
        State {
            status: Remote {
                rows: StatusPayload {
                    rows,
                    listeners,
                    ..StatusPayload::default()
                },
                last_ok_at: Some(1),
                ..Remote::default()
            },
            ..State::default()
        }
    }

    /// A listener of one channel in one state.
    fn listener(channel: &str, word: &str) -> ListenerRow {
        ListenerRow {
            identity: "o/r".to_string(),
            channel: channel.to_string(),
            state: word.to_string(),
            since: None,
        }
    }

    /// The page with nothing to look at.
    fn calm() -> Vec<HealthRow> {
        vec![HealthRow::Gap, HealthRow::Note(CALM_LINE.to_string())]
    }

    /// What one bot's block says: the fault its own row leads with, then the rows under it.
    fn block(rows: &[HealthRow], id: &str) -> Vec<HealthRow> {
        let start = rows
            .iter()
            .position(|row| matches!(row, HealthRow::Bot { name, .. } if name == id))
            .unwrap_or_else(|| panic!("no block for {id}: {rows:?}"));
        let own = match &rows[start] {
            HealthRow::Bot { said, .. } => said.clone().map(HealthRow::Detail),
            _ => None,
        };
        let under = rows[start + 1..]
            .iter()
            .take_while(|row| matches!(row, HealthRow::Detail(_) | HealthRow::Fix(_)))
            .cloned();
        own.into_iter().chain(under).collect()
    }

    /// One listener line at its place.
    fn down(nth: usize, text: &str) -> HealthRow {
        HealthRow::Listener {
            text: text.to_string(),
            nth,
        }
    }

    /// A bot that needs a reinstall after its checkout moved gets every fault in its block, the
    /// fix on a row of its own, and the ids of a holder and of a lost job stay off until asked
    /// for. A bot with nothing to say gets no block.
    #[test]
    fn health_each_bot_with_a_fault_gets_its_block() {
        let mut moved = bot("mover", "needs-reinstall");
        moved.flags = vec!["missing".to_string(), "needs-reinstall".to_string()];
        moved.path = Some("/new/place".to_string());
        moved.path_state = Some("missing".to_string());
        moved.previous_path = Some("/old/place".to_string());
        moved.reinstall = vec!["checkout moved".to_string(), "label changed".to_string()];
        moved.fix = Some("bots schedule install mover".to_string());
        let mut held = bot("waiter", "held");
        held.held_by = Some("20261125T210504Z-3f9d2b11".to_string());
        let mut unloaded = bot("sleeper", "ok");
        unloaded.launchd = vec![LaunchdJob {
            label: "com.skilled.bots.sleeper.0".to_string(),
            presence: "not-loaded".to_string(),
            state: "not loaded".to_string(),
        }];
        let state = landed(
            vec![
                moved,
                held,
                unloaded,
                bot("calm", "ok"),
                bot("resting", "paused"),
            ],
            vec![listener("telegram", "up")],
        );
        let rows = health_rows(&state);
        let line = |text: &str| HealthRow::Detail(text.to_string());
        assert_eq!(
            block(&rows, "mover"),
            vec![
                line("path missing: /new/place"),
                line("moved from /old/place to /new/place"),
                line("Its schedule needs a reinstall: checkout moved, label changed"),
                line("to fix it, run:"),
                HealthRow::Fix("bots schedule install mover".to_string()),
            ]
        );
        assert_eq!(
            block(&rows, "waiter"),
            vec![line("Held by an open question")]
        );
        assert_eq!(
            block(&rows, "sleeper"),
            vec![line("Schedule is not loaded")]
        );
        let named = health_rows_with(&state, true);
        assert_eq!(
            block(&named, "waiter"),
            vec![line("held by 20261125T210504Z-3f9d2b11")]
        );
        assert_eq!(
            block(&named, "sleeper"),
            vec![
                line("Schedule is not loaded"),
                line("job com.skilled.bots.sleeper.0"),
            ]
        );
        for quiet in ["calm", "resting"] {
            assert!(
                !rows
                    .iter()
                    .any(|row| matches!(row, HealthRow::Bot { name, .. } if name == quiet)),
                "{rows:?}"
            );
        }
        assert!(!rows.contains(&HealthRow::Note(CALM_LINE.to_string())));
        // The bots stand together under one blank row.
        assert_eq!(rows.first(), Some(&HealthRow::Gap));
        assert_eq!(rows.iter().filter(|row| **row == HealthRow::Gap).count(), 1);
        assert_eq!(health_stops(&state).len(), 3);
    }

    /// A schedule that needs a reinstall says so even when the read gives no reason, and says it
    /// beside another fault rather than losing it under that fault's words.
    #[test]
    fn health_a_reinstall_without_a_reason_is_still_named() {
        let line = |text: &str| HealthRow::Detail(text.to_string());
        // No reason given and no other fault: the row carries the words alone.
        let state = landed(vec![bot("mover", "needs-reinstall")], Vec::new());
        assert_eq!(
            block(&health_rows(&state), "mover"),
            vec![line("Its schedule needs a reinstall")]
        );
        // No reason given beside another fault: both faults are named.
        let mut moved = bot("mover", "needs-reinstall");
        moved.path_state = Some("missing".to_string());
        let state = landed(vec![moved], Vec::new());
        assert_eq!(
            block(&health_rows(&state), "mover"),
            vec![
                line("path missing: /code/mover"),
                line("Its schedule needs a reinstall"),
            ]
        );
    }

    /// A bot whose standing is the news says nothing of its own here, so its row is worded as the
    /// bots list words it, and it counts as a problem with no fault under it.
    #[test]
    fn health_a_failed_bot_leaves_its_row_to_the_list_words() {
        let mut nightly = bot("nightly", "ok");
        nightly.last_run = Some(StatusLastRun {
            exit_reason: Some("postcheck-failed".to_string()),
            exit_class: Some("author".to_string()),
            ..StatusLastRun::default()
        });
        let state = landed(vec![nightly], Vec::new());
        assert_eq!(
            health_rows(&state),
            vec![
                HealthRow::Gap,
                HealthRow::Bot {
                    bot_id: "nightly".to_string(),
                    name: "nightly".to_string(),
                    mark: Some(BotMark::Group(Group::Failed)),
                    said: None,
                },
            ]
        );
    }

    /// The pick stands on each bot and each listener line, a row under a bot names that bot, and a
    /// held pick that is no longer listed falls back to the first place.
    #[test]
    fn the_health_pick_stands_on_bots_and_listener_lines() {
        let mut stale = bot("mover", "needs-reinstall");
        stale.fix = Some("bots schedule install mover".to_string());
        let mut state = landed(
            vec![stale],
            vec![listener("telegram", "down"), listener("email", "down")],
        );
        state.health = Some(Health::default());
        let mover = HealthPick::Bot("mover".to_string());
        assert_eq!(
            health_stops(&state),
            vec![
                mover.clone(),
                HealthPick::Listener(0),
                HealthPick::Listener(1)
            ]
        );
        let rows = health_rows(&state);
        let fix = rows
            .iter()
            .position(|row| matches!(row, HealthRow::Fix(_)))
            .expect("the command is listed");
        assert_eq!(health_target(&rows, fix), Some(mover.clone()));
        assert_eq!(health_target(&rows, 0), None);
        assert_eq!(picked_health(&state), Some(mover.clone()));
        let pick = |state: &mut State, pick| state.health.as_mut().expect("open").pick = Some(pick);
        pick(&mut state, HealthPick::Listener(1));
        assert_eq!(picked_health(&state), Some(HealthPick::Listener(1)));
        pick(&mut state, HealthPick::Bot("gone".to_string()));
        assert_eq!(picked_health(&state), Some(mover));
        assert_eq!(picked_health(&landed(Vec::new(), Vec::new())), None);
    }

    /// The list holds six settings with their values, the search narrows it by name, and a
    /// search that matches nothing leaves no pick.
    #[test]
    fn the_settings_list_reads_values_and_narrows_by_search() {
        let mut state = State {
            mouse: true,
            health: Some(Health {
                settings: true,
                ..Health::default()
            }),
            ..State::default()
        };
        let values: Vec<String> = settings_rows(&state)
            .iter()
            .map(|row| format!("{} {}", row.setting.name(), row.value))
            .collect();
        assert_eq!(
            values,
            [
                "Theme dark",
                "Mouse on",
                "Notices off",
                "Motion on",
                "Glyphs unicode",
                "Editor none"
            ]
        );
        let search = |state: &mut State, words: &str| {
            state.health.as_mut().expect("open").search = words.to_string();
        };
        search(&mut state, "mO");
        assert_eq!(picked_setting(&state), Some(Setting::Mouse));
        assert_eq!(settings_rows(&state).len(), 2);
        search(&mut state, "nothing here");
        assert_eq!(picked_setting(&state), None);
    }

    /// Each setting cycles through its values, the editor never changes, and a setting held for
    /// this start says what holds it and stays.
    #[test]
    fn a_setting_cycles_its_values_unless_something_holds_it() {
        let mut state = State {
            mouse: true,
            press: Some((1, 1)),
            ..State::default()
        };
        let value = |state: &State, setting| setting_row(state, setting).value;
        for (setting, values) in [
            (Setting::Theme, &["mono", "dark"][..]),
            (Setting::Mouse, &["off", "on"]),
            (
                Setting::Notices,
                &["questions", "questions and failed runs", "off"],
            ),
            (Setting::Motion, &["off", "on"]),
            (Setting::Glyphs, &["ascii", "unicode"]),
        ] {
            for wanted in values {
                assert!(change_setting(&mut state, setting), "{setting:?}");
                assert_eq!(value(&state, setting), *wanted);
            }
        }
        assert_eq!(state.press, None, "a held press goes with the capture");
        assert!(!change_setting(&mut state, Setting::Editor));
        state.settings.locks = Locks {
            theme: Some("--mono"),
            mouse: Some("--no-mouse"),
            notices: Some("--bell"),
            motion: Some("BOTS_NO_MOTION"),
            glyphs: Some("--ascii"),
        };
        let held = state.settings;
        for setting in Setting::ALL {
            assert!(!change_setting(&mut state, setting), "{setting:?}");
        }
        assert_eq!(state.settings, held);
        assert!(state.mouse);
        assert_eq!(
            setting_row(&state, Setting::Motion).explain,
            "BOTS_NO_MOTION wins this start"
        );
    }

    /// Each listener that is down gets a line of its own, after the bots; with nothing down and
    /// every bot `ok` the page reads its calm line alone.
    #[test]
    fn health_down_listeners_get_a_line_and_a_quiet_read_is_calm() {
        let state = landed(
            vec![bot("calm", "ok")],
            vec![
                listener("telegram", "down"),
                listener("slack", "up"),
                listener("email", "down"),
            ],
        );
        assert_eq!(
            health_rows(&state),
            vec![
                HealthRow::Gap,
                down(0, "listener down: telegram"),
                down(1, "listener down: email"),
            ]
        );
        let quiet = landed(vec![bot("calm", "ok")], vec![listener("telegram", "up")]);
        assert_eq!(health_rows(&quiet), calm());
    }

    /// A degraded listener, one stopped on a rejected credential and one the provider halted each
    /// get a line naming its state, beside a down one, while an `up` listener and a word the page does not know get none.
    #[test]
    fn health_degraded_and_credential_rejected_listeners_are_named() {
        let state = landed(
            vec![bot("calm", "ok")],
            vec![
                listener("telegram", "degraded"),
                listener("slack", "credential-rejected"),
                listener("discord", "halted"),
                listener("signal", "down"),
                listener("whatsapp", "up"),
                listener("ntfy", "unheard-of"),
            ],
        );
        assert_eq!(
            health_rows(&state),
            vec![
                HealthRow::Gap,
                down(0, "listener degraded: telegram"),
                down(1, "listener credential-rejected: slack"),
                down(2, "listener halted: discord"),
                down(3, "listener down: signal"),
            ]
        );
    }

    /// Each state word the bots column reads as calm leaves the page calm when the bot has nothing
    /// else to say, so a fresh world of bots that never ran reads the calm line alone.
    #[test]
    fn health_the_calm_words_of_the_bots_column_leave_the_page_calm() {
        let state = landed(
            vec![
                bot("fresh", "never-run"),
                bot("done", "completed"),
                bot("paused", "held"),
                bot("calm", "ok"),
            ],
            vec![listener("telegram", "up")],
        );
        assert_eq!(health_rows(&state), calm());
    }

    /// Before a read lands the page says so rather than calling the bots calm, a failed first read
    /// names its failure, and a failed later read keeps the older rows under a line that says so.
    #[test]
    fn health_no_read_a_failed_read_and_an_older_read_each_say_so() {
        assert_eq!(
            health_rows(&State::default()),
            vec![HealthRow::Note(WAITING_LINE.to_string())]
        );
        let mut failed = State::default();
        failed.status.error = Some("bots: exit 1".to_string());
        assert_eq!(
            health_rows(&failed),
            vec![HealthRow::Note(
                "The status read failed: bots: exit 1".to_string()
            )]
        );
        let mut older = landed(vec![bot("stuck", "launchd-failed")], Vec::new());
        older.status.error = Some("bots: exit 1".to_string());
        let rows = health_rows(&older);
        assert_eq!(rows.first(), Some(&HealthRow::Note(STALE_LINE.to_string())));
        assert!(rows.contains(&HealthRow::Bot {
            bot_id: "stuck".to_string(),
            name: "stuck".to_string(),
            mark: Some(BotMark::Group(Group::Idle)),
            said: Some("Its schedule job failed".to_string()),
        }));
    }

    /// A row from an older payload carries no detail field, so the page names only the bots whose
    /// state word is not calm, each with its word alone.
    #[test]
    fn health_an_older_payload_names_only_its_state_words() {
        let older = |id: &str, word: &str| StatusRow {
            kind: "bot".to_string(),
            bot_id: id.to_string(),
            state: word.to_string(),
            ..StatusRow::default()
        };
        let state = landed(
            vec![
                older("a", "ok"),
                older("b", "launchd-failed"),
                older("c", "never-run"),
            ],
            Vec::new(),
        );
        assert_eq!(
            health_rows(&state),
            vec![
                HealthRow::Gap,
                HealthRow::Bot {
                    bot_id: "b".to_string(),
                    name: "b".to_string(),
                    mark: Some(BotMark::Group(Group::Idle)),
                    said: Some("Its schedule job failed".to_string()),
                },
            ]
        );
    }

    /// A path, a reason, a holder, a fix, a job label, a state word and a listener carrying an
    /// escape or a direction override each draw a question mark in its place.
    #[test]
    fn health_payload_text_passes_through_printable() {
        let mut row = bot("x\u{1b}[31m", "held\u{7}");
        row.path = Some("/tmp/\u{1b}]0;evil\u{7}".to_string());
        row.path_state = Some("missing".to_string());
        row.reinstall = vec!["moved\u{202e}".to_string()];
        row.fix = Some("bots schedule install x\u{1b}[2J".to_string());
        row.held_by = Some("i\u{1b}1".to_string());
        row.launchd = vec![LaunchdJob {
            label: "l\u{1b}".to_string(),
            presence: "not-loaded".to_string(),
            state: String::new(),
        }];
        let mut down = listener("tele\u{1b}gram", "down");
        down.identity = "o\u{2066}r".to_string();
        let state = landed(vec![row], vec![down]);
        let rows = health_rows_with(&state, true);
        let text: Vec<String> = rows
            .iter()
            .map(|row| match row {
                HealthRow::Bot { name, said, .. } => {
                    format!("{name}{}", said.as_deref().unwrap_or_default())
                }
                HealthRow::Detail(text)
                | HealthRow::Fix(text)
                | HealthRow::Listener { text, .. }
                | HealthRow::Note(text) => text.clone(),
                HealthRow::Page { parts, .. } => {
                    parts.iter().map(|(text, _)| text.as_str()).collect()
                }
                HealthRow::Gap => String::new(),
            })
            .collect();
        for line in &text {
            assert!(
                !line
                    .chars()
                    .any(|c| c.is_control() || matches!(c, '\u{202e}' | '\u{2066}')),
                "{line:?}"
            );
        }
        assert!(
            text.iter().any(|line| line.starts_with("x?[31m")),
            "{text:?}"
        );
        assert!(
            text.contains(&"bots schedule install x?[2J".to_string()),
            "{text:?}"
        );
        assert!(
            text.contains(&"listener down: tele?gram (o?r)".to_string()),
            "{text:?}"
        );
    }

    /// A record with no end may belong to a run still at work, so its page claims no end.
    #[test]
    fn a_record_without_an_end_claims_none() {
        let read = RunRead {
            run_id: "r1".to_string(),
            detail: Some(RunDetail {
                run_id: "r1".to_string(),
                ..RunDetail::default()
            }),
            error: None,
        };
        let rows = format!("{:?}", run_rows(&State::default(), &read));
        assert!(rows.contains("No end is recorded for this run."), "{rows}");
        assert!(!rows.contains("Run ended"), "{rows}");
    }

    /// The run page is the one place a run's reply is read, so every line of it is kept, and what
    /// the run left behind stands under it.
    #[test]
    fn a_run_keeps_its_whole_answer() {
        let read = RunRead {
            run_id: "r1".to_string(),
            detail: Some(RunDetail {
                answer: Some("First line.\nSecond line.\n\nLast line.".to_string()),
                worktree: Some(KeptTree {
                    path: "/trees/r1".to_string(),
                    branch: Some("bots/r1".to_string()),
                    kept_reason: None,
                    diff_stat: Some("2 files changed".to_string()),
                }),
                ..RunDetail::default()
            }),
            error: None,
        };
        let text: Vec<String> = run_rows(&State::default(), &read)
            .iter()
            .filter_map(|row| match row {
                HealthRow::Page { parts, .. } => {
                    Some(parts.iter().map(|(text, _)| text.as_str()).collect())
                }
                _ => None,
            })
            .collect();
        assert_eq!(
            text[1..8],
            [
                "First line.",
                "Second line.",
                "",
                "Last line.",
                "Kept: 2 files changed",
                "Folder: /trees/r1",
                "Branch: bots/r1",
            ]
        );
    }

    /// A delivery reads by what was written for it: only a delivered one is done, only a failed
    /// one is red, the channel is named once and a run with nothing to send draws no row.
    #[test]
    fn a_delivery_reads_by_its_written_state() {
        let page = |channel: &str, target: &str, state: &str| {
            let read = RunRead {
                run_id: "r1".to_string(),
                detail: Some(RunDetail {
                    delivery: vec![RunDelivery {
                        channel: channel.to_string(),
                        target: target.to_string(),
                        state: state.to_string(),
                        evidence: Some("receipt".to_string()),
                    }],
                    ..RunDetail::default()
                }),
                error: None,
            };
            run_rows(&State::default(), &read)
        };
        let send = |state: &str| {
            let rows = page("telegram", "telegram:ops", state);
            let at = rows
                .iter()
                .position(|row| format!("{row:?}").contains("Send"))
                .expect("the send row");
            (rows[at].clone(), rows[at + 1].clone())
        };
        let text = |row: &HealthRow| match row {
            HealthRow::Page { parts, .. } => parts.iter().map(|(text, _)| text.as_str()).collect(),
            _ => String::new(),
        };
        let dot = |row: &HealthRow| match row {
            HealthRow::Page {
                lead: PageLead::Dot(state),
                ..
            } => state.clone(),
            other => panic!("no dot: {other:?}"),
        };
        for (state, words, mark) in [
            ("delivered", "Delivery sent", RunState::Done),
            ("failed", "Delivery failed", RunState::Failed),
            (
                "queued",
                "Delivery waiting to be sent",
                RunState::Unknown(String::new()),
            ),
            (
                "claimed",
                "Delivery started, not confirmed",
                RunState::Unknown(String::new()),
            ),
            (
                "attempted",
                "Delivery tried, arrival not confirmed",
                RunState::Unknown(String::new()),
            ),
            (
                "unknown",
                "Delivery may or may not have gone out",
                RunState::Unknown(String::new()),
            ),
            (
                "not-attempted",
                "Delivery not sent",
                RunState::Unknown(String::new()),
            ),
        ] {
            let (head, said) = send(state);
            let head_text: String = text(&head);
            assert_eq!(head_text, "Send Telegram / ops");
            assert_eq!(dot(&head), mark, "{state}");
            let said_text: String = text(&said);
            assert_eq!(said_text, format!("{words} \u{b7} receipt"));
        }
        let none = format!("{:?}", page("local-only", "local", "not-attempted"));
        assert!(!none.contains("Send"), "{none}");
        let kept = format!("{:?}", page("local-only", "desktop", "not-attempted"));
        assert!(kept.contains("\" Desktop\""), "{kept}");
    }

    /// A reply reads as printed output does, so a tab is room and no question mark.
    #[test]
    fn a_tab_in_the_reply_is_room() {
        let read = RunRead {
            run_id: "r1".to_string(),
            detail: Some(RunDetail {
                answer: Some("a\tb\r\n\u{1b}[1mc\u{1b}[0m".to_string()),
                ..RunDetail::default()
            }),
            error: None,
        };
        let rows = format!("{:?}", run_rows(&State::default(), &read));
        assert!(rows.contains("\"a    b\""), "{rows}");
        assert!(rows.contains("\"c\""), "{rows}");
        assert!(!rows.contains('?'), "{rows}");
    }
}
