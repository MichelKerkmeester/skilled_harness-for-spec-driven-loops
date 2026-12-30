// ───────────────────────────────────────────────────────────────────
// MODULE: Timeline Event
// ───────────────────────────────────────────────────────────────────

//! One run on a bot's page as its detail or its last steps and the line that closes it, an ask, a
//! question at rest and an answered one, the line that marks where the page's day changes, and the one line the
//! page's expired questions fold into.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::style::Style;
use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::clip_spans;
use crate::components::markdown::{md_spans, thought_spans};
use crate::components::status_mark::{marker, state_color};
use crate::components::step_row::{box_ground, head_line, on_ground, step_lines};
use crate::layout::chat::block::{
    block_rows, is_spoken, step_cells, talk_fold, BlockRow, MARK_CELLS,
};
use crate::layout::chat::talk::{Back, TalkKind, TalkRow, RUNS_NEXT, TAKE_BACK, TAKE_BACK_KEY};
use crate::layout::chat::{step_column, MESSAGE_TEXT_COLUMN};
use crate::layout::live::{cut_to, has_clock, verb_column};
use crate::model::{RunEntry, RunState};
use crate::state::{bot_name, closing_line, local_day, State, StepLine, StepLineKind, StepRows};
use crate::style::look::Look;
use crate::style::sheet::THINKING;
use crate::text::words::lines_above;
use crate::text::{clip, count, pad, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The fewest cells the words of a line keep beside the fact at its right.
const LEFT_MIN: usize = 8;

/// The blank cells between the words of a line and the fact at its right.
const SIDE_GAP: usize = 2;

/// One line with words on the left and a short fact that ends on the line's last cell, where the
/// composer's rule ends too.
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
    let room = width.saturating_sub(SIDE_GAP + right_width);
    if right_width == 0 || width < SIDE_GAP + right_width || room < left_width.min(LEFT_MIN) {
        return clip_spans(left, width, ellipsis);
    }
    let mut line = clip_spans(left, room, ellipsis);
    let gap = width - line.width() - right_width;
    line.spans.push(Span::raw(" ".repeat(gap)));
    line.spans.extend(right);
    line
}

/// One row of a run's entry: its closing line as row 0, or the detail its read carries under a run
/// with no steps, its words in the message's column.
pub fn event_line(
    state: &State,
    look: &Look,
    run: &RunEntry,
    row: usize,
    width: usize,
) -> Line<'static> {
    if row == 0 {
        return closing_row(state, look, run, width);
    }
    let Some(detail) = run.detail.as_deref() else {
        return Line::from("");
    };
    let inset = " ".repeat(MESSAGE_TEXT_COLUMN);
    Line::styled(
        clip(
            &format!("{inset}{}", printable(detail.trim())),
            width,
            look.glyph(|glyphs| glyphs.ellipsis),
        ),
        look.role(|roles| roles.hint),
    )
}

/// The line that closes a turn, the same on every page that draws one: the star in the mark's
/// column, how the turn ended and what is known of it. A fact goes whole where the row has no room
/// for it: first the count, then the clock and the way to a failure's reason last.
fn closing_row(state: &State, look: &Look, run: &RunEntry, width: usize) -> Line<'static> {
    let Some(closing) = closing_line(state, run) else {
        return Line::from("");
    };
    let quiet = look.role(|roles| roles.row_meta);
    let ink = match closing.failed {
        true => look.role(|roles| roles.turn_failed),
        false => quiet,
    };
    let separator = look.glyph(|glyphs| glyphs.separator);
    let spans = |counted: bool, timed: bool, tailed: bool| {
        let mut spans = vec![Span::styled(
            format!(" {} {}", look.star_spinner(0), closing.words),
            ink,
        )];
        let steps = closing.steps.filter(|_| counted);
        let facts: Vec<String> = steps
            .map(|steps| count(steps, "step", "steps"))
            .into_iter()
            .chain(closing.clock.clone().filter(|_| timed))
            .collect();
        if !facts.is_empty() {
            let facts = facts.join(&format!(" {separator} "));
            spans.push(Span::styled(format!(" ({facts})"), quiet));
        }
        if let Some(tail) = closing.tail.as_ref().filter(|_| tailed) {
            spans.push(Span::styled(format!(" {separator} {tail}"), quiet));
        }
        spans
    };
    let fits = |spans: &[Span]| spans.iter().map(Span::width).sum::<usize>() <= width;
    let drawn = [
        (true, true, true),
        (false, true, true),
        (false, false, true),
    ]
    .into_iter()
    .map(|(counted, timed, tailed)| spans(counted, timed, tailed))
    .find(|spans| fits(spans))
    .unwrap_or_else(|| spans(false, false, false));
    clip_spans(drawn, width, look.glyph(|glyphs| glyphs.ellipsis))
}

/// The question that stands in the row of the shown bot's run once the operator asked to stop it.
/// Absent while nobody did. The keys that answer it stand behind it in the hint ink, two spaces
/// apart, because the page draws no key legend row of its own.
pub(crate) fn stop_line(
    state: &State,
    look: &Look,
    clock: &str,
    width: usize,
) -> Option<Line<'static>> {
    let bot = &state.chat_view.bot.as_ref()?.0;
    if state.timelines.stop_asks.as_ref() != Some(bot) {
        return None;
    }
    let short = format!("Stop {}?", printable(&bot_name(state, bot)));
    let lead = clock.len() + 2;
    let long = format!("{short} This ends its run.");
    let hint = look.role(|roles| roles.hint);
    let keys = [
        Span::styled("Enter Stop", hint),
        Span::raw("  "),
        Span::styled("Esc Keep", hint),
    ];
    let keys_width: usize = keys.iter().map(Span::width).sum();
    // The words "This ends its run." give way before the keys do, and the question before
    // nothing: a row too narrow for the keys keeps the question whole and gives up the keys.
    let gap = 2;
    let room = |words: &str| lead + UnicodeWidthStr::width(words) + gap + keys_width <= width;
    let words = if room(&long) { long } else { short };
    let behind = room(&words);
    let mut spans = vec![
        Span::styled(format!("{clock}  "), look.role(|roles| roles.row_meta)),
        Span::styled(words, look.role(|roles| roles.row)),
    ];
    if behind {
        spans.push(Span::raw(" ".repeat(gap)));
        spans.extend(keys);
    }
    Some(clip_spans(
        spans,
        width,
        look.glyph(|glyphs| glyphs.ellipsis),
    ))
}

/// The rows of the run at work under the words of its head, one line for each row of the block, so
/// a page lays the block out once for all of them.
pub fn block_lines(state: &State, look: &Look, width: usize) -> Vec<Line<'static>> {
    let rows = block_rows(state, width);
    let mut lines = Vec::with_capacity(rows.len());
    for of_step in rows.chunk_by(|a, b| (a.step.number, a.about) == (b.step.number, b.about)) {
        let whole: Vec<StepLine> = of_step.iter().filter_map(|row| row.line.clone()).collect();
        match of_step.first() {
            Some(_) if whole.is_empty() => {
                lines.extend(
                    of_step
                        .iter()
                        .map(|row| short_line(state, look, row, width)),
                );
            }
            Some(row) if row.about => {
                let rows = whole.iter();
                lines.extend(rows.map(|row| about_line(look, row, step_column(), width)));
            }
            Some(row) if is_spoken(row.step) => {
                let thinks = row.step.record.record == "thinking";
                lines.extend(spoken_lines(look, &whole, thinks, step_column(), width));
            }
            Some(row) => lines.extend(tool_lines(state, look, row, whole, width)),
            None => {}
        }
    }
    lines
}

/// A row about the block: how many steps it leaves out, on the mark of what a key opens, or a blank.
fn about_line(look: &Look, row: &StepLine, column: usize, width: usize) -> Line<'static> {
    if row.is_blank() {
        return Line::default();
    }
    let ink = look.role(|roles| roles.row_meta);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let room = width.saturating_sub(column + MARK_CELLS);
    Line::from(vec![
        Span::raw(" ".repeat(column)),
        Span::styled(look.glyph(|glyphs| glyphs.fold_closed), ink),
        Span::raw(" "),
        Span::styled(cut_to(&row.text, room, ellipsis), ink),
    ])
}

/// The rows of a thought or of speech: its mark in front of the first one, and no title, since the
/// ink says already which of the two it is.
fn spoken_lines(
    look: &Look,
    rows: &[StepLine],
    thinks: bool,
    column: usize,
    width: usize,
) -> Vec<Line<'static>> {
    let ink = match thinks {
        true => look.role(|roles| roles.thought),
        false => look.role(|roles| roles.turn_text),
    };
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let room = width.saturating_sub(column + MARK_CELLS);
    let line = |(at, row): (usize, &StepLine)| {
        if row.is_blank() && at > 0 {
            return Line::default();
        }
        let mark = match (at, thinks) {
            // The count above the end of a cut text would read as its first words behind its mark.
            (0, _) if row.kind == StepLineKind::More => Span::styled(
                look.glyph(|glyphs| glyphs.fold_closed),
                look.role(|roles| roles.row_meta),
            ),
            (0, true) => Span::styled(look.glyph(|_| THINKING), look.role(|roles| roles.hint)),
            (0, false) => Span::styled(look.glyph(|glyphs| glyphs.reply), ink),
            _ => Span::raw(" "),
        };
        let mut spans = vec![Span::raw(" ".repeat(column)), mark, Span::raw(" ")];
        match &row.md {
            Some(md) if thinks => spans.extend(thought_spans(look, md)),
            Some(md) => spans.extend(md_spans(look, md, true)),
            None => {
                let ink = match row.kind {
                    StepLineKind::More => look.role(|roles| roles.row_meta),
                    _ => ink,
                };
                spans.push(Span::styled(cut_to(&row.text, room, ellipsis), ink));
            }
        }
        Line::from(spans)
    };
    rows.iter().enumerate().map(line).collect()
}

/// The rows of any other step as the steps view draws them, placed at the page's step column. The
/// head of the run already gives the time, so the clock column the steps view lays out is dropped.
fn tool_lines(
    state: &State,
    look: &Look,
    row: &BlockRow,
    rows: Vec<StepLine>,
    width: usize,
) -> Vec<Line<'static>> {
    let cells = step_cells(width);
    let full = u16::try_from(width).unwrap_or(u16::MAX);
    let fold = talk_fold(state);
    let rows = StepRows {
        width: cells,
        fold,
        lines: rows,
        ..StepRows::default()
    };
    let ground = box_ground(&row.step.record, fold, look);
    step_lines(
        row.step,
        &rows,
        false,
        state.now,
        state.local_offset,
        cells,
        look,
    )
    .into_iter()
    .map(|line| place_step_line(line, full, ground))
    .collect()
}

/// A step row of the talk drawn through the steps view, placed at the page's step column. The row
/// was laid out in `step_cells` cells, which carry the clock column of the steps view where the
/// width has one: those first 7 cells are dropped here — the clock span and its blanks on a head
/// row, leading blanks of the padding on any other row — and one blank is put in front, so the
/// mark stands at `step_column()` and the words at the message's column while the right edge
/// stays the edge of the page. Where the width has no clock column the row is laid out one cell
/// narrower than the page and takes the one blank alone. A row with nothing drawn stays empty.
pub fn place_step_line(mut line: Line<'static>, full: u16, ground: Option<Style>) -> Line<'static> {
    if line.spans.is_empty() {
        return line;
    }
    if has_clock(full) {
        line = drop_cells(line, 7);
    }
    line.spans.insert(0, Span::raw(" "));
    on_ground(line, full, ground)
}

/// The line without its first `cells` cells, splitting the span the drop ends in. The dropped
/// cells are the clock column of the steps view — a clock span and its blanks, or leading blanks
/// of a padding — so the split only ever ends in blanks or clock digits, one cell a character.
fn drop_cells(mut line: Line<'static>, cells: usize) -> Line<'static> {
    let mut left = cells;
    while left > 0 {
        let Some(first) = line.spans.first_mut() else {
            break;
        };
        let width = first.width();
        if width <= left {
            left -= width;
            line.spans.remove(0);
            continue;
        }
        let cut = first
            .content
            .char_indices()
            .nth(left)
            .map_or(first.content.len(), |(at, _)| at);
        first.content = first.content[cut..].to_string().into();
        left = 0;
    }
    line
}

/// One row of the block of a small window, as the steps view draws the first row of a step. Its
/// fact ends where the head's key does.
///
/// A thought and a word said have one verb here and then what was thought or said, so the row says
/// more than the name of the step. A thought is quiet and in italics, as in the steps view.
fn short_line(state: &State, look: &Look, row: &BlockRow, width: usize) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let column = step_column();
    let full = u16::try_from(width).unwrap_or(u16::MAX);
    if let Some(words) = &row.words {
        let hint = look.role(|roles| roles.hint);
        let thinks = row.step.record.record == "thinking";
        let verb = verb_column(full);
        let (mark, mark_ink, name, ink) = match thinks {
            true => (
                look.glyph(|_| THINKING),
                hint,
                "Think",
                hint.patch(look.role(|roles| roles.code_comment)),
            ),
            false => (
                look.glyph(|glyphs| glyphs.reply),
                look.role(|roles| roles.turn_text),
                "Says",
                look.role(|roles| roles.row),
            ),
        };
        let lead = column + 2 + verb;
        let mut words = cut_to(words, width.saturating_sub(lead), ellipsis);
        // A cut after a whole word leaves its blank, which would part the mark from the word.
        if let Some(cut) = words.strip_suffix(&format!(" {ellipsis}")) {
            words = format!("{}{ellipsis}", cut.trim_end());
        }
        if row.continued {
            return Line::from(vec![Span::raw(" ".repeat(lead)), Span::styled(words, ink)]);
        }
        return Line::from(vec![
            Span::raw(" ".repeat(column)),
            Span::styled(mark, mark_ink),
            Span::raw(" "),
            Span::styled(pad(name, verb), hint),
            Span::styled(words, ink),
        ]);
    }
    let cells = step_cells(width);
    place_step_line(
        head_line(row.step, false, state.now, state.local_offset, cells, look),
        full,
        None,
    )
}

/// One row of an ask, of a question at rest, of an answered one or of what a take back did.
pub fn talk_line(look: &Look, row: &TalkRow, width: usize) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let meta = look.role(|roles| roles.row_meta);
    let done = |refused: bool| match refused {
        true => RunState::Stopped,
        false => RunState::Done,
    };
    let mark = |state: &RunState| Span::styled(marker(state, look), state_color(look, state));
    let mut ink = look.role(|roles| roles.hint);
    let mut spans = Vec::new();
    let mut right = row
        .back
        .map_or_else(Vec::new, |back| back_spans(look, back));
    let mut tail = None;
    match &row.kind {
        // Yellow marks only what waits on the operator, so the settled row takes the plain ink.
        TalkKind::Ask { waits } => {
            let plain_ink = look.role(|roles| roles.row);
            let dot = match waits {
                true => state_color(look, &RunState::NeedsYou),
                false => plain_ink,
            };
            spans.extend([
                Span::raw(" "),
                Span::styled(look.glyph(|glyphs| glyphs.reply), dot),
                Span::raw(" "),
                Span::styled("Ask ", look.role(|roles| roles.md_bold)),
            ]);
            ink = plain_ink;
        }
        TalkKind::Waiting => {
            ink = state_color(look, &RunState::NeedsYou);
            spans.push(Span::styled(format!(" {} ", look.star_spinner(0)), ink));
        }
        TalkKind::Asks {
            until,
            last_hour,
            waits,
        } => {
            let mut asks = mark(&RunState::NeedsYou);
            if !waits {
                asks.style = look.role(|roles| roles.hint);
            }
            spans.extend([asks, Span::raw(" ")]);
            ink = look.role(|roles| roles.md_bold);
            let late = match last_hour {
                true => look.role(|roles| roles.flag_stale),
                false => meta,
            };
            right = until
                .iter()
                .map(|until| Span::styled(until.clone(), late))
                .collect();
        }
        TalkKind::Said {
            clock,
            refused,
            next,
        } => {
            let state = done(*refused);
            ink = state_color(look, &state);
            spans.push(Span::styled(format!("{clock}  "), meta));
            spans.extend([mark(&state), Span::raw(" ")]);
            tail = next.then(|| Span::styled(format!(" {separator} {RUNS_NEXT}"), meta));
        }
        TalkKind::TakenBack { clock, gone } => {
            spans.push(Span::styled(format!("{clock}  "), meta));
            if *gone {
                let state = done(true);
                ink = state_color(look, &state);
                spans.extend([mark(&state), Span::raw(" ")]);
            } else {
                ink = look.role(|roles| roles.row);
            }
        }
        TalkKind::Question => {
            spans.push(Span::raw(" ".repeat(row.column)));
            ink = look.role(|roles| roles.row);
        }
        TalkKind::Quiet | TalkKind::Note => spans.push(Span::raw(" ".repeat(row.column))),
        TalkKind::Back => {
            spans.push(Span::raw(" ".repeat(row.column)));
            spans.append(&mut right);
        }
    }
    let stale = look.role(|roles| roles.flag_stale);
    spans.extend(
        row.pieces
            .iter()
            .map(|piece| Span::styled(piece.text.clone(), if piece.stale { stale } else { ink })),
    );
    spans.extend(tail);
    split_line(spans, right, width, ellipsis)
}

/// The way back: its key bright and the words quiet, as every key hint is drawn.
fn back_spans(look: &Look, back: Back) -> Vec<Span<'static>> {
    let meta = look.role(|roles| roles.row_meta);
    let Back::Key(seconds) = back else {
        return vec![Span::styled(TAKE_BACK, meta)];
    };
    let words = seconds.map_or_else(
        || format!(" {TAKE_BACK}"),
        |seconds| format!(" {TAKE_BACK} {seconds}s"),
    );
    vec![
        Span::styled(TAKE_BACK_KEY, look.role(|roles| roles.row)),
        Span::styled(words, meta),
    ]
}

/// The one line the page's expired and withdrawn questions fold into: the fold mark, how many
/// there are in the heading's weight, and the command that opens or folds them in the quiet ink.
///
/// A question that takes no answer asks nothing of the reader and draws no warning ink; its
/// count is what the eye lands on. A group of `permissions` alone says so. Both kinds share one group, so the heading names each count
/// when both are present.
pub fn expired_line(
    look: &Look,
    expired: usize,
    withdrawn: usize,
    permissions: bool,
    open: bool,
    width: usize,
) -> Line<'static> {
    let separator = look.glyph(|glyphs| glyphs.separator);
    let (mark, verb) = match open {
        true => (look.glyph(|glyphs| glyphs.fold_open), "folds"),
        false => (look.glyph(|glyphs| glyphs.fold_closed), "shows"),
    };
    let noun = if permissions {
        "permission"
    } else {
        "question"
    };
    let counted = |count: usize, state: &str| {
        let plural = if count == 1 { "" } else { "s" };
        format!("{count} {state} {noun}{plural}")
    };
    let heading_words = match (expired, withdrawn) {
        (0, w) => counted(w, "withdrawn"),
        (e, 0) => counted(e, "expired"),
        (e, w) => format!("{e} expired, {w} withdrawn"),
    };
    let heading = look.role(|roles| roles.group_heading);
    let mark_word = format!("{mark} {heading_words}");
    let heading_width = UnicodeWidthStr::width(mark_word.as_str());
    let full_hint = format!(" {separator} /expired {verb} them");
    let short_hint = format!(" {separator} /expired");
    let command_hint = " /expired".to_string();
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
    let separator = look.glyph(|glyphs| glyphs.separator);
    let marker = [
        Span::styled(lines_above(hidden), meta),
        Span::styled(format!(" {separator} "), meta),
        Span::styled("PgUp", look.role(|roles| roles.footer_key_primary)),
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
    use crate::state::run_standing;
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

    /// A finished run says how it ended, after how long and why, and never what started it. A length
    /// the record does not hold is left out.
    #[test]
    fn a_finished_run_says_how_long_and_why() {
        let words = |entry: &RunEntry| {
            let standing = run_standing(&state(), entry);
            (standing.words, standing.reason)
        };
        let mut entry: RunEntry = serde_json::from_str(
            r#"{"state":"failed","trigger":"chat","durationMs":3900000,"reason":"timeout"}"#,
        )
        .expect("timed run");
        let why = Some("Ran out of time".to_string());
        assert_eq!(
            words(&entry),
            ("failed after 1h 5m".to_string(), why.clone())
        );
        entry.duration_ms = None;
        assert_eq!(words(&entry), ("failed".to_string(), why));
        entry = serde_json::from_str(r#"{"state":"done"}"#).expect("legacy run");
        assert_eq!(words(&entry), ("done".to_string(), None));
        entry.duration_ms = Some(240_000);
        assert_eq!(words(&entry), ("done in 4m".to_string(), None));
        entry.state = "stopped".to_string();
        entry.duration_ms = Some(180_000);
        assert_eq!(words(&entry), ("stopped after 3m".to_string(), None));
    }

    /// Each finished state closes its turn in the mark's column with the clock in brackets, and a
    /// run at work draws no closing line.
    #[test]
    fn a_closing_line_says_how_the_turn_ended() {
        let look = look();
        for (word, said) in [
            ("working", ""),
            ("done", " \u{273b} Turn ended (21:04)"),
            ("stopped", " \u{273b} Turn stopped (21:04)"),
            ("queued", " \u{273b} Queued (21:04)"),
        ] {
            let drawn = text(&event_line(&state(), &look, &run(word, None), 0, 60));
            assert_eq!(drawn, said, "{word}");
        }
        let mut timed = run("done", None);
        timed.duration_ms = Some(21_000);
        assert_eq!(
            text(&event_line(&state(), &look, &timed, 0, 60)),
            " \u{273b} Turn took 21s (21:04)"
        );
        timed.at = "no time".to_string();
        assert_eq!(
            text(&event_line(&state(), &look, &timed, 0, 60)),
            " \u{273b} Turn took 21s",
            "no empty brackets"
        );
        let lost = run("working", Some("leftover-child"));
        let drawn = text(&event_line(&state(), &look, &lost, 0, 80));
        assert!(drawn.starts_with(" \u{273b} Working"), "{drawn}");
        assert!(drawn.contains("\u{b7} "), "it says why: {drawn}");
    }

    /// A failed turn draws red before its dim bracket. The command that asks why is about the
    /// bot's last run, so a run the page does not know as its newest gives its reason instead.
    #[test]
    fn a_failed_closing_line_is_red_before_its_bracket() {
        let look = look();
        let mut failed = run("failed", Some("timeout"));
        failed.duration_ms = Some(21_000);
        let line = event_line(&state(), &look, &failed, 0, 80);
        assert_eq!(
            text(&line),
            " \u{273b} Turn failed after 21s (21:04) \u{b7} Ran out of time"
        );
        assert_eq!(line.spans[0].style, look.role(|roles| roles.turn_failed));
        assert_eq!(line.spans[1].style, look.role(|roles| roles.row_meta));
    }

    /// A run's detail stands on its own row in the message's column, and a run with no detail draws
    /// no such row.
    #[test]
    fn timeline_event_hangs_its_detail_in_the_message_column() {
        let look = look();
        let mut with_detail = run("done", None);
        with_detail.detail = Some("Archived 18 files.".to_string());
        let drawn = text(&event_line(&state(), &look, &with_detail, 1, 60));
        assert_eq!(drawn, "   Archived 18 files.");
        assert_eq!(
            text(&event_line(&state(), &look, &run("done", None), 1, 60)),
            ""
        );
    }

    /// A narrow row drops whole facts: first the clock and then what stands behind it.
    #[test]
    fn a_narrow_closing_line_drops_whole_facts() {
        let draw = |width| {
            let failed = run("failed", Some("timeout"));
            text(&event_line(&state(), &look(), &failed, 0, width))
        };
        assert_eq!(draw(32), " \u{273b} Turn failed \u{b7} Ran out of time");
        assert_eq!(draw(20), " \u{273b} Turn failed");
    }

    /// The folded group names its count and the command that opens it, and the open one the
    /// command that folds it; a narrow line keeps the count and cuts the hint.
    #[test]
    fn timeline_event_names_the_expired_group() {
        let look = look();
        let folded = text(&expired_line(&look, 30, 0, false, false, 80));
        assert_eq!(folded, "▸ 30 expired questions · /expired shows them");
        let open = text(&expired_line(&look, 1, 0, false, true, 80));
        assert_eq!(open, "▾ 1 expired question · /expired folds them");
        let both = text(&expired_line(&look, 2, 1, false, false, 80));
        assert_eq!(both, "▸ 2 expired, 1 withdrawn · /expired shows them");
        let withdrawn = text(&expired_line(&look, 0, 1, false, false, 80));
        assert_eq!(withdrawn, "▸ 1 withdrawn question · /expired shows them");
        let permission = text(&expired_line(&look, 1, 0, true, false, 80));
        assert_eq!(permission, "▸ 1 expired permission · /expired shows them");
        let narrow = text(&expired_line(&look, 30, 0, false, false, 24));
        assert!(narrow.starts_with("▸ 30 expired questions"), "{narrow:?}");
        assert!(UnicodeWidthStr::width(narrow.as_str()) <= 24, "{narrow:?}");
        let tight = text(&expired_line(&look, 2, 1, false, false, 34));
        assert_eq!(tight, "▸ 2 expired, 1 withdrawn /expired");
        let without_room = text(&expired_line(&look, 2, 1, false, false, 32));
        assert_eq!(without_room, "▸ 2 expired, 1 withdrawn");
        let narrowest = text(&expired_line(&look, 2, 1, false, false, 28));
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
        assert!(drawn.ends_with("43 lines above · PgUp"), "{drawn:?}");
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
            "a-bot-with-a-name-that-runs-far-past-\u{2026}  Expires in 23h"
        );
        assert_eq!(wide.width(), 54);
        assert_eq!(text(&line(18)).trim_end(), "a-bot-with-a-name\u{2026}");
        let empty = split_line(
            Vec::new(),
            vec![Span::raw("Expires in 23h")],
            10,
            "\u{2026}",
        );
        assert_eq!(text(&empty), "");
    }

    /// The stop question carries the keys that answer it behind it, in the hint ink and two spaces
    /// apart: at 80 and at 60 columns the question and both keys stand whole, and a narrower row
    /// gives up the words "This ends its run." before the keys.
    #[test]
    fn the_stop_question_names_its_two_keys() {
        let look = look();
        let mut state = state();
        state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
        state.timelines.stop_asks = Some("hello".to_string());
        let hint = look.role(|roles| roles.hint);
        let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);

        // At both widths the whole row stands: the question, its words and both keys.
        for width in [80usize, 60] {
            let line = stop_line(&state, &look, "21:04", width).expect("the question draws");
            assert_eq!(
                text(&line),
                "21:04  Stop hello? This ends its run.  Enter Stop  Esc Keep",
                "{width}: {line:?}"
            );
            assert!(
                !text(&line).contains(ellipsis),
                "{width}: nothing is cut: {line:?}"
            );
            for word in ["Enter Stop", "Esc Keep"] {
                let span = line
                    .spans
                    .iter()
                    .find(|span| span.content.as_ref() == word)
                    .unwrap_or_else(|| panic!("{width}: no span for {word}: {line:?}"));
                assert_eq!(span.style, hint, "{width}: {word} draws in the hint ink");
            }
        }

        // A narrower row gives up the words first and keeps the question and both keys whole.
        let line = stop_line(&state, &look, "21:04", 50).expect("the question draws");
        assert_eq!(
            text(&line),
            "21:04  Stop hello?  Enter Stop  Esc Keep",
            "{line:?}"
        );

        // Narrower still, below the widths the keys are guaranteed at, the question stands whole
        // alone rather than cut.
        let line = stop_line(&state, &look, "21:04", 30).expect("the question draws");
        assert_eq!(text(&line), "21:04  Stop hello?", "{line:?}");
    }
}
