// ───────────────────────────────────────────────────────────────────
// MODULE: Question Card
// ───────────────────────────────────────────────────────────────────

//! The open question of a bot as a card: a box on the page or the whole window, drawn from the rows
//! the layout measured. A question at rest is a row of the talk, which the page draws itself.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::style::Style;
use ratatui::text::{Line, Span};
use ratatui::widgets::{Clear, Paragraph};
use ratatui::Frame;

use crate::components::button_look::{button_cells, Shows};
use crate::components::clip_spans;
use crate::layout::chat::{question_rect, question_screen_open};
use crate::layout::overlay::card::{card_view, CardAct, CardButton, CardView, Tone};
use crate::state::State;
use crate::style::look::{on_top, Glyph, Ink, Look, Surface, COMMAND_DELETE};
use crate::style::sheet::{END_BACK, END_ON, TAB_ANSWERED, TAB_BACK, TAB_OPEN, WORDS_MARK};

/// The marks a row holds as runs of their own, each drawn through the look so it has its stand-in.
const MARKS: [Glyph; 5] = [TAB_ANSWERED, TAB_OPEN, TAB_BACK, END_BACK, END_ON];

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// One row of the open card in the inks of the sheet, blank up to `width` where the box ends.
///
/// The page paints a band across a whole row, so the cells beside the box name the page's own
/// ground again. The boxed card and the card that takes the window keep the card's own surface
/// and every button its fill.
pub fn open_line(look: &Look, open: &CardView, row: usize, width: usize) -> Line<'static> {
    open_line_on(look, open, row, width, false)
}

/// One row as `screen` draws it: on the question screen the whole row stands on the page's
/// ground, and an option button rests on it without a fill of its own, since a fill is how a
/// click is seen and the resting options have none to show.
fn open_line_on(
    look: &Look,
    open: &CardView,
    row: usize,
    width: usize,
    screen: bool,
) -> Line<'static> {
    let Some(line) = open.lines.get(row) else {
        return Line::default();
    };
    let mut under = if screen {
        look.ground_style()
    } else {
        ground(look)
    };
    if line.band {
        under = under.patch(look.surface_style(Surface::Selection));
    }
    let mut spans: Vec<Span<'static>> = Vec::with_capacity(line.runs.len() + 1);
    // A sign whose stand-in is wider than itself takes its cells from the next blank ones, so the
    // edge of the box stays where it is.
    let mut debt = 0;
    for run in &line.runs {
        let mut text = match run.tone {
            Tone::Fold => look.glyph(|glyphs| glyphs.fold_closed).to_string(),
            Tone::WordsMark => look.glyph(|_| WORDS_MARK).to_string(),
            _ => match MARKS.iter().find(|mark| mark.glyph == run.text) {
                Some(mark) => look.glyph(|_| *mark).to_string(),
                None => run.text.clone(),
            },
        };
        debt += Span::raw(text.as_str()).width() - Span::raw(run.text.as_str()).width();
        if debt > 0 && text.len() > debt && text.chars().all(|c| c == ' ') {
            text.truncate(text.len() - debt);
            debt = 0;
        }
        let mut style = under.patch(ink(look, run.tone));
        if run.tone == Tone::TabShown {
            style = style.patch(look.surface_style(Surface::Selection));
        }
        spans.push(Span::styled(text, style));
    }
    let line_is_band = line.band;
    let mut line = clip_spans(spans, open.width, look.glyph(|glyphs| glyphs.ellipsis));
    let here = |button: &&CardButton| button.live && (button.rows.0..button.rows.1).contains(&row);
    for button in open.buttons.iter().filter(here) {
        let shows = Shows {
            // On the screen an option at rest gives up its ground where the look draws one, so
            // the row stands on the page's ground. The button that lets go of an answer gives it
            // up everywhere, so the one button on a ground is the one Enter presses. Where no
            // ground draws, the brackets that mark a button stay, since that is how a click is
            // seen there. Hover, pressed and chosen keep their ground either way.
            // So do the tabs and the rows of the Send screen, and the send line keeps its band.
            stands_out: !(matches!(button.act, CardAct::Change)
                || line_is_band
                || (screen && matches!(button.act, CardAct::Answer(_) | CardAct::Tab(_))))
                || !look.banded(|_| on_top().on(Ink::Button)),
            // The shown tab of the screen already stands on the selection's band.
            chosen: button.chosen && !(screen && matches!(button.act, CardAct::Tab(_))),
            over: button.over,
            pressed: button.pressed,
        };
        line = button_cells(look, line, button.cells.0..button.cells.1, shows);
    }
    if width > open.width {
        line.spans.push(Span::styled(
            " ".repeat(width - open.width),
            look.ground_style(),
        ));
    }
    line
}

/// The surface the open card stands on, or the page where the look draws no surface.
fn ground(look: &Look) -> Style {
    let surface = |_: &_| on_top().on(Ink::CardSurface);
    match look.banded(surface) {
        true => look.role(surface),
        false => look.ground_style(),
    }
}

fn ink(look: &Look, tone: Tone) -> Style {
    look.role(|roles| match tone {
        Tone::Border => roles.panel_rule,
        Tone::Text => roles.row,
        Tone::Strong => roles.md_bold,
        Tone::Quiet | Tone::WordsMark | Tone::Fold => roles.hint,
        Tone::Faint => roles.row_meta,
        Tone::Stale => roles.flag_stale,
        Tone::Dash => roles.panel_dash,
        Tone::Added => roles.code_added,
        Tone::Removed => roles.code_removed,
        Tone::Error => roles.turn_failed,
        Tone::Danger => COMMAND_DELETE,
        Tone::Picked => roles.panel_rule,
        Tone::TabShown => roles.row_picked,
        Tone::TabDone => roles.mark_done,
    })
}

/// Draws the open question over the whole window, where the page holds no box for it, and the
/// question screen at the foot of a conversation page. Its rows already carry the title, the
/// answers and what happens next, so nothing is placed here but the caret in the operator's
/// words. The screen stands on the page's ground; a card that takes the window keeps the card's
/// own surface.
pub fn draw_page(frame: &mut Frame, state: &State, look: &Look) {
    let Some(open) = card_view(state).filter(|open| !open.boxed) else {
        return;
    };
    let area = question_rect(state);
    let screen = question_screen_open(state);
    let lines: Vec<Line<'static>> = (0..open.lines.len())
        .map(|row| open_line_on(look, &open, row, usize::from(area.width), screen))
        .collect();
    frame.render_widget(Clear, area);
    let under = if screen {
        look.ground_style()
    } else {
        ground(look)
    };
    frame.render_widget(Paragraph::new(lines).style(under), area);
    if let Some((row, column)) = open.caret {
        let at = |from: u16, by: usize| from.saturating_add(u16::try_from(by).unwrap_or(u16::MAX));
        let (x, y) = (at(area.x, column), at(area.y, row));
        if x < area.right() && y < area.bottom() {
            frame.set_cursor_position((x, y));
        }
    }
}
