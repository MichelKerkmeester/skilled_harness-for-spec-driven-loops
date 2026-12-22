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
use crate::layout::overlay::rule_rows;
use crate::layout::palette::health;
use crate::model::parse_utc;
use crate::state::{bot_name, FieldInk, Health, HealthRow, State};
use crate::style::look::{
    Look, Role, DIAGNOSIS_CONSEQUENCE, DIAGNOSIS_DONE, DIAGNOSIS_FAILED, DIAGNOSIS_REASON,
};
use crate::text::age::{day_month, local_clock};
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
pub fn row_line(row: &HealthRow, look: &Look, width: usize) -> Line<'static> {
    let plain = look.role(|roles| roles.row);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    match row {
        HealthRow::Gap => Line::default(),
        HealthRow::Bot { name, state } if state.is_empty() => Line::styled(
            name.clone(),
            plain.patch(look.role(|roles| roles.row_selected)),
        ),
        HealthRow::Setting { name, value } => {
            let separator = look.glyph(|glyphs| glyphs.separator);
            Line::styled(
                format!("{name} {separator} {value}"),
                plain.patch(look.role(|roles| roles.row_selected)),
            )
        }
        HealthRow::Bot { name, state } => {
            let separator = look.glyph(|glyphs| glyphs.separator);
            Line::styled(
                format!("{name} {separator} {state}"),
                plain.patch(look.role(|roles| roles.row_selected)),
            )
        }
        HealthRow::Detail(text) | HealthRow::Fix(text) => Line::styled(text.clone(), plain),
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
        HealthRow::Diagnosis { ok, reason } => {
            if *ok {
                clip_spans(
                    vec![
                        Span::styled(
                            format!("{} DONE    ", look.glyph(|glyphs| glyphs.done)),
                            look.role(|_| DIAGNOSIS_DONE),
                        ),
                        Span::styled(reason.clone(), plain),
                    ],
                    width,
                    ellipsis,
                )
            } else {
                clip_spans(
                    vec![
                        Span::styled(
                            format!("{} FAILED    ", look.glyph(|glyphs| glyphs.failed)),
                            diagnosis_ink(look, DIAGNOSIS_FAILED),
                        ),
                        Span::styled(reason.clone(), plain),
                    ],
                    width,
                    ellipsis,
                )
            }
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

/// The run detail sheet's title line: `RUN DETAIL` in the secondary bold ink, four spaces, the bot
/// name in the primary bold ink, four spaces, `/` muted, four spaces, the run's start as
/// `D Mon HH:MM` muted, and `Esc Back to <bot>` at the right, the key in bold primary ink and its
/// label in secondary ink.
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
    let left = vec![
        Span::styled("RUN DETAIL", look.role(|roles| roles.day_heading)),
        Span::raw("    "),
        Span::styled(name.clone(), look.role(|roles| roles.pane_title_focus)),
        Span::raw("    "),
        Span::styled("/", look.role(|roles| roles.row_meta)),
        Span::raw("    "),
        Span::styled(when, look.role(|roles| roles.row_meta)),
    ];
    let right = vec![
        Span::styled("Esc", look.role(|roles| roles.footer_key_primary)),
        Span::styled(
            format!(" Back to {name}"),
            look.role(|roles| roles.footer_key_secondary),
        ),
    ];
    right_aligned(left.clone(), right, width).unwrap_or_else(|| clip_spans(left, width, ellipsis))
}

/// The last row of a sheet that goes on: how many of its lines are below and the key that pages
/// to them, shortened to the longest form that fits.
pub fn more_below(left: usize, width: usize, look: &Look) -> Line<'static> {
    let down = look.glyph(|glyphs| glyphs.arrow_down);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let counted = count(left, "more line", "more lines");
    let forms = [
        format!("  {down} {counted} {separator} PgDn"),
        format!("  {down} {counted}"),
        format!("  {down} {left} more"),
    ];
    let text = forms
        .into_iter()
        .find(|form| UnicodeWidthStr::width(form.as_str()) <= width)
        .unwrap_or_else(|| format!("  {down}"));
    Line::styled(text, look.role(|roles| roles.note))
}

/// Draws the health sheet over the whole of the main pane: its rule on the first row, its title
/// under that and its rows under the title, the rows left over blank on the raised surface.
pub fn draw_health(frame: &mut Frame, body: Rect, state: &State, look: &Look) {
    let placed = health(state, body);
    let rect = placed.panel;
    if rect.width == 0 || rect.height == 0 {
        return;
    }
    let scroll = state.health.as_ref().map_or(0, |open| open.scroll);
    let start = scroll.min(placed.rows.len().saturating_sub(placed.room));
    let mut end = start.saturating_add(placed.room).min(placed.rows.len());
    // A page that goes on gives its last row to the count of what is left.
    let below = end < placed.rows.len() && placed.room > 1;
    end -= usize::from(below);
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
                .map(|row| row_line(row, &raised, width))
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
                [HealthRow::Gap, HealthRow::Diagnosis { ok: false, .. }, ..]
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
        _ => Line::styled(TITLE.to_string(), raised.role(|roles| roles.pane_title)),
    };
    lines.push(title);
    lines.extend(
        placed.rows[start..end]
            .iter()
            .map(|row| row_line(row, &raised, width)),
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
        assert_eq!(rows[at + 1].trim(), TITLE);
        assert_eq!(rows[at + 2].trim(), "bot0 \u{b7} needs-reinstall");
        assert_eq!(rows[at + 3].trim_end(), "   to fix it, run:");
        assert_eq!(rows[at + 4].trim_end(), "     bots schedule install bot0");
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
        assert_eq!(top[at + 2].trim(), "bot0 \u{b7} needs-reinstall");
        let scrolled = drawn(&state_at(80, 8, 4, 1), 80, 8);
        assert_eq!(scrolled[at + 1].trim(), TITLE);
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
        assert_eq!(
            rows[7].trim(),
            format!("\u{2193} {left} more lines \u{b7} PgDn")
        );
        let last = placed.rows.len() - placed.room;
        let rows = drawn(&state_at(80, 8, 4, last), 80, 8);
        assert!(!rows.concat().contains("more line"), "{rows:?}");
    }
}
