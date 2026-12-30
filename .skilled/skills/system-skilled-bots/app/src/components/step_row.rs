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

use crate::components::highlight::{diff_code_ink, token_style};
use crate::components::markdown::{md_spans, thought_spans};
use crate::components::status_mark::{marker, state_color};
use crate::ids::EpochMs;
use crate::layout::chat::groups::{command_facts, group_sentence_parts, group_state};
use crate::layout::live::{
    body_column, cut_to, drawn_head, has_bar, has_clock, has_took_row, head_room, is_boxed,
    is_final, text_column, verb_column, words_column,
};
use crate::model::{PlanItem, RunState, StepFile, StepRecord};
use crate::state::{Fold, PagePart, RunStep, StepLine, StepLineKind, StepRows};
use crate::style::look::{Look, Roles, Surface};
use crate::style::sheet::{DETAIL_LAST, DETAIL_MORE, DIFF_BAR, THINKING};
use crate::text::age::elapsed_label;
use crate::text::highlight::{lang_of_path, tokens, Lang, Token};
use crate::text::{pad, printable};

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
        "tool" => tool_state(record),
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

/// The state a tool record draws its mark in, the reading `step_mark` takes for a tool.
fn tool_state(record: &StepRecord) -> RunState {
    match record.state.as_deref() {
        Some("running") => RunState::Working,
        Some("ok") => RunState::Done,
        Some("failed") => RunState::Failed,
        Some("denied") => RunState::Stopped,
        _ => RunState::Unknown(String::new()),
    }
}

/// The dot a quiet line opens with: the dot a reply's mark draws, in the ink of the state the
/// line reads. A running call therefore never wears the ink of a reply's mark, and a failed
/// group reads red even while another of its calls runs.
fn quiet_dot(state: &RunState, look: &Look) -> Span<'static> {
    Span::styled(look.glyph(|glyphs| glyphs.reply), state_color(look, state))
}

/// The line of a folded group of calls: the dot of the group's state, the sentence the calls
/// read as one, and the quiet hint with the key that opens them. The count of the calls that
/// failed stands in the error ink. When the width runs out the hint goes first, whole and never
/// cut in the middle — the long hint first, then the short one where it fits — then the words
/// that count the calls are cut with the ellipsis, and the counts of the calls that did not work
/// stay whole as long as they fit the row at all.
pub fn group_line(steps: &[&RunStep], width: u16, look: &Look) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let dot = quiet_dot(&group_state(steps), look);
    let lead = dot.width() + 1;
    let room = usize::from(width).saturating_sub(lead);
    let (words, failed, rest) = group_sentence_parts(steps);
    let counts_width = failed.width() + rest.width();
    // The hint stands only where the whole sentence fits beside it, and goes whole otherwise.
    // Where the long hint does not fit, the short one stands when it does.
    let hint = toggle_hint(room.saturating_sub(words.width() + counts_width));
    let room = room.saturating_sub(hint.width());
    // The counts of what did not work stay whole while the row holds them at all.
    let counts_room = counts_width.min(room);
    let failed = cut_to(&failed, failed.width().min(counts_room), ellipsis);
    let rest = cut_to(
        &rest,
        rest.width().min(counts_room.saturating_sub(failed.width())),
        ellipsis,
    );
    let words = cut_to(
        &words,
        room.saturating_sub(failed.width() + rest.width()),
        ellipsis,
    );
    let mut spans = vec![
        dot,
        Span::raw(" "),
        Span::styled(words, look.role(|roles| roles.row)),
    ];
    let (joint, failed) = failed.split_at(
        failed
            .find(|c: char| c.is_ascii_digit())
            .unwrap_or(failed.len()),
    );
    if !joint.is_empty() {
        spans.push(Span::styled(
            joint.to_string(),
            look.role(|roles| roles.row),
        ));
    }
    if !failed.is_empty() {
        spans.push(Span::styled(
            failed.to_string(),
            look.role(|roles| roles.turn_failed),
        ));
    }
    if !rest.is_empty() {
        spans.push(Span::styled(rest, look.role(|roles| roles.row)));
    }
    if !hint.is_empty() {
        spans.push(Span::styled(hint, look.role(|roles| roles.hint)));
    }
    Line::from(spans)
}

/// The words that name the key that opens and folds the output, as long as `room` holds them
/// whole: the long words first, then the short ones, then none.
fn toggle_hint(room: usize) -> &'static str {
    [" (Ctrl+O to toggle)", " (Ctrl+O)"]
        .into_iter()
        .find(|hint| hint.width() <= room)
        .unwrap_or_default()
}

/// One call on the quiet page, as a single line: its dot, the verb and what it did, and at the
/// right edge how long it took, or the count and clock of a call still at work. How it ended and
/// what it printed stand on the rows under it. A long title is cut; the facts stay whole while the
/// row holds them.
pub fn call_line(step: &RunStep, now: EpochMs, width: u16, look: &Look) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let record = &step.record;
    let head = drawn_head(record, width, Fold::default());
    let facts = match record.state.as_deref() {
        Some("running") | None => command_facts(step, now).join(&format!(" {separator} ")),
        _ => took_seconds(record),
    };
    let dot = quiet_dot(&tool_state(record), look);
    let verb = match head.verb.is_empty() {
        true => String::new(),
        false => format!("{} ", head.verb),
    };
    // The facts end one cell before the edge.
    let edge = usize::from(width).saturating_sub(1);
    let room = edge.saturating_sub(dot.width() + 1 + verb.width());
    let fact_room = facts.width().min(room);
    let title_room = room.saturating_sub(fact_room + usize::from(!facts.is_empty()));
    let title = cut_to(&printable(&head.title), title_room, ellipsis);
    let fact = cut_to(&facts, fact_room, ellipsis);
    // A command, a path and an address are things to point at; the name of any other tool is words.
    let title_ink = match record.kind.as_deref() {
        Some("command" | "read" | "edit" | "search" | "web") => look.role(|roles| roles.md_bullet),
        _ => look.role(|roles| roles.row),
    };
    let mut spans = vec![dot, Span::raw(" ")];
    if !verb.is_empty() {
        // The name of the tool stands out in the bold ink.
        spans.push(Span::styled(verb, look.role(|roles| roles.md_bold)));
    }
    spans.push(Span::styled(title, title_ink));
    if !fact.is_empty() {
        let used: usize = spans.iter().map(Span::width).sum();
        let gap = edge.saturating_sub(used + fact.width());
        spans.push(Span::raw(" ".repeat(gap)));
        spans.push(Span::styled(fact, look.role(|roles| roles.row_meta)));
    }
    Line::from(spans)
}

/// How long a finished call took, to the nearest second. Nothing where the time is not known or
/// rounds to none.
fn took_seconds(record: &StepRecord) -> String {
    let seconds = record.ms.map_or(0, |ms| ms.saturating_add(500) / 1_000);
    match seconds {
        0 => String::new(),
        seconds => elapsed_label(i64::try_from(seconds.saturating_mul(1_000)).unwrap_or(i64::MAX)),
    }
}

/// The rows under a call on the quiet page, without a box: how it ended, what it printed and the
/// change it made. Every other row draws blank.
///
/// `lang` is the language of the file the rows belong to where the caller knows it, and None
/// where it does not, so the code of those rows draws in the plain ink.
pub fn diff_lines(
    rows: &[StepLine],
    width: u16,
    look: &Look,
    lang: Option<Lang>,
) -> Vec<Line<'static>> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    rows.iter()
        .map(|row| page_line(row, width, ellipsis, look, lang))
        .collect()
}

/// One row under a call on the page: its branch, the line beside it or the indent of what the call
/// printed. Every row ends one cell before the edge.
fn page_line(
    row: &StepLine,
    width: u16,
    ellipsis: &str,
    look: &Look,
    lang: Option<Lang>,
) -> Line<'static> {
    let edge = usize::from(width).saturating_sub(1);
    let meta = look.role(|roles| roles.row_meta);
    let rule_ink = look.role(|roles| roles.pane_rule);
    let branch = |glyph: &str| Span::styled(format!("{glyph} "), rule_ink);
    let stem = || branch(look.glyph(|glyphs| glyphs.divider));
    let words = |text: &str, used: usize| cut_to(text, edge.saturating_sub(used), ellipsis);
    let spans = match row.part {
        PagePart::Summary { last, failed, hint } => {
            let lead = match last {
                true => look.glyph(|_| DETAIL_LAST),
                false => look.glyph(|_| DETAIL_MORE),
            };
            let lead_ink = match failed {
                true => look.role(|roles| roles.turn_failed),
                false => meta,
            };
            let mut spans = vec![branch(lead)];
            spans.extend(fact_spans(&words(&row.fact, 2), lead_ink, look));
            let used: usize = spans.iter().map(Span::width).sum();
            let text = words(&row.text, used);
            let used = used + text.width();
            spans.push(Span::styled(text, meta));
            if hint {
                spans.push(Span::styled(toggle_hint(edge.saturating_sub(used)), meta));
            }
            spans
        }
        PagePart::Running => {
            let mut spans = vec![branch(look.glyph(|_| DETAIL_LAST))];
            let fact = words(&row.fact, 2);
            let title = words(&row.text, 2 + fact.width() + 1);
            let gap = edge.saturating_sub(2 + title.width() + fact.width());
            spans.push(Span::styled(title, look.role(|roles| roles.md_bullet)));
            spans.push(Span::raw(" ".repeat(gap)));
            spans.push(Span::styled(fact, meta));
            spans
        }
        PagePart::Stem => vec![stem(), Span::styled(words(&row.text, 2), meta)],
        PagePart::Rule => {
            let rule = look
                .glyph(|glyphs| glyphs.rule)
                .repeat(edge.saturating_sub(2));
            vec![stem(), Span::styled(rule, rule_ink)]
        }
        PagePart::Code => return code_line(row, width, ellipsis, look, lang, stem()),
        PagePart::Output { failed, crossed } => {
            let text = words(&row.text, 2);
            let mut spans = vec![Span::raw("  ")];
            match failed {
                true => spans.extend(failed_output_ink(&text, crossed, look)),
                false => spans.push(Span::styled(text, meta)),
            }
            spans
        }
        PagePart::Above => {
            let mark = look.glyph(|glyphs| glyphs.fold_closed);
            let text = words(&row.text, 3 + mark.width());
            vec![Span::styled(format!("  {mark} {text}"), meta)]
        }
        PagePart::None => Vec::new(),
    };
    Line::from(spans)
}

/// One line of a change beside the stem: a bar where it changed, its number and sign, and its code
/// on the ground of what happened to it, out to the edge.
fn code_line(
    row: &StepLine,
    width: u16,
    ellipsis: &str,
    look: &Look,
    lang: Option<Lang>,
    stem: Span<'static>,
) -> Line<'static> {
    let edge = usize::from(width).saturating_sub(1);
    let meta = look.role(|roles| roles.row_meta);
    let (row_ground, gutter_ground, word_ground, sign_ink) = diff_grounds(row.kind, look);
    let changed = matches!(row.kind, StepLineKind::Added | StepLineKind::Removed);
    let ink = match changed {
        true => sign_ink,
        false => meta,
    };
    let bar = match changed {
        true => look.glyph(|_| DIFF_BAR),
        false => " ",
    };
    let mut spans = vec![
        stem,
        Span::styled(bar, ink),
        grounded(&format!("{} ", row.fact), ink, gutter_ground),
        Span::styled(
            look.glyph(|glyphs| glyphs.divider),
            look.role(|roles| roles.pane_rule),
        ),
    ];
    let used: usize = spans.iter().map(Span::width).sum();
    let room = edge.saturating_sub(used);
    let code = cut_to(&row.text, room.saturating_sub(2), ellipsis);
    let mut tail = vec![grounded("  ", meta, row_ground)];
    if changed {
        // The cut keeps a prefix of the line, so a changed part ends where the cut does.
        let kept: usize = row
            .text
            .chars()
            .zip(code.chars())
            .take_while(|(a, b)| a == b)
            .map(|(c, _)| c.len_utf8())
            .sum();
        tail.extend(token_spans(
            &code[..kept],
            0,
            &row.changed,
            lang,
            word_ground,
            look,
        ));
        tail.push(grounded(&code[kept..], sign_ink, None));
    } else {
        tail.push(Span::styled(code, meta));
    }
    let mut tail = Line::from(tail);
    if changed {
        tail = on_ground(tail, u16::try_from(room).unwrap_or(u16::MAX), row_ground);
    }
    spans.extend(tail.spans);
    Line::from(spans)
}

/// The inks of one line a failed call printed. A line that opens on a cross is red whole. On any
/// other only a count of failures above none is, so a clean count stays quiet.
fn failed_output_ink(text: &str, crossed: bool, look: &Look) -> Vec<Span<'static>> {
    let meta = look.role(|roles| roles.row_meta);
    let red = look.role(|roles| roles.turn_failed);
    if crossed {
        return vec![Span::styled(text.to_string(), red)];
    }
    let mut spans = Vec::new();
    let mut from = 0;
    for (at, word) in text.match_indices(" failed") {
        let end = at + word.len();
        // A comma inside the digits belongs to the count.
        let mut start = text[..at]
            .rfind(|c: char| !c.is_ascii_digit() && c != ',')
            .map_or(0, |i| {
                i + text[i..].chars().next().map_or(1, char::len_utf8)
            });
        start = at - text[start..at].trim_start_matches(',').len();
        let count = &text[start..at];
        // A digit that ends a name or a version is no count.
        let stands_alone = !text[..start].ends_with(|c: char| c.is_alphanumeric() || c == '.');
        let whole_word = !text[end..].starts_with(char::is_alphanumeric);
        if stands_alone && whole_word && count.bytes().any(|b| b.is_ascii_digit() && b != b'0') {
            spans.push(Span::styled(text[from..start].to_string(), meta));
            spans.push(Span::styled(text[start..end].to_string(), red));
            from = end;
        }
    }
    spans.push(Span::styled(text[from..].to_string(), meta));
    spans.retain(|span| !span.content.is_empty());
    spans
}

/// The grounds of one row of a change, and the ink of its sign: the row's, the gutter's and the
/// words the edit changed.
fn diff_grounds(
    kind: StepLineKind,
    look: &Look,
) -> (Option<Style>, Option<Style>, Option<Style>, Style) {
    match kind {
        StepLineKind::Removed => (
            look.ground(|roles| roles.del_row),
            look.ground(|roles| roles.del_gutter),
            look.ground(|roles| roles.del_word),
            token_style(look, Token::Removed),
        ),
        StepLineKind::Added => (
            look.ground(|roles| roles.add_row),
            look.ground(|roles| roles.add_gutter),
            look.ground(|roles| roles.add_word),
            token_style(look, Token::Added),
        ),
        _ => (None, None, None, look.role(|roles| roles.row_meta)),
    }
}

/// The spans of the code of a diff row after its gutter: every run in the ink of its token in
/// the row's language, on the stronger ground where the edit changed the words. A row whose
/// file names no language draws its code in the plain ink. `base` is the byte offset the code
/// starts at in the row text, which the changed parts are counted in.
fn token_spans(
    code: &str,
    base: usize,
    changed: &[Range<usize>],
    lang: Option<Lang>,
    word_ground: Option<Style>,
    look: &Look,
) -> Vec<Span<'static>> {
    // The runs of the language as byte ranges over the row text, and one plain run over the
    // whole code where no language names it.
    let mut runs: Vec<(Range<usize>, Token)> = Vec::new();
    let mut at = base;
    if let Some(lang) = lang {
        for (run, token) in tokens(lang, code) {
            let end = at + run.len();
            runs.push((at..end, token));
            at = end;
        }
    }
    if runs.is_empty() && !code.is_empty() {
        runs.push((base..base + code.len(), Token::Plain));
    }
    // The parts the edit changed, kept inside the code the cut left.
    let end = base + code.len();
    let changed: Vec<Range<usize>> = changed
        .iter()
        .map(|part| part.start.max(base)..part.end.min(end))
        .filter(|part| part.start < part.end)
        .collect();
    // A span breaks where a run of the language breaks and where a changed part begins or ends.
    let mut bounds: Vec<usize> = vec![base, end];
    for (range, _) in &runs {
        bounds.push(range.start);
        bounds.push(range.end);
    }
    for part in &changed {
        bounds.push(part.start);
        bounds.push(part.end);
    }
    bounds.sort_unstable();
    bounds.dedup();
    bounds
        .windows(2)
        .map(|pair| {
            let (start, end) = (pair[0], pair[1]);
            let token = runs
                .iter()
                .find(|(range, _)| range.start <= start && end <= range.end)
                .map_or(Token::Plain, |(_, token)| *token);
            let ground = match changed
                .iter()
                .any(|part| part.start <= start && end <= part.end)
            {
                true => word_ground,
                false => None,
            };
            grounded(
                &code[start - base..end - base],
                diff_code_ink(look, token),
                ground,
            )
        })
        .collect()
}

/// The language the code of a row of an edit draws in, from the file the row belongs to. An
/// edit of one file gives every row the language of that file's path. An edit of several files
/// gives a row the language of the file it names, and none where it names no file, so the code
/// of a row that does not say its file draws plain.
pub fn edit_lang(step: &RunStep, row: &StepLine) -> Option<Lang> {
    let files = step.record.files.as_deref().unwrap_or_default();
    let patched: Vec<&StepFile> = files.iter().filter(|file| file.patch.is_some()).collect();
    match patched.as_slice() {
        [] => None,
        [one] => lang_of_path(&one.path),
        many => {
            let words = row.text.trim();
            many.iter()
                .find(|file| words == file.path || words.ends_with(&format!(" {}", file.path)))
                .and_then(|file| lang_of_path(&file.path))
        }
    }
}

/// The fact at the right edge of a head as spans: a count that opens on `+` draws in the added
/// ink and one that opens on `-` in the removed ink, so the head of an edit says what it did in
/// the inks its rows draw in. Any other word keeps the ink it is given.
pub fn fact_spans(fact: &str, ink: Style, look: &Look) -> Vec<Span<'static>> {
    let mut spans = Vec::new();
    for piece in fact.split_inclusive(' ') {
        let word = piece.trim_end_matches(' ');
        let blank = &piece[word.len()..];
        let count = |sign: u8| {
            word.len() > 1
                && word.as_bytes()[0] == sign
                && word[1..].bytes().all(|b| b.is_ascii_digit())
        };
        let word_ink = if count(b'+') {
            token_style(look, Token::Added)
        } else if count(b'-') {
            token_style(look, Token::Removed)
        } else {
            ink
        };
        if !word.is_empty() {
            spans.push(Span::styled(word.to_string(), word_ink));
        }
        if !blank.is_empty() {
            spans.push(Span::styled(blank.to_string(), ink));
        }
    }
    spans
}

/// A span in an ink, on a ground where the look draws one.
fn grounded(text: &str, ink: Style, ground: Option<Style>) -> Span<'static> {
    match ground {
        Some(ground) => Span::styled(text.to_string(), ink.patch(ground)),
        None => Span::styled(text.to_string(), ink),
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::layout::live::{fold_of, page_tool_rows, step_rows, step_rows_within};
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

    /// The step one JSON record gives once the store has cleaned it, at the fixed clock.
    fn stored(record: serde_json::Value) -> RunStep {
        let mut store = StepStore::default();
        let mut record = record;
        record["at"] = AT.into();
        store.add(serde_json::from_value(record).expect("a record"));
        store.steps.pop_front().expect("a step")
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
                "∴",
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
            ["  one", "  45 lines cut here", "  two", ""]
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
                format!("12:44  ∴ Thinking{}summary · 12s", " ".repeat(28)).as_str(),
                "         │ Looking at the form",
                "         │ It has no error state yet.",
                "         │ • one",
                "         │ • two",
                "",
            ]
        );
        let narrow = drawn(thought.clone(), false, 30);
        assert_eq!(narrow[0], format!("∴ Thinking{}12s", " ".repeat(17)));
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

    /// A folded group of four calls with one failure draws the dot of a failure and says how
    /// many failed, and a failure wins the dot even while another call of the group runs.
    #[test]
    fn a_folded_group_of_four_with_one_failure_draws_a_red_dot_and_1_failed() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let failed = look.role(|roles| roles.mark_failed).fg;
        assert_ne!(failed, look.role(|roles| roles.mark_done).fg);
        let steps = [
            stored(tool("read", "src/a.rs", "ok")),
            stored(tool("read", "src/b.rs", "ok")),
            stored(tool("command", "make", "ok")),
            stored(tool("command", "make test", "failed")),
        ];
        let row: Vec<&RunStep> = steps.iter().collect();
        let line = group_line(&row, 78, &look);
        let text = line.to_string();
        assert!(
            text.contains("Read 2 files, ran 2 shell commands"),
            "{text}"
        );
        assert!(text.contains("1 failed"), "{text}");
        assert!(text.contains("Ctrl+O"), "{text}");
        assert!(line.width() <= 78, "{text}");
        assert_eq!(line.spans[0].content, look.glyph(|glyphs| glyphs.reply));
        assert_eq!(line.spans[0].style.fg, failed, "{text}");
        // The failed call sets the dot while another call still runs.
        let steps = [
            stored(tool("command", "make", "running")),
            stored(tool("command", "make test", "failed")),
        ];
        let row: Vec<&RunStep> = steps.iter().collect();
        let line = group_line(&row, 78, &look);
        let text = line.to_string();
        assert!(text.contains("1 failed"), "{text}");
        assert_eq!(line.spans[0].style.fg, failed, "{text}");
        assert_ne!(
            line.spans[0].style.fg,
            look.role(|roles| roles.mark_working).fg,
            "{text}"
        );
    }

    /// The count of the calls that failed stands in the error ink, apart from the words that
    /// count the calls and from the counts of the calls that were denied or stopped.
    #[test]
    fn the_failed_count_stands_in_the_error_ink() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let steps = [
            stored(tool("read", "src/a.rs", "ok")),
            stored(tool("command", "make test", "failed")),
            stored(tool("command", "make", "denied")),
        ];
        let row: Vec<&RunStep> = steps.iter().collect();
        let line = group_line(&row, 90, &look);
        let text = line.to_string();
        let failed = line
            .spans
            .iter()
            .find(|span| span.content == "1 failed")
            .unwrap_or_else(|| panic!("no failed count in {text:?}"));
        assert_eq!(
            failed.style.fg,
            look.role(|roles| roles.turn_failed).fg,
            "{text}"
        );
        let denied = line
            .spans
            .iter()
            .find(|span| span.content == " · 1 denied")
            .unwrap_or_else(|| panic!("no denied count in {text:?}"));
        assert_eq!(denied.style.fg, look.role(|roles| roles.row).fg, "{text}");
        assert_ne!(failed.style.fg, denied.style.fg, "{text}");
    }

    /// Where the long key hint does not fit, the shorter hint stands when it does, whole and
    /// never cut in the middle, and goes alone where even it does not fit.
    #[test]
    fn the_short_key_hint_stands_where_the_long_one_does_not() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let dot = look.glyph(|glyphs| glyphs.reply);
        let steps = [
            stored(tool("read", "src/a.rs", "ok")),
            stored(tool("read", "src/b.rs", "ok")),
        ];
        let row: Vec<&RunStep> = steps.iter().collect();
        assert_eq!(
            group_line(&row, 40, &look).to_string(),
            format!("{dot} Read 2 files (Ctrl+O to toggle)")
        );
        assert_eq!(
            group_line(&row, 30, &look).to_string(),
            format!("{dot} Read 2 files (Ctrl+O)")
        );
        assert_eq!(
            group_line(&row, 22, &look).to_string(),
            format!("{dot} Read 2 files")
        );
    }

    /// The count of the calls that did not work outlives the key hint: as the width runs out
    /// the hint goes first, whole and never cut in the middle, then the words that count the
    /// calls are cut with the ellipsis, and the failed count stays whole as long as it fits the
    /// row at all.
    #[test]
    fn the_failed_count_outlives_the_key_hint() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let dot = look.glyph(|glyphs| glyphs.reply);
        let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
        let steps = [
            stored(tool("read", "src/a.rs", "ok")),
            stored(tool("read", "src/b.rs", "ok")),
            stored(tool("command", "make", "ok")),
            stored(tool("command", "make test", "failed")),
        ];
        let row: Vec<&RunStep> = steps.iter().collect();
        for (width, expected) in [
            (
                80,
                format!("{dot} Read 2 files, ran 2 shell commands · 1 failed (Ctrl+O to toggle)"),
            ),
            (
                46,
                format!("{dot} Read 2 files, ran 2 shell comman{ellipsis} · 1 failed"),
            ),
            (32, format!("{dot} Read 2 files, ran {ellipsis} · 1 failed")),
            (20, format!("{dot} Read 2{ellipsis} · 1 failed")),
        ] {
            let line = group_line(&row, width, &look);
            let text = line.to_string();
            assert_eq!(text, expected, "{width}: {text}");
            assert!(line.width() <= usize::from(width), "{width}: {text}");
            // The failed count stands whole at every width, and the hint is never cut midway.
            assert!(text.contains("1 failed"), "{width}: {text}");
            assert!(
                !text.contains("Ctrl") || text.contains("(Ctrl+O to toggle)"),
                "{width}: the hint is cut in the middle: {text}"
            );
        }
    }

    /// A running command line holds its line count and its clock; an ended one says how long it
    /// took and leaves the count to the row under it.
    #[test]
    fn a_running_command_line_holds_its_clock_and_its_line_count() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let since = parse_utc(AT).expect("a fixed clock");
        let output = (1..=14)
            .map(|line| format!("line {line}"))
            .collect::<Vec<_>>()
            .join("\n");
        let mut running = tool("command", "npm test", "running");
        running["output"] = output.clone().into();
        let step = stored(running);
        let line = call_line(&step, since + 4_000, 60, &look);
        let text = line.to_string();
        assert!(text.contains("npm test"), "{text}");
        assert!(text.contains("14 lines"), "{text}");
        assert!(text.ends_with("4s"), "{text}");
        assert!(line.width() <= 59, "{text}");
        let mut done = tool("command", "npm test", "ok");
        done["output"] = output.into();
        done["ms"] = 1_500.into();
        let step = stored(done);
        let line = call_line(&step, since + 4_000, 60, &look);
        let text = line.to_string();
        assert!(!text.contains("lines"), "{text}");
        assert!(text.ends_with(" 2s"), "{text}");
        assert_eq!(line.width(), 59, "{text}");
    }

    /// The lines of code of an opened edit, as the page lays them out.
    fn code_rows(step: &RunStep) -> Vec<StepLine> {
        page_tool_rows(step, true, 80, 40)
            .into_iter()
            .filter(|row| row.part == PagePart::Code)
            .collect()
    }

    /// Only the rows of a diff carry a ground: an added row on the added grounds and a removed
    /// row on the removed ones, each with its changed word on the stronger ground, and every
    /// other row on none. A changed word draws in the ink of its token in the row's language,
    /// not in the ink of the row's sign.
    #[test]
    fn only_diff_rows_carry_a_ground() {
        for tier in [Tier::C256, Tier::Rgb] {
            let look = Look::new(&SHEET, tier, false, false);
            let add_row = look
                .ground(|roles| roles.add_row)
                .and_then(|style| style.bg);
            let add_gutter = look
                .ground(|roles| roles.add_gutter)
                .and_then(|style| style.bg);
            let add_word = look
                .ground(|roles| roles.add_word)
                .and_then(|style| style.bg);
            let del_row = look
                .ground(|roles| roles.del_row)
                .and_then(|style| style.bg);
            let del_gutter = look
                .ground(|roles| roles.del_gutter)
                .and_then(|style| style.bg);
            let del_word = look
                .ground(|roles| roles.del_word)
                .and_then(|style| style.bg);
            for ground in [add_row, add_gutter, add_word, del_row, del_gutter, del_word] {
                assert!(
                    ground.is_some(),
                    "{tier:?}: no diff ground draws at this tier"
                );
            }
            assert_ne!(add_row, del_row, "{tier:?}: the two rows differ");
            let mut edit = tool("edit", "one.rs", "ok");
            edit["files"] = serde_json::json!([{
                "path": "one.rs",
                "change": "update",
                "patch": "@@ -1,2 +1,2 @@\n old\n-match x\n+if x\n",
            }]);
            let step = stored(edit);
            let rows = page_tool_rows(&step, true, 43, 40);
            assert!(
                rows.iter().any(|row| row.kind == StepLineKind::Added),
                "{tier:?}: the edit has an added row"
            );
            assert!(
                rows.iter().any(|row| row.kind == StepLineKind::Removed),
                "{tier:?}: the edit has a removed row"
            );
            let lines = diff_lines(&rows, 40, &look, Some(Lang::Rust));
            assert_eq!(lines.len(), rows.len());
            let plain = token_style(&look, Token::Plain).fg;
            let removed = token_style(&look, Token::Removed).fg;
            let keyword = token_style(&look, Token::Keyword).fg;
            assert_ne!(
                plain, removed,
                "{tier:?}: the code ink and the error ink differ"
            );
            assert_ne!(
                keyword, plain,
                "{tier:?}: the keyword ink and the plain ink differ"
            );
            let mut added_word = false;
            let mut removed_word = false;
            for (row, line) in rows.iter().zip(&lines) {
                assert!(line.width() <= 40, "{tier:?} {row:?}: {line}");
                // The stem, the bar and the rule beside the number stand on the page itself.
                let bgs: Vec<_> = line
                    .spans
                    .iter()
                    .enumerate()
                    .filter(|(at, _)| row.part != PagePart::Code || ![0, 1, 3].contains(at))
                    .map(|(_, span)| span.style.bg)
                    .collect();
                match row.kind {
                    StepLineKind::Added => {
                        let grounds = [add_row, add_gutter, add_word];
                        assert!(bgs.iter().all(|bg| bg.is_some()), "{tier:?} {row:?}");
                        assert!(
                            bgs.iter().all(|bg| grounds.contains(bg)),
                            "{tier:?} {row:?}: {bgs:?}"
                        );
                        added_word |= bgs.contains(&add_word);
                        for span in &line.spans {
                            if span.style.bg == add_word {
                                // The changed word is `if`, a keyword, and draws in its ink.
                                assert_eq!(span.style.fg, keyword, "{tier:?} {span:?}");
                                assert_ne!(span.style.fg, plain, "{tier:?} {span:?}");
                            }
                        }
                    }
                    StepLineKind::Removed => {
                        let grounds = [del_row, del_gutter, del_word];
                        assert!(bgs.iter().all(|bg| bg.is_some()), "{tier:?} {row:?}");
                        assert!(
                            bgs.iter().all(|bg| grounds.contains(bg)),
                            "{tier:?} {row:?}: {bgs:?}"
                        );
                        for span in &line.spans {
                            if span.style.bg == del_word {
                                removed_word = true;
                                // The changed word is `match`, a keyword, and draws in its ink.
                                assert_eq!(span.style.fg, keyword, "{tier:?} {span:?}");
                                assert_ne!(span.style.fg, removed, "{tier:?} {span:?}");
                            }
                        }
                    }
                    _ => assert!(
                        bgs.iter().all(|bg| bg.is_none()),
                        "{tier:?} {row:?}: a row that is not a diff row carries no ground"
                    ),
                }
            }
            assert!(added_word, "{tier:?}: a changed word on an added row draws");
            assert!(
                removed_word,
                "{tier:?}: a changed word on a removed row draws"
            );
        }
    }

    /// The rule beside the numbers stands in one column on every row of a change, however deep
    /// the code is indented and whatever it opens on.
    #[test]
    fn the_gutter_of_an_edit_ends_at_one_column() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let mut edit = tool("edit", "one.rs", "ok");
        edit["files"] = serde_json::json!([{
            "path": "one.rs",
            "change": "update",
            "patch": "@@ -7,4 +7,4 @@\n-zero\n+zero\n-  two\n+  two\n-        eight\n+        eight\n-404 digit\n+405 digit",
        }]);
        let rows = code_rows(&stored(edit));
        let lines = diff_lines(&rows, 78, &look, Some(Lang::Rust));
        let ends: Vec<usize> = lines
            .iter()
            .map(|line| line.spans[..4].iter().map(Span::width).sum())
            .collect();
        assert_eq!(ends.len(), 8, "{rows:?}");
        assert!(ends.iter().all(|end| *end == ends[0]), "{ends:?}");
    }

    /// A changed line draws its code in the inks of its language: the gutter keeps the ink of
    /// its sign, and a keyword, a number, a string and a comment each draw in their own ink,
    /// with every other word in the bright plain ink, all on the row's ground.
    #[test]
    fn a_changed_line_draws_its_code_in_the_inks_of_its_language() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let mut edit = tool("edit", "one.rs", "ok");
        edit["files"] = serde_json::json!([{
            "path": "one.rs",
            "change": "update",
            "patch": "@@ -1,1 +1,2 @@\n old\n+let n = 42; let s = \"hi\"; // ok\n",
        }]);
        let step = stored(edit);
        let rows = code_rows(&step);
        let row = rows
            .iter()
            .find(|row| row.kind == StepLineKind::Added)
            .expect("an added row");
        let line = diff_lines(std::slice::from_ref(row), 78, &look, Some(Lang::Rust))
            .into_iter()
            .next()
            .expect("a line");
        let ink = |token: Token| token_style(&look, token).fg;
        let span = |words: &str| {
            line.spans
                .iter()
                .find(|span| span.content.contains(words))
                .unwrap_or_else(|| panic!("no span holds {words:?}: {line:?}"))
        };
        // The gutter keeps the ink of its sign, on its own ground.
        assert_eq!(line.spans[2].style.fg, ink(Token::Added));
        assert_eq!(
            line.spans[2].style.bg,
            look.ground(|roles| roles.add_gutter)
                .and_then(|ground| ground.bg)
        );
        assert_eq!(span("let").style.fg, ink(Token::Keyword));
        assert_eq!(span("42").style.fg, ink(Token::Number));
        assert_eq!(span("\"hi\"").style.fg, ink(Token::Str));
        assert_eq!(span("// ok").style.fg, ink(Token::Comment));
        assert_eq!(span(" = ").style.fg, ink(Token::Plain));
        // The code stands on the row's ground, and no word wears the ink of the sign.
        assert_eq!(
            span("let").style.bg,
            look.ground(|roles| roles.add_row)
                .and_then(|ground| ground.bg)
        );
        for span in &line.spans[4..] {
            if span.content.trim().is_empty() {
                continue;
            }
            assert_ne!(span.style.fg, ink(Token::Added), "{span:?}");
        }
    }

    /// A row around a change draws its number and its code in one quiet ink on no ground, so
    /// only the lines an edit changed stand out.
    #[test]
    fn a_line_around_a_change_is_quiet() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let mut edit = tool("edit", "one.rs", "ok");
        edit["files"] = serde_json::json!([{
            "path": "one.rs",
            "change": "update",
            "patch": "@@ -1,2 +1,2 @@\n-match x\n+if x\n old\n",
        }]);
        let step = stored(edit);
        let rows = code_rows(&step);
        let quiet = look.role(|roles| roles.row_meta);
        assert_ne!(
            quiet.fg,
            token_style(&look, Token::Plain).fg,
            "the quiet ink and the bright plain ink differ"
        );
        let mut seen = false;
        for (row, line) in rows
            .iter()
            .zip(diff_lines(&rows, 78, &look, Some(Lang::Rust)))
        {
            if matches!(row.kind, StepLineKind::Added | StepLineKind::Removed)
                || row.text.trim().is_empty()
            {
                continue;
            }
            seen = true;
            for span in &line.spans[4..] {
                assert_eq!(span.style.fg, quiet.fg, "{row:?}");
                assert_eq!(span.style.bg, None, "{row:?}");
            }
        }
        assert!(seen, "the edit has a row around its change: {rows:?}");
    }

    /// A word the edit changed keeps the stronger ground, and its ink is the ink of its token:
    /// the changed number draws in the number ink on the word ground, while the words around
    /// it keep the row ground and their own inks.
    #[test]
    fn a_changed_word_keeps_its_ground() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let mut edit = tool("edit", "one.rs", "ok");
        edit["files"] = serde_json::json!([{
            "path": "one.rs",
            "change": "update",
            "patch": "@@ -1 +1 @@\n-let a = 1;\n+let a = 2;\n",
        }]);
        let step = stored(edit);
        let rows = code_rows(&step);
        let row = rows
            .iter()
            .find(|row| row.kind == StepLineKind::Added)
            .expect("an added row");
        let line = diff_lines(std::slice::from_ref(row), 78, &look, Some(Lang::Rust))
            .into_iter()
            .next()
            .expect("a line");
        let add_word = look
            .ground(|roles| roles.add_word)
            .and_then(|ground| ground.bg);
        let add_row = look
            .ground(|roles| roles.add_row)
            .and_then(|ground| ground.bg);
        let word = line
            .spans
            .iter()
            .find(|span| span.style.bg == add_word)
            .expect("a changed word on its ground");
        assert_eq!(word.content.as_ref(), "2");
        assert_eq!(word.style.fg, token_style(&look, Token::Number).fg);
        let around = line
            .spans
            .iter()
            .find(|span| span.content.contains("let"))
            .expect("the keyword around the changed word");
        assert_eq!(around.style.bg, add_row);
        assert_eq!(around.style.fg, token_style(&look, Token::Keyword).fg);
    }

    /// A file whose extension names no language draws its code in the plain ink on its ground,
    /// and the gutter keeps the ink of its sign. An edit of several files gives a row the
    /// language of the file it names, and none where it names no file.
    #[test]
    fn an_unknown_file_stays_plain() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let mut edit = tool("edit", "notes.txt", "ok");
        edit["files"] = serde_json::json!([{
            "path": "notes.txt",
            "change": "update",
            "patch": "@@ -1 +1 @@\n-let a = 1;\n+let a = 2;\n",
        }]);
        let step = stored(edit);
        let rows = code_rows(&step);
        let row = rows
            .iter()
            .find(|row| row.kind == StepLineKind::Added)
            .expect("an added row");
        let lang = edit_lang(&step, row);
        assert_eq!(lang, None, "the extension names no language");
        let line = diff_lines(std::slice::from_ref(row), 78, &look, lang)
            .into_iter()
            .next()
            .expect("a line");
        let plain = token_style(&look, Token::Plain).fg;
        assert_eq!(line.spans[2].style.fg, token_style(&look, Token::Added).fg);
        for span in &line.spans[4..] {
            if span.content.trim().is_empty() {
                continue;
            }
            assert_eq!(span.style.fg, plain, "{span:?}");
        }
        // A file whose extension names a language gives its rows that language.
        let mut rust = tool("edit", "one.rs", "ok");
        rust["files"] = serde_json::json!([{
            "path": "one.rs",
            "change": "update",
            "patch": "@@ -1 +1 @@\n-let a = 1;\n+let a = 2;\n",
        }]);
        let step = stored(rust);
        let rows = code_rows(&step);
        let row = rows
            .iter()
            .find(|row| row.kind == StepLineKind::Added)
            .expect("an added row");
        assert_eq!(edit_lang(&step, row), Some(Lang::Rust));
        // An edit of several files gives a row the language of the file it names, and none
        // where it names no file.
        let mut several = tool("edit", "two files", "ok");
        several["files"] = serde_json::json!([
            {
                "path": "one.rs",
                "change": "update",
                "patch": "@@ -1 +1 @@\n-a\n+b\n"
            },
            {
                "path": "notes.txt",
                "change": "update",
                "patch": "@@ -1 +1 @@\n-c\n+d\n"
            },
        ]);
        let step = stored(several);
        let names = StepLine::new(StepLineKind::Body, "changed one.rs");
        assert_eq!(edit_lang(&step, &names), Some(Lang::Rust));
        let bare = StepLine::new(StepLineKind::Body, "notes.txt");
        assert_eq!(edit_lang(&step, &bare), None);
        let code = StepLine::new(StepLineKind::Added, "+ 2 let x = 1;");
        assert_eq!(edit_lang(&step, &code), None);
    }

    /// Where the look draws no colour the signs alone say which line added and which removed,
    /// and the facts of a head say their counts in words, so no information hangs on colour
    /// only.
    #[test]
    fn no_colour_still_shows_the_signs() {
        let line = |kind, fact: &str| StepLine {
            fact: fact.to_string(),
            part: PagePart::Code,
            ..StepLine::new(kind, "let a = 1;")
        };
        let rows = [
            line(StepLineKind::Body, " 1 "),
            line(StepLineKind::Removed, " 1-"),
            line(StepLineKind::Added, " 1+"),
        ];
        // No colour at all: every span draws without an ink or a ground.
        let mono = Look::new(&SHEET, Tier::C16, true, false);
        let lines = diff_lines(&rows, 78, &mono, Some(Lang::Rust));
        assert!(lines[1].to_string().contains("1-"), "{lines:?}");
        assert!(lines[2].to_string().contains("1+"), "{lines:?}");
        for line in &lines {
            for span in &line.spans {
                assert_eq!(span.style.fg, None, "{span:?}");
                assert_eq!(span.style.bg, None, "{span:?}");
            }
        }
        let spans = fact_spans("+3 -1", mono.role(|roles| roles.row_meta), &mono);
        let words: String = spans.iter().map(|span| span.content.as_ref()).collect();
        assert_eq!(words, "+3 -1");
        for span in &spans {
            assert_eq!(span.style.fg, None, "{span:?}");
        }
        // An ASCII frame draws no ground, and the signs still say which line changed.
        let ascii = Look::new(&SHEET, Tier::Rgb, false, true);
        let lines = diff_lines(&rows, 78, &ascii, Some(Lang::Rust));
        assert!(lines[1].to_string().contains("1-"), "{lines:?}");
        assert!(lines[2].to_string().contains("1+"), "{lines:?}");
        for line in &lines {
            for span in &line.spans {
                assert_eq!(span.style.bg, None, "{span:?}");
            }
        }
    }

    /// The dot of a running call never wears the ink of a reply's mark, on its own line and on
    /// a folded group, at every colour tier.
    #[test]
    fn a_running_dot_and_a_reply_mark_differ() {
        let since = parse_utc(AT).expect("a fixed clock");
        for tier in [Tier::C16, Tier::C256, Tier::Rgb] {
            let look = Look::new(&SHEET, tier, false, false);
            let working = look.role(|roles| roles.mark_working).fg;
            let reply = look.role(|roles| roles.turn_text).fg;
            assert_ne!(working, reply, "{tier:?}: the two inks differ");
            let step = stored(tool("command", "npm test", "running"));
            let line = call_line(&step, since + 4_000, 60, &look);
            assert_eq!(line.spans[0].style.fg, working, "{tier:?}");
            let steps = [
                stored(tool("command", "npm test", "running")),
                stored(tool("command", "make", "ok")),
            ];
            let row: Vec<&RunStep> = steps.iter().collect();
            let line = group_line(&row, 78, &look);
            assert_eq!(line.spans[0].style.fg, working, "{tier:?}");
            let say = stored(serde_json::json!({"type": "say", "text": "invented words"}));
            let line = head_line(&say, false, since, |_| 0, 38, &look);
            let mark = line
                .spans
                .iter()
                .find(|span| span.content == look.glyph(|glyphs| glyphs.reply))
                .expect("a reply mark");
            assert_eq!(mark.style.fg, reply, "{tier:?}");
            assert_ne!(mark.style.fg, working, "{tier:?}");
        }
    }

    /// A long command at 60 columns is cut with the ellipsis, and its facts stay whole at the
    /// right, with the clock beside the count while it runs.
    #[test]
    fn a_long_command_at_60_columns_keeps_its_facts() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let since = parse_utc(AT).expect("a fixed clock");
        let output = (1..=14)
            .map(|line| format!("line {line}"))
            .collect::<Vec<_>>()
            .join("\n");
        let title = "npm run build -- --workspace packages/storefront --configuration production";
        let mut done = tool("command", title, "ok");
        done["output"] = output.clone().into();
        done["ms"] = 4_000.into();
        let step = stored(done);
        let line = call_line(&step, since + 4_000, 60, &look);
        let text = line.to_string();
        assert!(line.width() <= 59, "{text}");
        assert!(
            text.contains(look.glyph(|glyphs| glyphs.ellipsis)),
            "{text}"
        );
        assert!(text.ends_with(" 4s"), "{text}");
        let mut running = tool("command", title, "running");
        running["output"] = output.into();
        let step = stored(running);
        let line = call_line(&step, since + 4_000, 60, &look);
        let text = line.to_string();
        assert!(line.width() <= 59, "{text}");
        let separator = look.glyph(|glyphs| glyphs.separator);
        assert!(
            text.ends_with(&format!("14 lines {separator} 4s")),
            "{text}"
        );
        assert!(
            text.contains(look.glyph(|glyphs| glyphs.ellipsis)),
            "{text}"
        );
    }

    /// The rows under a call as they read on a page 80 wide.
    fn under(record: serde_json::Value, open: bool, height: u16) -> Vec<String> {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let rows = page_tool_rows(&stored(record), open, 80, height);
        diff_lines(&rows, 77, &look, None)
            .iter()
            .map(Line::to_string)
            .collect()
    }

    /// A finished call says how it ended and what it printed, and names the key only where the
    /// key would show something.
    #[test]
    fn the_row_under_a_call_names_the_key_only_where_there_is_output() {
        let mut record = tool("command", "npm test", "ok");
        record["output"] = "one\ntwo".into();
        assert_eq!(
            under(record, false, 40),
            ["└ Done (2 lines) (Ctrl+O to toggle)"]
        );
        let silent = tool("command", "true", "ok");
        assert_eq!(under(silent, false, 40), ["└ Done (no output)"]);
    }

    /// A low window shows the end of an opened output under the count of exactly the lines it
    /// hides, and a tall one shows every line.
    #[test]
    fn a_low_window_counts_the_lines_it_folds_away() {
        let mut record = tool("command", "npm test", "ok");
        record["output"] = (1..=14)
            .map(|line| format!("line {line}"))
            .collect::<Vec<_>>()
            .join("\n")
            .into();
        let low = under(record.clone(), true, 24);
        assert_eq!(low[1], "  ▸ 9 lines above");
        assert_eq!(low[2], "  line 10");
        assert_eq!(low.last().map(String::as_str), Some("  line 14"));
        let tall = under(record, true, 40);
        assert_eq!(tall.len(), 15, "{tall:?}");
    }

    /// Only a failed call names its failures in red: a line with a cross is red whole, a count
    /// above none is red alone and a count of none stays quiet.
    #[test]
    fn only_a_failed_call_prints_red() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let red = look.role(|roles| roles.turn_failed).fg;
        let output = " ✗ one.test.ts\n Tests 0 failed | 12 failed | 3 passed\n ✓ two.test.ts";
        let reds = |state: &str| -> Vec<String> {
            let mut record = tool("command", "npm test", state);
            record["output"] = output.into();
            let rows = page_tool_rows(&stored(record), true, 80, 40);
            diff_lines(&rows[1..], 77, &look, None)
                .into_iter()
                .flat_map(|line| line.spans)
                .filter(|span| span.style.fg == red)
                .map(|span| span.content.into_owned())
                .collect()
        };
        assert_eq!(reds("failed"), [" ✗ one.test.ts", "12 failed"]);
        assert!(reds("ok").is_empty());
    }

    /// A title with an escape character and one with a secret mark draw safely at every colour
    /// tier: no control character reaches the line, and what draws is the text the store cleaned,
    /// on a call line and on the rows of an edit alike.
    #[test]
    fn a_title_with_an_escape_character_and_one_with_a_secret_mark_draw_safely_in_all_three() {
        let since = parse_utc(AT).expect("a fixed clock");
        for tier in [Tier::C16, Tier::C256, Tier::Rgb] {
            let look = Look::new(&SHEET, tier, false, false);
            for title in [
                "cat \u{1b}[31mred\u{1b}[0m src/invented.rs",
                "curl [redacted: INVENTED_TOKEN] x",
            ] {
                let step = stored(tool("command", title, "ok"));
                let cleaned = step.record.title.as_deref().expect("a title");
                let line = call_line(&step, since + 4_000, 60, &look);
                let text = line.to_string();
                assert!(line.width() <= 60, "{tier:?} {text}");
                assert!(!text.contains('\u{1b}'), "{tier:?} {text:?}");
                assert!(!text.contains("[31m"), "{tier:?} {text:?}");
                assert!(text.chars().all(|c| !c.is_control()), "{tier:?} {text:?}");
                assert!(
                    text.contains(cleaned),
                    "{tier:?} {text:?} holds {cleaned:?}"
                );
            }
            let mut edit = tool("edit", "cat \u{1b}[31mred\u{1b}[0m src/invented.rs", "ok");
            edit["files"] = serde_json::json!([{
                "path": "src/invented.rs",
                "change": "update",
                "patch": "@@ -1 +1 @@\n-old\n+new\n",
            }]);
            let step = stored(edit);
            let rows = page_tool_rows(&step, true, 43, 40);
            for line in diff_lines(&rows, 40, &look, Some(Lang::Rust)) {
                let text = line.to_string();
                assert!(line.width() <= 40, "{tier:?} {text}");
                assert!(!text.contains('\u{1b}'), "{tier:?} {text:?}");
                assert!(text.chars().all(|c| !c.is_control()), "{tier:?} {text:?}");
            }
        }
    }

    /// An edit record with these files.
    fn edit_of(state: &str, files: serde_json::Value) -> serde_json::Value {
        let mut record = tool("edit", "src/form.rs", state);
        record["files"] = files;
        record
    }

    fn patched(path: &str, patch: &str) -> serde_json::Value {
        serde_json::json!({"path": path, "change": "update", "patch": patch})
    }

    /// An edit that did not go through shows its change when opened, under the row that says so.
    #[test]
    fn a_failed_or_denied_edit_opens_on_its_change() {
        for (state, lead) in [("failed", "Failed"), ("denied", "Denied")] {
            let mut record = edit_of(
                state,
                serde_json::json!([patched("src/form.rs", "@@ -1 +1 @@\n-old\n+new\n")]),
            );
            record["why"] = "the file moved".into();
            let open = under(record.clone(), true, 40);
            assert!(open[0].contains(lead), "{open:?}");
            assert!(open.iter().any(|row| row.contains("│  new")), "{open:?}");
            assert!(!open.iter().any(|row| row.contains("+1 -1")), "{open:?}");
            let folded = under(record, false, 40);
            assert!(folded[0].contains(lead), "{folded:?}");
            assert!(folded.iter().any(|row| row.ends_with("the file moved")));
            assert!(!folded.iter().any(|row| row.contains("new")), "{folded:?}");
        }
    }

    /// A long changed line wraps whole, and a row that goes on has no number and no sign.
    #[test]
    fn a_long_changed_line_wraps_whole() {
        let words = "word ".repeat(30);
        let patch = format!("@@ -1 +1 @@\n-old\n+{words}end\n");
        let record = edit_of("ok", serde_json::json!([patched("src/form.rs", &patch)]));
        let rows = under(record, true, 40);
        assert!(!rows.iter().any(|row| row.contains('…')), "{rows:?}");
        let at = rows
            .iter()
            .position(|row| row.contains("1+"))
            .expect("the added row");
        assert!(rows[at + 1].starts_with("│ ▌    │  word"), "{rows:?}");
        let count: usize = rows.iter().map(|row| row.matches("word").count()).sum();
        assert_eq!(count, 30, "{rows:?}");
    }

    /// Only the line that opens on a cross is red, not a line with the words of its wrapped tail.
    #[test]
    fn the_red_of_a_cross_stays_on_its_own_line() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let red = look.role(|roles| roles.turn_failed).fg;
        let mut record = tool("command", "npm test", "failed");
        record["output"] = format!("✗ {} tail words\ntail words", "a".repeat(72)).into();
        let rows = page_tool_rows(&stored(record), true, 80, 40);
        let reds: Vec<bool> = diff_lines(&rows[1..], 77, &look, None)
            .into_iter()
            .filter(|line| line.to_string().trim() == "tail words")
            .map(|line| line.spans.iter().any(|span| span.style.fg == red))
            .collect();
        assert_eq!(reds, [true, false]);
    }

    /// The count over an output takes only the lines that have no row on screen.
    #[test]
    fn a_line_partly_on_screen_is_not_counted_as_above() {
        let mut record = tool("command", "npm test", "failed");
        record["output"] = format!("one\ntwo\n{}\nlast", "long ".repeat(70)).into();
        let rows = under(record.clone(), false, 24);
        assert_eq!(rows[1], "  ▸ 2 lines above", "{rows:?}");
        record["output"] = "long ".repeat(200).into();
        let rows = under(record, false, 24);
        assert_eq!(rows[1], "  ▸ part of a line above", "{rows:?}");
    }

    #[test]
    fn a_count_with_a_comma_is_red_whole() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let red = |text: &str| -> Vec<String> {
            let ink = look.role(|roles| roles.turn_failed).fg;
            failed_output_ink(text, false, &look)
                .into_iter()
                .filter(|span| span.style.fg == ink)
                .map(|span| span.content.into_owned())
                .collect()
        };
        assert_eq!(red("Tests 1,000 failed"), ["1,000 failed"]);
        assert_eq!(red("a,5 failed"), ["5 failed"]);
        assert!(red("0,000 failed").is_empty());
    }

    /// The files of an edit read in the app's words, and a file without a patch is still named.
    #[test]
    fn every_file_of_an_edit_is_named_in_plain_words() {
        let files = serde_json::json!([
            patched("src/form.rs", "@@ -1 +1 @@\n-old\n+new\n"),
            {"path": "src/old.rs", "change": "delete"},
        ]);
        let rows = under(edit_of("ok", files), true, 40);
        assert!(rows[0].ends_with("in 2 files"), "{rows:?}");
        assert!(
            rows.iter().any(|row| row == "│ deleted src/old.rs"),
            "{rows:?}"
        );
        let bare = serde_json::json!([{"path": "src/form.rs", "change": "update"}]);
        let done = under(edit_of("ok", bare.clone()), true, 40);
        assert!(
            done.iter().any(|row| row == "  changed src/form.rs"),
            "{done:?}"
        );
        let refused = under(edit_of("denied", bare), true, 40);
        assert!(
            refused.iter().any(|row| row == "  to change src/form.rs"),
            "{refused:?}"
        );
    }
}
