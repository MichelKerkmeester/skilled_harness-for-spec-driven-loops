// ───────────────────────────────────────────────────────────────────
// MODULE: Screens
// ───────────────────────────────────────────────────────────────────

//! What stands where on the screen, and the order the frame draws in.
//! Every runtime string in a pane passes through the theme's sanitizer before it reaches a cell.

/// The selected bot's page: the schedule line, one timeline of turns, runs and questions, and
/// the composer.
pub mod bot_page;
/// The bots list: every bot once, one row each, under a search line.
pub mod bot_panel;
/// The buttons on the screen and their cells.
pub mod buttons;
/// The live view: every step of the shown bot's run, over the page or over the whole screen.
pub mod live_run;

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::buffer::CellDiffOption;
use ratatui::layout::Rect;
use ratatui::text::Line;
use ratatui::widgets::{Clear, Paragraph};
use ratatui::Frame;
use unicode_width::UnicodeWidthStr;

use crate::components::detail_block::chat_detail;
use crate::components::{footer_keys, header, panel, status_line, too_small};
use crate::layout::frame::split_in;
use crate::layout::overlay;
use crate::state::{Size, State};
use crate::style::ascii::ascii_symbol;
use crate::style::look::Look;
use crate::style::metrics::{LIVE_PANEL_FROM, MIN_COLS, MIN_ROWS};
use crate::style::Theme;
use crate::Options;

/// The fewest rows above a list that are worth drawing the conversation into.
const LIST_PAGE_ROWS_LEAST: u16 = 3;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Draws the shell bands, and the overlay or the palette when one is open.
///
/// Nothing is drawn until the first resize arrives, so the frame before the loop knows its size
/// stays empty.
pub fn draw(frame: &mut Frame, state: &State, opts: &Options) {
    let area = frame.area();
    frame.render_widget(Clear, area);
    if state.size == Size::default() {
        return;
    }
    let mut theme = drawn_theme(state, opts);
    // A conversation and a run's page draw no title row: they are the whole terminal. Every other
    // screen keeps the titled look the frame height gives it.
    theme.titled = !state.conversation()
        && !state.run_sheet()
        && !list_screen(state)
        && crate::layout::frame::titles_rows(area.height);
    if area.width < MIN_COLS || area.height < MIN_ROWS {
        too_small::draw(frame, area, &theme.look());
    } else {
        draw_shell(frame, area, state, &theme);
        if !list_screen(state) {
            draw_search_marks(frame, state, &theme.look());
        }
        draw_selection(frame, state, &theme.look());
    }
    // The last pass of an ASCII frame, so no path that draws can leave a byte at or above 0x80.
    if theme.ascii {
        ascii_pass(frame, area);
    }
    // A wide glyph covers the column after it, and that column has to stay out of the diff.
    skip_covered_columns(frame, area);
}

/// The theme a frame draws in: the options' theme. The state holds no theme of its own, so a
/// test that passes its own options draws the frame the screen would.
pub fn drawn_theme(_state: &State, opts: &Options) -> Theme {
    Theme::new(opts)
}

/// The state a frame lays out from. Every frame draws the one dark look the keys measure, so the
/// state stands as it is.
pub fn aligned<'s>(state: &'s State, _theme: &Theme) -> std::borrow::Cow<'s, State> {
    std::borrow::Cow::Borrowed(state)
}

/// Patches every transcript cell that draws the transcript search's text, case aside, with the
/// selected-row role, so each match stands out in colour and in Mono alike. Only the message text
/// rows take a mark, the rows `transcript_matches` counts: a kept or step row the copy reads is
/// not searched, and a mark on a row no jump reaches would promise what the search does not hold.
fn draw_search_marks(frame: &mut Frame, state: &State, look: &Look) {
    let Some(search) = &state.transcript_search else {
        return;
    };
    if state.viewer.is_some() {
        return;
    }
    let area = crate::layout::frame::body_rect(state);
    // The screen row of a window line, read the way `transcript_rows` lays the window out.
    let under = u16::try_from(crate::layout::chat::chat_composer_taken(
        state,
        usize::from(area.height),
    ))
    .unwrap_or(u16::MAX);
    let list = crate::components::pane_frame::body_lines_rect(
        area,
        state.title_row(),
        state.conversation(),
        under,
    );
    let width = crate::layout::pane::geometry(area, state.title_row()).width;
    let window = crate::layout::chat::chat_window(
        state,
        width,
        crate::layout::chat::chat_window_rows(state),
    );
    let pad = u16::try_from(crate::layout::chat::chat_top_rows(state)).unwrap_or(u16::MAX);
    let rows = crate::screens::bot_page::transcript_rows(state, area).into_iter();
    let rows = rows.filter(|(_, kind)| kind.is_some());
    let rows = rows.filter(|(y, _)| {
        let at = y
            .checked_sub(list.y)
            .and_then(|y| y.checked_sub(pad))
            .map(usize::from);
        matches!(
            at.and_then(|at| window.get(at)),
            Some(crate::layout::chat::ChatLine::Text(_))
        )
    });
    let rows = rows.map(|(y, _)| Rect::new(area.x, y, area.width, 1));
    mark_rows(frame, rows, &search.query, look);
}

/// Patches every cell of these one-row areas that draws this text, case aside, with the
/// selected-row role.
pub(crate) fn mark_rows(
    frame: &mut Frame,
    rows: impl IntoIterator<Item = Rect>,
    query: &str,
    look: &Look,
) {
    if query.is_empty() {
        return;
    }
    let needle: Vec<char> = query.to_lowercase().chars().collect();
    let role = look.role(|roles| roles.row_selected);
    for area in rows {
        let y = area.y;
        let buffer = frame.buffer_mut();
        // Each drawn character with the first cell it takes, a wide one's second cell skipped.
        let mut cells: Vec<(u16, char, u16)> = Vec::new();
        let mut x = area.x;
        while x < area.right() {
            let symbol = buffer.cell((x, y)).map_or(" ", |cell| cell.symbol());
            let width = UnicodeWidthStr::width(symbol).max(1) as u16;
            for c in symbol.to_lowercase().chars() {
                cells.push((x, c, width));
            }
            x = x.saturating_add(width);
        }
        let mut at = 0;
        while at + needle.len() <= cells.len() {
            if cells[at..at + needle.len()]
                .iter()
                .zip(&needle)
                .all(|((_, c, _), n)| c == n)
            {
                for (column, _, width) in &cells[at..at + needle.len()] {
                    for step in 0..*width {
                        if let Some(cell) = buffer.cell_mut((column + step, y)) {
                            cell.set_style(role);
                        }
                    }
                }
                at += needle.len();
            } else {
                at += 1;
            }
        }
    }
}

/// Patches the cells the in-app selection covers with the selection role, over whatever they draw.
fn draw_selection(frame: &mut Frame, state: &State, look: &Look) {
    let Some(selection) = &state.selection else {
        return;
    };
    crate::components::selection_mark::draw(
        frame,
        selection.region,
        |column, row| selection.covers(column, row),
        look,
    );
}

/// Draws the shell bands, the page and the panels over it.
///
/// A conversation is the whole terminal: no header line, no bots column, no pane title row, no
/// outer rules, no key legend row and no side margin, at every width. The bots, health and
/// settings lists stand in the place of the input and leave the draft, caret, scroll and mode
/// untouched. Every other screen keeps its own title and key legend, drawn over the full width
/// without the bots column.
fn draw_shell(frame: &mut Frame, area: Rect, state: &State, theme: &Theme) {
    let look = theme.look();
    let b = crate::layout::frame::bands_titled(area, look.titles_rows());
    // The health and settings lists stand in the place of the input and cover everything else.
    if health_screen(state) && state.live.is_none() {
        draw_list_screen(frame, area, state, theme);
        return;
    }
    if state.conversation() {
        // An open question that takes the whole window draws instead of the page, with the answer
        // keys on the footer row and the header where the card leaves it a row, so the operator
        // can answer it.
        if state.overlay.is_some() && crate::layout::chat::question_page(state) {
            let q = crate::layout::chat::question_rect(state);
            let mut overflow = None;
            if q.y > area.y {
                overflow = header::draw_top_bar(
                    frame,
                    Rect::new(area.x, area.y, area.width, q.y - area.y),
                    state,
                    &look,
                );
            }
            let status = status_line::bar_parts(
                state,
                &look,
                usize::from(b.footer.width),
                overflow.as_deref(),
            );
            footer_keys::draw(frame, b.footer, state, &look, &status);
            crate::components::question_card::draw_page(frame, state, &look);
            return;
        }
        // The bots list stands where the input or a question screen stood.
        if state.list_open {
            draw_list_screen(frame, area, state, theme);
        } else {
            draw_page(frame, area, state, theme, true);
        }
        // A question screen stands where the input stood, over the full width, with the page's two
        // footer rows under it; the conversation the layout measured stands above it.
        if !state.list_open {
            if crate::layout::chat::question_screen_open(state) {
                crate::components::question_card::draw_page(frame, state, &look);
                let screen = crate::layout::chat::question_rect(state);
                draw_screen_footer(frame, area, screen.bottom(), state, &look);
            }
            if let Some(at) = bot_page::card_caret(state, &look, area) {
                frame.set_cursor_position(at);
            }
        }
        let panels = crate::layout::palette::panels_main(state, area);
        // Where the page draws its composer the menu rides in the slash list under the input, so
        // the docked panel stands down there; every other screen keeps it.
        if state.palette.is_some() && !crate::layout::slash_list::rides_under_input(state) {
            crate::components::palette_panel::draw_palette(frame, panels, state, &look);
        }
        // The fields stand over the input, as the menu does, so the draft stays in sight.
        if let Some(panel) = fields_over_input(state, &look, area) {
            draw_chat_fields(frame, panel.above, panel.lines, &look);
        }
        if state.viewer.is_some() {
            // The keys of the viewer take the last row, so its text ends one row above them.
            let body = Rect {
                height: area.height.saturating_sub(1),
                ..area
            };
            let keys = Rect::new(area.x, body.bottom(), area.width, area.height - body.height);
            draw_viewer(frame, body, keys, state, &look);
        }
        return;
    }
    // A run's page carries its own hints and footer, so no status bar draws under it.
    if state.run_sheet() {
        crate::components::health_page::draw_health(frame, area, state, &look);
        return;
    }
    // The live view draws nothing of the page, so the page is not laid out under it.
    if state.live.is_some() {
        draw_live(frame, area, state, &look);
        return;
    }
    // A bar too narrow to hold its own warning hands the flag back, and the status bar draws it.
    let overflow = header::draw_top_bar(frame, b.top, state, &look);
    // The status bar holds the keys at its left and the status line at its right, so the line is
    // measured first and the keys take the room it leaves.
    let status = status_line::bar_parts(
        state,
        &look,
        usize::from(b.footer.width),
        overflow.as_deref(),
    );
    footer_keys::draw(frame, b.footer, state, &look, &status);
    // An open question a narrow terminal cannot hold beside anything else takes the whole body.
    if state.overlay.is_some() && crate::layout::chat::question_page(state) {
        crate::components::question_card::draw_page(frame, state, &look);
        return;
    }
    let split = split_in(b.body, state);
    let list_shown = state.list_shown();
    // The frame lays the rule under the header line across the whole width before the panes,
    // which set their titles on it, wherever the main pane keeps a row for its own rule.
    let kept = crate::layout::palette::pane(state, split.main);
    if look.titles_rows() {
        // A titled frame keeps the rule under the header line on a row of its own, above every
        // pane's title row.
        frame_rules(
            frame,
            Rect::new(b.body.x, b.top.bottom(), b.body.width, 3),
            &look,
        );
    } else if kept.height >= crate::layout::pane::RULED_FROM_ROWS {
        frame_rules(frame, b.body, &look);
    }
    // Every pane and every panel draws into the main rectangle. A panel that is open takes the
    // bottom of that rectangle, so the pane above it is laid out in the rows it keeps and the
    // list it holds scrolls within them.
    // The command menu and the help panel take the bottom of that rectangle under one rule as
    // well, so the pane above them is laid out in the rows they keep too.
    let main = crate::layout::palette::pane(state, split.main);
    // The page's fields dock to the bottom of that rectangle under one rule as well, so the
    // transcript and the composer above them keep the rows they leave.
    let fields = chat_fields(state, &look, split.main);
    // A fields panel that would leave the pane no transcript row above its composer docks above
    // the Chat input instead, so the input keeps the foot of the pane and the panel takes the
    // rows over the transcript.
    let mut fields_main = split.main;
    let main = match &fields {
        Some(lines) => {
            let kept = overlay::dock(main, rows_of(lines)).0;
            let under = main
                .height
                .saturating_sub(crate::layout::palette::above_input(state, main).height);
            // The pane's top rule and one transcript row stand above the composer and its rules.
            let short = kept.height < under.saturating_add(2);
            if short && crate::layout::palette::chat_input_drawn(state) {
                fields_main = crate::layout::palette::above_input(state, main);
                main
            } else {
                kept
            }
        }
        None => main,
    };
    match list_shown {
        // The list keeps its own page above it, and any panel draws over it.
        true => draw_list_screen(frame, area, state, theme),
        false => {
            draw_page(frame, main, state, theme, true);
            draw_covering_page(frame, state, &look);
            if let Some(at) = bot_page::card_caret(state, &look, main) {
                frame.set_cursor_position(at);
            }
        }
    }
    // A panel docked under the panes opens on its own rule, so the panes' bottom rule gives way
    // to it rather than stand as a second line right above it.
    if main.bottom() < split.main.bottom() && main.height >= crate::layout::pane::RULED_FROM_ROWS {
        let row = Rect::new(main.x, main.bottom().saturating_sub(1), main.width, 1);
        frame.render_widget(Clear, row);
    }
    let panels = crate::layout::palette::panels_main(state, split.main);
    if state.palette.is_some() {
        crate::components::palette_panel::draw_palette(frame, panels, state, &look);
    }
    // The panel draws over the palette, so the keys it lists never sit under another panel.
    if state.help.is_some() {
        crate::components::help_panel::draw_help(frame, panels, state, &look);
    }
    // On a short frame a sheet covers the page's top row, so the rule under the header line is
    // laid once more over it; a page standing alone keeps the rule its own draw laid there.
    let sheet = state.permissions.is_some() || state.elsewhere.is_some();
    if sheet && !look.titles_rows() {
        frame_rules(frame, b.body, &look);
    }
    if let Some(lines) = fields {
        draw_chat_fields(frame, fields_main, lines, &look);
    }
    // The rule above the status bar goes down last, so no panel restyles or clears it, and only
    // where the body's last row still carries no word.
    if !list_shown {
        frame_rule_again(frame, b.body, &look);
    }
    if state.viewer.is_some() {
        draw_viewer(frame, b.body, b.footer, state, &look);
    }
}

/// Draws the page's two quiet footer rows from row `top`, under a screen that stands where the
/// input stood.
fn draw_screen_footer(frame: &mut Frame, area: Rect, top: u16, state: &State, look: &Look) {
    for (at, line) in footer_keys::page_footer(state, look, usize::from(area.width))
        .into_iter()
        .enumerate()
    {
        let y = top.saturating_add(u16::try_from(at).unwrap_or(u16::MAX));
        if y >= area.bottom() {
            break;
        }
        let row = Rect::new(area.x, y, area.width, 1);
        frame.render_widget(Clear, row);
        frame.render_widget(Paragraph::new(line), row);
    }
}

/// Draws the live view with its key line and the help panel when it is open.
fn draw_live(frame: &mut Frame, area: Rect, state: &State, look: &Look) {
    let b = crate::layout::frame::bands_titled(area, look.titles_rows());
    let mut overflow = None;
    if area.width >= LIVE_PANEL_FROM {
        overflow = header::draw_top_bar(frame, b.top, state, look);
        let body = Rect {
            height: b.body.height.saturating_sub(1),
            ..b.body
        };
        let ruled = match look.titles_rows() {
            true => Rect::new(body.x, b.top.bottom(), body.width, body.height),
            false => body,
        };
        frame_rules(frame, ruled, look);
    }
    let status = status_line::bar_parts(
        state,
        look,
        usize::from(b.footer.width),
        overflow.as_deref(),
    );
    footer_keys::draw(frame, b.footer, state, look, &status);
    live_run::draw(frame, state, look);
    if let Some((live, find)) = state
        .live
        .as_ref()
        .and_then(|l| l.find.as_ref().map(|f| (l, f)))
    {
        mark_rows(frame, live_run::word_cells(state, live), &find.query, look);
    }
    if state.help.is_some() {
        let main = crate::layout::palette::panels_main(state, b.body);
        crate::components::help_panel::draw_help(frame, main, state, look);
    }
}

/// Draws the page that stands in the place of the shown bot's one: the permissions, or another
/// repository, which the list also previews while its pick stands on it.
fn draw_covering_page(frame: &mut Frame, state: &State, look: &Look) {
    use crate::components::{elsewhere_page, permissions_page};
    let area = permissions_page::page_rect(state);
    if state.permissions.is_some() {
        permissions_page::draw(frame, area, state, look);
    } else if let Some(page) = state.elsewhere.as_ref().or(state.picked_elsewhere()) {
        elsewhere_page::draw_page(frame, area, state, page, look);
    }
}

/// Draws the shown bot's page into the body: its title, schedule line, timeline and composer, or
/// the first-run block where no bot is set up yet.
///
/// A conversation draws over the whole terminal with no frame: no title row, no outer rules and no
/// side margin. The body lines fill the area above the composer at its foot. Any other screen
/// draws its page between the pane's own rules, as today.
fn draw_page(
    frame: &mut Frame,
    area: Rect,
    state: &State,
    theme: &Theme,
    takes_keys: bool,
) -> usize {
    let look = theme.look();
    // A repository with no bot has no conversation to show, so the page says what is missing.
    let (body, composer) = if crate::state::first_run(state) {
        (
            crate::components::first_run::first_run_body(state, &look, area),
            None,
        )
    } else {
        crate::screens::bot_page::chat_pane(state, &look, area)
    };
    // The caret marks where typing lands, so an open prompt, menu, list or viewer keeps it hidden.
    let caret = composer.is_some()
        && takes_keys
        && !state.list_open
        && state.viewer.is_none()
        && !crate::state::chat_fields_open(state)
        && state.chat_view.mode == crate::state::ChatMode::Typing
        && state.overlay.is_none()
        && state.permissions.is_none()
        && state.elsewhere.is_none()
        && state.palette.is_none();
    if state.conversation() {
        let crate::components::pane_frame::Body { lines, .. } = body;
        frame.render_widget(Clear, area);
        // The composer takes at most the area's height and gives way in the order
        // `composer_window` names, so the caret's row stays drawn; the body lines keep the rows
        // above it, drawn from the area's first row in the one rectangle the clicks read.
        let (first, kept) = composer.as_ref().map_or((0, 0), |composer| {
            crate::components::pane_frame::composer_window(
                composer.lines.len(),
                composer.caret_row,
                usize::from(area.height),
            )
        });
        let under = u16::try_from(kept).unwrap_or(u16::MAX);
        let body_rect =
            crate::components::pane_frame::body_lines_rect(area, look.titles_rows(), true, under);
        crate::components::pane_frame::band(frame, body_rect, &lines, &look);
        frame.render_widget(Paragraph::new(lines), body_rect);
        crate::components::pane_frame::link_cells(frame, body_rect, &look);
        // Without a bot there is no message box and no footer under it, so what the app could not
        // read takes the last row by itself.
        if state.chat_view.bot.is_none() && area.height > 0 {
            let footer = footer_keys::page_footer(state, &look, usize::from(area.width));
            if let Some(line) = footer.into_iter().next().filter(|line| line.width() > 0) {
                let last = Rect::new(area.x, area.bottom() - 1, area.width, 1);
                frame.render_widget(Clear, last);
                frame.render_widget(Paragraph::new(line), last);
            }
        }
        if let Some(composer) = composer {
            let lines: Vec<Line<'static>> =
                composer.lines.into_iter().skip(first).take(kept).collect();
            let at = Rect::new(area.x, body_rect.bottom(), area.width, under);
            frame.render_widget(Paragraph::new(lines), at);
            if caret && kept > 0 {
                let row = at.y.saturating_add(
                    u16::try_from(composer.caret_row.saturating_sub(first)).unwrap_or(u16::MAX),
                );
                let x = area
                    .x
                    .saturating_add(u16::try_from(composer.caret).unwrap_or(u16::MAX));
                if row < area.bottom() && x < area.right() {
                    frame.set_cursor_position((x, row));
                }
            }
        }
        return 0;
    }
    // The page draws its rule in the accent while it holds the keys, so a prompt, the menu, help,
    // the health page or the bots panel holding them quiets it.
    let focused = state.overlay.is_none()
        && state.palette.is_none()
        && state.help.is_none()
        && state.health.is_none()
        && state.zone == crate::state::Zone::Pane;
    // The first-run page names itself in its own first line, so its blank title row takes no rule.
    let ruled = !crate::state::first_run(state);
    crate::components::pane_frame::paint_open(
        frame, area, &look, body, composer, caret, focused, ruled,
    )
}

/// Draws the rule the frame lays across the body's first row, under the header line. A body too short
/// for a rule above and below a row of text draws none. The rule above the
/// status bar is laid once every panel has drawn, by `frame_rule_again`.
fn frame_rules(frame: &mut Frame, body: Rect, look: &Look) {
    if body.height < crate::layout::pane::RULED_FROM_ROWS {
        return;
    }
    let line = Line::styled(
        look.glyph(|glyphs| glyphs.rule)
            .repeat(usize::from(body.width)),
        look.role(|roles| roles.pane_rule),
    );
    frame
        .buffer_mut()
        .set_line(body.x, body.y, &line, body.width);
}

/// Lays the rule above the status bar once every panel has drawn, when the body's
/// last row holds nothing but rule cells and blanks. A row a pane or a panel wrote words on is left
/// as it was drawn, so a rule never runs between two words.
fn frame_rule_again(frame: &mut Frame, body: Rect, look: &Look) {
    if body.height < crate::layout::pane::RULED_FROM_ROWS {
        return;
    }
    let rule = look.glyph(|glyphs| glyphs.rule);
    let y = body.bottom().saturating_sub(1);
    let buffer = frame.buffer_mut();
    let bare = (body.x..body.right()).all(|x| {
        buffer
            .cell((x, y))
            .is_none_or(|cell| cell.symbol() == rule || cell.symbol() == " ")
    });
    if !bare {
        return;
    }
    let line = Line::styled(
        rule.repeat(usize::from(body.width)),
        look.role(|roles| roles.pane_rule),
    );
    buffer.set_line(body.x, y, &line, body.width);
}

/// Draws the transcript viewer over the whole body and any panel included, and its keys over the
/// footer, since no other key acts while it is open.
fn draw_viewer(frame: &mut Frame, body: Rect, footer: Rect, state: &State, look: &Look) {
    frame.render_widget(Clear, body);
    let inner = Rect::new(
        body.x.saturating_add(1),
        body.y,
        body.width.saturating_sub(2),
        body.height,
    );
    frame.render_widget(
        Paragraph::new(crate::screens::bot_page::viewer_body(state, look)),
        inner,
    );
    frame.render_widget(Clear, footer);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let up = look.glyph(|glyphs| glyphs.arrow_up);
    let down = look.glyph(|glyphs| glyphs.arrow_down);
    let keys = format!(
        "{up}{down} scroll {separator} PgUp/PgDn page {separator} Home End jump {separator} Esc close"
    );
    let width = usize::from(footer.width.saturating_sub(1));
    let line = Line::styled(
        crate::text::clip(&keys, width, look.glyph(|glyphs| glyphs.ellipsis)),
        look.role(|roles| roles.footer),
    );
    frame.render_widget(
        Paragraph::new(line),
        Rect::new(
            footer.x.saturating_add(1),
            footer.y,
            footer.width.saturating_sub(1),
            footer.height.min(1),
        ),
    );
}

/// The page's fields while their panel is open: the conversation, its newest reply and what it
/// holds, laid out at the panel's width, under a title in the pane title's weight.
fn chat_fields(state: &State, look: &Look, main: Rect) -> Option<Vec<Line<'static>>> {
    if !crate::state::chat_fields_open(state) {
        return None;
    }
    let width = usize::from(overlay::dock(main, 0).1.width);
    let mut lines = chat_detail(
        state,
        state.chat_view.bot.as_ref(),
        state.chat.pane_state(),
        width,
        look,
    );
    if let Some(title) = lines.first_mut() {
        title.style = look.role(|roles| roles.pane_title);
    }
    Some(lines)
}

/// The fields panel over the input on a conversation page: the rectangle it docks into, the lines
/// it draws with its way back named in the title, and the cells those words take.
pub struct FieldsPanel {
    /// The rectangle the panel docks into, the page above the composer.
    pub above: Rect,
    /// The lines the panel draws, its way back named in the title.
    pub lines: Vec<Line<'static>>,
    /// The cells the way-back words take in the title line.
    pub back: Rect,
}

/// The fields panel over the input, with its way back named in the title.
///
/// No row of keys stands on the conversation page, so the panel names its own way back. The frame
/// draws the lines and a click reads the cells from this one pass, so the words a click lands on
/// are the words the eye sees and the two cannot drift apart. Absent where the panel draws none:
/// off a conversation page, under the viewer or a question that takes the window, or with the
/// fields closed.
pub fn fields_over_input(state: &State, look: &Look, area: Rect) -> Option<FieldsPanel> {
    if !state.conversation()
        || state.viewer.is_some()
        || crate::layout::chat::question_screen_open(state)
        || (state.overlay.is_some() && crate::layout::chat::question_page(state))
    {
        return None;
    }
    let taken = crate::layout::chat::chat_composer_taken(state, usize::from(area.height));
    let above = Rect {
        height: area
            .height
            .saturating_sub(u16::try_from(taken).unwrap_or(u16::MAX)),
        ..area
    };
    let mut lines = chat_fields(state, look, above)?;
    let title = lines.first_mut()?;
    let separator = look.glyph(|glyphs| glyphs.separator);
    // The words stand after the title's own text and the separator, so their first cell is where
    // that text ends.
    let from = title.width() + 1 + UnicodeWidthStr::width(separator) + 1;
    title.push_span(format!(" {separator} Esc Back"));
    let (_, panel) = overlay::dock(above, rows_of(&lines));
    let y = panel.y.saturating_add(overlay::rule_rows(above));
    let x = panel
        .x
        .saturating_add(u16::try_from(from).unwrap_or(u16::MAX));
    let width = panel
        .right()
        .saturating_sub(x)
        .min(u16::try_from(UnicodeWidthStr::width("Esc Back")).unwrap_or(u16::MAX));
    if width == 0 || y >= panel.bottom() {
        return None;
    }
    Some(FieldsPanel {
        above,
        lines,
        back: Rect::new(x, y, width, 1),
    })
}

/// The rows a panel's lines take, as the dock counts them.
fn rows_of(lines: &[Line<'static>]) -> u16 {
    u16::try_from(lines.len()).unwrap_or(u16::MAX)
}

/// Draws the page's fields docked to the bottom of the main pane under one rule.
fn draw_chat_fields(frame: &mut Frame, main: Rect, lines: Vec<Line<'static>>, look: &Look) {
    let (_, rect) = overlay::dock(main, rows_of(&lines));
    if rect.width == 0 || rect.height == 0 {
        return;
    }
    // The panel's rows are cleared across the whole pane, so nothing the pane drew in the columns
    // beside the panel's inset stands next to its lines.
    frame.render_widget(Clear, Rect::new(main.x, rect.y, main.width, rect.height));
    let mut drawn: Vec<Line<'static>> = Vec::with_capacity(lines.len() + 1);
    if overlay::rule_rows(main) > 0 {
        drawn.push(panel::rule_line(look, rect.width));
    }
    drawn.extend(lines);
    frame.render_widget(
        Paragraph::new(drawn).style(look.role(|roles| roles.detail)),
        rect,
    );
}

/// Whether the health or settings list is open, in the place of the input.
fn health_screen(state: &State) -> bool {
    state.health.is_some() && !state.run_sheet()
}

/// Whether one of the three lists stands in the place of the input.
fn list_screen(state: &State) -> bool {
    state.list_open || health_screen(state)
}

/// Draws the open list over the whole terminal: the conversation, the list where the input stood
/// and the page's two footer rows under it.
fn draw_list_screen(frame: &mut Frame, area: Rect, state: &State, theme: &Theme) {
    let look = theme.look();
    let place = match health_screen(state) {
        true => crate::components::health_page::health_place(state, area),
        false => bot_panel::list_place(state),
    };
    frame.render_widget(Clear, area);
    draw_above_list(frame, area, place.outer.y, state, theme);
    if health_screen(state) {
        crate::components::health_page::draw_health(frame, area, state, &look);
    } else {
        let rows = usize::from(place.rows.height);
        let width = usize::from(place.rows.width);
        let lines = bot_panel::list_lines(state, &look, width, rows);
        crate::components::health_page::draw_list(frame, place, lines, &look);
        let search = bot_panel::list_window(state, rows)
            .iter()
            .position(|entry| *entry == bot_panel::ListEntry::Search);
        if let Some(at) = search {
            let (_, column) =
                crate::components::sidebar::search_line(&look, &state.bots_search, width);
            let x = u16::try_from(column).unwrap_or(u16::MAX);
            let y = u16::try_from(at).unwrap_or(u16::MAX);
            frame.set_cursor_position((
                place.rows.x.saturating_add(x),
                place.rows.y.saturating_add(y),
            ));
        }
    }
    // The settings list says a failure whole, so the footer keeps its own words under it.
    let settings = state.health.as_ref().is_some_and(|open| open.settings);
    let footer = match settings && crate::layout::palette::shell_failure(state).is_some() {
        true => {
            let mut quiet = state.clone();
            quiet.last_error = None;
            std::borrow::Cow::Owned(quiet)
        }
        false => std::borrow::Cow::Borrowed(state),
    };
    draw_screen_footer(frame, area, place.outer.bottom(), &footer, &look);
}

/// Draws the conversation into the rows above a list, ending where the list's upper rule starts.
///
/// The page is laid out as it stands with nothing over it, on a screen as tall as those rows and
/// what stands under its talk, which the list then draws over. So the newest turn stays in view.
/// An open question keeps the talk as it reads while the question is asked.
fn draw_above_list(frame: &mut Frame, area: Rect, rows: u16, state: &State, theme: &Theme) {
    if rows < LIST_PAGE_ROWS_LEAST {
        return;
    }
    let mut page = state.clone();
    page.health = None;
    page.help = None;
    page.palette = None;
    page.permissions = None;
    page.elsewhere = None;
    page.panel_elsewhere = None;
    page.live = None;
    page.viewer = None;
    page.rename = None;
    // The clone says a list is open, so the page above it draws no question card and no folded
    // row: the list itself names the question. conversation() does not read list_open, so the
    // page still lays out as a conversation.
    page.list_open = true;
    page.zone = crate::state::Zone::Pane;
    page.chat_view.draft.clear();
    // The blank row a tall screen keeps over its input stands over the list's rule as well.
    let overlay = page.overlay.take();
    let air = crate::layout::chat::input_air_rows(&page);
    page.overlay = overlay;
    if !crate::layout::chat::question_screen_open(&page) {
        page.overlay = None;
    }
    let under = |page: &State| {
        let taken = crate::layout::chat::chat_composer_taken(page, usize::from(area.height));
        u16::try_from(taken).unwrap_or(u16::MAX)
    };
    page.size.rows = rows.saturating_add(under(&page));
    // What stands under the talk may take other rows on the shorter page, so it is read again.
    page.size.rows = rows.saturating_add(under(&page));
    // A page that draws no blank row of its own gives one up, while it still has rows to draw in.
    if crate::layout::chat::input_air_rows(&page) < air && page.size.rows > MIN_ROWS {
        page.size.rows -= 1;
    }
    if page.too_small() {
        return;
    }
    let talk = page.size.rows.saturating_sub(under(&page));
    let body = Rect {
        height: page.size.rows.min(area.height),
        ..area
    };
    draw_page(frame, body, &page, theme, false);
    // What the page drew under its talk is its message box.
    let below = Rect {
        y: area.y.saturating_add(talk),
        height: area.height.saturating_sub(talk),
        ..area
    };
    frame.render_widget(Clear, below);
}

/// Replaces every non-ASCII cell symbol in the frame area with its ASCII fallback.
///
/// A replaced symbol that covered more than one cell leaves a space in each cell to its right,
/// so the row keeps its width.
fn ascii_pass(frame: &mut Frame, area: Rect) {
    let buffer = frame.buffer_mut();
    for y in area.y..area.bottom() {
        for x in area.x..area.right() {
            if buffer[(x, y)].symbol().is_ascii() {
                continue;
            }
            let symbol = buffer[(x, y)].symbol().to_string();
            let Some(fallback) = ascii_symbol(&symbol) else {
                continue;
            };
            let covered = UnicodeWidthStr::width(symbol.as_str()).max(1);
            buffer[(x, y)].set_symbol(fallback);
            for step in 1..covered {
                let next = x.saturating_add(u16::try_from(step).unwrap_or(u16::MAX));
                if next >= area.right() {
                    break;
                }
                buffer[(next, y)].set_symbol(" ");
            }
        }
    }
}

/// Keeps the blank column a wide glyph covers out of the frame's diff.
///
/// A wide glyph draws two columns, and the buffer resets the column it covers to a blank, which
/// the diff can then hand the terminal as a cell of its own. A keycap takes that path, and the
/// terminal has already carried its cursor past both columns by the time the blank arrives, so
/// the blank and the cell after it land one column to the right and take the character the row
/// holds there. Leaving the covered column out of the diff keeps the cursor on the glyph, and
/// the next cell then sits far enough right for the backend to move the cursor onto it.
///
/// The mark is a diff directive only, so a frame keeps every symbol it draws and no row redraws
/// in full.
fn skip_covered_columns(frame: &mut Frame, area: Rect) {
    let buffer = frame.buffer_mut();
    for y in area.y..area.bottom() {
        for x in area.x..area.right() {
            if buffer[(x, y)].symbol().is_ascii() {
                continue;
            }
            let symbol = buffer[(x, y)].symbol().to_string();
            let covered = UnicodeWidthStr::width(symbol.as_str());
            for step in 1..covered {
                let next = x.saturating_add(u16::try_from(step).unwrap_or(u16::MAX));
                // A drawn symbol there is not a covered column, so it stays in the diff.
                if next >= area.right() || buffer[(next, y)].symbol() != " " {
                    break;
                }
                buffer[(next, y)].set_diff_option(CellDiffOption::Skip);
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

    /// A page of `hello` with its message box in use and a transcript longer than the window.
    fn typing_page() -> State {
        use crate::ids::BotId;
        use crate::model::{Message, Role, StatusRow};

        let mut state = State {
            size: crate::state::Size { cols: 80, rows: 24 },
            ..State::default()
        };
        state.status.rows.rows = vec![StatusRow {
            kind: "bot".to_string(),
            bot_id: "hello".to_string(),
            ..StatusRow::default()
        }];
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat_view.mode = crate::state::ChatMode::Typing;
        state.chat.rows.messages = (1..=30)
            .map(|n| Message {
                role: Role::Bot,
                text: format!("reply {n:02}"),
                ..Message::default()
            })
            .collect();
        state
    }

    /// The rows of a frame and whether it shows the caret.
    fn frame_of(state: &State) -> (Vec<String>, bool) {
        let mut caret = false;
        let mut terminal = ratatui::Terminal::new(ratatui::backend::TestBackend::new(80, 24))
            .expect("the test terminal opens");
        let done = terminal
            .draw(|frame| draw(frame, state, &crate::Options::default()))
            .expect("the frame draws");
        let rows = (0..24)
            .map(|y| (0..80).map(|x| done.buffer[(x, y)].symbol()).collect())
            .collect();
        caret |= terminal.backend().cursor_visible();
        (rows, caret)
    }

    /// The caret marks where typing lands: a layer that takes the keys hides the page's one,
    /// since the box under it keeps its typing mode, and the bots list draws its own on its
    /// search line.
    #[test]
    fn a_layer_over_the_page_hides_the_caret() {
        use crate::keys::Key;
        use crate::state::Msg;

        let mut state = typing_page();
        assert!(frame_of(&state).1, "the page shows it");
        // The bots list opens by its key, the transcript by its command.
        let transcript = [Key::Ctrl('p')]
            .into_iter()
            .chain("transcript".chars().map(Key::Char))
            .chain([Key::Enter]);
        for (layer, keys, searches) in [
            ("the bots list", vec![Key::Alt('s')], true),
            ("the transcript", transcript.collect(), false),
        ] {
            for key in keys {
                crate::update::update(&mut state, Msg::Key(key));
            }
            assert_eq!(frame_of(&state).1, searches, "{layer}");
            crate::update::update(&mut state, Msg::Key(Key::Esc));
            assert!(frame_of(&state).1, "after {layer}");
        }
    }

    /// The viewer opens on the newest line, which stands right over its keys and not under them.
    /// It opens by its slash command now that the output chord toggles a tool call, and `Esc`
    /// alone closes it: the chord does nothing inside it.
    #[test]
    fn the_viewer_shows_its_last_line_over_its_keys() {
        use crate::keys::Key;
        use crate::state::Msg;

        let mut state = typing_page();
        crate::update::update(&mut state, Msg::Key(Key::Ctrl('p')));
        for c in "transcript".chars() {
            crate::update::update(&mut state, Msg::Key(Key::Char(c)));
        }
        crate::update::update(&mut state, Msg::Key(Key::Enter));
        crate::update::update(&mut state, Msg::Key(Key::End));
        let (rows, _) = frame_of(&state);
        assert!(rows[23].contains("Esc close"), "{rows:#?}");
        assert!(rows[22].contains("reply 30"), "{rows:#?}");
        crate::update::update(&mut state, Msg::Key(Key::Ctrl('o')));
        assert!(state.viewer.is_some(), "the output chord closed the viewer");
        let (rows, _) = frame_of(&state);
        assert!(rows[23].contains("Esc close"), "{rows:#?}");
        crate::update::update(&mut state, Msg::Key(Key::Esc));
        assert!(state.viewer.is_none(), "Esc left the viewer open");
    }
    use crate::state::Palette;
    use ratatui::backend::TestBackend;
    use ratatui::Terminal;

    /// Draws one frame at the given size and returns each row's text.
    fn rows_with(state: &State, opts: &Options, width: u16, height: u16) -> Vec<String> {
        let mut terminal =
            Terminal::new(TestBackend::new(width, height)).expect("the test terminal opens");
        terminal
            .draw(|frame| draw(frame, state, opts))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        (0..height)
            .map(|y| (0..width).map(|x| buffer[(x, y)].symbol()).collect())
            .collect()
    }

    /// Draws one frame with the default options and returns each row's text.
    fn rows(state: &State, width: u16, height: u16) -> Vec<String> {
        rows_with(state, &Options::default(), width, height)
    }

    /// A state that has seen one resize, so the shell draws it.
    fn sized(width: u16, height: u16) -> State {
        State {
            size: Size {
                cols: width,
                rows: height,
            },
            ..State::default()
        }
    }

    /// The first row the too-small screen draws at this size.
    fn too_small_row(width: u16, height: u16) -> String {
        let theme = Theme::new(&Options::default());
        let mut row: String = too_small::line(width, height, &theme.look())
            .chars()
            .take(usize::from(width))
            .collect();
        while row.chars().count() < usize::from(width) {
            row.push(' ');
        }
        row
    }

    /// Below the floor the shell draws the one line and nothing else.
    #[test]
    fn too_small_draws_the_resize_line() {
        for (width, height) in [(23, 8), (24, 7), (30, 7), (5, 3), (1, 1)] {
            let drawn = rows(&sized(width, height), width, height);
            assert_eq!(
                drawn[0],
                too_small_row(width, height),
                "at {width}x{height}"
            );
            for row in &drawn[1..] {
                assert_eq!(row.trim_end(), "", "at {width}x{height}");
            }
        }
        for width in 1..=30 {
            for height in 1..=10 {
                let _ = rows(&sized(width, height), width, height);
            }
        }
    }

    /// A state that has seen no resize draws nothing at all.
    #[test]
    fn no_size_draws_the_empty_frame() {
        let drawn = rows(&State::default(), 80, 24);
        let blank = " ".repeat(80);
        for row in &drawn {
            assert_eq!(row, &blank);
        }
    }

    /// A conversation draws no frame rule at any row: the page is the whole terminal. A list
    /// stands between two rules of its own, across the full width.
    #[test]
    fn a_conversation_draws_no_frame_rule() {
        let state = sized(80, 24);
        let drawn = rows(&state, 80, 24);
        for (at, row) in drawn.iter().enumerate() {
            assert!(
                !row.contains('\u{2500}'),
                "a conversation draws no rule, row {at}: {row}"
            );
        }
        let mut sheet = sized(80, 24);
        sheet.health = Some(crate::state::Health::default());
        let ascii = Options {
            mono: false,
            ascii: true,
            ..Options::default()
        };
        for (drawn, rule) in [
            (rows(&sheet, 80, 24), "\u{2500}".repeat(80)),
            (rows_with(&sheet, &ascii, 80, 24), "-".repeat(80)),
        ] {
            assert_eq!(drawn.iter().filter(|row| **row == rule).count(), 2);
        }
    }

    /// A state that has seen one resize and whose status read names two bots, so the list has rows
    /// to show.
    fn with_bots(width: u16, height: u16) -> State {
        let mut state = sized(width, height);
        state.status.rows.rows = ["digest", "hello"]
            .iter()
            .map(|id| crate::model::StatusRow {
                kind: "bot".to_string(),
                bot_id: (*id).to_string(),
                ..crate::model::StatusRow::default()
            })
            .collect();
        state
    }

    /// No width draws a bots column beside the page: the conversation is the whole terminal and
    /// the bots list opens as a layer over it, never as a column at its side.
    #[test]
    fn no_width_draws_a_bots_column_beside_the_page() {
        for width in [80u16, 120, 140, 200] {
            let drawn = rows(&with_bots(width, 30), width, 30);
            for (at, row) in drawn.iter().enumerate() {
                assert!(
                    !row.contains("digest") && !row.contains("hello"),
                    "no bots column at {width} columns, row {at}: {row}"
                );
            }
        }
        // The list opens over the page when list_open holds.
        let mut state = with_bots(120, 30);
        state.list_open = true;
        let drawn = rows(&state, 120, 30);
        assert!(
            drawn.iter().any(|row| row.contains("digest")),
            "the list layer names the bots"
        );
    }

    /// The command menu docks under one rule at the bottom of the page, its title line counting
    /// its entries and the row Enter runs marked, with no box around any of it.
    #[test]
    fn palette_panel_docks_under_one_rule_at_the_bottom_of_the_pane() {
        let mut state = sized(80, 24);
        state.palette = Some(Palette {
            filter: "hea".to_string(),
            ..Palette::default()
        });
        let drawn = rows(&state, 80, 24);
        // The menu docks at the foot of the whole page under one rule.
        assert_eq!(drawn[17].trim(), "\u{2500}".repeat(78));
        assert!(
            drawn[18].trim_start().starts_with("Commands"),
            "{}",
            drawn[18]
        );
        assert!(drawn[18].trim_end().ends_with("1 of 1"), "{}", drawn[18]);
        assert_eq!(drawn[20].trim(), "/hea");
        assert_eq!(
            drawn[22].trim_end(),
            "   health   what each bot needs \u{b7} Alt+E"
        );
        for row in &drawn[17..24] {
            assert!(!row.contains('\u{256d}'), "{row}");
            assert!(!row.contains('\u{2502}'), "{row}");
        }
    }

    /// The help panel docks under one rule as well, and the keys stand at the panel's first
    /// column.
    #[test]
    fn help_panel_docks_under_one_rule_at_the_bottom_of_the_pane() {
        let mut state = sized(80, 24);
        state.help = Some(crate::state::Help::default());
        let placed = crate::layout::palette::help(&state, crate::layout::frame::body_rect(&state));
        let drawn = rows(&state, 80, 24);
        let at = usize::from(placed.panel.y);
        assert_eq!(drawn[at].trim(), "\u{2500}".repeat(76));
        assert!(drawn[at + 1].starts_with("  "), "{}", drawn[at + 1]);
        assert!(drawn[at + 1].trim_end().len() > 2, "{}", drawn[at + 1]);
        for row in &drawn[at..23] {
            assert!(!row.contains('\u{256d}'), "{row}");
            assert!(!row.contains('\u{2502}'), "{row}");
        }
    }

    /// Opening and closing the bots list leaves the conversation's draft, caret, scroll and mode
    /// exactly as they were: the list is a layer over the page, not a change to it.
    #[test]
    fn opening_and_closing_the_list_leaves_the_conversation_untouched() {
        let mut state = sized(80, 24);
        state.chat_view.bot = Some(crate::ids::BotId("digest".to_string()));
        state.chat_view.draft = "half a thought".to_string();
        state.chat_view.caret = 4;
        state.chat_view.mode = crate::state::ChatMode::Typing;
        state.chat_view.scroll_from_bottom = 3;
        let before = state.chat_view.clone();

        state.list_open = true;
        let _ = rows(&state, 80, 24);
        assert_eq!(
            state.chat_view, before,
            "opening the list changed the conversation"
        );
        assert!(state.list_open);

        state.list_open = false;
        let _ = rows(&state, 80, 24);
        assert_eq!(
            state.chat_view, before,
            "closing the list changed the conversation"
        );
        assert!(!state.list_open);
    }

    /// The instant the open-question fixture reads at.
    const CARD_NOW: i64 = 1_795_641_244_000;

    /// A conversation at one terminal size with the delete question open on its card, the state
    /// the card frames read.
    fn question_open_at(cols: u16, rows: u16) -> State {
        let row = serde_json::json!({
            "id": "20261125T211204Z-7c1e9a40",
            "botId": "hello",
            "state": "open",
            "at": "2026-11-25T21:12:04.000Z",
            "expiresAt": "2026-11-26T01:14:04.000Z",
            "masked": false,
            "asks": "approval",
            "asked": "Delete last year's build folders?",
            "args": { "command": "rm -r dist/2025-*" },
            "commandKinds": ["delete"],
            "kindShown": "delete",
            "where": { "kind": "copy", "path": "~/code/shop", "branch": "worktrees/412-hello" },
            "standing": { "offer": true, "kind": "delete", "covers": "action", "maxHours": 24 },
            "change": { "state": "read" },
        });
        let change: Option<crate::model::RunChange> = row
            .get("change")
            .filter(|change| !change.is_null())
            .map(|change| serde_json::from_value(change.clone()).expect("the change parses"));
        let item: crate::model::InboxItem =
            serde_json::from_value(row).expect("the question parses");
        let mut state = sized(cols, rows);
        state.now = CARD_NOW;
        if let Some(change) = change {
            state.overlay_view.run = Some(crate::state::RunRead {
                run_id: item.id.0.clone(),
                detail: Some(crate::model::RunDetail {
                    change: Some(change),
                    ..crate::model::RunDetail::default()
                }),
                error: None,
            });
        }
        state.overlay = Some(crate::state::Overlay {
            item_id: item.id.clone(),
            options: item.options.clone(),
            item: item.clone(),
            phase: crate::state::Phase::Idle,
            buffer: String::new(),
            caret: 0,
            rerun: None,
        });
        state.chat_view.bot = Some(crate::ids::BotId(item.bot_id.clone()));
        state.chat.last_ok_at = Some(CARD_NOW);
        state.inbox.last_ok_at = Some(CARD_NOW);
        state.inbox.rows = vec![item.clone()];
        state.overlay_view.on_card = true;
        state.card = Some(crate::state::card::Card::open(
            state.card_facts(&item),
            crate::state::card::Opening::Asked,
        ));
        state
    }

    /// An open question stands where the input stood, over the full width, with the conversation
    /// above it and the page's two footer rows under it. The input itself is not drawn while the
    /// screen is open.
    #[test]
    fn a_question_stands_where_the_input_was_over_the_full_width() {
        // Twelve rows cannot hold what an answer needs, so the question takes the window there.
        let short = question_open_at(80, 12);
        assert!(crate::layout::chat::question_page(&short));
        assert!(!crate::layout::chat::question_screen_open(&short));
        for (cols, height) in [(59u16, 24u16), (80, 24)] {
            let state = question_open_at(cols, height);
            assert!(state.conversation(), "{cols}x{height}");
            assert!(
                crate::layout::chat::question_screen_open(&state),
                "{cols}x{height}: the question stands in the place of the input"
            );
            assert!(
                !crate::layout::chat::question_page(&state),
                "{cols}x{height}: the question no longer takes the whole window"
            );
            let drawn = rows(&state, cols, height);
            let page = drawn.join("\n");
            assert!(
                page.contains("Delete last year's build folders?"),
                "{cols}x{height}:\n{page}"
            );
            assert!(page.contains("1. Yes"), "{cols}x{height}:\n{page}");
            assert!(page.contains("3. No, and tell"), "{cols}x{height}:\n{page}");
            // The screen spans the full width and stands pinned above the two footer rows.
            let screen = crate::layout::chat::question_rect(&state);
            assert_eq!(screen.x, 0, "{cols}x{height}");
            assert_eq!(
                screen.width, cols,
                "{cols}x{height}: the screen spans the full width"
            );
            assert_eq!(
                usize::from(screen.bottom()) + 2,
                usize::from(height),
                "{cols}x{height}: the two footer rows stand under the screen:\n{page}"
            );
            // The page's footer stands on the row directly under the screen.
            let under = drawn
                .get(usize::from(screen.bottom()))
                .expect("a footer row under the screen");
            assert!(
                !under.trim().is_empty(),
                "{cols}x{height}: no footer row stands under the screen:\n{page}"
            );
            // The input is not drawn while the screen is open.
            assert!(!page.contains('\u{276f}'), "{cols}x{height}:\n{page}");
        }
    }

    /// A draft taller than the window keeps the caret's row drawn: the transcript gives way
    /// first, then the composer's rows in their order, so the caret never falls outside a window
    /// lower than the input.
    #[test]
    fn the_caret_row_stays_on_a_window_lower_than_the_input() {
        for caret_line in [0usize, 5, 11] {
            let mut state = sized(80, 8);
            state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
            state.chat.last_ok_at = Some(0);
            state.chat_view.mode = crate::state::ChatMode::Typing;
            state.chat_view.draft = (1..=12)
                .map(|n| format!("line {n}"))
                .collect::<Vec<_>>()
                .join("\n");
            // The caret at the first cell of the given draft line.
            let mut caret = 0usize;
            for (at, part) in state.chat_view.draft.split('\n').enumerate() {
                if at == caret_line {
                    break;
                }
                caret += part.chars().count() + 1;
            }
            state.chat_view.caret = caret;
            let mut terminal =
                Terminal::new(TestBackend::new(80, 8)).expect("the test terminal opens");
            terminal
                .draw(|frame| draw(frame, &state, &Options::default()))
                .expect("the frame draws");
            let backend = terminal.backend();
            assert!(
                backend.cursor_visible(),
                "caret on line {}: the caret is hidden",
                caret_line + 1
            );
            let position = backend.cursor_position();
            let y = position.y;
            assert!(
                y < 8,
                "caret on line {}: the cursor row {y} falls outside the window",
                caret_line + 1
            );
            let row: String = (0..80).map(|x| backend.buffer()[(x, y)].symbol()).collect();
            assert!(
                row.contains(&format!("line {}", caret_line + 1)),
                "caret on line {}: the cursor row {y} reads {row:?}",
                caret_line + 1
            );
        }
    }

    /// The rows of one drawn frame, trailing cells cut.
    fn frame_rows(state: &State) -> Vec<String> {
        let mut terminal = Terminal::new(TestBackend::new(state.size.cols, state.size.rows))
            .expect("the test terminal opens");
        terminal
            .draw(|frame| draw(frame, state, &Options::default()))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        (0..state.size.rows)
            .map(|y| {
                (0..state.size.cols)
                    .map(|x| buffer[(x, y)].symbol())
                    .collect::<String>()
                    .trim_end()
                    .to_string()
            })
            .collect()
    }

    /// A conversation page of `hello` with one open question folded away.
    fn folded_question_at(cols: u16, rows: u16) -> State {
        use crate::ids::{BotId, ItemId};
        use crate::model::{InboxItem, ItemState, StatusRow};
        let mut state = State {
            size: crate::state::Size { cols, rows },
            now: crate::model::parse_utc("2026-11-25T21:14:04Z").expect("a fixed clock"),
            ..State::default()
        };
        state.status.rows.rows = vec![StatusRow {
            kind: "bot".to_string(),
            bot_id: "hello".to_string(),
            ..StatusRow::default()
        }];
        state.status.last_ok_at = Some(state.now);
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat.last_ok_at = Some(state.now);
        state.inbox.last_ok_at = Some(state.now);
        state.inbox.rows = vec![InboxItem {
            id: ItemId("q".to_string()),
            bot_id: "hello".to_string(),
            question: "How should two codes combine?".to_string(),
            state: ItemState::Open,
            at: "2026-11-25T21:12:04.000Z".to_string(),
            expires_at: "2026-11-26T01:14:04.000Z".to_string(),
            options: vec!["Best code wins".to_string(), "Add them up".to_string()],
            ..InboxItem::default()
        }];
        state.closed_questions = vec![ItemId("q".to_string())];
        state
    }

    /// The same page with the question open on its card, as the loop leaves it after the
    /// next-question key.
    fn open_question_at(cols: u16, rows: u16) -> State {
        use crate::state::card::{Card, Opening};
        use crate::state::{Overlay, Phase};
        let mut state = folded_question_at(cols, rows);
        state.closed_questions.clear();
        let item = state.inbox.rows[0].clone();
        state.overlay = Some(Overlay {
            item_id: item.id.clone(),
            options: item.options.clone(),
            item: item.clone(),
            phase: Phase::Idle,
            buffer: String::new(),
            caret: 0,
            rerun: None,
        });
        state.card = Some(Card::open(state.card_facts(&item), Opening::Asked));
        state.overlay_view.on_card = true;
        state
    }

    /// A folded question gives way while a list is open: above the list only the talk stands,
    /// with the ask row and its waiting line, and the card and its hint come back when the list
    /// closes.
    #[test]
    fn the_folded_question_gives_way_above_an_open_list() {
        for health in [false, true] {
            let mut state = folded_question_at(120, 40);
            let drawn = frame_rows(&state);
            assert!(
                drawn.iter().any(|row| row.contains("? hello asks")),
                "the card stands on a plain page: {drawn:#?}"
            );
            assert!(
                drawn
                    .iter()
                    .any(|row| row.contains("Ctrl+] brings it back")),
                "the hint stands on a plain page: {drawn:#?}"
            );
            if health {
                state.health = Some(crate::state::Health::default());
            } else {
                crate::state::open_list(&mut state);
            }
            let drawn = frame_rows(&state);
            let title = if health { "Health" } else { "Bots (" };
            let top = drawn
                .iter()
                .position(|row| row.contains(title))
                .expect("the list draws");
            let above = &drawn[..top];
            assert!(
                !above.iter().any(|row| row.contains("? hello asks")),
                "health {health}: no card above the list: {drawn:#?}"
            );
            assert!(
                !above
                    .iter()
                    .any(|row| row.contains("Ctrl+] brings it back")),
                "health {health}: no hint above the list: {drawn:#?}"
            );
            assert!(
                above
                    .iter()
                    .any(|row| row.contains("Waiting for your answer")),
                "health {health}: the waiting line stays above the list: {drawn:#?}"
            );
            if health {
                state.health = None;
            } else {
                crate::state::close_list(&mut state);
            }
            let drawn = frame_rows(&state);
            assert!(
                drawn.iter().any(|row| row.contains("? hello asks")),
                "health {health}: the card comes back: {drawn:#?}"
            );
        }
    }

    /// One blank row parts the question screen's keys row from the footer at every height.
    #[test]
    fn one_blank_row_parts_the_keys_row_from_the_footer() {
        for (cols, rows) in [(120u16, 40u16), (80, 24)] {
            let state = open_question_at(cols, rows);
            assert!(
                crate::layout::chat::question_screen_open(&state),
                "{cols}x{rows}: the question screen stands open"
            );
            let drawn = frame_rows(&state);
            let key = drawn
                .iter()
                .position(|row| row.contains("Nothing is chosen yet"))
                .expect("the keys row draws");
            let footer = usize::from(rows) - 2;
            assert_eq!(
                key + 2,
                footer,
                "{cols}x{rows}: one blank row stands under the keys row: {drawn:#?}"
            );
            assert!(
                drawn[key + 1].trim().is_empty(),
                "{cols}x{rows}: the row under the keys row is blank: {drawn:#?}"
            );
        }
    }
}
