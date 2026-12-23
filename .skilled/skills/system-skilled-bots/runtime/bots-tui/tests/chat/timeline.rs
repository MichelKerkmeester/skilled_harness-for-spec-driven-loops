// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Page Timeline Tests
// ───────────────────────────────────────────────────────────────────

//! The bot page as one timeline: the schedule line first, the turns, runs and questions in time
//! order with the newest just above the composer, one card per open question, and a source that
//! did not read marked rather than blanked.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use bots_tui::keys::Key;
use bots_tui::model::{ActivityGroup, ActivityRow, RunState};
use bots_tui::state::{ChatMode, Msg, State};
use bots_tui::update::update;

use crate::support::{self, draw_frame, land_chat, land_show, timeline};

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

/// The hello bot's page at one size: the transcript fixture and its timeline landed.
fn page(cols: u16, rows: u16) -> State {
    let mut state = support::base(cols, rows);
    land_chat(&mut state, "chat-transcript.json");
    land_show(&mut state, Ok(timeline("show-hello.json")));
    state
}

/// The part of a frame row the page draws: what stands right of the bots column's divider.
fn on_page(row: &str) -> &str {
    row.split_once('│').map_or(row, |(_, page)| page)
}

/// The row of the frame whose page part holds the text, the first one from the top.
fn row_of(frame: &[String], text: &str) -> Option<usize> {
    frame.iter().position(|row| on_page(row).contains(text))
}

/// How many rows of the frame hold the text on the page.
fn rows_with(frame: &[String], text: &str) -> usize {
    frame
        .iter()
        .filter(|row| on_page(row).contains(text))
        .count()
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

/// The schedule line stands first, the older day's run above the day line, the turns and runs in
/// time order and the open question's card newest, just above the composer.
#[test]
fn timeline_order_puts_the_schedule_first_and_the_newest_last() {
    let frame = draw_frame(&page(120, 36), 120, 36);
    let drawn = frame.join("\n");
    let schedule = row_of(&frame, "every day at 09:00").unwrap_or_else(|| panic!("{drawn}"));
    let failed = row_of(&frame, "\u{d7} failed").unwrap_or_else(|| panic!("{drawn}"));
    let today = row_of(&frame, " Today").unwrap_or_else(|| panic!("{drawn}"));
    let asked = row_of(&frame, "what changed on main").unwrap_or_else(|| panic!("{drawn}"));
    let working = row_of(&frame, "\u{25d0} working").unwrap_or_else(|| panic!("{drawn}"));
    let card = row_of(&frame, "hello asks").unwrap_or_else(|| panic!("{drawn}"));
    let composer = row_of(&frame, "Answer hello")
        .and_then(|at| at.checked_sub(1))
        .unwrap_or_else(|| panic!("{drawn}"));
    assert!(
        schedule < failed && failed < today && today < asked && asked < working,
        "{drawn}"
    );
    assert!(working < card && card < composer, "{drawn}");
    // Nothing of the conversation stands between the card's last line and the composer's rule.
    let answers = row_of(&frame, "Ship the release?").unwrap_or_else(|| panic!("{drawn}"));
    assert!(
        frame[answers + 1..composer]
            .iter()
            .all(|row| on_page(row).trim().is_empty()),
        "{drawn}"
    );
}

/// The reply and the run that wrote it share a run id, so that run draws no line of its own.
#[test]
fn timeline_order_folds_the_run_into_its_reply() {
    let frame = draw_frame(&page(120, 36), 120, 36);
    assert_eq!(rows_with(&frame, "run done"), 0, "{}", frame.join("\n"));
    assert_eq!(rows_with(&frame, "Three merges"), 1);
}

/// The open question draws once, as its card: the row above the composer that names the same
/// question stays away while the page draws the card.
#[test]
fn card_once_draws_the_open_question_one_time() {
    let frame = draw_frame(&page(120, 36), 120, 36);
    let drawn = frame.join("\n");
    assert_eq!(rows_with(&frame, "Ship the release?"), 1, "{drawn}");
    assert_eq!(rows_with(&frame, "hello asks"), 1, "{drawn}");
    assert!(drawn.contains("Expires in 23h"), "{drawn}");
    // At rest it names no answer: those stand on the card that `Enter` opens.
    assert_eq!(rows_with(&frame, "1  Yes"), 0, "{drawn}");
}

/// A question the chat parked is stored twice, as the parked message and as the item; the page
/// draws it once, as the card.
#[test]
fn card_once_folds_the_parked_message() {
    let mut state = support::base(120, 36);
    land_chat(&mut state, "chat-parked.json");
    let transcript = support::transcript("chat-parked.json");
    let parked = transcript
        .messages
        .iter()
        .find(|message| message.text.starts_with("needs you: "))
        .expect("the parked fixture holds a parked reply");
    let id = parked
        .text
        .rsplit_once("(item ")
        .and_then(|(_, rest)| rest.strip_suffix(')'))
        .expect("the parked reply names its item")
        .to_string();
    let mut shown = timeline("show-hello.json");
    for entry in &mut shown.entries {
        if let bots_tui::model::TimelineEntry::Item(item) = entry {
            item.id = bots_tui::ids::ItemId(id.clone());
            item.at = parked.at.clone();
        }
    }
    land_show(&mut state, Ok(shown));
    let frame = draw_frame(&state, 120, 36);
    let drawn = frame.join("\n");
    assert_eq!(rows_with(&frame, "needs you:"), 0, "{drawn}");
    assert_eq!(rows_with(&frame, "hello asks"), 1, "{drawn}");
}

/// A failed run read leaves a muted line under the schedule and keeps every turn on the page.
#[test]
fn runs_unavailable_marks_the_page_and_keeps_the_turns() {
    let mut state = support::base(120, 36);
    land_chat(&mut state, "chat-transcript.json");
    let mut shown = timeline("show-hello.json");
    shown.runs = "error".to_string();
    shown
        .entries
        .retain(|entry| !matches!(entry, bots_tui::model::TimelineEntry::Run(_)));
    land_show(&mut state, Ok(shown));
    let frame = draw_frame(&state, 120, 36);
    let drawn = frame.join("\n");
    let schedule = row_of(&frame, "every day at 09:00").unwrap_or_else(|| panic!("{drawn}"));
    assert_eq!(
        row_of(&frame, "runs unavailable"),
        Some(schedule + 1),
        "{drawn}"
    );
    assert!(drawn.contains("what changed on main"), "{drawn}");
    assert!(drawn.contains("Three merges"), "{drawn}");
    // The other bot's turns in the same file are its own story, never this page's.
    assert!(!drawn.contains("Two threads wait on you"), "{drawn}");
}

/// A read that fails after a good one keeps the page and marks it stale; a first read that fails
/// names the failure where the timeline would draw.
#[test]
fn runs_unavailable_keeps_a_stale_page_and_names_a_first_failure() {
    let mut state = page(124, 36);
    land_show(&mut state, Err("bots-ui: show timed out after 10s"));
    let frame = draw_frame(&state, 124, 36);
    let drawn = frame.join("\n");
    let schedule = row_of(&frame, "every day at 09:00").unwrap_or_else(|| panic!("{drawn}"));
    // The stale word ends the schedule line, which names no key.
    assert!(frame[schedule].trim_end().ends_with("stale"), "{drawn}");
    assert!(drawn.contains("hello asks"), "{drawn}");

    let mut first = support::base(120, 36);
    land_chat(&mut first, "chat-transcript.json");
    land_show(&mut first, Err("bots-ui: show timed out after 10s"));
    let drawn = draw_frame(&first, 120, 36).join("\n");
    assert!(
        drawn.contains("timeline unavailable: bots-ui: show timed out after 10s"),
        "{drawn}"
    );
    assert!(drawn.contains("what changed on main"), "{drawn}");
}

/// The day lines follow the operator's own day, not UTC's. West of UTC a run from the previous
/// local evening falls on today's UTC date, yet it stands above the `Today` line, which comes only
/// before the run after local midnight. The zone is a fixed offset, so the case reads the same on
/// any machine.
#[test]
fn day_lines_follow_the_operators_own_day() {
    let mut state = support::base(120, 36);
    // 00:50 on 26 Nov in Los Angeles, which is 08:50 on 26 Nov in UTC.
    state.now = bots_tui::model::parse_utc("2026-11-26T08:50:00.000Z").expect("a fixed clock");
    state.local_offset = |_| -8 * 3_600;
    land_chat(&mut state, "chat-empty.json");
    let mut shown = timeline("show-hello.json");
    shown.entries.retain(|entry| {
        matches!(
            entry,
            bots_tui::model::TimelineEntry::Run(_) | bots_tui::model::TimelineEntry::Schedule(_)
        )
    });
    // Noon and evening of 25 Nov in Los Angeles, either side of UTC midnight, then just after
    // local midnight.
    let times = [
        ("2026-11-25T21:00:00.000Z", "noon push"),
        ("2026-11-26T02:00:00.000Z", "evening push"),
        ("2026-11-26T08:40:00.000Z", "night push"),
    ];
    let mut runs = times.iter();
    for entry in &mut shown.entries {
        if let bots_tui::model::TimelineEntry::Run(run) = entry {
            let (at, reason) = runs.next().expect("the fixture holds three runs");
            run.at = (*at).to_string();
            run.state = "failed".to_string();
            run.reason = Some((*reason).to_string());
        }
    }
    land_show(&mut state, Ok(shown));
    let frame = draw_frame(&state, 120, 36);
    let drawn = frame.join("\n");
    let noon = row_of(&frame, "noon push").unwrap_or_else(|| panic!("{drawn}"));
    let evening = row_of(&frame, "evening push").unwrap_or_else(|| panic!("{drawn}"));
    let night = row_of(&frame, "night push").unwrap_or_else(|| panic!("{drawn}"));
    let today = row_of(&frame, " Today").unwrap_or_else(|| panic!("{drawn}"));
    assert_eq!(rows_with(&frame, " Today"), 1, "{drawn}");
    assert!(
        noon < evening && evening < today && today < night,
        "{drawn}"
    );
}

/// A bot with no turn yet but a run on its page draws the run, not the welcome block, under the
/// schedule line.
#[test]
fn timeline_order_draws_runs_on_a_page_with_no_turn() {
    let mut state = support::base(120, 36);
    land_chat(&mut state, "chat-empty.json");
    land_show(&mut state, Ok(timeline("show-hello.json")));
    let drawn = draw_frame(&state, 120, 36).join("\n");
    assert!(drawn.contains("\u{d7} failed"), "{drawn}");
    assert!(drawn.contains("\u{25d0} working"), "{drawn}");
    assert!(drawn.contains("every day at 09:00"), "{drawn}");
}

/// The question to stop a run stands on the page while the talk still loads and has no row for that
/// run, and once the talk is there it stands in the row of the run alone.
#[test]
fn the_stop_question_stands_on_a_page_that_loads() {
    for cols in [80u16, 46, 32] {
        for loads in [true, false] {
            let mut state = match loads {
                true => support::base(cols, 24),
                false => page(cols, 24),
            };
            state.activity.last_ok_at = Some(state.now);
            state.activity.rows = vec![ActivityGroup {
                rows: vec![ActivityRow {
                    identity: "hello".to_string(),
                    bot_id: "hello".to_string(),
                    at: "2026-11-25T21:13:00.000Z".to_string(),
                    state: RunState::Working,
                    run_id: Some("20261125T211300Z-0a1b2c3d".to_string()),
                    ..ActivityRow::default()
                }],
                ..ActivityGroup::default()
            }];
            update(&mut state, Msg::Key(Key::Ctrl('c')));
            let frame = draw_frame(&state, cols, 24);
            let drawn = frame.join("\n");
            assert_eq!(
                rows_with(&frame, "Stop hello?"),
                1,
                "{cols}, {loads}:\n{drawn}"
            );
        }
    }
}

/// A draft that is kept stands on the page, and the next letter joins what stands there.
#[test]
fn a_kept_draft_stays_on_the_page() {
    let mut state = page(80, 24);
    support::no_question(&mut state);
    for letter in "abc".chars() {
        update(&mut state, Msg::Key(Key::Char(letter)));
    }
    update(&mut state, Msg::Key(Key::Esc));
    assert_eq!(state.chat_view.mode, ChatMode::Main);
    let frame = draw_frame(&state, 80, 24);
    assert_eq!(rows_with(&frame, "❯ abc"), 1, "{}", frame.join("\n"));
    update(&mut state, Msg::Key(Key::Char('d')));
    assert_eq!(state.chat_view.draft, "abcd");
}

/// On a short screen the tab strip stands on the page's title row and keeps the bot's name and
/// close mark whole, with no repeated waiting key or state word.
#[test]
fn the_title_on_a_rule_keeps_its_key_whole() {
    for (cols, rows) in [(70u16, 16u16), (60, 14)] {
        let state = page(cols, rows);
        let frame = draw_frame(&state, cols, rows);
        let title = frame
            .iter()
            .find(|row| on_page(row).contains("? hello"))
            .unwrap_or_else(|| panic!("{cols}x{rows}:\n{}", frame.join("\n")));
        let page = on_page(title);
        assert!(
            page.contains("? hello \u{d7}") && !page.contains("\u{2026}"),
            "{cols}x{rows}: {page:?}"
        );
        assert!(
            !page.contains("Ctrl+N") && !page.contains("Needs you"),
            "{page:?}"
        );
    }
}
/// The schedule line names no key at a wide or a narrow size: the ones that edit and pause a bot
/// stand in the footer of the bots list. Below 60 columns the line gives its row to the talk.
#[test]
fn the_schedule_line_names_no_key() {
    for (cols, rows) in [(140u16, 40u16), (80, 24)] {
        let state = page(cols, rows);
        let frame = draw_frame(&state, cols, rows);
        let row = row_of(&frame, "every day at 09:00")
            .unwrap_or_else(|| panic!("{cols}x{rows}:\n{}", frame.join("\n")));
        let page = on_page(&frame[row]);
        assert!(
            !page.contains("Edit") && !page.contains("Pause"),
            "{cols}x{rows}: {page:?}"
        );
    }
    let narrow = draw_frame(&page(46, 24), 46, 24).join("\n");
    assert!(!narrow.contains("every day at 09:00"), "{narrow}");
}
