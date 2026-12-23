// ───────────────────────────────────────────────────────────────────
// MODULE: Screens
// ───────────────────────────────────────────────────────────────────

//! What stands where on the screen, and the order the frame draws in.
//! Every runtime string in a pane passes through the theme's sanitizer before it reaches a cell.

/// The selected bot's page: the schedule line, one timeline of turns, runs and questions, and
/// the composer.
pub mod bot_page;
/// The bots panel: every bot once under the heading of its group, the quiet groups folded.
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
use ratatui::text::{Line, Span};
use ratatui::widgets::{Clear, Paragraph};
use ratatui::Frame;
use unicode_width::UnicodeWidthStr;

use crate::components::detail_block::chat_detail;
use crate::components::{footer_keys, header, panel, rule, status_line, too_small};
use crate::layout::frame::split_in;
use crate::layout::overlay;
use crate::state::{Size, State};
use crate::style::ascii::ascii_symbol;
use crate::style::look::Look;
use crate::style::metrics::{LIVE_PANEL_FROM, MIN_COLS, MIN_ROWS};
use crate::style::Theme;
use crate::Options;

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
    theme.titled = crate::layout::frame::titles_rows(area.height);
    if area.width < MIN_COLS || area.height < MIN_ROWS {
        too_small::draw(frame, area, &theme.look());
    } else {
        draw_shell(frame, area, state, &theme);
        draw_search_marks(frame, state, &theme.look());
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
/// selected-row role, so each match stands out in colour and in Mono alike.
fn draw_search_marks(frame: &mut Frame, state: &State, look: &Look) {
    let Some(search) = &state.transcript_search else {
        return;
    };
    if state.viewer.is_some() {
        return;
    }
    let area = crate::layout::frame::body_rect(state);
    let rows = crate::screens::bot_page::transcript_rows(state, area).into_iter();
    let rows = rows.filter(|(_, kind)| kind.is_some());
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

/// Draws the five bands, the bots sidebar, the overlay, the palette and the help panel.
fn draw_shell(frame: &mut Frame, area: Rect, state: &State, theme: &Theme) {
    let look = theme.look();
    let b = crate::layout::frame::bands_titled(area, look.titles_rows());
    if state.run_sheet() {
        let status = status_line::bar_parts(state, &look, usize::from(b.footer.width), None);
        footer_keys::draw(frame, b.footer, state, &look, &status);
        let sheet = Rect::new(area.x, area.y, area.width, area.height.saturating_sub(1));
        crate::components::health_page::draw_health(frame, sheet, state, &look);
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
    if !list_shown {
        // The page draws its own title rule only while it still stands at the top of the main
        // pane, not under a sheet or a menu that covers it.
        let panels = crate::layout::palette::panels_main(state, split.main);
        let mut top = split.main.bottom();
        if state.palette.is_some() {
            top = top.min(crate::layout::palette::menu(state, panels).panel.y);
        }
        if state.help.is_some() {
            top = top.min(crate::layout::palette::help(state, panels).panel.y);
        }
        // The page's title row and the rule under it both stand above any panel.
        let across = top > split.main.y.saturating_add(1);
        draw_sidebar(frame, split.sidebar, b.body, across, state, &look);
    }
    // Every pane and every panel draws into the main rectangle, so a column of bots stays whole
    // and a panel never opens across the divider. A panel that is open takes the bottom of that
    // rectangle, so the pane above it is laid out in the rows it keeps and the list it holds
    // scrolls within them.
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
        true => draw_list(frame, main, state, &look),
        false => {
            draw_page(frame, main, state, theme);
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
    if state.health.is_some() {
        crate::components::health_page::draw_health(frame, split.main, state, &look);
    }
    // On a short frame the tabs of a page that stands alone take the rule under the header line. A
    // sheet in the place of that page has no tabs, so it gets the rule back.
    let sheet = state.health.is_some() || state.permissions.is_some() || state.elsewhere.is_some();
    if sheet && !look.titles_rows() && state.column_width() == 0 {
        frame_rules(frame, b.body, &look);
    }
    if let Some(lines) = fields {
        draw_chat_fields(frame, fields_main, lines, &look);
    }
    // The rule above the status bar goes down last, so no panel restyles or clears it, and only
    // where the body's last row still carries no word.
    frame_rule_again(frame, b.body, &look);
    if state.viewer.is_some() {
        draw_viewer(frame, b.body, b.footer, state, &look);
    }
}

/// Draws the live view with its key line and the help panel when it is open. A wide frame keeps the
/// header line and the bots panel, which ends where the steps do.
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
        draw_sidebar(
            frame,
            split_in(body, state).sidebar,
            body,
            true,
            state,
            look,
        );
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
fn draw_page(frame: &mut Frame, area: Rect, state: &State, theme: &Theme) -> usize {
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
    // The caret marks where typing lands, so an open prompt or menu keeps it hidden.
    let caret = composer.is_some()
        && state.chat_view.mode == crate::state::ChatMode::Typing
        && state.overlay.is_none()
        && state.permissions.is_none()
        && state.elsewhere.is_none()
        && state.palette.is_none();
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

/// Draws the transcript viewer over the whole body, the sidebar and any panel included, and its
/// keys over the footer, since no other key acts while it is open.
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
        "{up}{down} scroll {separator} PgUp/PgDn page {separator} Home End jump {separator} Esc/Ctrl+O close"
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

/// Draws the column of bots into its rectangle, marking the bot the main pane draws.
///
/// `across` sets whether the rule under the titles runs on past the divider across the body, which
/// it does while the page stands beside the column with its own title rule on that row.
fn draw_sidebar(
    frame: &mut Frame,
    column: Option<Rect>,
    body: Rect,
    across: bool,
    state: &State,
    look: &Look,
) {
    let Some(pane) = column else {
        return;
    };
    // The column stands open on the page, its own cells where a box once stood, behind one thin
    // rule at its right edge that sets it off from the pane beside it on every screen.
    divider(frame, pane, look);
    let area = bot_panel::list_rect(pane, look.titles_rows());
    let title = bot_panel::title(state, look);
    let x = area.x + 1;
    let width = area.width.saturating_sub(1);
    if look.titles_rows() {
        let caption = rule::caption_line(usize::from(width), &title, false, look);
        frame.buffer_mut().set_line(x, pane.y, &caption, width);
        // The rule under the titles runs the body's whole width, as the frame's rules do, with the
        // junction where the divider meets it. The page draws the same rule across its own columns
        // on that row, so this one fills the margins and the blank column beside the divider. A
        // sheet or a menu covering the page sets its own title on that row, so beside it the rule
        // stops at the junction rather than run into the margins around that title.
        let glyph = look.glyph(|glyphs| glyphs.rule);
        let junction = pane.right().saturating_sub(1);
        let mut rule = glyph.repeat(usize::from(junction.saturating_sub(body.x)));
        rule.push_str(look.glyph(|_| crate::style::sheet::PANEL_JUNCTION));
        if across {
            rule.push_str(&glyph.repeat(usize::from(body.right().saturating_sub(pane.right()))));
        }
        frame
            .buffer_mut()
            .set_string(body.x, pane.y + 1, rule, look.role(|roles| roles.pane_rule));
    } else if area.y > pane.y {
        rule::title_on_rule(frame, (x, pane.y), width, &title, false, look);
    }
    // The panel groups every bot once and keeps the shown bot in view.
    let lines = bot_panel::lines(
        state,
        look,
        usize::from(area.width),
        usize::from(area.height),
    );
    crate::components::pane_frame::band(frame, area, &lines, look);
    frame.render_widget(Paragraph::new(lines), area);
}

/// Draws the bots list as the one view of a narrow body, `pane` being the rows a menu or a sheet
/// under it leaves.
fn draw_list(frame: &mut Frame, pane: Rect, state: &State, look: &Look) {
    let (title, list) = bot_panel::view_rects(state, pane, look.titles_rows());
    if let Some(row) = title {
        let words = bot_panel::title(state, look);
        // A titled frame names the panel on a row of its own, and a shorter one on the rule under
        // the header line.
        if look.titles_rows() {
            let caption = rule::caption_line(usize::from(row.width), &words, false, look);
            frame
                .buffer_mut()
                .set_line(row.x, row.y, &caption, row.width);
        } else {
            rule::title_on_rule(frame, (row.x, row.y), row.width, &words, false, look);
        }
    }
    let lines = bot_panel::lines(
        state,
        look,
        usize::from(list.width),
        usize::from(list.height),
    );
    crate::components::pane_frame::band(frame, list, &lines, look);
    frame.render_widget(Paragraph::new(lines), list);
    let failure = crate::layout::frame::questions_failure(state);
    let foot = Rect::new(pane.x, list.bottom(), pane.width, failure.len() as u16);
    let failure: Vec<Line> = failure
        .into_iter()
        .enumerate()
        .map(|(at, words)| {
            let mark = match at {
                0 => look.glyph(|glyphs| glyphs.failed),
                _ => " ",
            };
            Line::from(vec![
                Span::styled(mark, look.role(|roles| roles.mark_failed)),
                Span::styled(format!(" {words}"), look.role(|roles| roles.status_failed)),
            ])
        })
        .collect();
    frame.render_widget(Paragraph::new(failure), foot);
}

/// Draws the thin rule down the right edge of the bots column, in the divider's quiet role. A
/// column tall enough for the body's rules stops it short of them, which it never crosses.
fn divider(frame: &mut Frame, pane: Rect, look: &Look) {
    let Some(column) = pane.right().checked_sub(1) else {
        return;
    };
    if pane.height >= crate::layout::pane::RULED_FROM_ROWS {
        crate::components::pane_frame::column_rule(frame, column, pane, look);
        return;
    }
    let glyph = look.glyph(|glyphs| glyphs.divider);
    let style = look.role(|roles| roles.divider);
    let buffer = frame.buffer_mut();
    for row in pane.y..pane.bottom() {
        if let Some(cell) = buffer.cell_mut((column, row)) {
            cell.set_symbol(glyph);
            cell.set_style(style);
        }
    }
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

    /// The dark page opens the body on one plain rule across the whole width, under the header line,
    /// and closes it on another above the status bar, in the glyph the theme names.
    #[test]
    fn rule_spans_the_width() {
        let state = sized(80, 24);
        let drawn = rows(&state, 80, 24);
        assert_eq!(drawn[1], "\u{2500}".repeat(80));
        assert_eq!(drawn[22], "\u{2500}".repeat(80));
        let ascii = Options {
            mono: false,
            ascii: true,
            ..Options::default()
        };
        assert_eq!(rows_with(&state, &ascii, 80, 24)[1], "-".repeat(80));
    }

    /// A state that has seen one resize and whose status read names two bots, so the frame draws
    /// the column of bots beside the pane.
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

    /// The bot list draws no box at any width: its title stands on its own first row under the
    /// rule beneath the header line, and one thin rule at its right edge sets it off from
    /// the pane beside it, from that title row down to the rule above the status bar.
    #[test]
    fn the_bot_list_draws_no_box_and_stands_behind_one_rule() {
        // The column takes three tenths of the width from column 1 between its bounds: 40
        // columns at 140, where the cap binds, and 36 at 120.
        for (width, right) in [(140u16, 40usize), (120, 36)] {
            for screen in ["page"] {
                let drawn = rows(&with_bots(width, 30), width, 30);
                let cell = |y: usize, x: usize| drawn[y].chars().nth(x);
                let row: String = drawn[2].chars().take(right).collect();
                assert!(
                    row.contains("BOTS  2") && drawn[4].contains("IDLE  2"),
                    "the heading on {screen:?}: {}",
                    drawn[2]
                );
                assert_eq!(cell(1, right), Some('─'), "the top rule on {screen:?}");
                assert_eq!(cell(28, right), Some('─'), "the bottom rule on {screen:?}");
                for y in 2..28 {
                    assert_eq!(
                        cell(y, right),
                        Some(if y == 3 { '┼' } else { '│' }),
                        "the rule at row {y} on {screen:?}"
                    );
                    assert_ne!(
                        cell(y, 1),
                        Some('│'),
                        "a left side at row {y} on {screen:?}"
                    );
                    assert_ne!(cell(y, 1), Some('╭'), "a corner at row {y} on {screen:?}");
                    assert_ne!(cell(y, 1), Some('╰'), "a corner at row {y} on {screen:?}");
                }
            }
        }
    }

    /// The command menu docks under one rule at the bottom of the main area, under the pane it
    /// leaves, its title line counting its entries and the row Enter runs marked, with no box
    /// around any of it.
    #[test]
    fn palette_panel_docks_under_one_rule_at_the_bottom_of_the_pane() {
        let mut state = sized(80, 24);
        state.palette = Some(Palette {
            filter: "hea".to_string(),
            ..Palette::default()
        });
        let drawn = rows(&state, 80, 24);
        // The pane above keeps rows 1 to 15, its bottom row giving way to the menu's own rule, and
        // the menu takes the rest.
        assert_eq!(drawn[15].trim(), "", "{}", drawn[15]);
        assert_eq!(drawn[16].trim_end(), format!("  {}", "\u{2500}".repeat(76)));
        assert!(drawn[17].starts_with("  Commands"), "{}", drawn[17]);
        assert!(drawn[17].trim_end().ends_with("1 of 1"), "{}", drawn[17]);
        assert_eq!(drawn[19].trim_end(), "  /hea");
        assert_eq!(
            drawn[21].trim_end(),
            "    health   what each bot needs \u{b7} Alt+S"
        );
        for row in &drawn[16..23] {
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
}
