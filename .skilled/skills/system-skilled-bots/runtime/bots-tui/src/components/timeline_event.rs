// ───────────────────────────────────────────────────────────────────
// MODULE: Timeline Event
// ───────────────────────────────────────────────────────────────────

//! One run on a bot's page as one line, with its age at the right edge, the line that marks
//! where the page's day changes, and the one line the page's expired questions fold into.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::style::Style;
use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::clip_spans;
use crate::components::status_mark::{marker, state_color};
use crate::model::{RunEntry, RunState};
use crate::state::{local_day, State};
use crate::style::look::Look;
use crate::text::age::age;
use crate::text::printable;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// One line with words on the left and a short fact pinned to the right edge, two cells short of
/// it, the margin the composer's rules keep.
///
/// The right fact gives way first: when both do not fit with a gap of two cells, the line keeps
/// its left words and drops the fact, since the words say what happened and the fact only when.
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
    if right_width == 0 || left_width + 4 + right_width > width {
        return clip_spans(left, width, ellipsis);
    }
    let mut spans = left;
    spans.push(Span::raw(" ".repeat(width - 2 - left_width - right_width)));
    spans.extend(right);
    Line::from(spans)
}

/// The run state a timeline state word draws as: a queued run is scheduled, and a word this build
/// does not know keeps its own mark.
pub fn run_state(word: &str) -> RunState {
    match word {
        "queued" => RunState::Scheduled,
        other => RunState::from_raw(other),
    }
}

/// The words one run says: what it is doing or how it ended, and why where the read says.
fn run_words(run: &RunEntry, separator: &str) -> String {
    let lead = match run.state.as_str() {
        "working" => "run working".to_string(),
        "queued" => "run queued".to_string(),
        "done" => "run done".to_string(),
        "failed" => "run failed".to_string(),
        "stopped" => "run stopped".to_string(),
        other => format!("run {}", printable(other)),
    };
    let reason = run
        .reason
        .as_deref()
        .map(|reason| printable(reason.trim()))
        .filter(|reason| !reason.is_empty());
    match reason {
        Some(reason) => format!("{lead} {separator} {reason}"),
        None => lead,
    }
}

/// One run's line: its state mark, what it did, the keys a failed run offers, and its age.
///
/// A failed run reads in the error ink and names the two things to do about it, retry and ask why,
/// as text on the entry; every other run reads in the text ink. The mark is the state's own static
/// glyph, so a working run never spins on the page.
pub fn event_line(state: &State, look: &Look, run: &RunEntry, width: usize) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let shown = run_state(&run.state);
    let failed = shown == RunState::Failed;
    let words_role = if failed {
        look.role(|roles| roles.turn_failed)
    } else {
        look.role(|roles| roles.row)
    };
    let mut left = vec![
        Span::styled(marker(&shown, look), state_color(look, &shown)),
        Span::raw(" "),
        Span::styled(run_words(run, separator), words_role),
    ];
    if failed {
        let meta = look.role(|roles| roles.row_meta);
        let key = look.role(|roles| roles.row);
        left.extend([
            Span::styled(format!(" {separator} "), meta),
            Span::styled("r", key),
            Span::styled(" retry", meta),
            Span::styled(format!(" {separator} "), meta),
            Span::styled("a", key),
            Span::styled(" ask why", meta),
        ]);
    }
    let right = vec![Span::styled(
        age(state.now, &run.at),
        look.role(|roles| roles.row_meta),
    )];
    split_line(left, right, width, ellipsis)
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

/// The name a day in the operator's own zone reads by from the day the screen's clock is on there.
pub fn day_name(state: &State, day: i64) -> String {
    let now = state.now;
    let today = local_day(state, now);
    match today - day {
        0 => "Today".to_string(),
        1 => "Yesterday".to_string(),
        n @ 2..=6 => format!("{n} days ago"),
        _ => crate::text::age::short_date(now, day * 86_400_000, |_| 0)
            .rsplit_once(' ')
            .map_or_else(String::new, |(date, _)| date.to_string()),
    }
}

/// The line where the page's day changes: the day's name between two dashed rules.
pub fn day_line(state: &State, look: &Look, day: i64, width: usize) -> Line<'static> {
    let dash = look.glyph(|glyphs| glyphs.dash);
    let name = format!(" {} ", day_name(state, day));
    let room = width.saturating_sub(UnicodeWidthStr::width(name.as_str()) + 2);
    let left = room / 2;
    let rule: Style = look.role(|roles| roles.panel_dash);
    let words = look.role(|roles| roles.row_meta);
    clip_spans(
        vec![
            Span::styled(dash.repeat(left), rule),
            Span::styled(name, words),
            Span::styled(dash.repeat(room - left), rule),
        ],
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

    fn look() -> Look {
        Look::new(&SHEET, Tier::Rgb, false, false)
    }

    fn state() -> State {
        State {
            now: parse_utc("2026-11-25T21:14:04.000Z").expect("a fixed clock"),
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

    /// Each state draws its own static mark and words, with the age at the right edge.
    #[test]
    fn timeline_event_draws_each_state() {
        let look = look();
        for (word, mark, said) in [
            ("working", "◐", "run working"),
            ("done", "✓", "run done"),
            ("stopped", "⊘", "run stopped"),
            ("queued", "◌", "run queued"),
        ] {
            let drawn = text(&event_line(&state(), &look, &run(word, None), 60));
            assert!(drawn.starts_with(&format!("{mark} {said}")), "{drawn:?}");
            assert!(drawn.ends_with("10m ago"), "{drawn:?}");
            assert_eq!(UnicodeWidthStr::width(drawn.as_str()), 58);
        }
    }

    /// A failed run says why, in the error ink, and names retry and ask why as text.
    #[test]
    fn timeline_event_offers_a_failed_runs_keys() {
        let look = look();
        let line = event_line(&state(), &look, &run("failed", Some("timeout")), 80);
        let drawn = text(&line);
        assert!(
            drawn.contains("run failed · timeout · r retry · a ask why"),
            "{drawn:?}"
        );
        assert_eq!(line.spans[2].style, look.role(|roles| roles.turn_failed));
    }

    /// A line too narrow for both halves keeps its words and drops the age.
    #[test]
    fn timeline_event_drops_the_age_first() {
        let drawn = text(&event_line(&state(), &look(), &run("done", None), 12));
        assert!(!drawn.contains("ago"), "{drawn:?}");
        assert!(drawn.starts_with("✓ run done"), "{drawn:?}");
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

    /// The day line names today, yesterday, a recent day and an older date.
    #[test]
    fn timeline_event_names_the_day() {
        let state = state();
        let today = local_day(&state, state.now);
        assert_eq!(day_name(&state, today), "Today");
        assert_eq!(day_name(&state, today - 1), "Yesterday");
        assert_eq!(day_name(&state, today - 3), "3 days ago");
        assert_eq!(day_name(&state, today - 30), "26 Oct");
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
        assert_eq!(day_name(&state, today - 1), "Yesterday");
    }
}
