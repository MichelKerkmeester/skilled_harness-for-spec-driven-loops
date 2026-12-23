// ───────────────────────────────────────────────────────────────────
// MODULE: Live Run Screen
// ───────────────────────────────────────────────────────────────────

//! The live view: its title, the other bots, the steps of the run and the line that says where the
//! run and the reader stand.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::HashSet;

use ratatui::layout::Rect;
use ratatui::style::Style;
use ratatui::text::{Line, Span};
use ratatui::widgets::Paragraph;
use ratatui::Frame;

use crate::components::sidebar::bot_mark;
use crate::components::status_mark::{standing_mark, state_color};
use crate::components::step_row::{box_ground, note_line, step_lines};
use crate::components::{clip_spans, rule};
use crate::layout::live::{
    areas, body_column, drawn_head, find_title, has_clock, head_room, note_rows, runtime_name,
    text_column, verb_column, window_fold, words_column,
};
use crate::model::{parse_utc, RunEntry, RunState};
use crate::state::{
    bot_name, bots_by_attention, group_of, live_matches, newer_run, run_standing, shown_bot,
    step_count, step_place, waiting_items, Fold, FollowEnd, LiveFind, LiveView, Place, ReaderState,
    RunStanding, RunStep, State, StepLine, StepLineKind,
};
use crate::style::look::{Look, Tier};
use crate::style::metrics::{LIVE_PANEL_FROM, RULED_SIDEBAR_FROM};
use crate::style::sheet::SHEET;
use crate::text::age::{day_month, local_clock};
use crate::text::{count, printable, tail_within};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES AND CONSTANTS
// ───────────────────────────────────────────────────────────────────

type Words = Vec<Span<'static>>;

/// The blanks a row keeps between its left and its right words.
const ROW_GAP: usize = 2;

/// The window width from which the title names the runtime and the time beside the bot.
const RUN_FACTS_FROM: u16 = 80;

/// The words that lead a held view to the newest step. They take a click, since many keyboards have
/// no such key.
const NEWEST: (&str, &str) = ("End", " Newest");

/// The words for steps that could not be read.
const NOT_READ: [&str; 2] = [
    "The steps could not be read. The run is not affected.",
    "The steps could not be read.",
];

// ───────────────────────────────────────────────────────────────────
// 3. THE VIEW
// ───────────────────────────────────────────────────────────────────

/// Draws the live view over the region its areas name, down to the row above the key line.
pub fn draw(frame: &mut Frame, state: &State, look: &Look) {
    let Some(live) = state.live.as_ref() else {
        return;
    };
    let at = areas(state);
    let beside = state.size.cols >= LIVE_PANEL_FROM;
    let on_rule = beside && !look.titles_rows();
    if !on_rule {
        draw_rule(
            frame,
            if beside { at.title.x } else { 0 },
            at.title.y + 1,
            look,
        );
    }
    draw_rule(frame, 0, at.steps.bottom(), look);
    let (left, right, _) = title(state, look);
    if on_rule {
        rule::title_on_rule(
            frame,
            (at.title.x, at.title.y),
            at.title.width,
            &Line::from(left),
            true,
            look,
        );
        draw_right(frame, at.title, right);
    } else {
        draw_row(frame, at.title, left, right, look);
    }
    if let Some(row) = at.strip {
        frame.render_widget(strip(state, usize::from(row.width), look), row);
    }
    draw_steps(frame, at.steps, state, live, look);
    if let Some(find) = live.find.as_ref().filter(|_| !live.stopping) {
        return draw_find_line(frame, at.status, state, find, look);
    }
    let (left, right) = status_row(state, live, look);
    draw_row(frame, at.status, left, right, look);
}

/// Where the status row draws the words that lead to the newest step, absent while the view follows
/// it. The words are the same with every look, so one look finds them.
pub fn newest_cells(state: &State) -> Option<Rect> {
    let live = state
        .live
        .as_ref()
        .filter(|live| live.find.is_none() && !live.stopping)?;
    let at = areas(state).status;
    let look = Look::new(&SHEET, Tier::C16, false, false);
    let (_, right) = status_row(state, live, &look);
    let [.., key, does] = right.as_slice() else {
        return None;
    };
    if (key.content.as_ref(), does.content.as_ref()) != NEWEST {
        return None;
    }
    let width = u16::try_from(key.width() + does.width()).ok()?;
    let x = at.right().checked_sub(width)?;
    Some(Rect::new(x, at.y, width, 1))
}

/// The two sides of the status row.
fn status_row(state: &State, live: &LiveView, look: &Look) -> (Words, Words) {
    let width = usize::from(areas(state).status.width);
    if live.stopping {
        return (stop_question(state, width, look), Vec::new());
    }
    // Who needs you stands once in the window: in the header, in the title or here.
    let named = state.size.cols >= LIVE_PANEL_FROM || title(state, look).2;
    let needs = needs_you(state, look).filter(|_| !named);
    status(state, live, width, needs, look)
}

/// A thin rule from this column to the right edge.
fn draw_rule(frame: &mut Frame, x: u16, y: u16, look: &Look) {
    let line = look
        .glyph(|glyphs| glyphs.rule)
        .repeat(usize::from(frame.area().right().saturating_sub(x)));
    frame
        .buffer_mut()
        .set_string(x, y, line, look.role(|roles| roles.pane_rule));
}

fn width_of(words: &[Span<'static>]) -> usize {
    words.iter().map(Span::width).sum()
}

/// One row: the left words, cut where they would reach the right ones, and the right words at the
/// edge.
fn draw_row(frame: &mut Frame, area: Rect, left: Words, right: Words, look: &Look) {
    let taken = match width_of(&right) {
        0 => 0,
        right => right + ROW_GAP,
    };
    let room = usize::from(area.width).saturating_sub(taken);
    let left = clip_spans(left, room, look.glyph(|glyphs| glyphs.ellipsis));
    frame.render_widget(left, area);
    draw_right(frame, area, right);
}

/// The words at the right edge of a row, set off from a rule that runs up to them.
fn draw_right(frame: &mut Frame, area: Rect, mut right: Words) {
    if right.is_empty() {
        return;
    }
    right.insert(0, Span::raw(" "));
    let width = u16::try_from(width_of(&right)).unwrap_or(u16::MAX);
    let x = area.right().saturating_sub(width).max(area.x);
    frame
        .buffer_mut()
        .set_line(x, area.y, &Line::from(right), area.width);
}

/// A key and what it does, in the two inks the header line names its keys in.
fn key_hint(key: &'static str, does: &'static str, look: &Look) -> Words {
    vec![
        Span::styled(key, look.role(|roles| roles.app_title)),
        Span::styled(does, look.role(|roles| roles.footer_key_secondary)),
    ]
}

/// How many bots wait for an answer, absent while none does.
fn needs_you(state: &State, look: &Look) -> Option<Words> {
    let bots: HashSet<&str> = waiting_items(state)
        .iter()
        .map(|item| item.bot_id.as_str())
        .collect();
    let words = count(bots.len(), "needs you", "need you");
    let ink = look.role(|roles| roles.mark_needs_you);
    (!bots.is_empty()).then(|| vec![Span::styled(words, ink)])
}

/// The title: the view and the bot, where they fit its runtime and the run's time, and at the right
/// who needs you with the key that goes there. The last value says whether that stands in it.
///
/// Beside the bots panel the header line above says who needs you.
fn title(state: &State, look: &Look) -> (Words, Words, bool) {
    let width = usize::from(areas(state).title.width);
    let wide = has_clock(u16::try_from(width).unwrap_or(u16::MAX));
    let (gap, near) = if wide { ("    ", "   ") } else { ("  ", "  ") };
    let bot = shown_bot(state).map_or_else(String::new, |bot| printable(&bot_name(state, bot)));
    let view = if state.live_over() { "STEPS" } else { "LIVE" };
    let named = vec![
        Span::styled(view, look.role(|roles| roles.app_title)),
        Span::raw(gap),
        Span::styled(bot, look.role(|roles| roles.app_title)),
    ];
    let mut whole = named.clone();
    let facts = run_facts(state).filter(|_| wide);
    if let Some(facts) = facts.filter(|facts| !facts.is_empty()) {
        let separator = look.glyph(|glyphs| glyphs.separator);
        whole.push(Span::raw(gap));
        whole.push(Span::styled(
            facts.join(&format!(" {separator} ")),
            look.role(|roles| roles.row_meta),
        ));
    }
    let beside = state.size.cols >= LIVE_PANEL_FROM;
    let mut rights: Vec<Words> = Vec::new();
    if let Some(needs) = needs_you(state, look).filter(|_| !beside) {
        // On the run that asked, the key line leads to the question.
        if state.live_question().is_none() {
            for does in [" Next", ""] {
                let mut right = needs.clone();
                right.push(Span::raw(near));
                right.extend(key_hint("Ctrl+N", does, look));
                rights.push(right);
            }
        }
        rights.push(needs);
    }
    // Who needs you goes before what the run is, and the bot's name is never cut for either.
    for right in rights {
        for left in [&whole, &named] {
            if width_of(left) + ROW_GAP + width_of(&right) <= width {
                return (left.clone(), right, true);
            }
        }
    }
    let left = if width_of(&whole) <= width {
        whole
    } else {
        named
    };
    (left, Vec::new(), false)
}

/// The runtime and how long the run took, or the day it began when no steps of it were kept.
fn run_facts(state: &State) -> Option<Vec<String>> {
    let Some(run) = &state.steps.run else {
        if state.steps.outcome != Some(FollowEnd::NothingKept) {
            return None;
        }
        let at = &state.read_run()?.at;
        let clock = local_clock(at, state.local_offset);
        let day = day_month(state.now, parse_utc(at)?, state.local_offset);
        return Some(vec![format!("{day} {clock}")]);
    };
    // Below the width that has room for them the status row says the time alone.
    if state.size.cols < RUN_FACTS_FROM {
        return None;
    }
    let runtime = runtime_name(run.runtime.as_deref().unwrap_or_default());
    let took = standing(state).and_then(|standing| standing.took);
    let facts = [Some(runtime), took].into_iter().flatten();
    Some(facts.filter(|fact| !fact.is_empty()).collect())
}

/// The bots of the column the view covers: the shown one first, then as many others as fit and how
/// many more there are.
fn strip(state: &State, width: usize, look: &Look) -> Line<'static> {
    let shown = shown_bot(state);
    let (mut bots, others): (Vec<_>, Vec<_>) = bots_by_attention(state)
        .into_iter()
        .partition(|row| Some(row.bot_id.as_str()) == shown);
    bots.extend(others);
    let mut words: Words = Vec::new();
    for (at, row) in bots.iter().enumerate() {
        let (glyph, ink) = bot_mark(look, row, group_of(state, row));
        let name = printable(&bot_name(state, &row.bot_id));
        let mut chip: Words = match Some(row.bot_id.as_str()) == shown {
            true => vec![Span::styled(format!(" {glyph} {name} "), look.open_tab())],
            false => vec![
                Span::styled(glyph, ink),
                Span::styled(format!(" {name}"), look.role(|roles| roles.hint)),
            ],
        };
        if at > 0 {
            chip.insert(0, Span::raw("   "));
        }
        let left = bots.len() - at;
        // The count of the bots that find no room needs room itself.
        let more = |left: usize| format!("   +{left}");
        let kept = if left > 1 { more(left - 1).len() } else { 0 };
        if width_of(&words) + width_of(&chip) + kept > width {
            words.push(Span::styled(more(left), look.role(|roles| roles.row_meta)));
            break;
        }
        words.extend(chip);
    }
    clip_spans(words, width, look.glyph(|glyphs| glyphs.ellipsis))
}

/// The rows of the steps in the window, or what there is to say when the run has none.
fn draw_steps(frame: &mut Frame, area: Rect, state: &State, live: &LiveView, look: &Look) {
    let steps = &state.steps.steps;
    let oldest = steps.front().map_or(0, |step| step.number);
    let picked = live.pick();
    let mut lines: Vec<Line<'static>> = Vec::with_capacity(usize::from(area.height));
    // The rows of a step stand together, so each step in the window is drawn once.
    let mut drawn: Option<(u64, Vec<Line<'static>>)> = None;
    let mut grounds: Vec<Option<Style>> = Vec::with_capacity(usize::from(area.height));
    let mut ground = None;
    for (number, row) in live.window(usize::from(area.height)) {
        if drawn.as_ref().map(|(of, _)| *of) != Some(number) {
            let step = usize::try_from(number.saturating_sub(oldest))
                .ok()
                .and_then(|at| steps.get(at));
            let block = step.zip(live.rows.get(&number)).map(|(step, rows)| {
                let picked = picked == Some(number);
                let offset = state.local_offset;
                ground = box_ground(&step.record, rows.fold, look);
                step_lines(step, rows, picked, state.now, offset, area.width, look)
            });
            drawn = Some((number, block.unwrap_or_default()));
        }
        let line = drawn.as_mut().and_then(|(_, block)| block.get_mut(row));
        let line = line.map(std::mem::take).unwrap_or_default();
        let laid_out = live.rows.get(&number).and_then(|rows| rows.lines.get(row));
        // The blank row under a box and a row about the run stand on no ground.
        let is_note = laid_out.is_some_and(StepLine::is_note);
        grounds.push(ground.filter(|_| !is_note && !line.spans.is_empty()));
        lines.push(line);
    }
    if lines.is_empty() {
        return draw_sentences(frame, area, state, look);
    }
    frame.render_widget(Paragraph::new(lines), area);
    // The ground of a box takes the margin on both sides, so its words stand one cell inside it.
    let sides = [area.x.checked_sub(1), Some(area.right())];
    for (y, ground) in (area.y..).zip(grounds) {
        let Some(ground) = ground else { continue };
        for x in sides.into_iter().flatten() {
            if let Some(cell) = frame.buffer_mut().cell_mut((x, y)) {
                cell.set_style(ground);
            }
        }
    }
}

/// The sentences about a run that has no step to draw, from the first row on.
fn draw_sentences(frame: &mut Frame, area: Rect, state: &State, look: &Look) {
    // No mark stands before these words, so they get its cells too. Nothing scrolls here, and on
    // the smallest screen those cells decide whether a sentence is read to its end.
    let indent = text_column(area.width).saturating_sub(2);
    let room = usize::from(area.width).saturating_sub(indent).max(1);
    let (mut rows, below) = note_rows(state, area.width, room);
    rows.extend(below);
    let indent = " ".repeat(indent);
    // Words that only say to wait are quieter than words about the run.
    let ink = match state.steps.reader {
        ReaderState::Reading if !state.steps.failing => look.role(|roles| roles.hint),
        _ => look.role(|roles| roles.row),
    };
    let lines: Vec<Line<'static>> = rows
        .iter()
        .map(|row| match row.kind {
            StepLineKind::Busy | StepLineKind::Asks => {
                note_line(row, state.local_offset, area.width, look)
            }
            _ => Line::styled(format!("{indent}{}", row.text.trim_start()), ink),
        })
        .collect();
    frame.render_widget(Paragraph::new(lines), area);
}

// ───────────────────────────────────────────────────────────────────
// 4. THE FIND
// ───────────────────────────────────────────────────────────────────

/// Where the window draws the steps' own words, one area per row. The marks of a find go only
/// there, so no clock time, count or sentence of the view is marked that the find does not go to.
pub fn word_cells(state: &State, live: &LiveView) -> Vec<Rect> {
    let area = areas(state).steps;
    let mut cells = Vec::new();
    for (y, (number, row)) in (area.y..).zip(live.window(usize::from(area.height))) {
        let line = live.rows.get(&number).and_then(|rows| rows.lines.get(row));
        let step = state.steps.steps.iter().find(|step| step.number == number);
        let Some((line, step)) = line.zip(step) else {
            continue;
        };
        let (start, width) = match line.kind {
            StepLineKind::Head => title_cells(step, area.width, window_fold(state)),
            StepLineKind::Body | StepLineKind::Added | StepLineKind::Removed => (
                words_column(&step.record, area.width, window_fold(state)),
                usize::from(area.width),
            ),
            _ => continue,
        };
        let start = u16::try_from(start).unwrap_or(area.width).min(area.width);
        let width = u16::try_from(width).unwrap_or(area.width);
        let width = width.min(area.width - start);
        cells.push(Rect::new(area.x + start, y, width, 1));
    }
    cells
}

/// The column the title of a first row starts on and the cells it takes, none for a step the view
/// names itself.
fn title_cells(step: &RunStep, width: u16, fold: Fold) -> (usize, usize) {
    if find_title(&step.record).is_none() {
        return (0, 0);
    }
    let words = drawn_head(&step.record, width, fold);
    let verb = if words.verb.is_empty() {
        0
    } else {
        verb_column(width)
    };
    let fact = Span::raw(words.facts.join(" - ")).width();
    let title = Span::raw(words.title.as_str()).width();
    let column = body_column(&step.record, width);
    let room = head_room(words.verb, &words.title, fact, width, column).0;
    (column + verb, title.min(room))
}

/// The find line in the place of the status line: the text and its caret, then how many lines hold
/// it, or the place of the shown one among them and the keys that step on.
///
/// The end of a long text stays in view, and the keys go before it is cut. Who needs you goes last
/// where the title had no room for it, since this line hides the row that says it otherwise.
fn draw_find_line(frame: &mut Frame, area: Rect, state: &State, find: &LiveFind, look: &Look) {
    let found = live_matches(find).count();
    let place = match find.at.filter(|_| !find.typing) {
        _ if find.query.is_empty() => String::new(),
        _ if found == 0 => "no match".to_string(),
        // The place is counted from the newest match, the one the find starts on.
        Some(at) => {
            let newer = live_matches(find).filter(|to| *to >= at).count();
            format!("{} of {found}", newer.max(1))
        }
        None => count(found, "match", "matches"),
    };
    let place = vec![Span::styled(place, look.role(|roles| roles.row_meta))];
    let mut rights = vec![place.clone()];
    let named = state.size.cols >= LIVE_PANEL_FROM || title(state, look).2;
    if let Some(needs) = needs_you(state, look).filter(|_| !named) {
        let mut asks = place.clone();
        asks.push(Span::raw("   "));
        asks.extend(needs);
        rights.insert(0, asks);
    }
    if !find.typing && found > 0 {
        let mut keys = rights[0].clone();
        keys.push(Span::raw("   "));
        keys.extend(key_hint("n", " Next", look));
        keys.push(Span::raw("   "));
        keys.extend(key_hint("N", " Previous", look));
        rights.insert(0, keys);
    }
    let query = printable(&find.query);
    let label = Span::styled("Find", look.role(|roles| roles.app_title));
    let head = label.width() + ROW_GAP;
    // One cell stays for the caret behind the text.
    let room = |right: &Words| {
        let right = width_of(right) + ROW_GAP + 1;
        usize::from(area.width).saturating_sub(head + right)
    };
    let whole = Span::raw(query.as_str()).width();
    let fits = rights.iter().position(|right| whole <= room(right));
    let right = rights.swap_remove(fits.unwrap_or(rights.len() - 1));
    let query = tail_within(&query, room(&right));
    let caret = head + Span::raw(query.as_str()).width();
    let left = vec![
        label,
        Span::raw(" ".repeat(ROW_GAP)),
        Span::styled(query, look.role(|roles| roles.row)),
    ];
    draw_row(frame, area, left, right, look);
    if find.typing {
        let caret = u16::try_from(caret).unwrap_or(area.width);
        frame.set_cursor_position((area.x + caret.min(area.width), area.y));
    }
}

// ───────────────────────────────────────────────────────────────────
// 5. THE STATUS LINE
// ───────────────────────────────────────────────────────────────────

/// How the run stands, in the words every place uses. The page names the run, and a run that it does
/// not list yet is known by its own first record.
fn standing(state: &State) -> Option<RunStanding> {
    if let Some(run) = state.read_run() {
        return Some(run_standing(state, run));
    }
    let steps = &state.steps;
    // Without a record that it began, only an end that is known says something.
    let known = matches!(steps.outcome, None | Some(FollowEnd::NoEnd)) || steps.end.is_some();
    let run = steps.run.as_ref().filter(|_| known)?;
    Some(run_standing(
        state,
        &RunEntry {
            at: run.at.clone(),
            run_id: steps.run_id.clone(),
            state: "working".to_string(),
            ..RunEntry::default()
        },
    ))
}

/// The question that `Ctrl+C` puts in the place of the status line.
fn stop_question(state: &State, width: usize, look: &Look) -> Words {
    let bot = shown_bot(state).map_or_else(String::new, |bot| printable(&bot_name(state, bot)));
    let short = format!("Stop {bot}?");
    let long = format!("{short} This ends its run.");
    let ink = look.role(|roles| roles.row);
    let long = vec![Span::styled(long, ink)];
    match width_of(&long) <= width {
        true => long,
        false => vec![Span::styled(short, ink)],
    }
}

/// The status line: what the run does and for how long, its facts, and at the right who needs you
/// where nothing above says it, else how to get back to the newest step or whether the view follows.
///
/// A narrow line gives up its facts from the last to the first, but the count before the reason of a
/// failure, then the word before the time. A held view keeps its place longer than that word.
fn status(
    state: &State,
    live: &LiveView,
    width: usize,
    needs: Option<Words>,
    look: &Look,
) -> (Words, Words) {
    let steps = &state.steps;
    let unread = steps.failing && steps.steps.is_empty();
    let standing = standing(state).filter(|_| !unread);
    let heads = standing.as_ref().map(heads).unwrap_or_default();
    let held = matches!(live.place, Place::Held { .. });
    let mut facts = match steps.failing {
        true => vec![NOT_READ[0].to_string()],
        false => facts(state, live),
    };
    let reason = standing
        .as_ref()
        .and_then(|standing| standing.reason.clone())
        .filter(|_| !steps.failing);
    // It stands behind the count. A run without a step has no count.
    let behind = facts.len().min(1);
    facts.splice(behind..behind, reason.clone());

    let left = |head: &str, facts: &[String]| {
        let separator = format!(" {} ", look.glyph(|glyphs| glyphs.separator));
        let meta = look.role(|roles| roles.row_meta);
        let Some(standing) = &standing else {
            // How the run stands is not known, and what is known of its steps still says something.
            let words = if unread {
                String::new()
            } else {
                facts.join(&separator)
            };
            let said = (!words.is_empty()).then(|| Span::styled(words, meta));
            return said.into_iter().collect();
        };
        let ink = match &standing.state {
            mark @ (RunState::Working | RunState::NeedsYou) if !standing.settled => {
                state_color(look, mark)
            }
            _ => look.role(|roles| roles.row),
        };
        let mut words = vec![standing_mark(standing, look)];
        if !head.is_empty() {
            words.push(Span::styled(format!(" {head}"), ink));
        }
        for (at, fact) in facts.iter().enumerate() {
            let lead = match at == 0 && head.is_empty() {
                true => " ",
                false => separator.as_str(),
            };
            words.push(Span::styled(format!("{lead}{fact}"), meta));
        }
        words
    };
    // Every form of the left side, the one that says the most first. The mark alone comes last.
    let fewest = usize::from(held || steps.failing).min(facts.len());
    let mut lefts: Vec<Words> = (fewest..=facts.len())
        .rev()
        .map(|kept| match (kept, &reason) {
            // The count goes before the reason does. The place of a held view stays.
            (1, Some(reason)) if !held => left(&heads[0], std::slice::from_ref(reason)),
            _ => left(&heads[0], &facts[..kept]),
        })
        .collect();
    let whole = lefts.len();
    if steps.failing {
        lefts.extend(NOT_READ.map(|words| left("", &[words.to_string()])));
    } else if held {
        lefts.push(left("", &facts[..fewest]));
    }
    lefts.extend(heads.iter().map(|head| left(head, &[])));

    let beside = |lefts: &[Words], right: &Words| {
        let taken = match width_of(right) {
            0 => 0,
            right => right + ROW_GAP,
        };
        let left = lefts.iter().find(|left| width_of(left) + taken <= width)?;
        Some((left.clone(), right.clone()))
    };
    let mut rights: Vec<Words> = Vec::new();
    if held {
        rights = held_words(state, live, look);
    }
    if let Some(needs) = needs.filter(|_| state.live_question().is_none()) {
        for right in &mut rights {
            right.splice(0..0, needs.iter().cloned().chain([Span::raw("   ")]));
        }
        rights.push(needs);
    }
    if let Some(both) = rights.iter().find_map(|right| beside(&lefts, right)) {
        return both;
    }
    // Whether the view follows is worth less than any word of how the run stands.
    let place = follow_words(state, live).filter(|_| !held);
    let place = place.map(|words| vec![Span::styled(words, look.role(|roles| roles.row_meta))]);
    place
        .and_then(|place| beside(&lefts[..whole], &place))
        .or_else(|| beside(&lefts, &Vec::new()))
        .unwrap_or_default()
}

/// The words after the mark, from the whole ones to none: the word and the time, the time alone.
fn heads(standing: &RunStanding) -> [String; 3] {
    let took = standing.took.clone().unwrap_or_default();
    [standing.words.clone(), took, String::new()]
}

/// How many steps the run took, or the place of the picked one while the view is held, then how
/// many failed and how many tokens it used.
fn facts(state: &State, live: &LiveView) -> Vec<String> {
    let steps = &state.steps;
    let all = step_count(steps);
    if all == 0 {
        return Vec::new();
    }
    let held = matches!(live.place, Place::Held { .. });
    let mut facts = vec![match live.pick().filter(|_| held) {
        Some(picked) => format!("step {} of {all}", step_place(steps, picked).max(1)),
        None => count(all, "step", "steps"),
    }];
    let failed = steps
        .steps
        .iter()
        .filter(|step| {
            step.record.record == "tool" && step.record.state.as_deref() == Some("failed")
        })
        .count();
    // A step that left the store is not counted, so with one gone the number could be too low.
    if steps.end.is_some() && failed > 0 && steps.dropped == 0 {
        facts.push(count(failed, "failed step", "failed steps"));
    }
    let usage = steps.usage();
    let tokens = [usage.tokens_in, usage.tokens_out].into_iter().flatten();
    facts.extend(tokens.reduce(u64::saturating_add).map(tokens_label));
    facts
}

/// A number of tokens in thousands, or in millions from the first one.
fn tokens_label(tokens: u64) -> String {
    match tokens {
        0..1_000 => format!("{tokens} tokens"),
        1_000..1_000_000 => format!("{}k tokens", tokens / 1_000),
        _ => format!(
            "{}.{}M tokens",
            tokens / 1_000_000,
            tokens % 1_000_000 / 100_000
        ),
    }
}

/// The right side of a held view, the one that says the most first: what came since and the words
/// that lead there.
fn held_words(state: &State, live: &LiveView, look: &Look) -> Vec<Words> {
    let end = key_hint(NEWEST.0, NEWEST.1, look);
    let Some(news) = news(state, live, look) else {
        return vec![end];
    };
    let news = Span::styled(news, look.role(|roles| roles.row));
    let mut both = vec![news.clone(), Span::raw("   ")];
    both.extend(end.clone());
    match newer_run(state) {
        // A new run is news of its own, and the words that lead to it are the same.
        Some(_) => vec![both, vec![news]],
        None => vec![both, end],
    }
}

/// What came since the view was held.
fn news(state: &State, live: &LiveView, look: &Look) -> Option<String> {
    let Place::Held { seen, .. } = live.place else {
        return None;
    };
    if newer_run(state).is_some() {
        return Some("a new run started".to_string());
    }
    // A thought without words draws no row, so it is no news to scroll down for.
    let silent = live
        .rows
        .range(seen..)
        .filter(|(_, step)| step.lines.is_empty());
    let new = state.steps.next_number.saturating_sub(seen);
    let new = usize::try_from(new)
        .unwrap_or(usize::MAX)
        .saturating_sub(silent.count());
    let down = look.glyph(|glyphs| glyphs.arrow_down);
    let words = match state.size.cols < RULED_SIDEBAR_FROM {
        true => format!("{new} new"),
        false => count(new, "new step", "new steps"),
    };
    (new > 0).then(|| format!("{down} {words}"))
}

/// What the end of a following view stands for, absent while there is no step to follow and on a
/// run that asked, whose last row is the question.
fn follow_words(state: &State, live: &LiveView) -> Option<&'static str> {
    let steps = &state.steps;
    live.pick()?;
    let narrow = state.size.cols < RULED_SIDEBAR_FROM;
    let asked = steps.end.as_ref().and_then(|end| end.outcome.as_deref());
    if asked == Some("awaiting-decision") || steps.failing {
        return None;
    }
    if steps.end.is_some() || steps.outcome == Some(FollowEnd::NoEnd) {
        return Some(if narrow { "end" } else { "end of run" });
    }
    let words = if narrow {
        "newest"
    } else {
        "following the newest"
    };
    steps.outcome.is_none().then_some(words)
}

// ───────────────────────────────────────────────────────────────────
// 6. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::StepRecord;
    use crate::state::Size;

    /// A failed run says why. Where the row is too narrow the count goes first, then the reason and
    /// never the time.
    #[test]
    fn a_failed_run_says_why_and_drops_its_count_first() {
        let record = |record: &str, at: &str| StepRecord {
            record: record.to_string(),
            at: at.to_string(),
            ..StepRecord::default()
        };
        let mut state = State {
            size: Size { cols: 80, rows: 24 },
            live: Some(LiveView::default()),
            ..State::default()
        };
        state.steps.run_id = Some("r1".to_string());
        state.steps.run = Some(record("run", "2026-11-25T21:00:00.000Z"));
        state.steps.end = Some(StepRecord {
            outcome: Some("failed".to_string()),
            reason: Some("postcheck-failed".to_string()),
            ..record("end", "2026-11-25T21:04:00.000Z")
        });
        state.steps.dropped_counted = 38;
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let live = LiveView::default();
        let words = |width| {
            let (left, _) = status(&state, &live, width, None, &look);
            let words: String = left.iter().map(|span| span.content.as_ref()).collect();
            words
        };
        for (width, said) in [
            (80, "× failed after 4m · 38 steps · Postcheck failed"),
            (40, "× failed after 4m · Postcheck failed"),
            (30, "× failed after 4m"),
        ] {
            assert_eq!(words(width), said, "{width}");
        }
    }
}
