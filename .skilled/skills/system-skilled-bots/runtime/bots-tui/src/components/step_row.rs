// ───────────────────────────────────────────────────────────────────
// MODULE: Step Row
// ───────────────────────────────────────────────────────────────────

//! One step of a run: its mark, what it did, the fact at its right edge and the rows under it.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::ops::Range;

use ratatui::style::Style;
use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::markdown::{md_spans, thought_spans};
use crate::components::status_mark::{marker, state_color};
use crate::ids::EpochMs;
use crate::layout::live::{
    body_column, cut_to, drawn_head, has_bar, has_clock, has_took_row, head_room, is_boxed,
    is_final, text_column, verb_column, words_column,
};
use crate::model::{PlanItem, RunState, StepRecord};
use crate::state::{Fold, RunStep, StepLine, StepLineKind, StepRows};
use crate::style::look::{Look, Roles, Surface};
use crate::style::sheet::THINKING;
use crate::text::age::elapsed_label;
use crate::text::pad;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// How the first row of a step is drawn.
#[derive(Clone, Copy)]
struct HeadForm {
    /// The width whose facts the row carries, absent on a row without any.
    facts: Option<u16>,
    /// The form its words are chosen for, which leaves out the time a row under it gives.
    fold: Fold,
    /// Whether it stands in the box of a tool.
    boxed: bool,
    /// Whether that box has a ground, which then says the state of the picked step as well.
    grounded: bool,
}

/// One step drawn from its rows, one line for each of them. The rows of a tool's box stand on the
/// ground of its state from edge to edge, the picked one's as well.
pub fn step_lines(
    step: &RunStep,
    rows: &StepRows,
    picked: bool,
    now: EpochMs,
    offset: fn(EpochMs) -> i64,
    width: u16,
    look: &Look,
) -> Vec<Line<'static>> {
    let record = &step.record;
    let column = body_column(record, width);
    let room = usize::from(width).saturating_sub(words_column(record, width, rows.fold));
    let thinks = record.record == "thinking";
    let bar = has_bar(record, rows.fold);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let boxed = is_boxed(record, rows.fold);
    let ground = box_ground(record, rows.fold, look);
    let mut items = step.record.items.iter().flatten();
    let mut item = None;
    let form = HeadForm {
        facts: Some(width),
        // Without the row that gives the time the first one says it itself.
        fold: match rows.lines.iter().any(|row| row.kind == StepLineKind::Took) {
            true => rows.fold,
            false => Fold::default(),
        },
        boxed,
        grounded: ground.is_some(),
    };
    let mut draw = |row: &StepLine| {
        if row.kind == StepLineKind::Head {
            return head_row(step, picked, now, offset, width, look, form);
        }
        if row.kind == StepLineKind::Air && !thinks {
            return Line::default();
        }
        let mut spans = vec![Span::raw(" ".repeat(column))];
        if bar {
            // The bar says that a row is thought where neither the ink nor the head can.
            spans.push(Span::styled(
                look.glyph(|glyphs| glyphs.divider),
                look.role(|roles| roles.pane_rule),
            ));
            spans.push(Span::raw(" "));
        }
        if let Some(md) = &row.md {
            spans.extend(match thinks {
                true => thought_spans(look, md),
                false => md_spans(look, md, !rows.plain_code),
            });
            return Line::from(spans);
        }
        if row.kind == StepLineKind::Took && row.text.is_empty() {
            // The rows are kept while the clock goes on, so the time is worked out here.
            let time = step
                .since
                .map(|since| elapsed_label(now.saturating_sub(since)));
            let words = time.map_or("Running".to_string(), |time| format!("Elapsed {time}"));
            let ink = look.role(|roles| roles.box_text);
            spans.push(Span::styled(cut_to(&words, room, ellipsis), ink));
            return Line::from(spans);
        }
        let mut left = room;
        let mut ink = match boxed {
            true => box_ink(&step.record, row.kind, look),
            false => row_ink(&step.record, rows.open, row.kind, look),
        };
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
            left = left.saturating_sub(glyph.width() + 1);
        }
        let text = cut_to(&row.text, left, ellipsis);
        spans.extend(marked_spans(&row.text, text, &row.changed, ink, look));
        Line::from(spans)
    };
    rows.lines
        .iter()
        .map(|row| {
            if row.is_note() {
                return note_line(row, offset, width, look);
            }
            if row.is_blank() && step.record.record != "plan" {
                return Line::default();
            }
            on_ground(draw(row), width, ground)
        })
        .collect()
}

/// The ground of a tool's box: one while it runs, one when it worked and one when it did not. None
/// where no ground can draw, and the mark of the step then says it alone.
pub fn box_ground(record: &StepRecord, fold: Fold, look: &Look) -> Option<Style> {
    let pick = |roles: &Roles| match record.state.as_deref() {
        Some("running") => roles.box_running,
        Some("ok") => roles.box_done,
        _ => roles.box_failed,
    };
    is_boxed(record, fold).then(|| look.ground(pick)).flatten()
}

/// A line over a ground that reaches from edge to edge. A run of the line that brings a fill of its
/// own keeps it.
pub fn on_ground(mut line: Line<'static>, width: u16, ground: Option<Style>) -> Line<'static> {
    let Some(ground) = ground else {
        return line;
    };
    let blanks = usize::from(width).saturating_sub(line.width());
    line.spans.push(Span::raw(" ".repeat(blanks)));
    for span in &mut line.spans {
        span.style = ground.patch(span.style);
    }
    line
}

/// The words of a row in its ink, the parts an edit changed in reverse video. `text` is the row as
/// it was cut to its cells, so a part ends where the cut does.
fn marked_spans(
    whole: &str,
    text: String,
    changed: &[Range<usize>],
    ink: Style,
    look: &Look,
) -> Vec<Span<'static>> {
    let same = whole.chars().zip(text.chars()).take_while(|(a, b)| a == b);
    let kept: usize = same.map(|(c, _)| c.len_utf8()).sum();
    let mark = ink.patch(look.role(|roles| roles.word_changed));
    let mut spans = Vec::new();
    let mut from = 0;
    for part in changed.iter().filter(|part| part.start < kept) {
        let end = part.end.min(kept);
        spans.push(Span::styled(text[from..part.start].to_string(), ink));
        spans.push(Span::styled(text[part.start..end].to_string(), mark));
        from = end;
    }
    spans.push(Span::styled(text[from..].to_string(), ink));
    spans
}

/// One row the view says about the run, in the columns of the steps around it.
pub fn note_line(
    row: &StepLine,
    offset: fn(EpochMs) -> i64,
    width: u16,
    look: &Look,
) -> Line<'static> {
    let hint = look.role(|roles| roles.hint);
    let words = Span::styled(row.text.trim_start().to_string(), hint);
    let column = match row.kind {
        StepLineKind::Busy => return run_line(row, &RunState::Working, offset, width, look),
        StepLineKind::Asks => return run_line(row, &RunState::NeedsYou, offset, width, look),
        _ if row.text.is_empty() => return Line::default(),
        // It speaks of the whole run, so it stands left of the steps.
        StepLineKind::NoThinking => 1,
        _ => text_column(width).saturating_sub(2),
    };
    if row.text.starts_with(' ') {
        return Line::from(vec![Span::raw(" ".repeat(column + 2)), words]);
    }
    let mark = match row.kind {
        StepLineKind::NoThinking => look.glyph(|_| THINKING),
        _ => look.glyph(|glyphs| glyphs.list_bullet),
    };
    Line::from(vec![
        Span::raw(" ".repeat(column)),
        Span::styled(mark, hint),
        Span::raw(" "),
        words,
    ])
}

/// A row that reads as the run's next step: its clock time, the mark of the run, the verb, the
/// words and the fact at the right edge.
fn run_line(
    row: &StepLine,
    state: &RunState,
    offset: fn(EpochMs) -> i64,
    width: u16,
    look: &Look,
) -> Line<'static> {
    let ink = state_color(look, state);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let column = text_column(width);
    let (words, fact) = head_room(row.verb, &row.text, row.fact.width(), width, column);
    let words = cut_to(&row.text, words, ellipsis);
    let fact = cut_to(&row.fact, fact, ellipsis);
    let verb_ink = match row.kind {
        StepLineKind::Asks => ink,
        _ => look.role(|roles| roles.hint),
    };
    let mut spans = Vec::new();
    if has_clock(width) {
        spans.push(Span::styled(
            clock(row.at, offset),
            look.role(|roles| roles.row_meta),
        ));
        spans.push(Span::raw("  "));
    }
    spans.push(Span::styled(marker(state, look), ink));
    spans.push(Span::raw(" "));
    spans.push(Span::styled(pad(row.verb, verb_column(width)), verb_ink));
    spans.push(Span::styled(words, look.role(|roles| roles.row)));
    let used: usize = spans.iter().map(Span::width).sum();
    let gap = usize::from(width).saturating_sub(used + fact.width());
    spans.push(Span::raw(" ".repeat(gap)));
    spans.push(Span::styled(fact, ink));
    Line::from(spans)
}

/// The first row of a step: its clock time where the width has room for one, its mark, what it did
/// and the fact pinned to the right edge.
///
/// The time of a running step is worked out here, so the rows a caller keeps stay valid while it
/// counts. The picked step stands on the band every picked row of the app stands on, but in a box
/// it keeps the ground of its state, and its bold row and its clock time in reverse video say it is
/// picked, or its verb where a narrow row has no time. The talk names
/// each step with its shortest fact at every width, and the steps view has the rest.
pub fn head_line(
    step: &RunStep,
    picked: bool,
    now: EpochMs,
    offset: fn(EpochMs) -> i64,
    width: u16,
    look: &Look,
) -> Line<'static> {
    let form = HeadForm {
        facts: (step.record.record != "thinking").then_some(0),
        fold: Fold::default(),
        boxed: false,
        grounded: false,
    };
    head_row(step, picked, now, offset, width, look, form)
}

/// `head_line` with the facts a row of the width in `form` has room for, or without any. A place
/// that sets the words of a thought on its first row has no room for them.
fn head_row(
    step: &RunStep,
    picked: bool,
    now: EpochMs,
    offset: fn(EpochMs) -> i64,
    width: u16,
    look: &Look,
    form: HeadForm,
) -> Line<'static> {
    let band = look.on(Surface::Selection);
    let banded = picked && !form.grounded;
    let look = if banded { &band } else { look };
    let record = &step.record;
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let boxed = form.boxed;
    let meta = match boxed {
        // Where no band marks the picked step its whole row leads.
        true if picked && !banded => look.role(|roles| roles.turn_head),
        true => look.role(|roles| roles.box_text),
        false => look.role(|roles| roles.row_meta),
    };
    let mut words = drawn_head(record, width, form.fold);
    let facts = form.facts;
    words.facts = facts.map_or_else(Vec::new, |width| drawn_head(record, width, form.fold).facts);
    let state = record.state.as_deref().filter(|_| record.record == "tool");
    let (fact, fact_ink) = match state {
        // The row under its output gives the time of a command at work.
        Some("running") if has_took_row(record, form.fold) => (String::new(), meta),
        Some("running") => (
            running_label(step.since, now, facts.is_some_and(has_clock)),
            look.role(|roles| roles.mark_working),
        ),
        state => (
            words
                .facts
                .join(&format!(" {} ", look.glyph(|glyphs| glyphs.separator))),
            match state {
                Some("failed") if boxed => look.role(|roles| roles.box_error),
                Some("failed") => look.role(|roles| roles.turn_failed),
                _ => meta,
            },
        ),
    };
    let (title_room, fact_room) = head_room(
        words.verb,
        &words.title,
        fact.width(),
        width,
        body_column(record, width),
    );
    let title = cut_to(&words.title, title_room, ellipsis);
    let fact = cut_to(&fact, fact_room, ellipsis);

    let mut title_ink = match record.record.as_str() {
        "thinking" => look.role(|roles| roles.thought),
        "gap" => look.role(|roles| roles.hint),
        _ if boxed => look.role(|roles| roles.turn_head),
        _ => look.role(|roles| roles.row),
    };
    if picked {
        title_ink = title_ink
            .patch(look.role(|roles| roles.row_selected))
            .patch(look.role(|roles| roles.row_picked));
    }
    let (glyph, mark_ink) = match (step_mark(record, look), state) {
        ((glyph, _), Some("failed")) if boxed => (glyph, look.role(|roles| roles.box_error)),
        (mark, _) => mark,
    };
    let mut spans = Vec::new();
    // A mark of its own would touch the verb or move the row, so a cell the row has anyway says it.
    let pick = match picked && !banded {
        true => look.picked_cell(),
        false => meta,
    };
    if has_clock(width) {
        spans.push(Span::styled(clock(step.since, offset), pick));
        spans.push(Span::raw("  "));
    }
    let nested = look.glyph(|glyphs| glyphs.nested);
    let hint = match boxed {
        true => meta,
        false => look.role(|roles| roles.hint),
    };
    let glyph = match record.parent {
        Some(_) if has_clock(width) => {
            spans.push(Span::styled(nested, hint));
            spans.push(Span::raw(" "));
            Span::styled(glyph, mark_ink)
        }
        // A narrow row has one cell for a mark. The fact then says how the step ended.
        Some(_) => Span::styled(nested, hint),
        None => Span::styled(glyph, mark_ink),
    };
    spans.push(glyph);
    // The blank after the mark holds the focus mark where neither a band nor a ground draws.
    spans.push(match banded {
        true => Span::raw(look.focus_mark()),
        false => Span::raw(" "),
    });
    if !words.verb.is_empty() {
        let cells = pad(words.verb, verb_column(width));
        let (verb, blanks) = cells.split_at(words.verb.len());
        let ink = if has_clock(width) { hint } else { pick };
        spans.push(Span::styled(verb.to_string(), ink));
        spans.push(Span::styled(blanks.to_string(), hint));
    }
    spans.push(Span::styled(title, title_ink));
    let used: usize = spans.iter().map(Span::width).sum();
    if picked || !fact.is_empty() {
        let gap = usize::from(width).saturating_sub(used + fact.width());
        spans.push(Span::raw(" ".repeat(gap)));
        spans.push(Span::styled(fact, fact_ink));
    }
    if banded {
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
        "thinking" => return (look.glyph(|_| THINKING), hint),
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

/// The ink of a row in a tool's box. What it printed is quiet in every state, since the ground and
/// the mark already say how it ended.
fn box_ink(record: &StepRecord, kind: StepLineKind, look: &Look) -> Style {
    match (kind, record.state.as_deref()) {
        (StepLineKind::Removed, _) => look.role(|roles| roles.box_error),
        (StepLineKind::Added, _) => row_ink(record, true, kind, look),
        (StepLineKind::Body, Some("denied")) => look.role(|roles| roles.turn_text),
        _ => look.role(|roles| roles.box_text),
    }
}

/// The ink of a row under the first one.
fn row_ink(record: &StepRecord, open: bool, kind: StepLineKind, look: &Look) -> Style {
    match kind {
        StepLineKind::Added => look.role(|roles| roles.code_added),
        StepLineKind::Removed => look.role(|roles| roles.code_removed),
        StepLineKind::More | StepLineKind::Air | StepLineKind::Took => {
            look.role(|roles| roles.row_meta)
        }
        StepLineKind::Note | StepLineKind::NoThinking | StepLineKind::Busy | StepLineKind::Asks => {
            look.role(|roles| roles.hint)
        }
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

    use crate::layout::live::{fold_of, step_rows, step_rows_within};
    use crate::model::parse_utc;
    use crate::state::{Size, StepStore};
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
            ..StepRows::default()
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
                "✻",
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
            ["  one", "  (middle cut, 45 lines)", "  two", ""]
        );
    }

    /// A thought carries its bar on every row and its facts at the edge, and gives up the word for
    /// the time where cells are few. Its markdown is drawn and not spelled.
    #[test]
    fn step_lines_bar_a_thought() {
        let thought = serde_json::json!({"type": "thinking", "form": "summary", "ms": 12_400,
            "text": "**Looking at the form**\n\nIt has no error state yet.\n- one\n- two"});
        assert_eq!(
            drawn(thought.clone(), false, 58),
            [
                format!("12:44  ✻ Thinking{}summary · 12s", " ".repeat(28)).as_str(),
                "         │ Looking at the form",
                "         │ It has no error state yet.",
                "         │ • one",
                "         │ • two",
                "",
            ]
        );
        let narrow = drawn(thought.clone(), false, 30);
        assert_eq!(narrow[0], format!("✻ Thinking{}12s", " ".repeat(17)));
        assert_eq!(narrow[1], "  │ Looking at the form");
        let mut long = thought;
        long["text"] = (1..=9)
            .map(|n| format!("row {n}"))
            .collect::<Vec<_>>()
            .join("\n")
            .into();
        assert_eq!(drawn(long.clone(), false, 44)[7], "  │ ▸ 3 more lines");
        assert_eq!(drawn(long, true, 44)[9], "  │ row 9");
        let step_of = |record: serde_json::Value| RunStep {
            record: serde_json::from_value(record).expect("a record"),
            ..RunStep::default()
        };
        // The chat sets the words of a thought on this row, so no fact stands in their place.
        let look = Look::new(&SHEET, Tier::Rgb, false, true);
        let said = step_of(serde_json::json!({"type": "thinking", "form": "summary"}));
        let line = head_line(&said, false, 0, |_| 0, 38, &look).to_string();
        assert_eq!(line, "~ Thinking");
    }

    /// A subagent's step stands two cells in, and on a narrow row its mark says whose it is.
    #[test]
    fn step_lines_set_a_subagents_step_in() {
        let mut read = tool("read", "src/lookup/client.ts", "ok");
        read["output"] = "x\n".repeat(88).into();
        read["parent"] = "a".into();
        assert_eq!(
            drawn(read.clone(), false, 78),
            [format!(
                "12:44  ⎿ ✓ Read   src/lookup/client.ts{}88 lines",
                " ".repeat(32)
            )]
        );
        assert_eq!(
            drawn(read, false, 30),
            [format!("⎿ Read  client.ts{}88 lines", " ".repeat(5))]
        );
        let mut run = tool("command", "make", "ok");
        run["output"] = "built".into();
        run["parent"] = "a".into();
        assert_eq!(drawn(run, false, 78)[1], "           built");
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
                "  ✓ Read the lookup client and",
                "    its tests",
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

    /// One folded step as a window of this height draws it, with the ground its box stands on.
    fn drawn_in(
        record: serde_json::Value,
        height: u16,
        width: u16,
        look: &Look,
    ) -> (Vec<Line<'static>>, Option<Style>) {
        let mut store = StepStore::default();
        store.add(serde_json::from_value(record).expect("a record"));
        let step = store.steps.pop_front().expect("a step");
        let fold = fold_of(Size {
            cols: width + 2,
            rows: height,
        });
        let rows = StepRows {
            width,
            fold,
            lines: step_rows_within(&step, false, width, fold, false),
            ..StepRows::default()
        };
        let lines = step_lines(&step, &rows, false, 0, |_| 0, width, look);
        (lines, box_ground(&step.record, fold, look))
    }

    /// A command at work that printed says its clock under its output and not on its first row. One
    /// that printed nothing has no row under its first one, which then says the clock.
    #[test]
    fn step_lines_count_the_clock_of_a_running_box() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let drawn = |output: Option<&str>, now: EpochMs| -> Vec<String> {
            let mut record = tool("command", "npm test", "running");
            record["at"] = "1970-01-01T00:00:00.000Z".into();
            record.as_object_mut().expect("an object").remove("ms");
            if let Some(output) = output {
                record["output"] = output.into();
            }
            let mut store = StepStore::default();
            store.add(serde_json::from_value(record).expect("a record"));
            let step = store.steps.pop_front().expect("a step");
            let fold = fold_of(Size { cols: 80, rows: 24 });
            let rows = StepRows {
                width: 78,
                fold,
                lines: step_rows_within(&step, false, 78, fold, false),
                ..StepRows::default()
            };
            let lines = step_lines(&step, &rows, false, now, |_| 0, 78, &look);
            let lines = lines.iter().map(|line| line.to_string().trim().to_string());
            lines.filter(|line| !line.is_empty()).collect()
        };
        let printed = drawn(Some("one\ntwo"), 4_000);
        assert_eq!(printed[1..], ["one", "two", "Elapsed 4s"]);
        assert!(!printed[0].contains("running"), "{printed:?}");
        // The rows stay the same while the clock goes on.
        assert_eq!(drawn(Some("one\ntwo"), 65_000)[3], "Elapsed 1m 05s");
        let silent = drawn(None, 4_000);
        assert_eq!(silent.len(), 1, "{silent:?}");
        assert!(silent[0].ends_with("running 4s"), "{silent:?}");
    }

    /// A tool that runs, one that worked and one that failed stand on three grounds, and each ground
    /// covers every row of its box from edge to edge. Without colour the mark says the state.
    #[test]
    fn step_lines_ground_a_box_to_the_edge() {
        let record = |state: &str| {
            let mut record = tool("command", "npm test", state);
            record["output"] = "one\ntwo\nthree\nfour\nfive\nsix\nseven".into();
            record["ms"] = 1_100.into();
            record
        };
        let states = ["running", "ok", "failed"];
        for tier in [Tier::C256, Tier::Rgb] {
            let look = Look::new(&SHEET, tier, false, false);
            for (height, width) in [(24, 38), (24, 78), (40, 38), (40, 78)] {
                let mut grounds = Vec::new();
                for state in states {
                    let (mut lines, ground) = drawn_in(record(state), height, width, &look);
                    let ground = ground.and_then(|ground| ground.bg).expect("a ground");
                    let apart = lines.pop().expect("the row that sets the box apart");
                    assert_eq!(apart, Line::default(), "{state}");
                    assert!(lines.len() > 6, "{state}: {lines:?}");
                    for line in &lines {
                        assert_eq!(line.width(), usize::from(width), "{state}: {line}");
                        let same = line.spans.iter().all(|span| span.style.bg == Some(ground));
                        assert!(same, "{state}: {line:?}");
                    }
                    grounds.push(ground);
                }
                assert_ne!(grounds[0], grounds[1]);
                assert_ne!(grounds[1], grounds[2]);
                assert_ne!(grounds[0], grounds[2]);
            }
        }
        let plain = Look::new(&SHEET, Tier::C16, false, true);
        let marks = states.map(|state| {
            let (lines, ground) = drawn_in(record(state), 24, 38, &plain);
            assert_eq!(ground, None);
            lines[0].to_string().chars().next()
        });
        assert!(marks[0] != marks[1] && marks[1] != marks[2] && marks[0] != marks[2]);
    }

    /// The label of an edit that holds all changes so far stands once in its box, and no dots over
    /// the first lines say that others went before them. Two parts of a patch have dots between them.
    #[test]
    fn step_lines_label_an_edit_once_in_a_box() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let mut edit = tool("edit", "one.rs", "ok");
        edit["files"] = serde_json::json!([{
            "path": "one.rs", "change": "update",
            "patch": "# all changes so far\n@@ -1 +1 @@\n-old\n+new\n@@ -20 +20 @@\n-a\n+b",
        }]);
        let (lines, _) = drawn_in(edit, 24, 38, &look);
        let rows = lines.iter().map(|line| line.to_string());
        let rows: Vec<String> = rows.map(|row| row.trim_end().to_string()).collect();
        assert_eq!(
            rows[1..],
            [
                "  all changes so far",
                "  - 1 old",
                "  + 1 new",
                "      ...",
                "  -20 a",
                "  +20 b",
                ""
            ]
        );
    }

    /// The picked box keeps the ground of its state on every row. Its clock time stands in reverse
    /// video, or its verb on a narrow row, and no mark touches the verb. Without a ground it is
    /// picked as every other row is.
    #[test]
    fn step_lines_keep_the_ground_of_a_picked_box() {
        use ratatui::style::Modifier;
        for (tier, ascii, width) in [
            (Tier::Rgb, false, 78),
            (Tier::C256, false, 78),
            (Tier::Rgb, false, 38),
            (Tier::C16, false, 78),
            (Tier::Rgb, true, 78),
        ] {
            let look = Look::new(&SHEET, tier, false, ascii);
            for state in ["running", "ok", "failed"] {
                let mut store = StepStore::default();
                let record = tool("command", "npm test", state);
                store.add(serde_json::from_value(record).expect("a record"));
                let step = store.steps.pop_front().expect("a step");
                let fold = fold_of(Size { cols: 80, rows: 24 });
                let rows = StepRows {
                    width,
                    fold,
                    lines: step_rows_within(&step, false, width, fold, false),
                    ..StepRows::default()
                };
                let draw = |picked| step_lines(&step, &rows, picked, 0, |_| 0, width, &look);
                let head = draw(true).remove(0);
                let plain = draw(false).remove(0);
                assert_ne!(head, plain, "{tier:?} {state}");
                let Some(ground) = box_ground(&step.record, fold, &look) else {
                    continue;
                };
                assert_eq!(head.to_string(), plain.to_string(), "{state}");
                let same = head.spans.iter().all(|span| span.style.bg == ground.bg);
                assert!(same, "{tier:?} {state}: {head:?}");
                let turned = head.spans.iter();
                let turned =
                    turned.filter(|span| span.style.add_modifier.contains(Modifier::REVERSED));
                let turned: Vec<&str> = turned.map(|span| span.content.as_ref()).collect();
                let wanted = if width == 78 { "     " } else { "Run" };
                assert_eq!(turned, [wanted], "{state}");
            }
        }
    }

    /// Text of a run that stands in a box stays plain, keeps to the width and hides no direction mark.
    #[test]
    fn step_lines_hold_hostile_text_in_a_box() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let texts: [String; 3] = [
            serde_json::from_str(
                r#""a\u001b[31mred\u001b[0m\u202etxt.exe\u200f\n\u001b]0;t\u0007b""#,
            )
            .expect("a text"),
            serde_json::from_str::<String>(r#""e\u0301\u2764\ufe0f""#)
                .expect("a text")
                .repeat(60),
            format!("宽{}", "字".repeat(80)),
        ];
        for text in &texts {
            for (height, width) in [(24, 22), (40, 38), (24, 78), (40, 118)] {
                for state in ["running", "ok", "failed", "denied", "ended", "new"] {
                    for kind in ["command", "edit", "read"] {
                        let mut record = tool(kind, &format!("src/{text}"), state);
                        record["output"] = text.as_str().into();
                        record["why"] = text.as_str().into();
                        record["files"] = serde_json::json!([{
                            "path": text, "change": text,
                            "patch": format!("@@ -1 +1 @@\n-{text}\n+x{text}"),
                        }]);
                        for line in drawn_in(record, height, width, &look).0 {
                            assert!(line.width() <= usize::from(width), "{width}: {line}");
                            let line = line.to_string();
                            assert_eq!(plain_output(&line), line);
                            assert!(!line.contains("[31m"), "{line:?}");
                        }
                    }
                }
            }
        }
    }
}
