// ───────────────────────────────────────────────────────────────────
// MODULE: Health
// ───────────────────────────────────────────────────────────────────

//! The health page's data and the rows it draws from the status read: a block for each bot that
//! needs a look, a line for each listener that is not healthy, and a calm line when neither
//! applies. The settings page shares its sheet and keys: how the screen was started and the flag
//! that changes each setting. So does one run's detail: why it ended, when it ran and the steps
//! it left a trace of.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::model::{calm_state_word, parse_utc, RunDetail, RunEntry, StatusRow};
use crate::text::age::{compact_age, short_date};
use crate::text::printable;

use super::{
    bot_mark, bot_name, bots_by_attention, group_of, run_standing, step_count, waiting_items,
    BotMark, Group, PaneState, RunStanding, State, Timelines,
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

/// The line above the rows of an older read, when the newest status read failed.
const STALE_LINE: &str = "The newest status read failed; this is the read before it.";

/// The line above the settings, which says how one changes.
const SETTINGS_LINE: &str = "Set when the screen starts; start it again with a flag to change one.";

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// The health page's scroll, the first row it draws, and whether it shows the settings or one
/// run's detail instead.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Health {
    /// The first row the page draws.
    pub scroll: usize,
    /// The sheet shows the screen's settings rather than what the bots need.
    pub settings: bool,
    /// The rows name the item that holds a bot and the launchd jobs it lost.
    pub ids: bool,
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

/// How the screen was started, which the settings page reads back. Nothing here is stored: a
/// setting changes only when the screen starts again with another flag.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Settings {
    /// The sheet the screen draws in: `dark`, or `mono` without colour.
    pub theme: &'static str,
    /// The screen draws ASCII stand-ins for its glyphs.
    pub ascii: bool,
    /// The screen draws the Nerd Font icons.
    pub nerd_font: bool,
    /// The working mark stands still.
    pub no_motion: bool,
    /// A new waiting question posts a notice or rings the bell.
    pub bell: bool,
    /// A failed run posts a notice too.
    pub bell_failed: bool,
}

/// The screen started with no flag: the dark sheet, Unicode glyphs, no icons, motion and no
/// notices.
impl Default for Settings {
    fn default() -> Self {
        Self {
            theme: "dark",
            ascii: false,
            nerd_font: false,
            no_motion: false,
            bell: false,
            bell_failed: false,
        }
    }
}

/// The ink a field's value draws in, named by meaning rather than colour, so the state layer
/// stays free of the style sheet.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FieldInk {
    /// The primary text ink.
    Primary,
    /// The literal ink, for a path or branch the operator can act on.
    Literal,
    /// A confirmed delivery remains successful even if the run failed.
    Done,
    /// The warning ink, for a delivery that was not confirmed.
    Warning,
    /// The failure ink, for the further lines of a step that failed.
    Failed,
}

/// One row of the health page, before it is wrapped to the panel's width or styled.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum HealthRow {
    /// The blank row between two blocks.
    Gap,
    /// A bot's heading: its mark and the name the screen draws for it, as the bots list does.
    Bot {
        /// The bot's shown name, or the rest of a name too long for one row.
        name: String,
        /// What the mark that leads the row says, absent on a row that carries a long name on.
        mark: Option<BotMark>,
    },
    /// One thing a bot needs, under its heading.
    Detail(String),
    /// The command that repairs the bot, drawn on a row of its own so it copies whole. The screen
    /// never runs it.
    Fix(String),
    /// A listener that is degraded, stopped on a rejected credential, or down.
    Listener(String),
    /// A line about the page as a whole: calm, waiting for a read, or reading an older one.
    Note(String),
    /// One setting's heading: its name and the value the screen started with.
    Setting {
        /// The setting's name.
        name: &'static str,
        /// The value the screen runs with.
        value: String,
    },
    /// A section heading on the run detail sheet, in the secondary bold ink.
    Section(&'static str),
    /// A horizontal rule across the run detail sheet's width.
    Rule,
    /// The diagnosis headline: the mark and the words every place uses for the run, how many steps
    /// it took and why it ended. A failure draws on the error band.
    Diagnosis {
        /// How the run stands.
        standing: RunStanding,
        /// How many steps it took, 0 while that is not known.
        steps: usize,
    },
    /// The consequence under the diagnosis, indented two spaces in the secondary ink on the same
    /// band.
    Consequence(String),
    /// One label-value row: the label muted and padded to the section's column, the value in its
    /// ink.
    Field {
        /// The label, already padded to the section's column.
        label: String,
        /// The value the payload carries.
        value: String,
        /// The ink the value draws in.
        ink: FieldInk,
    },
    /// One step under WHAT HAPPENED: the glyph in its state ink, then the words.
    Step {
        /// Whether the step succeeded.
        ok: bool,
        /// What the step says, in the words the payload carries.
        text: String,
    },
    /// Several label-value pairs on one row, for the run record's facts line; items drop from the
    /// right at narrow widths.
    Facts(Vec<(String, String)>),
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
        let faults = bot_details(row, group, ids);
        if faults.is_empty() && !matches!(group, Group::NeedsYou | Group::Failed) {
            continue;
        }
        rows.push(HealthRow::Gap);
        rows.push(HealthRow::Bot {
            name: printable(&bot_name(state, &row.bot_id)),
            mark: Some(bot_mark(row, group)),
        });
        rows.extend(cause(state, row, group));
        rows.extend(next_run(state, row, group));
        rows.extend(faults);
        said = true;
    }
    let down: Vec<HealthRow> = state
        .status
        .rows
        .listeners
        .iter()
        .filter(|listener| UNHEALTHY_LISTENER_STATES.contains(&listener.state.as_str()))
        .map(|listener| {
            HealthRow::Listener(printable(&format!(
                "listener {}: {} ({})",
                listener.state, listener.channel, listener.identity
            )))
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

/// Why the list puts this bot where it does: how long its oldest question has waited, or when and
/// why its last run failed.
fn cause(state: &State, row: &StatusRow, group: Group) -> Option<HealthRow> {
    let words = match group {
        Group::NeedsYou => {
            let oldest = waiting_items(state)
                .into_iter()
                .filter(|item| item.bot_id == row.bot_id)
                .min_by_key(|item| parse_utc(&item.at));
            match oldest {
                Some(item) => format!(
                    "Waits for your answer, {}",
                    compact_age(state.now, &item.at)
                ),
                // A question the inbox read has not brought yet has no age to name.
                None => "Waits for your answer".to_string(),
            }
        }
        Group::Failed => {
            let run = row.last_run.as_ref()?;
            let stopped = bot_mark(row, group) == BotMark::Stopped;
            let mut words = if stopped { "Stopped" } else { "Failed" }.to_string();
            if let Some(at) = run
                .dispatched_at
                .as_deref()
                .filter(|at| parse_utc(at).is_some())
            {
                match compact_age(state.now, at).as_str() {
                    "now" => words.push_str(" just now"),
                    age => words.push_str(&format!(" {age} ago")),
                }
            }
            // The mark is the operator's own stop, so its reason would only say that again.
            let reason = run.exit_reason.as_deref().filter(|_| !stopped);
            if let Some(reason) = reason.filter(|word| !word.is_empty()) {
                words.push_str(&format!(": {}", reason_in_a_sentence(reason)));
            }
            words
        }
        _ => return None,
    };
    Some(HealthRow::Detail(printable(&words)))
}

/// A reason's headline as it reads after a colon, with no capital in the middle of the line.
fn reason_in_a_sentence(reason: &str) -> String {
    if reason == "postcheck-failed" {
        return "the postcheck failed".to_string();
    }
    let headline = reason_headline(reason);
    let mut chars = headline.chars();
    match chars.next() {
        Some(first) => first.to_lowercase().chain(chars).collect(),
        None => headline,
    }
}

/// When the board says the bot runs next. A bot that waits for an answer is held by its
/// question, so no time is promised for it.
fn next_run(state: &State, row: &StatusRow, group: Group) -> Option<HealthRow> {
    if group == Group::NeedsYou {
        return None;
    }
    let at = state
        .board
        .rows
        .iter()
        .find(|board| board.id == row.bot_id)?
        .next_fire_at
        .as_deref()
        .and_then(parse_utc)
        .filter(|at| *at > state.now)?;
    let when = short_date(state.now, at, state.local_offset).replace("Tomorrow", "tomorrow");
    Some(HealthRow::Detail(format!("Next run {when}")))
}

/// The settings page's rows: a line that says how a setting changes, then each setting with its
/// value and the flag or variable that changes it.
pub fn settings_rows(state: &State) -> Vec<HealthRow> {
    let set = &state.settings;
    let word = |on: bool| if on { "on" } else { "off" }.to_string();
    let editor = state.editor.as_ref().map_or_else(
        || "none".to_string(),
        |command| printable(&command.join(" ")),
    );
    let notices = match (set.bell, set.bell_failed) {
        (_, true) => "questions and failed runs",
        (true, false) => "questions",
        (false, false) => "off",
    };
    let settings: [(&'static str, String, &str); 7] = [
        (
            "theme",
            set.theme.to_string(),
            "--mono or NO_COLOR draws without colour",
        ),
        (
            "mouse",
            word(state.mouse),
            "--no-mouse leaves the mouse to the terminal",
        ),
        (
            "notices",
            notices.to_string(),
            "--bell for waiting questions, --bell-failed for failed runs as well",
        ),
        (
            "motion",
            word(!set.no_motion),
            "--no-motion keeps the working mark still",
        ),
        (
            "icons",
            word(set.nerd_font),
            "--nerd-font draws the Nerd Font icons",
        ),
        (
            "glyphs",
            if set.ascii { "ascii" } else { "unicode" }.to_string(),
            "--ascii draws plain stand-ins",
        ),
        (
            "editor",
            editor,
            "VISUAL or EDITOR names the editor Ctrl+G and e open",
        ),
    ];
    let mut rows = vec![HealthRow::Note(SETTINGS_LINE.to_string())];
    for (name, value, change) in settings {
        rows.push(HealthRow::Gap);
        rows.push(HealthRow::Setting { name, value });
        rows.push(HealthRow::Detail(change.to_string()));
    }
    rows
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

/// How a run stands by its own detail, in the words of every other place, and how many steps it took
/// where its steps were read to the end.
fn diagnosis(state: &State, run: &RunDetail) -> (RunStanding, usize) {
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
    let steps = match Timelines::read_to_end(state, &entry) {
        true => step_count(&state.steps),
        false => 0,
    };
    (run_standing(state, &entry), steps)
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

/// Why a run ended as its record says it: the raw reason and its class, for the Reason field, so
/// the code an operator searches logs for is never replaced by the headline's words.
fn exit_reason(run: &RunDetail) -> String {
    let exit = &run.exit;
    let mut words = if exit.reason.is_empty() {
        "unknown".to_string()
    } else {
        exit.reason.clone()
    };
    if let Some(class) = exit.class.as_deref() {
        words.push_str(&format!(" ({class})"));
    }
    words
}

/// One run's rows, diagnosis first: the outcome and its consequence on the error band, the local
/// changes and delivery the run left, then what happened, where to look and the run record. A read
/// still out or one that failed says so on a note row instead. Every string the payload carries
/// passes through `printable` here, and a line whose data is not held is omitted.
pub fn run_rows(state: &State, read: &RunRead) -> Vec<HealthRow> {
    let Some(run) = read.detail.as_ref() else {
        let note = match read.error.as_deref() {
            Some(error) => format!("The run read failed: {error}"),
            None => format!("Reading run {}.", read.run_id),
        };
        return vec![HealthRow::Note(printable(&note))];
    };
    let failed = exit_failed(run);
    let reason = exit_reason(run);
    let headline = reason_headline(&run.exit.reason);
    let mut rows = vec![HealthRow::Gap];
    // The diagnosis leads: how the run stands and why, then what follows.
    let (standing, steps) = diagnosis(state, run);
    rows.push(HealthRow::Diagnosis { standing, steps });
    if let Some(detail) = run.exit.detail.as_deref() {
        rows.push(HealthRow::Consequence(printable(detail)));
    }
    if let Some(refusal) = run.exit.refusal.as_deref() {
        rows.push(HealthRow::Consequence(printable(&format!(
            "refused {refusal}"
        ))));
    }
    rows.push(HealthRow::Gap);
    // What the run said and left behind: its whole reply, the changes and tree it kept and the
    // delivery it sent. A reply's further lines carry no label, so they stand under its first.
    let mut kept = Vec::new();
    if let Some(answer) = run.answer.as_deref() {
        for (at, line) in answer.lines().enumerate() {
            let label = if at == 0 { "Answer" } else { "" };
            kept.push((label, printable(line), FieldInk::Primary));
        }
    }
    if let Some(tree) = run.worktree.as_ref() {
        if let Some(stat) = tree.diff_stat.as_deref() {
            kept.push(("Local changes kept", printable(stat), FieldInk::Primary));
        }
        kept.push(("Tree", printable(&tree.path), FieldInk::Literal));
        if let Some(branch) = tree.branch.as_deref() {
            kept.push(("Branch", printable(branch), FieldInk::Literal));
        }
    }
    if let Some(delivery) = run.delivery.first() {
        let sent = run.delivery.iter().all(|delivery| delivery.state == "sent");
        let mut value = format!(
            "{} / {}",
            capitalized(&delivery.channel),
            printable(&delivery.target)
        );
        if let Some(evidence) = delivery.evidence.as_deref() {
            value.push_str(&format!(" / {}", printable(evidence)));
        }
        kept.push((
            if sent { "Delivery sent" } else { "Delivery" },
            value,
            if sent {
                FieldInk::Done
            } else {
                FieldInk::Warning
            },
        ));
    }
    let column = kept
        .iter()
        .map(|(label, _, _)| label.len())
        .max()
        .unwrap_or(0);
    let has_kept = !kept.is_empty();
    for (label, value, ink) in kept {
        rows.push(HealthRow::Field {
            label: format!("{label:<column$}   "),
            value,
            ink,
        });
    }
    if has_kept {
        rows.push(HealthRow::Gap);
    }
    rows.push(HealthRow::Rule);
    // What happened: each step the run left a trace of, with its outcome glyph.
    rows.push(HealthRow::Section("WHAT HAPPENED"));
    for (ok, text) in run_steps(run, failed, &headline) {
        rows.push(HealthRow::Step { ok, text });
    }
    rows.push(HealthRow::Gap);
    // Where to look: the reason the run ended and the folder that holds its record.
    rows.push(HealthRow::Section("WHERE TO LOOK"));
    let mut look = Vec::new();
    look.push(("Reason", printable(&reason), FieldInk::Primary));
    if !run.run_folder.is_empty() {
        look.push(("Evidence", printable(&run.run_folder), FieldInk::Literal));
    }
    let column = look
        .iter()
        .map(|(label, _, _)| label.len())
        .max()
        .unwrap_or(0);
    for (label, value, ink) in look {
        rows.push(HealthRow::Field {
            label: format!("{label:<column$}   "),
            value,
            ink,
        });
    }
    rows.push(HealthRow::Gap);
    // The run record: the id, then the facts the payload measured on one line.
    rows.push(HealthRow::Section("RUN RECORD"));
    rows.push(HealthRow::Field {
        label: format!("{:<column$}   ", "ID", column = "Duration".len()),
        value: printable(&run.run_id),
        ink: FieldInk::Primary,
    });
    let mut facts: Vec<(String, String)> = Vec::new();
    if let Some(minutes) = run.duration_minutes {
        facts.push(("Duration".to_string(), format!("{minutes:.1} min")));
    }
    if let Some(cost) = run.cost_usd {
        facts.push(("Cost".to_string(), format!("${cost:.4}")));
    }
    if let Some(since) = run.since_approval.as_ref() {
        let total = since.done + since.failed;
        let value = if total == 0 {
            "no runs yet".to_string()
        } else {
            format!("{} of {total} runs done", since.done)
        };
        facts.push(("Since approval".to_string(), value));
    }
    if !facts.is_empty() {
        rows.push(HealthRow::Facts(facts));
    }
    rows
}

/// A word with its first letter uppercased, for a channel name that starts a value.
fn capitalized(word: &str) -> String {
    let mut chars = word.chars();
    match chars.next() {
        Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
        None => String::new(),
    }
}

/// The steps a run left a trace of, oldest first, each with whether it succeeded: where it started
/// from, any request text an injection rule flagged, each delivery, how it ended and the tree it
/// kept, which the runner keeps after the end. Each reads as one short sentence that fits a row,
/// because the paths, the diff stat and the failure detail already stand in the sheet's own fields.
fn run_steps(run: &RunDetail, failed: bool, headline: &str) -> Vec<(bool, String)> {
    let started = match run.source.as_str() {
        "schedule" => "Started on schedule".to_string(),
        "manual" => "Started manually".to_string(),
        "" => "Started from an unknown source".to_string(),
        source => format!("Started from {source}"),
    };
    let mut steps = vec![(true, printable(&started))];
    for warning in &run.injection_warnings {
        steps.push((
            true,
            printable(&format!(
                "Request text tripped {} ({}), nothing refused",
                warning.rule, warning.severity
            )),
        ));
    }
    for delivery in &run.delivery {
        let sent = delivery.state == "sent";
        let text = match (sent, delivery.evidence.as_deref()) {
            (true, Some(evidence)) => format!("Sent {evidence} to {}", delivery.target),
            (true, None) => format!("Sent to {} on {}", delivery.target, delivery.channel),
            (false, _) => format!("Delivery to {} {}", delivery.target, delivery.state),
        };
        steps.push((sent, printable(&text)));
    }
    if run.no_update {
        steps.push((true, "Sent no update, as the run asked".to_string()));
    }
    steps.push((!failed, printable(headline)));
    if run.worktree.is_some() {
        steps.push((true, "Kept the working tree for inspection".to_string()));
    }
    steps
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
    if !row.reinstall.is_empty() {
        details.push(HealthRow::Detail(printable(&format!(
            "needs reinstall: {}",
            row.reinstall.join(", ")
        ))));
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
        details.push(HealthRow::Detail("to fix it, run:".to_string()));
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

    use crate::model::{BoardRow, KeptTree, LaunchdJob, ListenerRow, StatusLastRun, StatusPayload};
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

    /// The detail rows of the block headed by one bot.
    fn block(rows: &[HealthRow], id: &str) -> Vec<HealthRow> {
        let start = rows
            .iter()
            .position(|row| matches!(row, HealthRow::Bot { name, .. } if name == id))
            .unwrap_or_else(|| panic!("no block for {id}: {rows:?}"));
        rows[start + 1..]
            .iter()
            .take_while(|row| matches!(row, HealthRow::Detail(_) | HealthRow::Fix(_)))
            .cloned()
            .collect()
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
                line("needs reinstall: checkout moved, label changed"),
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
        // One blank row stands over each block, the first one under the page's title.
        assert_eq!(rows.first(), Some(&HealthRow::Gap));
        assert_eq!(rows.iter().filter(|row| **row == HealthRow::Gap).count(), 3);
    }

    /// A bot whose last run failed stands on the page as it does in the list, with when and why,
    /// then the next run. A failure with no time and no reason still says it failed.
    #[test]
    fn health_a_failed_bot_says_when_why_and_what_runs_next() {
        let mut nightly = bot("nightly", "ok");
        nightly.last_run = Some(StatusLastRun {
            dispatched_at: Some("2026-11-25T21:00:00.000Z".to_string()),
            exit_reason: Some("postcheck-failed".to_string()),
            exit_class: Some("author".to_string()),
            ..StatusLastRun::default()
        });
        let mut bare = bot("bare", "ok");
        bare.last_run = Some(StatusLastRun {
            exit_class: Some("hub".to_string()),
            ..StatusLastRun::default()
        });
        let mut state = landed(vec![nightly, bare], Vec::new());
        state.now = parse_utc("2026-11-25T21:04:00.000Z").expect("the instant parses");
        state.board.rows = vec![BoardRow {
            id: "nightly".to_string(),
            next_fire_at: Some("2026-11-26T02:00:00.000Z".to_string()),
            ..BoardRow::default()
        }];
        state.local_offset = |_| 0;
        let rows = health_rows(&state);
        assert_eq!(
            block(&rows, "nightly"),
            vec![
                HealthRow::Detail("Failed 4m ago: the postcheck failed".to_string()),
                HealthRow::Detail("Next run tomorrow 02:00".to_string()),
            ]
        );
        assert_eq!(
            block(&rows, "bare"),
            vec![HealthRow::Detail("Failed".to_string())]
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
                HealthRow::Listener("listener down: telegram (o/r)".to_string()),
                HealthRow::Listener("listener down: email (o/r)".to_string()),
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
                HealthRow::Listener("listener degraded: telegram (o/r)".to_string()),
                HealthRow::Listener("listener credential-rejected: slack (o/r)".to_string()),
                HealthRow::Listener("listener halted: discord (o/r)".to_string()),
                HealthRow::Listener("listener down: signal (o/r)".to_string()),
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
            name: "stuck".to_string(),
            mark: Some(BotMark::Group(Group::Idle)),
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
                    name: "b".to_string(),
                    mark: Some(BotMark::Group(Group::Idle)),
                },
                HealthRow::Detail("Its schedule job failed".to_string()),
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
        let rows = health_rows(&landed(vec![row], vec![down]));
        let text: Vec<String> = rows
            .iter()
            .map(|row| match row {
                HealthRow::Bot { name, .. } => name.clone(),
                HealthRow::Setting { name, value } => format!("{name} {value}"),
                HealthRow::Detail(text)
                | HealthRow::Fix(text)
                | HealthRow::Listener(text)
                | HealthRow::Note(text)
                | HealthRow::Consequence(text) => text.clone(),
                HealthRow::Section(words) => words.to_string(),
                HealthRow::Diagnosis { standing, .. } => standing.words.clone(),
                HealthRow::Field { label, value, .. } => format!("{label} {value}"),
                HealthRow::Step { text, .. } => text.clone(),
                HealthRow::Facts(pairs) => pairs
                    .iter()
                    .map(|(label, value)| format!("{label} {value}"))
                    .collect::<Vec<_>>()
                    .join(" "),
                HealthRow::Gap | HealthRow::Rule => String::new(),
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
        assert!(text.contains(&"x?[31m".to_string()), "{text:?}");
        assert!(
            text.contains(&"bots schedule install x?[2J".to_string()),
            "{text:?}"
        );
        assert!(
            text.contains(&"listener down: tele?gram (o?r)".to_string()),
            "{text:?}"
        );
    }

    /// The sheet is the one place a run's reply is read, so every line of it is kept, and what the
    /// run left behind stands above the steps.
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
        let rows = run_rows(&State::default(), &read);
        let steps = rows
            .iter()
            .position(|row| *row == HealthRow::Section("WHAT HAPPENED"))
            .expect("the sheet names what happened");
        let above: Vec<(&str, &str)> = rows[..steps]
            .iter()
            .filter_map(|row| match row {
                HealthRow::Field { label, value, .. } => Some((label.trim(), value.as_str())),
                _ => None,
            })
            .collect();
        assert_eq!(
            above,
            vec![
                ("Answer", "First line."),
                ("", "Second line."),
                ("", ""),
                ("", "Last line."),
                ("Local changes kept", "2 files changed"),
                ("Tree", "/trees/r1"),
                ("Branch", "bots/r1"),
            ]
        );
    }
}
