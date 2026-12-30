// ───────────────────────────────────────────────────────────────────
// MODULE: Health Page
// ───────────────────────────────────────────────────────────────────

//! The health page: the sheet that covers the main pane under its rule, its title, and a block for
//! each bot that needs a look, a line for each listener that is down or its calm line, paged
//! through the state's own scroll. One run's detail draws here too, as a short conversation with
//! its key hints, the input and the page's footer under it.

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
use crate::components::footer_keys::{run_footer, run_hint};
use crate::components::panel;
use crate::components::schedule_line::right_aligned;
use crate::components::scroll_marker::talk_below_line;
use crate::components::sidebar::mark_sign;
use crate::components::status_mark::state_color;
use crate::keys::Context;
use crate::layout::palette::{health, run_hint_stands, HealthPage};
use crate::state::{context_stack, run_input_bot, HealthRow, PageInk, PageLead, State};
use crate::style::look::Look;
use crate::style::sheet::DETAIL_LAST;
use crate::text::count;
use crate::text::draft::{draft_caret, wrap_draft};
use crate::text::markdown::Join;
use crate::text::printable;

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

/// One page row as a line in its role: a bot's name and state word in the panel's one bold, a
/// listener that is down in the failure role, a calm or waiting line in the hint role, and every
/// detail and fix command in the row role. A run's page rows draw as the conversation draws them:
/// the mark that leads the row in its column, then each part of its words in its own ink.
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
            mark: Some(mark),
        } => {
            let (glyph, ink) = mark_sign(look, *mark);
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
        HealthRow::Page { lead, parts } => {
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
    }
}

/// The ink of the rows under a heading: quiet under a bot on the health page, and the row's own
/// on the settings sheet, whose lines are the content.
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
    // The rows start under the title, which a run's page does not draw.
    let title = u16::from(!state.run_sheet());
    let first = placed.panel.y.saturating_add(title);
    placed
        .joins
        .iter()
        .filter(|(at, _)| (start..end).contains(at))
        .filter_map(|(at, join)| {
            let indent = match placed.rows.get(*at)? {
                HealthRow::Page { lead, .. } => lead.column(),
                HealthRow::Detail(_) | HealthRow::Bot { mark: None, .. } => 2,
                HealthRow::Fix(_) => 4,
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

/// Draws the sheet in the place of the page: its title on the first row and its rows under it, the
/// rows left over blank on the raised surface.
pub fn draw_health(frame: &mut Frame, body: Rect, state: &State, look: &Look) {
    let placed = health(state, body);
    let rect = placed.panel;
    if rect.width == 0 || rect.height == 0 {
        return;
    }
    // The page covers the pane rows it took, so nothing the pane drew shows through a blank row.
    frame.render_widget(Clear, rect);
    if state.run_sheet() {
        draw_run(frame, state, look, &placed);
        return;
    }
    let (start, end, below) = shown(state, &placed);
    let left = placed.rows.len() - end;
    let (rows, raised) = panel::raise(frame, rect, 0, look);
    let width = usize::from(rows.width);
    let mut lines: Vec<Line<'static>> = Vec::with_capacity(end - start + 1);
    let title = match state.health.as_ref() {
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
        .map(|row| row_line(row, look, width, under_ink(state, look)))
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

    /// The page opens on its title, a bot's heading names it with its mark, and its fix command
    /// stands on a row of its own, deeper than the detail that introduces it.
    #[test]
    fn health_page_opens_on_its_title_with_its_blocks_under_it() {
        let state = state_at(80, 24, 1, 0);
        let rows = drawn(&state, 80, 24);
        let at = usize::from(health(&state, Rect::new(0, 0, 80, 24)).panel.y);
        assert!(rows[at].starts_with(TITLE));
        assert!(rows[at].ends_with("1 bot to look at"), "{:?}", rows[at]);
        assert_eq!(rows[at + 1].trim(), "");
        assert_eq!(rows[at + 2].trim_end(), "\u{25cb} bot0");
        assert_eq!(rows[at + 3].trim_end(), "  Its schedule needs a reinstall");
        assert_eq!(rows[at + 4].trim_end(), "  to fix it, run:");
        assert_eq!(rows[at + 5].trim_end(), "    bots schedule install bot0");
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
        assert_eq!(top[at + 2].trim(), "\u{25cb} bot0");
        let scrolled = drawn(&state_at(80, 8, 4, 1), 80, 8);
        assert!(scrolled[at].starts_with(TITLE));
        assert_ne!(scrolled[at + 1], top[at + 1]);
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
        let foot = usize::from(placed.panel.bottom()) - 1;
        assert_eq!(rows[foot].trim(), format!("\u{2193} {left} more lines"));
        let last = placed.rows.len() - placed.room;
        let rows = drawn(&state_at(80, 8, 4, last), 80, 8);
        assert!(!rows.concat().contains("more line"), "{rows:?}");
    }
}
