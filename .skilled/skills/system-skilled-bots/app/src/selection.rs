// ───────────────────────────────────────────────────────────────────
// MODULE: In-App Selection
// ───────────────────────────────────────────────────────────────────

//! The text a drag, a double-click or a triple-click selects in the body, read from the frame the
//! screen draws.
//!
//! A selection is a run of cells in reading order, as a terminal's own selection is, held inside
//! the body so the header line, the status row and the footer never join it. Its text is read from the
//! cells the screen draws, and in the transcript a copy undoes the wrap, as Claude Code's own
//! selection does: a wrapped line joins back into one, and the turns' marks and facts lines stay
//! out, so a copied message pastes as it reads on screen, its markdown rendered rather than its
//! source, and a copied link pastes whole.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::backend::TestBackend;
use ratatui::buffer::Buffer;
use ratatui::layout::{Position, Rect};
use ratatui::Terminal;
use unicode_width::UnicodeWidthStr;

use crate::state::{Selection, State};
use crate::text::markdown::Join;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// What one drawn row of the body holds, so a copy and a link read the text it was drawn from.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Row {
    /// A row a copy keeps as it is drawn.
    #[default]
    Drawn,
    /// A row whose words a copy takes from `from` on, past what the page draws in front of them:
    /// a message's text row, after the turn's mark, or a row of the run at work, past its indent
    /// and mark. `join` says how a message's row joins the one above it.
    Text {
        /// The first column of the row's words.
        from: u16,
        /// How the row joins the row above it.
        join: Join,
    },
    /// A row a copy leaves out, such as a turn's facts line or a scroll marker.
    Skip,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

impl Selection {
    /// The first and the last cell in reading order.
    fn ends(&self) -> ((u16, u16), (u16, u16)) {
        let (a, h) = (self.anchor, self.head);
        if (a.1, a.0) <= (h.1, h.0) {
            (a, h)
        } else {
            (h, a)
        }
    }

    /// Whether the selection covers this cell.
    pub fn covers(&self, column: u16, row: u16) -> bool {
        if !self.region.contains(Position::new(column, row)) {
            return false;
        }
        let (start, end) = self.ends();
        if row < start.1 || row > end.1 {
            return false;
        }
        let left = if row == start.1 {
            start.0
        } else {
            self.region.x
        };
        let right = if row == end.1 {
            end.0
        } else {
            self.region.right().saturating_sub(1)
        };
        column >= left && column <= right
    }

    /// The selected text: each row's covered cells with its trailing blanks dropped, rows joined
    /// by a line feed.
    pub fn text(&self, buffer: &Buffer) -> String {
        self.text_in(buffer, &|_| Row::Drawn)
    }

    /// The selected text as the message it was drawn from reads, with `rows` naming what each
    /// drawn row holds: a row the wrap continued joins the row above with the blanks that stood at
    /// the break, or with nothing where it cut a word, and without its indent; a text row leaves
    /// out what stands in front of its text, such as the turn's mark; a skipped row adds nothing.
    /// Every other row joins by a line feed.
    pub fn text_in(&self, buffer: &Buffer, rows: &dyn Fn(u16) -> Row) -> String {
        let (start, end) = self.ends();
        let mut out = String::new();
        let mut first = true;
        for row in start.1..=end.1 {
            let kind = rows(row);
            let from = match kind {
                Row::Skip => continue,
                Row::Text { from, .. } => from,
                Row::Drawn => self.region.x,
            };
            // The rule that parts the gutter of a changed line from its code is no text.
            let divider = match kind {
                Row::Text { from, .. } => gutter_divider(buffer, row, from),
                _ => None,
            };
            let mut line = String::new();
            let mut skip = 0usize;
            for column in self.region.x..self.region.right() {
                if skip > 0 {
                    skip -= 1;
                    continue;
                }
                let symbol = symbol(buffer, column, row);
                // A wide character's second cell belongs to the character, so it adds nothing.
                skip = UnicodeWidthStr::width(symbol).saturating_sub(1);
                // The rule goes with one of the two blanks after it.
                let ruled = divider.is_some_and(|at| column == at || column == at + 1);
                if column >= from && !ruled && self.covers(column, row) {
                    line.push_str(symbol);
                }
            }
            // Only the plain space is a blank the wrap or the draw put there; a wide one is text.
            let line = line.trim_end_matches(' ');
            match kind {
                Row::Text {
                    join: join @ (Join::Space | Join::Cut | Join::Blank(_)),
                    ..
                } if !first => {
                    match join {
                        Join::Space => out.push(' '),
                        Join::Blank(count) => out.extend((0..count).map(|_| ' ')),
                        Join::Line | Join::Cut => {}
                    }
                    out.push_str(line.trim_start_matches(' '));
                }
                _ => {
                    if !first {
                        out.push('\n');
                    }
                    out.push_str(line);
                }
            }
            first = false;
        }
        out
    }
}

/// The frame the screen draws for this state, read cell by cell.
pub fn frame(state: &State) -> Buffer {
    let (cols, rows) = (state.size.cols.max(1), state.size.rows.max(1));
    let opts = crate::Options {
        mouse: state.mouse,
        select: state.select,
        ..crate::Options::default()
    };
    match Terminal::new(TestBackend::new(cols, rows)) {
        Ok(mut terminal) => {
            let _ = terminal.draw(|frame| crate::screens::draw(frame, state, &opts));
            terminal.backend().buffer().clone()
        }
        Err(_) => Buffer::empty(Rect::new(0, 0, cols, rows)),
    }
}

/// The symbol one cell draws, a blank off the buffer.
fn symbol(buffer: &Buffer, column: u16, row: u16) -> &str {
    buffer
        .cell(Position::new(column, row))
        .map_or(" ", |cell| cell.symbol())
}

/// The column of the rule between the gutter and the code of a changed line whose copy starts at
/// `from`. Such a row alone has the stem of its call three cells before its words, and nothing but
/// a number and a sign between them and the rule.
fn gutter_divider(buffer: &Buffer, row: u16, from: u16) -> Option<u16> {
    let rule = |column: u16| matches!(symbol(buffer, column, row), "│" | "|");
    let stem = from.checked_sub(3)?;
    if !rule(stem) || symbol(buffer, stem + 1, row) != " " {
        return None;
    }
    let gutter = |column: &u16| {
        let cell = symbol(buffer, *column, row);
        matches!(cell, " " | "+" | "-") || cell.bytes().all(|byte| byte.is_ascii_digit())
    };
    let end = (from..buffer.area.right()).find(|column| !gutter(column))?;
    rule(end).then_some(end)
}

/// Whether a cell's symbol belongs to a word, a file path or a URL: anything but a blank, a
/// bracket, a quote or a frame line.
fn word_cell(symbol: &str) -> bool {
    let Some(c) = symbol.chars().next() else {
        return false;
    };
    !(c.is_whitespace()
        || matches!(
            c,
            '(' | ')' | '[' | ']' | '{' | '}' | '<' | '>' | '"' | '\'' | '`' | '│' | '─' | '|'
        ))
}

/// The word, file path or URL under a cell, as the selection a double-click makes, with the
/// punctuation that ends a sentence dropped from its end. Absent on a blank.
pub fn word_at(buffer: &Buffer, region: Rect, column: u16, row: u16) -> Option<Selection> {
    let (left, mut right) = run_at(buffer, region, column, row)?;
    while right > left
        && matches!(
            symbol(buffer, right, row),
            "." | "," | ";" | ":" | "!" | "?"
        )
    {
        right -= 1;
    }
    Some(Selection {
        anchor: (left, row),
        head: (right, row),
        region,
    })
}

/// The first and the last column of the unbroken run of word cells under a cell, absent on a blank.
fn run_at(buffer: &Buffer, region: Rect, column: u16, row: u16) -> Option<(u16, u16)> {
    let in_word = |column: u16| in_word(buffer, region, column, row);
    if !region.contains(Position::new(column, row)) || !in_word(column) {
        return None;
    }
    let mut left = column;
    while left > region.x && in_word(left - 1) {
        left -= 1;
    }
    let mut right = column;
    while right + 1 < region.right() && in_word(right + 1) {
        right += 1;
    }
    Some((left, right))
}

/// Whether a cell belongs to a word. The blank cell after a wide character is the character's own
/// second cell, so it reads as the character does rather than as a break.
fn in_word(buffer: &Buffer, region: Rect, column: u16, row: u16) -> bool {
    if column > region.x {
        let left = symbol(buffer, column - 1, row);
        if UnicodeWidthStr::width(left) > 1 {
            return word_cell(left);
        }
    }
    word_cell(symbol(buffer, column, row))
}

/// The text of the cells from `left` to `right` on one row.
fn cells(buffer: &Buffer, region: Rect, row: u16, left: u16, right: u16) -> String {
    Selection {
        anchor: (left, row),
        head: (right, row),
        region,
    }
    .text(buffer)
}

/// The first drawn cell of a row at or after `from`, and the last drawn cell of the row.
fn drawn_ends(buffer: &Buffer, region: Rect, row: u16, from: u16) -> Option<(u16, u16)> {
    let drawn = |column: &u16| !symbol(buffer, *column, row).trim().is_empty();
    let first = (from.max(region.x)..region.right()).find(drawn)?;
    let last = (region.x..region.right()).rev().find(drawn)?;
    Some((first, last))
}

/// The drawn text of one row, as the selection a triple-click makes. Absent on a blank row.
pub fn line_at(buffer: &Buffer, region: Rect, row: u16) -> Option<Selection> {
    if row < region.y || row >= region.bottom() {
        return None;
    }
    let drawn = |column: u16| !symbol(buffer, column, row).trim().is_empty();
    let left = (region.x..region.right()).find(|column| drawn(*column))?;
    let right = (region.x..region.right())
        .rev()
        .find(|column| drawn(*column))?;
    Some(Selection {
        anchor: (left, row),
        head: (right, row),
        region,
    })
}

/// The `http` or `https` link under a cell, absent on any other word.
///
/// A link may follow text with no space between them, as Chinese and Japanese text writes it, so
/// the link starts at the last `http://` or `https://` that begins at or before the clicked cell,
/// and a click on the text before it opens nothing.
///
/// A link the wrap cut over two or more rows is read whole from either part: the run carries on
/// into a row that `rows` says continues the one above it with a cut word, as long as the run
/// reaches the end of the row it is on and the start of the row it carries into.
pub fn url_at(
    buffer: &Buffer,
    region: Rect,
    column: u16,
    row: u16,
    rows: &dyn Fn(u16) -> Row,
) -> Option<String> {
    let (left, right) = run_at(buffer, region, column, row)?;
    let mut text = cells(buffer, region, row, left, right);
    // The bytes of the run up to the end of the clicked cell, moved on as rows are put in front.
    let mut clicked = cells(buffer, region, row, left, column).len();
    let (mut top, mut start) = (row, left);
    while let Row::Text {
        from,
        join: Join::Cut,
    } = rows(top)
    {
        if top <= region.y
            || drawn_ends(buffer, region, top, from).map(|ends| ends.0) != Some(start)
        {
            break;
        }
        let above = top - 1;
        let Some((_, end)) = drawn_ends(buffer, region, above, region.x) else {
            break;
        };
        let Some((head, tail)) = run_at(buffer, region, end, above) else {
            break;
        };
        let before = cells(buffer, region, above, head, tail);
        clicked += before.len();
        text.insert_str(0, &before);
        (top, start) = (above, head);
    }
    let (mut bottom, mut end) = (row, right);
    while bottom + 1 < region.bottom() {
        let below = bottom + 1;
        let Row::Text {
            from,
            join: Join::Cut,
        } = rows(below)
        else {
            break;
        };
        if drawn_ends(buffer, region, bottom, region.x).map(|ends| ends.1) != Some(end) {
            break;
        }
        let Some((first, _)) = drawn_ends(buffer, region, below, from) else {
            break;
        };
        let Some((head, tail)) = run_at(buffer, region, first, below) else {
            break;
        };
        if head != first {
            break;
        }
        text.push_str(&cells(buffer, region, below, head, tail));
        (bottom, end) = (below, tail);
    }
    let begins = ["https://", "http://"]
        .iter()
        .flat_map(|scheme| text.match_indices(scheme).map(|(at, _)| at))
        .filter(|at| *at < clicked)
        .max()?;
    let text = text[begins..]
        .trim_end_matches(['.', ',', ';', ':', '!', '?'])
        .to_string();
    Some(text)
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    fn buffer(rows: &[&str]) -> Buffer {
        let width = rows
            .iter()
            .map(|row| row.chars().count())
            .max()
            .unwrap_or(1) as u16;
        let mut buffer = Buffer::empty(Rect::new(0, 0, width, rows.len() as u16));
        for (y, row) in rows.iter().enumerate() {
            buffer.set_string(0, y as u16, row, ratatui::style::Style::new());
        }
        buffer
    }

    #[test]
    fn tx_26_a_selection_reads_its_cells_in_reading_order() {
        let drawn = buffer(&["one two   ", "three four"]);
        let region = Rect::new(0, 0, 10, 2);
        let backwards = Selection {
            anchor: (4, 1),
            head: (4, 0),
            region,
        };
        assert_eq!(backwards.text(&drawn), "two\nthree");
        let word = word_at(&drawn, region, 1, 0).expect("a word under the cell");
        assert_eq!(word.text(&drawn), "one");
        assert_eq!(word_at(&drawn, region, 3, 0), None);
        let line = line_at(&drawn, region, 1).expect("a drawn row");
        assert_eq!(line.text(&drawn), "three four");
    }

    #[test]
    fn tx_26_a_double_click_takes_a_path_or_a_url_whole() {
        let drawn = buffer(&["see src/app.rs, then (https://example.com/a?b=1)."]);
        let region = Rect::new(0, 0, 50, 1);
        let path = word_at(&drawn, region, 6, 0).expect("a path");
        assert_eq!(path.text(&drawn), "src/app.rs");
        let url = word_at(&drawn, region, 25, 0).expect("a url");
        assert_eq!(url.text(&drawn), "https://example.com/a?b=1");
        let plain = |_: u16| Row::Drawn;
        assert_eq!(
            url_at(&drawn, region, 25, 0, &plain).as_deref(),
            Some("https://example.com/a?b=1")
        );
        assert_eq!(url_at(&drawn, region, 6, 0, &plain), None);
    }

    /// A link glued to CJK text with no space before it opens from any of its own cells, and a
    /// click on the text before it opens nothing.
    #[test]
    fn tx_26_a_link_glued_to_wide_text_opens_from_its_own_cells() {
        let plain = |_: u16| Row::Drawn;
        let region = Rect::new(0, 0, 50, 1);
        for (text, prefix) in [
            ("请看https://example.com/x/y", 4u16),
            ("链接：https://example.com/x/y", 6),
        ] {
            let mut drawn = Buffer::empty(region);
            drawn.set_string(0, 0, text, ratatui::style::Style::new());
            for column in [prefix, prefix + 10, prefix + 22] {
                assert_eq!(
                    url_at(&drawn, region, column, 0, &plain).as_deref(),
                    Some("https://example.com/x/y"),
                    "{text:?} at column {column}"
                );
            }
            assert_eq!(url_at(&drawn, region, 0, 0, &plain), None, "{text:?}");
        }
    }

    /// A wide character's blank second cell is part of the character, so a double-click takes a
    /// word or a path of wide text whole and a copy of it adds no blank.
    #[test]
    fn tx_26_a_word_of_wide_text_is_taken_whole() {
        let mut drawn = Buffer::empty(Rect::new(0, 0, 40, 1));
        drawn.set_string(
            0,
            0,
            "中文字符 and path/中文.md.",
            ratatui::style::Style::new(),
        );
        let region = Rect::new(0, 0, 40, 1);
        let word = word_at(&drawn, region, 0, 0).expect("a wide word");
        assert_eq!(word.text(&drawn), "中文字符");
        let word = word_at(&drawn, region, 5, 0).expect("a wide word from its second cell");
        assert_eq!(word.text(&drawn), "中文字符");
        let path = word_at(&drawn, region, 15, 0).expect("a path");
        assert_eq!(path.text(&drawn), "path/中文.md");
        let all = Selection {
            anchor: (0, 0),
            head: (39, 0),
            region,
        };
        assert_eq!(all.text(&drawn), "中文字符 and path/中文.md.");
    }

    use crate::keys::Key;
    use crate::model::{KeptTree, Message, Role, RunDetail, RunExit, StatusRow};
    use crate::state::{Effect, Health, Msg, RunRead, Size};
    use crate::update::update;

    /// The widths a copy is checked at, from the narrowest frame to a wide one.
    const WIDTHS: [u16; 9] = [24, 30, 40, 48, 59, 60, 72, 80, 120];

    /// Drags from one cell to another as the pointer does, with a press that acts on nothing until
    /// the button comes up, and returns what the release copies.
    fn dragged(state: &mut State, from: (u16, u16), to: (u16, u16)) -> String {
        update(
            state,
            Msg::Press {
                column: from.0,
                row: from.1,
            },
        );
        update(
            state,
            Msg::Drag {
                column: to.0,
                row: to.1,
            },
        );
        match &update(state, Msg::Release { column: 0, row: 0 })[..] {
            [Effect::Copy { text }] => text.clone(),
            other => panic!("no copy: {other:?}"),
        }
    }

    /// The copy of one whole reply, dragged over all of its drawn rows.
    fn copied_reply(source: &str, cols: u16) -> String {
        copied_message(Role::Bot, source, cols)
    }

    /// The copy of one whole message of either side.
    fn copied_message(role: Role, source: &str, cols: u16) -> String {
        let mut state = State {
            size: Size { cols, rows: 200 },
            mouse: true,
            ..State::default()
        };
        state.chat_view.bot = Some(crate::ids::BotId("a".to_string()));
        state.chat.last_ok_at = Some(0);
        state.chat.rows.messages = vec![Message {
            bot_id: "a".to_string(),
            role,
            text: source.to_string(),
            ..Message::default()
        }];
        let body = crate::layout::frame::body_rect(&state);
        let rows: Vec<(u16, u16)> = crate::screens::bot_page::transcript_rows(&state, body)
            .into_iter()
            .filter_map(|(y, kind)| kind.map(|(from, _)| (from, y)))
            .collect();
        let first = *rows.first().expect("the reply is drawn");
        let last = rows.last().expect("the reply is drawn").1;
        // A conversation draws to the last column, with no side margin the old page kept.
        let right = body.right().saturating_sub(1);
        dragged(&mut state, first, (right, last))
    }

    /// Drags over every row a sheet draws under its title.
    fn copied_sheet(state: &mut State) -> String {
        let body = crate::layout::frame::body_rect(state);
        let panel = crate::layout::palette::health(state, body).panel;
        let to = (state.size.cols - 2, state.size.rows - 4);
        // The first column holds only the pick mark and lies outside the text a drag selects.
        dragged(state, (panel.x + 1, panel.y + 2), to)
    }

    /// A code line the pane wraps keeps every blank that stands at a break.
    #[test]
    fn a_wrapped_code_line_keeps_the_spaces_at_its_breaks() {
        for code in [
            "cargo test --locked --manifest-path app/Cargo.toml -- --nocapture",
            "let a  =   b + c  + d +     e + f + g + h  + i + j + k +  l + m + n + o + p;",
            "x                                                            = 1",
            "                                                  deep",
            "fn a() {\n\n\n    let total = first  +  second + third + fourth  + fifth;\n\n}",
        ] {
            for cols in WIDTHS {
                let copied = copied_reply(&format!("```\n{code}\n```"), cols);
                assert_eq!(copied.trim_end(), code, "at {cols} columns");
            }
        }
    }

    /// A quote the pane wraps draws a bar on every row, and its copy keeps none inside the text.
    #[test]
    fn a_wrapped_quote_keeps_no_bar_inside_the_copied_text() {
        let words = "quoted words that wrap as well when the pane is narrow and narrower still, \
                     with https://example.com/a/very/long/path/that/is/cut/index.html at the end";
        for (marks, bars) in [("> ", 1), ("> > ", 2)] {
            for cols in WIDTHS {
                let copied = copied_reply(&format!("{marks}{words}"), cols);
                assert_eq!(
                    copied.matches('\u{258e}').count(),
                    bars,
                    "at {cols} columns: {copied:?}"
                );
                assert!(copied.ends_with(words), "at {cols} columns: {copied:?}");
            }
        }
    }

    /// A word that fills its line leaves the blank after it at the start of the next row, and a
    /// copy keeps that blank.
    #[test]
    fn a_word_that_fills_its_line_keeps_the_blank_after_it() {
        for length in 10..=40 {
            let text = format!("{} tail", "x".repeat(length));
            for role in [Role::Bot, Role::Human] {
                let copied = copied_message(role.clone(), &text, 30);
                assert_eq!(copied, text, "{role:?}");
            }
            let mut state = State {
                size: Size {
                    cols: 30,
                    rows: 200,
                },
                mouse: true,
                health: Some(Health {
                    run: Some(RunRead {
                        run_id: "a".to_string(),
                        detail: Some(RunDetail {
                            answer: Some(text.clone()),
                            ..RunDetail::default()
                        }),
                        error: None,
                    }),
                    ..Health::default()
                }),
                ..State::default()
            };
            let copied = copied_sheet(&mut state);
            assert!(copied.contains(&text), "{length}:\n{copied}");
        }
    }

    /// Two or more blanks at a break are all kept, wherever on them the wrap fell.
    #[test]
    fn a_wrapped_value_keeps_every_blank_at_a_break() {
        for length in 1..=40 {
            let text = format!("{}   tail  ab  cd  efghij  end", "x".repeat(length));
            let copied = copied_message(Role::Human, &text, 30);
            assert_eq!(copied, text, "{length}");
            let mut state = State {
                size: Size {
                    cols: 30,
                    rows: 200,
                },
                mouse: true,
                health: Some(Health {
                    run: Some(RunRead {
                        run_id: "a".to_string(),
                        detail: Some(RunDetail {
                            answer: Some(text.clone()),
                            ..RunDetail::default()
                        }),
                        error: None,
                    }),
                    ..Health::default()
                }),
                ..State::default()
            };
            let copied = copied_sheet(&mut state);
            assert!(copied.contains(&text), "{length}:\n{copied}");
        }
    }

    /// A value of run detail that wraps is copied as the value, with no break or indent inside.
    #[test]
    fn a_long_value_of_run_detail_is_copied_whole() {
        let folder = "/Users/ada/state/system-skilled-bots/runs/github.com_2facme_2fweb-platform/nightly-dependency-audit/20261222T020004Z-5e1a8b39";
        let answer = "Drafted the release notes and committed them. The push was rejected because main moved.";
        let why = "the remote branch moved while the run worked on it, under /Users/ada/code/web-platform/.worktrees/bots/nightly";
        let detail = RunDetail {
            run_id: "20261222T020004Z-5e1a8b39".to_string(),
            source: "schedule".to_string(),
            exit: RunExit {
                reason: "a-reason-code-nobody-has-written-words-for-yet".to_string(),
                class: Some("environment".to_string()),
                detail: Some(why.to_string()),
                refusal: None,
            },
            answer: Some(answer.to_string()),
            worktree: Some(KeptTree {
                path: "/Users/ada/code/web-platform/.worktrees/bots/nightly".to_string(),
                branch: Some("bots/nightly-dependency-audit-5e1a8b39-notes".to_string()),
                kept_reason: None,
                diff_stat: None,
            }),
            run_folder: folder.to_string(),
            ..RunDetail::default()
        };
        for cols in WIDTHS {
            let mut state = State {
                size: Size { cols, rows: 200 },
                mouse: true,
                health: Some(Health {
                    run: Some(RunRead {
                        run_id: detail.run_id.clone(),
                        detail: Some(detail.clone()),
                        error: None,
                    }),
                    ..Health::default()
                }),
                ..State::default()
            };
            let copied = copied_sheet(&mut state);
            for value in [folder, answer, why] {
                assert!(
                    copied.contains(value),
                    "at {cols} columns, lost {value:?} in:\n{copied}"
                );
            }
        }
    }

    /// The command the health sheet offers to copy comes back as one line.
    #[test]
    fn a_wrapped_fix_command_is_copied_whole() {
        let fix = "bots schedule install nightly-dependency-audit-for-the-web-platform --repository /Users/ada/code/web-platform";
        for cols in WIDTHS {
            let mut state = State {
                size: Size { cols, rows: 200 },
                mouse: true,
                ..State::default()
            };
            state.status.last_ok_at = Some(0);
            state.status.rows.rows = vec![StatusRow {
                kind: "bot".to_string(),
                bot_id: "a".to_string(),
                state: "needs-reinstall".to_string(),
                fix: Some(fix.to_string()),
                ..StatusRow::default()
            }];
            state.zone = crate::state::Zone::Pane;
            update(&mut state, Msg::Key(Key::Alt('e')));
            let copied = copied_sheet(&mut state);
            assert!(
                copied.contains(fix),
                "at {cols} columns, lost the command in:\n{copied}"
            );
        }
    }

    /// A reply keeps every blank at a break as well, in a paragraph and in a list item.
    #[test]
    fn a_wrapped_reply_keeps_every_blank_at_a_break() {
        let words = "words here  and   there with    gaps  that  fall at   breaks of  the pane";
        for cols in WIDTHS {
            assert_eq!(copied_reply(words, cols), words, "at {cols} columns");
            let copied = copied_reply(&format!("- {words}"), cols);
            assert!(copied.ends_with(words), "at {cols} columns: {copied:?}");
        }
    }

    /// A blank that is no plain space is a character of the text, so a copy keeps it at a break.
    #[test]
    fn a_wrapped_line_keeps_a_wide_blank_at_a_break() {
        for length in 1..=14 {
            let text = format!("{}\u{3000}\u{6587}\u{5b57}", "\u{4e2d}".repeat(length));
            for role in [Role::Bot, Role::Human] {
                assert_eq!(copied_message(role, &text, 24), text, "{length}");
            }
        }
    }

    /// A sheet scrolled into a wrapped value shows a carried-on row right under its rule, and a
    /// copy that takes both keeps them on lines of their own.
    #[test]
    fn a_scrolled_value_does_not_join_the_rule_above_it() {
        let answer = "words ".repeat(80);
        let mut state = State {
            size: Size { cols: 30, rows: 16 },
            mouse: true,
            health: Some(Health {
                run: Some(RunRead {
                    run_id: "a".to_string(),
                    detail: Some(RunDetail {
                        answer: Some(answer.trim_end().to_string()),
                        ..RunDetail::default()
                    }),
                    error: None,
                }),
                ..Health::default()
            }),
            ..State::default()
        };
        let body = crate::layout::frame::body_rect(&state);
        let placed = crate::layout::palette::health(&state, body);
        // The second row the wrap carried on, so the rows above it are off the screen.
        let scroll = placed.joins[1].0;
        assert!(scroll < placed.rows.len() - placed.room);
        if let Some(open) = state.health.as_mut() {
            open.scroll = scroll;
        }
        let from = (placed.panel.x, placed.panel.y + 1);
        let copied = dragged(&mut state, from, (28, from.1 + 4));
        assert!(
            copied.lines().any(|line| line.starts_with("words words")),
            "{copied}"
        );
    }

    /// A drag that starts and ends inside a wrapped quote copies the words between its two ends, and
    /// a drag upward copies the same.
    #[test]
    fn a_part_of_a_wrapped_quote_copies_alike_in_both_directions() {
        let mut state = State {
            size: Size { cols: 24, rows: 60 },
            mouse: true,
            ..State::default()
        };
        state.chat_view.bot = Some(crate::ids::BotId("a".to_string()));
        state.chat.last_ok_at = Some(0);
        state.chat.rows.messages = vec![Message {
            bot_id: "a".to_string(),
            role: Role::Bot,
            text: "> one alpha two  three four five six seven omega nine".to_string(),
            ..Message::default()
        }];
        let drawn = frame(&state);
        let cell = |letter: &str| {
            (0..60)
                .flat_map(|y| (0..24).map(move |x| (x, y)))
                .find(|&(x, y)| symbol(&drawn, x, y) == letter)
                .expect("the letter is drawn")
        };
        // Each letter stands in one word of the quote only.
        let (from, to) = (cell("p"), cell("g"));
        assert!(from.1 < to.1);
        let want = "pha two  three four five six seven omeg";
        assert_eq!(dragged(&mut state, from, to), want);
        assert_eq!(dragged(&mut state, to, from), want);
    }

    /// A copy of a changed line keeps its number, sign and code and leaves the gutter's rule out.
    #[test]
    fn a_copy_of_a_changed_line_leaves_out_the_gutter_divider() {
        for (row, copy) in [
            ("  │ ▌ 6+ │  a │ b", " 6+  a │ b"),
            ("  |   7  |  a", " 7   a"),
            ("    │ 6 │ quoted", "6 │ quoted"),
        ] {
            let buffer = buffer(&[row]);
            let selection = Selection {
                anchor: (0, 0),
                head: (19, 0),
                region: Rect::new(0, 0, 20, 1),
            };
            let from = if row.contains("quoted") { 6 } else { 5 };
            let text = selection.text_in(&buffer, &|_| Row::Text {
                from,
                join: Join::Line,
            });
            assert_eq!(text, copy, "{row}");
        }
    }
}
