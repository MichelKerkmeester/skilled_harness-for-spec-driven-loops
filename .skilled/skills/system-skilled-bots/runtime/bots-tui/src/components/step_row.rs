// ───────────────────────────────────────────────────────────────────
// MODULE: Step Row
// ───────────────────────────────────────────────────────────────────

//! One step of a run: its mark, what it did, the fact at its right edge and the rows under it.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::style::Style;
use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::status_mark::{marker, state_color};
use crate::ids::EpochMs;
use crate::layout::live::{
    cut_to, has_clock, head_room, head_words, is_final, text_column, verb_column,
};
use crate::model::{PlanItem, RunState, StepRecord};
use crate::state::{RunStep, StepLineKind, StepRows};
use crate::style::look::{Look, Surface};
use crate::text::age::elapsed_label;
use crate::text::pad;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// One step drawn from its rows, one line for each of them.
pub fn step_lines(
    step: &RunStep,
    rows: &StepRows,
    picked: bool,
    now: EpochMs,
    offset: fn(EpochMs) -> i64,
    width: u16,
    look: &Look,
) -> Vec<Line<'static>> {
    let column = text_column(width);
    let room = usize::from(width).saturating_sub(column);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let mut items = step.record.items.iter().flatten();
    let mut item = None;
    rows.lines
        .iter()
        .map(|row| {
            if row.kind == StepLineKind::Head {
                return head_line(step, picked, now, offset, width, look);
            }
            if row.text.is_empty() && step.record.record != "plan" {
                return Line::default();
            }
            let mut spans = vec![Span::raw(" ".repeat(column))];
            let mut left = room;
            let mut ink = row_ink(&step.record, rows.open, row.kind, look);
            let mut mark = None;
            if step.record.record == "plan" {
                // The rows an item wraps to open on a space, so any other row is the next item.
                if !row.text.starts_with(' ') {
                    item = items.next();
                    mark = item.map(|item| item_mark(item, look));
                }
                ink = item.map_or(ink, |item| item_ink(item, look));
            } else if row.kind == StepLineKind::More && !rows.open && !is_final(&step.record) {
                mark = Some((look.glyph(|glyphs| glyphs.fold_closed), ink));
            }
            if let Some((glyph, ink)) = mark {
                spans.push(Span::styled(glyph, ink));
                spans.push(Span::raw(" "));
                left = left.saturating_sub(2);
            }
            spans.push(Span::styled(cut_to(&row.text, left, ellipsis), ink));
            Line::from(spans)
        })
        .collect()
}

/// The first row of a step: its clock time where the width has room for one, its mark, what it did
/// and the fact pinned to the right edge.
///
/// The time of a running step is worked out here, so the rows a caller keeps stay valid while it
/// counts. The picked step stands on the band every picked row of the app stands on.
pub fn head_line(
    step: &RunStep,
    picked: bool,
    now: EpochMs,
    offset: fn(EpochMs) -> i64,
    width: u16,
    look: &Look,
) -> Line<'static> {
    let band = look.on(Surface::Selection);
    let look = if picked { &band } else { look };
    let record = &step.record;
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let meta = look.role(|roles| roles.row_meta);
    let words = head_words(record, width);
    let state = record.state.as_deref().filter(|_| record.record == "tool");
    let (fact, fact_ink) = match state {
        Some("running") => (
            running_label(step.since, now, has_clock(width)),
            look.role(|roles| roles.mark_working),
        ),
        state => (
            words
                .facts
                .join(&format!(" {} ", look.glyph(|glyphs| glyphs.separator))),
            match state {
                Some("failed") => look.role(|roles| roles.turn_failed),
                _ => meta,
            },
        ),
    };
    let (title_room, fact_room) = head_room(words.verb, &words.title, fact.width(), width);
    let title = cut_to(&words.title, title_room, ellipsis);
    let fact = cut_to(&fact, fact_room, ellipsis);

    let mut title_ink = match record.record.as_str() {
        "thinking" | "gap" => look.role(|roles| roles.hint),
        _ => look.role(|roles| roles.row),
    };
    if picked {
        title_ink = title_ink
            .patch(look.role(|roles| roles.row_selected))
            .patch(look.role(|roles| roles.row_picked));
    }
    let (glyph, mark_ink) = step_mark(record, look);
    let mut spans = Vec::new();
    if has_clock(width) {
        spans.push(Span::styled(clock(step.since, offset), meta));
        spans.push(Span::raw("  "));
    }
    spans.push(Span::styled(glyph, mark_ink));
    // The blank after the mark holds the focus mark on a frame that can draw no band.
    spans.push(Span::raw(if picked { look.focus_mark() } else { " " }));
    if !words.verb.is_empty() {
        spans.push(Span::styled(
            pad(words.verb, verb_column(width)),
            look.role(|roles| roles.hint),
        ));
    }
    spans.push(Span::styled(title, title_ink));
    let used: usize = spans.iter().map(Span::width).sum();
    if picked || !fact.is_empty() {
        let gap = usize::from(width).saturating_sub(used + fact.width());
        spans.push(Span::raw(" ".repeat(gap)));
        spans.push(Span::styled(fact, fact_ink));
    }
    if picked {
        // The blanks take the fill too, so the row reads as one band.
        for span in &mut spans {
            span.style = look.surface_style(Surface::Selection).patch(span.style);
        }
    }
    Line::from(spans)
}

/// How long a step runs so far, or the bare word when its start is not known.
fn running_label(since: Option<EpochMs>, now: EpochMs, wide: bool) -> String {
    match since.map(|since| elapsed_label(now.saturating_sub(since))) {
        Some(time) if wide => format!("running {time}"),
        Some(time) => time,
        None => "running".to_string(),
    }
}

/// The local hour and minute a step began, or as many blanks.
fn clock(since: Option<EpochMs>, offset: fn(EpochMs) -> i64) -> String {
    let Some(since) = since else {
        return " ".repeat(5);
    };
    let minutes = since
        .div_euclid(1_000)
        .saturating_add(offset(since))
        .div_euclid(60)
        .rem_euclid(1_440);
    format!("{:02}:{:02}", minutes / 60, minutes % 60)
}

/// The mark of a step and its ink.
fn step_mark(record: &StepRecord, look: &Look) -> (&'static str, Style) {
    let hint = look.role(|roles| roles.hint);
    let state = match record.record.as_str() {
        "thinking" => return (look.glyph(|glyphs| glyphs.list_bullet), hint),
        "say" => {
            return (
                look.glyph(|glyphs| glyphs.reply),
                look.role(|roles| roles.turn_text),
            )
        }
        "task" => return (look.glyph(|glyphs| glyphs.nested), hint),
        "note" => match record.level.as_deref() {
            Some("error") => RunState::Failed,
            // Most warnings say that the provider is asked again.
            Some("warn") => return (marker(&RunState::Recurring, look), hint),
            _ => return (look.glyph(|glyphs| glyphs.list_bullet), hint),
        },
        "plan" => {
            let mut items = record.items.iter().flatten();
            match items.all(|item| item.state == "done") {
                true => RunState::Done,
                false => RunState::Working,
            }
        }
        "tool" => match record.state.as_deref() {
            Some("running") => RunState::Working,
            Some("ok") => RunState::Done,
            Some("failed") => RunState::Failed,
            Some("denied") => RunState::Stopped,
            _ => RunState::Unknown(String::new()),
        },
        _ => RunState::Unknown(String::new()),
    };
    (marker(&state, look), state_color(look, &state))
}

/// The mark of one item of a plan and its ink.
fn item_mark(item: &PlanItem, look: &Look) -> (&'static str, Style) {
    let state = match item.state.as_str() {
        "done" => RunState::Done,
        "now" => RunState::Working,
        "open" => RunState::Scheduled,
        _ => RunState::Unknown(String::new()),
    };
    (marker(&state, look), state_color(look, &state))
}

/// The ink of an item's words: the one at work leads.
fn item_ink(item: &PlanItem, look: &Look) -> Style {
    match item.state.as_str() {
        "now" => look.role(|roles| roles.row),
        _ => look.role(|roles| roles.hint),
    }
}

/// The ink of a row under the first one.
fn row_ink(record: &StepRecord, open: bool, kind: StepLineKind, look: &Look) -> Style {
    match kind {
        StepLineKind::Added => look.role(|roles| roles.code_added),
        StepLineKind::Removed => look.role(|roles| roles.code_removed),
        StepLineKind::More => look.role(|roles| roles.row_meta),
        StepLineKind::Head | StepLineKind::Body => {
            match (record.record.as_str(), record.state.as_deref()) {
                ("say", _) | ("tool", Some("denied")) => look.role(|roles| roles.turn_text),
                // The last lines of a failure say what went wrong. Its whole output is mostly not
                // that, so it reads in the plain ink.
                ("tool", Some("failed")) if !open => look.role(|roles| roles.turn_failed),
                ("tool", Some("failed")) => look.role(|roles| roles.row),
                _ => look.role(|roles| roles.hint),
            }
        }
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::layout::live::step_rows;
    use crate::model::parse_utc;
    use crate::state::StepStore;
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;
    use crate::text::plain_output;

    const AT: &str = "2026-11-25T12:44:00.000Z";

    /// One step drawn 41 seconds after it began, each line without the blanks at its end.
    fn drawn(record: serde_json::Value, open: bool, width: u16) -> Vec<String> {
        let mut store = StepStore::default();
        let mut record = record;
        record["at"] = AT.into();
        store.add(serde_json::from_value(record).expect("a record"));
        let step = store.steps.pop_front().expect("a step");
        let rows = StepRows {
            seq: 0,
            width,
            open,
            lines: step_rows(&step, open, width),
        };
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let now = parse_utc(AT).expect("a fixed clock") + 41_000;
        let lines = step_lines(&step, &rows, false, now, |_| 0, width, &look);
        assert_eq!(lines.len(), rows.lines.len());
        for line in &lines {
            assert!(line.width() <= usize::from(width), "{width}: {line}");
        }
        lines
            .iter()
            .map(|line| line.to_string().trim_end().to_string())
            .collect()
    }

    fn tool(kind: &str, title: &str, state: &str) -> serde_json::Value {
        serde_json::json!({"type": "tool", "kind": kind, "title": title, "state": state})
    }

    /// The first row reads as in the approved drawings, wide and narrow: the clock, the mark, the
    /// verb, what it did and the fact at the edge.
    #[test]
    fn head_line_pins_the_fact_to_the_edge() {
        let mut lint = tool("command", "npm run lint", "failed");
        lint["exit"] = 1.into();
        lint["ms"] = 4_000.into();
        assert_eq!(
            drawn(lint.clone(), false, 58),
            [format!(
                "12:44  × Run    npm run lint{}exit 1 · 4.0s",
                " ".repeat(17)
            )]
        );
        assert_eq!(
            drawn(lint, false, 38),
            [format!("× Run   npm run lint{}exit 1", " ".repeat(12))]
        );
        let build = tool("command", "npm run build", "running");
        assert_eq!(
            drawn(build.clone(), false, 58),
            [format!(
                "12:44  ◐ Run    npm run build{}running 41s",
                " ".repeat(18)
            )]
        );
        assert_eq!(
            drawn(build, false, 38),
            [format!("◐ Run   npm run build{}41s", " ".repeat(14))]
        );
        // A fact that would leave the title nothing to be known by goes.
        let mut read = tool("read", "src/checkout/address-form.tsx", "ok");
        read["output"] = "x\n".repeat(212).into();
        assert_eq!(drawn(read.clone(), false, 22), ["✓ Read  address-form.…"]);
        assert_eq!(drawn(read, false, 30), ["✓ Read  address-fo…  212 lines"]);
        // A long fact leaves the title half the row.
        let mut ended = tool("command", "npm run build:all", "ended");
        ended["why"] = "the runner stopped before the result came".into();
        assert_eq!(
            drawn(ended, false, 38),
            ["◇ Run   npm run buil…  the runner sto…"]
        );
        // A short title leaves the fact every cell it does not need itself.
        let mut ended = tool("command", "make", "ended");
        ended["why"] = "the runner stopped before the result came".into();
        assert_eq!(
            drawn(ended, false, 38),
            ["◇ Run   make  the runner stopped befo…"]
        );
    }

    /// The picked step stands on a band as wide as the view, and where none can draw a mark says it.
    #[test]
    fn head_line_marks_the_picked_step() {
        let step = RunStep {
            record: serde_json::from_value(tool("command", "npm test", "ok")).expect("a record"),
            ..RunStep::default()
        };
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let fill = look.fill(Surface::Selection);
        assert!(fill.is_some());
        let line = head_line(&step, true, 0, |_| 0, 38, &look);
        assert_eq!(line.width(), 38);
        assert!(line.spans.iter().all(|span| span.style.bg == fill));
        let ascii = Look::new(&SHEET, Tier::Rgb, false, true);
        let line = head_line(&step, true, 0, |_| 0, 38, &ascii).to_string();
        assert!(line.starts_with("+>Run   npm test"), "{line}");
    }

    /// Every record says by its mark alone how it stands, behind the reader's own clock time.
    #[test]
    fn head_line_marks_every_record() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let plan = |state| serde_json::json!({"type": "plan", "items": [{"state": state}]});
        let note = |level| serde_json::json!({"type": "note", "level": level, "text": "words"});
        for (record, mark) in [
            (tool("command", "make", "running"), "◐"),
            (tool("command", "make", "ok"), "✓"),
            (tool("command", "make", "failed"), "×"),
            (tool("command", "make", "denied"), "⊘"),
            (tool("command", "make", "ended"), "◇"),
            (
                serde_json::json!({"type": "thinking", "text": "words"}),
                "◦",
            ),
            (serde_json::json!({"type": "say", "text": "words"}), "●"),
            (serde_json::json!({"type": "task", "text": "words"}), "⎿"),
            (serde_json::json!({"type": "gap", "why": "unread"}), "◇"),
            (plan("now"), "◐"),
            (plan("done"), "✓"),
            (note("info"), "◦"),
            (note("warn"), "↻"),
            (note("error"), "×"),
        ] {
            let step = RunStep {
                since: parse_utc(AT),
                record: serde_json::from_value(record.clone()).expect("a record"),
                ..RunStep::default()
            };
            let line = head_line(&step, false, 0, |_| -13 * 3_600, 58, &look).to_string();
            assert!(
                line.starts_with(&format!("23:44  {mark} ")),
                "{record}: {line}"
            );
        }
    }

    /// The lines an edit added and removed draw in their own inks, so a diff reads at a glance.
    #[test]
    fn step_lines_ink_a_diff() {
        let mut edit = tool("edit", "one.rs", "ok");
        edit["files"] = serde_json::json!([{"path": "one.rs", "patch": "@@ -1 +1 @@\n-old\n+new"}]);
        let step = RunStep {
            record: serde_json::from_value(edit).expect("a record"),
            ..RunStep::default()
        };
        let rows = StepRows {
            lines: step_rows(&step, false, 38),
            ..StepRows::default()
        };
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let lines = step_lines(&step, &rows, false, 0, |_| 0, 38, &look);
        let ink = |at: usize| lines[at].spans.last().expect("words").style;
        assert_eq!(ink(1), look.role(|roles| roles.code_removed));
        assert_eq!(ink(2), look.role(|roles| roles.code_added));
        assert_ne!(ink(1), ink(2));
    }

    /// A folded step marks its count, an open one says what was cut without a mark to open it.
    #[test]
    fn step_lines_mark_only_what_can_be_opened() {
        let mut test = tool("command", "npm test", "ok");
        test["output"] = "one\ntwo".into();
        test["cut"] = serde_json::json!({"at": 1, "lines": 45, "chars": 900});
        assert_eq!(
            drawn(test.clone(), false, 38)[1..],
            ["  two", "  ▸ 46 more lines", ""]
        );
        assert_eq!(
            drawn(test, true, 38)[1..],
            ["  one", "  45 lines left out", "  two", ""]
        );
    }

    /// Each item of a plan keeps its own mark, also when the one before it takes two rows.
    #[test]
    fn step_lines_mark_every_item_of_a_plan() {
        let plan = serde_json::json!({"type": "plan", "items": [
            {"text": "Read the lookup client and its tests", "state": "done"},
            {"text": "Add a retry state", "state": "now"},
            {"text": "Test it", "state": "open"},
        ]});
        assert_eq!(
            drawn(plan.clone(), true, 30),
            [
                "◐ Plan  1 of 3 done",
                "  ✓ Read the lookup client",
                "    and its tests",
                "  ◐ Add a retry state",
                "  ◌ Test it",
                "",
            ]
        );
        assert_eq!(drawn(plan, false, 30)[1], "  ✓ Read the lookup client an…");
    }

    /// The label that a patch holds all changes of the run so far stays in the folded preview and
    /// in the open diff, and counts as no change.
    #[test]
    fn live_label_shows_folded_and_open() {
        let mut edit = tool("edit", "one.rs", "ok");
        edit["files"] = serde_json::json!([{
            "path": "one.rs", "change": "update",
            "patch": "# all changes so far\n@@ -1 +1 @@\n-old\n+new",
        }]);
        assert_eq!(
            drawn(edit.clone(), false, 38),
            [
                format!("✓ Edit  one.rs{}+1 -1", " ".repeat(19)).as_str(),
                "  all changes so far",
                "  - old",
                "  + new",
                "",
            ]
        );
        assert_eq!(
            drawn(edit, true, 38)[1..],
            [
                "  all changes so far",
                "  @@ 1,1 → 1,1 @@",
                "  - old",
                "  + new",
                ""
            ]
        );
    }

    /// No text of a run steers the terminal, hides a direction mark or draws past the width.
    #[test]
    fn step_lines_hold_hostile_text() {
        let texts: [String; 4] = [
            serde_json::from_str(r#""a\u001b[31mred\u001b[0m\u202etxt.exe\u200f""#)
                .expect("a text"),
            serde_json::from_str::<String>(r#""e\u0301\u2764\ufe0f""#)
                .expect("a text")
                .repeat(60),
            format!("宽{}", "字".repeat(80)),
            "y".repeat(5_000),
        ];
        for text in &texts {
            for width in [22, 38, 57, 78, 118] {
                for state in ["running", "ok", "failed", "denied", "ended", "new"] {
                    for (kind, open) in [("command", true), ("edit", false), ("read", true)] {
                        let mut record = tool(kind, &format!("src/{text}"), state);
                        record["output"] = text.as_str().into();
                        record["why"] = text.as_str().into();
                        record["files"] = serde_json::json!([{
                            "path": text, "change": text, "patch": format!("+{text}"),
                        }]);
                        for line in drawn(record, open, width) {
                            assert_eq!(plain_output(&line), line);
                            assert!(!line.contains("[31m"), "{line:?}");
                        }
                    }
                }
            }
        }
    }
}
