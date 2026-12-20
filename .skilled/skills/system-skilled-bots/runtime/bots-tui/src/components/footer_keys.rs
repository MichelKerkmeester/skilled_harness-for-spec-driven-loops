// ───────────────────────────────────────────────────────────────────
// MODULE: Footer Key Lines
// ───────────────────────────────────────────────────────────────────

//! The status bar under the body: its keys, built from the key table, and the status line at its
//! right end.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::style::Style;
use ratatui::text::{Line, Span};
use ratatui::widgets::Paragraph;
use ratatui::Frame;
use unicode_width::UnicodeWidthStr;

use crate::components::status_line::without_speaker;
use crate::keys::{Action, Context, FooterLine, Row};
use crate::state::State;
use crate::style::look::{Look, Tier};
use crate::style::sheet::SHEET;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The look a key line reads when its caller holds no frame: the 16-colour tier, both flags off.
///
/// A key line is text and not a style, so its separator is the same at every tier and in Mono, and
/// the frame's last ASCII pass draws the stand-in of a terminal that cannot take the glyph.
fn plain_look() -> Look {
    Look::new(&SHEET, Tier::C16, false, false)
}

/// The text between two footer labels, so one label never runs into the next.
fn separator(look: &Look) -> String {
    format!(" {} ", look.glyph(|glyphs| glyphs.separator))
}

/// The rows one footer line draws, in table order so the shell's keys lead the list keys.
fn label_rows(state: &State, line: FooterLine) -> Vec<&'static Row> {
    let stack = crate::state::context_stack(state);
    let facts = crate::state::cond(state);
    // A card the window draws none of answers nothing, so the footer offers only the keys that
    // act without it.
    let card_off = stack.contains(&crate::keys::Context::Card)
        && crate::layout::chat::card_lines_shown(state).is_empty();
    // An armed reply out of the window is not sent: its Enter brings the reply back first, so the
    // footer offers the send only while the reply and its question are drawn. A typed answer
    // stands on the card's last line, which the window keeps, so it needs the question alone.
    let typed = state
        .overlay
        .as_ref()
        .is_some_and(|open| open.phase == crate::state::Phase::Typing);
    let reply = state.overlay_view.cursor.filter(|_| !typed);
    let armed_off = stack.contains(&crate::keys::Context::Card)
        && !crate::layout::chat::card_shows(state, reply, false);
    let mut found: Vec<&'static Row> = Vec::new();
    for row in crate::keys::rows() {
        if !stack.contains(&row.context) {
            continue;
        }
        if card_off && !crate::keys::acts_off_card(&row.action) {
            continue;
        }
        if armed_off && row.action == crate::keys::Action::SendArmed {
            continue;
        }
        if row.line != line {
            continue;
        }
        if !crate::keys::row_holds(row, &facts) {
            continue;
        }
        // An open file list takes every key but a few for itself and names its own on its row, so
        // the footer keeps only the keys that still reach the table.
        if (state.file_list.is_some() || state.rename.is_some())
            && !matches!(row.key, crate::keys::KeyMatch::Exact(key) if crate::state::file_list_passes(key))
        {
            continue;
        }
        // A key a nearer row takes would run that row, so its label here would name a press that
        // does something else.
        if let crate::keys::KeyMatch::Exact(key) = row.key {
            let runs = crate::keys::resolving_row(&stack, &key, &facts);
            if !runs.is_some_and(|taken| std::ptr::eq(taken, row)) {
                continue;
            }
        }
        if found.iter().any(|kept| kept.label == row.label) {
            continue;
        }
        found.push(row);
    }
    // The selected row's own action leads the line, so the key that acts on the row is the first
    // the eye meets.
    let (lead, rest): (Vec<&'static Row>, Vec<&'static Row>) =
        found.into_iter().partition(|row| crate::keys::leads(row));
    lead.into_iter().chain(rest).collect()
}

/// The labels one footer line draws, in table order so the shell's keys lead the list keys.
pub fn labels(state: &State, line: FooterLine) -> Vec<&'static str> {
    label_rows(state, line)
        .into_iter()
        .map(|row| row.label)
        .collect()
}

/// The width a set of labels takes when drawn in the line's order.
fn drawn_width(rows: &[&'static Row], kept: &[&'static str], gap: &str) -> usize {
    let text = rows
        .iter()
        .map(|row| row.label)
        .filter(|label| kept.contains(label))
        .collect::<Vec<&'static str>>()
        .join(gap);
    UnicodeWidthStr::width(text.as_str())
}

/// The rows one footer line keeps at a width, the whole labels that fit kept by priority and
/// returned in the line's order.
fn kept_rows(state: &State, line: FooterLine, width: usize) -> Vec<&'static Row> {
    let gap = separator(&plain_look());
    let rows = label_rows(state, line);
    let mut kept: Vec<&'static str> = Vec::new();
    for priority in 1..=crate::keys::LOWEST_PRIORITY {
        for row in &rows {
            if crate::keys::label_priority(row) != priority {
                continue;
            }
            let mut candidate = kept.clone();
            candidate.push(row.label);
            if drawn_width(&rows, &candidate, gap.as_str()) <= width {
                kept = candidate;
            }
        }
    }
    rows.into_iter()
        .filter(|row| kept.contains(&row.label))
        .collect()
}

/// One footer line, holding the whole labels that fit, kept by priority and drawn in the line's order.
pub fn key_line(state: &State, line: FooterLine, width: usize) -> String {
    let gap = separator(&plain_look());
    kept_rows(state, line, width)
        .iter()
        .map(|row| row.label)
        .collect::<Vec<&'static str>>()
        .join(gap.as_str())
}

pub(crate) const BAR_GAP: &str = "    ";

struct Hint {
    label: String,
    row: Option<&'static Row>,
}

struct Bar {
    mode: &'static str,
    hints: Vec<Hint>,
}

fn bot(state: &State) -> Option<String> {
    crate::state::shown_bot(state)
        .map(|id| crate::text::printable(&crate::state::bot_name(state, id)))
}

/// Pick from the active bindings so a held composer or an off-screen answer never offers send.
fn bar(state: &State, width: usize) -> Bar {
    use Action::*;
    let stack = crate::state::context_stack(state);
    let context = stack.first().copied();
    let run =
        context == Some(Context::Health) && state.health.as_ref().is_some_and(|h| h.run.is_some());
    let mode = match context {
        Some(Context::Card | Context::Overlay) => "REVIEW",
        Some(Context::Panel) => "BOTS",
        _ if run => "RUN",
        _ if state.zone == crate::state::Zone::Panel && context != Some(Context::Composer) => {
            "BOTS"
        }
        _ => "WRITE",
    };
    let mut rows = label_rows(state, FooterLine::One);
    rows.extend(label_rows(state, FooterLine::Two));
    let mut hints = Vec::new();
    if run {
        hints.push(Hint {
            label: "a Draft a question about this run".into(),
            row: None,
        });
    }
    let facts = crate::state::cond(state);
    let actions: &[Action] = match context {
        _ if state.file_list.is_some() || state.rename.is_some() => &[],
        Some(Context::Composer) => &[
            BackslashNewLine,
            SendText,
            QueueText,
            TypeChar('\n'),
            StopSend,
            Close,
            ToggleFocus,
            NextNeedsYou,
        ],
        Some(Context::Panel) => &[
            PrevBot,
            ExpandPage,
            FocusPage,
            AskFailed,
            NextNeedsYou,
            OpenHelp,
        ],
        Some(Context::Card) if facts.confirming => {
            &[GrantConfirm, BypassLonger, GrantBack, ToggleFocus]
        }
        Some(Context::Card) if facts.armed => &[SendArmed, Disarm, ToggleFocus],
        Some(Context::Card) if facts.typing => &[Arm, StopTyping, ToggleFocus],
        Some(Context::Card) => &[Arm, MoveUp, Pick(0), EnterText, ToggleFocus, Close],
        _ if run => &[HelpUp, Close],
        _ => &[],
    };
    if actions.contains(&NextNeedsYou) {
        if let Some(row) = crate::keys::resolving_row(&stack, &crate::keys::Key::Alt('n'), &facts) {
            rows.push(row);
        }
    }
    if !actions.is_empty() {
        rows = actions
            .iter()
            .filter_map(|action| rows.iter().find(|row| row.action == *action).copied())
            .collect();
    }
    for row in rows {
        if hints.iter().any(|hint| {
            hint.row
                .is_some_and(|other| other.action == row.action || other.label == row.label)
        }) {
            continue;
        }
        let label = match (context, &row.action) {
            (Some(Context::Composer), SendText) => bot(state).map_or_else(
                || "Enter Send".into(),
                |name| format!("Enter Send to {name}"),
            ),
            (Some(Context::Composer), QueueText) => "Enter Queue".into(),
            (Some(Context::Composer), TypeChar('\n')) => "Ctrl+J New line".into(),
            (Some(Context::Composer), Close) => "Esc Leave".into(),
            (Some(Context::Composer), StopSend) => "Esc Stop".into(),
            (Some(Context::Composer), ToggleFocus) => "Tab Bots".into(),
            (_, NextNeedsYou) => "Alt+N Next question".into(),
            (Some(Context::Panel), PrevBot) => "Up/Down Move".into(),
            (Some(Context::Panel), FocusPage) => "Enter Open".into(),
            (Some(Context::Panel), AskFailed) => "a Draft question".into(),
            (Some(Context::Panel), OpenHelp) => "? Help".into(),
            (Some(Context::Card), SendArmed) => {
                let Some(open) = &state.overlay else { continue };
                format!(
                    "Enter {}",
                    crate::layout::overlay::card_answer(state, open).1
                )
            }
            (Some(Context::Card), Disarm) => "Esc Change answer".into(),
            (Some(Context::Card), Arm) if facts.typing => "Enter Review answer".into(),
            (Some(Context::Card), ToggleFocus) if facts.armed => "Tab Back to bots".into(),
            (_, HelpUp) if run => "Up/Down Scroll".into(),
            (_, Close) if run => {
                bot(state).map_or_else(|| "Esc Back".into(), |name| format!("Esc Back to {name}"))
            }
            _ => row.label.into(),
        };
        hints.push(Hint {
            label,
            row: Some(row),
        });
        if hints.len() == 5 {
            break;
        }
    }
    let mut used = mode.len();
    let count = hints
        .iter()
        .take_while(|hint| {
            used += BAR_GAP.len() + hint.label.width();
            used <= width
        })
        .count();
    hints.truncate(count);
    Bar { mode, hints }
}

/// Plain footer text inside the margins.
pub fn bar_line(state: &State, width: usize) -> String {
    let bar = bar(state, width);
    std::iter::once(bar.mode)
        .chain(bar.hints.iter().map(|hint| hint.label.as_str()))
        .collect::<Vec<_>>()
        .join(BAR_GAP)
}

/// The columns the chip and its keys take, counted from the row's left edge.
fn keys_end(bar: &Bar) -> usize {
    let mut end = bar.mode.len() + 2;
    for (index, hint) in bar.hints.iter().enumerate() {
        end += hint.label.width()
            + if index == 0 {
                BAR_GAP.len() - 1
            } else {
                BAR_GAP.len()
            };
    }
    end
}

/// The status line one row draws at its right end, with the column it starts at, counted from the
/// row's left edge; None when the row drops the status before any key.
type StatusAt = Option<(usize, Vec<(String, Style)>)>;

/// The bar and the status line one row width holds. The status line keeps the right end the
/// footer has always given it, so its room is reserved first and the keys take what it leaves; a
/// status too wide to stand beside the chip is dropped before any key, and the keys take the
/// whole row. A status that draws comes back with the column it starts at, counted from the row's
/// left edge.
fn fit(state: &State, width: usize, status: &[(String, Style)]) -> (Bar, StatusAt) {
    let room = width.saturating_sub(2);
    // The row keeps the cause of a line it has to narrow, so the speaker goes before the words do.
    let status = without_speaker(status.to_vec(), room);
    let size: usize = status.iter().map(|(text, _)| text.width()).sum();
    if size == 0 {
        return (bar(state, room), None);
    }
    let budget = room.saturating_sub(size + BAR_GAP.len());
    let fitted = bar(state, budget);
    let shown = size.min(room);
    let at = width.saturating_sub(1 + shown);
    if at < keys_end(&fitted) {
        return (bar(state, room), None);
    }
    (fitted, Some((at, status)))
}

/// Click targets use the displayed text, including the bot name or armed answer.
fn hint_spans(area: Rect, bar: &Bar) -> Vec<(u16, u16, &'static Row)> {
    let mut at = usize::from(area.x) + 1 + bar.mode.len();
    let mut spans = Vec::new();
    for hint in &bar.hints {
        let start = at + BAR_GAP.len();
        at = start + hint.label.width();
        if let Some(row) = hint.row {
            spans.push((
                u16::try_from(start).unwrap_or(u16::MAX),
                u16::try_from(at).unwrap_or(u16::MAX),
                row,
            ));
        }
    }
    spans
}

/// The key a click on the status bar names, when the cell holds a key whose label acts the same
/// way in every row that draws it.
pub fn key_at(state: &State, column: u16, row: u16) -> Option<crate::keys::Key> {
    let band =
        crate::layout::frame::bands(Rect::new(0, 0, state.size.cols, state.size.rows)).footer;
    if row != band.y || band.height == 0 {
        return None;
    }
    let look = plain_look();
    let status =
        crate::components::status_line::bar_parts(state, &look, usize::from(band.width), None);
    let (bar, _) = fit(state, usize::from(band.width), &status);
    let (_, _, hit) = hint_spans(band, &bar)
        .into_iter()
        .find(|(start, end, _)| column >= *start && column < *end)?;
    let same = label_rows_all(state, hit.label);
    if same.iter().any(|row| row.action != hit.action) {
        return None;
    }
    match hit.key {
        crate::keys::KeyMatch::Exact(key) => Some(key),
        _ => None,
    }
}

fn label_rows_all(state: &State, label: &str) -> Vec<&'static Row> {
    let stack = crate::state::context_stack(state);
    let facts = crate::state::cond(state);
    crate::keys::rows()
        .filter(|row| row.label == label)
        .filter(|row| stack.contains(&row.context))
        .filter(|row| crate::keys::row_holds(row, &facts))
        .collect()
}

/// Draws the status bar: the mode chip, then the mode's keys, then the status line at the right
/// end while it still fits beside them.
pub fn draw(frame: &mut Frame, area: Rect, state: &State, look: &Look, status: &[(String, Style)]) {
    if area.height == 0 {
        return;
    }
    let (bar, status) = fit(state, usize::from(area.width), status);
    let review = bar.mode == "REVIEW";
    let banded = look.banded(|roles| {
        if review {
            roles.footer_mode_review
        } else {
            roles.footer_mode
        }
    });
    let chip = if banded {
        look.role(|roles| {
            if review {
                roles.footer_mode_review
            } else {
                roles.footer_mode
            }
        })
    } else {
        look.role(|roles| roles.footer_mode_flat)
    };
    let primary = look.role(|roles| roles.footer_key_primary);
    let plain = look.role(|roles| roles.footer_key_plain);
    let secondary = look.role(|roles| roles.footer_key_secondary);
    let mut spans = vec![Span::styled(format!(" {} ", bar.mode), chip)];
    for (index, hint) in bar.hints.iter().enumerate() {
        spans.push(Span::raw(if index == 0 { &BAR_GAP[1..] } else { BAR_GAP }));
        let split = hint.label.find(' ').unwrap_or(hint.label.len());
        let (key, words) = hint.label.split_at(split);
        let key_style = if index == 0 { primary } else { plain };
        spans.push(Span::styled(key, key_style));
        spans.push(Span::styled(words, secondary));
    }
    let mut line = Line::from(spans);
    if let Some((at, parts)) = status {
        line.push_span(Span::raw(" ".repeat(at.saturating_sub(line.width()))));
        for (text, style) in parts {
            line.push_span(Span::styled(text, style));
        }
    }
    frame.render_widget(Paragraph::new(line), area);
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::state::{Palette, Size, Source, StatusLine, Zone};
    use ratatui::backend::TestBackend;
    use ratatui::Terminal;

    /// A state at a size that is not the too-small context, with the keys in the given zone.
    fn state_on(zone: Zone) -> State {
        State {
            size: Size { cols: 80, rows: 24 },
            zone,
            ..State::default()
        }
    }

    /// The footer follows the zone that holds the keys, so the page, the panel and the palette
    /// each draw their own keys, and no line names a tab.
    #[test]
    fn footer_follows_focus() {
        let page = state_on(Zone::Pane);
        assert_eq!(
            key_line(&page, FooterLine::One, 80),
            "Enter type \u{b7} Tab bots \u{b7} \u{2191}\u{2193} scroll"
        );
        let panel = state_on(Zone::Panel);
        assert_eq!(
            key_line(&panel, FooterLine::One, 80),
            "Enter open \u{b7} Tab page \u{b7} \u{2191}\u{2193} bot"
        );
        assert_eq!(
            key_line(&page, FooterLine::Two, 80),
            "/ commands \u{b7} ? help \u{b7} t title \u{b7} Ctrl+D exit"
        );
        assert_eq!(
            key_line(&panel, FooterLine::Two, 80),
            "/ commands \u{b7} ? help \u{b7} Ctrl+D exit"
        );
        for state in [&page, &panel] {
            assert!(!bar_line(state, 200).contains("tabs"));
            assert!(!bar_line(state, 200).contains("Alt+1"));
        }

        let palette = State {
            palette: Some(Palette::default()),
            ..state_on(Zone::Pane)
        };
        assert_eq!(
            key_line(&palette, FooterLine::One, 80),
            "\u{2191}\u{2193} select \u{b7} type to filter \u{b7} Bksp delete \u{b7} Enter select \u{b7} Esc close"
        );
        assert_eq!(
            key_line(&palette, FooterLine::Two, 80),
            "Ctrl+C close \u{b7} Ctrl+D exit"
        );
    }

    /// A label that does not fit is dropped whole, and a later label still takes the room it leaves.
    #[test]
    fn key_line_drops_whole_labels() {
        let state = state_on(Zone::Panel);
        let line = |width: usize| key_line(&state, FooterLine::Two, width);
        assert_eq!(line(10), "? help");
        assert_eq!(line(16), "Ctrl+D exit");
        assert_eq!(line(23), "? help \u{b7} Ctrl+D exit");
        assert_eq!(line(33), "/ commands \u{b7} ? help \u{b7} Ctrl+D exit");
        // The second exit key is listed in help only, so a wider line draws no more.
        assert_eq!(line(80), "/ commands \u{b7} ? help \u{b7} Ctrl+D exit");
    }

    /// The status bar draws one key per action, so the command menu's `Ctrl+C close` gives its
    /// room to the keys that do something else, and a narrow line drops the last key whole.
    #[test]
    fn the_bar_draws_one_key_per_action_and_drops_whole_keys() {
        let palette = State {
            palette: Some(Palette::default()),
            ..state_on(Zone::Pane)
        };
        let wide = bar_line(&palette, 200);
        assert!(wide.contains("Esc close"), "{wide}");
        assert!(!wide.contains("Ctrl+C close"), "{wide}");
        assert!(wide.contains(BAR_GAP), "{wide}");
        let all = UnicodeWidthStr::width(wide.as_str());
        let tight = bar_line(&palette, all - 2);
        assert_eq!(tight, wide.rsplit_once(BAR_GAP).unwrap().0);
        assert_eq!(
            tight.split(BAR_GAP).count(),
            wide.split(BAR_GAP).count() - 1
        );
    }

    /// The status bar starts one column in and keeps every key that fits in W-1.
    #[test]
    fn footer_lines_start_one_column_in() {
        let state = state_on(Zone::Pane);
        let mut terminal = Terminal::new(TestBackend::new(34, 1)).expect("the test terminal opens");
        terminal
            .draw(|frame| {
                let area = frame.area();
                draw(frame, area, &state, &plain_look(), &[]);
            })
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        let drawn: String = (0..34u16).map(|x| buffer[(x, 0)].symbol()).collect();
        let expected = format!(" {}", bar_line(&state, 33));
        assert_eq!(drawn.trim_end(), expected);
    }

    /// The row the status bar draws at a width, with the status parts the screens hand it.
    fn drawn_status(state: &State, width: u16) -> String {
        let look = plain_look();
        let status =
            crate::components::status_line::bar_parts(state, &look, usize::from(width), None);
        let mut terminal =
            Terminal::new(TestBackend::new(width, 1)).expect("the test terminal opens");
        terminal
            .draw(|frame| {
                let area = frame.area();
                draw(frame, area, state, &look, &status);
            })
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        (0..width).map(|x| buffer[(x, 0)].symbol()).collect()
    }

    /// A row too narrow for the line keeps the cause and gives up the speaker, because the cause is
    /// the part the reader acts on, while a row that fits the line keeps both.
    #[test]
    fn a_narrow_status_row_drops_the_speaker() {
        let state = State {
            last_error: Some(StatusLine {
                source: Source::Answer,
                text: "bots-ui: answer timed out after 1s, it may have landed".to_string(),
            }),
            ..state_on(Zone::Pane)
        };
        let wide = drawn_status(&state, 160);
        assert!(wide.contains("bots-ui:"), "{wide}");

        let narrow = drawn_status(&state, 56);
        assert!(narrow.contains("answer timed out"), "{narrow}");
        assert!(!narrow.contains("bots-ui:"), "{narrow}");
    }
}
