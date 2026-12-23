// ───────────────────────────────────────────────────────────────────
// MODULE: Health Page
// ───────────────────────────────────────────────────────────────────

//! The health page: the sheet that covers the main pane under its rule, its title, and a block for
//! each bot that needs a look, a line for each listener that is down or its calm line, paged
//! through the state's own scroll.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::style::Style;
use ratatui::text::{Line, Span};
use ratatui::widgets::{Clear, Paragraph};
use ratatui::Frame;
use unicode_width::UnicodeWidthStr;

use crate::components::clip_spans;
use crate::components::panel;
use crate::components::schedule_line::right_aligned;
use crate::components::sidebar::group_mark;
use crate::components::status_mark::standing_mark;
use crate::layout::overlay::rule_rows;
use crate::layout::palette::{health, HealthPage};
use crate::model::{parse_utc, RunState};
use crate::state::{bot_name, waiting_items, FieldInk, Health, HealthRow, State};
use crate::style::look::{
    Look, Role, DIAGNOSIS_CONSEQUENCE, DIAGNOSIS_DONE, DIAGNOSIS_FAILED, DIAGNOSIS_REASON,
};
use crate::text::age::{day_month, local_clock};
use crate::text::markdown::Join;
use crate::text::{count, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The page's title, drawn above its rows and kept while they scroll.
pub const TITLE: &str = "Health";

/// The title of the same sheet while it shows the screen's settings.
pub const SETTINGS_TITLE: &str = "Settings";

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The sheet paints the whole failure block together, so individual spans supply only their ink.
fn diagnosis_ink(look: &Look, role: Role) -> Style {
    look.role(|_| Role { on: None, ..role })
}

/// One page row as a line in its role: a bot's name and state word in the panel's one bold, a
/// listener that is down in the failure role, a calm or waiting line in the hint role, and every
/// detail and fix command in the row role. The run detail sheet's rows draw in the roles its
/// sections name: headings in the secondary bold, the diagnosis on the error band, fields with a
/// muted label and their value's ink, and steps with the glyph in its state ink.
pub fn row_line(row: &HealthRow, look: &Look, width: usize, under: Style) -> Line<'static> {
    let plain = look.role(|roles| roles.row);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    match row {
        HealthRow::Gap => Line::default(),
        HealthRow::Setting { name, value } => {
            let separator = look.glyph(|glyphs| glyphs.separator);
            Line::styled(
                format!("{name} {separator} {value}"),
                plain.patch(look.role(|roles| roles.row_selected)),
            )
        }
        HealthRow::Bot {
            name,
            mark: Some(group),
        } => {
            let (glyph, ink) = group_mark(look, *group);
            clip_spans(
                vec![
                    Span::styled(format!("{glyph} "), ink),
                    Span::styled(name.clone(), plain),
                ],
                width,
                ellipsis,
            )
        }
        HealthRow::Bot { name, mark: None } => Line::styled(format!("  {name}"), plain),
        HealthRow::Detail(text) | HealthRow::Fix(text) => Line::styled(text.clone(), under),
        HealthRow::Listener(text) => {
            Line::styled(text.clone(), look.role(|roles| roles.flag_failed))
        }
        HealthRow::Note(text) => Line::styled(text.clone(), look.role(|roles| roles.hint)),
        HealthRow::Section(words) => clip_spans(
            vec![Span::styled(*words, look.role(|roles| roles.day_heading))],
            width,
            ellipsis,
        ),
        HealthRow::Rule => {
            let rule = look.glyph(|glyphs| glyphs.rule);
            Line::styled(rule.repeat(width), look.role(|roles| roles.pane_rule))
        }
        HealthRow::Diagnosis { standing, steps } => {
            let separator = look.glyph(|glyphs| glyphs.separator);
            let quiet = diagnosis_ink(look, DIAGNOSIS_CONSEQUENCE);
            let (mark, words) = match standing.state {
                RunState::Failed => {
                    let ink = diagnosis_ink(look, DIAGNOSIS_FAILED);
                    (standing_mark(standing, look).style(ink), ink)
                }
                RunState::Done => {
                    let ink = look.role(|_| DIAGNOSIS_DONE);
                    (standing_mark(standing, look).style(ink), ink)
                }
                _ => (standing_mark(standing, look), plain),
            };
            let mut spans = vec![
                mark,
                Span::raw(" "),
                Span::styled(standing.words.clone(), words),
            ];
            if *steps > 0 {
                let steps = count(*steps, "step", "steps");
                spans.push(Span::styled(format!(" {separator} {steps}"), quiet));
            }
            if let Some(reason) = &standing.reason {
                spans.push(Span::styled(format!(" {separator} "), quiet));
                spans.push(Span::styled(reason.clone(), plain));
            }
            clip_spans(spans, width, ellipsis)
        }
        HealthRow::Consequence(text) => clip_spans(
            vec![Span::styled(
                format!("  {}", text),
                diagnosis_ink(look, DIAGNOSIS_CONSEQUENCE),
            )],
            width,
            ellipsis,
        ),
        HealthRow::Field { label, value, ink } => {
            let value_style = match ink {
                FieldInk::Primary => look.role(|roles| roles.row),
                FieldInk::Done => look.role(|roles| roles.mark_done),
                FieldInk::Literal => look.role(|roles| roles.code_string),
                FieldInk::Warning => look.role(|roles| roles.flag_stale),
                FieldInk::Failed => look.role(|roles| roles.flag_failed),
            };
            clip_spans(
                vec![
                    Span::styled(format!("  {label}"), look.role(|roles| roles.row_meta)),
                    Span::styled(value.clone(), value_style),
                ],
                width,
                ellipsis,
            )
        }
        HealthRow::Step { ok, text } => {
            let (glyph, mark, words) = match ok {
                true => (
                    look.glyph(|glyphs| glyphs.done),
                    look.role(|roles| roles.mark_done),
                    look.role(|roles| roles.row),
                ),
                false => (
                    look.glyph(|glyphs| glyphs.failed),
                    look.role(|roles| roles.flag_failed),
                    look.role(|roles| roles.flag_failed),
                ),
            };
            clip_spans(
                vec![
                    Span::styled("  ", plain),
                    Span::styled(format!("{glyph}  "), mark),
                    Span::styled(text.clone(), words),
                ],
                width,
                ellipsis,
            )
        }
        HealthRow::Facts(pairs) => {
            let mut spans = vec![Span::styled("  ", plain)];
            for (index, (label, value)) in pairs.iter().enumerate() {
                if index > 0 {
                    spans.push(Span::styled("       ", plain));
                }
                spans.push(Span::styled(
                    format!("{label}   "),
                    look.role(|roles| roles.row_meta),
                ));
                spans.push(Span::styled(value.clone(), plain));
            }
            clip_spans(spans, width, ellipsis)
        }
    }
}

/// The run detail sheet's title line: `RUN DETAIL`, the bot's name and the run's start as
/// `D Mon HH:MM`, with who waits for an answer and the key to them at the right. A narrow sheet
/// keeps the title and the name.
fn run_title(
    state: &State,
    look: &Look,
    read: &crate::state::RunRead,
    width: usize,
) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let Some(run) = read.detail.as_ref() else {
        return Line::styled(
            format!("RUN DETAIL    {}", printable(&read.run_id)),
            look.role(|roles| roles.pane_title),
        );
    };
    let name = printable(&bot_name(state, &run.bot_id));
    let when = match parse_utc(&run.dispatched_at) {
        Some(at) => format!(
            "{} {}",
            day_month(state.now, at, state.local_offset),
            local_clock(&run.dispatched_at, state.local_offset)
        ),
        None => printable(&run.dispatched_at),
    };
    let head = |gap: &'static str| {
        vec![
            Span::styled("RUN DETAIL", look.role(|roles| roles.day_heading)),
            Span::raw(gap),
            Span::styled(name.clone(), look.role(|roles| roles.pane_title_focus)),
        ]
    };
    let mut left = head("    ");
    left.push(Span::raw("    "));
    left.push(Span::styled(when, look.role(|roles| roles.row_meta)));
    let right = waiting_words(state, look);
    if let Some(line) = right_aligned(left.clone(), right, width) {
        return line;
    }
    let whole: usize = left
        .iter()
        .map(|span| UnicodeWidthStr::width(span.content.as_ref()))
        .sum();
    if whole <= width {
        return Line::from(left);
    }
    clip_spans(head("  "), width, ellipsis)
}

/// Who waits for an answer and the key to them, empty while no question waits.
fn waiting_words(state: &State, look: &Look) -> Vec<Span<'static>> {
    let mut bots: Vec<&str> = waiting_items(state)
        .into_iter()
        .map(|item| item.bot_id.as_str())
        .collect();
    bots.sort_unstable();
    bots.dedup();
    let words = match bots.len() {
        0 => return Vec::new(),
        1 => "1 needs you".to_string(),
        many => format!("{many} need you"),
    };
    vec![
        Span::styled(words, look.role(|roles| roles.mark_needs_you)),
        Span::raw("   "),
        Span::styled("Ctrl+N", look.role(|roles| roles.footer_key_primary)),
        Span::styled(" Next", look.role(|roles| roles.footer_key_secondary)),
    ]
}

/// The ink of the rows under a heading: quiet under a bot on the health page, and the row's own
/// on the settings and run sheets, whose lines are the content.
fn under_ink(state: &State, look: &Look) -> Style {
    let health = state
        .health
        .as_ref()
        .is_some_and(|open| !open.settings && open.run.is_none());
    look.role(|roles| if health { roles.hint } else { roles.row })
}

/// The health page's title, with how many bots it lists at its right. A calm page counts none.
fn health_title(rows: &[HealthRow], look: &Look, width: usize) -> Line<'static> {
    let style = look.role(|roles| roles.pane_title);
    let listed = rows
        .iter()
        .filter(|row| matches!(row, HealthRow::Bot { mark: Some(_), .. }))
        .count();
    let left = vec![Span::styled(TITLE.to_string(), style)];
    let words = match listed {
        0 => return Line::from(left),
        1 => "1 bot to look at".to_string(),
        _ => format!("{listed} bots to look at"),
    };
    let right = vec![Span::styled(words, look.role(|roles| roles.row_meta))];
    right_aligned(left.clone(), right, width).unwrap_or_else(|| Line::from(left))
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
    // The rows of every sheet start under its rule and its title.
    let first = placed
        .panel
        .y
        .saturating_add(rule_rows(main))
        .saturating_add(1);
    placed
        .joins
        .iter()
        .filter(|(at, _)| (start..end).contains(at))
        .filter_map(|(at, join)| {
            let indent = match placed.rows.get(*at)? {
                HealthRow::Field { label, .. } => 2 + UnicodeWidthStr::width(label.as_str()),
                HealthRow::Consequence(_) | HealthRow::Bot { mark: None, .. } => 2,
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

/// Draws the health sheet over the whole of the main pane: its rule on the first row, its title
/// under that and its rows under the title, the rows left over blank on the raised surface.
pub fn draw_health(frame: &mut Frame, body: Rect, state: &State, look: &Look) {
    let placed = health(state, body);
    let rect = placed.panel;
    if rect.width == 0 || rect.height == 0 {
        return;
    }
    let (start, end, below) = shown(state, &placed);
    let left = placed.rows.len() - end;
    // The page covers the pane rows it took, so nothing the pane drew shows through a blank row.
    frame.render_widget(Clear, rect);
    let rule = rule_rows(body);
    if let Some(read) = state.health.as_ref().and_then(|open| open.run.as_ref()) {
        let (_, raised) = panel::raise(frame, rect, 0, look);
        let width = usize::from(rect.width);
        let title = run_title(state, &raised, read, width);
        frame.render_widget(
            Paragraph::new(title),
            Rect::new(rect.x, rect.y, rect.width, 1),
        );
        let top = rect.y.saturating_add(1);
        let bottom = match rule > 0 {
            true => rect.bottom().saturating_sub(1),
            false => rect.bottom(),
        };
        if rule > 0 && rect.height >= 2 {
            let edge = Line::styled(
                look.glyph(|glyphs| glyphs.rule).repeat(width),
                look.role(|roles| Role {
                    ink: roles.pane_rule.ink,
                    ..roles.panel_rule
                }),
            );
            frame.render_widget(
                Paragraph::new(edge.clone()),
                Rect::new(rect.x, top, rect.width, 1),
            );
            if bottom > rect.y {
                frame.render_widget(
                    Paragraph::new(edge),
                    Rect::new(rect.x, bottom, rect.width, 1),
                );
            }
        }
        let content_y = rect.y.saturating_add(1).saturating_add(rule);
        let content_height = bottom.saturating_sub(content_y);
        if content_height > 0 && end > start {
            let mut lines: Vec<Line<'static>> = placed.rows[start..end]
                .iter()
                .map(|row| row_line(row, &raised, width, under_ink(state, &raised)))
                .collect();
            if below {
                lines.push(more_below(left, width, &raised));
            }
            frame.render_widget(
                Paragraph::new(lines),
                Rect::new(rect.x, content_y, rect.width, content_height),
            );
            // The first rule ends the diagnosis. Count from the unscrolled rows so the band
            // keeps both its padding and its boundary when the headline scrolls off screen.
            let failed = matches!(
                placed.rows.as_slice(),
                [HealthRow::Gap, HealthRow::Diagnosis { standing, .. }, ..]
                    if standing.state == RunState::Failed
            );
            if failed && raised.banded(|_| DIAGNOSIS_REASON) {
                let height = placed.rows[..end]
                    .iter()
                    .take_while(|row| !matches!(row, HealthRow::Rule))
                    .count()
                    .saturating_sub(start);
                frame.buffer_mut().set_style(
                    Rect::new(rect.x, content_y, rect.width, height as u16),
                    raised.band_fill_style(|_| DIAGNOSIS_REASON),
                );
            }
        }
        return;
    }
    // The page reads as a sheet raised over the page under it, its rule the edge it lifts from.
    let (rows, raised) = panel::raise(frame, rect, rule, look);
    if rule > 0 {
        let edge = Rect::new(rect.x, rect.y, rect.width, 1);
        frame.render_widget(Paragraph::new(panel::rule_line(look, rect.width)), edge);
    }
    let width = usize::from(rows.width);
    let mut lines: Vec<Line<'static>> = Vec::with_capacity(end - start + 1);
    let title = match state.health.as_ref() {
        Some(Health {
            run: Some(read), ..
        }) => run_title(state, &raised, read, width),
        Some(open) if open.settings => Line::styled(
            SETTINGS_TITLE.to_string(),
            raised.role(|roles| roles.pane_title),
        ),
        _ => health_title(&placed.rows, &raised, width),
    };
    lines.push(title);
    lines.extend(
        placed.rows[start..end]
            .iter()
            .map(|row| row_line(row, &raised, width, under_ink(state, &raised))),
    );
    if below {
        lines.push(more_below(left, width, &raised));
    }
    frame.render_widget(Paragraph::new(lines), rows);
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::{StatusPayload, StatusRow};
    use crate::state::{Health, Remote, Size};
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;
    use ratatui::backend::TestBackend;
    use ratatui::Terminal;

    /// A state at one size with the page open at one scroll, and a status read of `count` bots
    /// that each need a reinstall, so the page holds a block per bot.
    fn state_at(width: u16, height: u16, count: usize, scroll: usize) -> State {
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
                scroll,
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

    /// Draws the page into a body of the given size and returns each row's text.
    fn drawn(state: &State, width: u16, height: u16) -> Vec<String> {
        let mut terminal =
            Terminal::new(TestBackend::new(width, height)).expect("the test terminal opens");
        let look = Look::new(&SHEET, Tier::C16, false, false);
        terminal
            .draw(|frame| draw_health(frame, frame.area(), state, &look))
            .expect("the page draws");
        let buffer = terminal.backend().buffer();
        (0..height)
            .map(|y| (0..width).map(|x| buffer[(x, y)].symbol()).collect())
            .collect()
    }

    /// The page docks under one rule with its title on the row under it, a bot's heading names it
    /// and its state word, and its fix command stands on a row of its own, deeper than the detail
    /// that introduces it.
    #[test]
    fn health_page_docks_under_its_rule_with_its_title_and_blocks() {
        let state = state_at(80, 24, 1, 0);
        let rows = drawn(&state, 80, 24);
        let placed = health(&state, Rect::new(0, 0, 80, 24));
        let at = usize::from(placed.panel.y);
        assert_eq!(rows[at].trim_end(), format!(" {}", "\u{2500}".repeat(78)));
        assert!(rows[at + 1].trim().starts_with(TITLE));
        assert!(
            rows[at + 1].trim_end().ends_with("1 bot to look at"),
            "{:?}",
            rows[at + 1]
        );
        assert_eq!(rows[at + 2].trim(), "");
        assert_eq!(rows[at + 3].trim_end(), " \u{25cb} bot0");
        assert_eq!(rows[at + 4].trim_end(), "   Its schedule needs a reinstall");
        assert_eq!(rows[at + 5].trim_end(), "   to fix it, run:");
        assert_eq!(rows[at + 6].trim_end(), "     bots schedule install bot0");
    }

    /// A page the pane cannot hold keeps its title and pages its rows through the state's own
    /// scroll, so the rows it draws start where the scroll left off and stop at the last page.
    #[test]
    fn health_page_pages_its_rows_and_keeps_its_title() {
        let first = state_at(80, 8, 4, 0);
        let placed = health(&first, Rect::new(0, 0, 80, 8));
        assert!(placed.room < placed.rows.len(), "{placed:?}");
        let at = usize::from(placed.panel.y);
        let top = drawn(&first, 80, 8);
        assert_eq!(top[at + 3].trim(), "\u{25cb} bot0");
        let scrolled = drawn(&state_at(80, 8, 4, 1), 80, 8);
        assert!(scrolled[at + 1].trim().starts_with(TITLE));
        assert_ne!(scrolled[at + 2], top[at + 2]);
        let last = placed.rows.len() - placed.room;
        assert_eq!(
            drawn(&state_at(80, 8, 4, last + 5), 80, 8),
            drawn(&state_at(80, 8, 4, last), 80, 8),
            "a scroll past the last page drew past it"
        );
    }

    /// A page that goes on says how many lines are left on its last row, and the count goes
    /// once the last row of the page is on the screen.
    #[test]
    fn health_page_says_how_many_lines_are_below() {
        let first = state_at(80, 8, 4, 0);
        let placed = health(&first, Rect::new(0, 0, 80, 8));
        let left = placed.rows.len() - (placed.room - 1);
        let rows = drawn(&first, 80, 8);
        assert_eq!(rows[7].trim(), format!("\u{2193} {left} more lines"));
        let last = placed.rows.len() - placed.room;
        let rows = drawn(&state_at(80, 8, 4, last), 80, 8);
        assert!(!rows.concat().contains("more line"), "{rows:?}");
    }
}
