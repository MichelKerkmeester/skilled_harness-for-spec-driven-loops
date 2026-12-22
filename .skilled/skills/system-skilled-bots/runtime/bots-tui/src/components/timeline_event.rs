// ───────────────────────────────────────────────────────────────────
// MODULE: Timeline Event
// ───────────────────────────────────────────────────────────────────

//! One run on a bot's page as a head row with its detail under it, the line that marks where the
//! page's day changes, and the one line the page's expired questions fold into.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::clip_spans;
use crate::components::status_mark::{marker, state_color};
use crate::layout::chat::text_column;
use crate::model::{RunEntry, RunState};
use crate::state::{local_day, reason_headline, State};
use crate::style::look::Look;
use crate::style::metrics::RULED_SIDEBAR_FROM;
use crate::text::age::local_clock;
use crate::text::{clip, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The column a run's words start on: the five cells of its clock time, the two spaces after
/// them, its mark and the space after the mark.
const EVENT_TEXT_COLUMN: usize = 9;

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The fewest cells the words of a line keep beside the fact at its right.
const LEFT_MIN: usize = 8;

/// One line with words on the left and a short fact pinned to the right edge, two cells short of
/// it, the margin the composer's rules keep.
///
/// The words give way first: when both do not fit with a gap of two cells, the words are cut and
/// the fact stays whole, since it is a deadline and the words open on what they name. A line that
/// would leave the words fewer than `LEFT_MIN` cells drops the fact.
pub fn split_line(
    left: Vec<Span<'static>>,
    right: Vec<Span<'static>>,
    width: usize,
    ellipsis: &str,
) -> Line<'static> {
    let left_width: usize = left
        .iter()
        .map(|span| UnicodeWidthStr::width(span.content.as_ref()))
        .sum();
    let right_width: usize = right
        .iter()
        .map(|span| UnicodeWidthStr::width(span.content.as_ref()))
        .sum();
    let room = width.saturating_sub(4 + right_width);
    if right_width == 0 || width < 4 + right_width || room < left_width.min(LEFT_MIN) {
        return clip_spans(left, width, ellipsis);
    }
    let mut line = clip_spans(left, room, ellipsis);
    let gap = width - 2 - line.width() - right_width;
    line.spans.push(Span::raw(" ".repeat(gap)));
    line.spans.extend(right);
    line
}

/// The run state a timeline state word draws as: a queued run is scheduled, and a word this build
/// does not know keeps its own mark.
pub fn run_state(word: &str) -> RunState {
    match word {
        "queued" => RunState::Scheduled,
        other => RunState::from_raw(other),
    }
}

/// A run's length in the coarsest unit that still reads true: seconds under a minute, minutes
/// under an hour, then hours with any minutes left over.
fn run_duration(ms: u64) -> String {
    let minutes = ms / 60_000;
    match minutes {
        0 => format!("{}s", ms / 1000),
        1..=59 => format!("{minutes}m"),
        _ if minutes.is_multiple_of(60) => format!("{}h", minutes / 60),
        _ => format!("{}h {}m", minutes / 60, minutes % 60),
    }
}

/// Older payloads lack timing or trigger data, so keep their original state labels.
fn run_words(run: &RunEntry, separator: &str) -> String {
    let trigger = match run.trigger.as_deref() {
        Some("schedule" | "scheduled") => Some("Scheduled"),
        Some("manual") => Some("Manual"),
        Some("chat") => Some("Chat"),
        Some("event" | "clickup") => Some("Event"),
        Some("resume") => Some("Resumed"),
        Some("continue") => Some("Continued"),
        _ => None,
    };
    let lead = match (run.state.as_str(), trigger, run.duration_ms) {
        ("done", Some(name), Some(ms)) => format!("{name} run finished in {}", run_duration(ms)),
        ("failed", Some(name), Some(ms)) => format!("{name} run failed after {}", run_duration(ms)),
        (state, _, _) => format!("run {}", printable(state)),
    };
    let reason = run
        .reason
        .as_deref()
        .map(str::trim)
        .filter(|reason| !reason.is_empty())
        .map(|reason| printable(&reason_headline(reason)));
    match reason {
        Some(reason) => format!("{lead} {separator} {reason}"),
        None => lead,
    }
}

/// One row of a run's entry: the head row — the clock time in the muted ink in its own column,
/// two spaces, then the state's mark and what the run did, with the keys a failed run offers
/// inline — or the detail row under it, indented to the head's words.
///
/// A failed run reads in the error ink and names the two things to do about it, retry and ask
/// why, as text on the entry; every other run reads in the text ink. The mark is the state's own
/// static glyph, so a working run never spins on the page. The clock time takes the column the
/// age held at the right edge, so a run reads by when it ran rather than by how long ago, and
/// the detail the read carries stands under the words it rests on.
pub fn event_line(
    state: &State,
    look: &Look,
    run: &RunEntry,
    row: usize,
    width: usize,
) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    if row > 0 {
        let Some(detail) = run.detail.as_deref() else {
            return Line::from("");
        };
        // A narrow page hangs every line of text under its time line at the one text column.
        let column = match state.size.cols < RULED_SIDEBAR_FROM {
            true => text_column(state),
            false => EVENT_TEXT_COLUMN,
        };
        let inset = " ".repeat(column);
        return Line::styled(
            clip(
                &format!("{inset}{}", printable(detail.trim())),
                width,
                ellipsis,
            ),
            look.role(|roles| roles.hint),
        );
    }
    let shown = run_state(&run.state);
    let failed = shown == RunState::Failed;
    let words_role = if failed {
        look.role(|roles| roles.turn_failed)
    } else {
        look.role(|roles| roles.row)
    };
    let time = look.role(|roles| roles.row_meta);
    let mut spans = vec![
        Span::styled(local_clock(&run.at, state.local_offset), time),
        Span::styled("  ", time),
        Span::styled(marker(&shown, look), state_color(look, &shown)),
        Span::raw(" "),
        Span::styled(run_words(run, separator), words_role),
    ];
    if failed {
        let meta = look.role(|roles| roles.row_meta);
        let key = look.role(|roles| roles.row);
        spans.extend([
            Span::styled(format!(" {separator} "), meta),
            Span::styled("r", key),
            Span::styled(" retry", meta),
            Span::styled(format!(" {separator} "), meta),
            Span::styled("a", key),
            Span::styled(" ask why", meta),
        ]);
    }
    clip_spans(spans, width, ellipsis)
}

/// The one line the page's expired and withdrawn questions fold into: the fold mark, how many
/// there are in the heading's weight, and the command that opens or folds them in the quiet ink.
///
/// A question that takes no answer asks nothing of the reader and draws no warning ink; its
/// count is what the eye lands on. Both kinds share one group, so the heading names each count
/// when both are present.
pub fn expired_line(
    look: &Look,
    expired: usize,
    withdrawn: usize,
    open: bool,
    width: usize,
) -> Line<'static> {
    let separator = look.glyph(|glyphs| glyphs.separator);
    let (mark, verb) = match open {
        true => (look.glyph(|glyphs| glyphs.fold_open), "folds"),
        false => (look.glyph(|glyphs| glyphs.fold_closed), "shows"),
    };
    let heading_words = match (expired, withdrawn) {
        (0, w) => match w {
            1 => "1 withdrawn question".to_string(),
            _ => format!("{w} withdrawn questions"),
        },
        (e, 0) => match e {
            1 => "1 expired question".to_string(),
            _ => format!("{e} expired questions"),
        },
        (e, w) => format!("{e} expired, {w} withdrawn"),
    };
    let heading = look.role(|roles| roles.group_heading);
    let mark_word = format!("{mark} {heading_words}");
    let heading_width = UnicodeWidthStr::width(mark_word.as_str());
    let full_hint = format!(" {separator} Ctrl+P expired {verb} them");
    let short_hint = format!(" {separator} Ctrl+P expired");
    let command_hint = " Ctrl+P expired".to_string();
    if heading_width + UnicodeWidthStr::width(full_hint.as_str()) <= width {
        return Line::from(vec![
            Span::styled(mark_word, heading),
            Span::styled(full_hint, look.role(|roles| roles.hint)),
        ]);
    }
    if heading_width + UnicodeWidthStr::width(short_hint.as_str()) <= width {
        return Line::from(vec![
            Span::styled(mark_word, heading),
            Span::styled(short_hint, look.role(|roles| roles.hint)),
        ]);
    }
    if heading_width + UnicodeWidthStr::width(command_hint.as_str()) <= width {
        return Line::from(vec![
            Span::styled(mark_word, heading),
            Span::styled(command_hint, look.role(|roles| roles.hint)),
        ]);
    }
    clip_spans(
        vec![Span::styled(mark_word, heading)],
        width,
        look.glyph(|glyphs| glyphs.ellipsis),
    )
}

/// The name a day in the operator's own zone reads by: `Today` for the day the screen's clock is
/// on there, and the date for every older day, so a page read days later still says which day its
/// turns belong to.
pub fn day_name(state: &State, day: i64) -> String {
    let today = local_day(state, state.now);
    match today - day {
        0 => "Today".to_string(),
        _ => crate::text::age::day_date(state.now, day, state.local_offset),
    }
}

/// The line where the page's day changes: the day's name in the secondary ink, bold, left alone
/// on the row so the turns under it read as one day's conversation.
pub fn day_line(state: &State, look: &Look, day: i64, width: usize) -> Line<'static> {
    let heading = look.role(|roles| roles.day_heading);
    clip_spans(
        vec![Span::styled(day_name(state, day), heading)],
        width,
        look.glyph(|glyphs| glyphs.ellipsis),
    )
}

/// The day line carrying the marker for the lines a cut window hides above it: the day's name on
/// the left, and at the right edge the key that pages up to them with the count of lines it
/// reaches, so the count stands on the day it hides rather than on a row of its own. A row too
/// narrow for both keeps the name alone.
pub fn day_line_marked(
    state: &State,
    look: &Look,
    day: i64,
    hidden: usize,
    width: usize,
) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let heading = look.role(|roles| roles.day_heading);
    let name = Span::styled(day_name(state, day), heading);
    let name_width = UnicodeWidthStr::width(name.content.as_ref());
    let meta = look.role(|roles| roles.row_meta);
    let marker = [
        Span::styled("PgUp", look.role(|roles| roles.footer_key_primary)),
        Span::styled("  ", meta),
        Span::styled(format!("{hidden} earlier"), meta),
    ];
    let marker_width: usize = marker
        .iter()
        .map(|span| UnicodeWidthStr::width(span.content.as_ref()))
        .sum();
    // The name and the marker keep a gap of two cells between them.
    if name_width + 2 + marker_width > width {
        return clip_spans(vec![name], width, ellipsis);
    }
    let mut spans = vec![name];
    spans.push(Span::raw(" ".repeat(width - name_width - marker_width)));
    spans.extend(marker);
    Line::from(spans)
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::parse_utc;
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    fn look() -> Look {
        Look::new(&SHEET, Tier::Rgb, false, false)
    }

    fn state() -> State {
        State {
            now: parse_utc("2026-11-25T21:14:04.000Z").expect("a fixed clock"),
            size: crate::state::Size { cols: 80, rows: 24 },
            ..State::default()
        }
    }

    fn run(word: &str, reason: Option<&str>) -> RunEntry {
        RunEntry {
            at: "2026-11-25T21:04:04.000Z".to_string(),
            run_id: Some("r1".to_string()),
            state: word.to_string(),
            reason: reason.map(str::to_string),
            ..RunEntry::default()
        }
    }

    fn text(line: &Line<'static>) -> String {
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    /// A finished run names its trigger and length only when the read carries both, and keeps its
    /// reason either way.
    #[test]
    fn finished_runs_keep_the_reason_and_require_both_dispatch_fields() {
        let mut entry: RunEntry = serde_json::from_str(
            r#"{"state":"failed","trigger":"chat","durationMs":3900000,"reason":"timeout"}"#,
        )
        .expect("timed run");
        assert_eq!(
            run_words(&entry, "·"),
            "Chat run failed after 1h 5m · Ran out of time"
        );
        entry.duration_ms = None;
        assert_eq!(run_words(&entry, "·"), "run failed · Ran out of time");
        entry = serde_json::from_str(r#"{"state":"done"}"#).expect("legacy run");
        entry.duration_ms = Some(240_000);
        assert_eq!(run_words(&entry, "·"), "run done");
        entry.trigger = Some("manual".to_string());
        assert_eq!(run_words(&entry, "·"), "Manual run finished in 4m");
    }

    /// Each state draws its own static mark and words under its clock time in the muted ink.
    #[test]
    fn timeline_event_draws_each_state() {
        let look = look();
        for (word, mark, said) in [
            ("working", "◐", "run working"),
            ("done", "✓", "run done"),
            ("stopped", "⊘", "run stopped"),
            ("queued", "◌", "run queued"),
        ] {
            let drawn = text(&event_line(&state(), &look, &run(word, None), 0, 60));
            assert_eq!(drawn, format!("21:04  {mark} {said}"), "{drawn:?}");
        }
    }

    /// A failed run says why, in the error ink, and names retry and ask why as text.
    #[test]
    fn timeline_event_offers_a_failed_runs_keys() {
        let look = look();
        let line = event_line(&state(), &look, &run("failed", Some("timeout")), 0, 80);
        let drawn = text(&line);
        assert!(drawn.starts_with("21:04  "), "{drawn:?}");
        assert!(
            drawn.contains("run failed · Ran out of time · r retry · a ask why"),
            "{drawn:?}"
        );
        assert_eq!(line.spans[4].style, look.role(|roles| roles.turn_failed));
    }

    /// A run's detail stands on the row under its head, indented to the head's words, or on a
    /// narrow page two columns in as every other text, and a run with no detail draws no second
    /// row.
    #[test]
    fn timeline_event_hangs_its_detail_under_the_head() {
        let look = look();
        let mut with_detail = run("done", None);
        with_detail.detail = Some("Archived 18 files.".to_string());
        let drawn = text(&event_line(&state(), &look, &with_detail, 1, 60));
        assert_eq!(drawn, "         Archived 18 files.");
        let narrow = State {
            size: crate::state::Size { cols: 59, rows: 24 },
            ..state()
        };
        assert_eq!(
            text(&event_line(&narrow, &look, &with_detail, 1, 57)),
            "  Archived 18 files."
        );
        assert_eq!(
            text(&event_line(&state(), &look, &run("done", None), 1, 60)),
            ""
        );
    }

    /// A row too narrow for its whole head keeps its time, mark and words, and sheds what stands
    /// at its right end first: the keys a failed run offers go before the reason does.
    #[test]
    fn timeline_event_drops_its_right_end_first() {
        let drawn = text(&event_line(&state(), &look(), &run("done", None), 0, 12));
        assert!(drawn.starts_with("21:04  ✓"), "{drawn:?}");
        assert!(UnicodeWidthStr::width(drawn.as_str()) <= 12, "{drawn:?}");
        let failed = text(&event_line(
            &state(),
            &look(),
            &run("failed", Some("timeout")),
            0,
            24,
        ));
        assert!(failed.contains("run failed"), "{failed:?}");
        assert!(!failed.contains("retry"), "{failed:?}");
    }

    /// The folded group names its count and the command that opens it, and the open one the
    /// command that folds it; a narrow line keeps the count and cuts the hint.
    #[test]
    fn timeline_event_names_the_expired_group() {
        let look = look();
        let folded = text(&expired_line(&look, 30, 0, false, 80));
        assert_eq!(folded, "▸ 30 expired questions · Ctrl+P expired shows them");
        let open = text(&expired_line(&look, 1, 0, true, 80));
        assert_eq!(open, "▾ 1 expired question · Ctrl+P expired folds them");
        let both = text(&expired_line(&look, 2, 1, false, 80));
        assert_eq!(both, "▸ 2 expired, 1 withdrawn · Ctrl+P expired shows them");
        let withdrawn = text(&expired_line(&look, 0, 1, false, 80));
        assert_eq!(
            withdrawn,
            "▸ 1 withdrawn question · Ctrl+P expired shows them"
        );
        let narrow = text(&expired_line(&look, 30, 0, false, 24));
        assert!(narrow.starts_with("▸ 30 expired questions"), "{narrow:?}");
        assert!(UnicodeWidthStr::width(narrow.as_str()) <= 24, "{narrow:?}");
        let tight = text(&expired_line(&look, 2, 1, false, 39));
        assert_eq!(tight, "▸ 2 expired, 1 withdrawn Ctrl+P expired");
        let without_room = text(&expired_line(&look, 2, 1, false, 38));
        assert_eq!(without_room, "▸ 2 expired, 1 withdrawn");
        let narrowest = text(&expired_line(&look, 2, 1, false, 28));
        assert_eq!(narrowest, "▸ 2 expired, 1 withdrawn");
    }

    /// The day line names today, and every older day names its date.
    #[test]
    fn timeline_event_names_the_day() {
        let state = state();
        let today = local_day(&state, state.now);
        assert_eq!(day_name(&state, today), "Today");
        assert_eq!(day_name(&state, today - 1), "24 Nov");
        assert_eq!(day_name(&state, today - 3), "22 Nov");
        assert_eq!(day_name(&state, today - 30), "26 Oct");
    }

    /// The marked day line carries the count of hidden lines at its right edge, and a row too
    /// narrow for both keeps the day's name alone.
    #[test]
    fn timeline_event_marks_the_day_with_the_hidden_lines() {
        let state = state();
        let look = look();
        let today = local_day(&state, state.now);
        let drawn = text(&day_line_marked(&state, &look, today, 43, 40));
        assert!(drawn.starts_with("Today"), "{drawn:?}");
        assert!(drawn.ends_with("PgUp  43 earlier"), "{drawn:?}");
        assert_eq!(UnicodeWidthStr::width(drawn.as_str()), 40);
        let narrow = text(&day_line_marked(&state, &look, today, 43, 12));
        assert_eq!(narrow, "Today");
    }

    /// Today is the operator's own day: west of UTC the evening after UTC midnight is still
    /// today, and the UTC day it falls on is tomorrow there.
    #[test]
    fn timeline_event_names_the_operators_own_day() {
        let state = State {
            // 21:00 on 25 Nov in Los Angeles, which is 05:00 on 26 Nov in UTC.
            now: parse_utc("2026-11-26T05:00:00.000Z").expect("a fixed clock"),
            local_offset: |_| -8 * 3_600,
            ..State::default()
        };
        let today = local_day(&state, state.now);
        assert_eq!(today + 1, crate::state::utc_day(state.now));
        assert_eq!(day_name(&state, today), "Today");
        assert_eq!(day_name(&state, today - 1), "24 Nov");
    }

    /// A question's deadline stays whole beside a long bot name, whose end gives way, and a line
    /// that has no room for both keeps the words.
    #[test]
    fn a_deadline_outlives_a_long_name() {
        let name = "a-bot-with-a-name-that-runs-far-past-one-line asks";
        let line = |width| {
            split_line(
                vec![Span::raw(name)],
                vec![Span::raw("Expires in 23h")],
                width,
                "\u{2026}",
            )
        };
        let wide = line(54);
        assert_eq!(
            text(&wide),
            "a-bot-with-a-name-that-runs-far-pas\u{2026}  Expires in 23h"
        );
        assert_eq!(wide.width(), 52);
        assert_eq!(text(&line(18)).trim_end(), "a-bot-with-a-name\u{2026}");
        let empty = split_line(
            Vec::new(),
            vec![Span::raw("Expires in 23h")],
            10,
            "\u{2026}",
        );
        assert_eq!(text(&empty), "");
    }
}
