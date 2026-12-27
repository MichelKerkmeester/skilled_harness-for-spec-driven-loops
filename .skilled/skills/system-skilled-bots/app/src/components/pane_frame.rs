// ───────────────────────────────────────────────────────────────────
// MODULE: Pane Frame
// ───────────────────────────────────────────────────────────────────

//! One pane's frame: the title row, the body's lines and the composer's rows, and the backend
//! wrapper that sends each web link of a draw once per run of cells.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::{BTreeMap, HashMap};
use std::num::NonZeroU16;

use ratatui::backend::{Backend, ClearType, WindowSize};
use ratatui::buffer::{Cell, CellDiffOption, CellWidth};
use ratatui::layout::{Position, Rect, Size};
use ratatui::text::Line;
use ratatui::widgets::Paragraph;
use ratatui::Frame;

use crate::layout::pane::geometry;
use crate::style::look::{Look, Surface};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// One pane's title and lines, ready to paint.
pub struct Body {
    /// The pane title, drawn on the body's first row. An empty line leaves the pane's name to
    /// another part, and the list takes the first row instead.
    pub title: Line<'static>,
    /// The body's lines, drawn below the title and the gap under it.
    pub lines: Vec<Line<'static>>,
}

/// The chat composer's rows and, in a tall body, the frame around them.
pub struct Composer {
    /// The frame's top edge, titled with the bot's shown name, drawn only in a tall body.
    pub top: Option<Line<'static>>,
    /// The composer's own rows.
    pub lines: Vec<Line<'static>>,
    /// The row of the composer's own rows the caret sits on, 0 at the first.
    pub caret_row: usize,
    /// The column the caret sits at on its row, one cell per display cell before it.
    pub caret: usize,
    /// The frame's bottom edge, drawn only in a tall body.
    pub bottom: Option<Line<'static>>,
}

impl Composer {
    /// The rows the composer takes under its own text rows where it draws its frame: the bottom
    /// edge. The keys live on the screen's one hint bar, so no status line stands under it.
    pub fn rows_under(&self) -> usize {
        usize::from(self.bottom.is_some())
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The rectangle a body's list lines are painted into, the first line on its first row.
///
/// A body that names itself elsewhere carries no caption, so its list takes the caption row and
/// the gap row under it as well. A titled frame keeps the title row and the rule under it above
/// the list.
pub fn list_rect(area: Rect, titled: bool) -> Rect {
    geometry(area, titled).list
}

/// The rectangle a page's body lines are drawn in: a conversation draws them from the first row of
/// `area`, every other screen from the list rect inside the pane's rules, and in both cases the
/// composer stands at the foot, so its `under` rows are left out. The draw, the click reading and
/// the copy all read this one rectangle, so a click lands on the row the eye sees.
pub fn body_lines_rect(area: Rect, titled: bool, conversation: bool, under: u16) -> Rect {
    let mut rect = if conversation {
        area
    } else {
        list_rect(area, titled)
    };
    rect.height = rect.height.saturating_sub(under);
    rect
}

/// The window of a page composer's lines that a window `height` rows tall draws, as the first line
/// drawn and how many lines follow it.
///
/// A page composer's lines are the rule above the input, the draft rows, the rule under them and
/// the page's two footer rows, and the caret's row counts from the first line, so it stands on a
/// draft row, never on a rule. The composer takes at most the window's height, and the rows that do
/// not fit give way in a fixed order: the footer's second line, then its first, then the rule under
/// the input, then the rule above it, and then the draft rows farthest from the caret, so the
/// caret's row stays drawn.
pub fn composer_window(lines: usize, caret_row: usize, height: usize) -> (usize, usize) {
    let kept = lines.min(height);
    let lose = lines.saturating_sub(kept);
    if lose <= 3 {
        // The rows that give way stand at the foot, so the window keeps its first line.
        return (0, kept);
    }
    // The rules and the footer have given way, so the window holds draft rows alone, centred on
    // the caret's row as far as the draft's two ends allow.
    let first = caret_row
        .saturating_sub(kept / 2)
        .clamp(1, lose.saturating_sub(3));
    (first, kept)
}

/// How a composer fits at the foot of `area`: the rows it takes, whether its frame's edges draw,
/// its own rows after the fit, and the rows under them.
struct ComposerFit {
    /// The rows the composer takes at the foot, its frame's edges included.
    taken: u16,
    /// Whether the frame's top and bottom edges draw.
    framed: bool,
    /// The composer's own rows after the fit.
    rows: usize,
    /// The rows under the composer's own rows: the bottom edge.
    under: u16,
}

/// Measures how a composer fits at the foot of `area`. A conversation's composer keeps at most the
/// area's height, windowed per `composer_window`; any other screen's composer takes its rows inside
/// the pane's rule, with its frame's edges where they fit.
fn composer_fit(
    area: Rect,
    titled: bool,
    conversation: bool,
    composer: Option<&Composer>,
) -> ComposerFit {
    let Some(composer) = composer else {
        return ComposerFit {
            taken: 0,
            framed: false,
            rows: 0,
            under: 0,
        };
    };
    if conversation {
        let (_, kept) = composer_window(
            composer.lines.len(),
            composer.caret_row,
            usize::from(area.height),
        );
        return ComposerFit {
            taken: u16::try_from(kept).unwrap_or(u16::MAX),
            framed: false,
            rows: kept,
            under: 0,
        };
    }
    let inner = list_rect(area, titled);
    let framed = composer.top.is_some();
    let rows = composer.lines.len().max(1);
    let under = composer.rows_under();
    // A pane a docked panel left too short for the frame draws the composer's rows alone, so no
    // edge and no row of it lands above the pane, on the top bar.
    let framed = framed && usize::from(inner.height) >= rows + 1 + under;
    let under = if framed { under } else { 0 };
    // A pane with no text row has no row for the composer either, and one forced there would land
    // on whatever took the pane's place.
    let rows = rows.min(usize::from(inner.height));
    let taken = rows + if framed { 1 + under } else { 0 };
    ComposerFit {
        taken: u16::try_from(taken).unwrap_or(u16::MAX),
        framed,
        rows,
        under: u16::try_from(under).unwrap_or(u16::MAX),
    }
}

/// The row key drawn at one screen cell, read from the keys a list body built beside its lines.
///
/// `keys` holds one entry per body line, `None` for a caption, a heading or a blank row, so a cell
/// outside the rectangle the body lines are drawn in or past its last line names no row. The
/// rectangle is the one the draw paints into, read from `body_lines_rect`, so a click lands on the
/// row the eye sees, a conversation's included.
pub fn row_at<K: Clone>(
    area: Rect,
    titled: bool,
    conversation: bool,
    composer: Option<&Composer>,
    keys: &[Option<K>],
    column: u16,
    row: u16,
) -> Option<K> {
    let under = composer_fit(area, titled, conversation, composer).taken;
    let list = body_lines_rect(area, titled, conversation, under);
    if column < list.x || column >= list.right() || row < list.y || row >= list.bottom() {
        return None;
    }
    let line = usize::from(row - list.y);
    keys.get(line).cloned().flatten()
}

/// Paints every line standing on `surface` across the whole width of `rect`, the first line on its
/// first row.
///
/// A `Paragraph` styles only the cells that hold a glyph and only inside its own rectangle, so a
/// row that should read as one sheet is painted across the rectangle first and painted over after.
/// Where the surface draws no fill no line stands on it, so nothing is painted and the frame is as
/// before.
fn sheet_rows(
    frame: &mut Frame,
    rect: Rect,
    lines: &[Line<'static>],
    look: &Look,
    surface: Surface,
) {
    for (index, line) in lines.iter().enumerate() {
        if index < usize::from(rect.height) && look.stands_on(line, surface) {
            let row = u16::try_from(index).unwrap_or(u16::MAX);
            frame.buffer_mut().set_style(
                Rect::new(rect.x, rect.y.saturating_add(row), rect.width, 1),
                look.surface_style(surface),
            );
        }
    }
}

/// Paints the selection band under every line that stands on the selection fill, across the
/// whole width of `rect`, the first line on its first row.
///
/// The selected row's spans stand on the selection fill, and a `Paragraph` styles only the cells
/// that hold a glyph, so the band is painted across the rectangle and the row reads as one band
/// from its first cell to the last, a wrapped row on both lines. Where the look draws no surface
/// there is no fill to find and the frame is as before. Call it before the lines are rendered.
pub fn band(frame: &mut Frame, rect: Rect, lines: &[Line<'static>], look: &Look) {
    sheet_rows(frame, rect, lines, look, Surface::Selection);
}

/// Wraps every web link drawn in `rect` in OSC 8 pairs, so a click or a tap opens its target.
///
/// A span drops control characters, so the pairs are written into the buffer's own cells after the
/// paragraph drew them: each cell carries its whole pair around its own character, so any subset
/// the diff redraws still opens and closes on the right target. A pair split across the link's
/// first and last cells would leave an open with no close beside it whenever a redraw changed one
/// of them alone, and every cell after it would read as a link. Each cell is given a one-cell
/// width so its escape bytes cost no column and the diff never skips the cell after it. A cell's
/// colour and weight are left as the paragraph drew them, so a link on a fill keeps the fill, and
/// no cell's visible text changes. A look the terminal never told about links writes nothing.
pub fn link_cells(frame: &mut Frame, rect: Rect, look: &Look) {
    if !look.links() {
        return;
    }
    for row in rect.y..rect.bottom() {
        let buffer = frame.buffer_mut();
        // One char per cell, so a link's char range is the run of cells it covers: a cell holding
        // a wide glyph or no glyph at all reads as one space, so no column after it shifts.
        let mut text = String::new();
        for column in rect.x..rect.right() {
            let symbol = buffer.cell((column, row)).map_or(" ", |cell| cell.symbol());
            let mut symbols = symbol.chars();
            let only = match (symbols.next(), symbols.next()) {
                (Some(only), None) => only,
                _ => ' ',
            };
            text.push(only);
        }
        let chars: Vec<char> = text.chars().collect();
        for (start, end) in crate::text::web_links(&text) {
            let target: String = chars[start..end].iter().collect();
            let open = format!("\x1b]8;;{target}\x1b\\");
            let close = "\x1b]8;;\x1b\\";
            for (index, ch) in chars[start..end].iter().enumerate() {
                let column = rect
                    .x
                    .saturating_add(u16::try_from(start + index).unwrap_or(u16::MAX));
                if let Some(cell) = buffer.cell_mut((column, row)) {
                    cell.set_symbol(&format!("{open}{ch}{close}"))
                        .set_diff_option(CellDiffOption::ForcedWidth(NonZeroU16::MIN));
                }
            }
        }
    }
}

/// Draws one pane body inside its rule and returns the number of list lines it built.
///
/// The composer keeps the body's last row at every height, so the rows above it give way to it.
/// A caret names the cell the terminal cursor sits on, inside the composer's own rows.
pub fn paint(
    frame: &mut Frame,
    area: Rect,
    look: &Look,
    body: Body,
    composer: Option<Composer>,
    caret: bool,
    focused: bool,
) -> usize {
    paint_framed(frame, area, look, body, composer, caret, focused, true)
}

/// Draws one pane body on the page and returns the number of list lines it built. The page draws
/// no box, so an open pane and a ruled one draw the same plain rules above and below the text.
///
/// `ruled` sets whether a titled frame draws the rule under its title row and starts the text
/// under it, as `rule::draw` takes it.
#[allow(clippy::too_many_arguments)]
pub fn paint_open(
    frame: &mut Frame,
    area: Rect,
    look: &Look,
    body: Body,
    composer: Option<Composer>,
    caret: bool,
    focused: bool,
    ruled: bool,
) -> usize {
    paint_framed(frame, area, look, body, composer, caret, focused, ruled)
}

/// Draws one pane body between its plain rules.
#[allow(clippy::too_many_arguments)]
fn paint_framed(
    frame: &mut Frame,
    area: Rect,
    look: &Look,
    body: Body,
    composer: Option<Composer>,
    caret: bool,
    focused: bool,
    ruled: bool,
) -> usize {
    let Body { title, lines } = body;
    let count = lines.len();
    let titled = look.titles_rows() && ruled;
    let g = geometry(area, titled);
    // The composer and the list share the text rows inside the pane's rule.
    let inner = g.list;
    // The conversation page draws through the screens' own draw instead, so this fit reads a
    // screen that is not a conversation.
    let fit = composer_fit(area, titled, false, composer.as_ref());
    let framed = fit.framed;
    let rows = fit.rows;
    let composer_row = inner
        .y
        .saturating_add(inner.height.saturating_sub(1))
        .saturating_sub(fit.under);
    // The body lines keep the rows the composer leaves, in the one rectangle the click reading
    // reads too.
    let list = body_lines_rect(area, titled, false, fit.taken);
    // A pane a docked panel left with no text row draws no rule, so two edges never stack empty.
    // The page draws no box at all: plain rules above and below the text, with the title standing
    // on the top one. The pane owns its rectangle, so a rule laid across the body under it gives
    // way to the pane's own rows, and a pane too short for its rules draws its text on a clean
    // page.
    frame.render_widget(ratatui::widgets::Clear, area);
    if g.frame.height >= crate::layout::pane::RULED_FROM_ROWS {
        crate::components::rule::draw(frame, g.frame, &title, focused, ruled, look);
    }
    band(frame, list, &lines, look);
    frame.render_widget(Paragraph::new(lines), list);
    // A reply may draw a web link, so every body reaches for the link pair.
    link_cells(frame, list, look);
    if let Some(composer) = composer.filter(|_| rows > 0) {
        let Composer {
            top,
            lines,
            caret_row,
            caret: column,
            bottom,
        } = composer;
        let height = u16::try_from(rows).unwrap_or(u16::MAX);
        // Rows that do not fit the pane are the ones above the caret's, so the caret stays drawn.
        let skipped = lines.len().saturating_sub(rows);
        let lines: Vec<Line<'static>> = lines.into_iter().skip(skipped).collect();
        let caret_row = caret_row.saturating_sub(skipped);
        let first = composer_row.saturating_sub(height.saturating_sub(1));
        if let Some(top) = top.filter(|_| framed) {
            frame.render_widget(
                Paragraph::new(top),
                Rect::new(g.list.x, first.saturating_sub(1), g.list.width, 1),
            );
        }
        frame.render_widget(
            Paragraph::new(lines),
            Rect::new(g.list.x, first, g.list.width, height),
        );
        if let Some(bottom) = bottom.filter(|_| framed) {
            frame.render_widget(
                Paragraph::new(bottom),
                Rect::new(g.list.x, composer_row.saturating_add(1), g.list.width, 1),
            );
        }
        // A caret with no cell of its own stays hidden, so it never lands on another pane's row.
        let caret_row = first.saturating_add(u16::try_from(caret_row).unwrap_or(u16::MAX));
        if caret && caret_row < inner.y.saturating_add(inner.height) {
            let x = g
                .list
                .x
                .saturating_add(u16::try_from(column).unwrap_or(u16::MAX));
            if x < g.list.x.saturating_add(g.list.width) {
                frame.set_cursor_position((x, caret_row));
            }
        }
    }
    count
}

/// The bytes that open a web link before its target.
const LINK_OPEN: &str = "\x1b]8;;";
/// The string terminator that ends a link's open.
const LINK_END: &str = "\x1b\\";
/// The bytes that close a web link.
const LINK_CLOSE: &str = "\x1b]8;;\x1b\\";

/// A draw's cells as owned coordinates and contents, ready to send or rewrite.
type Cells = Vec<(u16, u16, Cell)>;

/// The display width of one buffer cell, honouring a forced width a link cell carries.
///
/// The width comes from the same measure the buffer and its diff use, so a cell the diff
/// advances two columns over, such as a halfwidth katakana with its sound mark, is wide here too.
fn cell_width(cell: &Cell) -> u16 {
    CellWidth::cell_width(cell)
}

/// A backend that sends a web link once per run of cells instead of once per cell, and keeps the
/// terminal's wide glyphs whole across a frame diff.
///
/// The pane frame writes each link cell as a whole OSC 8 pair around its own character, so any
/// subset of cells the diff redraws opens and closes on the right target. Sent as is, a full
/// redraw pays the target's bytes once per cell, which grows with the square of a link's length.
/// This wrapper reads the cells of one draw and, where neighbouring cells on one row carry the
/// same target, sends one open before the first, the bare characters and one close after the
/// last. A run never crosses a draw, so every open still has its close in the same write.
///
/// A frame diff skips the column a wide glyph covers, because the terminal already carries its
/// cursor past both columns. When a later frame puts a wide glyph on either half of a cell that
/// was wide in the previous frame, or a wide cell's covered column changes owner, the terminal
/// can blank the covered column of the glyph before it and the skipped cell is never drawn again.
/// This wrapper keeps the screen it has written so far and rewrites every affected span from the
/// rightmost cell to the leftmost, so each wide glyph is written after the writes that could
/// clear its covered column.
pub struct LinkRuns<B> {
    inner: B,
    cells: HashMap<u16, BTreeMap<u16, Cell>>,
    wide: HashMap<(u16, u16), (u16, u16)>,
}

impl<B> LinkRuns<B> {
    /// Wraps `inner`, the backend that writes to the terminal.
    pub fn new(inner: B) -> LinkRuns<B> {
        LinkRuns {
            inner,
            cells: HashMap::new(),
            wide: HashMap::new(),
        }
    }

    /// The wrapped backend.
    pub fn inner(&self) -> &B {
        &self.inner
    }

    /// Removes a wide span's ownership of every cell it covered.
    fn drop_span(&mut self, leader: u16, width: u16, y: u16) {
        for step in 0..width {
            if let Some(column) = leader.checked_add(step) {
                self.wide.remove(&(column, y));
            }
        }
    }

    /// Writes one cell into the wrapper's model of the screen, clearing any wide span the write
    /// overlaps and recording the span a wide glyph covers.
    fn put_cell(&mut self, x: u16, y: u16, cell: Cell) {
        let width = cell_width(&cell).max(1);
        let end = x.saturating_add(width.saturating_sub(1));
        let mut lost: Vec<u16> = Vec::new();
        for column in x..=end {
            if let Some(&(leader, _)) = self.wide.get(&(column, y)) {
                if !lost.contains(&leader) {
                    lost.push(leader);
                }
            }
        }
        for leader in lost {
            if let Some(&(_, old_width)) = self.wide.get(&(leader, y)) {
                self.drop_span(leader, old_width, y);
                if let Some(row) = self.cells.get_mut(&y) {
                    row.remove(&leader);
                }
            }
        }
        let row = self.cells.entry(y).or_default();
        if width > 1 {
            for step in 1..width {
                if let Some(column) = x.checked_add(step) {
                    row.remove(&column);
                }
            }
        }
        row.insert(x, cell);
        if width > 1 {
            for step in 0..width {
                if let Some(column) = x.checked_add(step) {
                    self.wide.insert((column, y), (x, width));
                }
            }
        }
    }

    /// Applies one frame's diff to the screen model and returns the cells to send: the unchanged
    /// diff cells with the rewritten spans pulled aside, and the rewritten span cells in the
    /// descending column order that restores every wide glyph's covered column.
    fn plan(&mut self, updates: &[(u16, u16, Cell)]) -> (Cells, Cells) {
        if updates.is_empty() {
            return (Vec::new(), Vec::new());
        }
        let old_wide = self.wide.clone();
        let mut seeds: HashMap<u16, Vec<(u16, u16)>> = HashMap::new();
        for (x, y, cell) in updates {
            let (x, y) = (*x, *y);
            if let Some(&(leader, width)) = old_wide.get(&(x, y)) {
                let end = leader.saturating_add(width).saturating_sub(1);
                seeds.entry(y).or_default().push((leader, end));
            }
            let width = cell_width(cell).max(1);
            if width > 1 {
                let start = x.saturating_add(1);
                let end = x.saturating_add(width).saturating_sub(1);
                let changes_owner = (start..=end).any(|column| {
                    old_wide
                        .get(&(column, y))
                        .is_some_and(|&owner| owner != (x, width))
                });
                if changes_owner {
                    seeds.entry(y).or_default().push((x, end));
                }
            }
        }
        for (x, y, cell) in updates {
            self.put_cell(*x, *y, cell.clone());
        }
        if seeds.is_empty() {
            return (updates.to_vec(), Vec::new());
        }
        let new_wide = self.wide.clone();
        let mut spans: HashMap<u16, Vec<(u16, u16)>> = HashMap::new();
        for (&(x, y), &(leader, width)) in old_wide.iter().chain(new_wide.iter()) {
            if x == leader {
                let end = leader.saturating_add(width).saturating_sub(1);
                spans.entry(y).or_default().push((leader, end));
            }
        }
        for row in spans.values_mut() {
            row.sort_unstable();
            row.dedup();
        }
        let mut affected: HashMap<u16, Vec<(u16, u16)>> = HashMap::new();
        for (y, mut current) in seeds {
            if let Some(row_spans) = spans.get(&y) {
                loop {
                    let before = current.len();
                    for &(start, end) in row_spans {
                        let overlaps = current.iter().any(|&(a, b)| start <= b && end >= a);
                        if overlaps && !current.contains(&(start, end)) {
                            current.push((start, end));
                        }
                    }
                    if current.len() == before {
                        break;
                    }
                }
            }
            current.sort_unstable();
            let mut merged: Vec<(u16, u16)> = Vec::new();
            for (start, end) in current {
                if let Some(last) = merged.last_mut() {
                    if start <= last.1.saturating_add(1) {
                        last.1 = last.1.max(end);
                        continue;
                    }
                }
                merged.push((start, end));
            }
            affected.insert(y, merged);
        }
        let mut normal = Vec::new();
        for (x, y, cell) in updates {
            let rewritten = affected.get(y).is_some_and(|row_spans| {
                row_spans
                    .iter()
                    .any(|&(start, end)| *x >= start && *x <= end)
            });
            if !rewritten {
                normal.push((*x, *y, cell.clone()));
            }
        }
        let mut rewritten = Vec::new();
        let mut rows: Vec<u16> = affected.keys().copied().collect();
        rows.sort_unstable();
        for y in rows {
            if let Some(row_spans) = affected.get(&y) {
                for &(start, end) in row_spans.iter().rev() {
                    let mut x = end;
                    loop {
                        let covered = new_wide.get(&(x, y)).is_some_and(|&(leader, _)| leader < x);
                        if !covered {
                            let cell = self
                                .cells
                                .get(&y)
                                .and_then(|row| row.get(&x))
                                .cloned()
                                .unwrap_or_default();
                            rewritten.push((x, y, cell));
                        }
                        if x == start {
                            break;
                        }
                        x -= 1;
                    }
                }
            }
        }
        (normal, rewritten)
    }
}

/// A link cell's target and the character it wraps, or nothing for any other cell.
fn link_parts(symbol: &str) -> Option<(&str, &str)> {
    let rest = symbol.strip_prefix(LINK_OPEN)?;
    let (target, rest) = rest.split_once(LINK_END)?;
    let body = rest.strip_suffix(LINK_CLOSE)?;
    (!target.is_empty()).then_some((target, body))
}

/// The cells of one draw with each run of same-target link cells sent as one open, the bare
/// characters and one close.
fn coalesce_links(cells: &[(u16, u16, &Cell)]) -> Vec<(u16, u16, Cell)> {
    let mut out = Vec::with_capacity(cells.len());
    let mut index = 0;
    while index < cells.len() {
        let (x, y, cell) = cells[index];
        let Some((target, _)) = link_parts(cell.symbol()) else {
            out.push((x, y, cell.clone()));
            index += 1;
            continue;
        };
        // The run ends at a gap, a row change or a cell that is not this target's.
        let mut end = index + 1;
        while let Some(&(next_x, next_y, next)) = cells.get(end) {
            let (last_x, last_y, _) = cells[end - 1];
            let joins = next_y == last_y
                && u32::from(next_x) == u32::from(last_x) + 1
                && link_parts(next.symbol()).is_some_and(|(other, _)| other == target);
            if !joins {
                break;
            }
            end += 1;
        }
        for (offset, &(cell_x, cell_y, run_cell)) in cells[index..end].iter().enumerate() {
            let body = link_parts(run_cell.symbol()).map_or("", |(_, body)| body);
            let mut symbol = String::new();
            if offset == 0 {
                symbol.push_str(LINK_OPEN);
                symbol.push_str(target);
                symbol.push_str(LINK_END);
            }
            symbol.push_str(body);
            if index + offset + 1 == end {
                symbol.push_str(LINK_CLOSE);
            }
            let mut sent = run_cell.clone();
            sent.set_symbol(&symbol);
            out.push((cell_x, cell_y, sent));
        }
        index = end;
    }
    out
}

impl<B: Backend> Backend for LinkRuns<B> {
    type Error = B::Error;

    fn draw<'a, I>(&mut self, content: I) -> Result<(), Self::Error>
    where
        I: Iterator<Item = (u16, u16, &'a Cell)>,
    {
        let updates: Cells = content.map(|(x, y, cell)| (x, y, cell.clone())).collect();
        let (normal, rewritten) = self.plan(&updates);
        let cells: Vec<(u16, u16, &Cell)> =
            normal.iter().map(|(x, y, cell)| (*x, *y, cell)).collect();
        let sent = coalesce_links(&cells);
        if rewritten.is_empty() {
            return self
                .inner
                .draw(sent.iter().map(|(x, y, cell)| (*x, *y, cell)));
        }
        if !sent.is_empty() {
            self.inner
                .draw(sent.iter().map(|(x, y, cell)| (*x, *y, cell)))?;
        }
        self.inner
            .draw(rewritten.iter().map(|(x, y, cell)| (*x, *y, cell)))
    }

    fn append_lines(&mut self, n: u16) -> Result<(), Self::Error> {
        self.inner.append_lines(n)
    }

    fn hide_cursor(&mut self) -> Result<(), Self::Error> {
        self.inner.hide_cursor()
    }

    fn show_cursor(&mut self) -> Result<(), Self::Error> {
        self.inner.show_cursor()
    }

    fn get_cursor_position(&mut self) -> Result<Position, Self::Error> {
        self.inner.get_cursor_position()
    }

    fn set_cursor_position<P: Into<Position>>(&mut self, position: P) -> Result<(), Self::Error> {
        self.inner.set_cursor_position(position)
    }

    fn clear(&mut self) -> Result<(), Self::Error> {
        self.cells.clear();
        self.wide.clear();
        self.inner.clear()
    }

    fn clear_region(&mut self, clear_type: ClearType) -> Result<(), Self::Error> {
        self.cells.clear();
        self.wide.clear();
        self.inner.clear_region(clear_type)
    }

    fn size(&self) -> Result<Size, Self::Error> {
        self.inner.size()
    }

    fn window_size(&mut self) -> Result<WindowSize, Self::Error> {
        self.inner.window_size()
    }

    fn flush(&mut self) -> Result<(), Self::Error> {
        self.inner.flush()
    }
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use std::sync::{Arc, Mutex};

    use ratatui::backend::{CrosstermBackend, TestBackend};
    use ratatui::style::Color;
    use ratatui::text::Span;
    use ratatui::{Terminal, TerminalOptions, Viewport};
    use unicode_width::UnicodeWidthChar;

    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    /// One drawn row, so a case reads as the rows it expects rather than as cell offsets.
    fn drawn_row(terminal: &Terminal<TestBackend>, y: u16, width: u16) -> String {
        let buffer = terminal.backend().buffer();
        (0..width).map(|x| buffer[(x, y)].symbol()).collect()
    }

    /// The text a pane row holds: the pane's own columns, so a case reads as the words the row
    /// draws.
    fn inner_row(terminal: &Terminal<TestBackend>, y: u16, width: u16) -> String {
        let row: Vec<String> = {
            let buffer = terminal.backend().buffer();
            (0..width)
                .map(|x| buffer[(x, y)].symbol().to_string())
                .collect()
        };
        row.concat().trim().to_string()
    }

    /// The ruled sheet draws no box: a plain rule above and below the list, the title on the top
    /// one in the text's own column, and no side rule at either edge.
    #[test]
    fn a_ruled_pane_draws_plain_rules_and_no_side() {
        let look = Look::new(&SHEET, Tier::C16, false, false);
        let mut terminal = Terminal::new(TestBackend::new(20, 4)).expect("the test terminal opens");
        let body = Body {
            title: Line::from("Activity"),
            lines: vec![Line::from("first")],
        };
        terminal
            .draw(|frame| {
                paint(
                    frame,
                    Rect::new(0, 0, 20, 4),
                    &look,
                    body,
                    None,
                    false,
                    true,
                );
            })
            .expect("the frame draws");
        assert_eq!(
            drawn_row(&terminal, 0, 20),
            format!("Activity {}", "\u{2500}".repeat(11))
        );
        assert_eq!(
            drawn_row(&terminal, 1, 20),
            format!("first{}", " ".repeat(15))
        );
        assert_eq!(drawn_row(&terminal, 3, 20), "\u{2500}".repeat(20));
    }

    /// A body with a composer gives the list every row inside the rule the composer leaves.
    #[test]
    fn a_body_with_no_caption_keeps_every_row_above_the_composer() {
        let look = Look::new(&SHEET, Tier::C16, false, false);
        let mut terminal = Terminal::new(TestBackend::new(20, 6)).expect("the test terminal opens");
        let body = Body {
            title: Line::from(""),
            lines: vec![
                Line::from("one"),
                Line::from("two"),
                Line::from("three"),
                Line::from("four"),
            ],
        };
        let composer = Composer {
            top: None,
            lines: vec![Line::from("draft")],
            caret_row: 0,
            caret: 0,
            bottom: None,
        };
        terminal
            .draw(|frame| {
                paint(
                    frame,
                    Rect::new(0, 0, 20, 6),
                    &look,
                    body,
                    Some(composer),
                    false,
                    true,
                );
            })
            .expect("the frame draws");
        assert_eq!(inner_row(&terminal, 1, 20), "one");
        assert_eq!(inner_row(&terminal, 2, 20), "two");
        assert_eq!(inner_row(&terminal, 3, 20), "three");
        assert_eq!(inner_row(&terminal, 4, 20), "draft");
    }

    /// A composer with more rows than its pane holds draws only the rows that fit, ending on the
    /// caret's row, so nothing lands outside the pane's rule and the caret stays drawn.
    #[test]
    fn a_composer_taller_than_its_pane_keeps_the_caret_row_inside_the_pane() {
        let look = Look::new(&SHEET, Tier::C16, false, false);
        let mut terminal = Terminal::new(TestBackend::new(20, 7)).expect("the test terminal opens");
        let body = Body {
            title: Line::from(""),
            lines: Vec::new(),
        };
        let composer = Composer {
            top: Some(Line::from("top rule")),
            lines: (0..4).map(|at| Line::from(format!("row {at}"))).collect(),
            caret_row: 3,
            caret: 5,
            bottom: Some(Line::from("bottom rule")),
        };
        terminal
            .draw(|frame| {
                paint(
                    frame,
                    Rect::new(0, 2, 20, 4),
                    &look,
                    body,
                    Some(composer),
                    true,
                    true,
                );
            })
            .expect("the frame draws");
        assert_eq!(drawn_row(&terminal, 0, 20).trim(), "");
        assert_eq!(drawn_row(&terminal, 1, 20).trim(), "");
        assert_eq!(inner_row(&terminal, 3, 20), "row 2");
        assert_eq!(inner_row(&terminal, 4, 20), "row 3");
        assert_eq!(drawn_row(&terminal, 6, 20).trim(), "");
        let backend = terminal.backend();
        assert!(backend.cursor_visible(), "the caret is hidden");
        let at = backend.cursor_position();
        assert_eq!(at.y, 4, "the caret left its row");
    }

    /// A row on the selection fill is banded across the list's whole width, so the row reads as one
    /// band rather than as runs under its glyphs, and a look that draws no surface bands nothing.
    #[test]
    fn a_line_on_the_selection_fill_is_banded_across_the_list() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let fill = look
            .fill(Surface::Selection)
            .expect("the selection draws a fill at Rgb");
        let area = Rect::new(0, 0, 20, 4);
        let body = |look: &Look| Body {
            title: Line::from(""),
            lines: vec![
                Line::from("first"),
                Line::from(Span::styled(
                    "selected",
                    look.on(Surface::Selection).role(|roles| roles.row_band),
                )),
                Line::from("third"),
            ],
        };
        let mut terminal = Terminal::new(TestBackend::new(20, 4)).expect("the test terminal opens");
        terminal
            .draw(|frame| {
                paint(frame, area, &look, body(&look), None, false, true);
            })
            .expect("the frame draws");
        let list = list_rect(area, look.titles_rows());
        let buffer = terminal.backend().buffer();
        for y in list.y..list.bottom() {
            for x in list.x..list.right() {
                let bg = buffer[(x, y)].bg;
                if y == list.y.saturating_add(1) {
                    assert_eq!(bg, fill, "the banded cell at {x},{y}");
                } else {
                    assert_ne!(bg, fill, "a cell off the band at {x},{y}");
                }
            }
        }

        // Mono keeps no background at all, so the selected row carries its weight alone.
        let mono = Look::new(&SHEET, Tier::Rgb, true, false);
        let mut terminal = Terminal::new(TestBackend::new(20, 4)).expect("the test terminal opens");
        terminal
            .draw(|frame| {
                paint(frame, area, &mono, body(&mono), None, false, true);
            })
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        for y in area.y..area.bottom() {
            for x in area.x..area.right() {
                assert_eq!(
                    buffer[(x, y)].bg,
                    Color::Reset,
                    "the body holds a background under mono at {x},{y}"
                );
            }
        }
    }

    /// A web link in a reply carries a whole OSC 8 pair in every one of its cells, so a click or a
    /// tap opens its target however much of the link a redraw paints, and a look the terminal never
    /// told about links draws every cell as plain text.
    #[test]
    fn a_web_link_is_wrapped_in_one_osc8_pair() {
        let area = Rect::new(0, 0, 40, 3);
        let body = || Body {
            title: Line::from(""),
            lines: vec![Line::from("see https://a.b/c now")],
        };
        let linked = Look::new(&SHEET, Tier::Rgb, false, false).linked(true);
        let mut terminal = Terminal::new(TestBackend::new(40, 3)).expect("the test terminal opens");
        terminal
            .draw(|frame| {
                paint(frame, area, &linked, body(), None, false, true);
            })
            .expect("the frame draws");
        let list = list_rect(area, linked.titles_rows());
        // The link opens four cells into the line and its last character sits sixteen in.
        let first = list.x.saturating_add(4);
        let last = list.x.saturating_add(16);
        let buffer = terminal.backend().buffer();
        let open = &buffer[(first, list.y)];
        assert_eq!(open.symbol(), "\x1b]8;;https://a.b/c\x1b\\h\x1b]8;;\x1b\\");
        let close = &buffer[(last, list.y)];
        assert_eq!(close.symbol(), "\x1b]8;;https://a.b/c\x1b\\c\x1b]8;;\x1b\\");
        for (column, cell) in [(first, open), (last, close)] {
            assert_eq!(
                cell.diff_option,
                CellDiffOption::ForcedWidth(NonZeroU16::MIN),
                "the link's cell at {column}"
            );
        }
        // Every cell between carries its own whole pair around its own character, so a redraw that
        // paints one of them alone leaves the terminal on the link's target.
        let between: String = (first.saturating_add(1)..last)
            .map(|column| buffer[(column, list.y)].symbol())
            .collect();
        let wanted: String = "ttps://a.b/"
            .chars()
            .map(|ch| format!("\x1b]8;;https://a.b/c\x1b\\{ch}\x1b]8;;\x1b\\"))
            .collect();
        assert_eq!(between, wanted);

        // A look the terminal never told about links keeps every cell plain, and so does a mono
        // frame, which draws its meanings in words and glyphs alone.
        for plain in [
            Look::new(&SHEET, Tier::Rgb, false, false),
            Look::new(&SHEET, Tier::Rgb, true, false).linked(true),
        ] {
            let mut terminal =
                Terminal::new(TestBackend::new(40, 3)).expect("the test terminal opens");
            terminal
                .draw(|frame| {
                    paint(frame, area, &plain, body(), None, false, true);
                })
                .expect("the frame draws");
            let buffer = terminal.backend().buffer();
            for row in area.y..area.bottom() {
                for column in area.x..area.right() {
                    assert!(
                        !buffer[(column, row)].symbol().contains('\x1b'),
                        "the cell at {column},{row} holds a link under a look without links"
                    );
                }
            }
        }
    }

    /// A writer that keeps every byte the backend paints, so a case reads what a terminal would
    /// receive rather than what the buffer holds.
    struct Sink(Arc<Mutex<Vec<u8>>>);

    impl std::io::Write for Sink {
        fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
            self.0
                .lock()
                .expect("the sink lock is not poisoned")
                .extend_from_slice(buf);
            Ok(buf.len())
        }

        fn flush(&mut self) -> std::io::Result<()> {
            Ok(())
        }
    }

    /// Every byte a sink holds, as text.
    fn written(bytes: &Arc<Mutex<Vec<u8>>>) -> String {
        let held = bytes.lock().expect("the sink lock is not poisoned").clone();
        String::from_utf8(held).expect("the painted bytes are text")
    }

    /// The bytes one full frame of `lines` costs on the backend the screen draws with.
    fn frame_bytes(look: &Look, area: Rect, lines: &[String]) -> String {
        let bytes = Arc::new(Mutex::new(Vec::new()));
        let mut terminal = Terminal::with_options(
            LinkRuns::new(CrosstermBackend::new(Sink(Arc::clone(&bytes)))),
            TerminalOptions {
                viewport: Viewport::Fixed(area),
            },
        )
        .expect("the test terminal opens");
        terminal
            .draw(|frame| {
                let body = Body {
                    title: Line::from(""),
                    lines: lines.iter().cloned().map(Line::from).collect(),
                };
                paint(frame, area, look, body, None, false, true);
            })
            .expect("the frame draws");
        written(&bytes)
    }

    /// A long link costs one open and one close per row it fills, so a full redraw grows with the
    /// link's length once, not once per cell of it.
    #[test]
    fn dl_11_a_long_link_costs_one_pair_per_row() {
        let area = Rect::new(0, 0, 120, 40);
        let url = format!("https://example.com/{}", "a".repeat(80));
        let lines: Vec<String> = (0..40).map(|_| url.clone()).collect();
        let plain = Look::new(&SHEET, Tier::Rgb, false, false);
        let linked = plain.linked(true);
        let plain_bytes = frame_bytes(&plain, area, &lines).len();
        let sent = frame_bytes(&linked, area, &lines);
        let opens = sent.matches("\x1b]8;;https").count();
        let rows = lines.len();
        assert!(opens > 0, "the frame carried no link at all");
        assert!(opens <= rows, "{opens} opens for {rows} linked rows");
        // Each row pays one open naming the target and one close, and nothing per cell.
        let pair = format!("\x1b]8;;{url}\x1b\\").len() + "\x1b]8;;\x1b\\".len();
        let bound = plain_bytes + rows * pair;
        assert!(
            sent.len() <= bound,
            "a linked frame cost {} bytes against {plain_bytes} plain, over the bound {bound}",
            sent.len()
        );
        assert_eq!(
            opens,
            sent.matches("\x1b]8;;\x1b\\").count(),
            "opens and closes differ"
        );
    }

    /// A link redrawn with another target sends a whole pair in every cell the diff paints, so the
    /// terminal never holds an open whose close a later redraw dropped.
    #[test]
    fn dl_11_a_redrawn_link_closes_every_open() {
        let area = Rect::new(0, 0, 40, 3);
        let bytes = Arc::new(Mutex::new(Vec::new()));
        // A fixed viewport names the area, so the backend is never asked how big its terminal is.
        let mut terminal = Terminal::with_options(
            LinkRuns::new(CrosstermBackend::new(Sink(Arc::clone(&bytes)))),
            TerminalOptions {
                viewport: Viewport::Fixed(area),
            },
        )
        .expect("the test terminal opens");
        let linked = Look::new(&SHEET, Tier::Rgb, false, false).linked(true);
        let body = |line: &'static str| Body {
            title: Line::from(""),
            lines: vec![Line::from(line)],
        };
        terminal
            .draw(|frame| {
                paint(
                    frame,
                    area,
                    &linked,
                    body("see https://x.com/a now"),
                    None,
                    false,
                    true,
                );
            })
            .expect("the first frame draws");
        // Only the second frame's bytes are read, so the pair it sends stands alone.
        bytes.lock().expect("the sink lock is not poisoned").clear();
        terminal
            .draw(|frame| {
                paint(
                    frame,
                    area,
                    &linked,
                    body("see https://y.com/a now"),
                    None,
                    false,
                    true,
                );
            })
            .expect("the second frame draws");
        let sent = written(&bytes);
        let opens = sent.matches("\x1b]8;;https").count();
        let closes = sent.matches("\x1b]8;;\x1b\\").count();
        assert!(opens >= 1, "the redrawn row sent no link at all");
        assert_eq!(
            opens, closes,
            "the redrawn row sent {opens} opens and {closes} closes"
        );
        let last = sent
            .rfind("\x1b]8;;\x1b\\")
            .expect("the redrawn row closes a link");
        assert!(
            !sent[last..].contains("\x1b]8;;https"),
            "an open stands after the last close"
        );
    }

    /// Writes one row of cells into the frame, marking every covered column as the diff's skip.
    fn paint_row(frame: &mut Frame, area: Rect, cells: &[&str]) {
        let buffer = frame.buffer_mut();
        for (x, symbol) in cells.iter().enumerate() {
            let column = u16::try_from(x).expect("the row fits a u16");
            if column >= area.width {
                break;
            }
            buffer[(column, 0)].set_symbol(symbol);
        }
        for x in 0..area.width {
            let symbol = buffer[(x, 0)].symbol().to_string();
            let width = usize::from(CellWidth::cell_width(symbol.as_str()));
            for step in 1..width {
                let next = x.saturating_add(u16::try_from(step).unwrap_or(u16::MAX));
                if next < area.width {
                    buffer[(next, 0)].set_diff_option(CellDiffOption::Skip);
                }
            }
        }
    }

    /// Replays a stream of terminal bytes into one row, moving a cursor on each move sequence and
    /// advancing it by each glyph's display width.
    fn replay_row(cols: usize, bytes: &[u8]) -> String {
        let mut cells: Vec<Option<String>> = vec![None; cols];
        let mut x = 0usize;
        let chars: Vec<char> = String::from_utf8_lossy(bytes).chars().collect();
        let mut at = 0;
        while at < chars.len() {
            if chars[at] == '\u{1b}' && chars.get(at + 1) == Some(&'[') {
                let mut end = at + 2;
                while end < chars.len() && !('\u{40}'..='\u{7e}').contains(&chars[end]) {
                    end += 1;
                }
                if chars.get(end) == Some(&'H') {
                    let params: String = chars[at + 2..end].iter().collect();
                    let mut parts = params.split(';');
                    let _row = parts.next();
                    x = parts
                        .next()
                        .and_then(|value| value.parse::<usize>().ok())
                        .unwrap_or(1)
                        .saturating_sub(1);
                }
                at = end + 1;
                continue;
            }
            if chars[at] == '\u{1b}' {
                at += 1;
                continue;
            }
            let mut end = at;
            while end < chars.len() && chars[end] != '\u{1b}' {
                end += 1;
            }
            let run: String = chars[at..end].iter().collect();
            let mut glyphs: Vec<(String, usize)> = Vec::new();
            for c in run.chars() {
                let joins = match glyphs.last() {
                    Some((last, _)) => {
                        last.ends_with('\u{200d}') || UnicodeWidthChar::width(c) == Some(0)
                    }
                    None => false,
                };
                match glyphs.last_mut() {
                    Some((last, width)) if joins => {
                        last.push(c);
                        *width = usize::from(CellWidth::cell_width(last.as_str())).max(1);
                    }
                    _ => glyphs.push((
                        c.to_string(),
                        UnicodeWidthChar::width(c).unwrap_or(0).max(1),
                    )),
                }
            }
            for (glyph, width) in glyphs {
                if x >= cols {
                    break;
                }
                let start = x;
                if let Some(drawing) = cells[start].clone() {
                    for step in 1..usize::from(CellWidth::cell_width(drawing.as_str())).max(1) {
                        if start + step < cols {
                            cells[start + step] = Some(" ".to_string());
                        }
                    }
                }
                if cells[start].as_deref() == Some("") && start > 0 {
                    cells[start - 1] = Some(" ".to_string());
                }
                let mut last = start;
                for step in 0..width {
                    let column = start + step;
                    if column >= cols {
                        break;
                    }
                    cells[column] = Some(if step == 0 {
                        glyph.clone()
                    } else {
                        String::new()
                    });
                    last = column;
                }
                x = last + 1;
            }
            at = end;
        }
        cells
            .into_iter()
            .map(|cell| cell.unwrap_or_else(|| " ".to_string()))
            .collect()
    }

    /// A frame that puts wide glyphs on odd columns half over the previous frame's even-column
    /// wide glyphs rewrites the affected span, so the terminal ends with the frame's cells.
    #[test]
    fn a_half_overlapping_wide_row_keeps_every_cell_after_a_redraw() {
        let area = Rect::new(0, 0, 17, 1);
        let bytes = Arc::new(Mutex::new(Vec::new()));
        let mut terminal = Terminal::with_options(
            LinkRuns::new(CrosstermBackend::new(Sink(Arc::clone(&bytes)))),
            TerminalOptions {
                viewport: Viewport::Fixed(area),
            },
        )
        .expect("the test terminal opens");
        let first = [
            "朝", " ", "会", " ", "漢", " ", "字", " ", "あ", " ", "い", " ", "う", " ", "え", " ",
            " ",
        ];
        terminal
            .draw(|frame| paint_row(frame, area, &first))
            .expect("the first frame draws");
        let second = [
            "x", "朝", " ", "会", " ", "漢", " ", "字", " ", "あ", " ", "い", " ", "う", " ", "え",
            " ",
        ];
        terminal
            .draw(|frame| paint_row(frame, area, &second))
            .expect("the second frame draws");
        drop(terminal);
        let held = bytes.lock().expect("the sink lock is not poisoned");
        assert_eq!(
            replay_row(usize::from(area.width), &held),
            "x朝会漢字あいうえ"
        );
    }

    #[test]
    fn a_halfwidth_katakana_with_its_sound_mark_keeps_its_two_columns_after_a_redraw() {
        let area = Rect::new(0, 0, 9, 1);
        let bytes = Arc::new(Mutex::new(Vec::new()));
        let mut terminal = Terminal::with_options(
            LinkRuns::new(CrosstermBackend::new(Sink(Arc::clone(&bytes)))),
            TerminalOptions {
                viewport: Viewport::Fixed(area),
            },
        )
        .expect("the test terminal opens");
        let first = [
            "\u{ff76}\u{ff9e}",
            " ",
            "\u{ff76}\u{ff9e}",
            " ",
            "\u{ff76}\u{ff9e}",
            " ",
            "\u{ff76}\u{ff9e}",
            " ",
            " ",
        ];
        terminal
            .draw(|frame| paint_row(frame, area, &first))
            .expect("the first frame draws");
        let second = [
            "x",
            "\u{ff76}\u{ff9e}",
            " ",
            "\u{ff76}\u{ff9e}",
            " ",
            "\u{ff76}\u{ff9e}",
            " ",
            "\u{ff76}\u{ff9e}",
            " ",
        ];
        terminal
            .draw(|frame| paint_row(frame, area, &second))
            .expect("the second frame draws");
        drop(terminal);
        let held = bytes.lock().expect("the sink lock is not poisoned");
        assert_eq!(
            replay_row(usize::from(area.width), &held),
            "x\u{ff76}\u{ff9e}\u{ff76}\u{ff9e}\u{ff76}\u{ff9e}\u{ff76}\u{ff9e}"
        );
    }

    /// A pane a sheet left with no row at all draws no prompt, which would otherwise stand on
    /// the row of whatever took the pane's place.
    #[test]
    fn a_pane_of_no_rows_draws_no_prompt() {
        let mut terminal = Terminal::new(TestBackend::new(20, 3)).expect("the test terminal opens");
        let look = Look::new(&SHEET, Tier::C16, false, false);
        terminal
            .draw(|frame| {
                let body = Body {
                    title: Line::default(),
                    lines: Vec::new(),
                };
                let composer = Composer {
                    top: None,
                    lines: vec![Line::from("\u{276f} ")],
                    caret_row: 0,
                    caret: 2,
                    bottom: None,
                };
                paint(
                    frame,
                    Rect::new(0, 1, 20, 0),
                    &look,
                    body,
                    Some(composer),
                    true,
                    true,
                );
            })
            .expect("the pane draws");
        for y in 0..3 {
            assert!(!drawn_row(&terminal, y, 20).contains('\u{276f}'), "row {y}");
        }
    }
}
