// ───────────────────────────────────────────────────────────────────
// MODULE: Activity Row
// ───────────────────────────────────────────────────────────────────

//! One activity row: the focus mark, the state marker, the name, the age at its right end and the
//! question an open item asks under it.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::EpochMs;
use crate::model::{parse_utc, ActivityRow, ItemState, RunState};
use crate::state::{quiet_for, State};
use crate::style::look::Look;
use crate::text::age::{age, span};
use crate::text::printable;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The word an activity row draws for its state, with an empty one reading as missing.
pub fn state_word(row: &ActivityRow) -> String {
    let raw = row.state.as_str();
    if raw.is_empty() {
        "missing".to_string()
    } else {
        printable(raw)
    }
}

/// How long a working row's run has worked, from its `at`, which the runtime sets to the run's
/// dispatch. A clock behind the runtime's reads no time at all rather than a span that runs the
/// wrong way, and an `at` that does not parse has no age.
pub fn working_age(now: EpochMs, row: &ActivityRow) -> Option<String> {
    parse_utc(&row.at).map(|at| span((now - at).max(0)))
}

/// The time column of an activity row. A working row counts how long its run has worked, so a run
/// that has ground for an hour never reads like one that just began.
pub fn activity_time(state: &State, row: &ActivityRow) -> String {
    match row.state {
        RunState::Working => working_age(state.now, row).unwrap_or_else(|| "?".to_string()),
        RunState::Recurring => match row.schedule.as_deref() {
            Some(schedule) => printable(schedule),
            None => age(state.now, &row.at),
        },
        _ => age(state.now, &row.at),
    }
}

/// The question waiting on this row's bot, taken from the first open item in payload order.
///
/// The inbox read the app already makes on every screen answers it, so the second line costs no read
/// of its own.
pub fn question(state: &State, row: &ActivityRow) -> Option<String> {
    state
        .inbox
        .rows
        .iter()
        .find(|item| item.state == ItemState::Open && item.bot_id == row.bot_id)
        .map(|item| printable(&item.question))
}

/// Why a failed or a stopped row ended, or why a working row's run is in trouble, from a payload
/// that carries it, and what it rests on. A payload with no reason, an older one, leaves the row
/// on its one line.
///
/// The runtime gives a working row a reason only when its run died and the run's executor child
/// still holds the bot, so a reason there means the work on screen is no longer a live run's.
pub fn reason(row: &ActivityRow) -> Option<(String, Option<String>)> {
    if !matches!(
        row.state,
        RunState::Failed | RunState::Stopped | RunState::Working
    ) {
        return None;
    }
    let reason = printable(row.reason.as_deref()?.trim());
    if reason.is_empty() {
        return None;
    }
    let detail = row
        .detail
        .as_deref()
        .map(|detail| printable(detail.trim()))
        .filter(|detail| !detail.is_empty());
    Some((reason, detail))
}

/// What a working row's run is doing, from a payload that carries its progress: the last event it
/// printed and how long ago, then how much it has written, or that it has written nothing yet.
///
/// A row with a reason draws that reason instead, because the progress of a run that died says
/// nothing about the child still holding its bot. A quiet row, which the caller has already judged
/// with `quiet`, leaves the age to the quiet word in front of it, so the line never states one span
/// twice and the last output's instant is read once for the quiet check and once for its age.
pub fn progress(state: &State, look: &Look, row: &ActivityRow, quiet: bool) -> Option<String> {
    if row.state != RunState::Working || reason(row).is_some() {
        return None;
    }
    let progress = row.progress.as_ref()?;
    let Some(at) = progress.last_output_at.as_deref() else {
        return Some("no output yet".to_string());
    };
    let event = progress
        .last_event
        .as_deref()
        .map(|event| printable(event.trim()))
        .filter(|event| !event.is_empty())
        .unwrap_or_else(|| "output".to_string());
    let separator = look.glyph(|glyphs| glyphs.separator);
    let size = bytes(progress.output_bytes);
    if quiet {
        return Some(format!("last {event} {separator} {size}"));
    }
    Some(format!(
        "last {event} {} {separator} {size}",
        age(state.now, at)
    ))
}

/// The word a working row leads its progress with once its run has written nothing for longer
/// than the quiet bound, with how long. A dead run says its reason instead.
pub fn quiet(state: &State, row: &ActivityRow) -> Option<String> {
    if reason(row).is_some() {
        return None;
    }
    quiet_for(state.now, row).map(|still| format!("quiet {}", span(still)))
}

/// A byte count in the largest unit that keeps it at one decimal place or more.
fn bytes(n: u64) -> String {
    const KB: f64 = 1024.0;
    let value = n as f64;
    if value < KB {
        format!("{n} B")
    } else if value < KB * KB {
        format!("{:.1} KB", value / KB)
    } else {
        format!("{:.1} MB", value / (KB * KB))
    }
}

/// Whether a done row's run ended after the run the operator last saw for its bot. Before the
/// first status read sets what was seen, no run counts as news.
pub fn done_unseen(state: &State, row: &ActivityRow) -> bool {
    if row.state != RunState::Done {
        return false;
    }
    let Some(run) = row.run_id.as_deref() else {
        return false;
    };
    state
        .seen_runs
        .iter()
        .find(|(bot, _)| bot == &row.bot_id)
        .is_some_and(|(_, seen)| run > seen.as_str())
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::InboxItem;
    use crate::state::Remote;

    /// The row one case draws, named by its bot.
    fn row(bot: &str, state: RunState) -> ActivityRow {
        ActivityRow {
            bot_id: bot.to_string(),
            identity: format!("skilled-scratch/{bot}"),
            state,
            at: "2026-11-25T21:12:04.000Z".to_string(),
            ..ActivityRow::default()
        }
    }

    /// An inbox item in one state, asked by one bot.
    fn item(bot: &str, question: &str, state: ItemState) -> InboxItem {
        InboxItem {
            bot_id: bot.to_string(),
            question: question.to_string(),
            state,
            ..InboxItem::default()
        }
    }

    /// A state holding the inbox rows one case reads.
    fn with_inbox(items: Vec<InboxItem>) -> State {
        State {
            inbox: Remote {
                rows: items,
                ..Remote::default()
            },
            ..State::default()
        }
    }

    /// The ask under a row is the first open item of its bot in payload order, while an answered
    /// or an expired item waits on nothing and gives the row one line.
    #[test]
    fn the_question_is_the_first_open_item_of_the_rows_bot() {
        let state = with_inbox(vec![
            item("hello", "Is the date fixed?", ItemState::Answered),
            item("hello", "Ship the release?", ItemState::Open),
            item("hello", "Which branch?", ItemState::Open),
            item("digest", "Which channel?", ItemState::Expired),
        ]);
        let asks = row("hello", RunState::NeedsYou);
        assert_eq!(
            question(&state, &asks).as_deref(),
            Some("Ship the release?")
        );
        let quiet = row("digest", RunState::NeedsYou);
        assert_eq!(question(&state, &quiet), None);
    }

    /// A state whose clock stands this many milliseconds after the rows' own `at`.
    fn after_dispatch(ms: EpochMs) -> State {
        State {
            now: parse_utc("2026-11-25T21:12:04.000Z").unwrap_or_default() + ms,
            ..State::default()
        }
    }

    /// A working row's time counts how long its run has worked from its dispatch.
    #[test]
    fn a_working_row_counts_how_long_it_has_worked() {
        let state = after_dispatch(3 * 60_000 + 20_000);
        let live = row("nightly", RunState::Working);
        assert_eq!(activity_time(&state, &live), "3m");
        assert_eq!(activity_time(&after_dispatch(9_000), &live), "9s");
    }

    /// A working row whose `at` does not parse has no age to count, and one dispatched ahead of the
    /// screen's clock reads no time at all rather than a span that runs the wrong way.
    #[test]
    fn a_working_row_with_no_usable_start_reads_no_span() {
        let mut odd = row("nightly", RunState::Working);
        odd.at = "not a time".to_string();
        assert_eq!(activity_time(&after_dispatch(60_000), &odd), "?");
        let live = row("nightly", RunState::Working);
        assert_eq!(activity_time(&after_dispatch(-90_000), &live), "0s");
    }
}
