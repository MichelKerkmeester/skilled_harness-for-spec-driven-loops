// ───────────────────────────────────────────────────────────────────
// MODULE: Live View Tests
// ───────────────────────────────────────────────────────────────────

//! The live view from its key to the drawn frame, and the follow child behind it.

mod common;

use std::path::Path;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use ratatui::backend::TestBackend;
use ratatui::style::Modifier;
use ratatui::Terminal;
use serde_json::json;

use bots_tui::app::App;
use bots_tui::cli::Program;
use bots_tui::ids::{BotId, ItemId};
use bots_tui::keys::Key;
use bots_tui::layout::live::areas;
use bots_tui::model::{RunDetail, RunEntry, StatusLastRun, TimelineEntry, TimelinePayload};
use bots_tui::state::{
    ChatMode, Effect, FollowEnd, Health, Msg, Payload, Read, ReaderState, RunRead, State, Zone,
    STEPS_KEPT,
};
use bots_tui::style::look::Tier;
use bots_tui::update::update;
use bots_tui::Options;

use common::fixture::{fixture, FIXTURE};
use common::live::{
    asking, at, between, between_among, build, edit, held, land_chat, land_end, land_page,
    land_question, land_steps, lint, long_thought, nothing_kept, page, page_of, press, quiet,
    reads, rows_of, rows_with, run_record, subagent, task, tests, thought, thought_over, unread,
    unshared, watching, working, BOT, NOW, RUN, SHOTS,
};

/// The bots of the drawings with the list beside the steps.
const LISTED: [&str; 5] = [BOT, "docs-sweep", "digest", "nightly-report", "archive"];

/// The bots of the drawings with the tabs over them.
const TABBED: [&str; 7] = [
    BOT,
    "docs-sweep",
    "digest",
    "release-notes",
    "archive",
    "changelog",
    "triage",
];

/// How long a test waits for the fake CLI before it calls the read lost.
const PATIENCE: Duration = Duration::from_secs(20);

/// The run whose steps the fake CLI prints.
const FOLLOWED: &str = "20261125T210204Z-5a6b7c8d";

/// How long a follow child may live once nobody wants it.
const GONE_WITHIN: Duration = Duration::from_secs(1);

// ───────────────────────────────────────────────────────────────────
// 1. WHAT A FRAME SHOWS
// ───────────────────────────────────────────────────────────────────

fn frame(state: &State) -> String {
    rows_of(state).join("\n")
}

/// The words of a frame with its line breaks taken out, so a sentence reads whole at any width.
fn words(state: &State) -> String {
    let text = frame(state);
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// The rows the steps are drawn in.
fn step_rows(state: &State) -> Vec<String> {
    let area = areas(state).steps;
    rows_of(state)[usize::from(area.y)..usize::from(area.bottom())].to_vec()
}

/// The status line.
fn status(state: &State) -> String {
    rows_of(state)[usize::from(areas(state).status.y)].clone()
}

/// The key line under everything.
fn footer(state: &State) -> String {
    rows_of(state).pop().expect("a frame has rows")
}

/// The follows a message asked for: the run and the record to go on after.
fn follows(effects: &[Effect]) -> Vec<(Option<&str>, u64)> {
    effects
        .iter()
        .filter_map(|effect| match effect {
            Effect::Follow { run, after, .. } => Some((run.as_deref(), *after)),
            _ => None,
        })
        .collect()
}

/// The find stands in the place of the status line: the text while it is typed, then the place among
/// the matches and the keys that step on. Every way out stays named at every width.
#[test]
fn find_line_reads_as_drawn() {
    let typed = |state: &mut State, text: &str| {
        press(state, Key::Ctrl('f'));
        for c in text.chars() {
            press(state, Key::Char(c));
        }
    };
    let mut state = working(72, 12);
    typed(&mut state, "timedOut");
    assert!(status(&state).starts_with(" Find  timedOut "));
    assert!(status(&state).ends_with(" 2 matches "));
    press(&mut state, Key::Enter);
    press(&mut state, Key::Char('n'));
    assert_eq!(
        status(&state),
        " Find  timedOut                            2 of 2   n Next   N Previous "
    );
    assert_eq!(
        footer(&state).trim_end(),
        " LIVE    Enter Go    Esc Close find"
    );
    assert!(frame(&state).contains("timedOut in src/lookup"));
    for cols in [24, 32, 40, 72, 100, 160] {
        let mut state = working(cols, 24);
        typed(&mut state, "nothing holds these words");
        // The smallest key line keeps the key and gives up its words.
        let way_out = if cols < 28 { "Esc" } else { "Esc Close find" };
        assert!(footer(&state).contains(way_out), "{cols}");
        assert!(status(&state).contains("words "), "{cols}");
        assert!(status(&state).ends_with("  no match "), "{cols}");
    }
}

/// While a question waits it is named in the title, where that has room for it, and its key opens
/// it from the find. The count of the matches is never cut for it.
#[test]
fn question_that_waits_is_named_beside_the_find() {
    for (cols, in_title) in [(80, true), (46, true), (32, false)] {
        let mut state = working(cols, 24);
        state.zone = Zone::Panel;
        land_question(&mut state, "docs-sweep");
        press(&mut state, Key::Ctrl('f'));
        press(&mut state, Key::Char('e'));
        assert_eq!(rows_of(&state)[0].contains("1 needs you"), in_title);
        let line = status(&state);
        assert!(!line.contains("1 needs you"), "{cols}: {line}");
        assert!(line.ends_with(" matches "), "{cols}: {line}");
        press(&mut state, Key::Ctrl('n'));
        assert!(state.live.is_none() && state.overlay.is_some(), "{cols}");
    }
}

/// The find marks the words it goes to and no clock time, count or key, each match as the chat
/// marks its own.
#[test]
fn find_marks_only_the_words_of_the_steps() {
    let marked = |query: &str| {
        let mut state = working(120, 60);
        press(&mut state, Key::Ctrl('f'));
        for c in query.chars() {
            press(&mut state, Key::Char(c));
        }
        let draw = |state: &State| {
            let mut terminal = Terminal::new(TestBackend::new(120, 60)).expect("a test terminal");
            let options = Options::default();
            terminal
                .draw(|frame| bots_tui::screens::draw(frame, state, &options))
                .expect("the frame draws");
            terminal.backend().buffer().clone()
        };
        let with = draw(&state);
        if let Some(find) = state.live.as_mut().and_then(|live| live.find.as_mut()) {
            find.query.clear();
        }
        let without = draw(&state);
        let area = areas(&state).steps;
        let cells =
            (area.y..area.bottom()).flat_map(|y| (area.x..area.right()).map(move |x| (x, y)));
        cells
            .filter(|at| with[*at].style() != without[*at].style())
            .map(|at| with[at].symbol().to_string())
            .collect::<String>()
    };
    assert_eq!(marked("TIMEDOUT"), "timedOuttimedOut");
    for absent in ["12:4", "exit 1", "more line", "running", "212 lines"] {
        assert_eq!(marked(absent), "", "{absent}");
    }
}

/// Each state fits every size, names the way out in its key line, and draws its top bar only
/// where a wide view has room for it. No side panel is built at any width. ASCII mode draws ASCII
/// alone, and mono draws the symbols of the color frame.
#[test]
fn every_state_fits_every_size() {
    let sizes = [
        (24, 8),
        (24, 24),
        (32, 24),
        (40, 24),
        (60, 24),
        (80, 32),
        (100, 20),
        (100, 36),
        (120, 36),
        (160, 50),
    ];
    for (name, shot) in SHOTS {
        for (cols, rows) in sizes {
            let at = format!("{name} at {cols}x{rows}");
            let state = shot(cols, rows);
            let drawn = rows_of(&state);
            let keys = footer(&state);
            let title = &drawn[usize::from(areas(&state).title.y)];
            let chip = if state.live_over() { "STEPS" } else { "LIVE" };
            assert!(title.contains(&format!(" {chip} ")), "{at}: {title}");
            // Where the keys leave the chip no room they stand alone.
            let named = keys.starts_with(&format!(" {chip} "));
            assert!(named || cols < 28, "{at}: {keys}");
            assert!(keys.contains("Esc Back"), "{at}: {keys}");
            // No side panel is built at any width; the wide frame names the bots in its top bar,
            // which draws exactly where the view has room for it.
            let bar = drawn[0].starts_with(" BOTS");
            assert_eq!(
                bar,
                cols >= bots_tui::style::metrics::LIVE_PANEL_FROM,
                "{at}: {}",
                drawn[0]
            );
            assert!(!drawn.join("\n").contains("Enter type"), "{at}");
            let mono = Options {
                mono: true,
                ..Options::default()
            };
            assert_eq!(rows_with(&state, &mono), drawn, "{at}");
            let ascii = Options {
                ascii: true,
                ..Options::default()
            };
            for row in rows_with(&state, &ascii) {
                assert!(row.is_ascii(), "{at}: {row}");
            }
        }
    }
}

/// The window without its last blanks, from the row that holds `from` to the row above the keys.
fn drawn_from(state: &State, from: &str) -> Vec<String> {
    let rows = rows_of(state);
    let rows = rows.iter().map(|row| row.trim_end().to_string());
    let mut rows: Vec<String> = rows.skip_while(|row| !row.contains(from)).collect();
    rows.pop();
    rows
}

/// The frame around the steps reads as in the approved drawing: the title, the other bots and the
/// status.
#[test]
fn the_working_view_reads_as_drawn() {
    let drawn = rows_of(&working(80, 32));
    assert_eq!(
        drawn[0].trim_end(),
        " LIVE    checkout-builder    Claude Code · 12m"
    );
    assert_eq!(drawn[1], "─".repeat(80));
    assert_eq!(
        drawn[2].trim_end(),
        "  ◐ checkout-builder    ◐ docs-sweep   ◐ api-reviewer   ✓ release-notes   +3"
    );
    assert_eq!(drawn[29], "─".repeat(80));
    assert_eq!(
        drawn[30],
        " ◐ working 12m · 38 steps                                  following the newest "
    );
    assert_eq!(
        drawn[31].trim_end(),
        " LIVE    Enter Open    ↑↓ Move    Esc Back    Ctrl+C Stop    Ctrl+O Open all"
    );
    // On an open step Enter folds it.
    let mut open = working(80, 32);
    press(&mut open, Key::Enter);
    assert!(footer(&open).starts_with(" LIVE    Enter Fold    ↑↓ Move"));
    press(&mut open, Key::Enter);
    assert!(footer(&open).starts_with(" LIVE    Enter Open    ↑↓ Move"));
    // A width that has no room for it says the time in the status row alone.
    let drawn = rows_of(&working(60, 24));
    assert_eq!(drawn[0].trim_end(), " LIVE    checkout-builder");
    assert_eq!(
        status(&working(46, 24)),
        " ◐ working 12m · 38 steps              newest "
    );
    assert_eq!(status(&working(24, 24)), " ◐ working 12m   newest ");
}

/// A window under 24 rows keeps the short form of the approved drawings at each drawn width: the bar
/// in front of a thought, what each step gave and, while no tool runs, the row that says what
/// happens now. It ends on the newest step, so the drawing is compared from its end.
#[test]
fn the_short_steps_read_as_drawn() {
    let compare = |cols: u16, drawing: &[&str]| {
        for rows in [20, 23] {
            let drawn = step_rows(&between(cols, rows));
            let drawn: Vec<&str> = drawn.iter().map(|row| row.trim_end()).collect();
            let from = drawing.len().saturating_sub(drawn.len());
            assert!(drawn.len() > 9, "{cols} by {rows}");
            assert_eq!(
                drawn[..drawing.len() - from],
                drawing[from..],
                "{cols} by {rows}"
            );
        }
    };
    compare(
        80,
        &[
            " 12:41  ∴ Thinking                                                summary · 12s",
            "          │ Looking at the address form",
            "          │ The address form has no error state yet. I will check how the",
            "          │ lookup client reports a timeout before I change the form.",
            "",
            " 12:41  ✓ Read   src/checkout/address-form.tsx                        212 lines",
            " 12:42  ✓ Run    npm test -- address-form                         exit 0 · 8.2s",
            "          31 tests passed",
            "          ▸ 46 more lines",
            "",
            " 12:43  ✓ Edit   src/checkout/address-form.tsx                            +3 -1",
            "            42 - if (!result) return null;",
            "            42 + if (result.timedOut) {",
            "            43 +   return <AddressRetry />;",
            "            44 + }",
            "",
            " 12:44  × Run    npm run lint                                     exit 1 · 4.0s",
            "          1 error, 1 warning",
            "          ▸ 25 more lines",
            "",
            " 12:45  ◐ Model  thinking or writing                                        41s",
        ],
    );
    compare(
        46,
        &[
            " ∴ Thinking                     summary · 12s",
            "   │ Looking at the address form",
            "   │ The address form has no error state yet.",
            "   │ I will check how the lookup client",
            "   │ reports a timeout before I change the",
            "   │ form.",
            "",
            " ✓ Read  address-form.tsx           212 lines",
            " ✓ Run   npm test -- address-form        8.2s",
            "   31 tests passed",
            "   ▸ 46 more lines",
            "",
            " ✓ Edit  address-form.tsx               +3 -1",
            "   - if (!result) return null;",
            "   + if (result.timedOut) {",
            "   +   return <AddressRetry />;",
            "   + }",
            "",
            " × Run   npm run lint                  exit 1",
            "   1 error, 1 warning",
            "   ▸ 25 more lines",
            "",
            " ◐ Model thinking or writing              41s",
        ],
    );
    let narrow = step_rows(&between(32, 23));
    assert_eq!(
        narrow.last().map(|row| row.trim_end()),
        Some(" ◐ Model at work            41s")
    );
}

/// The whole screen at the widths the drawings show it, with the list beside the steps or the tabs
/// over them.
#[test]
fn the_whole_steps_view_reads_as_drawn() {
    for (cols, drawing, bots) in [
        (120, STEPS_120, &LISTED[..]),
        (100, STEPS_100, &LISTED[..]),
        (60, STEPS_60, &TABBED[..]),
    ] {
        let wanted: Vec<&str> = drawing.trim_matches('\n').lines().collect();
        // Under 36 rows a box has no blank row of its own.
        let rows = 35;
        let drawn = rows_of(&between_among(cols, rows, bots));
        let drawn: Vec<&str> = drawn.iter().map(|row| row.trim_end()).collect();
        assert_eq!(drawn, wanted, "{cols}:\n{}", drawn.join("\n"));
    }
}

/// The ground of a box reaches one cell past its words on both sides, and neither the rows without a
/// box nor the bots beside them take it. The picked box shows its clock time in reverse video.
#[test]
fn a_box_has_a_margin_on_both_sides() {
    for (cols, rows) in [(120, 60), (80, 60), (46, 60)] {
        let state = between(cols, rows);
        let options = Options {
            tier: Tier::Rgb,
            ..Options::default()
        };
        let mut terminal = Terminal::new(TestBackend::new(cols, rows)).expect("a test terminal");
        terminal
            .draw(|frame| bots_tui::screens::draw(frame, &state, &options))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        let area = bots_tui::layout::live::areas(&state).steps;
        let sides = |y: u16| {
            let ground = |x: u16| buffer[(x, y)].bg;
            (ground(area.x - 1), ground(area.x), ground(area.right()))
        };
        let drawn = rows_of(&state);
        let at = |words: &str| {
            let row = drawn.iter().position(|row| row.contains(words));
            let row = row.unwrap_or_else(|| panic!("{cols}: no {words:?}: {drawn:#?}"));
            u16::try_from(row).expect("a short frame")
        };
        let (left, inside, right) = sides(at("npm run lint"));
        assert!(left == inside && inside == right, "{cols}");
        let (left, plain, right) = sides(at("Looking at the address"));
        assert_ne!(plain, inside, "{cols}");
        assert!(left == plain && plain == right, "{cols}");
        if area.x > 1 {
            assert_ne!(buffer[(area.x - 2, at("npm run lint"))].bg, inside);
        }
        let (left, plain, right) = sides(at("Model "));
        assert!(plain != inside, "{cols}");
        assert!(
            left == plain && plain == right,
            "{cols}: a row about the run"
        );
    }
}

/// A thought keeps its mark, its place and its italic words when its run is over, and no sign of its
/// text shows.
#[test]
fn a_thought_looks_alike_at_work_and_after_the_run() {
    for cols in [120, 80, 60, 46, 32] {
        for state in [between(cols, 60), thought_over(cols, 60)] {
            let over = state.steps.end.is_some();
            let mut terminal =
                Terminal::new(TestBackend::new(cols, 60)).expect("the test terminal opens");
            terminal
                .draw(|frame| bots_tui::screens::draw(frame, &state, &Options::default()))
                .expect("the frame draws");
            let buffer = terminal.backend().buffer();
            let rows = rows_of(&state);
            assert!(!rows.concat().contains("**"), "{cols} {over}: {rows:#?}");
            let head = rows.iter().position(|row| row.contains("∴ Thinking"));
            let head = head.unwrap_or_else(|| panic!("{cols} {over}: {rows:#?}"));
            // The words stand under the title, behind the list where that is drawn.
            let row = &rows[head + 1];
            let words = "Looking at the address";
            let at = row.find(words).unwrap_or_else(|| panic!("{cols}: {row}"));
            assert!(row[..at].ends_with("  "), "{cols} {over}: {row}");
            let column = row[..at].chars().count();
            let y = u16::try_from(head + 1).expect("a short frame");
            for x in column..column + words.len() {
                let cell = &buffer[(u16::try_from(x).expect("a narrow frame"), y)];
                assert!(
                    cell.modifier.contains(Modifier::ITALIC),
                    "{cols} {over}: {row}"
                );
            }
        }
    }
}

/// A long thought folds to the rows its window has room for, and one key opens every step and
/// folds them all again.
#[test]
fn a_long_thought_folds_and_opens_as_drawn() {
    let mut state = long_thought(46, 24);
    let folded = drawn_from(&state, "Thinking");
    assert_eq!(folded[3], "   The address form has no error state yet.");
    assert_eq!(folded[7], "   ▸ 6 more lines");
    press(&mut state, Key::Enter);
    let opened = drawn_from(&state, "Thinking");
    assert_eq!(opened[12], "   them.");
    // At 80 columns only one row would be hidden, so it is shown.
    let whole = frame(&long_thought(80, 24));
    assert!(!whole.contains('▸'), "{whole}");
    let words = whole.split_whitespace().collect::<Vec<_>>().join(" ");
    assert!(
        words.contains("then add one state for all three and write a test for each of them."),
        "{whole}"
    );
}

/// A run that asked ends on its question, and the status and the key line lead there.
#[test]
fn a_question_is_the_last_row_as_drawn() {
    let state = asking(80, 23);
    let drawn = drawn_from(&state, "npm run lint");
    assert_eq!(
        drawn[..5],
        [
            " 12:44  × Run    npm run lint                                     exit 1 · 4.0s",
            "          1 error, 1 warning",
            "          ▸ 25 more lines",
            "",
            " 12:44  ? Asks   Widen the scope or split it?",
        ]
    );
    assert_eq!(
        status(&state).trim_end(),
        " ? asked you a question · 44 steps · 1 failed step"
    );
    assert_eq!(
        footer(&state).trim_end(),
        " STEPS    Ctrl+N Answer    Enter Open    ↑↓ Move    Esc Back"
    );
    let state = asking(32, 24);
    assert!(frame(&state).contains(" ? Asks  Widen the scope or sp…"));
    assert_eq!(status(&state).trim_end(), " ? asked you a question");
    assert_eq!(footer(&state).trim_end(), " STEPS  Ctrl+N Answer  Esc Back");
}

/// One run stands in one set of words wherever it is named. The list says only the last part of
/// them, since its mark says the rest, and a question that waits stands there itself.
#[test]
fn one_run_has_one_set_of_words_on_every_surface() {
    for (word, reason, class, outcome, mark, words, last, closing, page_end) in [
        (
            "done",
            "completed",
            None,
            "completed",
            "✓",
            "done in 9m",
            "done in 9m",
            "✻ Turn took 9m (12:33)",
            "✻ Run took 9m (25 Nov 12:33)",
        ),
        (
            "failed",
            "postcheck-failed",
            Some("author"),
            "failed",
            "×",
            "failed after 9m",
            "Postcheck failed",
            "✻ Turn failed after 9m (12:33) · /ask why for the reason",
            "✻ Run failed after 9m (25 Nov 12:33)",
        ),
        (
            "failed",
            "stopped-by-operator",
            Some("operator"),
            "failed",
            "⊘",
            "stopped after 9m",
            "stopped after 9m",
            "✻ Turn stopped after 9m (12:33)",
            "✻ Run stopped after 9m (25 Nov 12:33)",
        ),
        (
            "stopped",
            "awaiting-decision",
            Some("operator"),
            "awaiting-decision",
            "?",
            "asked you a question",
            "Widen the scope or split it?",
            "✻ Waiting for your answer (asked 12:44)",
            "✻ Run asked you a question (25 Nov 12:33)",
        ),
    ] {
        let mut state = page_of(160, 36, BOT, word);
        let bot = &mut state.status.rows.rows[0];
        bot.last_run = Some(StatusLastRun {
            run_id: Some(RUN.to_string()),
            dispatched_at: Some(at("12:33:20")),
            exit_reason: Some(reason.to_string()),
            exit_class: class.map(str::to_string),
        });
        let page = state.timelines.by_bot.get_mut(BOT).expect("a page");
        let entries = &mut page.payload.as_mut().expect("a read").entries;
        let Some(TimelineEntry::Run(run)) = entries.first_mut() else {
            panic!("the page names its run");
        };
        run.reason = Some(reason.to_string());
        let asks = outcome == "awaiting-decision";
        if asks {
            state.closed_questions.push(ItemId("q1".to_string()));
            land_question(&mut state, BOT);
        }
        land_chat(&mut state);
        // The page is the whole width now, so its rows are read without the panel's divider. The
        // line that closes the turn says how it ended in a sentence. A run that asks has not ended
        // for its reader, so the waiting line stands in that place.
        let rows = rows_of(&state);
        assert!(
            rows.iter().any(|row| row.trim() == closing),
            "talk, {closing}: {rows:#?}"
        );
        // The list stands in the place of the input and names the bot with its mark and its news on
        // one row, the words of a waiting question included.
        bots_tui::state::open_list(&mut state);
        let layer = rows_of(&state);
        let name = format!("{mark} {BOT}");
        let news = layer
            .iter()
            .find(|row| row.contains(&name))
            .unwrap_or_else(|| panic!("{name}: {layer:#?}"));
        assert!(news.contains(last), "list: {layer:#?}");
        bots_tui::state::close_list(&mut state);

        press(&mut state, Key::Ctrl('t'));
        let mut end = json!({"at": at("12:42:20"), "type": "end", "outcome": outcome});
        end["reason"] = reason.into();
        let run = run_record("cli-claude-code", "summary", true);
        land_steps(&mut state, vec![run, task(), end]);
        land_end(&mut state, FollowEnd::Ended);
        let steps = status(&state);
        assert!(steps.contains(&format!("{mark} {words}")), "steps: {steps}");

        press(&mut state, Key::Esc);
        let detail: RunDetail = serde_json::from_value(json!({
            "runId": RUN, "botId": BOT, "dispatchedAt": at("12:33:20"), "durationMinutes": 9,
            "exit": {"reason": reason, "class": class},
        }))
        .expect("a run detail");
        state.health = Some(Health {
            run: Some(RunRead {
                run_id: RUN.to_string(),
                detail: Some(detail),
                error: None,
            }),
            ..Health::default()
        });
        let detail = frame(&state);
        assert!(detail.lines().any(|row| row.trim() == page_end), "{detail}");
    }
}

/// A subagent's steps stand under its own row, and a narrow row gives their mark to that.
#[test]
fn a_subagent_reads_as_drawn() {
    let drawn = drawn_from(&subagent(80, 24), "Agent");
    assert_eq!(
        drawn[..5],
        [
            " 12:44  ◐ Agent  check the lookup client                         running 1m 02s",
            "",
            " 12:44  ⎿ ✓ Read   src/lookup/client.ts                                88 lines",
            "",
            " 12:45  ⎿ ◐ Search timedOut in src/lookup                            running 4s",
        ]
    );
    let drawn = drawn_from(&subagent(32, 24), "Agent");
    assert_eq!(
        drawn[..3],
        [
            " ◐ Agent check the loo…  1m 02s",
            "",
            " ⎿ Read  client.ts     88 lines",
        ]
    );
}

/// The question to stop the run takes the status row, over an open find too, and moves no step.
#[test]
fn the_stop_question_reads_as_drawn() {
    for (cols, words) in [
        (80, " Stop checkout-builder? This ends its run."),
        (32, " Stop checkout-builder?"),
    ] {
        let mut state = working(cols, 24);
        press(&mut state, Key::Ctrl('f'));
        let before = step_rows(&state);
        state.live.as_mut().expect("the view is open").stopping = true;
        assert_eq!(status(&state).trim_end(), words);
        assert_eq!(step_rows(&state), before);
    }
}

/// The sign that joins the lines of a command has a stand-in of its own in ASCII mode.
#[test]
fn a_command_of_two_lines_stays_readable_in_ascii() {
    let mut step = tests();
    step["title"] = "cd app ⏎ npm test".into();
    let state = watching(80, 24, vec![run_record("cli-codex", "summary", true), step]);
    assert!(frame(&state).contains("cd app ⏎ npm test"));
    let ascii = Options {
        ascii: true,
        ..Options::default()
    };
    let drawn = rows_with(&state, &ascii).join("\n");
    assert!(drawn.contains("cd app ; npm test"), "{drawn}");
}

/// Help stands over the view, names its keys and can be read to its last row at every size.
#[test]
fn help_over_the_view_reaches_its_last_row() {
    for (cols, rows) in [(24, 8), (40, 24), (80, 24), (100, 20), (120, 36)] {
        let mut state = working(cols, rows);
        press(&mut state, Key::Char('?'));
        let mut seen = String::new();
        for _ in 0..400 {
            seen.push_str(&frame(&state));
            press(&mut state, Key::Down);
        }
        let list = bots_tui::layout::palette::help_rows(&state, usize::from(cols) - 4);
        let last = format!("{:?}", list.last().expect("help lists keys"));
        let word = last.split_whitespace().last().unwrap_or_default();
        let word = word.trim_matches(|c: char| !c.is_alphanumeric());
        assert!(seen.contains("Go to the newest"), "{cols}x{rows}");
        assert!(frame(&state).contains(word), "{cols}x{rows}: {word}");
        assert!(footer(&state).starts_with(" HELP "), "{cols}x{rows}");
        press(&mut state, Key::Esc);
        assert!(state.live.is_some() && state.help.is_none());
    }
}

// ───────────────────────────────────────────────────────────────────
// 2. OPEN AND CLOSE
// ───────────────────────────────────────────────────────────────────

/// Every way in draws the view, and every way out draws the frame that would stand there without
/// it. The one follow of a bot that works goes on for the chat, and that of a bot that rests is
/// the view's own.
#[test]
fn open_and_close_gives_the_frame_back() {
    let sizes = [(40, 24), (80, 24), (120, 36)];
    for ((cols, rows), works) in sizes.into_iter().flat_map(|at| [(at, true), (at, false)]) {
        for (zone, mode) in [
            (Zone::Panel, ChatMode::Main),
            (Zone::Pane, ChatMode::Main),
            (Zone::Pane, ChatMode::Typing),
        ] {
            for close in [Key::Ctrl('t'), Key::Esc] {
                let at = format!("{cols}x{rows} {works} {zone:?} {mode:?} {close:?}");
                let mut state = page_of(cols, rows, BOT, if works { "working" } else { "done" });
                state.zone = zone;
                state.chat_view.mode = mode;
                state.chat_view.draft = "half a line".to_string();
                state.chat_view.caret = 4;
                let mut without = state.clone();
                let effects = press(&mut state, Key::Ctrl('t'));
                let (opened, closed) = match works {
                    true => {
                        land_steps(&mut without, common::live::working_records());
                        (vec![], vec![])
                    }
                    false => (vec![(None, 0)], vec![Effect::FollowStop]),
                };
                assert_eq!(follows(&effects), opened, "{at}");
                let reader = state.steps.reader_id;
                assert!(words(&state).contains("Reading the steps."), "{at}");
                land_steps(&mut state, common::live::working_records());
                let drawn = frame(&state);
                assert!(drawn.contains("npm run build"), "{at}: {drawn}");
                assert!(!drawn.contains("half a line"), "{at}: {drawn}");
                assert_eq!(press(&mut state, close), closed, "{at}");
                assert_eq!(state.steps.reader_id, reader, "{at}");
                assert_eq!(state.steps.reader == ReaderState::Reading, works, "{at}");
                let seen = |state: &State| (rows_of(state), state.chat_view.clone(), state.zone);
                assert_eq!(seen(&state), seen(&without), "{at}");
            }
        }
    }
}

/// A chat that was scrolled up stands where it was once the find and the view are closed, and so
/// does the block of steps in it.
#[test]
fn open_and_close_keeps_the_place_in_the_chat() {
    let ids: Vec<String> = (10..40)
        .map(|n| format!("202611{:02}T090000Z-000000{n}", n % 20 + 1))
        .collect();
    let mut runs: Vec<(&str, &str)> = ids.iter().map(|id| (id.as_str(), "done")).collect();
    runs.push((RUN, "working"));
    for (cols, rows) in [(40, 24), (80, 24), (120, 36)] {
        for scrolled in [0, 1, 3] {
            let at = format!("{cols}x{rows} up {scrolled}");
            let mut state = page(cols, rows);
            state.zone = Zone::Pane;
            common::live::land_chat(&mut state);
            land_page(&mut state, &runs);
            land_steps(&mut state, common::live::working_records());
            let newest = rows_of(&state);
            assert!(
                newest.join("\n").contains("npm run build"),
                "{at}: {newest:#?}"
            );
            for _ in 0..scrolled {
                update(&mut state, Msg::Wheel { up: true });
            }
            assert_eq!(rows_of(&state) == newest, scrolled == 0, "{at}");
            let mut without = state.clone();
            press(&mut state, Key::Ctrl('t'));
            press(&mut state, Key::Ctrl('f'));
            press(&mut state, Key::Char('e'));
            press(&mut state, Key::Enter);
            let newer = || {
                vec![
                    lint(),
                    json!({"at": NOW, "type": "say", "id": "s", "text": "Hm"}),
                ]
            };
            land_steps(&mut state, newer());
            land_steps(&mut without, newer());
            press(&mut state, Key::Esc);
            assert!(state.live.as_ref().is_some_and(|live| live.find.is_none()));
            press(&mut state, Key::Esc);
            assert!(state.live.is_none(), "{at}");
            assert_eq!(rows_of(&state), rows_of(&without), "{at}");
            assert_eq!(state.chat_view, without.chat_view, "{at}");
        }
    }
}

/// A read of the conversation that lands while the view covers the page leaves the page at the
/// same rows as one that lands on the open page.
#[test]
fn conversation_read_under_the_view_keeps_the_place_in_the_chat() {
    let ids: Vec<String> = (10..40)
        .map(|n| format!("202611{:02}T090000Z-000000{n}", n % 20 + 1))
        .collect();
    let mut runs: Vec<(&str, &str)> = ids.iter().map(|id| (id.as_str(), "done")).collect();
    runs.push((RUN, "working"));
    for (cols, rows) in [(40, 24), (80, 24), (120, 36)] {
        for scrolled in [1, 3] {
            let at = format!("{cols}x{rows} up {scrolled}");
            let mut state = page(cols, rows);
            state.zone = Zone::Pane;
            land_page(&mut state, &runs);
            land_steps(&mut state, common::live::working_records());
            for _ in 0..scrolled {
                update(&mut state, Msg::Wheel { up: true });
            }
            let mut without = state.clone();
            press(&mut state, Key::Ctrl('t'));
            assert!(state.live.is_some(), "{at}");
            common::live::land_chat(&mut state);
            common::live::land_chat(&mut without);
            press(&mut state, Key::Esc);
            assert!(state.live.is_none(), "{at}");
            assert_eq!(rows_of(&state), rows_of(&without), "{at}");
            assert_eq!(state.chat_view, without.chat_view, "{at}");
        }
    }
}

/// On the next bot the find and the copy read that bot's steps and none of the bot before it.
#[test]
fn find_and_copy_read_the_next_bot() {
    let mut state = working(80, 24);
    let effects = press(&mut state, Key::Alt('j'));
    assert!(state.live.is_some() && state.chat_view.bot != Some(BotId(BOT.to_string())));
    assert_eq!(follows(&effects), [(None, 0)]);
    let step = json!({"at": NOW, "type": "tool", "id": "a", "kind": "command", "state": "ok",
        "title": "make docs", "output": "one\ntwo lookup pages\nthree"});
    land_steps(
        &mut state,
        vec![run_record("cli-codex", "summary", true), step],
    );
    press(&mut state, Key::Ctrl('f'));
    for c in "lookup".chars() {
        press(&mut state, Key::Char(c));
    }
    press(&mut state, Key::Enter);
    assert!(status(&state).contains("1 of 1"), "{}", status(&state));
    let text = "make docs\none\ntwo lookup pages\nthree".to_string();
    assert_eq!(press(&mut state, Key::Char('c')), [Effect::Copy { text }]);
}

// ───────────────────────────────────────────────────────────────────
// 3. THE FOLLOW CHILD
// ───────────────────────────────────────────────────────────────────

/// Handles what arrives until this holds. The clock never moves, so no poll starts by itself.
fn pump_until(app: &mut App<'_, TestBackend>, what: &str, ready: impl Fn(&State) -> bool) {
    let started = Instant::now();
    while !ready(&app.state) {
        assert!(started.elapsed() < PATIENCE, "never came: {what}");
        app.pump(Duration::from_millis(50));
    }
}

/// An app on the first bot's page, its reads landed.
fn app_on_a_page<'t>(
    terminal: &'t mut Terminal<TestBackend>,
    program: Program,
) -> App<'t, TestBackend> {
    let mut app = App::new(terminal, program, Options::default());
    assert_eq!(app.handle(Msg::Resize { cols: 80, rows: 24 }), None);
    let now = bots_tui::model::parse_utc(NOW).expect("the fixed clock parses");
    assert_eq!(app.handle(Msg::Tick { now }), None);
    assert!(app.settle(PATIENCE), "the first reads land");
    app
}

fn terminal() -> Terminal<TestBackend> {
    Terminal::new(TestBackend::new(80, 24)).expect("the test terminal opens")
}

/// The process ids the fake CLI logged, one per follow it started.
fn follow_pids(log: &Path) -> Vec<String> {
    let log = std::fs::read_to_string(log).unwrap_or_default();
    log.lines()
        .filter_map(|line| line.strip_prefix("fixture-follow-pid "))
        .map(str::to_string)
        .collect()
}

/// Whether any process of the group this fake CLI leads is left.
fn is_left(pid: &str) -> bool {
    Command::new("kill")
        .args(["-0", "--", &format!("-{pid}")])
        .stderr(Stdio::null())
        .status()
        .expect("kill runs")
        .success()
}

fn assert_gone(pid: &str, what: &str) {
    let started = Instant::now();
    while is_left(pid) {
        assert!(started.elapsed() < GONE_WITHIN, "{pid} outlives {what}");
        std::thread::sleep(Duration::from_millis(20));
    }
}

/// Of a bot that rests the child and everything it started are gone once the view closes, another
/// bot is shown or the app quits, and no second one starts while the first is there.
#[test]
fn child_ends_with_the_view_the_bot_and_the_app() {
    let fx = fixture("live-child", "follow-hold");
    let mut terminal = terminal();
    let mut app = app_on_a_page(&mut terminal, fx.program.clone());
    let read = |state: &State| !state.steps.steps.is_empty();

    app.handle(Msg::Key(Key::Ctrl('t')));
    pump_until(&mut app, "the first steps", read);
    let first = follow_pids(&fx.log);
    assert_eq!(first.len(), 1);
    assert!(is_left(&first[0]));
    app.handle(Msg::Key(Key::Esc));
    assert_gone(&first[0], "the view");

    app.handle(Msg::Key(Key::Ctrl('t')));
    pump_until(&mut app, "the steps of the second follow", read);
    let shown = app.state.chat_view.bot.clone();
    // The bot above has no question open, which would close the view.
    app.handle(Msg::Key(Key::Alt('k')));
    assert!(app.state.live.is_some());
    assert_ne!(app.state.chat_view.bot, shown);
    let started = Instant::now();
    while follow_pids(&fx.log).len() < 3 {
        assert!(started.elapsed() < PATIENCE, "the third follow starts");
        std::thread::sleep(Duration::from_millis(5));
    }
    let pids = follow_pids(&fx.log);
    assert!(!is_left(&pids[1]), "two follows ran together");
    pump_until(&mut app, "the steps of the other bot", read);

    let started = Instant::now();
    assert_eq!(app.handle(Msg::InputClosed), Some(0));
    assert!(started.elapsed() < GONE_WITHIN, "quitting waits");
    assert_gone(&pids[2], "the app");
    assert_eq!(follow_pids(&fx.log).len(), 3);
}

/// Lands a read of the shown bot's page on which it works on the run the fake CLI prints.
fn land_working_page(app: &mut App<'_, TestBackend>) {
    let entry = TimelineEntry::Run(RunEntry {
        run_id: Some(FOLLOWED.to_string()),
        state: "working".to_string(),
        ..RunEntry::default()
    });
    let page = Msg::Shown {
        bot: app.state.chat_view.bot.clone().expect("a bot is shown"),
        generation: app.state.timelines.generation,
        outcome: Ok(Read {
            payload: Payload::Timeline(TimelinePayload {
                entries: vec![entry],
                ..TimelinePayload::default()
            }),
            warning: None,
        }),
    };
    app.handle(page);
}

/// Of a bot that works the one child serves the chat too, so it is there before the view opens and
/// after it closes. Another bot and quitting still end it.
#[test]
fn child_outlives_the_view_while_the_bot_works() {
    let fx = fixture("live-child-works", "follow-hold");
    let mut terminal = terminal();
    let mut app = app_on_a_page(&mut terminal, fx.program.clone());
    let read = |state: &State| !state.steps.steps.is_empty();
    land_working_page(&mut app);
    pump_until(&mut app, "the steps with the view closed", read);
    for key in [Key::Ctrl('t'), Key::Esc] {
        app.handle(Msg::Key(key));
        app.pump(Duration::from_millis(100));
        let pids = follow_pids(&fx.log);
        assert_eq!(pids.len(), 1, "{key:?}");
        assert!(is_left(&pids[0]), "{key:?}");
    }
    assert!(app.state.live.is_none());
    app.handle(Msg::Key(Key::Alt('k')));
    assert_gone(&follow_pids(&fx.log)[0], "its bot");

    land_working_page(&mut app);
    pump_until(&mut app, "the steps of the other bot", read);
    let pids = follow_pids(&fx.log);
    assert_eq!(pids.len(), 2);
    assert_eq!(app.handle(Msg::InputClosed), Some(0));
    assert_gone(&pids[1], "the app");
}

/// A program that logs its process id for a follow and then does what this script says.
fn scripted(fx: &common::fixture::Fixture, follow: &str) -> Program {
    let script = fx.dir.join("follow.sh");
    let text = format!(
        "case \" $* \" in *' --follow '*)\n  printf 'fixture-follow-pid %s\\n' \"$$\" >> '{}'\n  \
            {follow}\n  ;;\nesac\nexec bash '{FIXTURE}' \"$@\"\n",
        fx.log.display()
    );
    std::fs::write(&script, text).expect("the script is written");
    let mut program = fx.program.clone();
    program.leading = vec![script.to_string_lossy().into_owned()];
    program
}

/// After the run's last record no child is left, though the view stays open.
#[test]
fn child_is_gone_after_the_last_record() {
    let fx = fixture("live-child-end", "ok");
    let program = scripted(&fx, ":");
    let mut terminal = terminal();
    let mut app = app_on_a_page(&mut terminal, program);
    app.handle(Msg::Key(Key::Ctrl('t')));
    pump_until(&mut app, "the end of the follow", |state| {
        state.steps.outcome == Some(FollowEnd::Ended)
    });
    let pids = follow_pids(&fx.log);
    assert_eq!(pids.len(), 1);
    assert_gone(&pids[0], "the run");
    let drawn = words(&app.state);
    assert!(
        drawn.contains("✓ done in 13m · 17 steps · 1 failed step"),
        "{drawn}"
    );
    // The fake CLI has questions of other bots open.
    assert!(drawn.contains("Ctrl+N Next"), "{drawn}");
}

// ───────────────────────────────────────────────────────────────────
// 4. FOLLOW AND HOLD
// ───────────────────────────────────────────────────────────────────

/// Once the reader moves up no new step moves a row, the status line counts the new ones, and End
/// brings the newest back.
#[test]
fn hold_keeps_every_row_while_steps_arrive() {
    for (cols, rows) in [(40, 24), (80, 24), (120, 36)] {
        let at = format!("{cols}x{rows}");
        let mut records = vec![run_record("cli-codex", "summary", true), task()];
        records.extend(reads(60));
        let mut state = watching(cols, rows, records);
        assert!(frame(&state).contains("part-60.ts"), "{at}");
        press(&mut state, Key::Up);
        let before = step_rows(&state);
        assert!(!status(&state).contains("new step"), "{at}");
        assert!(status(&state).contains("End Newest"), "{at}");
        let newer = (1..=14)
            .map(|n| {
                json!({"at": NOW, "type": "tool", "id": format!("new-{n}"), "kind": "read",
                    "title": format!("new-{n}.ts"), "state": "running"})
            })
            .collect();
        land_steps(&mut state, newer);
        // The row about the silence under the last step leaves, and nothing over it moves.
        let now = before.iter().position(|row| row.contains("Model"));
        let now = now.expect("the last row says what happens");
        assert_eq!(step_rows(&state)[..now], before[..now], "{at}");
        assert!(status(&state).contains("↓ 14 new"), "{at}");
        press(&mut state, Key::End);
        assert!(frame(&state).contains("new-14.ts"), "{at}");
        assert!(!status(&state).contains("new step"), "{at}");
    }
}

/// The status line of a held view names the picked step, as in the drawing.
#[test]
fn hold_names_the_picked_step() {
    let line = status(&held(72, 14));
    assert_eq!(
        line,
        " ◐ working 12m · step 3 of 38               ↓ 14 new steps   End Newest "
    );
}

/// A sentence about the whole run that comes when it ends waits until the view follows again, so
/// it moves no row a held view stands on.
#[test]
fn hold_keeps_the_sentence_at_the_top_away() {
    let mut records = vec![run_record("cli-codex", "none", true)];
    records.extend(reads(40));
    let mut state = watching(80, 24, records);
    press(&mut state, Key::Home);
    let before = step_rows(&state);
    let end = json!({"at": NOW, "type": "end", "outcome": "completed"});
    land_steps(&mut state, vec![end]);
    assert_eq!(step_rows(&state), before);
    press(&mut state, Key::End);
    press(&mut state, Key::Home);
    assert!(step_rows(&state)[0].contains("∴ No thinking arrived in this run."));
}

/// The sentence about a silent run leaves when a step comes, and the rows over it stay in place.
#[test]
fn hold_keeps_every_row_when_the_silence_ends() {
    for (cols, rows) in [(40, 20), (80, 20)] {
        let mut state = quiet(cols, rows);
        press(&mut state, Key::Up);
        let before = step_rows(&state);
        let busy = before.iter().position(|row| row.contains("Busy"));
        let busy = busy.expect("the sentence is in the window");
        let mut step = reads(1).remove(0);
        step["id"] = "newest".into();
        step["at"] = NOW.into();
        for _ in 0..2 {
            land_steps(&mut state, vec![step.clone()]);
            let after = step_rows(&state);
            assert_eq!(after[..busy], before[..busy], "{cols}x{rows}");
            assert!(after.iter().any(|row| row.contains("part-1.ts")));
            assert!(!after.iter().any(|row| row.contains("Busy")));
        }
        press(&mut state, Key::End);
        assert!(step_rows(&state)
            .iter()
            .next_back()
            .is_some_and(|row| row.contains("part-1.ts")));
    }
}

// ───────────────────────────────────────────────────────────────────
// 5. QUESTIONS FIRST
// ───────────────────────────────────────────────────────────────────

/// A question that opens over the view closes it. From its card the key opens the steps, and the same
/// key goes back to the card.
#[test]
fn question_goes_before_the_view() {
    // A window too low for the question screen: there the card takes the whole window and draws its
    // own footer row, which is where a guest's numbers and an operator's answer are named.
    let mut state = working(bots_tui::style::metrics::QUESTION_PAGE_BELOW - 1, 10);
    land_question(&mut state, BOT);
    assert!(state.live.is_none() && state.overlay.is_some());
    assert!(!frame(&state).contains(" LIVE "));
    let before = rows_of(&state);
    press(&mut state, Key::Ctrl('t'));
    assert!(state.live.is_some() && state.overlay.is_none());
    press(&mut state, Key::Ctrl('t'));
    assert!(state.live.is_none() && state.overlay.is_some());
    // The card that opened by itself was a guest and named only its numbers. The operator came back
    // to this one, so its footer names the answer it takes.
    let (after, last) = (rows_of(&state), before.len() - 1);
    assert_eq!(after[..last], before[..last]);
    assert!(
        before[last].starts_with(" ANSWER    1-3 Choose"),
        "{before:#?}"
    );
    assert!(after[last].starts_with(" ANSWER    3 No"), "{after:#?}");
}

/// While a question waits it is named once in every window, the narrowest included, and its key
/// opens it.
#[test]
fn question_that_waits_is_named_at_every_width() {
    for (cols, rows) in [(24, 8), (32, 24), (46, 24), (80, 24), (120, 36)] {
        let at = format!("{cols}x{rows}");
        // The run that asked says so itself, and its key line leads to the question.
        let mut state = asking(cols, rows);
        let line = status(&state);
        assert!(line.starts_with(" ? "), "{at}: {line}");
        assert!(footer(&state).contains("Ctrl+N"), "{at}");
        press(&mut state, Key::Ctrl('n'));
        assert!(state.live.is_none() && state.overlay.is_some(), "{at}");

        // The question of another bot leaves the shown bot's own state in place.
        let mut state = working(cols, rows);
        state.zone = Zone::Panel;
        land_question(&mut state, "docs-sweep");
        let line = status(&state);
        assert!(
            line.starts_with(" ◐ ") && line.contains("12m"),
            "{at}: {line}"
        );
        let named = |state: &State| {
            let rows = rows_of(state);
            rows.iter()
                .filter(|row| row.contains("1 needs you"))
                .count()
        };
        assert_eq!(named(&state), 1, "{at}: {}", frame(&state));
        press(&mut state, Key::Up);
        assert_eq!(named(&state), 1, "{at}: {}", frame(&state));
    }
}

// ───────────────────────────────────────────────────────────────────
// 6. WHAT THE VIEW DOES NOT KNOW
// ───────────────────────────────────────────────────────────────────

/// Each thing that is missing is said in plain words, at a wide and at a narrow size.
#[test]
fn gaps_are_named() {
    let codex = || run_record("cli-codex", "summary", true);
    for (cols, rows) in [(80, 32), (40, 32)] {
        let says = |state: &State, sentence: &str| {
            let drawn = words(state);
            assert!(drawn.contains(sentence), "{cols}x{rows}: {drawn}");
        };
        let sentence = "This model does not share its thinking.";
        says(&unshared(cols, rows), sentence);
        // Nothing is said while the run works, and a thought that kept its words has a row of its
        // own once another one came with them.
        let withheld = json!({"at": NOW, "type": "thinking", "id": "t", "form": "withheld"});
        let mut state = watching(cols, rows, vec![codex(), withheld, tests()]);
        assert!(!words(&state).contains("thinking."));
        land_steps(&mut state, vec![thought()]);
        says(&state, "not shared");
        let done = |tokens: Option<u64>| {
            let mut state = watching(cols, rows, vec![codex(), tests()]);
            let mut records = vec![json!({"at": NOW, "type": "end", "outcome": "completed"})];
            if let Some(tokens) = tokens {
                records.insert(
                    0,
                    json!({"at": NOW, "type": "usage", "id": "run", "scope": "run",
                        "thinkingTokens": tokens}),
                );
            }
            land_steps(&mut state, records);
            state
        };
        says(
            &done(Some(0)),
            "The model reported no thinking in this run.",
        );
        says(&done(None), "No thinking arrived in this run.");

        says(&quiet(cols, rows), "◐ Busy no new step 1m 12s");
        // A step ends the silence.
        let mut state = quiet(cols, rows);
        let mut step = edit();
        step["id"] = "newest".into();
        step["at"] = NOW.into();
        land_steps(&mut state, vec![step]);
        assert!(!words(&state).contains("no new step"));
        // A provider that is asked again is what the run waits for.
        let warned = json!({"at": at("12:45:00"), "type": "note", "level": "warn",
            "text": "Trying again"});
        let state = watching(cols, rows, vec![codex(), warned]);
        says(&state, "◐ Model waiting for the provider 41s");

        let gap = |why: &str| json!({"at": NOW, "type": "gap", "why": why});
        let state = watching(cols, rows, vec![codex(), gap("file-full"), gap("odd")]);
        says(&state, "No more steps fit in the steps file.");
        says(&state, "Some steps are missing.");

        let mut cut = tests();
        cut["cut"] = json!({"at": 2, "lines": 1_204, "chars": 98_304});
        let mut state = watching(cols, rows, vec![codex(), cut.clone()]);
        press(&mut state, Key::Enter);
        press(&mut state, Key::Home);
        says(&state, "1,204 lines cut here");
        cut["cut"]["byCli"] = true.into();
        says(
            &watching(cols, rows, vec![codex(), cut]),
            "The rest was not kept",
        );

        says(
            &nothing_kept(cols, rows),
            "The work of this run was not kept.",
        );
        assert!(footer(&nothing_kept(cols, rows)).contains(" i Run detail "));
        says(
            &unread(cols, rows),
            "The steps could not be read. The run is not affected.",
        );

        let mut state = watching(cols, rows, vec![codex(), build()]);
        land_end(&mut state, FollowEnd::NoEnd);
        says(
            &state,
            "The run ended without a last record. Open steps may be incomplete.",
        );
        assert!(!status(&state).contains("working"), "{}", status(&state));

        let mut state = page(cols, rows);
        press(&mut state, Key::Ctrl('t'));
        land_end(&mut state, FollowEnd::NoRun);
        says(&state, "This bot has no run yet.");

        let mut records = vec![codex()];
        records.extend(reads(STEPS_KEPT + 2));
        let mut state = watching(cols, rows, records);
        press(&mut state, Key::Home);
        assert!(step_rows(&state)[0].contains("2 steps not shown"));

        let id = state.steps.reader_id;
        press(&mut state, Key::End);
        update(
            &mut state,
            Msg::Steps {
                id,
                records: Vec::new(),
                unread: 1,
            },
        );
        says(&state, "1 line could not be read.");
    }
}

/// The sentence that asks for a rebuild has no step to scroll with, so the smallest screen draws all
/// of it.
#[test]
fn gaps_read_whole_on_the_smallest_screen() {
    let mut state = page(24, 8);
    press(&mut state, Key::Ctrl('t'));
    land_end(&mut state, FollowEnd::NewerFormat);
    let drawn = words(&state);
    let sentence = "These steps use a newer format. Rebuild bots ui to read them.";
    assert!(drawn.contains(sentence), "{drawn}");
}

/// No escape code of a step reaches a cell, a link stays plain words with its address and no code
/// word of a read that broke is shown.
#[test]
fn gaps_hold_no_hostile_text() {
    let mut state = watching(
        80,
        24,
        vec![
            run_record("cli-odd\u{1b}[31m", "summary", true),
            json!({"at": NOW, "type": "say", "id": "s", "text":
                "**bold** [a link](https://example.invalid) \u{1b}]8;;https://x\u{7}\u{202e}end"}),
        ],
    );
    land_end(
        &mut state,
        FollowEnd::Failed("bots: \u{1b}[2J\u{202e}broken".to_string()),
    );
    let drawn = frame(&state);
    assert!(drawn.contains("bold ") && !drawn.contains("**"), "{drawn}");
    assert!(drawn.contains("https://example.invalid"), "{drawn}");
    assert!(drawn.contains("The steps could not be read."), "{drawn}");
    assert!(!drawn.contains("bots: "), "{drawn}");
    let hostile = |c: char| (c.is_control() && c != '\n') || c == '\u{202e}';
    assert!(!drawn.contains(hostile), "{drawn}");
}

// ───────────────────────────────────────────────────────────────────
// 7. FOLD AND OPEN
// ───────────────────────────────────────────────────────────────────

/// A failed command shows its last lines in its box and an edit every changed line, and Enter
/// opens the picked step whole.
#[test]
fn fold_shows_the_news_and_enter_the_whole_step() {
    for cols in [80, 40] {
        let mut long = edit();
        let lines: String = (1..=20).map(|n| format!("\n+line {n}")).collect();
        long["files"][0]["patch"] = format!("@@ -0,0 +1,20 @@{lines}").into();
        let records = vec![run_record("cli-codex", "summary", true), long, lint()];
        let mut state = watching(cols, 80, records);
        let drawn = frame(&state);
        assert!(drawn.contains("+12 line 12"), "{drawn}");
        assert!(drawn.contains("+13 line 13"), "{drawn}");
        assert!(drawn.contains("+20 line 20"), "{drawn}");
        assert!(!drawn.contains("more lines"), "{drawn}");
        // A narrow box wraps two of the lines, and their rows count toward the five.
        let earlier = if cols == 80 { 21 } else { 23 };
        assert!(
            drawn.contains(&format!("▸ {earlier} lines above")),
            "{drawn}"
        );
        assert!(drawn.contains("61:3   warn"), "{drawn}");
        assert!(drawn.contains("1 error, 1 warning"), "{drawn}");
        assert!(drawn.contains("Took 4.0s"), "{drawn}");
        assert!(!drawn.contains("exit 1 · 4.0s"), "{drawn}");
        press(&mut state, Key::Enter);
        let opened = frame(&state);
        assert!(!opened.contains("lines above"), "{opened}");
        assert_eq!(opened.matches("checked a file").count(), 22, "{opened}");
        press(&mut state, Key::Up);
        press(&mut state, Key::Enter);
        assert!(frame(&state).contains("+20 line 20"));
        for key in [Key::Enter, Key::Down, Key::Enter, Key::End] {
            press(&mut state, key);
        }
        assert_eq!(frame(&state), drawn, "folded again");
    }
}

/// The three states of a tool are told apart by their marks alone where no colour and no sign but
/// plain letters can draw, and each has a ground of its own where one can.
#[test]
fn a_tool_says_its_state_with_and_without_colour() {
    let named = |id: &str, title: &str, state: &str| {
        serde_json::json!({"type": "tool", "id": id, "kind": "command", "title": title,
            "state": state, "at": "2026-11-25T12:44:00.000Z"})
    };
    let state = watching(
        80,
        40,
        vec![
            run_record("cli-codex", "summary", true),
            named("a", "make one", "ok"),
            named("b", "make two", "failed"),
            named("c", "make six", "running"),
        ],
    );
    let plain = Options {
        mono: true,
        ascii: true,
        ..Options::default()
    };
    let drawn = rows_with(&state, &plain);
    let mark = |title: &str| {
        let row = drawn.iter().find(|row| row.contains(title));
        let row = row.unwrap_or_else(|| panic!("{title}: {drawn:#?}"));
        assert!(row.is_ascii(), "{row}");
        row.trim_start_matches([' ', ':'])
            .split_whitespace()
            .nth(1)
            .map(str::to_string)
    };
    let marks = [mark("make one"), mark("make two"), mark("make six")];
    assert!(marks.iter().all(Option::is_some), "{marks:?}");
    assert_ne!(marks[0], marks[1]);
    assert_ne!(marks[1], marks[2]);
    assert_ne!(marks[0], marks[2]);
}

// ───────────────────────────────────────────────────────────────────
// 8. HOW A READ ENDS
// ───────────────────────────────────────────────────────────────────

/// How often the fake CLI was asked to follow a run.
fn follow_calls(log: &[String]) -> Vec<&String> {
    log.iter()
        .filter(|call| call.contains("--follow"))
        .collect()
}

/// A CLI without the verb is named and asked once, however often the view opens.
#[test]
fn reader_asks_an_old_cli_once() {
    let fx = fixture("live-old", "follow-old");
    let mut terminal = terminal();
    let mut app = app_on_a_page(&mut terminal, fx.program.clone());
    app.handle(Msg::Key(Key::Ctrl('t')));
    pump_until(&mut app, "the end of the follow", |state| {
        state.live_unsupported
    });
    let sentence = "This bots runtime has no live view yet";
    assert!(words(&app.state).contains(sentence));
    app.handle(Msg::Key(Key::Esc));
    app.handle(Msg::Key(Key::Ctrl('t')));
    assert!(words(&app.state).contains(sentence));
    app.pump(Duration::from_millis(300));
    assert_eq!(follow_calls(&fx.logged()).len(), 1);
}

/// Records in a newer format ask for a rebuild, and nothing of them is drawn.
#[test]
fn reader_of_a_newer_format_asks_for_a_rebuild() {
    let fx = fixture("live-newer", "ok");
    let program = scripted(
        &fx,
        r#"printf '{"v":2,"seq":1,"type":"say","text":"from the future"}\n'; exit 0"#,
    );
    let mut terminal = terminal();
    let mut app = app_on_a_page(&mut terminal, program);
    app.handle(Msg::Key(Key::Ctrl('t')));
    pump_until(&mut app, "the end of the follow", |state| {
        state.steps.outcome.is_some()
    });
    let drawn = words(&app.state);
    assert!(
        drawn.contains("These steps use a newer format. Rebuild bots ui to read them."),
        "{drawn}"
    );
    assert!(!drawn.contains("from the future"), "{drawn}");
}

/// A read that broke is said in the status row and moves no step, and the next page read goes on after the last
/// record it got.
#[test]
fn reader_that_broke_goes_on_after_its_last_record() {
    let fx = fixture("live-break", "follow-break");
    let mut terminal = terminal();
    let mut app = app_on_a_page(&mut terminal, fx.program.clone());
    app.handle(Msg::Key(Key::Ctrl('t')));
    pump_until(&mut app, "the broken read", |state| {
        state.steps.outcome.is_some()
    });
    assert_eq!(app.state.steps.last_seq, 3);
    let line = status(&app.state);
    assert!(line.contains("The steps could not be read."), "{line}");
    assert!(!words(&app.state).contains("steps-unreadable"));

    assert_eq!(app.state.steps.run_id.as_deref(), Some(FOLLOWED));
    land_working_page(&mut app);
    assert_eq!(app.state.steps.reader, ReaderState::Reading);
    pump_until(&mut app, "the rest of the run", |state| {
        state.steps.outcome == Some(FollowEnd::Ended)
    });
    let calls = fx.logged();
    let calls = follow_calls(&calls);
    assert_eq!(calls.len(), 2, "{calls:?}");
    assert!(calls[1].contains("--after 3"), "{}", calls[1]);
    assert!(!words(&app.state).contains("could not be read"));
    assert_eq!(app.state.steps.last_seq, 41);
}

// ───────────────────────────────────────────────────────────────────
// 9. THE RUN DETAIL
// ───────────────────────────────────────────────────────────────────

/// The detail of the followed run stands over the view, and leaving it shows the same frame again.
#[test]
fn run_detail_opens_over_the_view_and_gives_it_back() {
    let mut state = held(80, 24);
    let before = rows_of(&state);
    let effects = press(&mut state, Key::Char('i'));
    let run_id = RUN.to_string();
    assert_eq!(effects, [Effect::FetchRun { run_id }]);
    // The run's page draws its hints where a key bar stood.
    let hints = " Ctrl+T shows the steps · Esc goes back";
    assert!(
        rows_of(&state).iter().any(|row| row.trim_end() == hints),
        "{}",
        frame(&state)
    );
    press(&mut state, Key::Esc);
    assert_eq!(rows_of(&state), before);
}

/// Ctrl+T in the detail of an older run reads that run by its id and draws it.
#[test]
fn run_detail_leads_to_the_steps_of_an_older_run() {
    let mut state = page(80, 24);
    let older = "20261124T090000Z-00000000";
    land_page(&mut state, &[(older, "done"), (RUN, "working")]);
    state.health = Some(Health {
        run: Some(RunRead {
            run_id: older.to_string(),
            ..RunRead::default()
        }),
        ..Health::default()
    });
    let effects = press(&mut state, Key::Ctrl('t'));
    assert_eq!(follows(&effects), [(Some(older), 0)]);
    land_steps(&mut state, vec![tests()]);
    assert!(frame(&state).contains("npm test -- address-form"));
    // That run is over, so its view is no live one.
    assert!(footer(&state).starts_with(" STEPS "));
}

// ───────────────────────────────────────────────────────────────────
// 10. THE MOUSE
// ───────────────────────────────────────────────────────────────────

/// Over the hidden page a click and a drag do nothing, and the wheel moves the steps alone.
#[test]
fn mouse_moves_only_the_steps() {
    let mut state = working(80, 24);
    state.chat_view.draft = "half a line".to_string();
    let before = (state.chat_view.clone(), state.zone);
    // A click opens and folds a step, so the key line may name the other word.
    let steps = |state: &State| {
        let mut rows = rows_of(state);
        rows.pop();
        rows
    };
    let drawn = steps(&state);
    for row in 0..23 {
        for column in (0..80).step_by(4) {
            update(&mut state, Msg::Click { column, row });
            update(&mut state, Msg::Drag { column: 60, row: 9 });
            assert_eq!((state.press, state.selection), (None, None));
            update(&mut state, Msg::Release { column: 0, row: 0 });
        }
    }
    assert_eq!(steps(&state), drawn);
    update(&mut state, Msg::Wheel { up: true });
    assert_ne!(step_rows(&state), step_rows(&working(80, 24)));
    update(&mut state, Msg::Wheel { up: false });
    assert_eq!(steps(&state), drawn);
    assert_eq!((state.chat_view.clone(), state.zone), before);
    // The key line is drawn, so its hint takes a click.
    let hint = footer(&state).find("Esc Back").expect("the way out") as u16;
    let msg = Msg::Click {
        column: hint,
        row: 23,
    };
    assert_eq!(update(&mut state, msg), []);
    assert!(state.live.is_none());
}

/// A click on a bot's line of the list picks that bot, wherever the line stands, and a second
/// click on the picked line opens it, as Enter does. The list draws in the input band over the
/// page, not beside the live view, so the view closes before the list opens.
#[test]
fn mouse_finds_the_bot_the_list_draws() {
    use bots_tui::screens::bot_panel::list_place;

    for rows in [20, 24, 36] {
        for bot in ["docs-sweep", "api-reviewer"] {
            let mut state = working(120, rows);
            press(&mut state, Key::Esc);
            press(&mut state, Key::Alt('s'));
            assert!(
                state.list_open,
                "the list opens over the page at {rows} rows"
            );
            let place = list_place(&state);
            let drawn = rows_of(&state);
            // The bot's own line inside the band the list draws in, not a word of the page above.
            let row = drawn
                .iter()
                .enumerate()
                .skip(usize::from(place.outer.y))
                .take(usize::from(place.outer.height))
                .find(|(_, row)| row.contains(bot))
                .map(|(at, _)| at)
                .unwrap_or_else(|| panic!("{bot} is drawn at {rows}"));
            let click = || Msg::Click {
                column: 8,
                row: row as u16,
            };
            // The first click only moves the pick: the shown bot and the open list stay.
            let shown = state.chat_view.bot.clone();
            update(&mut state, click());
            assert_eq!(
                state.chat_view.bot, shown,
                "at {rows} rows: the first click opened a bot before the pick stood on it"
            );
            assert!(
                state.list_open,
                "at {rows} rows: the first click closed the list"
            );
            assert_eq!(
                bots_tui::state::picked_bot(&state).map(str::to_string),
                Some(bot.to_string()),
                "at {rows} rows: the first click did not pick {bot}"
            );
            // The second click on the picked line does what Enter does: it opens the bot.
            update(&mut state, click());
            let shown = state.chat_view.bot.as_ref().map(|bot| bot.0.as_str());
            assert_eq!(shown, Some(bot), "at {rows} rows");
            assert!(
                !state.list_open,
                "at {rows} rows: the opening click left the list open"
            );
        }
    }
}

// ───────────────────────────────────────────────────────────────────
// 11. A NEW RUN
// ───────────────────────────────────────────────────────────────────

/// A view that follows reads the new run. A held one keeps its rows and says so until End.
#[test]
fn new_run_is_named_while_the_view_is_held() {
    let next = "20261125T124530Z-11111111";
    let runs = [(RUN, "done"), (next, "working")];
    let mut state = working(80, 24);
    let effects = land_page(&mut state, &runs);
    assert_eq!(follows(&effects), [(Some(next), 0)]);
    assert!(words(&state).contains("Reading the steps."));

    for (cols, rows) in [(40, 24), (80, 24), (120, 36)] {
        let mut state = held(cols, rows);
        let before = step_rows(&state);
        assert_eq!(follows(&land_page(&mut state, &runs)), []);
        assert_eq!(step_rows(&state), before);
        let line = status(&state);
        assert!(line.contains("a new run started"), "{line}");
        let effects = press(&mut state, Key::End);
        assert_eq!(follows(&effects), [(Some(next), 0)]);
        assert!(!status(&state).contains("a new run"), "{}", status(&state));
    }
}

// ───────────────────────────────────────────────────────────────────
// 12. SPEED
// ───────────────────────────────────────────────────────────────────

/// A full store takes one batch of ten records and draws one frame within the time between two
/// batches, in the slowest of 200 rounds.
#[test]
#[ignore = "a measurement, run in a release build"]
fn speed_check() {
    const ROUNDS: usize = 200;
    const LIMIT: Duration = Duration::from_millis(100);
    let round = |round: usize| {
        let step = |mut step: serde_json::Value, kind: &str| {
            step["id"] = format!("{kind}-{round}").into();
            step["at"] = at("12:44:00").into();
            step
        };
        let mut records = vec![
            step(thought(), "thought"),
            step(tests(), "tests"),
            step(edit(), "edit"),
            step(lint(), "lint"),
            step(build(), "build"),
        ];
        records.extend(records.clone().into_iter().map(|mut record| {
            record["id"] = format!("{}-b", record["id"].as_str().unwrap_or_default()).into();
            record
        }));
        records
    };
    let mut state = watching(160, 50, vec![run_record("cli-codex", "summary", true)]);
    for at in 0..STEPS_KEPT / 10 {
        land_steps(&mut state, round(at));
    }
    assert_eq!(state.steps.steps.len(), STEPS_KEPT);
    let mut terminal = Terminal::new(TestBackend::new(160, 50)).expect("the test terminal opens");
    let opts = Options::default();
    let mut times: Vec<Duration> = (0..ROUNDS)
        .map(|at| {
            let records = round(STEPS_KEPT + at);
            let started = Instant::now();
            land_steps(&mut state, records);
            terminal
                .draw(|frame| bots_tui::screens::draw(frame, &state, &opts))
                .expect("the frame draws");
            started.elapsed()
        })
        .collect();
    assert_eq!(state.steps.steps.len(), STEPS_KEPT);
    times.sort();
    let (median, slowest) = (times[ROUNDS / 2], times[ROUNDS - 1]);
    println!("speed_check: median {median:?}, slowest {slowest:?} of {ROUNDS} rounds");
    assert!(slowest <= LIMIT, "{slowest:?} is over {LIMIT:?}");
}

// ───────────────────────────────────────────────────────────────────
// 12. THE DRAWINGS
// ───────────────────────────────────────────────────────────────────

/// The steps of a run at work at 120 columns.
const STEPS_120: &str = r#"
 BOTS    1 needs you  1 failed                                                                     Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 LIVE    checkout-builder    Claude Code · 12m
 ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
          ▸ 42 lines above
            ✓ a test
            ✓ a test
            ✓ a test
            ✓ a test
          31 tests passed
          Took 8.2s

 12:43  ✓ Edit   src/checkout/address-form.tsx                                                                    +3 -1
           40   const result = await lookup(postcode);
           41
          -42   if (!result) return null;
          +42   if (result.timedOut) {
          +43     return <AddressRetry />;
          +44   }
           45   return <AddressFields value={result} />;
           46 }

 12:44  × Run    npm run lint                                                                                    exit 1
          ▸ 21 lines above
          checked a file
          src/checkout/address-form.tsx
            18:9   error  'retries' is assigned but never used
            61:3   warn   Unexpected console statement
          1 error, 1 warning
          Took 4.0s

 12:45  ◐ Model  thinking or writing                                                                                41s
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ◐ working 12m · 38 steps                                                                          following the newest
 LIVE    Enter Open    ↑↓ Move    Esc Back    Ctrl+C Stop    Ctrl+O Open all
"#;

/// The steps of a run at work at 100 columns.
const STEPS_100: &str = r#"
 BOTS    1 needs you  1 failed                                                 Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────
 LIVE    checkout-builder    Claude Code · 12m
 ───────────────────────────────────────────────────────────────────────────────────────────────────
          ▸ 42 lines above
            ✓ a test
            ✓ a test
            ✓ a test
            ✓ a test
          31 tests passed
          Took 8.2s

 12:43  ✓ Edit   src/checkout/address-form.tsx                                                +3 -1
           40   const result = await lookup(postcode);
           41
          -42   if (!result) return null;
          +42   if (result.timedOut) {
          +43     return <AddressRetry />;
          +44   }
           45   return <AddressFields value={result} />;
           46 }

 12:44  × Run    npm run lint                                                                exit 1
          ▸ 21 lines above
          checked a file
          src/checkout/address-form.tsx
            18:9   error  'retries' is assigned but never used
            61:3   warn   Unexpected console statement
          1 error, 1 warning
          Took 4.0s

 12:45  ◐ Model  thinking or writing                                                            41s
────────────────────────────────────────────────────────────────────────────────────────────────────
 ◐ working 12m · 38 steps                                                      following the newest
 LIVE    Enter Open    ↑↓ Move    Esc Back    Ctrl+C Stop    Ctrl+O Open all
"#;

/// The steps of a run at work at 60 columns.
const STEPS_60: &str = r#"
 LIVE    checkout-builder         1 needs you   Ctrl+N Next
────────────────────────────────────────────────────────────
  ◐ checkout-builder    ? digest   ◐ docs-sweep   +4

          ▸ 42 lines above
            ✓ a test
            ✓ a test
            ✓ a test
            ✓ a test
          31 tests passed
          Took 8.2s

 12:43  ✓ Edit   src/checkout/address-form.tsx        +3 -1
           40   const result = await lookup(postcode);
           41
          -42   if (!result) return null;
          +42   if (result.timedOut) {
          +43     return <AddressRetry />;
          +44   }
           45   return <AddressFields value={result} />;
           46 }

 12:44  × Run    npm run lint                        exit 1
          ▸ 22 lines above
          src/checkout/address-form.tsx
            18:9   error  'retries' is assigned but never
            used
            61:3   warn   Unexpected console statement
          1 error, 1 warning
          Took 4.0s

 12:45  ◐ Model  thinking or writing                    41s
────────────────────────────────────────────────────────────
 ◐ working 12m · 38 steps              following the newest
 LIVE    Enter Open    Esc Back    Ctrl+C Stop    Ctrl+O
"#;
