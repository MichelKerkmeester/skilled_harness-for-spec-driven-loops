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

use crate::model::{calm_state_word, RunDetail, StatusRow};
use crate::text::printable;

use super::{bot_name, bots_by_attention, PaneState, State};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The line the page draws when no bot and no listener needs a look.
pub const CALM_LINE: &str = "Nothing needs a look.";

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
    /// A bot's heading: the name the screen draws for it and its state word.
    Bot {
        /// The bot's shown name.
        name: String,
        /// The bot's state word, empty when the read names none.
        state: String,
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
    /// The diagnosis headline: the failed or done glyph and word in the state ink bold, four
    /// spaces, then the reason in the primary ink. A failure draws on the error band.
    Diagnosis {
        /// Whether the run ended cleanly.
        ok: bool,
        /// The reason or summary the payload carries.
        reason: String,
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
/// A bot gets a block when its state word is not one the bots column reads as calm, or when it
/// carries a detail whatever its word, so a held bot names
/// its holder and a bot whose launchd job is not loaded says so even while its state reads `ok`.
/// Every string the payload carries passes through `printable` here, once, before any cell holds
/// it.
pub fn health_rows(state: &State) -> Vec<HealthRow> {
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
        let details = bot_details(row);
        let word = row.state.as_str();
        if details.is_empty() && calm_state_word(word) {
            continue;
        }
        if !rows.is_empty() {
            rows.push(HealthRow::Gap);
        }
        rows.push(HealthRow::Bot {
            name: printable(&bot_name(state, &row.bot_id)),
            state: printable(word),
        });
        rows.extend(details);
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
        if !rows.is_empty() {
            rows.push(HealthRow::Gap);
        }
        rows.extend(down);
        said = true;
    }
    if !said {
        rows.push(HealthRow::Note(CALM_LINE.to_string()));
    }
    rows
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
fn exit_failed(run: &RunDetail) -> bool {
    match run.exit.class.as_deref() {
        Some("author" | "environment" | "hub" | "budget") => true,
        Some("operator") => run.exit.reason != "awaiting-decision",
        _ => false,
    }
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
pub fn run_rows(_state: &State, read: &RunRead) -> Vec<HealthRow> {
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
    // The diagnosis leads: the outcome word and the reason in plain words, then what follows.
    rows.push(HealthRow::Diagnosis {
        ok: !failed,
        reason: printable(&headline),
    });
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

/// What one bot row says beyond its state word, in the order an operator would act on it: the
/// other states that apply, the path, the reinstall and its fix, the holder, then the jobs launchd
/// does not hold.
fn bot_details(row: &StatusRow) -> Vec<HealthRow> {
    let mut details: Vec<HealthRow> = Vec::new();
    // The flags list the shown state word too, and `ok` says nothing, so only the others are named.
    let others: Vec<&str> = row
        .flags
        .iter()
        .map(String::as_str)
        .filter(|flag| *flag != row.state && *flag != "ok")
        .collect();
    if !others.is_empty() {
        details.push(HealthRow::Detail(printable(&format!(
            "also {}",
            others.join(", ")
        ))));
    }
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
    if let Some(fix) = row.fix.as_deref() {
        details.push(HealthRow::Detail("to fix it, run:".to_string()));
        details.push(HealthRow::Fix(printable(fix)));
    }
    if let Some(holder) = row.held_by.as_deref() {
        details.push(HealthRow::Detail(printable(&format!("held by {holder}"))));
    }
    for job in row
        .launchd
        .iter()
        .filter(|job| job.presence == "not-loaded")
    {
        details.push(HealthRow::Detail(printable(&format!(
            "launchd job not loaded: {}",
            job.label
        ))));
    }
    details
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::{KeptTree, LaunchdJob, ListenerRow, StatusPayload};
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

    /// A bot that needs a reinstall after its checkout moved gets every detail in its block, the
    /// fix on a row of its own; a held bot names its holder; a job launchd does not hold is named
    /// under an `ok` bot; and a bot with nothing to say gets no block.
    #[test]
    fn health_each_bot_with_something_to_say_gets_its_block() {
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
            vec![moved, held, unloaded, bot("calm", "ok")],
            vec![listener("telegram", "up")],
        );
        let rows = health_rows(&state);
        assert_eq!(
            block(&rows, "mover"),
            vec![
                HealthRow::Detail("also missing".to_string()),
                HealthRow::Detail("path missing: /new/place".to_string()),
                HealthRow::Detail("moved from /old/place to /new/place".to_string()),
                HealthRow::Detail("needs reinstall: checkout moved, label changed".to_string()),
                HealthRow::Detail("to fix it, run:".to_string()),
                HealthRow::Fix("bots schedule install mover".to_string()),
            ]
        );
        assert_eq!(
            block(&rows, "waiter"),
            vec![HealthRow::Detail(
                "held by 20261125T210504Z-3f9d2b11".to_string()
            )]
        );
        assert_eq!(
            block(&rows, "sleeper"),
            vec![HealthRow::Detail(
                "launchd job not loaded: com.skilled.bots.sleeper.0".to_string()
            )]
        );
        assert!(
            !rows
                .iter()
                .any(|row| matches!(row, HealthRow::Bot { name, .. } if name == "calm")),
            "{rows:?}"
        );
        assert!(!rows.contains(&HealthRow::Note(CALM_LINE.to_string())));
        // One blank row stands between two blocks and none opens the page.
        assert_ne!(rows.first(), Some(&HealthRow::Gap));
        assert_eq!(rows.iter().filter(|row| **row == HealthRow::Gap).count(), 2);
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
                HealthRow::Listener("listener down: telegram (o/r)".to_string()),
                HealthRow::Listener("listener down: email (o/r)".to_string()),
            ]
        );
        let quiet = landed(vec![bot("calm", "ok")], vec![listener("telegram", "up")]);
        assert_eq!(
            health_rows(&quiet),
            vec![HealthRow::Note(CALM_LINE.to_string())]
        );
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
                HealthRow::Listener("listener degraded: telegram (o/r)".to_string()),
                HealthRow::Listener("listener credential-rejected: slack (o/r)".to_string()),
                HealthRow::Listener("listener halted: discord (o/r)".to_string()),
                HealthRow::Listener("listener down: signal (o/r)".to_string()),
            ]
        );
    }

    /// Each state word the bots column reads as calm leaves the page calm when the bot has nothing
    /// else to say, so a fresh world of bots that never ran reads the calm line alone; a held bot
    /// that names its holder still gets its block.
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
        assert_eq!(
            health_rows(&state),
            vec![HealthRow::Note(CALM_LINE.to_string())]
        );
        let mut held = bot("waiter", "held");
        held.held_by = Some("20261125T210504Z-3f9d2b11".to_string());
        let rows = health_rows(&landed(vec![held, bot("fresh", "never-run")], Vec::new()));
        assert_eq!(
            rows,
            vec![
                HealthRow::Bot {
                    name: "waiter".to_string(),
                    state: "held".to_string(),
                },
                HealthRow::Detail("held by 20261125T210504Z-3f9d2b11".to_string()),
            ]
        );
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
            state: "launchd-failed".to_string(),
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
            vec![HealthRow::Bot {
                name: "b".to_string(),
                state: "launchd-failed".to_string(),
            }]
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
                HealthRow::Bot { name, state } => format!("{name} {state}"),
                HealthRow::Setting { name, value } => format!("{name} {value}"),
                HealthRow::Detail(text)
                | HealthRow::Fix(text)
                | HealthRow::Listener(text)
                | HealthRow::Note(text)
                | HealthRow::Consequence(text) => text.clone(),
                HealthRow::Section(words) => words.to_string(),
                HealthRow::Diagnosis { reason, .. } => reason.clone(),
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
        assert!(text.contains(&"x?[31m held?".to_string()), "{text:?}");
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
