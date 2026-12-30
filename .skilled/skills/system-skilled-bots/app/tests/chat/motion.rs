// ───────────────────────────────────────────────────────────────────
// MODULE: Motion Tests
// ───────────────────────────────────────────────────────────────────

//! The conversation page while a run works: between two instants only the star of the working
//! line, the dot of the running step and the digits of a clock or an elapsed time may move, and
//! no cell may move out of place, such as a row that shifts by one. The elapsed words of the run
//! (`(45s)`, `41s`) count as its clock, so their digits may move with it; every other word,
//! count and style stands still.

use ratatui::backend::TestBackend;
use ratatui::style::{Color, Modifier};
use ratatui::Terminal;
use serde_json::{json, Value};

use bots_tui::components::status_mark::marker;
use bots_tui::keys::Key;
use bots_tui::model::{parse_utc, RunEntry, RunState, TimelineEntry, TimelinePayload};
use bots_tui::screens;
use bots_tui::state::{Msg, State};
use bots_tui::style::look::Look;
use bots_tui::style::Theme;
use bots_tui::update::update;
use bots_tui::Options;

use super::support::{base, hello, land_chat, land_show, no_question};

/// The instant the frames are drawn at. It stands 200 ms into its second and 200 ms into its
/// spinner step (250 ms), so an instant 100 ms later falls one spinner step on inside the same
/// second.
const DRAWN_AT: &str = "2026-11-25T21:14:04.200Z";

/// The later instant of the longer pair: a second on, so a clock digit moves, and one spinner step
/// more, because the star comes round to the same frame in exactly one second.
const LATER_MS: i64 = 1_250;

/// The run every frame shows.
const RUN: &str = "20261125T211319Z-1a2b3c4d";

/// The instant the run began: 45 seconds before the drawn instant, so the working line reads
/// `Working… (45s)` and one second on reads `Working… (46s)`, both the same width.
const BEGAN_AT: &str = "2026-11-25T21:13:19.200Z";

/// The drawn instant in milliseconds.
fn drawn_at() -> i64 {
    parse_utc(DRAWN_AT).expect("the drawn instant parses")
}

/// One cell of a drawn frame: its symbol and its style, so a case compares both.
#[derive(Clone, Debug, PartialEq)]
struct Cell {
    symbol: String,
    fg: Color,
    bg: Color,
    modifier: Modifier,
}

/// A drawn frame, row by row.
type Frame = Vec<Vec<Cell>>;

/// What a cell that differs between two instants may be.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Move {
    /// The star of the working line, stepping through the spinner frames.
    Star,
    /// The dot of the running step.
    Dot,
    /// A digit of a clock or of an elapsed time.
    Clock,
}

/// The look the frames draw with, so the moving marks are named exactly as they draw.
fn look() -> Look {
    Theme::new(&Options::default()).look()
}

/// Every glyph the star of the working line can draw, so a cell that steps through them is the star.
fn spinner_frames() -> Vec<String> {
    let look = look();
    (0..64)
        .map(|step| look.star_spinner(step * 250).to_string())
        .collect()
}

/// The mark a running step draws, so a cell that changes it is the dot of the running step.
fn working_dot() -> String {
    marker(&RunState::Working, &look()).to_string()
}

/// Draws the whole shell at one size and returns every cell with its symbol and its style.
fn draw(state: &State, cols: u16, rows: u16) -> Frame {
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| screens::draw(frame, state, &Options::default()))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer();
    (0..rows)
        .map(|y| {
            (0..cols)
                .map(|x| {
                    let cell = &buffer[(x, y)];
                    Cell {
                        symbol: cell.symbol().to_string(),
                        fg: cell.fg,
                        bg: cell.bg,
                        modifier: cell.modifier,
                    }
                })
                .collect()
        })
        .collect()
}

/// Whether the cell at `x` of `row` draws a digit of a clock or of an elapsed time: a digit run
/// that touches a colon (`21:14`), that is followed by its unit (`45s`, `41s`, `1m`, `2h`), or
/// that stands as the seconds after a minute (`1m 05s`). A digit anywhere else, such as a step
/// count or a line count, is not a clock and may not move.
fn clock_or_elapsed_digit(row: &[Cell], x: usize) -> bool {
    let symbol = |at: usize| row.get(at).map_or("", |cell| cell.symbol.as_str());
    let digit = |at: usize| {
        let symbol = symbol(at);
        symbol.chars().count() == 1 && symbol.chars().next().is_some_and(|c| c.is_ascii_digit())
    };
    if !digit(x) {
        return false;
    }
    let mut start = x;
    while start > 0 && digit(start - 1) {
        start -= 1;
    }
    let mut end = x + 1;
    while end < row.len() && digit(end) {
        end += 1;
    }
    let after = symbol(end);
    let before = if start > 0 { symbol(start - 1) } else { "" };
    // A clock: the digit run touches the colon on either side.
    if after == ":" || before == ":" {
        return true;
    }
    // An elapsed time: the run is followed by its unit.
    if matches!(after, "s" | "m" | "h") {
        return true;
    }
    // The seconds of a minutes-and-seconds label: the run follows `m `.
    before == " " && start >= 2 && symbol(start - 2) == "m"
}

/// What a differing cell is, or `None` when it may not move at all. The star and the dot are
/// named by their glyphs in both frames; a clock digit must sit in a clock or an elapsed time in
/// both frames, so a digit that slid out of its word is caught.
fn classify(
    a: &Cell,
    b: &Cell,
    row_a: &[Cell],
    row_b: &[Cell],
    x: usize,
    frames: &[String],
    dot: &str,
) -> Option<Move> {
    if frames.contains(&a.symbol) && frames.contains(&b.symbol) {
        return Some(Move::Star);
    }
    if a.symbol == dot && b.symbol == dot {
        return Some(Move::Dot);
    }
    if clock_or_elapsed_digit(row_a, x) && clock_or_elapsed_digit(row_b, x) {
        return Some(Move::Clock);
    }
    None
}

/// Every cell that differs between two frames, with its row, its column and the move it makes,
/// `None` when the cell may not move. A row that shifted by one shows here as many cells whose
/// words changed, each named with its row and column.
fn compare(
    before: &Frame,
    after: &Frame,
    frames: &[String],
    dot: &str,
) -> Vec<(usize, usize, Option<Move>)> {
    let mut diffs = Vec::new();
    for (y, (row_before, row_after)) in before.iter().zip(after.iter()).enumerate() {
        for (x, (a, b)) in row_before.iter().zip(row_after.iter()).enumerate() {
            if a == b {
                continue;
            }
            diffs.push((y, x, classify(a, b, row_before, row_after, x, frames, dot)));
        }
    }
    diffs
}

/// The differing cells that may not move, each named with its row, its column and the row it
/// stands on, so a fault reads where it is.
fn out_of_place(
    before: &Frame,
    after: &Frame,
    diffs: &[(usize, usize, Option<Move>)],
) -> Vec<String> {
    diffs
        .iter()
        .filter(|diff| diff.2.is_none())
        .map(|(y, x, _)| {
            let text: String = before[*y].iter().map(|cell| cell.symbol.as_str()).collect();
            format!(
                "row {y} column {x}: {:?} became {:?}, on the row {text:?}",
                before[*y][*x].symbol, after[*y][*x].symbol
            )
        })
        .collect()
}

/// The records of the run at work, oldest first: the run's own record, a thought, two finished
/// steps and the command still running. The running command began 41 seconds before the drawn
/// instant, so its fact reads `41s` and one second on reads `42s`, both the same width.
fn records() -> Vec<Value> {
    vec![
        json!({"at": BEGAN_AT, "type": "run", "runId": RUN, "runtime": "cli-codex",
            "source": "a sample",
            "shares": {"thinking": "summary", "toolStart": true, "diff": "patch", "cost": "end"}}),
        json!({"at": "2026-11-25T21:13:20.200Z", "type": "thinking", "id": "thought",
            "form": "summary", "ms": 12_000,
            "text": "**Looking at the address form**\n\nThe address form has no error state yet."}),
        json!({"at": "2026-11-25T21:13:21.200Z", "type": "tool", "id": "read", "kind": "read",
            "state": "ok", "title": "src/checkout/address-form.tsx", "output": "one line"}),
        json!({"at": "2026-11-25T21:13:22.200Z", "type": "tool", "id": "tests", "kind": "command",
            "state": "ok", "title": "npm test", "exit": 0, "ms": 8_200,
            "output": "31 tests passed"}),
        json!({"at": "2026-11-25T21:13:23.200Z", "type": "tool", "id": "build", "kind": "command",
            "state": "running", "title": "npm run build"}),
    ]
}

/// Lands records from the follow that is out, numbered after the last one read.
fn land_steps(state: &mut State, records: Vec<Value>) {
    let from = state.steps.last_seq + 1;
    let records = (from..)
        .zip(records)
        .map(|(seq, mut record)| {
            record["v"] = 1.into();
            record["seq"] = seq.into();
            serde_json::from_value(record).expect("a step record")
        })
        .collect();
    let id = state.steps.reader_id;
    update(
        state,
        Msg::Steps {
            id,
            records,
            unread: 0,
        },
    );
}

/// A conversation page at one size with a run at work: a send out since the run began, a line
/// queued behind it, and the run's steps read — a thought, two finished steps and one running
/// command. The clock stands where the send left it; a case moves it to draw another instant.
fn page_at(cols: u16, rows: u16) -> State {
    let began = parse_utc(BEGAN_AT).expect("the run's start parses");
    let mut state = base(cols, rows);
    no_question(&mut state);
    land_chat(&mut state, "chat-transcript.json");
    // The send goes out at the run's start, so the page reads the run as the send's own.
    state.now = began;
    update(&mut state, Msg::Key(Key::Enter));
    for c in "hi".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert_eq!(effects.len(), 1, "the send goes out: {effects:?}");
    // A line typed while the send is out queues behind it.
    for c in "next one".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    update(&mut state, Msg::Key(Key::Enter));
    assert!(
        state.chat_view.queued.is_some(),
        "the line queues behind the send"
    );
    // The page read names the run as working, which starts the follow of its steps.
    land_show(
        &mut state,
        Ok(TimelinePayload {
            bot_id: hello().0,
            entries: vec![TimelineEntry::Run(RunEntry {
                at: BEGAN_AT.to_string(),
                run_id: Some(RUN.to_string()),
                state: "working".to_string(),
                ..RunEntry::default()
            })],
            ..TimelinePayload::default()
        }),
    );
    land_steps(&mut state, records());
    assert_eq!(
        state.steps.run_id.as_deref(),
        Some(RUN),
        "the steps held are the run's own"
    );
    assert!(!state.steps.steps.is_empty(), "the run's steps are read");
    state
}

/// Only the star of the working line, the dot of the running step and the digits of a clock or an
/// elapsed time move on the conversation page while a run works. Two draws of the same state
/// `LATER_MS` apart differ in the star (the mark steps five frames on), in the elapsed words of the
/// working line (`45s` becomes `46s`) and in the running command's fact (`41s`
/// becomes `42s`), and in nothing else: no row shifts, no word changes, no style moves. The
/// elapsed words count as the run's clock, so their digits are allowed to move with it.
#[test]
fn only_the_star_the_dot_and_the_clock_move() {
    let frames = spinner_frames();
    let dot = working_dot();
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16)] {
        let at = format!("{cols}x{rows}");
        let mut state = page_at(cols, rows);
        state.now = drawn_at();
        let before = draw(&state, cols, rows);
        // The fixture stands on the page: the working line and the queued line both draw.
        let text: String = before
            .iter()
            .flat_map(|row| row.iter().map(|cell| cell.symbol.as_str()))
            .collect();
        assert!(
            text.contains("Working… (45s · "),
            "{at}: no working line: {text:?}"
        );
        assert!(
            text.contains("Queued: next one"),
            "{at}: no queued line: {text:?}"
        );

        state.now += LATER_MS;
        let after = draw(&state, cols, rows);

        let diffs = compare(&before, &after, &frames, &dot);
        let wrong = out_of_place(&before, &after, &diffs);
        assert!(
            wrong.is_empty(),
            "{at}: cells moved that are not the star, the dot or a clock:\n{}",
            wrong.join("\n")
        );
        // The comparison saw the motion it exists to allow: the star stepped and a clock digit
        // moved, so the frame pair was not merely identical.
        assert!(
            diffs.iter().any(|diff| diff.2 == Some(Move::Star)),
            "{at}: the star did not step in a second"
        );
        assert!(
            diffs.iter().any(|diff| diff.2 == Some(Move::Clock)),
            "{at}: no clock digit moved in a second"
        );
    }
}

/// Between two instants 100 ms apart the clock does not change: the elapsed words and facts count
/// whole seconds and read the same, so no clock digit moves. The star steps one spinner frame on,
/// and every differing cell is one of the moves allowed — nothing moves out of place.
#[test]
fn nothing_moves_out_of_place_between_two_ticks() {
    let frames = spinner_frames();
    let dot = working_dot();
    for (cols, rows) in [(120u16, 40u16), (80u16, 24u16)] {
        let at = format!("{cols}x{rows}");
        let mut state = page_at(cols, rows);
        state.now = drawn_at();
        let before = draw(&state, cols, rows);
        state.now += 100;
        let after = draw(&state, cols, rows);

        let diffs = compare(&before, &after, &frames, &dot);
        let wrong = out_of_place(&before, &after, &diffs);
        assert!(
            wrong.is_empty(),
            "{at}: cells moved out of place in 100 ms:\n{}",
            wrong.join("\n")
        );
        // The clock counts whole seconds, so no digit of it moves in 100 ms.
        assert!(
            !diffs.iter().any(|diff| diff.2 == Some(Move::Clock)),
            "{at}: a clock digit moved in 100 ms"
        );
        // The star steps one frame on inside the same second.
        assert!(
            diffs.iter().any(|diff| diff.2 == Some(Move::Star)),
            "{at}: the star did not step in 100 ms"
        );
    }
}
