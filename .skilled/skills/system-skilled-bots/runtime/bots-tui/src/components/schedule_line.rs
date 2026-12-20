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
pub(crate) fn schedule_summary(schedule: &ScheduleEntry) -> String {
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
pub(crate) fn next_when(state: &State, schedule: &ScheduleEntry) -> Option<String> {
    let at = schedule.next_fire_at.as_deref()?;
    Some(match parse_utc(at) {
        Some(at) => short_date(state.now, at, state.local_offset),
        None => "?".to_string(),
    })
}

/// One word with its first letter raised, so a key's label reads as a word beside the key.
fn capitalized(word: &str) -> String {
    let mut chars = word.chars();
    match chars.next() {
        Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
        None => String::new(),
    }
}

/// The schedule line: `Schedule`, the schedule in words and, when a next fire is known, `Next`
/// and its time, then at the right edge the stale word while the page shows the last good read
/// after a failed one, and the keys that edit the schedule and pause the bot, `pause` naming the
/// verb the pause key sends. The keys give way first where the line is too narrow, then Next,
/// then the stale word, so the schedule itself is the last thing the line loses.
pub fn schedule_line(
    state: &State,
    look: &Look,
    schedule: &ScheduleEntry,
    stale: bool,
    pause: Option<&str>,
    width: usize,
) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let label = look.role(|roles| roles.row_meta);
    let words = look.role(|roles| roles.footer_key_secondary);
    let left_plain = vec![
        Span::styled("Schedule", label),
        Span::raw("   "),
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
        flag.push(Span::styled("BYPASS", look.role(|roles| roles.flag_bypass)));
        flag.push(Span::styled(
            format!(
                " until {}",
                crate::text::age::short_date(state.now, until, state.local_offset)
            ),
            look.role(|roles| roles.flag_stale),
        ));
    }
    if stale {
        if !flag.is_empty() {
            flag.push(Span::raw("   "));
        }
        flag.push(Span::styled("stale", look.role(|roles| roles.flag_stale)));
    }
    let mut keys = flag.clone();
    if let Some(verb) = pause {
        let key = look.role(|roles| roles.footer_key_primary);
        if !flag.is_empty() {
            keys.push(Span::raw("   "));
        }
        keys.push(Span::styled("e", key));
        keys.push(Span::styled(" Edit", words));
        keys.push(Span::raw("  "));
        keys.push(Span::styled("p", key));
        keys.push(Span::styled(format!(" {}", capitalized(verb)), words));
    }
    // A right part that is empty draws the left alone, so a line with no keys and no stale word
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
    if let Some(line) = aligned(left_next.clone(), keys) {
        return line;
    }
    if let Some(line) = aligned(left_next, flag.clone()) {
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
        let line = schedule_line(&state(), &look, &schedule, true, None, 60);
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
            None,
            60,
        ));
        assert_eq!(drawn.trim_end(), "Schedule   On demand");
    }

    /// The line's right side holds the edit and pause keys after the stale word, and a line too
    /// narrow for the keys keeps the stale word alone.
    #[test]
    fn schedule_line_ends_on_the_edit_and_pause_keys() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let schedule = ScheduleEntry {
            summary: Some("daily".to_string()),
            next_fire_at: None,
        };
        let drawn = text(&schedule_line(
            &state(),
            &look,
            &schedule,
            true,
            Some("resume"),
            72,
        ));
        assert!(
            drawn.trim_end().ends_with("stale   e Edit  p Resume"),
            "{drawn:?}"
        );
        let narrow = text(&schedule_line(
            &state(),
            &look,
            &schedule,
            true,
            Some("pause"),
            40,
        ));
        assert!(!narrow.contains("e Edit"), "{narrow:?}");
        assert!(narrow.trim_end().ends_with("stale"), "{narrow:?}");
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
