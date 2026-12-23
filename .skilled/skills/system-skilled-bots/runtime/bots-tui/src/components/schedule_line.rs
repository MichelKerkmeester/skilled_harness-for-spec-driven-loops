// ───────────────────────────────────────────────────────────────────
// MODULE: Schedule Line
// ───────────────────────────────────────────────────────────────────

//! The first line of a bot's page: what starts the bot and when it runs next, and the muted line
//! under it that names a source the page could not read.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::clip_spans;

use crate::model::{parse_utc, ScheduleEntry};
use crate::state::{State, Unread};
use crate::style::look::Look;
use crate::text::age::short_date;
use crate::text::printable;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The schedule in words: the summary the read carries, `Scheduled` when only a next fire is
/// known, and `On demand` for a bot that runs only when asked.
fn schedule_summary(schedule: &ScheduleEntry) -> String {
    let summary = schedule
        .summary
        .as_deref()
        .map(|summary| printable(summary.trim()))
        .filter(|summary| !summary.is_empty());
    match summary {
        Some(summary) => summary,
        None if schedule.next_fire_at.is_some() => "Scheduled".to_string(),
        None => "On demand".to_string(),
    }
}

/// The next fire in the operator's own clock: the clock alone on the same day, the date with it
/// on another, or a question mark when the read carries a time that does not parse. Absent when
/// no next fire is known.
fn next_when(state: &State, schedule: &ScheduleEntry) -> Option<String> {
    let at = schedule.next_fire_at.as_deref()?;
    Some(match parse_utc(at) {
        Some(at) => short_date(state.now, at, state.local_offset),
        None => "?".to_string(),
    })
}

/// The label of the permissions, the widest one of the lines above the talk.
const PERMISSIONS: &str = "Permissions";

/// The label of a line above the talk, and the blanks up to its value. Where the permissions have a
/// line too, both values stand in one column.
fn label_cells(label: &str, permissions: bool) -> String {
    let width = match permissions {
        true => PERMISSIONS.len(),
        false => label.len(),
    };
    format!("{label:<width$}   ")
}

/// The line that says how many permissions of the bot stand.
pub fn permissions_line(look: &Look, active: usize, width: usize) -> Line<'static> {
    clip_spans(
        vec![
            Span::styled(
                label_cells(PERMISSIONS, true),
                look.role(|roles| roles.row_meta),
            ),
            Span::styled(
                format!("{active} active"),
                look.role(|roles| roles.footer_key_secondary),
            ),
        ],
        width,
        look.glyph(|glyphs| glyphs.ellipsis),
    )
}

/// The schedule line: `Schedule`, the schedule in words and, when a next fire is known, `Next` and
/// its time. At the right edge it says that the bot asks no questions and until when, and that the
/// page shows the last good read after a failed one. No key stands here: the keys that edit and
/// pause a bot are the bots list's. Next gives way first where the line is too narrow, then the
/// right side, so the schedule itself is the last thing the line loses.
pub fn schedule_line(
    state: &State,
    look: &Look,
    schedule: &ScheduleEntry,
    stale: bool,
    width: usize,
) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let label = look.role(|roles| roles.row_meta);
    let words = look.role(|roles| roles.footer_key_secondary);
    let permissions = crate::layout::chat::chat_permissions(state).is_some();
    let left_plain = vec![
        Span::styled(label_cells("Schedule", permissions), label),
        Span::styled(schedule_summary(schedule), words),
    ];
    let mut left_next = left_plain.clone();
    if let Some(when) = next_when(state, schedule) {
        left_next.push(Span::raw("   "));
        left_next.push(Span::styled("Next", label));
        left_next.push(Span::raw(" "));
        left_next.push(Span::styled(when, words));
    }
    let mut flag = Vec::new();
    // A live bypass names its end in the reader's zone, so the operator sees until when the bot
    // acts without asking.
    let bypass = state
        .chat_view
        .bot
        .as_ref()
        .and_then(|bot| crate::state::bypass_until(state, &bot.0));
    if let Some(until) = bypass {
        flag.push(Span::styled(
            "NO QUESTIONS",
            look.role(|roles| roles.flag_bypass),
        ));
        flag.push(Span::styled(
            format!(
                " until {}",
                crate::text::age::short_date(state.now, until, state.local_offset)
            ),
            label,
        ));
    }
    if stale {
        if !flag.is_empty() {
            flag.push(Span::raw("   "));
        }
        flag.push(Span::styled("stale", look.role(|roles| roles.flag_stale)));
    }
    // A right part that is empty draws the left alone, so a line with nothing to say there
    // still keeps Next while it fits.
    let aligned = |left: Vec<Span<'static>>, right: Vec<Span<'static>>| -> Option<Line<'static>> {
        match right.is_empty() {
            true => {
                let used: usize = left
                    .iter()
                    .map(|span| UnicodeWidthStr::width(span.content.as_ref()))
                    .sum();
                (used <= width).then(|| Line::from(left))
            }
            false => right_aligned(left, right, width),
        }
    };
    if let Some(line) = aligned(left_next.clone(), flag.clone()) {
        return line;
    }
    if let Some(line) = aligned(left_plain.clone(), flag) {
        return line;
    }
    clip_spans(left_plain, width, ellipsis)
}

/// The left spans, then blanks, then the right spans ending on the line's last column, or nothing
/// when the right part is empty or the two would come within four columns of each other.
pub(crate) fn right_aligned(
    left: Vec<Span<'static>>,
    right: Vec<Span<'static>>,
    width: usize,
) -> Option<Line<'static>> {
    let measure = |spans: &[Span<'static>]| -> usize {
        spans
            .iter()
            .map(|span| UnicodeWidthStr::width(span.content.as_ref()))
            .sum()
    };
    let (left_width, right_width) = (measure(&left), measure(&right));
    if right_width == 0 || left_width + 4 + right_width > width {
        return None;
    }
    let mut spans = left;
    spans.push(Span::raw(" ".repeat(width - left_width - right_width)));
    spans.extend(right);
    Some(Line::from(spans))
}

/// The words that name the sources the page could not read.
pub fn unread_words(unread: Unread, error: Option<&str>) -> String {
    match unread {
        Unread::Timeline => match error.and_then(|line| line.lines().next()) {
            Some(first) => format!("timeline unavailable: {}", printable(first)),
            None => "timeline unavailable".to_string(),
        },
        Unread::Runs => "runs unavailable".to_string(),
        Unread::Questions => "questions unavailable".to_string(),
        Unread::RunsAndQuestions => "runs and questions unavailable".to_string(),
    }
}

/// The muted line that names a source the page could not read, so the turns stay while the reader
/// learns what is missing beside them.
pub fn unread_line(
    look: &Look,
    unread: Unread,
    error: Option<&str>,
    width: usize,
) -> Line<'static> {
    clip_spans(
        vec![Span::styled(
            format!("  {}", unread_words(unread, error)),
            look.role(|roles| roles.row_meta),
        )],
        width,
        look.glyph(|glyphs| glyphs.ellipsis),
    )
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::parse_utc;
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    fn state() -> State {
        State {
            now: parse_utc("2026-11-25T21:14:04.000Z").expect("a fixed clock"),
            ..State::default()
        }
    }

    fn text(line: &Line<'static>) -> String {
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    /// A scheduled bot names its start and its next fire, and a stale page says so at the right.
    #[test]
    fn schedule_line_names_the_start_and_the_next_run() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let schedule = ScheduleEntry {
            summary: Some("every day at 03:00".to_string()),
            next_fire_at: Some("2026-11-26T03:00:00.000Z".to_string()),
        };
        let line = schedule_line(&state(), &look, &schedule, true, 60);
        let drawn = text(&line);
        for value in ["every day at 03:00", "Tomorrow 03:00"] {
            let span = line
                .spans
                .iter()
                .find(|span| span.content == value)
                .expect("a schedule value");
            assert_eq!(span.style, look.role(|roles| roles.footer_key_secondary));
        }
        assert!(
            drawn.starts_with("Schedule   every day at 03:00   Next Tomorrow 03:00"),
            "{drawn:?}"
        );
        assert!(drawn.ends_with("stale"), "{drawn:?}");
    }

    /// A bot with no schedule reads on demand, with no next fire and no keys.
    #[test]
    fn schedule_line_says_a_bot_with_no_schedule_runs_when_asked() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let drawn = text(&schedule_line(
            &state(),
            &look,
            &ScheduleEntry::default(),
            false,
            60,
        ));
        assert_eq!(drawn.trim_end(), "Schedule   On demand");
    }

    /// The line names no key, whoever hands one over, and a bot that asks nothing says so in the
    /// weight of its own ink and not in the yellow of a run at work.
    #[test]
    fn schedule_line_draws_no_key_and_names_a_bot_that_asks_nothing() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let mut state = state();
        state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
        state.grants.rows = vec![crate::model::StandingGrant {
            bot_id: "hello".to_string(),
            kind: "bypass".to_string(),
            expires_at: "2026-11-25T23:14:04.000Z".to_string(),
            ..crate::model::StandingGrant::default()
        }];
        let line = schedule_line(&state, &look, &ScheduleEntry::default(), false, 72);
        let drawn = text(&line);
        assert!(drawn.starts_with("Schedule   On demand"), "{drawn:?}");
        assert!(drawn.ends_with("NO QUESTIONS until 23:14"), "{drawn:?}");
        let flag = line
            .spans
            .iter()
            .find(|span| span.content == "NO QUESTIONS");
        assert_eq!(
            flag.expect("the flag").style,
            look.role(|roles| roles.flag_bypass)
        );
    }

    /// Both lines above the talk keep their values in one column once a permission stands.
    #[test]
    fn permissions_stand_under_the_schedule() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let mut state = state();
        state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
        state.grants.rows = vec![crate::model::StandingGrant {
            bot_id: "hello".to_string(),
            covers: Some("action".to_string()),
            expires_at: "2026-11-26T21:14:04.000Z".to_string(),
            ..crate::model::StandingGrant::default()
        }];
        let schedule = ScheduleEntry {
            summary: Some("every day at 02:00".to_string()),
            next_fire_at: None,
        };
        assert_eq!(
            text(&schedule_line(&state, &look, &schedule, false, 52)),
            "Schedule      every day at 02:00"
        );
        assert_eq!(
            text(&permissions_line(&look, 1, 52)),
            "Permissions   1 active"
        );
    }

    /// The unread line names what did not read, and a first failure names its reason.
    #[test]
    fn schedule_line_names_an_unread_source() {
        assert_eq!(unread_words(Unread::Runs, None), "runs unavailable");
        assert_eq!(
            unread_words(
                Unread::Timeline,
                Some("bots-ui: show timed out after 10s\nmore")
            ),
            "timeline unavailable: bots-ui: show timed out after 10s"
        );
    }
}
