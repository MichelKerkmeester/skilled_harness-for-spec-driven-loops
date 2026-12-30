// ───────────────────────────────────────────────────────────────────
// MODULE: Health Page
// ───────────────────────────────────────────────────────────────────

//! The health and settings lists, which stand in the place of the input between two rules: the
//! health list's rows with the picked one on the selection band, and the settings with their
//! search, the picked one's meaning and the keys. One run's detail draws here too, as a short
//! conversation with its key hints, the input and the page's footer under it.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::{Line, Span};
use ratatui::widgets::{Clear, Paragraph};
use ratatui::Frame;
use unicode_width::UnicodeWidthStr;

use crate::components::clip_spans;
use crate::components::footer_keys::{run_footer, run_hint};
use crate::components::pane_frame::band;
use crate::components::schedule_line::right_aligned;
use crate::components::scroll_marker::talk_below_line;
use crate::components::sidebar::{
    bot_line, fault_line, pick_mark, search_line, time_column, ListColumns,
};
use crate::components::status_mark::state_color;
use crate::keys::Context;
use crate::layout::palette::{
    health, health_list, run_hint_stands, setting_list, HealthLine, HealthList, HealthPage,
    ListPlace, SettingLine, SettingList, LIST_NAME_COLUMN,
};
use crate::state::{
    context_stack, health_stops, health_target, picked_health, run_input_bot, HealthRow, PageInk,
    PageLead, State,
};
use crate::style::look::{Look, Surface};
use crate::style::sheet::DETAIL_LAST;
use crate::text::draft::{draft_caret, wrap_draft};
use crate::text::markdown::Join;
use crate::text::{count, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The health list's title.
pub const TITLE: &str = "Health";

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// One row of a run's page as the conversation draws it: the mark that leads the row in its
/// column, then each part of its words in its own ink.
pub fn row_line(row: &HealthRow, look: &Look, width: usize) -> Line<'static> {
    let HealthRow::Page { lead, parts } = row else {
        return Line::default();
    };
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let ink = |ink: &PageInk| {
        look.role(|roles| match ink {
            PageInk::Plain => roles.row,
            PageInk::Bold => roles.md_bold,
            PageInk::Dim => roles.row_meta,
            PageInk::Path => roles.md_bullet,
            PageInk::Failed => roles.turn_failed,
        })
    };
    let mut spans = match lead {
        PageLead::Dot(state) => vec![
            Span::raw(" "),
            Span::styled(look.glyph(|glyphs| glyphs.reply), state_color(look, state)),
            Span::raw(" "),
        ],
        PageLead::Corner => vec![
            Span::raw("   "),
            Span::styled(
                format!("{} ", look.glyph(|_| DETAIL_LAST)),
                look.role(|roles| roles.pane_rule),
            ),
        ],
        PageLead::Bullet => vec![
            Span::raw("   "),
            Span::styled(
                format!("{} ", look.glyph(|glyphs| glyphs.accent_bullet)),
                look.role(|roles| roles.md_bullet),
            ),
        ],
        PageLead::Star { failed } => {
            let ink = ink(if *failed {
                &PageInk::Failed
            } else {
                &PageInk::Dim
            });
            vec![Span::styled(format!(" {} ", look.star_spinner(0)), ink)]
        }
        PageLead::Text => vec![Span::raw("   ")],
        PageLead::Under(column) => vec![Span::raw(" ".repeat(*column))],
    };
    spans.extend(
        parts
            .iter()
            .map(|(text, part)| Span::styled(text.clone(), ink(part))),
    );
    clip_spans(spans, width, ellipsis)
}

/// A list between its two rules, in the place of the input: the rules of the message box, the
/// picked row's band under them, then the lines.
pub fn draw_list(frame: &mut Frame, place: ListPlace, lines: Vec<Line<'static>>, look: &Look) {
    frame.render_widget(Clear, place.outer);
    let rule = Line::styled(
        look.glyph(|glyphs| glyphs.rule)
            .repeat(usize::from(place.outer.width)),
        look.role(|roles| roles.composer_frame),
    );
    for y in [place.outer.y, place.outer.bottom().saturating_sub(1)] {
        if place.outer.height > 0 {
            let row = Rect::new(place.outer.x, y, place.outer.width, 1);
            frame.render_widget(Paragraph::new(rule.clone()), row);
        }
    }
    band(frame, place.rows, &lines, look);
    frame.render_widget(Paragraph::new(lines), place.rows);
}

/// The row that counts what stands above or below a list's window.
pub fn more_rows(left: usize, up: bool, look: &Look) -> Line<'static> {
    let arrow = match up {
        true => look.glyph(|glyphs| glyphs.arrow_up),
        false => look.glyph(|glyphs| glyphs.arrow_down),
    };
    Line::styled(
        format!("  {arrow} {left} more"),
        look.role(|roles| roles.row_meta),
    )
}

/// The health list's title, with how many problems it lists at its right. A calm list counts none.
fn health_title(state: &State, look: &Look, width: usize) -> Line<'static> {
    let left = vec![Span::styled(
        TITLE.to_string(),
        look.role(|roles| roles.md_bold),
    )];
    let problems = health_stops(state).len();
    if problems == 0 {
        return Line::from(left);
    }
    let right = vec![Span::styled(
        format!("{} ", count(problems, "problem", "problems")),
        look.role(|roles| roles.row_meta),
    )];
    right_aligned(left.clone(), right, width).unwrap_or_else(|| Line::from(left))
}

/// The keys of the health list.
fn health_hint(state: &State, look: &Look, width: usize) -> Line<'static> {
    let up = look.glyph(|glyphs| glyphs.arrow_up);
    let down = look.glyph(|glyphs| glyphs.arrow_down);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let ids = match state.health.as_ref().is_some_and(|open| open.ids) {
        true => "i hide ids",
        false => "i show ids",
    };
    let words =
        format!("{up}{down} move {separator} Enter open {separator} {ids} {separator} Esc close");
    clip_spans(
        vec![Span::styled(words, look.role(|roles| roles.row_meta))],
        width,
        look.glyph(|glyphs| glyphs.ellipsis),
    )
}

/// The columns the bot rows of one health list share.
pub(crate) fn health_columns(state: &State, list: &HealthList) -> ListColumns {
    let bots = list.rows.iter().filter_map(|row| match row {
        HealthRow::Bot { bot_id, .. } => Some(bot_id.as_str()),
        _ => None,
    });
    ListColumns {
        name: list.indent - LIST_NAME_COLUMN - 2,
        time: time_column(state, bots),
    }
}

/// One row of the health list. A bot's row and a listener's row wear the pick mark and the band
/// while picked. What stands under a bot starts on the column its words do.
pub(crate) fn health_row_line(
    state: &State,
    look: &Look,
    list: &HealthList,
    columns: ListColumns,
    index: usize,
    width: usize,
) -> Line<'static> {
    let Some(row) = list.rows.get(index) else {
        return Line::default();
    };
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let under = |text: &str, style| {
        clip_spans(
            vec![
                Span::raw(" ".repeat(list.indent)),
                Span::styled(text.to_string(), style),
            ],
            width,
            ellipsis,
        )
    };
    // Only the first row of what is picked wears the band, not the lines that carry it on.
    let first =
        index == 0 || health_target(&list.rows, index - 1) != health_target(&list.rows, index);
    let picked = first && picked_health(state) == health_target(&list.rows, index);
    match row {
        HealthRow::Bot {
            bot_id,
            name,
            mark,
            said,
        } => {
            let banded = look.on(Surface::Selection);
            let look = if picked { &banded } else { look };
            let status = state
                .status
                .rows
                .rows
                .iter()
                .find(|row| &row.bot_id == bot_id);
            match (said, status) {
                (Some(said), _) => fault_line(look, *mark, name, said, picked, columns, width),
                (None, Some(status)) => bot_line(state, look, status, picked, columns, width),
                (None, None) => Line::default(),
            }
        }
        HealthRow::Detail(text) => under(text, look.role(|roles| roles.row_meta)),
        HealthRow::Fix(text) => under(text, look.role(|roles| roles.md_bullet)),
        HealthRow::Listener { text, .. } => {
            let banded = look.on(Surface::Selection);
            let look = if picked { &banded } else { look };
            let failed = look.role(|roles| roles.flag_failed);
            let (mark, mark_style) = pick_mark(look, picked);
            // A line that goes on keeps the mark's column blank under it.
            let sign = if first {
                look.glyph(|glyphs| glyphs.failed)
            } else {
                " "
            };
            clip_spans(
                vec![
                    Span::styled(mark, mark_style),
                    Span::raw(" "),
                    Span::styled(sign, failed),
                    Span::raw(" "),
                    Span::styled(text.clone(), failed),
                ],
                width,
                ellipsis,
            )
        }
        HealthRow::Note(text) => clip_spans(
            vec![
                Span::raw("  "),
                Span::styled(text.clone(), look.role(|roles| roles.row_meta)),
            ],
            width,
            ellipsis,
        ),
        HealthRow::Gap | HealthRow::Page { .. } => Line::default(),
    }
}

/// The health list on the screen.
fn draw_health_list(frame: &mut Frame, state: &State, look: &Look, list: &HealthList) {
    let width = usize::from(list.place.rows.width);
    let columns = health_columns(state, list);
    let lines = list
        .lines
        .iter()
        .map(|line| match line {
            HealthLine::Title => health_title(state, look, width),
            HealthLine::Hint => health_hint(state, look, width),
            HealthLine::Blank => Line::default(),
            HealthLine::Row(index) => health_row_line(state, look, list, columns, *index, width),
            HealthLine::Above(left) => more_rows(*left, true, look),
            HealthLine::Below(left) => more_rows(*left, false, look),
        })
        .collect();
    draw_list(frame, list.place, lines, look);
}

/// One setting's row: the arrow on the picked one, its name and its value.
fn setting_line(
    look: &Look,
    name: &str,
    value: &str,
    picked: bool,
    column: usize,
    width: usize,
) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let accent = look.role(|roles| roles.md_bullet);
    let (mark, named, held) = match picked {
        true => (look.glyph(|glyphs| glyphs.arrow_to), accent, accent),
        false => (
            " ",
            look.role(|roles| roles.row),
            look.role(|roles| roles.row_meta),
        ),
    };
    let pad = column.saturating_sub(2 + name.width()).max(1);
    clip_spans(
        vec![
            Span::styled(format!("{mark} "), accent),
            Span::styled(format!("{name}{}", " ".repeat(pad)), named),
            Span::styled(value.to_string(), held),
        ],
        width,
        ellipsis,
    )
}

/// The settings list on the screen, with the caret after its search.
fn draw_setting_list(frame: &mut Frame, state: &State, look: &Look, list: &SettingList) {
    let width = usize::from(list.place.rows.width);
    let search = state.health.as_ref().map_or("", |open| &open.search);
    let meta = look.role(|roles| roles.row_meta);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let quiet = |words: String| {
        clip_spans(
            vec![Span::raw("  "), Span::styled(words, meta)],
            width,
            ellipsis,
        )
    };
    let mut caret = None;
    let mut lines = Vec::with_capacity(list.lines.len());
    for (at, line) in list.lines.iter().enumerate() {
        lines.push(match line {
            SettingLine::Search => {
                let (line, column) = search_line(look, search, width);
                caret = Some((column, at));
                line
            }
            SettingLine::Blank => Line::default(),
            SettingLine::Row(row) => setting_line(
                look,
                row.setting.name(),
                &row.value,
                list.picked == Some(row.setting),
                list.value_column,
                width,
            ),
            SettingLine::Nothing => quiet(format!("Nothing matches {}.", printable(search))),
            SettingLine::Explain(words) => quiet(words.clone()),
            SettingLine::Failed(words, first) => {
                let sign = match first {
                    true => look.glyph(|glyphs| glyphs.failed),
                    false => " ",
                };
                clip_spans(
                    vec![
                        Span::raw("  "),
                        Span::styled(sign, look.role(|roles| roles.mark_failed)),
                        Span::raw(" "),
                        Span::styled(words.clone(), look.role(|roles| roles.status_failed)),
                    ],
                    width,
                    ellipsis,
                )
            }
            SettingLine::Hint => {
                let separator = look.glyph(|glyphs| glyphs.separator);
                let esc = match search.is_empty() {
                    true => "Esc to close",
                    false => "Esc to clear",
                };
                quiet(format!(
                    "Type to search {separator} Enter/Space to change {separator} {esc}"
                ))
            }
            SettingLine::Above(left) => more_rows(*left, true, look),
            SettingLine::Below(left) => more_rows(*left, false, look),
        });
    }
    draw_list(frame, list.place, lines, look);
    if let Some((column, at)) = caret {
        let place = list.place.rows;
        let x = place
            .x
            .saturating_add(u16::try_from(column).unwrap_or(u16::MAX));
        let y = place
            .y
            .saturating_add(u16::try_from(at).unwrap_or(u16::MAX));
        frame.set_cursor_position((x, y));
    }
}

/// The rows the open health or settings list takes on a screen.
pub fn health_place(state: &State, screen: Rect) -> ListPlace {
    match state.health.as_ref() {
        Some(open) if open.settings => setting_list(state, screen).place,
        _ => health_list(state, screen).place,
    }
}

/// The last row of a sheet that goes on: how many of its lines are below, in the longest form
/// that fits. The keys that reach them stand in the footer.
pub fn more_below(left: usize, width: usize, look: &Look) -> Line<'static> {
    let down = look.glyph(|glyphs| glyphs.arrow_down);
    let counted = count(left, "more line", "more lines");
    let forms = [
        format!("  {down} {counted}"),
        format!("  {down} {left} more"),
    ];
    let text = forms
        .into_iter()
        .find(|form| UnicodeWidthStr::width(form.as_str()) <= width)
        .unwrap_or_else(|| format!("  {down}"));
    Line::styled(text, look.role(|roles| roles.note))
}

/// The page's rows a frame shows, from the state's scroll, and whether its last row counts the
/// lines below them.
fn shown(state: &State, placed: &HealthPage) -> (usize, usize, bool) {
    let scroll = state.health.as_ref().map_or(0, |open| open.scroll);
    let start = scroll.min(placed.rows.len().saturating_sub(placed.room));
    let end = start.saturating_add(placed.room).min(placed.rows.len());
    // A page that goes on gives its last row to the count of what is left.
    let below = end < placed.rows.len() && placed.room > 1;
    (start, end - usize::from(below), below)
}

/// The drawn rows of the sheet that carry on the row above, by screen row, with the column their
/// words start on and how they join, so a copy reads a wrapped value whole.
pub fn wrapped_rows(main: Rect, state: &State) -> Vec<(u16, u16, Join)> {
    let placed = health(state, main);
    let (start, end, _) = shown(state, &placed);
    if !state.run_sheet() {
        return wrapped_list_rows(state);
    }
    let first = placed.panel.y;
    placed
        .joins
        .iter()
        .filter(|(at, _)| (start..end).contains(at))
        .filter_map(|(at, join)| {
            let indent = match placed.rows.get(*at)? {
                HealthRow::Page { lead, .. } => lead.column(),
                _ => 0,
            };
            let y = first.saturating_add(u16::try_from(at - start).ok()?);
            let column = placed.panel.x.saturating_add(u16::try_from(indent).ok()?);
            // The words above the first shown row are scrolled off, so it joins nothing drawn.
            let join = if *at == start { Join::Line } else { *join };
            Some((y, column, join))
        })
        .collect()
}

/// The wrapped rows of the health list, as `wrapped_rows` reports them. The settings list wraps
/// only the picked setting's meaning, which no copy needs whole.
fn wrapped_list_rows(state: &State) -> Vec<(u16, u16, Join)> {
    if state.health.as_ref().is_none_or(|open| open.settings) {
        return Vec::new();
    }
    let screen = Rect::new(0, 0, state.size.cols, state.size.rows);
    let list = health_list(state, screen);
    let shown: Vec<usize> = list
        .lines
        .iter()
        .filter_map(|line| match line {
            HealthLine::Row(index) => Some(*index),
            _ => None,
        })
        .collect();
    list.lines
        .iter()
        .enumerate()
        .filter_map(|(at, line)| {
            let HealthLine::Row(index) = line else {
                return None;
            };
            let (_, join) = list.joins.iter().find(|(wrapped, _)| wrapped == index)?;
            let indent = match list.rows.get(*index)? {
                HealthRow::Detail(_) | HealthRow::Fix(_) => list.indent,
                HealthRow::Listener { .. } => LIST_NAME_COLUMN,
                HealthRow::Note(_) => 2,
                _ => 0,
            };
            let y = list.place.rows.y.saturating_add(u16::try_from(at).ok()?);
            let column = list
                .place
                .rows
                .x
                .saturating_add(u16::try_from(indent).ok()?);
            // The words above the first shown row are scrolled off, so it joins nothing drawn.
            let join = if shown.first() == Some(index) {
                Join::Line
            } else {
                *join
            };
            Some((y, column, join))
        })
        .collect()
}

/// Draws the open list at the foot of `body`, or the run's page over the whole of it.
pub fn draw_health(frame: &mut Frame, body: Rect, state: &State, look: &Look) {
    if body.width == 0 || body.height == 0 {
        return;
    }
    if state.run_sheet() {
        let placed = health(state, body);
        // The page covers the pane rows it took, so nothing the pane drew shows through.
        frame.render_widget(Clear, placed.panel);
        draw_run(frame, state, look, &placed);
        return;
    }
    match state.health.as_ref() {
        Some(open) if open.settings => {
            draw_setting_list(frame, state, look, &setting_list(state, body));
        }
        _ => draw_health_list(frame, state, look, &health_list(state, body)),
    }
}

/// A run's page: its rows from the top of the screen, then the key hints, the input between its
/// two rules and the two footer rows. What is typed here leaves for the message box of the run's
/// bot, so the input stands only where there is such a box.
fn draw_run(frame: &mut Frame, state: &State, look: &Look, placed: &HealthPage) {
    let rect = placed.panel;
    let width = usize::from(rect.width);
    let (start, end, below) = shown(state, placed);
    let left = placed.rows.len() - end;
    let mut lines: Vec<Line<'static>> = placed.rows[start..end]
        .iter()
        .map(|row| row_line(row, look, width))
        .collect();
    // No key bar draws under a run's page, so the count names the key that reaches the rest.
    if below {
        lines.push(talk_below_line(left, width, look));
    }
    let room = u16::try_from(placed.room).unwrap_or(u16::MAX);
    frame.render_widget(
        Paragraph::new(lines),
        Rect::new(rect.x, rect.y, rect.width, room.min(rect.height)),
    );
    let rule = Line::styled(
        look.glyph(|glyphs| glyphs.rule).repeat(width),
        look.role(|roles| roles.composer_frame),
    );
    let mut foot = Vec::new();
    if run_hint_stands(rect.height) {
        foot.push(run_hint(state, look, width));
    }
    let (input, caret) = run_input(state, look, width);
    let input_row = room.saturating_add(u16::try_from(foot.len()).unwrap_or(0) + 1);
    foot.extend([rule.clone(), input, rule]);
    foot.extend(run_footer(state, look, width));
    let height = rect.height.saturating_sub(room);
    frame.render_widget(
        Paragraph::new(foot),
        Rect::new(rect.x, rect.y.saturating_add(room), rect.width, height),
    );
    let typing = context_stack(state).first() == Some(&Context::Health);
    if let Some(column) = caret.filter(|_| typing && input_row < rect.height) {
        frame.set_cursor_position((rect.x + column, rect.y + input_row));
    }
}

/// The run page's one input row and the column of its caret: the prompt and the row of the
/// standing draft the next character joins. No prompt and no caret where the run's bot has no
/// message box.
fn run_input(state: &State, look: &Look, width: usize) -> (Line<'static>, Option<u16>) {
    let Some(bot) = run_input_bot(state) else {
        return (Line::default(), None);
    };
    let lead = format!(" {} ", look.glyph(|glyphs| glyphs.composer_prompt));
    let lead_width = UnicodeWidthStr::width(lead.as_str());
    let draft = match state.chat_view.bot.as_ref() == Some(&bot) {
        true => state.chat_view.draft.as_str(),
        false => "",
    };
    let room = width.saturating_sub(lead_width).max(1);
    let (row, column) = draft_caret(draft, room, draft.chars().count());
    let words = wrap_draft(draft, room)
        .get(row)
        .map_or_else(String::new, |row| printable(row));
    let line = clip_spans(
        vec![
            Span::styled(lead, look.role(|roles| roles.hint)),
            Span::styled(words, look.role(|roles| roles.composer)),
        ],
        width,
        look.glyph(|glyphs| glyphs.ellipsis),
    );
    let caret = (lead_width + column).min(width.saturating_sub(1));
    (line, u16::try_from(caret).ok())
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::keys::Key;
    use crate::layout::palette::{health_hit_at, SETTING_FAILED_INDENT};
    use crate::model::{StatusPayload, StatusRow};
    use crate::state::{
        settings_rows, Health, HealthPick, Msg, Remote, Setting, Size, Source, StatusLine,
    };
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;
    use ratatui::backend::TestBackend;
    use ratatui::Terminal;

    /// A state at one size with the list open and a status read of `count` bots that each need a
    /// reinstall, so the list holds a block per bot, with the pick on one of them.
    fn state_at(width: u16, height: u16, count: usize, pick: usize) -> State {
        let rows = (0..count)
            .map(|at| StatusRow {
                kind: "bot".to_string(),
                bot_id: format!("bot{at}"),
                state: "needs-reinstall".to_string(),
                fix: Some(format!("bots schedule install bot{at}")),
                ..StatusRow::default()
            })
            .collect();
        State {
            size: Size {
                cols: width,
                rows: height,
            },
            health: Some(Health {
                pick: Some(HealthPick::Bot(format!("bot{pick}"))),
                ..Health::default()
            }),
            status: Remote {
                rows: StatusPayload {
                    rows,
                    ..StatusPayload::default()
                },
                last_ok_at: Some(1),
                ..Remote::default()
            },
            ..State::default()
        }
    }

    /// Draws the list on a screen of the given size and returns each row's text.
    fn drawn(state: &State, width: u16, height: u16) -> Vec<String> {
        let mut terminal =
            Terminal::new(TestBackend::new(width, height)).expect("the test terminal opens");
        let look = Look::new(&SHEET, Tier::C16, false, false);
        terminal
            .draw(|frame| draw_health(frame, frame.area(), state, &look))
            .expect("the list draws");
        let buffer = terminal.backend().buffer();
        (0..height)
            .map(|y| (0..width).map(|x| buffer[(x, y)].symbol()).collect())
            .collect()
    }

    /// A bot's row says its fault, and its repair command stands under it on the same column.
    #[test]
    fn health_list_puts_the_fix_under_its_bot() {
        let state = state_at(120, 40, 1, 0);
        let rows = drawn(&state, 120, 40);
        let at = rows
            .iter()
            .position(|row| row.starts_with(TITLE))
            .expect("the title is drawn");
        assert!(rows[at].trim_end().ends_with("1 problem"), "{:?}", rows[at]);
        assert_eq!(rows[at + 2].trim(), "");
        assert!(rows[at + 3].starts_with("\u{203a} "), "{:?}", rows[at + 3]);
        assert!(rows[at + 3].contains("bot0  Its schedule needs a reinstall"));
        assert_eq!(rows[at + 4].trim_end(), "          to fix it, run:");
        assert_eq!(
            rows[at + 5].trim_end(),
            "          bots schedule install bot0"
        );
    }

    /// A list taller than its room keeps the picked bot with its command in view and counts what
    /// stands above and below.
    #[test]
    fn health_list_keeps_the_pick_in_view() {
        let state = state_at(80, 24, 12, 7);
        let rows = drawn(&state, 80, 24).join("\n");
        assert!(rows.contains("bots schedule install bot7"), "{rows}");
        assert!(rows.contains("\u{2191} "), "{rows}");
        assert!(rows.contains("\u{2193} "), "{rows}");
    }

    /// The line for a settings file that did not take a change stands whole on a small screen,
    /// with a path far wider than it.
    #[test]
    fn a_failed_save_is_readable_whole_at_80_columns() {
        let path = format!(
            "/home/{}/skilled-bots/ui.json",
            "a-long-folder-name/".repeat(8)
        );
        let error = format!("Could not save settings: {path}: Permission denied (os error 13)");
        let mut state = state_at(80, 24, 0, 0);
        state.health = Some(Health {
            settings: true,
            ..Health::default()
        });
        state.last_error = Some(StatusLine {
            source: Source::Shell,
            text: error.clone(),
        });

        let rows = drawn(&state, 80, 24);
        let first = rows
            .iter()
            .position(|row| row.contains("Could not save"))
            .expect("the failure is drawn");
        let said: String = rows[first..]
            .iter()
            .take_while(|row| !row.trim().is_empty())
            .map(|row| row.chars().skip(SETTING_FAILED_INDENT).collect::<String>())
            .collect();
        let packed = |words: &str| words.split_whitespace().collect::<String>();
        assert_eq!(packed(&said), packed(&error), "{rows:#?}");
    }

    /// The line for a settings file that did not take a change stands whole at every size the
    /// list draws at, with the picked row beside it, and a path far wider than a small screen
    /// still leaves its reason readable.
    #[test]
    fn a_failed_save_is_readable_whole_at_every_size() {
        let packed = |words: &str| words.split_whitespace().collect::<String>();
        let error =
            "Could not save settings: /Users/ada/.config/ui.json: Permission denied (os error 13)";
        for (width, height) in [(40, 10), (80, 24), (120, 40)] {
            let mut state = state_at(width, height, 0, 0);
            state.health = Some(Health {
                settings: true,
                ..Health::default()
            });
            state.last_error = Some(StatusLine {
                source: Source::Shell,
                text: error.to_string(),
            });
            let rows = drawn(&state, width, height);
            let frame = rows.join("\n");
            assert!(
                packed(&frame).contains(&packed(error)),
                "{width}x{height}: the message is cut:\n{frame}"
            );
            assert!(
                rows.iter().any(|row| row.contains("\u{2192} Theme")),
                "{width}x{height}: the picked row is gone:\n{frame}"
            );
        }
        // A path far wider than the small screen: the message keeps its last rows, where the
        // reason stands.
        let path = format!(
            "/home/{}/skilled-bots/ui.json",
            "a-long-folder-name/".repeat(8)
        );
        let mut state = state_at(40, 10, 0, 0);
        state.health = Some(Health {
            settings: true,
            ..Health::default()
        });
        state.last_error = Some(StatusLine {
            source: Source::Shell,
            text: format!("Could not save settings: {path}: Permission denied (os error 13)"),
        });
        let rows = drawn(&state, 40, 10);
        let frame = rows.join("\n");
        assert!(
            packed(&frame).contains(&packed("Permission denied (os error 13)")),
            "the reason is cut:\n{frame}"
        );
        assert!(
            rows.iter().any(|row| row.contains("\u{2192} Theme")),
            "the picked row is gone:\n{frame}"
        );
    }

    /// A short screen with no failure keeps what each picked setting means beside its picked
    /// row: the keys give way before the meaning does, so no setting loses its explanation.
    #[test]
    fn a_short_screen_keeps_what_each_picked_setting_means() {
        let packed = |words: &str| words.split_whitespace().collect::<String>();
        for setting in Setting::ALL {
            let mut state = state_at(40, 10, 0, 0);
            state.health = Some(Health {
                settings: true,
                setting_pick: Some(setting),
                ..Health::default()
            });
            let rows = drawn(&state, 40, 10);
            let frame = rows.join("\n");
            let explain = settings_rows(&state)
                .into_iter()
                .find(|row| row.setting == setting)
                .expect("the setting is listed")
                .explain;
            assert!(
                packed(&frame).contains(&packed(&explain)),
                "{setting:?}: the meaning is cut:\n{frame}"
            );
            assert!(
                rows.iter().any(|row| row.contains('\u{2192}')),
                "{setting:?}: the picked row is gone:\n{frame}"
            );
        }
    }

    /// Three bots whose blocks are taller than a small screen: each has a repair command that
    /// wraps onto several rows.
    fn tall_state(width: u16, height: u16) -> State {
        let mut state = state_at(width, height, 3, 0);
        for row in &mut state.status.rows.rows {
            row.fix = Some(format!(
                "bots schedule install {} --with a-long option that goes on over several rows",
                row.bot_id
            ));
        }
        state
    }

    fn placed(state: &State) -> HealthList {
        health_list(state, Rect::new(0, 0, state.size.cols, state.size.rows))
    }

    fn shown_rows(list: &HealthList) -> Vec<usize> {
        list.lines
            .iter()
            .filter_map(|line| match line {
                HealthLine::Row(index) => Some(*index),
                _ => None,
            })
            .collect()
    }

    fn press(state: &mut State, key: Key) {
        crate::update::update(state, Msg::Key(key));
    }

    /// Every drawn row that a click reaches is a row of that bot, and no other row is reached.
    fn assert_clicks_match_the_frame(state: &State) {
        let (width, height) = (state.size.cols, state.size.rows);
        let at = format!("{width}x{height}");
        let rows = drawn(state, width, height);
        let list = placed(state);
        let mut bot = picked_health(state);
        for row in 0..height {
            let line = row
                .checked_sub(list.place.rows.y)
                .and_then(|line| list.lines.get(usize::from(line)));
            let hit = health_hit_at(state, row);
            let Some(HealthLine::Row(index)) = line else {
                assert_eq!(hit, None, "{at}: row {row} {rows:#?}");
                continue;
            };
            let text = &rows[usize::from(row)];
            let named = (0..3).find(|bot| {
                let rest: String = text.chars().skip(LIST_NAME_COLUMN).collect();
                rest.starts_with(&format!("bot{bot} "))
            });
            if let Some(named) = named {
                bot = Some(HealthPick::Bot(format!("bot{named}")));
            }
            match list.rows[*index] {
                HealthRow::Gap => assert_eq!(hit, None, "{at}: row {row} {rows:#?}"),
                _ => assert_eq!(hit, bot, "{at}: row {row} {rows:#?}"),
            }
        }
    }

    /// Down walks every line of a block taller than the room before it goes on, Up walks the
    /// same steps back, the count below is true and a click hits the drawn row all the way.
    #[test]
    fn a_tall_block_is_read_to_its_end_with_the_arrows() {
        for (width, height) in [(120, 40), (80, 24), (40, 10), (24, 8)] {
            let at = format!("{width}x{height}");
            let mut state = tall_state(width, height);
            let mut seen = std::collections::BTreeSet::new();
            let mut walk = Vec::new();
            for _ in 0..200 {
                let list = placed(&state);
                let shown = shown_rows(&list);
                seen.extend(shown.iter().copied());
                for line in &list.lines {
                    if let HealthLine::Below(left) = line {
                        let end = shown.last().expect("a row is shown") + 1;
                        assert_eq!(*left, list.rows.len() - end, "{at}");
                    }
                }
                assert_clicks_match_the_frame(&state);
                walk.push((picked_health(&state), list.inner));
                press(&mut state, Key::Down);
                if walk[0] == (picked_health(&state), placed(&state).inner) {
                    break;
                }
            }
            let rows = placed(&state).rows;
            for (index, row) in rows.iter().enumerate() {
                assert!(
                    seen.contains(&index) || *row == HealthRow::Gap,
                    "{at}: {row:?} is never shown"
                );
            }
            for step in walk.iter().rev() {
                press(&mut state, Key::Up);
                assert_eq!(*step, (picked_health(&state), placed(&state).inner), "{at}");
            }
        }
    }

    /// The offset inside a block belongs to the pick and the size: a new one of either starts
    /// from the first line, and the page keys leave it alone.
    #[test]
    fn a_new_pick_or_size_reads_a_block_from_its_start() {
        let mut state = tall_state(40, 10);
        press(&mut state, Key::Down);
        let scroll = |state: &State| state.health.as_ref().map_or(0, |open| open.scroll);
        assert_eq!(scroll(&state), 1);
        press(&mut state, Key::PageDown);
        press(&mut state, Key::PageUp);
        assert_eq!(scroll(&state), 1);
        crate::update::update(&mut state, Msg::Resize { cols: 40, rows: 11 });
        assert_eq!(scroll(&state), 0);
    }

    /// The window starts on a bot's row while the picked block fits whole, so no command stands
    /// with no bot above it.
    #[test]
    fn the_window_starts_on_a_bot_row() {
        for (width, height) in [(120, 20), (80, 24), (80, 16), (60, 18)] {
            for pick in 0..8 {
                let state = state_at(width, height, 8, pick);
                let list = placed(&state);
                if list.inner_most > 0 {
                    continue;
                }
                let first = shown_rows(&list)[0];
                assert!(
                    matches!(list.rows[first], HealthRow::Bot { .. } | HealthRow::Gap),
                    "{width}x{height} pick {pick}: {:?}",
                    list.lines
                );
            }
        }
    }
}
