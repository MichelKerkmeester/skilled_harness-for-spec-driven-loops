// ───────────────────────────────────────────────────────────────────
// MODULE: First Run Page
// ───────────────────────────────────────────────────────────────────

//! The body the list panes draw while the repository holds no bot.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::clip_spans;
use crate::components::pane_frame::Body;
use crate::components::status_mark::{marker, state_color};
use crate::layout::pane::geometry;
use crate::model::RunState;
use crate::state::State;
use crate::style::look::Look;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The page's title, drawn on the body's first row in the weight the shell gives a heading.
const TITLE: &str = "Your AI teammate";

/// The sentence under the title, which says the lists hold nothing.
const NO_BOT: &str = "No bot in this repository yet.";

/// The one command that sets the repository up, which the page keeps at every height.
const SETUP: &str = "bots setup sets up this repository and its first bot.";

/// The sentence over the four preview lines, which says what the one screen will hold.
const PANEL_NOTE: &str = "The bots panel fills in once a bot is installed.";

/// The columns a part's name takes, so every part's words start in one column.
const PART_LABEL: usize = 12;

/// The four preview lines: a part of the screen, then what fills it.
const PARTS: [(&str, &str); 4] = [
    ("Bots", "Each bot and what it is doing, down the left."),
    ("Page", "The shown bot's story: its runs, asks and replies."),
    ("Card", "A question a bot waits on, answered in place."),
    ("Message", "Write to the shown bot under its page."),
];

/// The body rows from which the preview is drawn. A shorter body keeps the checks and the setup
/// command alone, because the words the reader acts on are worth more than a preview of parts
/// that hold nothing yet.
const PREVIEW_ROWS: u16 = 20;

/// The two columns a nested line is indented by, which hang a command under the check it closes.
const NEST: &str = "  ";

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// One check the page draws: its mark and words, with the command that closes it where one exists.
struct Check {
    /// What the check read, drawn beside its mark.
    name: &'static str,
    /// Where the check stands, drawn after its name.
    words: &'static str,
    /// The command that closes the check, hung under it with the nested glyph.
    next: Option<&'static str>,
    /// The run state the check's mark draws in, which says how far the check got.
    state: RunState,
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The three checks the page draws, the index one read at the state's own build time.
fn checks(state: &State) -> [Check; 3] {
    // A missing index is the one gap the reader can close before the first bot exists.
    let index = match state.status.rows.built_at {
        Some(_) => Check {
            name: "status index",
            words: "built",
            next: None,
            state: RunState::Done,
        },
        None => Check {
            name: "status index",
            words: "not built yet",
            next: Some("bots status --rebuild"),
            state: RunState::Scheduled,
        },
    };
    [
        Check {
            name: "bots CLI",
            words: "answered the status read",
            next: None,
            state: RunState::Done,
        },
        index,
        Check {
            name: "bot",
            words: "none installed",
            next: Some("/bots:create to write the first one"),
            state: RunState::Scheduled,
        },
    ]
}

/// The body the three list panes draw while no bot is installed, as plain lines from the top left:
/// what answered, what is still missing with the command that closes it and what each part of the screen holds.
pub fn first_run_body(state: &State, look: &Look, area: Rect) -> Body {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    // The page's blank title row draws no rule under it, so the text starts right under that row.
    let g = geometry(area, false);
    let title = look.role(|roles| roles.app_title);
    let row = look.role(|roles| roles.row);
    let quiet = look.role(|roles| roles.row_meta);
    let nested = look.glyph(|glyphs| glyphs.nested);
    let mut rows: Vec<Vec<Span<'static>>> = Vec::new();
    rows.push(vec![Span::styled(TITLE, title)]);
    rows.push(vec![Span::styled(NO_BOT, quiet)]);
    rows.push(Vec::new());
    for check in checks(state) {
        // The mark alone carries the state's colour, so a line says how far it got and the words
        // stay one weight.
        rows.push(vec![
            Span::styled(
                format!("{} ", marker(&check.state, look)),
                state_color(look, &check.state),
            ),
            Span::styled(format!("{} {}", check.name, check.words), row),
        ]);
        if let Some(next) = check.next {
            // A command goes on under its own first word, so it never reads as another check.
            let lead = format!("{NEST}{nested}{NEST}");
            let indent = " ".repeat(UnicodeWidthStr::width(lead.as_str()));
            let room = g.width.saturating_sub(indent.len()).max(1);
            for (at, line) in crate::text::wrap(next, room).into_iter().enumerate() {
                let lead = if at == 0 { &lead } else { &indent };
                rows.push(vec![Span::styled(format!("{lead}{line}"), quiet)]);
            }
        }
    }
    rows.push(Vec::new());
    for line in crate::text::wrap(SETUP, g.width.max(1)) {
        rows.push(vec![Span::styled(line, row)]);
    }
    if area.height >= PREVIEW_ROWS {
        rows.push(Vec::new());
        rows.push(vec![Span::styled(PANEL_NOTE, quiet)]);
        for (label, words) in PARTS {
            rows.push(vec![
                Span::styled(format!("{label:<width$}", width = PART_LABEL), row),
                Span::styled(words, quiet),
            ]);
        }
    }
    let lines = rows
        .into_iter()
        .map(|spans| clip_spans(spans, g.width, ellipsis))
        .collect();
    Body {
        // An empty title hands the caption's own row to the page's first line, so the page starts
        // where the body starts.
        title: Line::default(),
        lines,
    }
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::StatusPayload;
    use crate::state::Remote;
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    /// The instant a case names as the index's build time.
    const BUILT_AT: &str = "2026-11-25T21:13:52.000Z";

    /// The look a case draws with, at the 16-colour tier with no flag set.
    fn look() -> Look {
        Look::new(&SHEET, Tier::C16, false, false)
    }

    /// A state whose status read landed and names no bot, with the index in a case's own state.
    fn state(built_at: Option<&str>) -> State {
        State {
            status: Remote {
                rows: StatusPayload {
                    built_at: built_at.map(str::to_string),
                    ..StatusPayload::default()
                },
                last_ok_at: Some(0),
                ..Remote::default()
            },
            ..State::default()
        }
    }

    /// The cells one line draws, with its spans read in order.
    fn said(line: &Line<'static>) -> String {
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    /// The cells of a whole page, one string per line.
    fn drawn(body: &Body) -> Vec<String> {
        body.lines.iter().map(said).collect()
    }

    /// The page draws its title on the body's own first row and in one bold weight, because the
    /// words are the page's heading and not a pane caption above it.
    #[test]
    fn the_page_starts_at_the_first_row_with_its_title_bold() {
        let look = look();
        let body = first_run_body(&state(None), &look, Rect::new(0, 0, 80, 24));
        assert!(body.title.spans.is_empty(), "the page draws no caption");
        let rows = drawn(&body);
        assert_eq!(rows[0], "Your AI teammate");
        assert_eq!(body.lines[0].spans.len(), 1);
        assert_eq!(
            body.lines[0].spans[0].style,
            look.role(|roles| roles.app_title)
        );
        assert_eq!(rows[1], "No bot in this repository yet.");
        assert_eq!(
            body.lines[1].spans[0].style,
            look.role(|roles| roles.row_meta)
        );
        assert_eq!(rows[2], "");
    }

    /// Every check draws its own mark and its words on one line, the done mark where the check
    /// passed and the scheduled one where it has not, so a gap never reads as a failure.
    #[test]
    fn every_check_draws_its_mark_and_its_words() {
        let look = look();
        let body = first_run_body(&state(None), &look, Rect::new(0, 0, 80, 24));
        let rows = drawn(&body);
        let done = look.glyph(|glyphs| glyphs.done);
        let open = look.glyph(|glyphs| glyphs.scheduled);
        assert_eq!(rows[3], format!("{done} bots CLI answered the status read"));
        assert_eq!(rows[4], format!("{open} status index not built yet"));
        assert_eq!(rows[6], format!("{open} bot none installed"));
        assert_eq!(
            body.lines[3].spans[0].style,
            state_color(&look, &RunState::Done)
        );
        assert_eq!(
            body.lines[4].spans[0].style,
            state_color(&look, &RunState::Scheduled)
        );
        // A built index draws the done mark, because the check it names has passed.
        let built = first_run_body(&state(Some(BUILT_AT)), &look, Rect::new(0, 0, 80, 24));
        assert_eq!(drawn(&built)[4], format!("{done} status index built"));
    }

    /// A check with a next command hangs it two columns in under the check, with the nested glyph
    /// and one quiet weight, so the command reads as that check's own next step.
    #[test]
    fn a_check_with_a_command_hangs_it_underneath() {
        let look = look();
        let body = first_run_body(&state(None), &look, Rect::new(0, 0, 80, 24));
        let rows = drawn(&body);
        let nested = look.glyph(|glyphs| glyphs.nested);
        assert_eq!(rows[5], format!("  {nested}  bots status --rebuild"));
        assert_eq!(
            rows[7],
            format!("  {nested}  /bots:create to write the first one")
        );
        for line in [&body.lines[5], &body.lines[7]] {
            assert_eq!(line.spans.len(), 1);
            assert_eq!(line.spans[0].style, look.role(|roles| roles.row_meta));
        }
        // A built index has nothing left to close, so it draws no nested line under it.
        let open = look.glyph(|glyphs| glyphs.scheduled);
        let built = first_run_body(&state(Some(BUILT_AT)), &look, Rect::new(0, 0, 80, 24));
        let built_rows = drawn(&built);
        assert_eq!(built_rows[5], format!("{open} bot none installed"));
    }

    /// A body of twenty rows draws the preview lines under the setup command. A shorter body drops
    /// them and keeps the setup command, because that command is the one the reader acts on.
    #[test]
    fn a_tall_body_adds_the_preview_lines_and_a_short_one_drops_them() {
        let look = look();
        let tall = first_run_body(&state(None), &look, Rect::new(0, 0, 80, 20));
        let rows = drawn(&tall);
        assert_eq!(
            rows[9],
            "bots setup sets up this repository and its first bot."
        );
        assert_eq!(rows[11], "The bots panel fills in once a bot is installed.");
        assert_eq!(
            rows[12],
            "Bots        Each bot and what it is doing, down the left."
        );
        assert_eq!(
            rows[13],
            "Page        The shown bot's story: its runs, asks and replies."
        );
        assert_eq!(
            rows[14],
            "Card        A question a bot waits on, answered in place."
        );
        assert_eq!(
            rows[15],
            "Message     Write to the shown bot under its page."
        );
        assert_eq!(rows.len(), 16);
        // The padded label carries the part's own weight and its words stay quiet, so the four parts
        // read as one block under the sentence.
        assert_eq!(tall.lines[12].spans[0].style, look.role(|roles| roles.row));
        assert_eq!(
            tall.lines[12].spans[1].style,
            look.role(|roles| roles.row_meta)
        );

        let short = first_run_body(&state(None), &look, Rect::new(0, 0, 80, 19));
        let short_rows = drawn(&short);
        assert_eq!(
            short_rows[9],
            "bots setup sets up this repository and its first bot."
        );
        assert_eq!(short_rows.len(), 10);
        assert!(!short_rows.iter().any(|row| row.contains("panel fills in")));
    }

    /// A command the reader has to type is wrapped on a narrow frame, never cut, so every
    /// word of it can be read.
    #[test]
    fn a_first_run_command_is_never_cut() {
        let look = look();
        let body = first_run_body(&state(None), &look, Rect::new(0, 0, 22, 24));
        let rows = drawn(&body);
        assert!(rows.iter().all(|row| row.chars().count() <= 22), "{rows:?}");
        let flat = rows
            .iter()
            .flat_map(|row| row.split_whitespace())
            .collect::<Vec<_>>()
            .join(" ");
        for command in [
            "bots status --rebuild",
            "/bots:create to write the first one",
            SETUP,
        ] {
            assert!(flat.contains(command), "{command:?} in {rows:?}");
        }
    }
}
