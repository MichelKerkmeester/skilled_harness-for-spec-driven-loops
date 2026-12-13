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

use crate::model::ScheduleEntry;
use crate::state::{State, Unread};
use crate::style::look::Look;
use crate::text::age::age;
use crate::text::printable;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The words of the schedule line: the start in words and the next fire's distance, or that the
/// bot runs only when asked.
pub fn schedule_words(state: &State, schedule: &ScheduleEntry, separator: &str) -> String {
    let summary = schedule
        .summary
        .as_deref()
        .map(|summary| printable(summary.trim()))
        .filter(|summary| !summary.is_empty());
    let next = schedule
        .next_fire_at
        .as_deref()
        .map(|at| format!("next run {}", age(state.now, at)));
    match (summary, next) {
        (Some(summary), Some(next)) => format!("{summary} {separator} {next}"),
        (Some(summary), None) => summary,
        (None, Some(next)) => format!("scheduled {separator} {next}"),
        (None, None) => format!("no schedule {separator} runs when you ask"),
    }
}

/// The schedule line: the recurring mark, the schedule's words and, at the right edge, the stale
/// word while the page shows the last good read after a failed one, then the keys that edit the
/// schedule and pause the bot, `pause` naming the verb the pause key sends. The keys give way
/// first where the line is too narrow, then the stale word.
pub fn schedule_line(
    state: &State,
    look: &Look,
    schedule: &ScheduleEntry,
    stale: bool,
    pause: Option<&str>,
    width: usize,
) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let left = vec![
        Span::styled(
            look.glyph(|glyphs| glyphs.recurring),
            look.role(|roles| roles.mark_recurring),
        ),
        Span::raw(" "),
        Span::styled(
            schedule_words(state, schedule, separator),
            look.role(|roles| roles.group_heading),
        ),
    ];
    let mut flag = Vec::new();
    if stale {
        flag.push(Span::styled("stale", look.role(|roles| roles.flag_stale)));
    }
    let mut right = flag.clone();
    if let Some(verb) = pause {
        let key = look.role(|roles| roles.footer_key);
        let words = look.role(|roles| roles.footer);
        if stale {
            right.push(Span::styled(format!(" {separator} "), words));
        }
        right.push(Span::styled("e", key));
        right.push(Span::styled(format!(" edit {separator} "), words));
        right.push(Span::styled("p", key));
        right.push(Span::styled(format!(" {verb}"), words));
    }
    // The right part ends on the line's last column, as the page title's key does above it, so the
    // two lines' right edges stand in one column.
    if let Some(line) = right_aligned(left.clone(), right, width) {
        return line;
    }
    // A line that holds the words but not the keys still keeps the stale word.
    right_aligned(left.clone(), flag, width).unwrap_or_else(|| clip_spans(left, width, ellipsis))
}

/// The left spans, then blanks, then the right spans ending on the line's last column, or nothing
/// when the right part is empty or the two would come within four columns of each other.
fn right_aligned(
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
        let drawn = text(&schedule_line(&state(), &look, &schedule, true, None, 60));
        assert!(
            drawn.starts_with("↻ every day at 03:00 · next run in 5h"),
            "{drawn:?}"
        );
        assert!(drawn.ends_with("stale"), "{drawn:?}");
    }

    /// A bot with no schedule says it runs when asked.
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
        assert_eq!(drawn.trim_end(), "↻ no schedule · runs when you ask");
    }

    /// The line's right side holds the edit and pause keys after the stale word, and a line too
    /// narrow for the keys keeps the stale word alone.
    #[test]
    fn schedule_line_ends_on_the_edit_and_pause_keys() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let schedule = ScheduleEntry::default();
        let drawn = text(&schedule_line(
            &state(),
            &look,
            &schedule,
            true,
            Some("resume"),
            72,
        ));
        assert!(
            drawn.trim_end().ends_with("stale · e edit · p resume"),
            "{drawn:?}"
        );
        let narrow = text(&schedule_line(
            &state(),
            &look,
            &schedule,
            true,
            Some("pause"),
            44,
        ));
        assert!(!narrow.contains("e edit"), "{narrow:?}");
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
